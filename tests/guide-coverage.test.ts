/**
 * The guide stays complete. Every page route under src/app, and every
 * destination in the header, its menus and the profile menu, must be explained
 * by an entry in src/lib/guide/entries.ts (shown on /guide). A new page or nav
 * link without an entry fails here; add the entry in the same change.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { GUIDE_AREAS, guideEntries, type GuideLimits } from "../src/lib/guide/entries";
import {
  ADMIN_NAV,
  GUIDE_NAV,
  MORE_NAV,
  PRIMARY_NAV,
  PROFILE_EXTRA_NAV,
  PROFILE_NAV,
} from "../src/components/shell/nav-items";

const LIMITS: GuideLimits = {
  storageMb: 100,
  uploadsPerHour: 30,
  classesTaught: 10,
  classesJoined: 10,
  classMembers: 60,
  classNameMax: 80,
  classFileShares: 200,
  classNoteShares: 200,
  classAssignments: 100,
  assignmentNoteMax: 280,
  shareCommentMax: 1000,
};

const APP = join(process.cwd(), "src", "app");

/** Page routes as the guide names them: route groups dropped, [params] kept. */
function pageRoutes(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((item) => {
    const full = join(dir, item.name);
    if (item.isDirectory()) return pageRoutes(full);
    if (item.name !== "page.tsx") return [];
    const segments = relative(APP, dir)
      .split(sep)
      .filter((part) => part && !/^\(.*\)$/.test(part));
    return [`/${segments.join("/")}`];
  });
}

/**
 * Pages the guide leaves out on purpose, each with its reason. Keep this short:
 * a page a learner, a teacher or the admin can open belongs in the guide.
 */
const EXEMPT: Record<string, string> = {};

const entries = guideEntries(LIMITS);
const covered = new Set(entries.flatMap((entry) => entry.routes));

describe("guide coverage", () => {
  it("explains every page route under src/app", () => {
    const routes = pageRoutes(APP);
    expect(routes.length).toBeGreaterThan(30);
    const missing = routes.filter((route) => !covered.has(route) && !(route in EXEMPT)).sort();
    expect(missing, "Add these pages to src/lib/guide/entries.ts").toEqual([]);
  });

  it("names only routes that exist", () => {
    const routes = new Set(pageRoutes(APP));
    const stale = [...covered, ...Object.keys(EXEMPT)].filter((route) => !routes.has(route)).sort();
    expect(stale, "These guide routes no longer exist; update src/lib/guide/entries.ts").toEqual([]);
  });

  it("explains every header, menu and profile destination", () => {
    const nav = [...PRIMARY_NAV, ...MORE_NAV, ...PROFILE_NAV, ...PROFILE_EXTRA_NAV, ADMIN_NAV, GUIDE_NAV];
    const linked = new Set(entries.flatMap((entry) => [...entry.routes, ...entry.links.map((link) => link.href)]));
    const missing = nav.map((item) => item.href).filter((href) => !linked.has(href));
    expect(missing, "Add these menu destinations to src/lib/guide/entries.ts").toEqual([]);
  });

  it("gives every entry a unique id, a known area, a plain summary and steps", () => {
    const ids = entries.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    const areas = new Set(GUIDE_AREAS.map((area) => area.id));
    for (const entry of entries) {
      expect(entry.id, entry.id).toMatch(/^[a-z][a-z0-9-]*$/);
      expect(areas.has(entry.area), `${entry.id}: unknown area ${entry.area}`).toBe(true);
      expect(entry.what.length, entry.id).toBeGreaterThan(20);
      expect(entry.steps.length, `${entry.id} needs steps`).toBeGreaterThan(0);
      expect(entry.links.length, `${entry.id} needs a link`).toBeGreaterThan(0);
      for (const link of entry.links) expect(link.href, entry.id).toMatch(/^\//);
    }
    for (const area of areas) {
      expect(entries.some((entry) => entry.area === area), `${area} has no entries`).toBe(true);
    }
  });

  // Gate G5 (owner 2026-12-19): the flat More menu became Explore, two groups then a strip with the Guide.
  it("links the guide from the desktop Explore menu, after the grouped items", () => {
    const panels = readFileSync(join(process.cwd(), "src/components/shell/menu-panels.tsx"), "utf8");
    expect(panels).toMatch(/const MORE_GUIDE: NavItem = \{ \.\.\.GUIDE_NAV,/);
    expect(panels).toContain('testId: "link-more-guide"');
    const more = panels.slice(panels.indexOf("export function MoreMenu"), panels.indexOf("export function ProfileMenu"));
    expect(more.indexOf("EXPLORE_GROUPS.map")).toBeGreaterThan(-1);
    expect(more.indexOf("item={guide}")).toBeGreaterThan(more.indexOf("EXPLORE_GROUPS.map"));
    expect(more).toContain("{ ...MORE_GUIDE,");
  });

  it("writes the guide without em dashes", () => {
    const text = JSON.stringify([GUIDE_AREAS, entries]);
    expect(text).not.toContain("—");
  });
});
