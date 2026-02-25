import { NextResponse } from "next/server";
import { z } from "zod";
import { applyRateLimit } from "@/lib/rate-limit";
import { createProject, listPublicProjects } from "@/lib/db";
import { getClientIp, jsonError } from "@/lib/http";

const projectInputSchema = z.object({
  title: z.string().max(80).optional(),
  previewDataUrl: z.string().min(20),
  published: z.boolean().optional(),
  authorName: z.string().max(40).optional(),
  scene: z.object({
    version: z.number().optional(),
    title: z.string().max(80).optional(),
    width: z.number().min(320).max(4096),
    height: z.number().min(320).max(4096),
    background: z.string().nullable().optional(),
    layers: z.array(z.any()).max(400),
    tags: z.array(z.string().max(30)).optional(),
  }),
});

export async function GET(request: Request) {
  const url = new URL(request.url);
  const sort = (url.searchParams.get("sort") || "trending") as "trending" | "newest" | "staff";
  const ip = getClientIp(request);
  const limit = applyRateLimit(`projects:list:${ip}`, 120, 60_000);

  if (!limit.allowed) {
    return jsonError("Too many requests", 429);
  }

  const projects = await listPublicProjects(sort);
  return NextResponse.json({ projects });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = applyRateLimit(`projects:create:${ip}`, 20, 60_000);

  if (!limit.allowed) {
    return jsonError("Rate limit exceeded", 429);
  }

  const body = await request.json().catch(() => null);
  const parsed = projectInputSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError("Invalid request payload", 400);
  }

  if (!parsed.data.previewDataUrl.startsWith("data:image/")) {
    return jsonError("Preview must be a data URL image", 400);
  }

  const scene = {
    ...parsed.data.scene,
    version: parsed.data.scene.version ?? 1,
    title: parsed.data.scene.title ?? parsed.data.title ?? "Untitled Meme",
    background: parsed.data.scene.background ?? "#ffffff",
    tags: parsed.data.scene.tags ?? [],
  };

  const project = await createProject({
    ...parsed.data,
    scene,
  });
  return NextResponse.json({ project }, { status: 201 });
}
