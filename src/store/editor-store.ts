import { create } from "zustand";
import { createTextLayer } from "@/lib/editor-factory";
import { createId } from "@/lib/id";
import {
  clamp,
  cloneScene,
  createBlankScene,
  HISTORY_LIMIT,
  reorderByIds,
} from "@/lib/scene-utils";
import type { MemeLayer, SceneState } from "@/types/editor";

export type SidebarTab = "templates" | "upload" | "stickers" | "text";
export type CanvasResizeMode = "fit-content" | "crop" | "scale-objects";
const DEFAULT_VIEW_ZOOM = 0.7;
const MIN_ZOOM = 0.3;
const MAX_ZOOM = 2;

interface HistoryState {
  past: SceneState[];
  future: SceneState[];
  interactionSnapshot: SceneState | null;
}

interface EditorState {
  scene: SceneState;
  selectedIds: string[];
  zoom: number;
  pan: { x: number; y: number };
  showGrid: boolean;
  showSafeGuides: boolean;
  snapEnabled: boolean;
  constrainToArtboard: boolean;
  keepAspectOnResize: boolean;
  activeSidebarTab: SidebarTab;
  history: HistoryState;
  autosaveLoaded: boolean;
  setAutosaveLoaded: (loaded: boolean) => void;
  resetScene: (nextScene?: SceneState) => void;
  loadScene: (scene: SceneState) => void;
  setTitle: (title: string) => void;
  setTags: (tags: string[]) => void;
  setBackground: (background: string | null) => void;
  setCanvasSize: (width: number, height: number, mode: CanvasResizeMode) => void;
  selectLayer: (id: string, additive?: boolean) => void;
  selectMany: (ids: string[]) => void;
  clearSelection: () => void;
  addLayer: (layer: MemeLayer, selectAfterAdd?: boolean) => void;
  addTextLayer: (text?: string) => void;
  updateLayer: (id: string, patch: Partial<MemeLayer>) => void;
  updateSelectedLayers: (patch: Partial<MemeLayer>) => void;
  updateLayerTransient: (id: string, patch: Partial<MemeLayer>) => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  setLayerOrder: (orderedIds: string[]) => void;
  renameLayer: (id: string, name: string) => void;
  setLayerHidden: (id: string, hidden: boolean) => void;
  setLayerLocked: (id: string, locked: boolean) => void;
  bringSelectedToFront: () => void;
  sendSelectedToBack: () => void;
  centerSelectedHorizontally: () => void;
  centerSelectedVertically: () => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  nudgeSelected: (dx: number, dy: number) => void;
  beginInteraction: () => void;
  endInteraction: () => void;
  undo: () => void;
  redo: () => void;
  setZoom: (zoom: number) => void;
  zoomBy: (delta: number) => void;
  fitToScreen: (containerWidth: number, containerHeight: number) => void;
  setPan: (x: number, y: number) => void;
  setShowGrid: (enabled: boolean) => void;
  setShowSafeGuides: (enabled: boolean) => void;
  setSnapEnabled: (enabled: boolean) => void;
  setConstrainToArtboard: (enabled: boolean) => void;
  setKeepAspectOnResize: (enabled: boolean) => void;
  setActiveSidebarTab: (tab: SidebarTab) => void;
}

function dedupe(ids: string[]): string[] {
  return Array.from(new Set(ids));
}

function sceneChanged(a: SceneState, b: SceneState): boolean {
  return JSON.stringify(a) !== JSON.stringify(b);
}

function sanitizeSelection(selection: string[], layers: MemeLayer[]): string[] {
  const validIds = new Set(layers.map((layer) => layer.id));
  return selection.filter((id) => validIds.has(id));
}

function clampInsideArtboard(
  layer: Pick<MemeLayer, "width" | "height">,
  x: number,
  y: number,
  sceneWidth: number,
  sceneHeight: number,
): { x: number; y: number } {
  const maxX = Math.max(0, sceneWidth - Math.abs(layer.width));
  const maxY = Math.max(0, sceneHeight - Math.abs(layer.height));

  return {
    x: clamp(x, 0, maxX),
    y: clamp(y, 0, maxY),
  };
}

