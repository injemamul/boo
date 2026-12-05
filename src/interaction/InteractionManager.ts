import type { AnimationController } from "../animation/AnimationController";
import { DragController } from "../desktop/DragController";
import { PointerController } from "../desktop/PointerController";
import { windowManager } from "../desktop/WindowManager";

interface InteractionCallbacks {
  onOpenMenu: () => void;
  onActivity?: () => void;
}

const DRAG_THRESHOLD = 6;
const DOUBLE_TAP_MS = 360;
const LONG_PRESS_MS = 270;
const TAP_MAX_MS = 420;

/**
 * One Pointer Events implementation for mouse, trackpad and touch. Handles the
 * difference between a tap, a double tap, a hold, and a drag, and feeds the
 * animation controller. It also drives native window dragging.
 */
export class InteractionManager {
  private readonly drag = new DragController();
  private readonly pointer: PointerController;
  private attached = false;
  private pointerId: number | null = null;
  private pressed = false;
  private dragging = false;
  private longPressed = false;
  private startX = 0;
  private startY = 0;
  private startedAt = 0;
  private lastMoveAt = 0;
  private lastClientX = 0;
  private lastClientY = 0;
  private velocityX = 0;
  private velocityY = 0;
  private holdTimer = 0;
  private tapResetTimer = 0;
  private tapCount = 0;
  private lastTapAt = -1000;
  private pointerType = "mouse";

  constructor(
    private readonly controller: AnimationController,
    private readonly callbacks: InteractionCallbacks,
  ) {
    this.pointer = new PointerController(controller);
  }

  attach(): void {
    if (this.attached) return;
    this.attached = true;
    window.addEventListener("pointerdown", this.onPointerDown, { passive: false });
    window.addEventListener("pointermove", this.onPointerMove, { passive: true });
    window.addEventListener("pointerup", this.onPointerUp, { passive: true });
    window.addEventListener("pointercancel", this.onPointerCancel, { passive: true });
    window.addEventListener("pointerleave", this.onPointerLeave, { passive: true });
    window.addEventListener("contextmenu", this.onContextMenu);
    window.addEventListener("blur", this.onWindowBlur);
  }

  dispose(): void {
    if (!this.attached) return;
    this.attached = false;
    window.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointercancel", this.onPointerCancel);
    window.removeEventListener("pointerleave", this.onPointerLeave);
    window.removeEventListener("contextmenu", this.onContextMenu);
    window.removeEventListener("blur", this.onWindowBlur);
    this.clearHold();
    this.drag.cancel();
  }

  handleNativeCursor(payload: { x: number; y: number; inside: boolean }): void {
    this.pointer.handleNative(payload);
  }

  private onContextMenu = (event: MouseEvent) => {
    event.preventDefault();
    if (this.pressed) return;
    this.controller.hover(true);
    this.callbacks.onOpenMenu();
  };

  private onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    if (this.pressed) return;
    const target = event.target;
    if (target instanceof Element && !target.closest(".boo-root")) return;

    event.preventDefault();
    void windowManager.closeContextMenu();
    this.pressed = true;
    this.dragging = false;
    this.longPressed = false;
    this.pointerId = event.pointerId;
    this.pointerType = event.pointerType || "mouse";
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.lastClientX = event.clientX;
    this.lastClientY = event.clientY;
    this.startedAt = performance.now();
    this.lastMoveAt = this.startedAt;
    this.velocityX = 0;
    this.velocityY = 0;

    try {
      (event.target as Element).setPointerCapture?.(event.pointerId);
    } catch {
      // Pointer capture is a nicety; ignore if the target refuses it.
    }

    this.drag.begin(event.screenX, event.screenY);
    this.controller.press();
    this.pointer.handleDomMove(event.clientX, event.clientY, true);
    this.callbacks.onActivity?.();

