/**
 * Shared definitions, bounds, and utility functions for user font sizing.
 */

export const FONT_SCALE_COOKIE = "pylabs_font_scale";
export const FONT_SCALE_STORAGE_KEY = "pylabs_font_preferences";

export const DEFAULT_FONT_SCALE = 1.0;
export const MIN_FONT_SCALE = 0.85;
export const MAX_FONT_SCALE = 1.40;
export const STEP_FONT_SCALE = 0.075;

export const FONT_SCALE_PRESETS = [
  { scale: 0.85, label: "85%", name: "Small" },
  { scale: 1.0, label: "100%", name: "Default" },
  { scale: 1.15, label: "115%", name: "Medium" },
  { scale: 1.30, label: "130%", name: "Large" },
] as const;

export interface FontPreferences {
  globalScale: number;
  localScales: Record<string, number>;
  scope: "global" | "local";
}

export function clampFontScale(value: number): number {
  if (isNaN(value)) return DEFAULT_FONT_SCALE;
  const clamped = Math.max(MIN_FONT_SCALE, Math.min(MAX_FONT_SCALE, value));
  return Math.round(clamped * 1000) / 1000;
}

export function formatFontScale(scale: number): string {
  return `${Math.round(scale * 100)}%`;
}
