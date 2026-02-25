import type { MemeLayer, SceneState } from "@/types/editor";

export const HISTORY_LIMIT = 200;
export const DEFAULT_ARTBOARD_BACKGROUND = "#0b0b0d";

export function cloneScene(scene: SceneState): SceneState {
  return structuredClone(scene);
}

export function createBlankScene(width = 1080, height = 1080): SceneState {
  return {
    version: 1,
    title: "Untitled Meme",
    width,
    height,
    background: null,
    layers: [],
    tags: [],
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clampLayerPosition(
  layer: Pick<MemeLayer, "width" | "height">,
  x: number,
  y: number,
  sceneWidth: number,
  sceneHeight: number,
  minVisible = 36,
): { x: number; y: number } {
  const minX = minVisible - Math.abs(layer.width);
  const minY = minVisible - Math.abs(layer.height);
  const maxX = sceneWidth - minVisible;
  const maxY = sceneHeight - minVisible;

  return {
    x: clamp(x, minX, maxX),
    y: clamp(y, minY, maxY),
  };
}

export function withLayer(
  layers: MemeLayer[],
  layerId: string,
  updater: (layer: MemeLayer) => MemeLayer,
): MemeLayer[] {
  return layers.map((layer) => (layer.id === layerId ? updater(layer) : layer));
}

export function getLayerBounds(layer: MemeLayer): {
  x: number;
  y: number;
  right: number;
  bottom: number;
  centerX: number;
  centerY: number;
} {
  const x = layer.x;
  const y = layer.y;
  const width = Math.abs(layer.width);
  const height = Math.abs(layer.height);

  return {
    x,
    y,
    right: x + width,
    bottom: y + height,
    centerX: x + width / 2,
    centerY: y + height / 2,
  };
}

export function reorderByIds(layers: MemeLayer[], orderedIds: string[]): MemeLayer[] {
  const layerById = new Map(layers.map((layer) => [layer.id, layer]));
  const reordered: MemeLayer[] = [];

  orderedIds.forEach((id) => {
    const layer = layerById.get(id);
    if (layer) {
      reordered.push(layer);
      layerById.delete(id);
    }
  });

  layerById.forEach((layer) => reordered.push(layer));
  return reordered;
}
