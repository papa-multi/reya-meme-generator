import { NextResponse } from "next/server";
import { z } from "zod";
import { applyRateLimit } from "@/lib/rate-limit";
import { getClientIp, jsonError } from "@/lib/http";
import { reportProject } from "@/lib/db";

const bodySchema = z.object({
  reason: z.string().max(120).optional(),
});

interface Params {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const { id } = await params;
  const ip = getClientIp(request);
  const limit = applyRateLimit(`projects:report:${id}:${ip}`, 5, 60_000);

  if (!limit.allowed) {
    return jsonError("Rate limit exceeded", 429);
  }

  const body = await request.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(body);

  if (!parsed.success) {
    return jsonError("Invalid report payload", 400);
  }

  const project = await reportProject(id, parsed.data.reason);

  if (!project) {
    return jsonError("Project not found", 404);
  }

  return NextResponse.json({ reports: project.reports, moderationStatus: project.moderationStatus });
}
