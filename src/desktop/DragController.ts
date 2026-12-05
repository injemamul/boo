import { windowManager } from "./WindowManager";

/**
 * Moves Boo's native window with the cursor. Updates are coalesced into animation
 * frames so a 120Hz trackpad does not flood the IPC bridge.
 */
export class DragController {
  private active = false;
  private startX = 0;
  private startY = 0;
  private latestX = 0;
  private latestY = 0;
  private frame = 0;
  private started = false;

  begin(screenX: number, screenY: number): void {
    this.active = true;
    this.started = true;
    this.startX = screenX;
    this.startY = screenY;
    this.latestX = screenX;
    this.latestY = screenY;
    void windowManager.beginDrag(screenX, screenY);
  }

  move(screenX: number, screenY: number): void {
    if (!this.active) return;
    this.latestX = screenX;
    this.latestY = screenY;
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      if (!this.active) return;
      void windowManager.dragTo(this.latestX, this.latestY);
    });
  }

  isActive(): boolean {
    return this.active;
  }

  end(): void {
    if (!this.active) return;
    this.active = false;
    if (this.frame) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
    // Push the final coordinate once more, then release the native hit-test lock.
    void windowManager.dragTo(this.latestX, this.latestY).finally(() => {
      void windowManager.endDrag();
    });
    this.started = false;
  }

  cancel(): void {
    this.active = false;
    if (this.frame) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
    if (this.started) {
      this.started = false;
      void windowManager.endDrag();
    }
  }

  screenDelta(): { x: number; y: number } {
    return { x: this.latestX - this.startX, y: this.latestY - this.startY };
  }
}
