"use client";

import Link from "next/link";
import { useState } from "react";

interface MemeDetailActionsProps {
  projectId: string;
  initialLikes: number;
  previewDataUrl: string;
}

export function MemeDetailActions({ projectId, initialLikes, previewDataUrl }: MemeDetailActionsProps) {
  const [likes, setLikes] = useState(initialLikes);
  const [status, setStatus] = useState<string>();

  const like = async () => {
    const response = await fetch(`/api/projects/${projectId}/like`, { method: "POST" });
    if (!response.ok) {
      setStatus("Could not like right now");
      return;
    }

    const data = await response.json();
    setLikes(data.likes);
    setStatus("Liked");
  };

  const report = async () => {
    const response = await fetch(`/api/projects/${projectId}/report`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ reason: "user-report" }),
    });

    if (!response.ok) {
      setStatus("Could not submit report");
      return;
    }

    setStatus("Report submitted");
  };

  const download = () => {
    const link = document.createElement("a");
    link.href = previewDataUrl;
    link.download = `${projectId}.png`;
    link.click();
  };

  const copyShare = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setStatus("Link copied");
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={like} className="button-main rounded-lg px-3 py-2 text-sm font-semibold">
          👍 Like ({likes})
        </button>
        <button type="button" onClick={download} className="button-soft rounded-lg px-3 py-2 text-sm font-semibold">
          Download
        </button>
        <button type="button" onClick={copyShare} className="button-soft rounded-lg px-3 py-2 text-sm font-semibold">
          Share
        </button>
        <button type="button" onClick={report} className="button-soft rounded-lg px-3 py-2 text-sm font-semibold">
          Report
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href={`/?remix=${projectId}`} className="button-main rounded-lg px-3 py-2 text-sm font-semibold">
          Remix This
        </Link>
        <Link href="/gallery" className="button-soft rounded-lg px-3 py-2 text-sm font-semibold">
          Back To Gallery
        </Link>
      </div>

      {status ? <p className="text-muted-token text-xs">{status}</p> : null}
    </div>
  );
}
