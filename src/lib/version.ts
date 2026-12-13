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

/** Current active application version string (e.g. 'v2.0.0') */
export const APP_VERSION = CHANGELOG[0]?.version ?? "v2.0.0";

/** Publicly displayed active version in footer */
export const DISPLAY_VERSION = "v2.0";

/** Returns the latest release details */
export function getLatestRelease(): ChangelogEntry {
  return CHANGELOG[0];
}
