"use client";

import { useEffect, useMemo, useState } from "react";

interface CartoonTourProps {
  open: boolean;
  onClose: (completed: boolean) => void;
}

type TourStep = {
  id: string;
  title: string;
  description: string;
  targetId?: string;
};

const TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    title: "Cartoon Coach",
    description: "Welcome to Reya Studio. Let's do a quick tour so you can create faster.",
  },
  {
    id: "canvas",
    title: "Your Canvas",
    description: "This framed area is your artboard. Drag, resize, rotate, and build your meme scene here.",
    targetId: "canvas-workspace",
  },
  {
    id: "templates",
    title: "Templates Panel",
    description: "Template and sticker assets live here. Pick one to start instantly.",
    targetId: "left-panel",
  },
  {
    id: "upload",
    title: "Upload Tab",
    description: "Use Upload to bring your own images, then position and scale them your way.",
    targetId: "upload-tab",
  },
  {
    id: "toolbar",
    title: "Main Tools",
    description: "Undo, zoom, size, and quick actions are in this top toolbar.",
    targetId: "top-toolbar",
  },
  {
    id: "properties",
    title: "Properties + Layers",
    description: "Fine tune position, style, and layer order from the right panel.",
    targetId: "right-panel",
  },
  {
    id: "export",
    title: "Export + Share",
    description: "Use Export when your design is ready. Share creates remix links.",
    targetId: "export-button",
  },
];

export function CartoonTour({ open, onClose }: CartoonTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 720 });

  const step = TOUR_STEPS[stepIndex];

  useEffect(() => {
    if (!open) {
      return;
    }
    setStepIndex(0);
  }, [open]);

  useEffect(() => {
    if (!open) {
      setTargetRect(null);
      return;
    }

    const updateRect = () => {
      if (!step.targetId) {
        setTargetRect(null);
        return;
      }

      const target = document.querySelector<HTMLElement>(`[data-tour-id="${step.targetId}"]`);
      if (!target) {
        setTargetRect(null);
        return;
      }

      const rect = target.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        setTargetRect(null);
        return;
      }

      setTargetRect(rect);
    };

    updateRect();
    const raf = requestAnimationFrame(updateRect);
    window.addEventListener("resize", updateRect);
    window.addEventListener("scroll", updateRect, true);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", updateRect);
      window.removeEventListener("scroll", updateRect, true);
    };
  }, [open, step.targetId]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const updateViewport = () => {
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };

    updateViewport();
    window.addEventListener("resize", updateViewport);

    return () => {
      window.removeEventListener("resize", updateViewport);
    };
  }, [open]);

  const spotlight = useMemo(() => {
    if (!targetRect) {
      return null;
    }

    const padding = 10;
    const top = Math.max(8, targetRect.top - padding);
    const left = Math.max(8, targetRect.left - padding);
    const width = Math.min(viewport.width - left - 8, targetRect.width + padding * 2);
    const height = Math.min(viewport.height - top - 8, targetRect.height + padding * 2);

    return { top, left, width, height };
  }, [targetRect, viewport.height, viewport.width]);

  const bubbleStyle = useMemo(() => {
    const width = 340;
    const height = 230;

    if (!targetRect) {
      return {
        left: Math.max(16, viewport.width / 2 - width / 2),
        top: Math.max(16, Math.min(viewport.height - height - 16, 52)),
      };
    }

    let left = targetRect.right + 18;
    if (left + width > viewport.width - 16) {
      left = targetRect.left - width - 18;
    }
    if (left < 16) {
      left = Math.max(16, viewport.width / 2 - width / 2);
    }

    let top = targetRect.top;
    if (top + height > viewport.height - 16) {
      top = viewport.height - height - 16;
    }
    if (top < 16) {
      top = 16;
    }

    return { left, top };
  }, [targetRect, viewport.height, viewport.width]);

  if (!open) {
    return null;
  }

  const isLast = stepIndex === TOUR_STEPS.length - 1;
  const progress = ((stepIndex + 1) / TOUR_STEPS.length) * 100;

  return (
    <div className="tour-overlay">
      {spotlight ? (
        <div
          className="tour-spotlight"
          style={{
            top: spotlight.top,
            left: spotlight.left,
            width: spotlight.width,
            height: spotlight.height,
          }}
        />
      ) : null}

      {spotlight ? (
        <div
          className="tour-pointer"
          style={{
            left: spotlight.left + spotlight.width / 2 - 10,
            top: Math.max(8, spotlight.top - 26),
          }}
        />
      ) : null}

      <div className="tour-bubble" style={{ left: bubbleStyle.left, top: bubbleStyle.top }}>
        <div className="tour-bubble-head">
          <span>{step.title}</span>
          <span className="tour-step-count">
            Step {stepIndex + 1}/{TOUR_STEPS.length}
          </span>
        </div>
        <p className="tour-text">{step.description}</p>
        <div className="tour-progress-track">
          <div className="tour-progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <div className="tour-actions">
          <button
            type="button"
            className="button-soft rounded-full px-3 py-2 text-xs font-bold"
            onClick={() => onClose(false)}
          >
            Skip
          </button>
          <button
            type="button"
            className="button-soft rounded-full px-3 py-2 text-xs font-bold disabled:opacity-50"
            disabled={stepIndex === 0}
            onClick={() => setStepIndex((value) => Math.max(0, value - 1))}
          >
            Back
          </button>
          <button
            type="button"
            className="button-main rounded-full px-3 py-2 text-xs font-black"
            onClick={() => {
              if (isLast) {
                onClose(true);
                return;
              }
              setStepIndex((value) => Math.min(TOUR_STEPS.length - 1, value + 1));
            }}
          >
            {isLast ? "Finish" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
