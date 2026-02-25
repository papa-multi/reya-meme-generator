import Link from "next/link";
import Image from "next/image";
import { listPublicProjects } from "@/lib/db";

interface GalleryPageProps {
  searchParams: Promise<{ sort?: "trending" | "newest" | "staff" }>;
}

const sortOptions: Array<{ id: "trending" | "newest" | "staff"; label: string }> = [
  { id: "trending", label: "Trending" },
  { id: "newest", label: "Newest" },
  { id: "staff", label: "Staff Picks" },
];

export default async function GalleryPage({ searchParams }: GalleryPageProps) {
  const params = await searchParams;
  const sort = params.sort && ["trending", "newest", "staff"].includes(params.sort) ? params.sort : "trending";
  const projects = await listPublicProjects(sort);

  return (
    <main className="cinema-shell mx-auto min-h-screen max-w-7xl p-4 md:p-6">
      <header className="panel mb-5 rounded-2xl px-4 py-5 md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <p className="chip-soft inline-flex rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em]">
              Community Feed
            </p>
            <h1 className="display-font text-primary-token text-5xl md:text-6xl">Meme Gallery</h1>
            <p className="text-secondary-token text-sm">Trending scenes from creators. Open, remix, and publish in seconds.</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {sortOptions.map((option) => (
              <Link
                key={option.id}
                href={`/gallery?sort=${option.id}`}
                className={`rounded-full px-3 py-2 text-xs font-semibold ${
                  sort === option.id ? "button-main" : "button-soft"
                }`}
              >
                {option.label}
              </Link>
            ))}
          </div>
        </div>
      </header>

      <div className="text-secondary-token mb-4 flex items-center justify-between text-xs">
        <span>{projects.length} public memes</span>
        <Link className="button-soft rounded-lg px-3 py-2" href="/">
          Create Meme
        </Link>
      </div>

      {projects.length === 0 ? (
        <div className="surface-muted text-muted-token rounded-2xl p-10 text-center">
          No published memes yet. Be the first to share one.
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((project) => (
          <Link
            key={project.id}
            href={`/meme/${project.id}`}
            className="surface-tile group overflow-hidden rounded-2xl"
          >
            <div className="surface-muted relative aspect-square overflow-hidden">
              <Image
                src={project.previewDataUrl}
                alt={project.title}
                fill
                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                unoptimized
                className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
              />
              {project.staffPick ? (
                <span className="text-primary-token absolute left-2 top-2 rounded-full border border-[var(--border)] bg-[rgba(11,11,13,0.72)] px-2 py-1 text-[10px] font-semibold">
                  Staff Pick
                </span>
              ) : null}
            </div>
            <div className="space-y-1 p-3 text-sm">
              <h2 className="text-primary-token line-clamp-1 font-semibold">{project.title}</h2>
              <p className="text-muted-token text-xs">
                by {project.authorName} · {new Date(project.createdAt).toLocaleDateString()}
              </p>
              <div className="text-muted-token flex items-center gap-3 text-xs">
                <span>👍 {project.likes}</span>
                <span>👁 {project.views}</span>
                <span>🚩 {project.reports}</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
