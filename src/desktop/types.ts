import type { EmotionId } from "../shared/emotions";

/** Boo's preferences, persisted natively in ~/Library/Application Support/com.boo.ghost/ */
export interface BooSettings {
  /** Width of Boo's window in logical pixels. Height is derived to keep proportions. */
  size: number;
  /** Multiplier for the character's animation energy: 0.7 (calm) – 1.35 (lively). */
  intensity: number;
  alwaysOnTop: boolean;
  launchAtLogin: boolean;
  /** Drift off to sleep after a long time without interaction. */
  autoSleep: boolean;
}

export interface StoredPosition {
  x: number;
  y: number;
}

export interface DesktopState {
  settings: BooSettings;
  emotion: EmotionId;
  visible: boolean;
}

export interface BootInfo {
  selfTest: boolean;
  appVersion: string;
  autostartAvailable: boolean;
}

export const DEFAULT_SETTINGS: BooSettings = {
  size: 180,
  intensity: 1,
  alwaysOnTop: true,
  launchAtLogin: false,
  autoSleep: true,
};

export const SIZE_PRESETS = [
  { label: "Small", width: 150 },
  { label: "Medium", width: 180 },
  { label: "Large", width: 220 },
] as const;

export const SIZE_MIN = 140;
export const SIZE_MAX = 300;
export const WINDOW_ASPECT = 11 / 9;

export function heightForWidth(width: number): number {
  return Math.round(width * WINDOW_ASPECT);
}

export function clampSize(width: number): number {
  if (!Number.isFinite(width)) return DEFAULT_SETTINGS.size;
  return Math.round(Math.min(SIZE_MAX, Math.max(SIZE_MIN, width)));
}

export function sizeLabel(width: number): string {
  if (width <= 160) return "Small";
  if (width <= 205) return "Medium";
  return "Large";
}

/** Maps a slider position to a sensible size name. */
export function intensityLabel(intensity: number): string {
  if (intensity < 0.85) return "Gentle";
  if (intensity > 1.15) return "Lively";
  return "Balanced";
}

export const INTENSITY_OPTIONS = [
  { label: "Gentle", value: 0.7 },
  { label: "Balanced", value: 1 },
  { label: "Lively", value: 1.35 },
] as const;

export interface CursorPayload {
  /** Horizontal offset from Boo's center, normalised by half the window width. */
  x: number;
  /** Vertical offset from Boo's center, normalised by half the window height. Positive is up. */
  y: number;
  inside: boolean;
}
