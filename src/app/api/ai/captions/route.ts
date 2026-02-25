import { NextResponse } from "next/server";
import { z } from "zod";
import { generateCaptionVariations } from "@/lib/ai";
import { applyRateLimit } from "@/lib/rate-limit";
import { getClientIp, jsonError } from "@/lib/http";

const inputSchema = z.object({
  tone: z.enum(["savage", "wholesome", "sarcastic", "corporate", "crypto", "gen-z"]),
  context: z.string().max(180).optional(),
  count: z.number().min(1).max(20).optional(),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = applyRateLimit(`ai:captions:${ip}`, 30, 60_000);

  if (!limit.allowed) {
    return jsonError("Rate limit exceeded", 429);
  }

  const body = await request.json().catch(() => null);
  const parsed = inputSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError("Invalid AI payload", 400);
  }

  const suggestions = generateCaptionVariations({
    tone: parsed.data.tone,
    context: parsed.data.context,
    count: parsed.data.count ?? 10,
  });

  return NextResponse.json({ suggestions });
}