    this.clearHold();
    this.holdTimer = window.setTimeout(() => {
      if (!this.pressed || this.dragging) return;
      this.longPressed = true;
      this.controller.longPress();
    }, LONG_PRESS_MS);
  };

  private onPointerMove = (event: PointerEvent) => {
    if (!this.pressed || event.pointerId !== this.pointerId) {
      this.pointer.handleDomMove(event.clientX, event.clientY, true);
      return;
    }

    const now = performance.now();
    const dt = Math.max(1, now - this.lastMoveAt);
    const instantaneousX = ((event.clientX - this.lastClientX) / dt) * 1000;
    const instantaneousY = ((event.clientY - this.lastClientY) / dt) * 1000;
    this.velocityX = this.velocityX * 0.55 + instantaneousX * 0.45;
    this.velocityY = this.velocityY * 0.55 + instantaneousY * 0.45;
    this.lastMoveAt = now;
    this.lastClientX = event.clientX;
    this.lastClientY = event.clientY;

    const dx = event.clientX - this.startX;
    const dy = event.clientY - this.startY;
    if (!this.dragging && dx * dx + dy * dy > DRAG_THRESHOLD * DRAG_THRESHOLD) {
      this.dragging = true;
      this.longPressed = false;
      this.clearHold();
      this.controller.beginDrag();
      document.documentElement.dataset.booDragging = "true";
    }

    if (this.dragging) {
      this.drag.move(event.screenX, event.screenY);
      this.controller.dragMotion(this.velocityX, this.velocityY);
    }
    this.pointer.handleDomMove(event.clientX, event.clientY, true);
  };

  private onPointerUp = (event: PointerEvent) => {
    if (!this.pressed || event.pointerId !== this.pointerId) return;
    const duration = performance.now() - this.startedAt;
    const dx = event.clientX - this.startX;
    const dy = event.clientY - this.startY;
    const distance = Math.hypot(dx, dy);
    const wasDragging = this.dragging;
    const wasLongPressed = this.longPressed;
    const speed = Math.hypot(this.velocityX, this.velocityY);

    this.cleanupPointerState();
    if (wasDragging) this.drag.end();
    else this.drag.cancel();

    if (wasDragging) {
      this.controller.endDrag(this.velocityX, this.velocityY);
      if (this.pointerType === "touch" && speed > 780 && distance > 32) {
        this.controller.swipe(this.velocityX >= 0 ? 1 : -1);
      }
      return;
    }

    this.controller.release();
    if (wasLongPressed || duration > TAP_MAX_MS) return;

    const now = performance.now();
    if (now - this.lastTapAt < DOUBLE_TAP_MS) this.tapCount += 1;
    else this.tapCount = 1;
    this.lastTapAt = now;
    const streak = this.tapCount;
    this.controller.tap(streak);
    this.callbacks.onActivity?.();

    if (this.tapResetTimer) window.clearTimeout(this.tapResetTimer);
    this.tapResetTimer = window.setTimeout(() => {
      this.tapCount = 0;
      this.tapResetTimer = 0;
    }, 900);
  };

  private onPointerCancel = () => {
    if (!this.pressed) return;
    const wasDragging = this.dragging;
    this.cleanupPointerState();
    this.drag.cancel();
    if (wasDragging) this.controller.endDrag(0, 0);
    else this.controller.release();
  };

  private onPointerLeave = () => {
    if (this.pressed) return;
    this.pointer.handleLeave();
  };

  private onWindowBlur = () => {
    if (!this.pressed) return;
    const wasDragging = this.dragging;
    this.cleanupPointerState();
    if (wasDragging) this.drag.end();
    else this.drag.cancel();
    if (wasDragging) this.controller.endDrag(0, 0);
    else this.controller.release();
  };

  private cleanupPointerState(): void {
    this.pressed = false;
    this.dragging = false;
    this.longPressed = false;
    this.pointerId = null;
    this.clearHold();
    document.documentElement.dataset.booDragging = "false";
  }

  private clearHold(): void {
    if (this.holdTimer) {
      window.clearTimeout(this.holdTimer);
      this.holdTimer = 0;
    }
  }
}
