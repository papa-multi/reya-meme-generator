import { getProject } from "@/lib/db";

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const project = await getProject(id);

  if (!project) {
    return new Response("Not found", { status: 404 });
  }

  if (project.previewDataUrl.startsWith("data:image/")) {
    const [header, base64] = project.previewDataUrl.split(",");
    const mimeType = header.match(/data:(.*?);base64/)?.[1] || "image/png";
    const buffer = Buffer.from(base64, "base64");

    return new Response(buffer, {
      headers: {
        "Content-Type": mimeType,
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  return Response.redirect(project.previewDataUrl, 302);
}
