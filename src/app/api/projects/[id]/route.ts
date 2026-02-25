import { NextResponse } from "next/server";
import { z } from "zod";
import { applyRateLimit } from "@/lib/rate-limit";
import { getProject, updateProject, viewProject } from "@/lib/db";
import { getClientIp, jsonError } from "@/lib/http";

const updateSchema = z.object({
  title: z.string().max(80).optional(),
  previewDataUrl: z.string().min(20).optional(),
  scene: z
    .object({
      version: z.number().optional(),
      title: z.string().optional(),
      width: z.number(),
      height: z.number(),
      background: z.string().nullable().optional(),
      layers: z.array(z.any()),
      tags: z.array(z.string()).optional(),
    })
    .optional(),
  published: z.boolean().optional(),
  staffPick: z.boolean().optional(),
});

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: Params) {
  const { id } = await params;
  const project = await getProject(id);

  if (!project) {
    return jsonError("Project not found", 404);
  }

  const countView = new URL(request.url).searchParams.get("view") !== "0";
  if (countView) {
    await viewProject(id);
  }

  return NextResponse.json({ project });
}

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const ip = getClientIp(request);
  const limit = applyRateLimit(`projects:update:${ip}`, 20, 60_000);

  if (!limit.allowed) {
    return jsonError("Rate limit exceeded", 429);
  }

  const body = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError("Invalid update payload", 400);
  }

  const patch = {
    ...parsed.data,
    scene: parsed.data.scene
      ? {
          ...parsed.data.scene,
          version: parsed.data.scene.version ?? 1,
          title: parsed.data.scene.title ?? parsed.data.title ?? "Untitled Meme",
          background: parsed.data.scene.background ?? "#ffffff",
          tags: parsed.data.scene.tags ?? [],
        }
      : undefined,
  };

  const updated = await updateProject(id, patch);

  if (!updated) {
    return jsonError("Project not found", 404);
  }

  return NextResponse.json({ project: updated });
}
