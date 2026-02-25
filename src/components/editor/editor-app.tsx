"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CartoonTour } from "@/components/editor/cartoon-tour";
import { LeftSidebar } from "@/components/editor/left-sidebar";
import { useAutosaveScene } from "@/components/editor/hooks/use-autosave-scene";
import { useKeyboardShortcuts } from "@/components/editor/hooks/use-keyboard-shortcuts";
import { RightSidebar } from "@/components/editor/right-sidebar";
import { STICKER_ASSETS } from "@/lib/assets";
import {
  createImageLayer,
  createTextLayer,
} from "@/lib/editor-factory";
import { dataUrlToBlob, getImageDimensions, readFileAsDataUrl } from "@/lib/image";
import { sanitizeText } from "@/lib/sanitize";
import { useEditorStore, type CanvasResizeMode, type SidebarTab } from "@/store/editor-store";
import type { MemeTemplate, StickerAsset, TextPreset } from "@/types/editor";
import type { ExportOptions, WorkspaceCanvasHandle } from "@/components/editor/workspace-canvas";

const WorkspaceCanvas = dynamic(
  () => import("@/components/editor/workspace-canvas").then((module) => module.WorkspaceCanvas),
  {
    ssr: false,
  },
);

const AUTOSAVE_KEY = "meme-forge-autosave-v1";
const TOUR_STORAGE_KEY = "reya-cartoon-tour-v1";
const SIDEBAR_TABS: SidebarTab[] = ["templates", "upload", "stickers", "text"];
const DEFAULT_INSERT_SCALE = 0.4;
const MAX_INSERT_EDGE = 1400;

const CANVAS_PRESETS: Array<{ id: string; label: string; width: number; height: number }> = [
  { id: "1:1", label: "1:1 Square", width: 1080, height: 1080 },
  { id: "4:5", label: "4:5 Portrait", width: 1080, height: 1350 },
  { id: "9:16", label: "9:16 Story", width: 1080, height: 1920 },
  { id: "16:9", label: "16:9 Wide", width: 1920, height: 1080 },
  { id: "3:2", label: "3:2 Frame", width: 1500, height: 1000 },
];

function isSidebarTab(value: string | null): value is SidebarTab {
  return Boolean(value && SIDEBAR_TABS.includes(value as SidebarTab));
}

