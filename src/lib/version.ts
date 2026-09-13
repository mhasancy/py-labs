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

/** Current active application version string (e.g. 'v1.7.6') */
export const APP_VERSION = CHANGELOG[0]?.version ?? "v1.7.6";

/** Publicly displayed active version in footer */
export const DISPLAY_VERSION = "v1.9";

/** Gets the full release details for a specific version */
export function getVersionDetails(version: string): ChangelogEntry | undefined {
  return CHANGELOG.find((entry) => entry.version.toLowerCase() === version.toLowerCase());
}

/** Returns the latest release details */
export function getLatestRelease(): ChangelogEntry {
  return CHANGELOG[0];
}
