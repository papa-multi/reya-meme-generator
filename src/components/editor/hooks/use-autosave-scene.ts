"use client";

import { useEffect, useRef } from "react";
import { useEditorStore } from "@/store/editor-store";
import type { SceneState } from "@/types/editor";

interface Options {
  storageKey: string;
  enabledLoad: boolean;
}

interface AutosaveEnvelope {
  version: 1;
  savedAt: number;
  scene: SceneState;
}

interface AutosaveRecord {
  savedAt: number;
  scene: SceneState;
}

const AUTOSAVE_DB_NAME = "reya-editor-autosave";
const AUTOSAVE_DB_VERSION = 1;
const AUTOSAVE_STORE_NAME = "autosaves";

function isQuotaExceeded(error: unknown): boolean {
  if (!(error instanceof DOMException)) {
    return false;
  }

  return (
    error.name === "QuotaExceededError" ||
    error.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    error.code === 22 ||
    error.code === 1014
  );
}

function isValidScene(value: unknown): value is SceneState {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as SceneState;
  return (
    Array.isArray(candidate.layers) &&
    typeof candidate.width === "number" &&
    typeof candidate.height === "number"
  );
}

function parseAutosave(raw: string | null): AutosaveRecord | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as unknown;

    if (
      parsed &&
      typeof parsed === "object" &&
      "scene" in parsed &&
      isValidScene((parsed as AutosaveEnvelope).scene)
    ) {
      const envelope = parsed as AutosaveEnvelope;
      return {
        savedAt: typeof envelope.savedAt === "number" ? envelope.savedAt : 0,
        scene: envelope.scene,
      };
    }

    if (isValidScene(parsed)) {
      return {
        savedAt: 0,
        scene: parsed,
      };
    }
  } catch {
    return null;
  }

  return null;
}

function createAutosavePayload(scene: SceneState): string {
  const payload: AutosaveEnvelope = {
    version: 1,
    savedAt: Date.now(),
    scene,
  };

  return JSON.stringify(payload);
}

async function openAutosaveDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    throw new Error("IndexedDB unavailable");
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(AUTOSAVE_DB_NAME, AUTOSAVE_DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(AUTOSAVE_STORE_NAME)) {
        db.createObjectStore(AUTOSAVE_STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open autosave DB"));
  });
}

async function readFromIndexedDb(key: string): Promise<string | null> {
  const db = await openAutosaveDb();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(AUTOSAVE_STORE_NAME, "readonly");
    const store = transaction.objectStore(AUTOSAVE_STORE_NAME);
    const request = store.get(key);

    request.onsuccess = () => {
      db.close();
      const result = request.result;
      resolve(typeof result === "string" ? result : null);
    };
    request.onerror = () => {
      db.close();
      reject(request.error ?? new Error("Failed to read autosave from IndexedDB"));
    };
  });
}

async function writeToIndexedDb(key: string, value: string): Promise<void> {
  const db = await openAutosaveDb();

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(AUTOSAVE_STORE_NAME, "readwrite");
    const store = transaction.objectStore(AUTOSAVE_STORE_NAME);
    store.put(value, key);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };
    transaction.onerror = () => {
      db.close();
      reject(transaction.error ?? new Error("Failed to write autosave to IndexedDB"));
    };
    transaction.onabort = () => {
      db.close();
      reject(transaction.error ?? new Error("Autosave IndexedDB transaction aborted"));
    };
  });
}

export function useAutosaveScene({ storageKey, enabledLoad }: Options) {
  const scene = useEditorStore((state) => state.scene);
  const loadScene = useEditorStore((state) => state.loadScene);
  const autosaveLoaded = useEditorStore((state) => state.autosaveLoaded);
  const setAutosaveLoaded = useEditorStore((state) => state.setAutosaveLoaded);
  const latestSceneRef = useRef(scene);
  const lastSavedPayloadRef = useRef<string | null>(null);

  useEffect(() => {
    latestSceneRef.current = scene;
  }, [scene]);

  useEffect(() => {
    if (!enabledLoad || autosaveLoaded) {
      return;
    }

    let cancelled = false;

    async function loadAutosave() {
      let localRecord: AutosaveRecord | null = null;
      let indexedRecord: AutosaveRecord | null = null;

      try {
        localRecord = parseAutosave(localStorage.getItem(storageKey));
      } catch {
        localRecord = null;
      }

      try {
        indexedRecord = parseAutosave(await readFromIndexedDb(storageKey));
      } catch {
        indexedRecord = null;
      }

      const nextRecord =
        localRecord && indexedRecord
          ? localRecord.savedAt >= indexedRecord.savedAt
            ? localRecord
            : indexedRecord
          : localRecord ?? indexedRecord;

      if (!cancelled && nextRecord) {
        loadScene(nextRecord.scene);
      }

      if (!cancelled) {
        setAutosaveLoaded(true);
      }
    }

    void loadAutosave();

    return () => {
      cancelled = true;
    };
  }, [autosaveLoaded, enabledLoad, loadScene, setAutosaveLoaded, storageKey]);

  useEffect(() => {
    if (!autosaveLoaded) {
      return;
    }

    let cancelled = false;

    const persistScene = async () => {
      if (cancelled) {
        return;
      }

      const payload = createAutosavePayload(latestSceneRef.current);
      if (payload === lastSavedPayloadRef.current) {
        return;
      }

      try {
        localStorage.setItem(storageKey, payload);
        lastSavedPayloadRef.current = payload;
        return;
      } catch (error) {
        if (!isQuotaExceeded(error)) {
          return;
        }
      }

      try {
        await writeToIndexedDb(storageKey, payload);
        lastSavedPayloadRef.current = payload;
      } catch {
        // Ignore storage write failures; editor remains usable.
      }
    };

    const interval = window.setInterval(() => {
      void persistScene();
    }, 4000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [autosaveLoaded, storageKey]);
}