function clampValue(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function getDefaultObjectPlacementSize(sourceWidth: number, sourceHeight: number) {
  const edgeScale = MAX_INSERT_EDGE / Math.max(sourceWidth, sourceHeight);
  const scale = Math.min(1, DEFAULT_INSERT_SCALE, edgeScale);

  return {
    width: Math.max(24, Math.round(sourceWidth * scale)),
    height: Math.max(24, Math.round(sourceHeight * scale)),
  };
}

export function EditorApp() {
  const searchParams = useSearchParams();
  const remixId = searchParams.get("remix");
  const tabParam = searchParams.get("tab");

  const canvasRef = useRef<WorkspaceCanvasHandle>(null);
  const remixLoadRef = useRef<string | null>(null);

  const scene = useEditorStore((state) => state.scene);
  const selectedIds = useEditorStore((state) => state.selectedIds);
  const history = useEditorStore((state) => state.history);
  const zoom = useEditorStore((state) => state.zoom);
  const pan = useEditorStore((state) => state.pan);
  const activeSidebarTab = useEditorStore((state) => state.activeSidebarTab);
  const setActiveSidebarTab = useEditorStore((state) => state.setActiveSidebarTab);
  const loadScene = useEditorStore((state) => state.loadScene);
  const addLayer = useEditorStore((state) => state.addLayer);
  const updateLayer = useEditorStore((state) => state.updateLayer);
  const setCanvasSize = useEditorStore((state) => state.setCanvasSize);
  const setZoom = useEditorStore((state) => state.setZoom);
  const zoomBy = useEditorStore((state) => state.zoomBy);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const duplicateSelected = useEditorStore((state) => state.duplicateSelected);
  const centerSelectedHorizontally = useEditorStore((state) => state.centerSelectedHorizontally);
  const centerSelectedVertically = useEditorStore((state) => state.centerSelectedVertically);

  const [statusMessage, setStatusMessage] = useState<string>();
  const [shareLabel, setShareLabel] = useState("Share");
  const [exportOpen, setExportOpen] = useState(false);
  const [canvasSizeOpen, setCanvasSizeOpen] = useState(false);
  const [canvasResizeMode, setCanvasResizeMode] = useState<CanvasResizeMode>("fit-content");
  const [customWidth, setCustomWidth] = useState(scene.width);
  const [customHeight, setCustomHeight] = useState(scene.height);
  const [exportConfig, setExportConfig] = useState<ExportOptions>({
    format: "png",
    scale: 1,
    transparent: false,
  });
  const [isBusy, setIsBusy] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<"tools" | "layers" | null>(null);
  const [templates, setTemplates] = useState<MemeTemplate[]>([]);
  const [tourOpen, setTourOpen] = useState(false);

  useAutosaveScene({ storageKey: AUTOSAVE_KEY, enabledLoad: !remixId });

  const onFitToScreen = useCallback(() => {
    canvasRef.current?.fitToScreen();
  }, []);

  const onZoomIn = useCallback(() => {
    zoomBy(0.1);
  }, [zoomBy]);

  const onZoomOut = useCallback(() => {
    zoomBy(-0.1);
  }, [zoomBy]);

  const onZoom100 = useCallback(() => {
    setZoom(1);
  }, [setZoom]);

  useKeyboardShortcuts({ onFitToScreen, onZoomIn, onZoomOut, onZoom100 });

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      canvasRef.current?.fitToScreen();
    });

    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const handleFitRequest = () => {
      requestAnimationFrame(() => {
        canvasRef.current?.fitToScreen();
      });
    };

    window.addEventListener("reya:fit-canvas", handleFitRequest);
    return () => window.removeEventListener("reya:fit-canvas", handleFitRequest);
  }, []);

  useEffect(() => {
    try {
      const completed = localStorage.getItem(TOUR_STORAGE_KEY) === "done";
      if (!completed) {
        setTourOpen(true);
      }
    } catch {
      // Ignore storage errors in privacy-restricted environments.
    }
  }, []);

  useEffect(() => {
    if (!statusMessage) {
      return;
    }

    const timeout = window.setTimeout(() => setStatusMessage(undefined), 3000);
    return () => window.clearTimeout(timeout);
  }, [statusMessage]);

  useEffect(() => {
    if (isSidebarTab(tabParam)) {
      setActiveSidebarTab(tabParam);
    }
  }, [setActiveSidebarTab, tabParam]);

  useEffect(() => {
    let isMounted = true;

    async function loadTemplates() {
      try {
        const response = await fetch("/api/templates", { cache: "no-store" });
        if (!response.ok) {
          return;
        }

        const payload = await response.json();
        if (isMounted && Array.isArray(payload.templates)) {
          setTemplates(payload.templates);
        }
      } catch {
        // Keep static fallback templates on network/API errors.
      }
    }

    loadTemplates();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    setCustomWidth(scene.width);
    setCustomHeight(scene.height);
  }, [scene.height, scene.width]);

  useEffect(() => {
    async function loadRemixScene() {
      if (!remixId || remixLoadRef.current === remixId) {
        return;
      }

      remixLoadRef.current = remixId;

      try {
        const response = await fetch(`/api/projects/${remixId}`);
        if (!response.ok) {
          throw new Error("Unable to load remix");
        }

        const data = await response.json();
        if (!data.project?.scene) {
          throw new Error("Project scene missing");
        }

        loadScene(data.project.scene);
        setStatusMessage("Remix loaded");
        requestAnimationFrame(() => {
          canvasRef.current?.fitToScreen();
        });
      } catch {
        setStatusMessage("Failed to load remix");
      }
    }

    loadRemixScene();
  }, [loadScene, remixId]);

  const setFlashStatus = useCallback((message: string) => {
    setStatusMessage(message);
  }, []);

  const ensureCanvas = useCallback(() => {
    if (!canvasRef.current) {
      setFlashStatus("Canvas not ready yet");
      return null;
    }

    return canvasRef.current;
  }, [setFlashStatus]);

  const addStickerLayer = useCallback(
    (asset: StickerAsset, dropPoint?: { x: number; y: number }) => {
      const layer = createImageLayer(
        scene.layers,
        asset.src,
        asset.defaultWidth,
        asset.defaultHeight,
        "sticker",
      );
      layer.name = asset.name;

      const anchorX = dropPoint ? dropPoint.x : scene.width / 2;
      const anchorY = dropPoint ? dropPoint.y : scene.height / 2;
      const maxX = Math.max(0, scene.width - layer.width);
      const maxY = Math.max(0, scene.height - layer.height);

      layer.x = clampValue(Math.round(anchorX - layer.width / 2), 0, maxX);
      layer.y = clampValue(Math.round(anchorY - layer.height / 2), 0, maxY);
      addLayer(layer, true);
    },
    [addLayer, scene.height, scene.layers, scene.width],
  );

  const addTemplateLayer = useCallback(
    async (template: MemeTemplate, dropPoint?: { x: number; y: number }) => {
      try {
        const dimensions = await getImageDimensions(template.image);
        const size = getDefaultObjectPlacementSize(dimensions.width, dimensions.height);
        const layer = createImageLayer(scene.layers, template.image, size.width, size.height, "image");
        layer.name = sanitizeText(template.name, 40) || "Template";

        const anchorX = dropPoint ? dropPoint.x : scene.width / 2;
        const anchorY = dropPoint ? dropPoint.y : scene.height / 2;
        const maxX = Math.max(0, scene.width - layer.width);
        const maxY = Math.max(0, scene.height - layer.height);

        layer.x = clampValue(Math.round(anchorX - layer.width / 2), 0, maxX);
        layer.y = clampValue(Math.round(anchorY - layer.height / 2), 0, maxY);

        addLayer(layer, true);
        setFlashStatus(`Template added: ${template.name}`);
      } catch {
        setFlashStatus("Failed to add template");
      }
    },
    [addLayer, scene.height, scene.layers, scene.width, setFlashStatus],
  );

  const addTextWithPreset = useCallback(
    (preset: TextPreset) => {
      const text = preset === "classic" ? "TOP TEXT" : "New caption";
      const layer = createTextLayer(scene.layers, text, preset, 90, 70);
      addLayer(layer, true);
    },
    [addLayer, scene.layers],
  );

  const addEmoji = useCallback(
    (emoji: string) => {
      const layer = createTextLayer(scene.layers, emoji, "bold", scene.width / 2 - 120, scene.height / 2 - 110);
      layer.fontSize = 160;
      layer.strokeWidth = 0;
      layer.width = 240;
      layer.height = 240;
      layer.name = `Emoji ${emoji}`;
      addLayer(layer, true);
    },
    [addLayer, scene.height, scene.layers, scene.width],
  );

  const uploadImageFile = useCallback(
    async (file: File, asSticker = false) => {
      try {
        if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
          setFlashStatus("Unsupported file type");
          return;
        }

        const dataUrl = await readFileAsDataUrl(file);
        const dimensions = await getImageDimensions(dataUrl);

        if (asSticker) {
          const maxSize = 320;
          const ratio = Math.min(maxSize / dimensions.width, maxSize / dimensions.height, 1);
          const layer = createImageLayer(
            scene.layers,
            dataUrl,
            Math.round(dimensions.width * ratio),
            Math.round(dimensions.height * ratio),
            "sticker",
          );
          layer.name = sanitizeText(file.name.replace(/\.[^/.]+$/, ""), 30) || "Custom Sticker";
          layer.x = (scene.width - layer.width) / 2;
          layer.y = (scene.height - layer.height) / 2;
          addLayer(layer, true);
          setFlashStatus("Sticker added");
          return;
        }

        const cleanedName = sanitizeText(file.name.replace(/\.[^/.]+$/, ""), 40) || "Uploaded Image";
        const { width, height } = getDefaultObjectPlacementSize(dimensions.width, dimensions.height);

        const layer = createImageLayer(scene.layers, dataUrl, width, height, "image");
        layer.name = cleanedName;
        layer.x = Math.round((scene.width - width) / 2);
        layer.y = Math.round((scene.height - height) / 2);

        addLayer(layer, true);
        setFlashStatus("Image added at default scale");
      } catch {
        setFlashStatus("Failed to import image");
      }
    },
    [addLayer, scene.height, scene.layers, scene.width, setFlashStatus],
  );

  const placeSelectedStickerOnHead = useCallback(() => {
    const selectedSet = new Set(selectedIds);
    const selectedLayers = scene.layers.filter((layer) => selectedSet.has(layer.id) && !layer.hidden);
    const sticker = [...selectedLayers]
      .reverse()
      .find((layer) => layer.type === "sticker" && !layer.locked);

    if (!sticker) {
      setFlashStatus("Select a sticker (crown/hat) first");
      return;
    }

    const selectedTarget = selectedLayers
      .filter(
        (layer) =>
          layer.id !== sticker.id &&
          !layer.locked &&
          (layer.type === "image" || layer.type === "sticker"),
      )
      .sort((a, b) => b.width * b.height - a.width * a.height)[0];

    const fallbackTarget = scene.layers
      .filter(
        (layer) =>
          layer.id !== sticker.id &&
          !layer.hidden &&
          !layer.locked &&
          (layer.type === "image" || layer.type === "sticker"),
      )
      .sort((a, b) => b.width * b.height - a.width * a.height)[0];

    const anchor = selectedTarget ?? fallbackTarget;
    if (!anchor) {
      setFlashStatus("Select a character/image layer to align with");
      return;
    }

    const nextX = Math.round(anchor.x + anchor.width / 2 - sticker.width / 2);
    const nextY = Math.round(anchor.y + anchor.height * 0.14 - sticker.height * 0.78);

    updateLayer(sticker.id, {
      x: nextX,
      y: nextY,
      rotation: anchor.rotation,
    });
    setFlashStatus("Sticker aligned near head");
  }, [scene.layers, selectedIds, setFlashStatus, updateLayer]);

  const onDoubleClickText = useCallback(
    (layerId: string, currentText: string) => {
      const nextText = window.prompt("Edit text layer", currentText);
      if (nextText === null) {
        return;
      }

      updateLayer(layerId, {
        text: sanitizeText(nextText, 240) || currentText,
      });
    },
    [updateLayer],
  );

  const exportImage = useCallback(
    async (copyToClipboard = false) => {
      const canvas = ensureCanvas();
      if (!canvas) {
        return;
      }

      setIsBusy(true);
      try {
        const dataUrl = await canvas.exportImage(exportConfig);
        if (!dataUrl) {
          throw new Error("No exported data");
        }

        if (copyToClipboard) {
          const blob = dataUrlToBlob(dataUrl);
          if (navigator.clipboard && "ClipboardItem" in window) {
            await navigator.clipboard.write([
              new window.ClipboardItem({
                [blob.type]: blob,
              }),
            ]);
            setFlashStatus("Image copied to clipboard");
          } else {
            setFlashStatus("Clipboard is not supported in this browser");
          }

          return;
        }

        const extension = exportConfig.format === "jpeg" ? "jpg" : exportConfig.format;
        const link = document.createElement("a");
        link.href = dataUrl;
        link.download = `${scene.title.replace(/\s+/g, "-").toLowerCase() || "meme"}.${extension}`;
        link.click();
        setFlashStatus("Export complete");
      } catch {
        setFlashStatus("Export failed");
      } finally {
        setIsBusy(false);
      }
    },
    [ensureCanvas, exportConfig, scene.title, setFlashStatus],
  );

  const shareProject = useCallback(async () => {
    const canvas = ensureCanvas();
    if (!canvas) {
      return;
    }

    setShareLabel("Sharing...");
    setIsBusy(true);

    try {
      const previewDataUrl = await canvas.exportImage({
        format: "png",
        scale: 1,
        transparent: false,
      });

      const response = await fetch("/api/projects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: scene.title,
          scene,
          previewDataUrl,
          published: true,
          authorName: localStorage.getItem("meme-forge-author") || "Guest",
        }),
      });

      if (!response.ok) {
        throw new Error("Unable to share");
      }

      const payload = await response.json();
      const shareUrl = `${window.location.origin}/meme/${payload.project.id}`;

      await navigator.clipboard.writeText(shareUrl);
      setShareLabel("Copied");
      setFlashStatus("Share link copied");

      setTimeout(() => {
        setShareLabel("Share");
      }, 1800);
    } catch {
      setShareLabel("Share");
      setFlashStatus("Share failed");
    } finally {
      setIsBusy(false);
    }
  }, [ensureCanvas, scene, setFlashStatus]);

  const applyCanvasResize = useCallback(() => {
    setCanvasSize(customWidth, customHeight, canvasResizeMode);
    setCanvasSizeOpen(false);
    setFlashStatus(`Canvas resized to ${customWidth} x ${customHeight}`);

    requestAnimationFrame(() => {
      canvasRef.current?.fitToScreen();
    });
  }, [canvasResizeMode, customHeight, customWidth, setCanvasSize, setFlashStatus]);

  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;
  const canPlaceOnHead = scene.layers.some(
    (layer) => selectedIds.includes(layer.id) && layer.type === "sticker" && !layer.locked && !layer.hidden,
  );

  return (
    <div className="grid h-full min-h-0 grid-rows-[52px_minmax(0,1fr)] gap-2 overflow-hidden">
      <div
        data-tour-id="top-toolbar"
        className="editor-toolbar-row cinema-toolbar panel hidden h-[52px] items-center gap-1 overflow-x-auto rounded-2xl px-2 text-xs lg:flex"
      >
        <button
          type="button"
          className="button-soft whitespace-nowrap px-2.5 py-1.5 font-semibold disabled:opacity-50"
          onClick={undo}
          disabled={!canUndo}
          title="Undo"
        >
          ↶ Undo
        </button>
        <button
          type="button"
          className="button-soft whitespace-nowrap px-2.5 py-1.5 font-semibold disabled:opacity-50"
          onClick={redo}
          disabled={!canRedo}
          title="Redo"
        >
          ↷ Redo
        </button>
        <div className="divider-token mx-1 h-5 w-px" />
        <button
          type="button"
          className="button-soft whitespace-nowrap px-2.5 py-1.5 font-semibold"
          onClick={onZoomOut}
          title="Canvas Zoom Out (Ctrl/Cmd -)"
        >
          －
        </button>
        <button
          type="button"
          className="button-soft whitespace-nowrap px-2.5 py-1.5 font-semibold"
          onClick={onZoomIn}
          title="Canvas Zoom In (Ctrl/Cmd +)"
        >
          ＋
        </button>
        <span className="chip-soft whitespace-nowrap rounded-full px-2.5 py-1.5 font-semibold">
          View {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          className="button-soft whitespace-nowrap px-2.5 py-1.5 font-semibold"
          onClick={onZoom100}
          title="Canvas Zoom 100% (Ctrl/Cmd 1)"
        >
          100%
        </button>
        <button
          type="button"
          className="button-soft whitespace-nowrap px-2.5 py-1.5 font-semibold"
          onClick={onFitToScreen}
          title="Reset Canvas View To 70% (Ctrl/Cmd 0)"
        >
          Reset 70%
        </button>
        <button
          type="button"
          className="button-soft whitespace-nowrap px-2.5 py-1.5 font-semibold"
          onClick={() => setCanvasSizeOpen(true)}
        >
          {scene.width}x{scene.height}
        </button>
        <div className="divider-token mx-1 h-5 w-px" />
        <button
          type="button"
          className="button-soft whitespace-nowrap px-2.5 py-1.5 font-semibold"
          onClick={shareProject}
          disabled={isBusy}
        >
          🔗 {shareLabel}
        </button>
        <button
          type="button"
          className="button-main whitespace-nowrap px-2.5 py-1.5 font-semibold"
          data-tour-id="export-button"
          onClick={() => setExportOpen(true)}
          disabled={isBusy}
        >
          ⬇ Export
        </button>
        <button
          type="button"
          className="button-soft whitespace-nowrap px-2.5 py-1.5 font-semibold"
          onClick={() => setTourOpen(true)}
        >
          ❔ Help Tour
        </button>
        <div className="divider-token mx-1 h-5 w-px" />
        <button
          type="button"
          className="button-soft whitespace-nowrap px-2.5 py-1.5 font-semibold"
          onClick={() => addTextWithPreset("classic")}
        >
          ✦ Headline
        </button>
        <button
          type="button"
          className="button-soft whitespace-nowrap px-2.5 py-1.5 font-semibold"
          onClick={() => addTextWithPreset("modern")}
        >
          ✎ Caption
        </button>
        <button
          type="button"
          className="button-soft whitespace-nowrap px-2.5 py-1.5 font-semibold disabled:opacity-50"
          onClick={centerSelectedHorizontally}
          disabled={selectedIds.length === 0}
        >
          ↔ Center
        </button>
        <button
          type="button"
          className="button-soft whitespace-nowrap px-2.5 py-1.5 font-semibold disabled:opacity-50"
          onClick={centerSelectedVertically}
          disabled={selectedIds.length === 0}
        >
          ↕ Center
        </button>
        <button
          type="button"
          className="button-soft whitespace-nowrap px-2.5 py-1.5 font-semibold disabled:opacity-50"
          onClick={duplicateSelected}
          disabled={selectedIds.length === 0}
        >
          ⎘ Copy
        </button>
        <button
          type="button"
          className="button-soft whitespace-nowrap px-2.5 py-1.5 font-semibold disabled:opacity-50"
          onClick={placeSelectedStickerOnHead}
          disabled={!canPlaceOnHead}
          title="Auto place selected sticker near character head"
        >
          👑 Place On Head
        </button>
      </div>

      <div className="flex min-h-0 flex-1 gap-2 overflow-hidden">
        <LeftSidebar
          className="hidden lg:flex"
          templates={templates}
          activeTab={activeSidebarTab}
          onTabChange={setActiveSidebarTab}
          onUploadImage={uploadImageFile}
          onAddEmoji={addEmoji}
          onAddTextPreset={addTextWithPreset}
        />

        <main
          data-tour-id="canvas-workspace"
          className="studio-stage workspace-fixed panel relative min-h-0 flex-1 overflow-hidden rounded-2xl p-0"
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
          }}
          onDrop={(event) => {
            event.preventDefault();

            const templatePayload = event.dataTransfer.getData("application/x-reya-template");
            if (templatePayload) {
              try {
                const parsed = JSON.parse(templatePayload) as { id?: string };
                if (parsed.id) {
                  const template = templates.find((item) => item.id === parsed.id);
                  if (template) {
                    const rect = event.currentTarget.getBoundingClientRect();
                    const localX = event.clientX - rect.left;
                    const localY = event.clientY - rect.top;
                    const centerX = rect.width / 2 + pan.x;
                    const centerY = rect.height / 2 + pan.y;
                    const safeZoom = Math.max(zoom, 0.001);
                    const sceneX = (localX - centerX) / safeZoom + scene.width / 2;
                    const sceneY = (localY - centerY) / safeZoom + scene.height / 2;

                    void addTemplateLayer(template, { x: sceneX, y: sceneY });
                    return;
                  }
                }
              } catch {
                // Ignore invalid template drag payload and continue with other drop handling.
              }
            }

            const stickerPayload = event.dataTransfer.getData("application/x-reya-sticker");
            if (stickerPayload) {
              try {
                const parsed = JSON.parse(stickerPayload) as { id?: string };
                if (parsed.id) {
                  const asset = STICKER_ASSETS.find((item) => item.id === parsed.id);
                  if (asset) {
                    const rect = event.currentTarget.getBoundingClientRect();
                    const localX = event.clientX - rect.left;
                    const localY = event.clientY - rect.top;
                    const centerX = rect.width / 2 + pan.x;
                    const centerY = rect.height / 2 + pan.y;
                    const safeZoom = Math.max(zoom, 0.001);
                    const sceneX = (localX - centerX) / safeZoom + scene.width / 2;
                    const sceneY = (localY - centerY) / safeZoom + scene.height / 2;

                    addStickerLayer(asset, { x: sceneX, y: sceneY });
                    setFlashStatus(`Sticker added: ${asset.name}`);
                    return;
                  }
                }
              } catch {
                // Ignore invalid sticker drag payload and continue with file drop.
              }
            }

            const file = event.dataTransfer.files?.[0];
            if (file) {
              uploadImageFile(file, false);
            }
          }}
        >
          <div className="pointer-events-none absolute -left-16 bottom-16 z-0 h-36 w-36 rounded-full bg-[rgba(71,242,132,0.12)] blur-2xl" />
          <div className="pointer-events-none absolute -right-20 top-20 z-0 h-40 w-40 rounded-full bg-[rgba(255,255,255,0.08)] blur-2xl" />
          <div className="pointer-events-none absolute inset-x-5 top-2 z-10 h-px bg-gradient-to-r from-transparent via-[rgba(255,255,255,0.34)] to-transparent" />

          {statusMessage ? (
            <div className="surface-muted text-primary-token pointer-events-none absolute bottom-3 left-3 z-20 rounded-lg px-3 py-1 text-xs">
              {statusMessage}
            </div>
          ) : null}

          <WorkspaceCanvas ref={canvasRef} onDoubleClickText={onDoubleClickText} />
        </main>

        <RightSidebar className="hidden lg:flex" />
      </div>

      <div className="panel fixed bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full px-2 py-2 lg:hidden">
        <button
          type="button"
          className="button-soft rounded-full px-3 py-2 text-xs font-semibold"
          onClick={() => setMobilePanel((value) => (value === "tools" ? null : "tools"))}
        >
          Tools
        </button>
        <button
          type="button"
          className="button-soft rounded-full px-3 py-2 text-xs font-semibold"
          onClick={() => setMobilePanel((value) => (value === "layers" ? null : "layers"))}
        >
          Layers
        </button>
        <button
          type="button"
          className="button-soft rounded-full px-3 py-2 text-xs font-semibold"
          onClick={() => setCanvasSizeOpen(true)}
        >
          Size
        </button>
        <button
          type="button"
          className="button-main rounded-full px-3 py-2 text-xs font-semibold"
          onClick={() => setExportOpen(true)}
        >
          Export
        </button>
        <button
          type="button"
          className="button-soft rounded-full px-3 py-2 text-xs font-semibold"
          onClick={() => setTourOpen(true)}
        >
          Help
        </button>
      </div>

      {mobilePanel ? (
        <div className="overlay-scrim fixed inset-0 z-40 p-3 lg:hidden" onClick={() => setMobilePanel(null)}>
          <div className="h-full" onClick={(event) => event.stopPropagation()}>
            {mobilePanel === "tools" ? (
              <LeftSidebar
                className="flex h-full w-full min-w-0"
                templates={templates}
                activeTab={activeSidebarTab}
                onTabChange={setActiveSidebarTab}
                onUploadImage={uploadImageFile}
                onAddEmoji={addEmoji}
                onAddTextPreset={addTextWithPreset}
              />
            ) : (
              <RightSidebar className="flex h-full w-full min-w-0" />
            )}
          </div>
        </div>
      ) : null}

      {canvasSizeOpen ? (
        <div className="overlay-scrim fixed inset-0 z-50 flex items-center justify-center p-3">
          <div className="panel w-full max-w-xl rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="display-font text-primary-token text-4xl">Canvas Size</h3>
              <button
                type="button"
                className="button-soft rounded-md px-2 py-1 text-sm"
                onClick={() => setCanvasSizeOpen(false)}
              >
                Close
              </button>
            </div>

            <div className="text-secondary-token space-y-4 text-sm">
              <div>
                <p className="text-muted-token mb-2 text-xs font-semibold uppercase tracking-[0.18em]">Aspect Presets</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {CANVAS_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className="button-soft rounded-lg px-3 py-2 text-left"
                      onClick={() => {
                        setCustomWidth(preset.width);
                        setCustomHeight(preset.height);
                      }}
                    >
                      <div className="text-xs font-semibold">{preset.label}</div>
                      <div className="text-muted-token text-[11px]">
                        {preset.width} x {preset.height}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-muted-token text-xs font-semibold uppercase tracking-wide">Width</span>
                  <input
                    type="number"
                    min={200}
                    max={4096}
                    value={customWidth}
                    onChange={(event) => setCustomWidth(Number(event.target.value))}
                    className="input-dark w-full rounded-lg px-3 py-2"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-muted-token text-xs font-semibold uppercase tracking-wide">Height</span>
                  <input
                    type="number"
                    min={200}
                    max={4096}
                    value={customHeight}
                    onChange={(event) => setCustomHeight(Number(event.target.value))}
                    className="input-dark w-full rounded-lg px-3 py-2"
                  />
                </label>
              </div>

              <div>
                <p className="text-muted-token mb-2 text-xs font-semibold uppercase tracking-[0.18em]">Resize Method</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  <button
                    type="button"
                    className={`rounded-lg px-3 py-2 text-left ${
                      canvasResizeMode === "fit-content" ? "button-main" : "button-soft"
                    }`}
                    onClick={() => setCanvasResizeMode("fit-content")}
                  >
                    Fit Content
                  </button>
                  <button
                    type="button"
                    className={`rounded-lg px-3 py-2 text-left ${
                      canvasResizeMode === "crop" ? "button-main" : "button-soft"
                    }`}
                    onClick={() => setCanvasResizeMode("crop")}
                  >
                    Crop
                  </button>
                  <button
                    type="button"
                    className={`rounded-lg px-3 py-2 text-left ${
                      canvasResizeMode === "scale-objects" ? "button-main" : "button-soft"
                    }`}
                    onClick={() => setCanvasResizeMode("scale-objects")}
                  >
                    Scale Objects
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="button-soft rounded-lg px-3 py-2"
                  onClick={() => {
                    setCustomWidth(scene.width);
                    setCustomHeight(scene.height);
                  }}
                >
                  Reset
                </button>
                <button type="button" className="button-main rounded-lg px-3 py-2" onClick={applyCanvasResize}>
                  Apply Size
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {exportOpen ? (
        <div className="overlay-scrim fixed inset-0 z-50 flex items-center justify-center p-3">
          <div className="panel export-modal w-full max-w-md rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="display-font export-heading text-4xl">Export Meme</h3>
              <button
                type="button"
                className="button-soft rounded-md px-2 py-1 text-sm"
                onClick={() => setExportOpen(false)}
              >
                Close
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <label className="block space-y-1">
                <span className="export-label text-xs font-semibold uppercase tracking-[0.2em]">Format</span>
                <select
                  className="export-select w-full rounded-lg px-3 py-2"
                  value={exportConfig.format}
                  onChange={(event) =>
                    setExportConfig((config) => ({
                      ...config,
                      format: event.target.value as ExportOptions["format"],
                    }))
                  }
                >
                  <option value="png">PNG</option>
                  <option value="jpeg">JPG</option>
                  <option value="webp">WebP</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="export-label text-xs font-semibold uppercase tracking-[0.2em]">Scale</span>
                <div className="grid grid-cols-3 gap-2">
                  {[1, 2, 4].map((scale) => (
                    <button
                      key={scale}
                      type="button"
                      className={`rounded-lg px-3 py-2 font-semibold ${
                        exportConfig.scale === scale ? "button-main" : "button-soft"
                      }`}
                      onClick={() => setExportConfig((config) => ({ ...config, scale }))}
                    >
                      {scale}x
                    </button>
                  ))}
                </div>
              </label>

              <label className="export-check inline-flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={exportConfig.transparent}
                  onChange={(event) =>
                    setExportConfig((config) => ({
                      ...config,
                      transparent: event.target.checked,
                    }))
                  }
                />
                Transparent background
              </label>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className="button-main rounded-lg px-3 py-2 font-semibold disabled:opacity-70"
                  onClick={() => exportImage(false)}
                  disabled={isBusy}
                >
                  Download
                </button>
                <button
                  type="button"
                  className="button-soft rounded-lg px-3 py-2 font-semibold disabled:opacity-70"
                  onClick={() => exportImage(true)}
                  disabled={isBusy}
                >
                  Copy Image
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <CartoonTour
        open={tourOpen}
        onClose={(completed) => {
          setTourOpen(false);
          if (!completed) {
            return;
          }

          try {
            localStorage.setItem(TOUR_STORAGE_KEY, "done");
          } catch {
            // Ignore storage write errors.
          }
        }}
      />
    </div>
  );
}
