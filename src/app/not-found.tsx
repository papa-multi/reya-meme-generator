import Link from "next/link";

export default function NotFound() {
  return (
    <main className="cinema-shell mx-auto flex min-h-screen max-w-xl items-center p-6">
      <div className="panel w-full rounded-2xl p-6 text-center">
        <h1 className="display-font text-6xl text-zinc-100">Meme Not Found</h1>
        <p className="mt-2 text-sm text-zinc-400">The meme might have been removed or the link is invalid.</p>
        <div className="mt-4 flex justify-center gap-2">
          <Link href="/" className="button-main rounded-lg px-3 py-2 text-sm font-semibold">
            Create Meme
          </Link>
          <Link href="/gallery" className="button-soft rounded-lg px-3 py-2 text-sm font-semibold">
            Open Gallery
          </Link>
        </div>
      </div>
    </main>
  );
}
