import { describe, expect, it } from "vite-plus/test";
import { PLAYGROUND_TEMPLATES, playgroundTemplate, templateHref } from "@/lib/playground-templates";

describe("Playground starter templates (WP-21)", () => {
  it("opens each template by id as a new file, and nothing for an unknown or odd value", () => {
    for (const template of PLAYGROUND_TEMPLATES) {
      expect(playgroundTemplate(template.id)).toEqual({ name: template.name, code: template.code });
      expect(templateHref(template.id)).toBe(`/playground?template=${template.id}`);
      expect(template.name).toMatch(/^[a-z_]+\.py$/);
    }
    for (const value of [undefined, "", "nope", ["turtle-star"], "../turtle-star", "<script>"]) {
      expect(playgroundTemplate(value)).toBeNull();
    }
  });

  it("has unique ids, and the turtle and chart examples use what the Playground supports", () => {
    expect(new Set(PLAYGROUND_TEMPLATES.map((template) => template.id)).size).toBe(PLAYGROUND_TEMPLATES.length);
    expect(playgroundTemplate("turtle-star")?.code).toMatch(/^import turtle$/m);
    expect(playgroundTemplate("matplotlib-chart")?.code).toContain("plt.show()");
  });
});
