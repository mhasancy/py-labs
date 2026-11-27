import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const APP = join(fileURLToPath(new URL("../src/app", import.meta.url)));

const SKELETON_ROUTES = [
  { route: "docs", label: "Loading documentation" },
  { route: "reference", label: "Loading reference library" },
  { route: "flashcards", label: "Loading flashcards" },
  { route: "search", label: "Loading search" },
  { route: "playground", label: "Loading playground" },
];

describe("route loading skeletons", () => {
  for (const { route, label } of SKELETON_ROUTES) {
    it(`/${route} mirrors its layout with an accessible skeleton`, () => {
      const file = join(APP, route, "loading.tsx");
      expect(existsSync(file), `${route}/loading.tsx exists`).toBe(true);
      const text = readFileSync(file, "utf8");
      expect(text).toContain('from "@/components/ui/skeleton"');
      expect(text).toContain('role="status"');
      expect(text).toContain(`aria-label="${label}"`);
      expect(text).toContain('className="sr-only"');
      expect(text).toContain("<Skeleton");
    });
  }
});
