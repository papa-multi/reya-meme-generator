import type { SceneState, TextTone } from "@/types/editor";

const toneOpeners: Record<TextTone, string[]> = {
  savage: [
    "Respectfully, this aged like milk",
    "POV: confidence level 100, results level 0",
    "This strategy belongs in a museum",
  ],
  wholesome: [
    "Progress, not perfection",
    "Small wins still count",
    "Me cheering for your comeback",
  ],
  sarcastic: [
    "Brilliant plan, tiny side effect",
    "Nothing could possibly go wrong",
    "Surely this is the final version",
  ],
  corporate: [
    "Q1 objective: survive and align",
    "Action items: panic less, ship more",
    "Stakeholder mood: cautiously optimistic",
  ],
  crypto: [
    "Buy high, panic lower",
    "Diamond hands, paper sleep",
    "Portfolio update: emotional damage",
  ],
  "gen-z": [
    "This is not giving main character",
    "Absolute cinema, zero context",
    "Mood: delulu but committed",
  ],
};

const closers = [
  "and somehow it works",
  "while the chat says W",
  "before coffee even hits",
  "on live internet time",
  "with zero recovery plan",
  "and we call it iteration",
  "because vibes > logic",
  "for legal reasons this is a joke",
  "while pretending this is fine",
  "and then we run it back",
];

export function generateCaptionVariations({
  tone,
  context,
  count,
}: {
  tone: TextTone;
  context?: string;
  count?: number;
}): string[] {
  const requested = count ?? 10;
  const openerPool = toneOpeners[tone] ?? toneOpeners.sarcastic;
  const contextPhrase = context?.trim() ? ` about ${context.trim()}` : "";
  const set = new Set<string>();

  for (let i = 0; i < requested * 4; i += 1) {
    const opener = openerPool[i % openerPool.length];
    const closer = closers[i % closers.length];
    set.add(`${opener}${contextPhrase} ${closer}`);
    if (set.size >= requested) {
      break;
    }
  }

  return Array.from(set).slice(0, requested);
}

export function suggestTextPlacement(scene: SceneState): {
  top: { x: number; y: number };
  bottom: { x: number; y: number };
} {
  const occupiedTop = scene.layers.some((layer) => layer.y < scene.height * 0.28);
  const occupiedBottom = scene.layers.some((layer) => layer.y + layer.height > scene.height * 0.72);

  return {
    top: {
      x: 70,
      y: occupiedTop ? scene.height * 0.34 : 50,
    },
    bottom: {
      x: 70,
      y: occupiedBottom ? scene.height * 0.6 : scene.height - 220,
    },
  };
}
