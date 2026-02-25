import { NextResponse } from "next/server";
import path from "node:path";
import { readdir } from "node:fs/promises";
import { STICKER_ASSETS } from "@/lib/assets";
import type { MemeTemplate } from "@/types/editor";

const REYA_MEME_DIRS = [
  path.join(process.cwd(), "reyameme"),
  path.join(process.cwd(), "public", "reyameme"),
];
const SUPPORTED_IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const STICKER_ONLY_REYA_NUMBERS = new Set([11, 12, 14, 15, 16, 17, 18, 19, 20, 21, 32, 40, 55, 58, 59]);

function isStickerOnlyAsset(fileName: string): boolean {
  const baseName = path.parse(fileName).name.toLowerCase().trim();
  const numericMatch = baseName.match(/^(\d+)(?:\s*\(\d+\))?$/);
  if (!numericMatch) {
    return false;
  }

  return STICKER_ONLY_REYA_NUMBERS.has(Number(numericMatch[1]));
}

function buildTemplateId(fileName: string, index: number): string {
  const fromFile = path
    .parse(fileName)
    .name.toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return fromFile ? `reyameme-${fromFile}` : `reyameme-${index + 1}`;
}

function buildTemplateName(fileName: string, fallbackIndex: number): string {
  const baseName = path
    .parse(fileName)
    .name.replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return baseName ? `Reya ${baseName}` : `Reya Meme ${fallbackIndex + 1}`;
}

async function getReyaMemeTemplates(): Promise<MemeTemplate[]> {
  const fileNames = new Set<string>();

  for (const dir of REYA_MEME_DIRS) {
    try {
      const entries = await readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile()) {
          continue;
        }

        if (!SUPPORTED_IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
          continue;
        }

        fileNames.add(entry.name);
      }
    } catch {
      // Ignore missing directories and keep going.
    }
  }

  try {
    const files = Array.from(fileNames)
      .filter((fileName) => !isStickerOnlyAsset(fileName))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));

    return files.map((fileName, index) => {
      const encodedFileName = encodeURIComponent(fileName);
      return {
        id: buildTemplateId(fileName, index),
        name: buildTemplateName(fileName, index),
        description: "Imported from reyameme folder",
        thumbnail: `/api/reyameme/${encodedFileName}`,
        image: `/api/reyameme/${encodedFileName}`,
        tags: ["reya", "uploaded", "custom"],
      };
    });
  } catch {
    return [];
  }
}

export async function GET() {
  const reyaTemplates = await getReyaMemeTemplates();

  return NextResponse.json(
    {
      templates: reyaTemplates,
      stickers: STICKER_ASSETS,
    },
    {
      headers: {
        "Cache-Control": "public, max-age=300, stale-while-revalidate=1200",
      },
    },
  );
}
