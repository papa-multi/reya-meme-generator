import path from "node:path";
import { constants as fsConstants } from "node:fs";
import { access, readFile } from "node:fs/promises";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const REYA_MEME_DIRS = [
  path.join(process.cwd(), "reyameme"),
  path.join(process.cwd(), "public", "reyameme"),
];

const MIME_BY_EXTENSION: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

function sanitizeFilename(rawName: string): string | null {
  if (!rawName) {
    return null;
  }

  let decodedName = rawName;
  try {
    decodedName = decodeURIComponent(rawName);
  } catch {
    return null;
  }

  if (!decodedName || decodedName.includes("/") || decodedName.includes("\\") || decodedName === "." || decodedName === "..") {
    return null;
  }

  return decodedName;
}

async function resolveMemeFilePath(fileName: string): Promise<string | null> {
  for (const dir of REYA_MEME_DIRS) {
    const filePath = path.join(dir, fileName);
    try {
      await access(filePath, fsConstants.R_OK);
      return filePath;
    } catch {
      // Continue searching in fallback directories.
    }
  }

  return null;
}

interface RouteContext {
  params: Promise<{
    filename: string;
  }>;
}

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const { filename } = await params;
  const fileName = sanitizeFilename(filename);
  if (!fileName) {
    return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
  }

  const extension = path.extname(fileName).toLowerCase();
  const contentType = MIME_BY_EXTENSION[extension];
  if (!contentType) {
    return NextResponse.json({ error: "Unsupported file type" }, { status: 415 });
  }

  const filePath = await resolveMemeFilePath(fileName);
  if (!filePath) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  try {
    const bytes = await readFile(filePath);
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to read file" }, { status: 500 });
  }
}
