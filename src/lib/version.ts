import changelogData from "@/content/changelog.json";

export type ChangelogEntry = {
  version: string;
  date: number;
  releaseDate: string;
  type: "major" | "minor" | "patch";
  title: string;
  summary: string;
  features: string[];
  improvements?: string[];
  fixes?: string[];
};

export const CHANGELOG: ChangelogEntry[] = changelogData as ChangelogEntry[];

/**
 * The date of the newest release note. The sitemap's lastmod and a lesson's
 * "Updated" date both use it, so they move only when content ships and never
 * disagree with each other.
 */
export const CONTENT_UPDATED = new Date(Math.max(...CHANGELOG.map((entry) => entry.date)));

/** Current active application version string (e.g. 'v2.0.0') */
export const APP_VERSION = CHANGELOG[0]?.version ?? "v2.0.0";

/** Publicly displayed active version in footer */
export const DISPLAY_VERSION = "v2.0";

/** Returns the latest release details */
export function getLatestRelease(): ChangelogEntry {
  return CHANGELOG[0];
}
