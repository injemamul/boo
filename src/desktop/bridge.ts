import { invoke } from "@tauri-apps/api/core";
import type { UnlistenFn } from "@tauri-apps/api/event";
import { listen } from "@tauri-apps/api/event";
import type { BootInfo, BooSettings, DesktopState } from "./types";
import type { EmotionId } from "../shared/emotions";

export const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export const NATIVE_EVENTS = {
  cursor: "boo://cursor",
  settings: "boo://settings",
  emotion: "boo://emotion",
  visibility: "boo://visibility",
} as const;

/**
 * Calls a Rust command, returning null outside Tauri or when the command fails.
 * Use this for best-effort window commands. User-facing settings use
 * invokeNativeStrict so errors can be surfaced.
 */
export async function invokeNative<T>(
  command: string,
  args?: Record<string, unknown>,
): Promise<T | null> {
  if (!isTauri) return null;
  try {
    return await invoke<T>(command, args);
  } catch (error) {
    console.warn("[boo] native command failed:", command, error);
    return null;
  }
}

export async function invokeNativeStrict<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  if (!isTauri) throw new Error("Boo is running outside its native shell.");
  return invoke<T>(command, args);
}

export async function listenNative<T>(
  event: string,
  handler: (payload: T) => void,
): Promise<UnlistenFn> {
  if (!isTauri) return () => {};
  return listen<T>(event, (e) => handler(e.payload));
}

export interface SettingsPatch {
  size?: number;
  intensity?: number;
  alwaysOnTop?: boolean;
  launchAtLogin?: boolean;
  autoSleep?: boolean;
}

const fallbackState: DesktopState = {
  settings: { size: 180, intensity: 1, alwaysOnTop: true, launchAtLogin: false, autoSleep: true },
  emotion: "idle",
  visible: true,
};

const fallbackBoot: BootInfo = {
  selfTest: false,
  appVersion: "0.1.0",
  // The browser preview mirrors the installed app's available controls.
  autostartAvailable: true,
};

/**
 * The typed, guarded interface between React and the native window.
 */
export const desktop = {
  async getState(): Promise<DesktopState> {
    const state = await invokeNative<DesktopState>("get_state");
    return state ?? fallbackState;
  },

  async getBootInfo(): Promise<BootInfo> {
    const boot = await invokeNative<BootInfo>("get_boot_info");
    return boot ?? fallbackBoot;
  },

  async updateSettings(patch: SettingsPatch): Promise<BooSettings> {
    if (!isTauri) return { ...fallbackState.settings, ...patch };
    return invokeNativeStrict<BooSettings>("update_settings", { patch });
  },

  async setEmotion(emotion: EmotionId): Promise<void> {
    await invokeNative("set_emotion", { emotion });
  },

  async reportEmotion(emotion: EmotionId): Promise<void> {
    await invokeNative("report_emotion", { emotion });
  },

  async showMenu(): Promise<void> {
    await invokeNative("show_menu");
  },

  async hideMenu(): Promise<void> {
    await invokeNative("hide_menu");
  },

  async showSettings(): Promise<void> {
    await invokeNative("show_settings");
  },

  async hideSettings(): Promise<void> {
    await invokeNative("hide_settings");
  },

  async quit(): Promise<void> {
    await invokeNative("quit");
  },

  async beginInteraction(screenX: number, screenY: number): Promise<void> {
    await invokeNative("begin_interaction", { screenX, screenY });
  },

  async dragTo(screenX: number, screenY: number): Promise<void> {
    await invokeNative("drag_to", { screenX, screenY });
  },

  async endInteraction(): Promise<void> {
    await invokeNative("end_interaction");
  },

  async moveMain(mode: "center" | "cursor"): Promise<void> {
    await invokeNative("move_main", { mode });
  },

  async setVisible(visible: boolean): Promise<void> {
    await invokeNative("set_visible", { visible });
  },

  async selftestSave(fileName: string, dataUrl: string, report: string): Promise<void> {
    await invokeNativeStrict("selftest_save", { fileName, dataUrl, report });
  },

  async selftestComplete(summary: string): Promise<void> {
    await invokeNativeStrict("selftest_complete", { summary });
  },
};
