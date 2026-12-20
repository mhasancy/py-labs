/** Empty pages show a small picture of what fills them (redesign plan part 3, 2026-12-20). */
import { renderToStaticMarkup } from "react-dom/server";
import { NotebookPen } from "lucide-react";
import { describe, expect, it } from "vite-plus/test";

import { EmptyState } from "../src/components/ui";

describe("EmptyState", () => {
  it("draws the icon above the title, hidden from screen readers", () => {
    const html = renderToStaticMarkup(<EmptyState icon={NotebookPen} title="No notes yet" body="Notes appear here." />);
    const svg = html.indexOf("<svg");
    expect(svg).toBeGreaterThan(-1);
    expect(svg).toBeLessThan(html.indexOf("No notes yet"));
    expect(html).toContain('aria-hidden="true"');
  });

  it("draws no icon when none is given", () => {
    const html = renderToStaticMarkup(<EmptyState title="No notes yet" body="Notes appear here." />);
    expect(html).not.toContain("<svg");
  });
});
