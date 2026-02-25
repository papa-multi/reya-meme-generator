import { createId } from "@/lib/id";
import { sanitizeText } from "@/lib/sanitize";
import { DEFAULT_ARTBOARD_BACKGROUND } from "@/lib/scene-utils";
import type {
  ImageLayer,
  MemeLayer,
  MemeTemplate,
  SceneState,
  ShapeKind,
  ShapeLayer,
  TextLayer,
  TextPreset,
} from "@/types/editor";

export const MEME_TEXT_PRESETS: Array<{
  id: TextPreset;
  label: string;
  description: string;
  style: Partial<TextLayer>;
}> = [
  {
    id: "classic",
    label: "Classic Meme",
    description: "Impact style with bold stroke",
    style: {
      fontFamily: "Impact",
      fontSize: 92,
      fontWeight: 800,
      fill: "#ffffff",
      stroke: "#111111",
      strokeWidth: 8,
      shadowColor: "#000000",
      shadowBlur: 3,
      shadowOffsetX: 0,
      shadowOffsetY: 2,
      align: "center",
      lineHeight: 1,
      letterSpacing: 2,
    },
  },
  {
    id: "bold",
    label: "Bold Sans",
    description: "Modern solid caption",
    style: {
      fontFamily: "Space Grotesk",
      fontSize: 74,
      fontWeight: 700,
      fill: "#111111",
      stroke: "#ffffff",
      strokeWidth: 0,
      shadowColor: "#000000",
      shadowBlur: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      align: "center",
      lineHeight: 1.1,
      letterSpacing: 0.5,
    },
  },
  {
    id: "outline",
    label: "Outlined",
    description: "Transparent fill + thick edge",
    style: {
      fontFamily: "Bebas Neue",
      fontSize: 88,
      fontWeight: 700,
      fill: "#ffffff",
      stroke: "#0f4326",
      strokeWidth: 6,
      shadowColor: "#111111",
      shadowBlur: 8,
      shadowOffsetX: 0,
      shadowOffsetY: 3,
      align: "center",
      lineHeight: 1,
      letterSpacing: 1,
    },
  },
  {
    id: "shadow",
    label: "Shadow Pop",
    description: "Comic style drop shadow",
    style: {
      fontFamily: "Bebas Neue",
      fontSize: 86,
      fontWeight: 700,
      fill: "#ffffff",
      stroke: "#111111",
      strokeWidth: 2,
      shadowColor: "#111111",
      shadowBlur: 0,
      shadowOffsetX: 5,
      shadowOffsetY: 5,
      align: "center",
      lineHeight: 1,
      letterSpacing: 1.5,
    },
  },
  {
    id: "modern",
    label: "Modern Highlight",
    description: "Rounded headline with background",
    style: {
      fontFamily: "Space Grotesk",
      fontSize: 62,
      fontWeight: 700,
      fill: "#111111",
      stroke: "#ffffff",
      strokeWidth: 0,
      backgroundColor: "#c8ffd9d4",
      shadowColor: "#000000",
      shadowBlur: 1,
      shadowOffsetX: 0,
      shadowOffsetY: 1,
      align: "center",
      lineHeight: 1.2,
      letterSpacing: 0.5,
    },
  },
];

function getPresetStyle(preset: TextPreset): Partial<TextLayer> {
  return MEME_TEXT_PRESETS.find((item) => item.id === preset)?.style ?? {};
}

export function nextLayerName(type: MemeLayer["type"], layers: MemeLayer[]): string {
  const byType = layers.filter((layer) => layer.type === type).length + 1;
  const names: Record<MemeLayer["type"], string> = {
    image: "Image",
    text: "Text",
    sticker: "Sticker",
    shape: "Shape",
  };
  return `${names[type]} ${byType}`;
}

