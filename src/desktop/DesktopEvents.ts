import { listenNative, NATIVE_EVENTS } from "./bridge";
import type { BooSettings, CursorPayload } from "./types";
import type { EmotionId } from "../shared/emotions";

export interface DesktopEventHandlers {
  onCursor?: (payload: CursorPayload) => void;
  onSettings?: (settings: BooSettings) => void;
  onEmotion?: (emotion: EmotionId) => void;
  onVisibility?: (visible: boolean) => void;
}

/**
 * Subscribes to native pushes once and returns a single disposer. No listeners
 * are ever added without being removed again.
 */
export async function subscribeDesktopEvents(handlers: DesktopEventHandlers): Promise<() => void> {
  const unlisteners: Array<() => void> = [];
  let disposed = false;

  const add = async <T>(event: string, handler?: (payload: T) => void) => {
    if (!handler) return;
    const unlisten = await listenNative<T>(event, handler);
    if (disposed) unlisten();
    else unlisteners.push(unlisten);
  };

  await Promise.all([
    add<CursorPayload>(NATIVE_EVENTS.cursor, handlers.onCursor),
    add<BooSettings>(NATIVE_EVENTS.settings, handlers.onSettings),
    add<{ emotion: EmotionId }>(NATIVE_EVENTS.emotion, (payload) => handlers.onEmotion?.(payload.emotion)),
    add<{ visible: boolean }>(NATIVE_EVENTS.visibility, (payload) => handlers.onVisibility?.(payload.visible)),
  ]);

  return () => {
    disposed = true;
    for (const unlisten of unlisteners) unlisten();
    unlisteners.length = 0;
  };
}
