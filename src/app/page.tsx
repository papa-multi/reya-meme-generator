import { Suspense } from "react";
import { EditorApp } from "@/components/editor/editor-app";

export default function HomePage() {
  return (
    <main className="cinema-shell min-h-screen">
      <header className="app-header">
        <div className="header-left min-w-0">
          <h1 className="hero-title display-font truncate text-4xl leading-none md:text-5xl lg:text-6xl">
            <span className="text-gradient">Reya Studio</span>
          </h1>
        </div>

      </header>

      <section id="editor-workspace" className="editor-viewport px-0 pb-1 pt-1 md:px-0 md:pb-2 md:pt-1">
        <Suspense fallback={<div className="text-secondary-token p-6 text-sm">Loading editor...</div>}>
          <EditorApp />
        </Suspense>
      </section>
    </main>
  );
}
