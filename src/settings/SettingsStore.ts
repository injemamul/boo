import { create } from "zustand";
import { clamp } from "../animation/math";
import { desktop, isTauri } from "../desktop/bridge";
import { subscribeDesktopEvents } from "../desktop/DesktopEvents";
import { DEFAULT_SETTINGS, clampSize, type BootInfo, type BooSettings } from "../desktop/types";
import { windowManager } from "../desktop/WindowManager";
import { windowRole, type WindowRole } from "../desktop/windowRole";
import type { EmotionId } from "../shared/emotions";

const FALLBACK_BOOT: BootInfo = {
  selfTest: false,
  appVersion: "0.1.0",
  autostartAvailable: isTauri,
};

function normaliseSettings(settings: BooSettings): BooSettings {
  return {
    size: clampSize(settings.size),
    intensity: clamp(settings.intensity, 0.5, 1.6),
    alwaysOnTop: Boolean(settings.alwaysOnTop),
    launchAtLogin: Boolean(settings.launchAtLogin),
    autoSleep: settings.autoSleep !== false,
  };
}

interface BooStore {
  role: WindowRole;
  ready: boolean;
  boot: BootInfo;
  settings: BooSettings;
  emotion: EmotionId;
  visible: boolean;
  error: string | null;
  init: () => Promise<void>;
  updateSettings: (patch: Partial<BooSettings>) => Promise<void>;
  chooseEmotion: (emotion: EmotionId) => Promise<void>;
  openSettings: () => Promise<void>;
  closeSettings: () => Promise<void>;
  closeMenu: () => Promise<void>;
  centerOnScreen: () => Promise<void>;
  comeToCursor: () => Promise<void>;
  quit: () => Promise<void>;
  clearError: () => void;
}

let initPromise: Promise<void> | null = null;
let disposeEvents: (() => void) | null = null;
let errorTimer = 0;

export const useBooStore = create<BooStore>((set, get) => ({
  role: windowRole,
  ready: false,
  boot: FALLBACK_BOOT,
  settings: DEFAULT_SETTINGS,
  emotion: "idle",
  visible: true,
  error: null,

  init: () => {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      const [state, boot] = await Promise.all([desktop.getState(), desktop.getBootInfo()]);
      set({
        settings: normaliseSettings(state.settings),
        emotion: state.emotion,
        visible: state.visible,
        boot,
        ready: true,
      });

      disposeEvents = await subscribeDesktopEvents({
        onSettings: (settings) => set({ settings: normaliseSettings(settings) }),
        onEmotion: (emotion) => set({ emotion }),
        onVisibility: (visible) => set({ visible }),
      });
    })().catch((error) => {
      console.error("[boo] failed to initialise desktop bridge", error);
      set({ ready: true, boot: FALLBACK_BOOT });
    });
    return initPromise;
  },

  updateSettings: async (patch) => {
    const previous = get().settings;
    const optimistic = normaliseSettings({ ...previous, ...patch });
    set({ settings: optimistic, error: null });

    if (!isTauri) return;

    try {
      const saved = await desktop.updateSettings(patch);
      set({ settings: normaliseSettings(saved) });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      set({ settings: previous, error: message });
      if (errorTimer) window.clearTimeout(errorTimer);
      errorTimer = window.setTimeout(() => {
        set({ error: null });
        errorTimer = 0;
      }, 5000);
      const state = await desktop.getState();
      set({ settings: normaliseSettings(state.settings) });
    }
  },

  chooseEmotion: async (emotion) => {
    set({ emotion, error: null });
    try {
      await desktop.setEmotion(emotion);
    } catch (error) {
      set({ error: error instanceof Error ? error.message : String(error) });
    }
  },

  openSettings: async () => {
    await windowManager.openSettings();
  },

  closeSettings: async () => {
    await windowManager.closeSettings();
  },

  closeMenu: async () => {
    await windowManager.closeContextMenu();
  },

  centerOnScreen: async () => {
    await windowManager.moveTo("center");
  },

  comeToCursor: async () => {
    await windowManager.moveTo("cursor");
  },

  quit: async () => {
    await windowManager.quit();
  },

  clearError: () => set({ error: null }),
}));

export function initBooStore(): Promise<void> {
  return useBooStore.getState().init();
}

export function disposeBooStore(): void {
  disposeEvents?.();
  disposeEvents = null;
}
