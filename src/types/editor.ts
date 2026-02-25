export type LayerType = "image" | "text" | "sticker" | "shape";

export type ShapeKind = "rect" | "circle" | "arrow" | "speech";

export type TextPreset = "classic" | "bold" | "outline" | "shadow" | "modern" | "custom";

export type TextTone = "savage" | "wholesome" | "sarcastic" | "corporate" | "crypto" | "gen-z";

export interface LayerBase {
  id: string;
  type: LayerType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  flipX: boolean;
  flipY: boolean;
  locked: boolean;
  hidden: boolean;
  keepAspectRatio: boolean;
  groupId?: string;
}

export interface ImageLayer extends LayerBase {
  type: "image" | "sticker";
  src: string;
  blur: number;
  tint?: string;
  cropLeft?: number;
  cropRight?: number;
  cropTop?: number;
  cropBottom?: number;
}

export interface TextLayer extends LayerBase {
  type: "text";
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  lineHeight: number;
  letterSpacing: number;
  align: "left" | "center" | "right";
  verticalAlign: "top" | "middle" | "bottom";
  backgroundColor?: string;
  autoFit: boolean;
  preset: TextPreset;
}

export interface ShapeLayer extends LayerBase {
  type: "shape";
  shapeKind: ShapeKind;
  fill: string;
  stroke: string;
  strokeWidth: number;
  cornerRadius: number;
}

export type MemeLayer = ImageLayer | TextLayer | ShapeLayer;

export interface SceneState {
  version: number;
  title: string;
  width: number;
  height: number;
  background: string | null;
  layers: MemeLayer[];
  tags: string[];
}

export interface StickerAsset {
  id: string;
  name: string;
  category: "characters" | "logos" | "extras" | "reactions";
  src: string;
  tags: string[];
  defaultWidth: number;
  defaultHeight: number;
  tintable?: boolean;
}

export interface MemeTemplate {
  id: string;
  name: string;
  description: string;
  thumbnail: string;
  image: string;
  tags: string[];
  topText?: string;
  bottomText?: string;
}

export interface StoredProject {
  id: string;
  title: string;
  previewDataUrl: string;
  scene: SceneState;
  authorName: string;
  published: boolean;
  moderationStatus: "ok" | "review" | "blocked";
  moderationNotes?: string;
  likes: number;
  reports: number;
  views: number;
  staffPick: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DbSchema {
  projects: Record<string, StoredProject>;
}