function applySceneChange(
  state: EditorState,
  nextScene: SceneState,
  nextSelection = state.selectedIds,
): Partial<EditorState> {
  if (!sceneChanged(state.scene, nextScene)) {
    return {};
  }

  if (state.history.interactionSnapshot) {
    return {
      scene: nextScene,
      selectedIds: sanitizeSelection(nextSelection, nextScene.layers),
    };
  }

  const past = [...state.history.past, cloneScene(state.scene)];
  const trimmedPast = past.length > HISTORY_LIMIT ? past.slice(past.length - HISTORY_LIMIT) : past;

  return {
    scene: nextScene,
    selectedIds: sanitizeSelection(nextSelection, nextScene.layers),
    history: {
      ...state.history,
      past: trimmedPast,
      future: [],
      interactionSnapshot: null,
    },
  };
}

export const useEditorStore = create<EditorState>((set, get) => ({
  scene: createBlankScene(),
  selectedIds: [],
  zoom: DEFAULT_VIEW_ZOOM,
  pan: { x: 0, y: 0 },
  showGrid: false,
  showSafeGuides: false,
  snapEnabled: true,
  constrainToArtboard: true,
  keepAspectOnResize: true,
  activeSidebarTab: "templates",
  autosaveLoaded: false,
  history: {
    past: [],
    future: [],
    interactionSnapshot: null,
  },
  setAutosaveLoaded: (loaded) => {
    set({ autosaveLoaded: loaded });
  },
  resetScene: (nextScene) => {
    set({
      scene: nextScene ? cloneScene(nextScene) : createBlankScene(),
      selectedIds: [],
      zoom: DEFAULT_VIEW_ZOOM,
      pan: { x: 0, y: 0 },
      history: {
        past: [],
        future: [],
        interactionSnapshot: null,
      },
    });
  },
  loadScene: (scene) => {
    set({
      scene: cloneScene(scene),
      selectedIds: [],
      history: {
        past: [],
        future: [],
        interactionSnapshot: null,
      },
    });
  },
  setTitle: (title) => {
    const state = get();
    const next = cloneScene(state.scene);
    next.title = title.trim() || "Untitled Meme";
    set(applySceneChange(state, next));
  },
  setTags: (tags) => {
    const state = get();
    const next = cloneScene(state.scene);
    next.tags = tags;
    set(applySceneChange(state, next));
  },
  setBackground: (background) => {
    const state = get();
    const next = cloneScene(state.scene);
    next.background = background;
    set(applySceneChange(state, next));
  },
  setCanvasSize: (width, height, mode) => {
    const state = get();
    const nextWidth = Math.round(clamp(width, 200, 4096));
    const nextHeight = Math.round(clamp(height, 200, 4096));
    const prevWidth = state.scene.width;
    const prevHeight = state.scene.height;

    if (prevWidth === nextWidth && prevHeight === nextHeight) {
      return;
    }

    const next = cloneScene(state.scene);
    const ratioX = nextWidth / prevWidth;
    const ratioY = nextHeight / prevHeight;

    if (mode === "scale-objects") {
      next.layers = next.layers.map((layer) => ({
        ...layer,
        x: layer.x * ratioX,
        y: layer.y * ratioY,
        width: layer.width * ratioX,
        height: layer.height * ratioY,
      }));
    } else if (mode === "fit-content") {
      const uniform = Math.min(ratioX, ratioY);
      const offsetX = (nextWidth - prevWidth * uniform) / 2;
      const offsetY = (nextHeight - prevHeight * uniform) / 2;

      next.layers = next.layers.map((layer) => ({
        ...layer,
        x: layer.x * uniform + offsetX,
        y: layer.y * uniform + offsetY,
        width: layer.width * uniform,
        height: layer.height * uniform,
      }));
    }

    next.width = nextWidth;
    next.height = nextHeight;

    set(applySceneChange(state, next));
  },
  selectLayer: (id, additive = false) => {
    const state = get();
    const exists = state.scene.layers.some((layer) => layer.id === id);

    if (!exists) {
      return;
    }

    if (!additive) {
      set({ selectedIds: [id] });
      return;
    }

    const currentlySelected = state.selectedIds.includes(id);
    const next = currentlySelected
      ? state.selectedIds.filter((selectedId) => selectedId !== id)
      : [...state.selectedIds, id];
    set({ selectedIds: dedupe(next) });
  },
  selectMany: (ids) => {
    const state = get();
    set({ selectedIds: sanitizeSelection(dedupe(ids), state.scene.layers) });
  },
  clearSelection: () => {
    set({ selectedIds: [] });
  },
  addLayer: (layer, selectAfterAdd = true) => {
    const state = get();
    const next = cloneScene(state.scene);
    next.layers.push(layer);

    set(
      applySceneChange(
        state,
        next,
        selectAfterAdd ? [layer.id] : state.selectedIds,
      ),
    );
  },
  addTextLayer: (text) => {
    const state = get();
    const nextLayer = createTextLayer(state.scene.layers, text ?? "NEW MEME");
    const next = cloneScene(state.scene);
    next.layers.push(nextLayer);
    set(applySceneChange(state, next, [nextLayer.id]));
  },
  updateLayer: (id, patch) => {
    const state = get();
    const next = cloneScene(state.scene);
    next.layers = next.layers.map((layer) =>
      layer.id === id
        ? {
            ...layer,
            ...(() => {
              const merged = {
                ...layer,
                ...patch,
              } as MemeLayer;

              if (patch.x === undefined && patch.y === undefined) {
                return merged;
              }

              const constrained = state.constrainToArtboard
                ? clampInsideArtboard(
                    merged,
                    patch.x ?? layer.x,
                    patch.y ?? layer.y,
                    next.width,
                    next.height,
                  )
                : {
                    x: patch.x ?? layer.x,
                    y: patch.y ?? layer.y,
                  };

              return {
                ...merged,
                x: constrained.x,
                y: constrained.y,
              };
            })(),
          }
        : layer,
    ) as MemeLayer[];

    set(applySceneChange(state, next));
  },
  updateSelectedLayers: (patch) => {
    const state = get();
    const selectedSet = new Set(state.selectedIds);

    if (selectedSet.size === 0) {
      return;
    }

    const next = cloneScene(state.scene);
    next.layers = next.layers.map((layer) =>
      selectedSet.has(layer.id)
        ? {
            ...layer,
            ...(() => {
              const merged = {
                ...layer,
                ...patch,
              } as MemeLayer;

              if (patch.x === undefined && patch.y === undefined) {
                return merged;
              }

              const constrained = state.constrainToArtboard
                ? clampInsideArtboard(
                    merged,
                    patch.x ?? layer.x,
                    patch.y ?? layer.y,
                    next.width,
                    next.height,
                  )
                : {
                    x: patch.x ?? layer.x,
                    y: patch.y ?? layer.y,
                  };

              return {
                ...merged,
                x: constrained.x,
                y: constrained.y,
              };
            })(),
          }
        : layer,
    ) as MemeLayer[];

    set(applySceneChange(state, next));
  },
  updateLayerTransient: (id, patch) => {
    set((state) => {
      const next = cloneScene(state.scene);
      next.layers = next.layers.map((layer) =>
        layer.id === id
          ? {
              ...layer,
              ...(() => {
                const merged = {
                  ...layer,
                  ...patch,
                } as MemeLayer;

                if (patch.x === undefined && patch.y === undefined) {
                  return merged;
                }

                const constrained = state.constrainToArtboard
                  ? clampInsideArtboard(
                      merged,
                      patch.x ?? layer.x,
                      patch.y ?? layer.y,
                      next.width,
                      next.height,
                    )
                  : {
                      x: patch.x ?? layer.x,
                      y: patch.y ?? layer.y,
                    };

                return {
                  ...merged,
                  x: constrained.x,
                  y: constrained.y,
                };
              })(),
            }
          : layer,
      ) as MemeLayer[];
      return { scene: next };
    });
  },
  deleteSelected: () => {
    const state = get();
    if (state.selectedIds.length === 0) {
      return;
    }

    const selectedSet = new Set(state.selectedIds);
    const next = cloneScene(state.scene);
    next.layers = next.layers.filter((layer) => !selectedSet.has(layer.id));

    set(applySceneChange(state, next, []));
  },
  duplicateSelected: () => {
    const state = get();
    if (state.selectedIds.length === 0) {
      return;
    }

    const selectedSet = new Set(state.selectedIds);
    const next = cloneScene(state.scene);
    const duplicates: MemeLayer[] = [];

    for (const layer of next.layers) {
      if (!selectedSet.has(layer.id)) {
        continue;
      }

      const duplicate = structuredClone(layer);
      duplicate.id = createId("layer");
      duplicate.name = `${layer.name} copy`;
      duplicate.x += 24;
      duplicate.y += 24;
      duplicates.push(duplicate);
    }

    next.layers.push(...duplicates);
    set(applySceneChange(state, next, duplicates.map((layer) => layer.id)));
  },
  setLayerOrder: (orderedIds) => {
    const state = get();
    const next = cloneScene(state.scene);
    next.layers = reorderByIds(next.layers, orderedIds);
    set(applySceneChange(state, next));
  },
  renameLayer: (id, name) => {
    const state = get();
    const next = cloneScene(state.scene);
    next.layers = next.layers.map((layer) =>
      layer.id === id
        ? {
            ...layer,
            name: name.trim() || layer.name,
          }
        : layer,
    ) as MemeLayer[];
    set(applySceneChange(state, next));
  },
  setLayerHidden: (id, hidden) => {
    const state = get();
    const next = cloneScene(state.scene);
    next.layers = next.layers.map((layer) => (layer.id === id ? { ...layer, hidden } : layer)) as MemeLayer[];
    set(applySceneChange(state, next));
  },
  setLayerLocked: (id, locked) => {
    const state = get();
    const next = cloneScene(state.scene);
    next.layers = next.layers.map((layer) => (layer.id === id ? { ...layer, locked } : layer)) as MemeLayer[];
    set(applySceneChange(state, next));
  },
  bringSelectedToFront: () => {
    const state = get();
    const selectedSet = new Set(state.selectedIds);

    if (selectedSet.size === 0) {
      return;
    }

    const next = cloneScene(state.scene);
    const fixed = next.layers.filter((layer) => !selectedSet.has(layer.id));
    const selected = next.layers.filter((layer) => selectedSet.has(layer.id));
    next.layers = [...fixed, ...selected];
    set(applySceneChange(state, next));
  },
  sendSelectedToBack: () => {
    const state = get();
    const selectedSet = new Set(state.selectedIds);

    if (selectedSet.size === 0) {
      return;
    }

    const next = cloneScene(state.scene);
    const selected = next.layers.filter((layer) => selectedSet.has(layer.id));
    const fixed = next.layers.filter((layer) => !selectedSet.has(layer.id));
    next.layers = [...selected, ...fixed];
    set(applySceneChange(state, next));
  },
  centerSelectedHorizontally: () => {
    const state = get();
    const selected = new Set(state.selectedIds);

    if (selected.size === 0) {
      return;
    }

    const next = cloneScene(state.scene);
    next.layers = next.layers.map((layer) => {
      if (!selected.has(layer.id) || layer.locked) {
        return layer;
      }

      return {
        ...layer,
        x: (next.width - layer.width) / 2,
      };
    }) as MemeLayer[];

    set(applySceneChange(state, next));
  },
  centerSelectedVertically: () => {
    const state = get();
    const selected = new Set(state.selectedIds);

    if (selected.size === 0) {
      return;
    }

    const next = cloneScene(state.scene);
    next.layers = next.layers.map((layer) => {
      if (!selected.has(layer.id) || layer.locked) {
        return layer;
      }

      return {
        ...layer,
        y: (next.height - layer.height) / 2,
      };
    }) as MemeLayer[];

    set(applySceneChange(state, next));
  },
  groupSelected: () => {
    const state = get();
    if (state.selectedIds.length < 2) {
      return;
    }

    const groupId = createId("group");
    const selected = new Set(state.selectedIds);
    const next = cloneScene(state.scene);

    next.layers = next.layers.map((layer) =>
      selected.has(layer.id)
        ? {
            ...layer,
            groupId,
          }
        : layer,
    ) as MemeLayer[];

    set(applySceneChange(state, next));
  },
  ungroupSelected: () => {
    const state = get();
    const selected = new Set(state.selectedIds);
    if (selected.size === 0) {
      return;
    }

    const next = cloneScene(state.scene);
    next.layers = next.layers.map((layer) =>
      selected.has(layer.id)
        ? {
            ...layer,
            groupId: undefined,
          }
        : layer,
    ) as MemeLayer[];

    set(applySceneChange(state, next));
  },
  nudgeSelected: (dx, dy) => {
    const state = get();
    const selected = new Set(state.selectedIds);

    if (selected.size === 0) {
      return;
    }

    const next = cloneScene(state.scene);
    next.layers = next.layers.map((layer) => {
      if (!selected.has(layer.id) || layer.locked) {
        return layer;
      }
      return {
        ...layer,
        ...(state.constrainToArtboard
          ? clampInsideArtboard(layer, layer.x + dx, layer.y + dy, next.width, next.height)
          : { x: layer.x + dx, y: layer.y + dy }),
      };
    }) as MemeLayer[];

    set(applySceneChange(state, next));
  },
  beginInteraction: () => {
    set((state) => ({
      history: {
        ...state.history,
        interactionSnapshot: state.history.interactionSnapshot ?? cloneScene(state.scene),
      },
    }));
  },
  endInteraction: () => {
    set((state) => {
      if (!state.history.interactionSnapshot) {
        return {};
      }

      const snapshot = state.history.interactionSnapshot;
      if (!sceneChanged(snapshot, state.scene)) {
        return {
          history: {
            ...state.history,
            interactionSnapshot: null,
          },
        };
      }

      const past = [...state.history.past, snapshot];
      const trimmedPast = past.length > HISTORY_LIMIT ? past.slice(past.length - HISTORY_LIMIT) : past;

      return {
        history: {
          ...state.history,
          past: trimmedPast,
          future: [],
          interactionSnapshot: null,
        },
      };
    });
  },
  undo: () => {
    set((state) => {
      if (state.history.past.length === 0) {
        return {};
      }

      const previous = state.history.past[state.history.past.length - 1];
      const past = state.history.past.slice(0, -1);
      const future = [cloneScene(state.scene), ...state.history.future].slice(0, HISTORY_LIMIT);

      return {
        scene: cloneScene(previous),
        selectedIds: sanitizeSelection(state.selectedIds, previous.layers),
        history: {
          past,
          future,
          interactionSnapshot: null,
        },
      };
    });
  },
  redo: () => {
    set((state) => {
      if (state.history.future.length === 0) {
        return {};
      }

      const [nextScene, ...futureRest] = state.history.future;
      const past = [...state.history.past, cloneScene(state.scene)].slice(-HISTORY_LIMIT);

      return {
        scene: cloneScene(nextScene),
        selectedIds: sanitizeSelection(state.selectedIds, nextScene.layers),
        history: {
          past,
          future: futureRest,
          interactionSnapshot: null,
        },
      };
    });
  },
  setZoom: (zoom) => {
    set({ zoom: clamp(zoom, MIN_ZOOM, MAX_ZOOM) });
  },
  zoomBy: (delta) => {
    set((state) => ({ zoom: clamp(state.zoom + delta, MIN_ZOOM, MAX_ZOOM) }));
  },
  fitToScreen: (containerWidth, containerHeight) => {
    void containerWidth;
    void containerHeight;
    set({
      zoom: clamp(DEFAULT_VIEW_ZOOM, MIN_ZOOM, MAX_ZOOM),
      pan: { x: 0, y: 0 },
    });
  },
  setPan: (x, y) => {
    set({ pan: { x, y } });
  },
  setShowGrid: (enabled) => {
    set({ showGrid: enabled });
  },
  setShowSafeGuides: (enabled) => {
    set({ showSafeGuides: enabled });
  },
  setSnapEnabled: (enabled) => {
    set({ snapEnabled: enabled });
  },
  setConstrainToArtboard: (enabled) => {
    set({ constrainToArtboard: enabled });
  },
  setKeepAspectOnResize: (enabled) => {
    set({ keepAspectOnResize: enabled });
  },
  setActiveSidebarTab: (tab) => {
    set({ activeSidebarTab: tab });
  },
}));
