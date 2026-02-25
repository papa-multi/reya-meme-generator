"use client";

import { useMemo } from "react";
import { useEditorStore } from "@/store/editor-store";
import type { MemeLayer, TextLayer } from "@/types/editor";

function numberValue(value: string, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clampRange(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function updateLayerNumber(
  layer: MemeLayer,
  key: keyof MemeLayer,
  value: string,
  updater: (id: string, patch: Partial<MemeLayer>) => void,
) {
  updater(layer.id, { [key]: numberValue(value, layer[key] as number) } as Partial<MemeLayer>);
}

function estimateAutoFitFontSize(layer: TextLayer): number {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) {
    return layer.fontSize;
  }

  const minSize = 12;
  const maxSize = 240;
  const text = layer.text.trim() || "TEXT";
  const lineHeight = Math.max(layer.lineHeight, 0.8);
  const lines = text.split("\n");
  const usableWidth = Math.max(20, layer.width - 12);
  const usableHeight = Math.max(20, layer.height - 12);

  for (let size = maxSize; size >= minSize; size -= 2) {
    context.font = `${layer.fontWeight >= 700 ? "bold " : ""}${size}px ${layer.fontFamily}`;
    const widestLine = lines.reduce((max, line) => Math.max(max, context.measureText(line).width), 0);
    const blockHeight = lines.length * size * lineHeight;

    if (widestLine <= usableWidth && blockHeight <= usableHeight) {
      return size;
    }
  }

  return minSize;
}

export function PropertiesPanel() {
  const scene = useEditorStore((state) => state.scene);
  const selectedIds = useEditorStore((state) => state.selectedIds);
  const updateLayer = useEditorStore((state) => state.updateLayer);
  const updateSelectedLayers = useEditorStore((state) => state.updateSelectedLayers);
  const bringSelectedToFront = useEditorStore((state) => state.bringSelectedToFront);
  const sendSelectedToBack = useEditorStore((state) => state.sendSelectedToBack);
  const centerSelectedHorizontally = useEditorStore((state) => state.centerSelectedHorizontally);
  const centerSelectedVertically = useEditorStore((state) => state.centerSelectedVertically);
  const setKeepAspectOnResize = useEditorStore((state) => state.setKeepAspectOnResize);
  const keepAspectOnResize = useEditorStore((state) => state.keepAspectOnResize);

  const selectedLayers = useMemo(
    () => scene.layers.filter((layer) => selectedIds.includes(layer.id)),
    [scene.layers, selectedIds],
  );

  if (selectedLayers.length === 0) {
    return (
      <div className="surface-dashed text-muted-token rounded-xl p-4 text-sm">
        Select a layer to edit position, size, style, and precision controls.
      </div>
    );
  }

  const layer = selectedLayers[0];
  const multiSelect = selectedLayers.length > 1;

  return (
    <div className="space-y-4 text-sm">
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="text-muted-token text-xs font-semibold">X</span>
          <input
            value={Math.round(layer.x)}
            type="number"
            onChange={(event) =>
              multiSelect
                ? updateSelectedLayers({ x: numberValue(event.target.value, layer.x) })
                : updateLayerNumber(layer, "x", event.target.value, updateLayer)
            }
            className="input-dark w-full rounded-lg px-2 py-1"
          />
        </label>
        <label className="space-y-1">
          <span className="text-muted-token text-xs font-semibold">Y</span>
          <input
            value={Math.round(layer.y)}
            type="number"
            onChange={(event) =>
              multiSelect
                ? updateSelectedLayers({ y: numberValue(event.target.value, layer.y) })
                : updateLayerNumber(layer, "y", event.target.value, updateLayer)
            }
            className="input-dark w-full rounded-lg px-2 py-1"
          />
        </label>
        <label className="space-y-1">
          <span className="text-muted-token text-xs font-semibold">Width</span>
          <input
            value={Math.round(layer.width)}
            type="number"
            onChange={(event) => updateLayerNumber(layer, "width", event.target.value, updateLayer)}
            className="input-dark w-full rounded-lg px-2 py-1"
          />
        </label>
        <label className="space-y-1">
          <span className="text-muted-token text-xs font-semibold">Height</span>
          <input
            value={Math.round(layer.height)}
            type="number"
            onChange={(event) => updateLayerNumber(layer, "height", event.target.value, updateLayer)}
            className="input-dark w-full rounded-lg px-2 py-1"
          />
        </label>
        <label className="space-y-1">
          <span className="text-muted-token text-xs font-semibold">Rotation</span>
          <input
            value={Math.round(layer.rotation)}
            type="number"
            onChange={(event) => updateLayerNumber(layer, "rotation", event.target.value, updateLayer)}
            className="input-dark w-full rounded-lg px-2 py-1"
          />
        </label>
        <label className="space-y-1">
          <span className="text-muted-token text-xs font-semibold">Opacity</span>
          <input
            value={Number(layer.opacity.toFixed(2))}
            type="number"
            min={0}
            max={1}
            step={0.05}
            onChange={(event) => updateLayer(layer.id, { opacity: numberValue(event.target.value, layer.opacity) })}
            className="input-dark w-full rounded-lg px-2 py-1"
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="button-soft rounded-lg px-2 py-1 text-xs font-semibold"
          onClick={centerSelectedHorizontally}
        >
          Center Horizontally
        </button>
        <button
          type="button"
          className="button-soft rounded-lg px-2 py-1 text-xs font-semibold"
          onClick={centerSelectedVertically}
        >
          Center Vertically
        </button>
        <button
          type="button"
          className="button-soft rounded-lg px-2 py-1 text-xs font-semibold"
          onClick={bringSelectedToFront}
        >
          Bring To Front
        </button>
        <button
          type="button"
          className="button-soft rounded-lg px-2 py-1 text-xs font-semibold"
          onClick={sendSelectedToBack}
        >
          Send To Back
        </button>
        <button
          type="button"
          className="button-soft rounded-lg px-2 py-1 text-xs font-semibold"
          onClick={() => updateLayer(layer.id, { flipX: !layer.flipX })}
        >
          Flip Horizontal
        </button>
        <button
          type="button"
          className="button-soft rounded-lg px-2 py-1 text-xs font-semibold"
          onClick={() => updateLayer(layer.id, { flipY: !layer.flipY })}
        >
          Flip Vertical
        </button>
        <button
          type="button"
          className={`rounded-lg px-2 py-1 text-xs font-semibold ${
            keepAspectOnResize ? "button-main" : "button-soft"
          }`}
          onClick={() => setKeepAspectOnResize(!keepAspectOnResize)}
        >
          Keep Aspect Ratio
        </button>
      </div>

      <p className="text-muted-token text-xs">
        Transform tips: hold <strong>Shift</strong> to keep aspect ratio and <strong>Alt/Option</strong> to scale from center.
      </p>

      {layer.type === "text" ? <TextStyleEditor layer={layer} /> : null}

      {(layer.type === "image" || layer.type === "sticker") && !multiSelect ? (
        <div className="surface-muted space-y-2 rounded-xl p-3">
          <div className="text-muted-token text-xs font-semibold uppercase tracking-[0.18em]">Image Controls</div>
          <label className="block space-y-1">
            <span className="text-secondary-token text-xs">Blur</span>
            <input
              type="range"
              min={0}
              max={20}
              step={1}
              value={layer.blur}
              onChange={(event) => updateLayer(layer.id, { blur: Number(event.target.value) })}
              className="w-full"
            />
          </label>

          <div className="pt-1">
            <div className="text-secondary-token mb-2 text-xs font-semibold">Crop</div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-secondary-token text-xs">Left ({Math.round((layer.cropLeft ?? 0) * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={0.45}
                  step={0.01}
                  value={layer.cropLeft ?? 0}
                  onChange={(event) =>
                    updateLayer(layer.id, { cropLeft: clampRange(Number(event.target.value), 0, 0.45) })
                  }
                  className="w-full"
                />
              </label>
              <label className="space-y-1">
                <span className="text-secondary-token text-xs">
                  Right ({Math.round((layer.cropRight ?? 0) * 100)}%)
                </span>
                <input
                  type="range"
                  min={0}
                  max={0.45}
                  step={0.01}
                  value={layer.cropRight ?? 0}
                  onChange={(event) =>
                    updateLayer(layer.id, { cropRight: clampRange(Number(event.target.value), 0, 0.45) })
                  }
                  className="w-full"
                />
              </label>
              <label className="space-y-1">
                <span className="text-secondary-token text-xs">Top ({Math.round((layer.cropTop ?? 0) * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={0.45}
                  step={0.01}
                  value={layer.cropTop ?? 0}
                  onChange={(event) =>
                    updateLayer(layer.id, { cropTop: clampRange(Number(event.target.value), 0, 0.45) })
                  }
                  className="w-full"
                />
              </label>
              <label className="space-y-1">
                <span className="text-secondary-token text-xs">
                  Bottom ({Math.round((layer.cropBottom ?? 0) * 100)}%)
                </span>
                <input
                  type="range"
                  min={0}
                  max={0.45}
                  step={0.01}
                  value={layer.cropBottom ?? 0}
                  onChange={(event) =>
                    updateLayer(layer.id, { cropBottom: clampRange(Number(event.target.value), 0, 0.45) })
                  }
                  className="w-full"
                />
              </label>
            </div>
            <button
              type="button"
              className="button-soft mt-2 rounded-lg px-2 py-1 text-xs font-semibold"
              onClick={() =>
                updateLayer(layer.id, {
                  cropLeft: 0,
                  cropRight: 0,
                  cropTop: 0,
                  cropBottom: 0,
                })
              }
            >
              Reset Crop
            </button>
          </div>
        </div>
      ) : null}

      {layer.type === "shape" && !multiSelect ? (
        <div className="surface-muted space-y-2 rounded-xl p-3">
          <div className="text-muted-token text-xs font-semibold uppercase tracking-[0.18em]">Shape Style</div>
          <label className="block space-y-1">
            <span className="text-secondary-token text-xs">Fill</span>
            <input
              type="color"
              value={layer.fill.slice(0, 7)}
              onChange={(event) => updateLayer(layer.id, { fill: event.target.value })}
              className="color-input-dark"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-secondary-token text-xs">Stroke</span>
            <input
              type="color"
              value={layer.stroke.slice(0, 7)}
              onChange={(event) => updateLayer(layer.id, { stroke: event.target.value })}
              className="color-input-dark"
            />
          </label>
        </div>
      ) : null}
    </div>
  );
}

function TextStyleEditor({ layer }: { layer: TextLayer }) {
  const updateLayer = useEditorStore((state) => state.updateLayer);

  return (
    <div className="surface-muted space-y-2 rounded-xl p-3">
      <div className="text-muted-token text-xs font-semibold uppercase tracking-[0.18em]">Text Style</div>

      <label className="block space-y-1">
        <span className="text-secondary-token text-xs">Caption</span>
        <textarea
          value={layer.text}
          rows={3}
          className="textarea-dark w-full rounded-lg px-2 py-1"
          onChange={(event) => updateLayer(layer.id, { text: event.target.value })}
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="text-secondary-token text-xs">Font Size</span>
          <input
            type="number"
            value={layer.fontSize}
            className="input-dark w-full rounded-lg px-2 py-1"
            onChange={(event) => updateLayer(layer.id, { fontSize: Number(event.target.value) })}
          />
        </label>
        <label className="space-y-1">
          <span className="text-secondary-token text-xs">Stroke Width</span>
          <input
            type="number"
            value={layer.strokeWidth}
            className="input-dark w-full rounded-lg px-2 py-1"
            onChange={(event) => updateLayer(layer.id, { strokeWidth: Number(event.target.value) })}
          />
        </label>
        <label className="space-y-1">
          <span className="text-secondary-token text-xs">Line Spacing</span>
          <input
            type="number"
            step="0.05"
            value={layer.lineHeight}
            className="input-dark w-full rounded-lg px-2 py-1"
            onChange={(event) => updateLayer(layer.id, { lineHeight: Number(event.target.value) })}
          />
        </label>
        <label className="space-y-1">
          <span className="text-secondary-token text-xs">Letter Spacing</span>
          <input
            type="number"
            step="0.5"
            value={layer.letterSpacing}
            className="input-dark w-full rounded-lg px-2 py-1"
            onChange={(event) => updateLayer(layer.id, { letterSpacing: Number(event.target.value) })}
          />
        </label>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <label className="space-y-1">
          <span className="text-secondary-token text-xs">Fill</span>
          <input
            type="color"
            value={layer.fill.slice(0, 7)}
            onChange={(event) => updateLayer(layer.id, { fill: event.target.value })}
            className="color-input-dark"
          />
        </label>
        <label className="space-y-1">
          <span className="text-secondary-token text-xs">Stroke</span>
          <input
            type="color"
            value={layer.stroke.slice(0, 7)}
            onChange={(event) => updateLayer(layer.id, { stroke: event.target.value })}
            className="color-input-dark"
          />
        </label>
        <label className="space-y-1">
          <span className="text-secondary-token text-xs">Shadow</span>
          <input
            type="color"
            value={layer.shadowColor.slice(0, 7)}
            onChange={(event) => updateLayer(layer.id, { shadowColor: event.target.value })}
            className="color-input-dark"
          />
        </label>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {(["left", "center", "right"] as const).map((align) => (
          <button
            key={align}
            type="button"
            className={`rounded-lg px-2 py-1 text-xs font-semibold ${
              layer.align === align ? "button-main" : "button-soft"
            }`}
            onClick={() => updateLayer(layer.id, { align })}
          >
            {align}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="button-soft w-full rounded-lg px-2 py-1 text-xs font-semibold"
        onClick={() =>
          updateLayer(layer.id, {
            autoFit: true,
            fontSize: estimateAutoFitFontSize(layer),
          })
        }
      >
        Auto-Fit Text
      </button>
    </div>
  );
}
