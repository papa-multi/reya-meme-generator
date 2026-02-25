"use client";

import Link from "next/link";

interface TopBarProps {
  title: string;
  canvasLabel: string;
  onTitleChange: (value: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onZoom100: () => void;
  onFitToScreen: () => void;
  onOpenCanvasSize: () => void;
  zoomPercent: number;
  onExport: () => void;
  onShare: () => void;
  shareLabel?: string;
  statusMessage?: string;
}

export function TopBar({
  title,
  canvasLabel,
  onTitleChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onZoomOut,
  onZoomIn,
  onZoom100,
  onFitToScreen,
  onOpenCanvasSize,
  zoomPercent,
  onExport,
  onShare,
  shareLabel,
  statusMessage,
}: TopBarProps) {
  return (
    <header className="panel relative z-20 flex flex-wrap items-center gap-3 px-3 py-3 md:flex-nowrap">
      <div className="flex min-w-0 flex-1 items-center gap-2 md:gap-3">
        <h1 className="display-font text-primary-token text-3xl tracking-[0.08em]">Reya Studio</h1>
        <input
          value={title}
          onChange={(event) => onTitleChange(event.target.value)}
          className="input-dark min-w-0 flex-1 rounded-lg px-3 py-2 text-sm"
          placeholder="Meme title"
          maxLength={80}
          spellCheck={false}
          aria-label="Meme title"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <div className="surface-muted flex items-center gap-1 rounded-xl px-1 py-1">
          <button
            type="button"
            className="button-soft px-3 py-2 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Cmd/Ctrl+Z)"
          >
            Undo
          </button>
          <button
            type="button"
            className="button-soft px-3 py-2 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Cmd/Ctrl+Shift+Z)"
          >
            Redo
          </button>
        </div>

        <div className="surface-muted flex items-center gap-1 rounded-xl px-1 py-1">
          <button type="button" onClick={onZoomOut} className="button-soft px-3 py-2" title="Zoom Out">
            -
          </button>
          <button type="button" onClick={onFitToScreen} className="button-soft px-3 py-2" title="Fit to Screen">
            {zoomPercent}%
          </button>
          <button type="button" onClick={onZoomIn} className="button-soft px-3 py-2" title="Zoom In">
            +
          </button>
          <button type="button" className="button-soft px-3 py-2" onClick={onZoom100}>
            100%
          </button>
          <button type="button" className="button-soft px-3 py-2" onClick={onOpenCanvasSize}>
            {canvasLabel}
          </button>
        </div>

        <button type="button" className="button-main px-3 py-2" onClick={onExport}>
          Export
        </button>
        <button type="button" className="button-main px-3 py-2" onClick={onShare}>
          {shareLabel ?? "Share"}
        </button>

        <Link className="button-soft px-3 py-2" href="/gallery">
          Gallery
        </Link>
      </div>

      {statusMessage ? (
        <div className="panel text-primary-token absolute -bottom-10 left-2 rounded-lg px-3 py-1 text-xs shadow-lg">
          {statusMessage}
        </div>
      ) : null}
    </header>
  );
}
