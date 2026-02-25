import { NextResponse } from "next/server";
import { applyRateLimit } from "@/lib/rate-limit";
import { getClientIp, jsonError } from "@/lib/http";
import { likeProject } from "@/lib/db";

interface Params {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const { id } = await params;
  const ip = getClientIp(request);
  const limit = applyRateLimit(`projects:like:${id}:${ip}`, 10, 60_000);

  if (!limit.allowed) {
    return jsonError("Rate limit exceeded", 429);
  }

  const project = await likeProject(id);

  if (!project) {
    return jsonError("Project not found", 404);
  }

  return NextResponse.json({ likes: project.likes });
}
