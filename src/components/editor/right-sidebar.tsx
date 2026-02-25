"use client";

import { LayersPanel } from "@/components/editor/layers-panel";
import { PropertiesPanel } from "@/components/editor/properties-panel";
import { DEFAULT_ARTBOARD_BACKGROUND } from "@/lib/scene-utils";
import { useEditorStore } from "@/store/editor-store";

interface RightSidebarProps {
  className?: string;
}

export function RightSidebar({ className }: RightSidebarProps) {
  const scene = useEditorStore((state) => state.scene);
  const showGrid = useEditorStore((state) => state.showGrid);
  const showSafeGuides = useEditorStore((state) => state.showSafeGuides);
  const snapEnabled = useEditorStore((state) => state.snapEnabled);
  const constrainToArtboard = useEditorStore((state) => state.constrainToArtboard);
  const setBackground = useEditorStore((state) => state.setBackground);
  const setShowGrid = useEditorStore((state) => state.setShowGrid);
  const setShowSafeGuides = useEditorStore((state) => state.setShowSafeGuides);
  const setSnapEnabled = useEditorStore((state) => state.setSnapEnabled);
  const setConstrainToArtboard = useEditorStore((state) => state.setConstrainToArtboard);

  return (
    <aside
      data-tour-id="right-panel"
      className={`panel h-full w-[300px] min-w-[300px] flex-col overflow-hidden rounded-2xl xl:w-[330px] xl:min-w-[330px] ${className ?? ""}`}
    >
      <div className="flex items-center justify-end border-b border-[var(--border)] p-3">
        <div className="text-secondary-token flex items-center gap-2 text-xs">
          <label className="toggle-chip">
            <input
              type="checkbox"
              checked={snapEnabled}
              onChange={(event) => setSnapEnabled(event.target.checked)}
            />
            <span>Snap</span>
          </label>
          <label className="toggle-chip">
            <input
              type="checkbox"
              checked={constrainToArtboard}
              onChange={(event) => setConstrainToArtboard(event.target.checked)}
            />
            <span>Constrain</span>
          </label>
          <label className="toggle-chip">
            <input
              type="checkbox"
              checked={showGrid}
              onChange={(event) => setShowGrid(event.target.checked)}
            />
            <span>Grid</span>
          </label>
          <label className="toggle-chip">
            <input
              type="checkbox"
              checked={showSafeGuides}
              onChange={(event) => setShowSafeGuides(event.target.checked)}
            />
            <span>Guides</span>
          </label>
        </div>
      </div>

      <div className="scroll-thin flex-1 space-y-4 overflow-y-auto p-3">
        <div className="surface-muted rounded-xl p-3">
          <div className="text-muted-token mb-2 text-xs font-semibold uppercase tracking-[0.18em]">Artboard</div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setBackground(DEFAULT_ARTBOARD_BACKGROUND)}
              className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                scene.background ? "button-main" : "button-soft"
              }`}
            >
              Dark Background
            </button>
            <button
              type="button"
              onClick={() => setBackground(null)}
              className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                scene.background === null ? "button-main" : "button-soft"
              }`}
            >
              Transparent
            </button>
          </div>
        </div>
        <PropertiesPanel />
        <div className="divider-token h-px" />
        <LayersPanel />
      </div>
    </aside>
  );
}
