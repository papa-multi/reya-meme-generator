"use client";

import { useEffect } from "react";
import { useEditorStore } from "@/store/editor-store";

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  const tag = target.tagName.toLowerCase();
  return (
    tag === "input" ||
    tag === "textarea" ||
    tag === "select" ||
    target.isContentEditable
  );
}

export function useKeyboardShortcuts(options?: {
  onFitToScreen?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onZoom100?: () => void;
}) {
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const duplicateSelected = useEditorStore((state) => state.duplicateSelected);
  const deleteSelected = useEditorStore((state) => state.deleteSelected);
  const nudgeSelected = useEditorStore((state) => state.nudgeSelected);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) {
        return;
      }

      const meta = event.metaKey || event.ctrlKey;

      if (meta && event.key.toLowerCase() === "z" && !event.shiftKey) {
        event.preventDefault();
        undo();
        return;
      }

      if ((meta && event.shiftKey && event.key.toLowerCase() === "z") || (meta && event.key.toLowerCase() === "y")) {
        event.preventDefault();
        redo();
        return;
      }

      if (meta && event.key.toLowerCase() === "d") {
        event.preventDefault();
        duplicateSelected();
        return;
      }

      if (meta && (event.key === "=" || event.key === "+" || event.code === "NumpadAdd")) {
        event.preventDefault();
        options?.onZoomIn?.();
        return;
      }

      if (meta && (event.key === "-" || event.code === "NumpadSubtract")) {
        event.preventDefault();
        options?.onZoomOut?.();
        return;
      }

      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        deleteSelected();
        return;
      }

      if (event.key.startsWith("Arrow")) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;

        if (event.key === "ArrowUp") {
          nudgeSelected(0, -step);
        }
        if (event.key === "ArrowDown") {
          nudgeSelected(0, step);
        }
        if (event.key === "ArrowLeft") {
          nudgeSelected(-step, 0);
        }
        if (event.key === "ArrowRight") {
          nudgeSelected(step, 0);
        }
      }

      if (meta && event.key === "0") {
        event.preventDefault();
        options?.onFitToScreen?.();
        return;
      }

      if (meta && event.key === "1") {
        event.preventDefault();
        options?.onZoom100?.();
      }
    };

    window.addEventListener("keydown", handler);

    return () => {
      window.removeEventListener("keydown", handler);
    };
  }, [deleteSelected, duplicateSelected, nudgeSelected, options, redo, undo]);
}