export function createTextLayer(
  layers: MemeLayer[],
  text = "NEW MEME",
  preset: TextPreset = "classic",
  x = 90,
  y = 70,
): TextLayer {
  const base = getPresetStyle(preset);

  return {
    id: createId("layer"),
    type: "text",
    name: nextLayerName("text", layers),
    x,
    y,
    width: 900,
    height: 180,
    rotation: 0,
    opacity: 1,
    flipX: false,
    flipY: false,
    locked: false,
    hidden: false,
    keepAspectRatio: false,
    text: sanitizeText(text, 180) || "NEW MEME",
    fontFamily: base.fontFamily ?? "Impact",
    fontSize: base.fontSize ?? 88,
    fontWeight: base.fontWeight ?? 800,
    fill: base.fill ?? "#ffffff",
    stroke: base.stroke ?? "#111111",
    strokeWidth: base.strokeWidth ?? 8,
    shadowColor: base.shadowColor ?? "#111111",
    shadowBlur: base.shadowBlur ?? 2,
    shadowOffsetX: base.shadowOffsetX ?? 0,
    shadowOffsetY: base.shadowOffsetY ?? 1,
    lineHeight: base.lineHeight ?? 1,
    letterSpacing: base.letterSpacing ?? 0,
    align: base.align ?? "center",
    verticalAlign: base.verticalAlign ?? "middle",
    autoFit: true,
    preset,
    backgroundColor: base.backgroundColor,
  };
}

export function createImageLayer(
  layers: MemeLayer[],
  src: string,
  width = 720,
  height = 720,
  type: "image" | "sticker" = "image",
): ImageLayer {
  return {
    id: createId("layer"),
    type,
    name: nextLayerName(type, layers),
    x: 180,
    y: 180,
    width,
    height,
    rotation: 0,
    opacity: 1,
    flipX: false,
    flipY: false,
    keepAspectRatio: true,
    locked: false,
    hidden: false,
    src,
    blur: 0,
    tint: "",
    cropLeft: 0,
    cropRight: 0,
    cropTop: 0,
    cropBottom: 0,
  };
}

export function createShapeLayer(
  layers: MemeLayer[],
  shapeKind: ShapeKind,
  x = 200,
  y = 200,
): ShapeLayer {
  const defaults: Record<ShapeKind, { width: number; height: number; fill: string; stroke: string }> = {
    rect: { width: 260, height: 140, fill: "#47f28499", stroke: "#0f4326" },
    circle: { width: 180, height: 180, fill: "#ffffffc9", stroke: "#000000" },
    arrow: { width: 280, height: 100, fill: "#47f284c2", stroke: "#0f4326" },
    speech: { width: 360, height: 180, fill: "#ffffffeb", stroke: "#000000" },
  };

  const d = defaults[shapeKind];

  return {
    id: createId("layer"),
    type: "shape",
    name: nextLayerName("shape", layers),
    x,
    y,
    width: d.width,
    height: d.height,
    rotation: 0,
    opacity: 1,
    flipX: false,
    flipY: false,
    keepAspectRatio: shapeKind !== "rect" && shapeKind !== "speech",
    locked: false,
    hidden: false,
    shapeKind,
    fill: d.fill,
    stroke: d.stroke,
    strokeWidth: 3,
    cornerRadius: shapeKind === "rect" ? 14 : 18,
  };
}

export function createTemplateScene(template: MemeTemplate): SceneState {
  const scene: SceneState = {
    version: 1,
    title: template.name,
    width: 1080,
    height: 1080,
    background: DEFAULT_ARTBOARD_BACKGROUND,
    layers: [],
    tags: template.tags,
  };

  const imageLayer = createImageLayer(scene.layers, template.image, 1080, 1080, "image");
  imageLayer.name = "Template Base";
  imageLayer.locked = true;
  imageLayer.x = 0;
  imageLayer.y = 0;

  scene.layers.push(imageLayer);

  if (template.topText) {
    scene.layers.push(createTextLayer(scene.layers, template.topText, "classic", 80, 35));
  }

  if (template.bottomText) {
    scene.layers.push(createTextLayer(scene.layers, template.bottomText, "classic", 80, 860));
  }

  return scene;
}
