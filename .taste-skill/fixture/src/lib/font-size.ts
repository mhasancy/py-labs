/**
 * Shared definitions, bounds, and utility functions for user font sizing.
 */

export const FONT_SCALE_COOKIE = "pylabs_font_scale";
export const FONT_SCALE_STORAGE_KEY = "pylabs_font_preferences";

export const DEFAULT_FONT_SCALE = 1.0;
export const MIN_FONT_SCALE = 0.85;
export const MAX_FONT_SCALE = 1.30;
export const STEP_FONT_SCALE = 0.05;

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

/**
 * Snaps an arbitrary scale value to the nearest valid STEP_FONT_SCALE grid point.
 * This prevents "stuck" states when stored preferences used a different step size.
 */
export function snapToStep(value: number): number {
  const steps = Math.round((value - MIN_FONT_SCALE) / STEP_FONT_SCALE);
  const snapped = MIN_FONT_SCALE + steps * STEP_FONT_SCALE;
  return Math.round(snapped * 1000) / 1000;
}

export function clampFontScale(value: number): number {
  if (isNaN(value)) return DEFAULT_FONT_SCALE;
  const clamped = Math.max(MIN_FONT_SCALE, Math.min(MAX_FONT_SCALE, value));
  return snapToStep(clamped);
}

/** Per-page scales arrive from the browser: keep path keys, clamped numbers and the newest 200. */
export function sanitizeLocalScales(value: unknown): Record<string, number> {
  const result: Record<string, number> = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return result;
  for (const [path, scale] of Object.entries(value).slice(-200)) {
    if (path.startsWith("/") && path.length <= 200 && typeof scale === "number" && Number.isFinite(scale)) {
      result[path] = clampFontScale(scale);
    }
  }
  return result;
}

export function formatFontScale(scale: number): string {
  return `${Math.round(scale * 100)}%`;
}
