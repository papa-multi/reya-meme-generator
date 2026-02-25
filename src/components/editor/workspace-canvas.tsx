"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import Konva from "konva";
import {
  Arrow,
  Circle,
  Group,
  Image as KonvaImage,
  Layer,
  Line,
  Rect,
  Stage,
  Text,
  Transformer,
} from "react-konva";
import useImage from "use-image";
import { useEditorStore } from "@/store/editor-store";
import {
  clamp,
  getLayerBounds,
} from "@/lib/scene-utils";
import type { MemeLayer } from "@/types/editor";

export interface ExportOptions {
  format: "png" | "jpeg" | "webp";
  scale: number;
  transparent: boolean;
}

export interface WorkspaceCanvasHandle {
  exportImage: (options: ExportOptions) => Promise<string>;
  fitToScreen: () => void;
}

type GuideLines = {
  vertical: number[];
  horizontal: number[];
};

type ContextMenuState = {
  x: number;
  y: number;
  layerId: string;
} | null;

type SelectionBoxState = {
  visible: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
};

type PointerPoint = {
  x: number;
  y: number;
};

type PendingLayerDrag = {
  id: string;
  node: Konva.Group;
  startPointer: PointerPoint;
  additive: boolean;
  dragStarted: boolean;
};

const HEADWEAR_NAME_PATTERN = /(crown|hat|cap|tiara|halo|helmet|head)/i;

const CANVAS_THEME = {
  selectedStroke: "#ffffff",
  checkerA: "#ffffff",
  checkerB: "#d9d9d9",
  gridStroke: "#47f28424",
  transformerStroke: "#ffffff",
  transformerAnchorFill: "#0f0f0f",
  selectionFill: "#47f28422",
  selectionStroke: "#47f284ba",
  guideStroke: "#47f284",
  guideText: "#ffffff",
  safeGuideStroke: "#47f28477",
  artboardStroke: "#ffffffb5",
} as const;

function isHeadwearLayer(layer: MemeLayer): boolean {
  return layer.type === "sticker" && HEADWEAR_NAME_PATTERN.test(layer.name);
}

function stopPointerEvent(event: { evt: Event; cancelBubble: boolean }) {
  event.evt.preventDefault();
  event.evt.stopPropagation();
  if ("stopImmediatePropagation" in event.evt && typeof event.evt.stopImmediatePropagation === "function") {
    event.evt.stopImmediatePropagation();
  }
  event.cancelBubble = true;
}

function rectsIntersect(
  a: Pick<SelectionBoxState, "x" | "y" | "width" | "height">,
  b: Pick<SelectionBoxState, "x" | "y" | "width" | "height">,
) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function getSnapPosition({
  movingLayer,
  x,
  y,
  sceneLayers,
  sceneWidth,
  sceneHeight,
  threshold,
}: {
  movingLayer: MemeLayer;
  x: number;
  y: number;
  sceneLayers: MemeLayer[];
  sceneWidth: number;
  sceneHeight: number;
  threshold: number;
}): { x: number; y: number; guides: GuideLines } {
  const verticalGuides = [0, sceneWidth / 2, sceneWidth];
  const horizontalGuides = [0, sceneHeight / 2, sceneHeight];
  const movingIsHeadwear = isHeadwearLayer(movingLayer);

  sceneLayers.forEach((layer) => {
    if (layer.id === movingLayer.id || layer.hidden) {
      return;
    }

    const bounds = getLayerBounds(layer);
    verticalGuides.push(bounds.x, bounds.centerX, bounds.right);
    horizontalGuides.push(bounds.y, bounds.centerY, bounds.bottom);

    // Extra helper for crowns/hats to snap near the top-center face/head area.
    if (movingIsHeadwear && (layer.type === "image" || layer.type === "sticker")) {
      horizontalGuides.push(bounds.y + (bounds.bottom - bounds.y) * 0.16);
    }
  });

  const movingBounds = {
    x,
    y,
    width: movingLayer.width,
    height: movingLayer.height,
    right: x + movingLayer.width,
    bottom: y + movingLayer.height,
    centerX: x + movingLayer.width / 2,
    centerY: y + movingLayer.height / 2,
  };

  const verticalPoints = [
    { value: movingBounds.x, offset: 0 },
    { value: movingBounds.centerX, offset: movingLayer.width / 2 },
    { value: movingBounds.right, offset: movingLayer.width },
  ];

  const horizontalPoints = [
    { value: movingBounds.y, offset: 0 },
    { value: movingBounds.centerY, offset: movingLayer.height / 2 },
    { value: movingBounds.bottom, offset: movingLayer.height },
  ];

  let snappedX = x;
  let snappedY = y;
  let bestV: number | null = null;
  let bestH: number | null = null;
  let vDiff = Number.POSITIVE_INFINITY;
  let hDiff = Number.POSITIVE_INFINITY;

  for (const guide of verticalGuides) {
    for (const point of verticalPoints) {
      const diff = Math.abs(guide - point.value);
      if (diff < threshold && diff < vDiff) {
        vDiff = diff;
        snappedX = guide - point.offset;
        bestV = guide;
      }
    }
  }

  for (const guide of horizontalGuides) {
    for (const point of horizontalPoints) {
      const diff = Math.abs(guide - point.value);
      if (diff < threshold && diff < hDiff) {
        hDiff = diff;
        snappedY = guide - point.offset;
        bestH = guide;
      }
    }
  }

  return {
    x: snappedX,
    y: snappedY,
    guides: {
      vertical: bestV === null ? [] : [bestV],
      horizontal: bestH === null ? [] : [bestH],
    },
  };
}

interface CanvasLayerNodeProps {
  layer: MemeLayer;
  selected: boolean;
  showSelection: boolean;
  panMode: boolean;
  onPointerDown: (id: string, node: Konva.Group, evt: Event, additive: boolean) => void;
  onPointerMove: (id: string, node: Konva.Group, evt: Event) => void;
  onPointerUp: (id: string, node: Konva.Group, evt: Event, additive: boolean) => void;
  onDragStart: (id: string, node: Konva.Group) => void;
  onDragMove: (id: string, node: Konva.Group) => void;
  onDragEnd: (id: string, node: Konva.Group) => void;
  onTransformStart: () => void;
  onTransform: (id: string, node: Konva.Group) => void;
  onTransformEnd: (id: string, node: Konva.Group) => void;
  onDoubleClickMove: (id: string, node: Konva.Group) => void;
  onContextMenu: (event: MouseEvent, id: string) => void;
  onDoubleClickText: (id: string, text: string) => void;
  registerNode: (id: string, node: Konva.Group | null) => void;
}

