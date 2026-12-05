import type { EmotionId } from "../shared/emotions";

interface TransientEmotion {
  id: EmotionId;
  until: number;
}

export type EmotionCause = "base" | "transient" | "expiry";

type EmotionListener = (next: EmotionId, previous: EmotionId, cause: EmotionCause) => void;

/**
 * Owns which emotion Boo is feeling. Interactions create short "transient"
 * feelings (a poke makes Boo happy for a moment); the mood chosen from the menu
 * is the persistent base mood. This prevents competing systems from fighting
 * over the face.
 */
export class EmotionController {
  private base: EmotionId = "idle";
  private transient: TransientEmotion | null = null;
  private current: EmotionId = "idle";
  private listeners = new Set<EmotionListener>();

  getBase(): EmotionId {
    return this.base;
  }

  getCurrent(): EmotionId {
    return this.current;
  }

  hasTransient(): boolean {
    return this.transient !== null;
  }

  setBase(emotion: EmotionId, opts: { clearTransient?: boolean } = {}): void {
    const { clearTransient = true } = opts;
    this.base = emotion;
    if (clearTransient) this.transient = null;
    this.sync("base");
  }

  setTransient(emotion: EmotionId, durationSeconds: number, now: number): void {
    this.transient = {
      id: emotion,
      until: now + Math.max(0.1, durationSeconds),
    };
    this.sync("transient");
  }

  clearTransient(): void {
    const had = this.transient !== null;
    this.transient = null;
    if (had) this.sync("expiry");
  }

  /** Advance timers. Returns the current emotion. */
  update(now: number): EmotionId {
    if (this.transient && now >= this.transient.until) {
      this.transient = null;
      this.sync("expiry");
    }
    return this.current;
  }

  onChange(listener: EmotionListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private sync(cause: EmotionCause): void {
    const next = this.transient?.id ?? this.base;
    if (next === this.current) return;
    const previous = this.current;
    this.current = next;
    for (const listener of this.listeners) listener(next, previous, cause);
  }
}
