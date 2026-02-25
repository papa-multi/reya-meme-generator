"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { MEME_TEXT_PRESETS } from "@/lib/editor-factory";
import { EMOJI_LIBRARY, STICKER_ASSETS } from "@/lib/assets";
import type { MemeTemplate, StickerAsset, TextPreset } from "@/types/editor";
import type { SidebarTab } from "@/store/editor-store";

interface LeftSidebarProps {
  className?: string;
  templates: MemeTemplate[];
  activeTab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
  onUploadImage: (file: File, asSticker?: boolean) => void;
  onAddEmoji: (emoji: string) => void;
  onAddTextPreset: (preset: TextPreset) => void;
}

const tabs: Array<{ id: SidebarTab; label: string; tourId?: string }> = [
  { id: "templates", label: "Templates" },
  { id: "upload", label: "Upload", tourId: "upload-tab" },
  { id: "stickers", label: "Stickers" },
  { id: "text", label: "Text" },
];

const TEMPLATE_BADGES = ["Hot", "New", "Top"] as const;

export function LeftSidebar({
  className,
  templates,
  activeTab,
  onTabChange,
  onUploadImage,
  onAddEmoji,
  onAddTextPreset,
}: LeftSidebarProps) {
  const [stickerSearch, setStickerSearch] = useState("");
  const [stickerCategory, setStickerCategory] = useState<"all" | StickerAsset["category"]>("all");

  const filteredStickers = useMemo(() => {
    return STICKER_ASSETS.filter((sticker) => {
      const matchesCategory = stickerCategory === "all" || sticker.category === stickerCategory;
      const value = `${sticker.name} ${sticker.tags.join(" ")}`.toLowerCase();
      const matchesSearch = value.includes(stickerSearch.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [stickerCategory, stickerSearch]);

  return (
    <aside
      data-tour-id="left-panel"
      className={`panel h-full w-[280px] min-w-[280px] flex-col overflow-hidden rounded-2xl xl:w-[310px] xl:min-w-[310px] ${className ?? ""}`}
    >
      <div className="grid grid-cols-3 gap-1 border-b border-[var(--border)] p-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            data-tour-id={tab.tourId}
            className={`rounded-lg px-2 py-2 text-[11px] font-semibold tracking-wide transition-all duration-200 ${
              activeTab === tab.id ? "button-main" : "tab-idle"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="scroll-thin flex-1 space-y-4 overflow-y-auto p-3 text-sm">
        {activeTab === "templates" ? (
          <div className="space-y-3">
            <h2 className="text-secondary-token text-xs font-extrabold uppercase tracking-[0.18em]">Cinematic Templates</h2>
            {templates.map((template, index) => (
              <button
                key={template.id}
                type="button"
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = "copy";
                  event.dataTransfer.setData("application/x-reya-template", JSON.stringify({ id: template.id }));
                  event.dataTransfer.setData("text/plain", template.id);
                }}
                onClick={(event) => {
                  event.preventDefault();
                }}
                onDoubleClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                }}
                className="template-card surface-tile group w-full cursor-grab overflow-hidden rounded-xl text-left active:cursor-grabbing"
                title="Drag to add template"
              >
                <div className="relative h-28 w-full overflow-hidden">
                  <span className={`template-ribbon ${TEMPLATE_BADGES[index % TEMPLATE_BADGES.length] === "Hot" ? "template-ribbon-hot" : ""}`}>
                    {TEMPLATE_BADGES[index % TEMPLATE_BADGES.length]}
                  </span>
                  <Image
                    src={template.thumbnail}
                    alt={template.name}
                    fill
                    sizes="320px"
                    className="object-cover transition duration-200 group-hover:scale-[1.04]"
                    unoptimized
                  />
                </div>
                <div className="space-y-1 p-3">
                  <div className="text-primary-token font-extrabold">{template.name}</div>
                  <p className="text-muted-token text-xs">{template.description}</p>
                </div>
              </button>
            ))}
            {templates.length === 0 ? (
              <p className="surface-muted text-muted-token rounded-lg px-3 py-2 text-xs">
                No templates found. Add images to <code>public/reyameme</code>.
              </p>
            ) : null}
          </div>
        ) : null}

        {activeTab === "upload" ? (
          <div className="space-y-4">
            <label className="surface-dashed block rounded-xl p-4 text-center">
              <span className="text-primary-token mb-2 block font-semibold">Upload Base Image</span>
              <span className="text-muted-token block text-xs">PNG, JPG, or WebP (choose background/object after upload)</span>
              <input
                className="text-secondary-token mt-3 block w-full text-xs"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    onUploadImage(file, false);
                  }
                  event.currentTarget.value = "";
                }}
              />
            </label>

            <label className="surface-dashed block rounded-xl p-4 text-center">
              <span className="text-primary-token mb-2 block font-semibold">Upload Custom Sticker</span>
              <span className="text-muted-token block text-xs">PNG with transparency recommended</span>
              <input
                className="text-secondary-token mt-3 block w-full text-xs"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    onUploadImage(file, true);
                  }
                  event.currentTarget.value = "";
                }}
              />
            </label>
          </div>
        ) : null}

        {activeTab === "stickers" ? (
          <div className="space-y-3">
            <input
              className="input-dark w-full rounded-lg px-3 py-2"
              placeholder="Search sticker or tag"
              value={stickerSearch}
              onChange={(event) => setStickerSearch(event.target.value)}
            />

            <div className="flex flex-wrap gap-2">
              {["all", "characters", "logos", "extras", "reactions"].map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setStickerCategory(category as typeof stickerCategory)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-all duration-200 ${
                    stickerCategory === category ? "button-main" : "button-soft"
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {filteredStickers.map((sticker) => (
                <button
                  key={sticker.id}
                  type="button"
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = "copy";
                    event.dataTransfer.setData("application/x-reya-sticker", JSON.stringify({ id: sticker.id }));
                    event.dataTransfer.setData("text/plain", sticker.id);
                  }}
                  onClick={(event) => {
                    event.preventDefault();
                  }}
                  onDoubleClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                  className="surface-tile cursor-grab active:cursor-grabbing rounded-lg p-2"
                  title={sticker.tags.join(", ")}
                >
                  <Image
                    src={sticker.src}
                    alt={sticker.name}
                    width={64}
                    height={64}
                    sizes="64px"
                    className="mx-auto h-16 w-16 object-contain"
                    unoptimized
                  />
                  <div className="text-secondary-token mt-1 text-xs font-semibold">{sticker.name}</div>
                </button>
              ))}
            </div>

            <div>
              <h3 className="text-muted-token mb-2 text-xs font-bold uppercase tracking-[0.18em]">Emoji</h3>
              <div className="grid grid-cols-6 gap-1">
                {EMOJI_LIBRARY.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => onAddEmoji(emoji)}
                    className="surface-muted rounded-lg p-1 text-2xl transition-all duration-200"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {activeTab === "text" ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => onAddTextPreset("classic")}
              className="button-main w-full rounded-lg px-3 py-2 font-semibold"
            >
              Add Headline
            </button>

            <div className="space-y-2">
              {MEME_TEXT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onAddTextPreset(preset.id)}
                  className="surface-tile w-full rounded-xl px-3 py-2 text-left"
                >
                  <div className="text-primary-token font-semibold">{preset.label}</div>
                  <p className="text-muted-token text-xs">{preset.description}</p>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