function CanvasLayerNode({
  layer,
  selected,
  showSelection,
  panMode,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onDragStart,
  onDragMove,
  onDragEnd,
  onTransformStart,
  onTransform,
  onTransformEnd,
  onDoubleClickMove,
  onContextMenu,
  onDoubleClickText,
  registerNode,
}: CanvasLayerNodeProps) {
  const placeholderImage = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";
  const [image] = useImage(
    layer.type === "text" || layer.type === "shape" ? placeholderImage : layer.src,
    "anonymous",
  );
  const imageRef = useRef<Konva.Image>(null);

  useEffect(() => {
    if (!imageRef.current || layer.type === "text" || layer.type === "shape") {
      return;
    }

    if (layer.blur > 0) {
      imageRef.current.cache();
    } else {
      imageRef.current.clearCache();
    }
  }, [image, layer]);

  if (layer.hidden) {
    return null;
  }

  return (
    <Group
      ref={(node) => registerNode(layer.id, node)}
      id={layer.id}
      x={layer.x}
      y={layer.y}
      rotation={layer.rotation}
      scaleX={layer.flipX ? -1 : 1}
      scaleY={layer.flipY ? -1 : 1}
      opacity={layer.opacity}
      draggable={false}
      dragDistance={10}
      onMouseDown={(event) => {
        event.evt.stopPropagation();
        event.cancelBubble = true;

        const node = event.currentTarget as Konva.Group;
        if (event.evt.detail === 2 && layer.type !== "text" && !layer.locked && !panMode) {
          stopPointerEvent(event);
          onDoubleClickMove(layer.id, node);
          return;
        }

        onPointerDown(layer.id, node, event.evt, event.evt.shiftKey);
      }}
      onTouchStart={(event) => {
        event.evt.stopPropagation();
        event.cancelBubble = true;
        const node = event.currentTarget as Konva.Group;
        onPointerDown(layer.id, node, event.evt, false);
      }}
      onMouseMove={(event) => {
        if (layer.locked || panMode) {
          return;
        }
        const node = event.currentTarget as Konva.Group;
        onPointerMove(layer.id, node, event.evt);
      }}
      onTouchMove={(event) => {
        if (layer.locked || panMode) {
          return;
        }
        const node = event.currentTarget as Konva.Group;
        onPointerMove(layer.id, node, event.evt);
      }}
      onMouseUp={(event) => {
        event.evt.stopPropagation();
        event.cancelBubble = true;
        const node = event.currentTarget as Konva.Group;
        onPointerUp(layer.id, node, event.evt, event.evt.shiftKey);
      }}
      onTouchEnd={(event) => {
        event.evt.stopPropagation();
        event.cancelBubble = true;
        const node = event.currentTarget as Konva.Group;
        onPointerUp(layer.id, node, event.evt, false);
      }}
      onTouchCancel={(event: Konva.KonvaEventObject<TouchEvent>) => {
        event.evt.stopPropagation();
        event.cancelBubble = true;
        const node = event.currentTarget as Konva.Group;
        onPointerUp(layer.id, node, event.evt, false);
      }}
      onDragStart={(event) => {
        const node = event.target as Konva.Group;
        onDragStart(layer.id, node);
      }}
      onDragMove={(event) => {
        const node = event.target as Konva.Group;
        onDragMove(layer.id, node);
      }}
      onDragEnd={(event) => {
        const node = event.target as Konva.Group;
        onDragEnd(layer.id, node);
      }}
      onTransformStart={onTransformStart}
      onTransform={(event) => {
        const node = event.target as Konva.Group;
        onTransform(layer.id, node);
      }}
      onTransformEnd={(event) => {
        const node = event.target as Konva.Group;
        onTransformEnd(layer.id, node);
      }}
      onContextMenu={(event) => {
        stopPointerEvent(event);
        onContextMenu(event.evt, layer.id);
      }}
      onDblClick={(event) => {
        stopPointerEvent(event);
        if (layer.type === "text") {
          onDoubleClickText(layer.id, layer.text);
          return;
        }
      }}
      onDblTap={(event) => {
        stopPointerEvent(event);
        if (layer.type === "text") {
          onDoubleClickText(layer.id, layer.text);
          return;
        }
        onDoubleClickMove(layer.id, event.currentTarget as Konva.Group);
      }}
    >
      {layer.type === "image" || layer.type === "sticker"
        ? (() => {
            const sourceWidth = Math.max(1, image?.width ?? layer.width);
            const sourceHeight = Math.max(1, image?.height ?? layer.height);
            const cropLeft = clamp(layer.cropLeft ?? 0, 0, 0.45);
            const cropRight = clamp(layer.cropRight ?? 0, 0, 0.45);
            const cropTop = clamp(layer.cropTop ?? 0, 0, 0.45);
            const cropBottom = clamp(layer.cropBottom ?? 0, 0, 0.45);

            return (
              <KonvaImage
                ref={imageRef}
                image={image ?? undefined}
                width={layer.width}
                height={layer.height}
                crop={{
                  x: sourceWidth * cropLeft,
                  y: sourceHeight * cropTop,
                  width: Math.max(1, sourceWidth * (1 - cropLeft - cropRight)),
                  height: Math.max(1, sourceHeight * (1 - cropTop - cropBottom)),
                }}
                filters={layer.blur > 0 ? [Konva.Filters.Blur] : []}
                blurRadius={layer.blur}
              />
            );
          })()
        : null}

      {layer.type === "text" ? (
        <Group>
          {layer.backgroundColor ? (
            <Rect
              width={layer.width}
              height={layer.height}
              fill={layer.backgroundColor}
              cornerRadius={12}
            />
          ) : null}
          <Text
            text={layer.text}
            width={layer.width}
            height={layer.height}
            fontFamily={layer.fontFamily}
            fontSize={layer.fontSize}
            fontStyle={layer.fontWeight >= 700 ? "bold" : "normal"}
            fill={layer.fill}
            stroke={layer.stroke}
            strokeWidth={layer.strokeWidth}
            shadowColor={layer.shadowColor}
            shadowBlur={layer.shadowBlur}
            shadowOffsetX={layer.shadowOffsetX}
            shadowOffsetY={layer.shadowOffsetY}
            align={layer.align}
            verticalAlign={layer.verticalAlign}
            lineHeight={layer.lineHeight}
            letterSpacing={layer.letterSpacing}
          />
        </Group>
      ) : null}

      {layer.type === "shape" && layer.shapeKind === "rect" ? (
        <Rect
          width={layer.width}
          height={layer.height}
          fill={layer.fill}
          stroke={layer.stroke}
          strokeWidth={layer.strokeWidth}
          cornerRadius={layer.cornerRadius}
        />
      ) : null}

      {layer.type === "shape" && layer.shapeKind === "circle" ? (
        <Circle
          x={layer.width / 2}
          y={layer.height / 2}
          radius={Math.min(layer.width, layer.height) / 2}
          fill={layer.fill}
          stroke={layer.stroke}
          strokeWidth={layer.strokeWidth}
        />
      ) : null}

      {layer.type === "shape" && layer.shapeKind === "arrow" ? (
        <Arrow
          points={[
            0,
            layer.height / 2,
            layer.width - 50,
            layer.height / 2,
            layer.width - 50,
            layer.height * 0.2,
            layer.width,
            layer.height / 2,
            layer.width - 50,
            layer.height * 0.8,
            layer.width - 50,
            layer.height / 2,
          ]}
          fill={layer.fill}
          stroke={layer.stroke}
          strokeWidth={layer.strokeWidth}
          pointerLength={25}
          pointerWidth={20}
        />
      ) : null}

      {layer.type === "shape" && layer.shapeKind === "speech" ? (
        <Group>
          <Rect
            width={layer.width}
            height={layer.height - 34}
            fill={layer.fill}
            stroke={layer.stroke}
            strokeWidth={layer.strokeWidth}
            cornerRadius={20}
          />
          <Line
            points={[
              layer.width * 0.28,
              layer.height - 34,
              layer.width * 0.42,
              layer.height,
              layer.width * 0.55,
              layer.height - 34,
            ]}
            fill={layer.fill}
            stroke={layer.stroke}
            strokeWidth={layer.strokeWidth}
            closed
          />
        </Group>
      ) : null}

      {selected && showSelection ? (
        <Rect
          x={-2}
          y={-2}
          width={layer.width + 4}
          height={layer.height + 4}
          stroke={CANVAS_THEME.selectedStroke}
          strokeWidth={1.5}
          dash={[8, 6]}
          listening={false}
        />
      ) : null}
    </Group>
  );
}

