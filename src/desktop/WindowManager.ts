import { desktop } from "./bridge";

/**
 * A tiny facade around window-level native commands. Keeping this separate from
 * the React store means interaction code never needs to know about Tauri.
 */
class WindowManager {
  async beginDrag(screenX: number, screenY: number): Promise<void> {
    await desktop.beginInteraction(screenX, screenY);
  }

  async dragTo(screenX: number, screenY: number): Promise<void> {
    await desktop.dragTo(screenX, screenY);
  }

  async endDrag(): Promise<void> {
    await desktop.endInteraction();
  }

  async openContextMenu(): Promise<void> {
    await desktop.showMenu();
  }

  async closeContextMenu(): Promise<void> {
    await desktop.hideMenu();
  }

  async openSettings(): Promise<void> {
    await desktop.showSettings();
  }

  async closeSettings(): Promise<void> {
    await desktop.hideSettings();
  }

  async moveTo(mode: "center" | "cursor"): Promise<void> {
    await desktop.moveMain(mode);
  }

  async setVisible(visible: boolean): Promise<void> {
    await desktop.setVisible(visible);
  }

  async quit(): Promise<void> {
    await desktop.quit();
  }
}

export const windowManager = new WindowManager();
