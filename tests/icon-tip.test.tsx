/** Icon-only buttons name themselves in a tooltip and keep their own accessible label (owner 2026-12-20). */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { IconTip } from "../src/components/ui/tooltip";

describe("IconTip", () => {
  it("renders the button itself as the trigger, closed until hover or focus", () => {
    const html = renderToStaticMarkup(
      <IconTip label="Save (Ctrl+S)">
        <button type="button" aria-label="Save file to PyLabs Drive" data-testid="button-save-file">
          <svg aria-hidden="true" />
        </button>
      </IconTip>,
    );
    expect(html).toContain('aria-label="Save file to PyLabs Drive"');
    expect(html).toContain('data-state="closed"');
    expect(html.match(/<button/g)).toHaveLength(1);
  });

  it("covers every icon-only button in the Playground toolbar", () => {
    const source = readFileSync(resolve(__dirname, "../src/components/playground-client.tsx"), "utf8");
    for (const label of ["Files your program can open", "Open saved files", "Save (Ctrl+S)", "Reset to the starter code", "Clear the editor"]) {
      expect(source).toContain(`<IconTip label="${label}">`);
    }
    // The toolbar no longer spells these out beside their icons.
    expect(source).not.toMatch(/<span className="[^"]*hidden">(Save|Reset|Clear)<\/span>/);
  });
});
