/**
 * The complete emotional vocabulary of Boo.
 * The order here is the order shown in the mood picker.
 */
export const EMOTION_IDS = [
  "idle",
  "happy",
  "excited",
  "curious",
  "surprised",
  "shy",
  "sad",
  "angry",
  "sleepy",
  "sleeping",
  "laughing",
  "love",
  "confused",
  "dizzy",
  "mischievous",
] as const;

export type EmotionId = (typeof EMOTION_IDS)[number];

export interface EmotionMeta {
  id: EmotionId;
  label: string;
  /** Optional shorter label for the compact mood grid. */
  menuLabel?: string;
  /** A few words for tooltips and the settings screen. */
  description: string;
  /** A small accent dot, kept inside Boo's purple / blue family. */
  accent: string;
}

export const EMOTIONS: EmotionMeta[] = [
  { id: "idle", label: "Idle", description: "Just floating around", accent: "#a78bfa" },
  { id: "happy", label: "Happy", description: "Bouncing with joy", accent: "#c4b5fd" },
  { id: "excited", label: "Excited", description: "Too much energy to contain", accent: "#8ab4ff" },
  { id: "curious", label: "Curious", description: "What's that over there?", accent: "#93c5fd" },
  { id: "surprised", label: "Surprised", description: "Oh! Hello!", accent: "#f0abfc" },
  { id: "shy", label: "Shy", description: "Peek-a-boo", accent: "#fda4af" },
  { id: "sad", label: "Sad", description: "A little grey cloud", accent: "#7dd3fc" },
  { id: "angry", label: "Angry", description: "Tiny thunder", accent: "#fca5a5" },
  { id: "sleepy", label: "Sleepy", description: "Eyelids are heavy", accent: "#a5b4fc" },
  { id: "sleeping", label: "Sleeping", description: "Dreaming of snacks", accent: "#818cf8" },
  { id: "laughing", label: "Laughing", description: "Can't stop giggling", accent: "#f9a8d4" },
  { id: "love", label: "Love", description: "Full of warm fuzzies", accent: "#fb7185" },
  { id: "confused", label: "Confused", description: "Hmm... maybe?", accent: "#b8a7ff" },
  { id: "dizzy", label: "Dizzy", description: "The room is spinning", accent: "#c084fc" },
  { id: "mischievous", label: "Mischievous", menuLabel: "Mischief", description: "Up to something", accent: "#a78bfa" },
];

export const EMOTION_MAP: Record<EmotionId, EmotionMeta> = Object.fromEntries(
  EMOTIONS.map((e) => [e.id, e]),
) as Record<EmotionId, EmotionMeta>;

export function isEmotionId(value: unknown): value is EmotionId {
  return typeof value === "string" && (EMOTION_IDS as readonly string[]).includes(value);
}

export const DEFAULT_EMOTION: EmotionId = "idle";
