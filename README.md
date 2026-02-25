# Reya Studio

Production-style cinematic meme generator built with Next.js App Router, TypeScript, Tailwind, Konva, and Zustand.

## What You Get

- Advanced canvas editor (drag, resize, rotate, snap, layers, history, precision controls)
- Meme-first text tools (classic + modern presets, stroke/shadow/background controls)
- Sticker/emoji/shape system with search + tags + custom sticker upload
- Templates + image upload + drag/drop import
- Export pipeline (PNG/JPG/WebP, 1x/2x/4x, transparent option, clipboard copy)
- Shareable meme links + Remix flow
- Public gallery (trending/newest/staff picks)
- Meme pages with like/share/download/report actions
- AI caption suggestions (tone-based) + auto text placement
- Autosave via localStorage
- Basic moderation + rate limiting hooks for API routes

## Hero Image Requirement

The cinematic header uses `/reyanew.jpg`.

- Put the file at: `public/reyanew.jpg`
- The hero includes gradient overlays and grain effects, so the image can be high-contrast/dark.

## Custom Meme Folder

Any image you place in `reyameme/` is auto-loaded into the Templates tab.

- Supported formats: `.png`, `.jpg`, `.jpeg`, `.webp`
- The app serves these through `GET /api/reyameme/:filename`
- `public/reyameme/` is also scanned as a fallback source

## Stack

- Frontend: Next.js 15 (App Router), TypeScript, Tailwind CSS
- Canvas: Konva + react-konva
- State: Zustand
- Backend: Next.js Route Handlers
- Persistence: JSON DB file on disk (`data/meme-forge-db.json` by default)

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Copy env file:

```bash
cp .env.example .env.local
```

3. Start dev server:

```bash
npm run dev
```

4. Open:

```text
http://localhost:9010
```

## Scripts

- `npm run dev` - development server
- `npm run lint` - lint checks
- `npm run build` - production build
- `npm run start` - run production server

## Environment Variables

Defined in `.env.example`:

- `NEXT_PUBLIC_APP_URL`: Base URL for metadata/share links
- `MEME_DB_PATH`: Optional DB file path override

## Project Structure

- `src/components/editor/*`: editor UI + canvas primitives
- `src/store/editor-store.ts`: scene, selection, history, zoom/pan, editor actions
- `src/lib/*`: db, AI helpers, moderation, rate limiting, scene utilities
- `src/app/api/*`: project/like/report/AI/templates routes
- `src/app/gallery/page.tsx`: public gallery
- `src/app/meme/[id]/page.tsx`: share page + remix entry point

## Scene Serialization

Scene graph is persisted as JSON and includes:

- Canvas metadata (`width`, `height`, `background`, `title`)
- Ordered layer list (`image`, `text`, `sticker`, `shape`)
- Transform/style attributes per layer

Stored with each project along with a rendered preview image (`previewDataUrl`).

## API Endpoints

- `GET /api/projects?sort=trending|newest|staff`
- `POST /api/projects`
- `GET /api/projects/:id`
- `PATCH /api/projects/:id`
- `POST /api/projects/:id/like`
- `POST /api/projects/:id/report`
- `POST /api/ai/captions`
- `GET /api/templates`

## Deploy

### Vercel

1. Import repo in Vercel.
2. Set env vars from `.env.example`.
3. Ensure writable storage path for `MEME_DB_PATH` (or swap to managed DB/storage).
4. Deploy.

### Production DB/Storage Swap (Recommended)

Current implementation uses a local JSON file for a self-contained demo.
For full production:

- Replace `src/lib/db.ts` with Supabase/Postgres model layer
- Store preview images/assets in S3/R2/Supabase Storage
- Keep route contracts unchanged for minimal frontend changes

## Notes

- Build is passing (`npm run build`).
- Lint warnings remain for native `<img>` usage in gallery/template preview paths.
  This is intentional for direct data-URL support and low-friction rendering.