interface WorkspaceCanvasProps {
  onDoubleClickText: (layerId: string, text: string) => void;
}

export const WorkspaceCanvas = forwardRef<WorkspaceCanvasHandle, WorkspaceCanvasProps>(
  function WorkspaceCanvas({ onDoubleClickText }, ref) {
    const ARTBOARD_GROUP_NAME = "ARTBOARD_GROUP";
    const containerRef = useRef<HTMLDivElement>(null);
    const stageRef = useRef<Konva.Stage>(null);
    const transformerRef = useRef<Konva.Transformer>(null);
    const nodeRefs = useRef<Record<string, Konva.Group | null>>({});
    const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
    const panMovedRef = useRef(false);
    const viewLockRef = useRef<{ zoom: number; panX: number; panY: number } | null>(null);
    const isLayerDraggingRef = useRef(false);
    const selectionStartRef = useRef<{ x: number; y: number; additive: boolean } | null>(null);
    const dragStartPositionRef = useRef<Record<string, { x: number; y: number }>>({});
    const pendingLayerDragRef = useRef<PendingLayerDrag | null>(null);
    const dragRafRef = useRef<number | null>(null);
    const pendingDragRef = useRef<{ id: string; node: Konva.Group } | null>(null);
    const forceStopDragIdRef = useRef<string | null>(null);
    const forceStopTimerRef = useRef<number | null>(null);
    const guideKeyRef = useRef("");

    const scene = useEditorStore((state) => state.scene);
    const selectedIds = useEditorStore((state) => state.selectedIds);
    const zoom = useEditorStore((state) => state.zoom);
    const pan = useEditorStore((state) => state.pan);
    const showGrid = useEditorStore((state) => state.showGrid);
    const showSafeGuides = useEditorStore((state) => state.showSafeGuides);
    const snapEnabled = useEditorStore((state) => state.snapEnabled);
    const constrainToArtboard = useEditorStore((state) => state.constrainToArtboard);
    const keepAspectOnResize = useEditorStore((state) => state.keepAspectOnResize);
    const selectLayer = useEditorStore((state) => state.selectLayer);
    const selectMany = useEditorStore((state) => state.selectMany);
    const clearSelection = useEditorStore((state) => state.clearSelection);
    const beginInteraction = useEditorStore((state) => state.beginInteraction);
    const endInteraction = useEditorStore((state) => state.endInteraction);
    const updateLayer = useEditorStore((state) => state.updateLayer);
    const setPan = useEditorStore((state) => state.setPan);
    const setZoom = useEditorStore((state) => state.setZoom);
    const fitToScreen = useEditorStore((state) => state.fitToScreen);
    const duplicateSelected = useEditorStore((state) => state.duplicateSelected);
    const deleteSelected = useEditorStore((state) => state.deleteSelected);
    const bringSelectedToFront = useEditorStore((state) => state.bringSelectedToFront);
    const sendSelectedToBack = useEditorStore((state) => state.sendSelectedToBack);
    const groupSelected = useEditorStore((state) => state.groupSelected);
    const ungroupSelected = useEditorStore((state) => state.ungroupSelected);
    const setLayerLocked = useEditorStore((state) => state.setLayerLocked);

    const [guides, setGuides] = useState<GuideLines>({ vertical: [], horizontal: [] });
    const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);
    const [spacePressed, setSpacePressed] = useState(false);
    const [shiftPressed, setShiftPressed] = useState(false);
    const [altPressed, setAltPressed] = useState(false);
    const [isPanning, setIsPanning] = useState(false);
    const [selectionBox, setSelectionBox] = useState<SelectionBoxState>({
      visible: false,
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    });
    const [isExporting, setIsExporting] = useState(false);
    const [exportBackground, setExportBackground] = useState<string | null>(null);

    const selectedLayers = useMemo(
      () => scene.layers.filter((layer) => selectedIds.includes(layer.id)),
      [scene.layers, selectedIds],
    );

    const clampPanToViewport = useCallback(
      (x: number, y: number) => {
        const container = containerRef.current;
        if (!container) {
          return { x, y };
        }

        const viewportWidth = container.clientWidth;
        const viewportHeight = container.clientHeight;
        const artboardWidth = scene.width * zoom;
        const artboardHeight = scene.height * zoom;
        const overscroll = Math.max(36, Math.min(96, Math.min(viewportWidth, viewportHeight) * 0.08));

        let maxX = Math.max(Math.abs(artboardWidth - viewportWidth) / 2 + overscroll, 0);
        let maxY = Math.max(Math.abs(artboardHeight - viewportHeight) / 2 + overscroll, 0);

        if (artboardWidth < viewportWidth * 0.82) {
          maxX = Math.min(maxX, viewportWidth * 0.12 + overscroll * 0.2);
        }

        if (artboardHeight < viewportHeight * 0.82) {
          maxY = Math.min(maxY, viewportHeight * 0.12 + overscroll * 0.2);
        }

        return {
          x: clamp(x, -maxX, maxX),
          y: clamp(y, -maxY, maxY),
        };
      },
      [scene.height, scene.width, zoom],
    );

    const setPanConstrained = useCallback(
      (x: number, y: number) => {
        const next = clampPanToViewport(x, y);
        setPan(next.x, next.y);
      },
      [clampPanToViewport, setPan],
    );

    const captureViewLock = useCallback(() => {
      viewLockRef.current = {
        zoom,
        panX: pan.x,
        panY: pan.y,
      };
    }, [pan.x, pan.y, zoom]);

    const restoreViewLock = useCallback(() => {
      const locked = viewLockRef.current;
      if (!locked) {
        return;
      }

      viewLockRef.current = null;

      if (Math.abs(zoom - locked.zoom) > 0.0001) {
        setZoom(locked.zoom);
      }
      if (Math.abs(pan.x - locked.panX) > 0.0001 || Math.abs(pan.y - locked.panY) > 0.0001) {
        setPan(locked.panX, locked.panY);
      }
    }, [pan.x, pan.y, setPan, setZoom, zoom]);

    const clampToArtboard = useCallback(
      (node: Konva.Group, clampScale = false) => {
        if (!constrainToArtboard) {
          return;
        }

        const getBounds = () =>
          node.getClientRect({
            skipStroke: true,
            skipShadow: true,
          });

        if (clampScale) {
          const bounds = getBounds();
          const boundsWidth = Math.max(bounds.width, 1);
          const boundsHeight = Math.max(bounds.height, 1);
          const widthOverflow = boundsWidth > scene.width;
          const heightOverflow = boundsHeight > scene.height;

          if (widthOverflow || heightOverflow) {
            const fitScale = Math.min(scene.width / boundsWidth, scene.height / boundsHeight);
            if (Number.isFinite(fitScale) && fitScale > 0 && fitScale < 1) {
              node.scaleX(node.scaleX() * fitScale);
              node.scaleY(node.scaleY() * fitScale);
            }
          }
        }

        const bounds = getBounds();
        const right = bounds.x + bounds.width;
        const bottom = bounds.y + bounds.height;
        let dx = 0;
        let dy = 0;

        if (bounds.x < 0) {
          dx = -bounds.x;
        } else if (right > scene.width) {
          dx = scene.width - right;
        }

        if (bounds.y < 0) {
          dy = -bounds.y;
        } else if (bottom > scene.height) {
          dy = scene.height - bottom;
        }

        if (dx !== 0 || dy !== 0) {
          node.position({
            x: node.x() + dx,
            y: node.y() + dy,
          });
        }
      },
      [constrainToArtboard, scene.height, scene.width],
    );

    const applyGuides = useCallback((nextGuides: GuideLines) => {
      const key = `${nextGuides.vertical.join(",")}|${nextGuides.horizontal.join(",")}`;
      if (key === guideKeyRef.current) {
        return;
      }

      guideKeyRef.current = key;
      setGuides(nextGuides);
    }, []);

    const commitTransformSelection = useCallback(() => {
      const sceneById = new Map(scene.layers.map((layer) => [layer.id, layer]));

      selectedIds.forEach((id) => {
        const node = nodeRefs.current[id];
        const sourceLayer = sceneById.get(id);
        if (!node || !sourceLayer) {
          return;
        }

        clampToArtboard(node, true);

        const rawScaleX = node.scaleX();
        const rawScaleY = node.scaleY();
        const nextWidth = Math.max(30, Math.abs(sourceLayer.width * rawScaleX));
        const nextHeight = Math.max(30, Math.abs(sourceLayer.height * rawScaleY));
        const normalizedScaleX = rawScaleX < 0 ? -1 : 1;
        const normalizedScaleY = rawScaleY < 0 ? -1 : 1;

        updateLayer(id, {
          x: node.x(),
          y: node.y(),
          rotation: node.rotation(),
          width: nextWidth,
          height: nextHeight,
          flipX: rawScaleX < 0,
          flipY: rawScaleY < 0,
        });

        node.scaleX(normalizedScaleX);
        node.scaleY(normalizedScaleY);
      });
    }, [clampToArtboard, scene.layers, selectedIds, updateLayer]);

    useEffect(() => {
      const handleDown = (event: KeyboardEvent) => {
        if (event.code === "Space") {
          setSpacePressed(true);
          return;
        }

        if (event.key === "Shift") {
          setShiftPressed(true);
          return;
        }

        if (event.key === "Alt") {
          setAltPressed(true);
        }
      };

      const handleUp = (event: KeyboardEvent) => {
        if (event.code === "Space") {
          setSpacePressed(false);
          return;
        }

        if (event.key === "Shift") {
          setShiftPressed(false);
          return;
        }

        if (event.key === "Alt") {
          setAltPressed(false);
        }
      };

      const clearModifierState = () => {
        setSpacePressed(false);
        setShiftPressed(false);
        setAltPressed(false);
      };

      window.addEventListener("keydown", handleDown);
      window.addEventListener("keyup", handleUp);
      window.addEventListener("blur", clearModifierState);

      return () => {
        window.removeEventListener("keydown", handleDown);
        window.removeEventListener("keyup", handleUp);
        window.removeEventListener("blur", clearModifierState);
      };
    }, []);

    useEffect(() => {
      const closeMenu = () => setContextMenu(null);
      window.addEventListener("click", closeMenu);

      return () => {
        window.removeEventListener("click", closeMenu);
      };
    }, []);

    useEffect(() => {
      return () => {
        if (dragRafRef.current !== null) {
          window.cancelAnimationFrame(dragRafRef.current);
          dragRafRef.current = null;
        }
        if (forceStopTimerRef.current !== null) {
          window.clearTimeout(forceStopTimerRef.current);
          forceStopTimerRef.current = null;
        }
        forceStopDragIdRef.current = null;
        dragStartPositionRef.current = {};
        pendingLayerDragRef.current = null;
      };
    }, []);

    useEffect(() => {
      const transformer = transformerRef.current;
      if (!transformer) {
        return;
      }

      const nodes = selectedIds
        .map((id) => nodeRefs.current[id])
        .filter((node): node is Konva.Group => Boolean(node));

      transformer.nodes(nodes);
      transformer.getLayer()?.batchDraw();
    }, [selectedIds, scene.layers]);

    const registerNode = useCallback((id: string, node: Konva.Group | null) => {
      nodeRefs.current[id] = node;
    }, []);

    const getStagePointer = useCallback((node: Konva.Group, evt: Event): PointerPoint | null => {
      const stage = node.getStage();
      if (!stage) {
        return null;
      }

      stage.setPointersPositions(evt);
      const pointer = stage.getPointerPosition();
      if (!pointer) {
        return null;
      }

      return { x: pointer.x, y: pointer.y };
    }, []);

    const DRAG_INTENT_THRESHOLD = 8;

    const releasePendingClickSelection = useCallback(
      (pending: PendingLayerDrag, additiveFallback = false) => {
        const startPosition = dragStartPositionRef.current[pending.id];
        if (startPosition) {
          pending.node.position(startPosition);
          pending.node.getLayer()?.batchDraw();
        }

        pending.node.draggable(false);
        selectLayer(pending.id, pending.additive || additiveFallback);
        applyGuides({ vertical: [], horizontal: [] });
        delete dragStartPositionRef.current[pending.id];
        pendingLayerDragRef.current = null;
      },
      [applyGuides, selectLayer],
    );

    const handlePointerDown = useCallback(
      (id: string, node: Konva.Group, evt: Event, additive: boolean) => {
        if (spacePressed || isPanning || !node || !node.isVisible()) {
          return;
        }
        if (!node.getAttr("id") || node.isDragging()) {
          return;
        }

        const pointer = getStagePointer(node, evt);
        if (!pointer) {
          return;
        }

        pendingLayerDragRef.current = {
          id,
          node,
          startPointer: pointer,
          additive,
          dragStarted: false,
        };
        dragStartPositionRef.current[id] = { x: node.x(), y: node.y() };
        node.draggable(false);
      },
      [getStagePointer, isPanning, spacePressed],
    );

    const handlePointerMove = useCallback(
      (id: string, node: Konva.Group, evt: Event) => {
        const pending = pendingLayerDragRef.current;
        if (!pending || pending.id !== id || pending.dragStarted) {
          return;
        }

        const pointer = getStagePointer(node, evt);
        if (!pointer) {
          return;
        }

        const distance = Math.hypot(pointer.x - pending.startPointer.x, pointer.y - pending.startPointer.y);
        if (distance < DRAG_INTENT_THRESHOLD) {
          return;
        }

        pending.dragStarted = true;
        pendingLayerDragRef.current = pending;

        selectLayer(id, pending.additive);
        setContextMenu(null);
        captureViewLock();

        isLayerDraggingRef.current = true;
        beginInteraction();
        applyGuides({ vertical: [], horizontal: [] });

        node.draggable(true);
        node.startDrag();
      },
      [applyGuides, beginInteraction, captureViewLock, getStagePointer, selectLayer],
    );

    const handlePointerUp = useCallback(
      (id: string, _node: Konva.Group, _evt: Event, additive: boolean) => {
        const pending = pendingLayerDragRef.current;
        if (!pending || pending.id !== id) {
          return;
        }

        if (!pending.dragStarted) {
          releasePendingClickSelection(pending, additive);
          return;
        }

        delete dragStartPositionRef.current[id];
        pendingLayerDragRef.current = null;
      },
      [releasePendingClickSelection],
    );

    const handleDragStart = useCallback(
      (layerId: string, node: Konva.Group) => {
        if (!layerId) {
          return;
        }

        if (!dragStartPositionRef.current[layerId]) {
          dragStartPositionRef.current[layerId] = {
            x: node.x(),
            y: node.y(),
          };
        }
        isLayerDraggingRef.current = true;
      },
      [],
    );

    const handleDoubleClickMove = useCallback(
      (id: string, node: Konva.Group) => {
        if (spacePressed || isPanning) {
          return;
        }
        const targetLayer = scene.layers.find((layer) => layer.id === id);
        if (!targetLayer || targetLayer.locked || targetLayer.hidden) {
          return;
        }

        const stage = node.getStage();
        if (!stage) {
          return;
        }

        selectLayer(id, false);
        setContextMenu(null);
        captureViewLock();
        const pointer = stage.getPointerPosition();
        if (pointer) {
          pendingLayerDragRef.current = {
            id,
            node,
            startPointer: { x: pointer.x, y: pointer.y },
            additive: false,
            dragStarted: true,
          };
        }
        dragStartPositionRef.current[id] = { x: node.x(), y: node.y() };

        isLayerDraggingRef.current = true;
        beginInteraction();
        applyGuides({ vertical: [], horizontal: [] });
        // Use the same internal drag mechanics as normal drag/drop.
        node.draggable(true);
        node.startDrag();
        node.getLayer()?.batchDraw();
      },
      [applyGuides, beginInteraction, captureViewLock, isPanning, scene.layers, selectLayer, spacePressed],
    );

    const processDragMove = useCallback(
      (id: string, node: Konva.Group) => {
        const movingLayer = scene.layers.find((layer) => layer.id === id);
        if (!movingLayer) {
          return;
        }

        clampToArtboard(node);
        const constrainedX = node.x();
        const constrainedY = node.y();

        if (!snapEnabled) {
          applyGuides({ vertical: [], horizontal: [] });
          return;
        }

        const snapThreshold = (isHeadwearLayer(movingLayer) ? 16 : 10) / Math.max(zoom, 0.2);
        const snapped = getSnapPosition({
          movingLayer,
          x: constrainedX,
          y: constrainedY,
          sceneLayers: scene.layers,
          sceneWidth: scene.width,
          sceneHeight: scene.height,
          threshold: snapThreshold,
        });

        node.position({ x: snapped.x, y: snapped.y });
        clampToArtboard(node);
        applyGuides(snapped.guides);
        node.getLayer()?.batchDraw();
      },
      [applyGuides, clampToArtboard, scene.layers, scene.height, scene.width, snapEnabled, zoom],
    );

    const updateSelectionBox = useCallback(
      (pointer: { x: number; y: number }) => {
        const start = selectionStartRef.current;
        if (!start) {
          return;
        }

        setSelectionBox({
          visible: true,
          x: Math.min(start.x, pointer.x),
          y: Math.min(start.y, pointer.y),
          width: Math.abs(pointer.x - start.x),
          height: Math.abs(pointer.y - start.y),
        });
      },
      [],
    );

    const finalizeSelection = useCallback(
      (pointer: { x: number; y: number }) => {
        const start = selectionStartRef.current;
        if (!start) {
          return;
        }

        selectionStartRef.current = null;

        const rect = {
          x: Math.min(start.x, pointer.x),
          y: Math.min(start.y, pointer.y),
          width: Math.abs(pointer.x - start.x),
          height: Math.abs(pointer.y - start.y),
        };
        const moved = rect.width >= 3 || rect.height >= 3;
        setSelectionBox({
          visible: false,
          x: 0,
          y: 0,
          width: 0,
          height: 0,
        });

        if (!moved) {
          if (!start.additive) {
            clearSelection();
          }
          return;
        }

        const hitIds = scene.layers
          .filter((layer) => !layer.hidden)
          .map((layer) => {
            const node = nodeRefs.current[layer.id];
            if (!node) {
              return null;
            }

            const bounds = node.getClientRect({
              skipStroke: true,
              skipShadow: true,
            });

            return rectsIntersect(rect, bounds) ? layer.id : null;
          })
          .filter((id): id is string => Boolean(id));

        if (start.additive) {
          selectMany([...selectedIds, ...hitIds]);
        } else if (hitIds.length > 0) {
          selectMany(hitIds);
        } else {
          clearSelection();
        }
      },
      [clearSelection, scene.layers, selectMany, selectedIds],
    );

    const handleDragMove = useCallback(
      (id: string, node: Konva.Group) => {
        pendingDragRef.current = { id, node };
        if (dragRafRef.current !== null) {
          return;
        }

        dragRafRef.current = window.requestAnimationFrame(() => {
          dragRafRef.current = null;
          const pending = pendingDragRef.current;
          pendingDragRef.current = null;
          if (!pending) {
            return;
          }
          processDragMove(pending.id, pending.node);
        });
      },
      [processDragMove],
    );

    const finalizeLayerDrop = useCallback(
      (id: string, node: Konva.Group) => {
        if (dragRafRef.current !== null) {
          window.cancelAnimationFrame(dragRafRef.current);
          dragRafRef.current = null;
        }
        if (pendingDragRef.current?.id === id) {
          processDragMove(id, node);
          pendingDragRef.current = null;
        }

        const movingLayer = scene.layers.find((layer) => layer.id === id);
        if (movingLayer) {
          clampToArtboard(node);
          const finalX = node.x();
          const finalY = node.y();

          if (Math.abs(finalX - movingLayer.x) > 0.01 || Math.abs(finalY - movingLayer.y) > 0.01) {
            updateLayer(id, { x: finalX, y: finalY });
          }
        }

        delete dragStartPositionRef.current[id];
        if (pendingLayerDragRef.current?.id === id) {
          pendingLayerDragRef.current = null;
        }
        node.draggable(false);
        isLayerDraggingRef.current = false;
        endInteraction();
        applyGuides({ vertical: [], horizontal: [] });
      },
      [applyGuides, clampToArtboard, endInteraction, processDragMove, scene.layers, updateLayer],
    );

    const handleDragEnd = useCallback(
      (id: string, node: Konva.Group) => {
        if (forceStopDragIdRef.current === id) {
          if (forceStopTimerRef.current !== null) {
            window.clearTimeout(forceStopTimerRef.current);
            forceStopTimerRef.current = null;
          }
          forceStopDragIdRef.current = null;
        }

        finalizeLayerDrop(id, node);
      },
      [finalizeLayerDrop],
    );

    const forceReleaseLayerDrag = useCallback(() => {
      const pending = pendingLayerDragRef.current;
      if (pending && !pending.dragStarted) {
        releasePendingClickSelection(pending);
        return;
      }

      const releaseNode = (id: string, node: Konva.Group) => {
        if (forceStopTimerRef.current !== null) {
          window.clearTimeout(forceStopTimerRef.current);
        }

        forceStopDragIdRef.current = id;
        node.draggable(true);
        try {
          node.stopDrag();
        } catch {
          // stopDrag may throw if node already detached; finalize still clears state.
        }

        forceStopTimerRef.current = window.setTimeout(() => {
          forceStopTimerRef.current = null;
          finalizeLayerDrop(id, node);
          if (forceStopDragIdRef.current === id) {
            forceStopDragIdRef.current = null;
          }
        }, 0);
      };

      if (pending && (pending.dragStarted || pending.node.isDragging())) {
        releaseNode(pending.id, pending.node);
        return;
      }

      const danglingEntry = Object.entries(nodeRefs.current).find(([, node]) => Boolean(node?.isDragging()));
      if (danglingEntry) {
        const [id, node] = danglingEntry as [string, Konva.Group];
        releaseNode(id, node);
      }
    }, [finalizeLayerDrop, releasePendingClickSelection]);

    const handleTransform = useCallback(
      (_id: string, node: Konva.Group) => {
        clampToArtboard(node, true);
        node.getLayer()?.batchDraw();
      },
      [clampToArtboard],
    );

    const handleFitToScreen = useCallback(() => {
      const container = containerRef.current;
      if (!container) {
        return;
      }

      fitToScreen(container.clientWidth, container.clientHeight);
    }, [fitToScreen]);

    useImperativeHandle(
      ref,
      () => ({
        fitToScreen: handleFitToScreen,
        exportImage: async (options) => {
          const stage = stageRef.current;
          if (!stage) {
            return "";
          }

          const transparent = options.format === "jpeg" ? false : options.transparent;
          const resolvedBackground = transparent ? null : scene.background ?? "#ffffff";
          setExportBackground(resolvedBackground);
          setIsExporting(true);

          await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

          const mimeType =
            options.format === "png"
              ? "image/png"
              : options.format === "webp"
                ? "image/webp"
                : "image/jpeg";
          const safeScale = clamp(options.scale, 1, 4);
          const outputWidth = Math.max(1, Math.round(scene.width * safeScale));
          const outputHeight = Math.max(1, Math.round(scene.height * safeScale));

          const outputCanvas = document.createElement("canvas");
          outputCanvas.width = outputWidth;
          outputCanvas.height = outputHeight;
          const context = outputCanvas.getContext("2d");
          if (!context) {
            setIsExporting(false);
            setExportBackground(null);
            return "";
          }

          if (resolvedBackground) {
            context.fillStyle = resolvedBackground;
            context.fillRect(0, 0, outputWidth, outputHeight);
          }

          // Export from the clipped artboard group only to guarantee no workspace/UI bleed.
          const artboardGroup = stage.findOne(`.${ARTBOARD_GROUP_NAME}`) as Konva.Group | null;
          const artboardCanvas =
            artboardGroup?.toCanvas({
              x: 0,
              y: 0,
              width: scene.width,
              height: scene.height,
              pixelRatio: safeScale,
            }) ??
            stage.toCanvas({
              x: 0,
              y: 0,
              width: scene.width,
              height: scene.height,
              pixelRatio: safeScale,
            });

          context.drawImage(artboardCanvas, 0, 0);
          const dataUrl = outputCanvas.toDataURL(mimeType, 0.92);

          setIsExporting(false);
          setExportBackground(null);
          return dataUrl;
        },
      }),
      [handleFitToScreen, scene.background, scene.height, scene.width],
    );

    const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
      event.preventDefault();
      setContextMenu(null);

      if (event.ctrlKey || event.metaKey) {
        const delta = event.deltaY < 0 ? 0.08 : -0.08;
        setZoom(clamp(zoom + delta, 0.3, 2));
        return;
      }

      if (isLayerDraggingRef.current || !(spacePressed || event.shiftKey)) {
        return;
      }

      setPanConstrained(pan.x - event.deltaX, pan.y - event.deltaY);
    };

    const handleMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
      if (!(spacePressed || event.button === 1)) {
        return;
      }

      event.preventDefault();
      setIsPanning(true);
      panMovedRef.current = false;
      panStartRef.current = {
        x: event.clientX,
        y: event.clientY,
        panX: pan.x,
        panY: pan.y,
      };
    };

    const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
      if (!isPanning || !panStartRef.current) {
        return;
      }

      const dx = event.clientX - panStartRef.current.x;
      const dy = event.clientY - panStartRef.current.y;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        panMovedRef.current = true;
      }
      setPanConstrained(panStartRef.current.panX + dx, panStartRef.current.panY + dy);
    };

    const stopPanning = useCallback(() => {
      if (isPanning) {
        setIsPanning(false);
      }
      panStartRef.current = null;
      panMovedRef.current = false;

      const pending = pendingLayerDragRef.current;
      if (pending && !pending.dragStarted) {
        pending.node.draggable(false);
        delete dragStartPositionRef.current[pending.id];
        pendingLayerDragRef.current = null;
      }

      if (selectionStartRef.current) {
        selectionStartRef.current = null;
        setSelectionBox({
          visible: false,
          x: 0,
          y: 0,
          width: 0,
          height: 0,
        });
      }
    }, [isPanning]);

    useEffect(() => {
      const handleGlobalRelease = () => {
        forceReleaseLayerDrag();
        stopPanning();
      };

      window.addEventListener("pointerup", handleGlobalRelease);
      window.addEventListener("mouseup", handleGlobalRelease);
      window.addEventListener("touchend", handleGlobalRelease);
      window.addEventListener("touchcancel", handleGlobalRelease);
      window.addEventListener("blur", handleGlobalRelease);

      return () => {
        window.removeEventListener("pointerup", handleGlobalRelease);
        window.removeEventListener("mouseup", handleGlobalRelease);
        window.removeEventListener("touchend", handleGlobalRelease);
        window.removeEventListener("touchcancel", handleGlobalRelease);
        window.removeEventListener("blur", handleGlobalRelease);
      };
    }, [forceReleaseLayerDrag, stopPanning]);

    const backgroundFill = exportBackground ?? scene.background;
    const safeMarginX = Math.round(scene.width * 0.08);
    const safeMarginY = Math.round(scene.height * 0.08);
    const keepRatioByLayer =
      keepAspectOnResize && selectedLayers.length === 1 ? selectedLayers[0].keepAspectRatio : false;
    const keepRatioActive = keepRatioByLayer || shiftPressed;

    return (
      <div
        ref={containerRef}
        className={`workspace-dots relative h-full w-full overflow-hidden rounded-2xl border border-[var(--border)] ${
          isPanning ? "cursor-grabbing" : spacePressed ? "cursor-grab" : ""
        }`}
        style={{ touchAction: "none" }}
        onMouseDownCapture={(event) => {
          if (event.button !== 0 || spacePressed || isPanning || isLayerDraggingRef.current) {
            return;
          }
          captureViewLock();
        }}
        onClickCapture={() => {
          if (spacePressed || isPanning || isLayerDraggingRef.current) {
            return;
          }
          restoreViewLock();
        }}
        onDoubleClickCapture={() => {
          if (spacePressed || isPanning || isLayerDraggingRef.current) {
            return;
          }
          restoreViewLock();
        }}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={stopPanning}
        onMouseLeave={stopPanning}
      >
        <div
          className="absolute left-1/2 top-1/2"
          style={{
            transform: `translate(-50%, -50%) translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "center center",
          }}
        >
          <Stage
            ref={stageRef}
            width={scene.width}
            height={scene.height}
            onMouseDown={(event) => {
              const stage = event.target.getStage();
              if (!stage) {
                return;
              }

              if (event.target !== stage || event.evt.button !== 0) {
                return;
              }

              if (spacePressed || isPanning) {
                return;
              }

              const pointer = stage.getPointerPosition();
              if (!pointer) {
                return;
              }

              selectionStartRef.current = {
                x: pointer.x,
                y: pointer.y,
                additive: event.evt.shiftKey,
              };
              setContextMenu(null);
              setSelectionBox({
                visible: true,
                x: pointer.x,
                y: pointer.y,
                width: 0,
                height: 0,
              });
            }}
            onMouseMove={(event) => {
              if (!selectionStartRef.current) {
                return;
              }

              const pointer = event.target.getStage()?.getPointerPosition();
              if (!pointer) {
                return;
              }

              updateSelectionBox(pointer);
            }}
            onMouseUp={(event) => {
              if (!selectionStartRef.current) {
                return;
              }

              const pointer = event.target.getStage()?.getPointerPosition();
              if (!pointer) {
                finalizeSelection({
                  x: selectionStartRef.current.x,
                  y: selectionStartRef.current.y,
                });
                return;
              }

              finalizeSelection(pointer);
            }}
            onContextMenu={(event) => {
              event.evt.preventDefault();
              setContextMenu(null);
            }}
            className="rounded-xl bg-[var(--bg-soft)] ring-1 ring-[var(--border)] shadow-[0_24px_60px_rgba(0,0,0,0.55)]"
          >
            <Layer listening={false}>
              {backgroundFill ? <Rect width={scene.width} height={scene.height} fill={backgroundFill} /> : null}
              {!backgroundFill && !isExporting
                ? Array.from({ length: Math.ceil(scene.height / 40) }).flatMap((_, row) =>
                    Array.from({ length: Math.ceil(scene.width / 40) }).map((_, col) => (
                      <Rect
                        key={`checker-${row}-${col}`}
                        x={col * 40}
                        y={row * 40}
                        width={40}
                        height={40}
                        fill={(row + col) % 2 === 0 ? CANVAS_THEME.checkerA : CANVAS_THEME.checkerB}
                      />
                    )),
                  )
                : null}

              {showGrid
                ? Array.from({ length: Math.floor(scene.width / 40) }).map((_, index) => (
                    <Line
                      key={`v-${index}`}
                      points={[index * 40, 0, index * 40, scene.height]}
                      stroke={CANVAS_THEME.gridStroke}
                      strokeWidth={0.6}
                    />
                  ))
                : null}
              {showGrid
                ? Array.from({ length: Math.floor(scene.height / 40) }).map((_, index) => (
                    <Line
                      key={`h-${index}`}
                      points={[0, index * 40, scene.width, index * 40]}
                      stroke={CANVAS_THEME.gridStroke}
                      strokeWidth={0.6}
                    />
                  ))
                : null}
            </Layer>

            <Layer>
              <Group
                name={ARTBOARD_GROUP_NAME}
                clipX={0}
                clipY={0}
                clipWidth={scene.width}
                clipHeight={scene.height}
              >
                {scene.layers.map((layer) => (
                  <CanvasLayerNode
                    key={layer.id}
                    layer={layer}
                    selected={selectedIds.includes(layer.id)}
                    showSelection={!isExporting}
                    panMode={spacePressed || isPanning}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onDragStart={handleDragStart}
                    onDragMove={handleDragMove}
                    onDragEnd={handleDragEnd}
                    onTransformStart={beginInteraction}
                    onTransform={handleTransform}
                    onTransformEnd={(_, node) => {
                      clampToArtboard(node, true);
                      commitTransformSelection();
                      endInteraction();
                      applyGuides({ vertical: [], horizontal: [] });
                    }}
                    onDoubleClickMove={handleDoubleClickMove}
                    onContextMenu={(mouseEvent, layerId) => {
                      selectLayer(layerId, false);
                      setContextMenu({
                        layerId,
                        x: mouseEvent.clientX,
                        y: mouseEvent.clientY,
                      });
                    }}
                    onDoubleClickText={onDoubleClickText}
                    registerNode={registerNode}
                  />
                ))}
              </Group>

              {!isExporting ? (
                <Transformer
                  ref={transformerRef}
                  rotateEnabled
                  resizeEnabled
                  keepRatio={keepRatioActive}
                  centeredScaling={altPressed}
                  enabledAnchors={[
                    "top-left",
                    "top-center",
                    "top-right",
                    "middle-right",
                    "bottom-right",
                    "bottom-center",
                    "bottom-left",
                    "middle-left",
                  ]}
                  borderDash={[8, 6]}
                  borderStroke={CANVAS_THEME.transformerStroke}
                  anchorFill={CANVAS_THEME.transformerAnchorFill}
                  anchorStroke={CANVAS_THEME.transformerStroke}
                  anchorStrokeWidth={1.5}
                  anchorSize={14}
                  rotateAnchorOffset={30}
                  boundBoxFunc={(oldBox, newBox) => {
                    const boxWidth = Math.abs(newBox.width);
                    const boxHeight = Math.abs(newBox.height);

                    if (boxWidth < 20 || boxHeight < 20) {
                      return oldBox;
                    }

                    if (!constrainToArtboard) {
                      return newBox;
                    }

                    // Live transform is allowed; hard containment is enforced in onTransform/onTransformEnd clamp.
                    return newBox;
                  }}
                />
              ) : null}

              {!isExporting && selectionBox.visible ? (
                <Rect
                  x={selectionBox.x}
                  y={selectionBox.y}
                  width={selectionBox.width}
                  height={selectionBox.height}
                  fill={CANVAS_THEME.selectionFill}
                  stroke={CANVAS_THEME.selectionStroke}
                  strokeWidth={1}
                  dash={[6, 4]}
                  listening={false}
                />
              ) : null}

              {!isExporting
                ? guides.vertical.map((x) => (
                    <Group key={`guide-v-${x}`} listening={false}>
                      <Line
                        points={[x, 0, x, scene.height]}
                        stroke={CANVAS_THEME.guideStroke}
                        strokeWidth={1.2}
                        dash={[6, 6]}
                      />
                      <Text
                        x={x + 6}
                        y={8}
                        text={`${Math.round(x)}px`}
                        fill={CANVAS_THEME.guideText}
                        fontSize={11}
                        fontFamily="var(--font-body), sans-serif"
                      />
                    </Group>
                  ))
                : null}

              {!isExporting
                ? guides.horizontal.map((y) => (
                    <Group key={`guide-h-${y}`} listening={false}>
                      <Line
                        points={[0, y, scene.width, y]}
                        stroke={CANVAS_THEME.guideStroke}
                        strokeWidth={1.2}
                        dash={[6, 6]}
                      />
                      <Text
                        x={8}
                        y={y + 6}
                        text={`${Math.round(y)}px`}
                        fill={CANVAS_THEME.guideText}
                        fontSize={11}
                        fontFamily="var(--font-body), sans-serif"
                      />
                    </Group>
                  ))
                : null}

              {!isExporting && showSafeGuides ? (
                <Rect
                  x={safeMarginX}
                  y={safeMarginY}
                  width={scene.width - safeMarginX * 2}
                  height={scene.height - safeMarginY * 2}
                  stroke={CANVAS_THEME.safeGuideStroke}
                  strokeWidth={1}
                  listening={false}
                />
              ) : null}

              {!isExporting ? (
                <Rect
                  x={0.5}
                  y={0.5}
                  width={scene.width - 1}
                  height={scene.height - 1}
                  stroke={CANVAS_THEME.artboardStroke}
                  strokeWidth={1}
                  dash={[10, 8]}
                  listening={false}
                />
              ) : null}
            </Layer>
          </Stage>
        </div>

        <div className="chip-soft pointer-events-none absolute bottom-4 left-4 rounded-xl px-3 py-1 text-xs">
          {Math.round(zoom * 100)}% · {scene.width}x{scene.height}
        </div>

        {contextMenu ? (
          <div
            className="panel text-primary-token fixed z-40 w-44 rounded-xl border border-[var(--border)] p-2 text-sm"
            style={{ left: contextMenu.x, top: contextMenu.y }}
          >
            <button
              className="context-item"
              onClick={() => {
                duplicateSelected();
                setContextMenu(null);
              }}
              type="button"
            >
              Duplicate
            </button>
            <button
              className="context-item"
              onClick={() => {
                bringSelectedToFront();
                setContextMenu(null);
              }}
              type="button"
            >
              Bring To Front
            </button>
            <button
              className="context-item"
              onClick={() => {
                sendSelectedToBack();
                setContextMenu(null);
              }}
              type="button"
            >
              Send To Back
            </button>
            <button
              className="context-item"
              onClick={() => {
                const layer = scene.layers.find((item) => item.id === contextMenu.layerId);
                if (layer) {
                  setLayerLocked(layer.id, !layer.locked);
                }
                setContextMenu(null);
              }}
              type="button"
            >
              Toggle Lock
            </button>
            <button
              className="context-item"
              onClick={() => {
                if (selectedIds.length > 1) {
                  groupSelected();
                } else {
                  ungroupSelected();
                }
                setContextMenu(null);
              }}
              type="button"
            >
              {selectedIds.length > 1 ? "Group" : "Ungroup"}
            </button>
            <button
              className="context-item context-item-danger"
              onClick={() => {
                deleteSelected();
                setContextMenu(null);
              }}
              type="button"
            >
              Delete
            </button>
          </div>
        ) : null}
      </div>
    );
  },
);
