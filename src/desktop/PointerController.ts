import type { AnimationController } from "../animation/AnimationController";
import type { CursorPayload } from "./types";

/**
 * Normalises native screen-cursor events and DOM pointer events into the same
 * gaze signal. Native events win once available, because they keep working even
 * while the window is click-through.
 */
export class PointerController {
  private hasNative = false;

  constructor(private readonly controller: AnimationController) {}

  handleNative(payload: CursorPayload): void {
    this.hasNative = true;
    this.controller.setPointer(payload);
  }

  handleDomMove(clientX: number, clientY: number, inside: boolean): void {
    if (this.hasNative) {
      this.controller.hover(inside);
      return;
    }
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    this.controller.setPointer({
      x: (clientX / width - 0.5) * 2,
      y: (0.5 - clientY / height) * 2,
      inside,
    });
  }

  handleLeave(): void {
    if (!this.hasNative) this.controller.hover(false);
  }
}
