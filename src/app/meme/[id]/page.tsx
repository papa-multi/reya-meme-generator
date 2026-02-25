import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { MemeDetailActions } from "@/components/editor/meme-detail-actions";
import { getProject, viewProject } from "@/lib/db";

interface MemeDetailPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: MemeDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const project = await getProject(id);

  if (!project) {
    return {
      title: "Meme not found",
    };
  }

  return {
    title: `${project.title} · Reya Studio`,
    description: `Shared meme by ${project.authorName}`,
    openGraph: {
      title: project.title,
      description: `Shared meme by ${project.authorName}`,
      images: [
        {
          url: `/meme/${project.id}/opengraph-image`,
          width: 1200,
          height: 630,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: project.title,
      description: `Shared meme by ${project.authorName}`,
      images: [`/meme/${project.id}/opengraph-image`],
    },
  };
}

export default async function MemeDetailPage({ params }: MemeDetailPageProps) {
  const { id } = await params;
  const project = await getProject(id);

  if (!project || (!project.published && project.moderationStatus !== "ok")) {
    notFound();
  }

  await viewProject(id);

  return (
    <main className="cinema-shell mx-auto min-h-screen max-w-6xl p-4 md:p-6">
      <section className="panel grid gap-4 rounded-3xl p-4 md:grid-cols-[1fr_340px] md:gap-6 md:p-6">
        <div className="surface-muted relative aspect-square overflow-hidden rounded-2xl">
          <Image
            src={project.previewDataUrl}
            alt={project.title}
            fill
            unoptimized
            sizes="(min-width: 768px) 60vw, 100vw"
            className="h-full w-full object-contain"
          />
        </div>

        <aside className="space-y-4">
          <div className="space-y-2">
            <p className="chip-soft inline-flex rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em]">
              Shared Meme
            </p>
            <h1 className="display-font text-primary-token text-6xl">{project.title}</h1>
            <p className="text-muted-token text-sm">
              by {project.authorName} · {new Date(project.createdAt).toLocaleString()}
            </p>
          </div>

          <div className="surface-muted text-secondary-token rounded-xl p-3 text-sm">
            <p>Views: {project.views}</p>
            <p>Likes: {project.likes}</p>
            <p>Reports: {project.reports}</p>
            <p>Moderation: {project.moderationStatus}</p>
          </div>

          <MemeDetailActions
            projectId={project.id}
            initialLikes={project.likes}
            previewDataUrl={project.previewDataUrl}
          />
        </aside>
      </section>
    </main>
  );
}
