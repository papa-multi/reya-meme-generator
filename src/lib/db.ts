import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { createId } from "@/lib/id";
import { runModerationChecks } from "@/lib/moderation";
import { sanitizeTag, sanitizeText } from "@/lib/sanitize";
import type { DbSchema, SceneState, StoredProject } from "@/types/editor";

const DB_PATH = process.env.MEME_DB_PATH || path.join(process.cwd(), "data", "meme-forge-db.json");
const TMP_PATH = `${DB_PATH}.tmp`;

let writeQueue: Promise<unknown> = Promise.resolve();

async function ensureDbFile(): Promise<void> {
  await mkdir(path.dirname(DB_PATH), { recursive: true });

  try {
    await readFile(DB_PATH, "utf8");
  } catch {
    const initial: DbSchema = { projects: {} };
    await writeFile(DB_PATH, JSON.stringify(initial, null, 2), "utf8");
  }
}

export async function readDb(): Promise<DbSchema> {
  await ensureDbFile();
  const raw = await readFile(DB_PATH, "utf8");

  try {
    const parsed = JSON.parse(raw) as DbSchema;
    if (!parsed.projects) {
      return { projects: {} };
    }
    return parsed;
  } catch {
    return { projects: {} };
  }
}

async function saveDb(nextDb: DbSchema): Promise<void> {
  await writeFile(TMP_PATH, JSON.stringify(nextDb, null, 2), "utf8");
  await rename(TMP_PATH, DB_PATH);
}

function queueWrite<T>(callback: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(callback, callback);
  writeQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function getTrendingScore(project: StoredProject): number {
  const ageHours = Math.max((Date.now() - new Date(project.createdAt).getTime()) / 3_600_000, 1);
  return project.likes * 3 + project.views * 0.2 - project.reports * 4 + (project.staffPick ? 15 : 0) - ageHours * 0.4;
}

export async function createProject(input: {
  scene: SceneState;
  previewDataUrl: string;
  title?: string;
  authorName?: string;
  published?: boolean;
}): Promise<StoredProject> {
  const now = new Date().toISOString();
  const title = sanitizeText(input.title || input.scene.title || "Untitled Meme", 80) || "Untitled Meme";
  const authorName = sanitizeText(input.authorName || "Guest", 30) || "Guest";
  const moderation = runModerationChecks(`${title} ${input.scene.layers.map((layer) => ("text" in layer ? layer.text : "")).join(" ")}`);

  const project: StoredProject = {
    id: createId("meme"),
    title,
    scene: input.scene,
    previewDataUrl: input.previewDataUrl,
    authorName,
    published: Boolean(input.published) && moderation.status !== "blocked",
    moderationStatus: moderation.status,
    moderationNotes: moderation.reason,
    likes: 0,
    reports: 0,
    views: 0,
    staffPick: false,
    createdAt: now,
    updatedAt: now,
  };

  await queueWrite(async () => {
    const db = await readDb();
    db.projects[project.id] = project;
    await saveDb(db);
  });

  return project;
}

export async function updateProject(
  id: string,
  patch: Partial<Pick<StoredProject, "title" | "previewDataUrl" | "scene" | "published" | "staffPick">>,
): Promise<StoredProject | null> {
  return queueWrite(async () => {
    const db = await readDb();
    const current = db.projects[id];
    if (!current) {
      return null;
    }

    const next: StoredProject = {
      ...current,
      ...patch,
      title: patch.title ? sanitizeText(patch.title, 80) : current.title,
      updatedAt: new Date().toISOString(),
    };

    db.projects[id] = next;
    await saveDb(db);
    return next;
  });
}

export async function getProject(id: string): Promise<StoredProject | null> {
  const db = await readDb();
  return db.projects[id] ?? null;
}

export async function listPublicProjects(sort: "trending" | "newest" | "staff", limit = 60): Promise<StoredProject[]> {
  const db = await readDb();
  const projects = Object.values(db.projects).filter(
    (project) => project.published && project.moderationStatus !== "blocked",
  );

  if (sort === "newest") {
    projects.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  } else if (sort === "staff") {
    projects.sort((a, b) => Number(b.staffPick) - Number(a.staffPick) || +new Date(b.createdAt) - +new Date(a.createdAt));
  } else {
    projects.sort((a, b) => getTrendingScore(b) - getTrendingScore(a));
  }

  return projects.slice(0, limit);
}

export async function likeProject(id: string): Promise<StoredProject | null> {
  return queueWrite(async () => {
    const db = await readDb();
    const project = db.projects[id];
    if (!project) {
      return null;
    }

    project.likes += 1;
    project.updatedAt = new Date().toISOString();
    db.projects[id] = project;
    await saveDb(db);
    return project;
  });
}

export async function reportProject(id: string, reason?: string): Promise<StoredProject | null> {
  return queueWrite(async () => {
    const db = await readDb();
    const project = db.projects[id];
    if (!project) {
      return null;
    }

    project.reports += 1;
    if (project.reports >= 5 && project.moderationStatus === "ok") {
      project.moderationStatus = "review";
      project.moderationNotes = `auto-review:${sanitizeTag(reason || "")}`;
    }

    project.updatedAt = new Date().toISOString();
    db.projects[id] = project;
    await saveDb(db);
    return project;
  });
}

export async function viewProject(id: string): Promise<void> {
  await queueWrite(async () => {
    const db = await readDb();
    const project = db.projects[id];

    if (!project) {
      return;
    }

    project.views += 1;
    db.projects[id] = project;
    await saveDb(db);
  });
}
