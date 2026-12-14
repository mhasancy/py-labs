/**
 * `/teachers` (competitor review plan T1): a public, static page that explains
 * free classes. Limits come from the class queries' constants, never typed.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));

describe("/teachers page", () => {
  it("explains classes with the limits the server enforces", async () => {
    const { default: TeachersPage, metadata } = await import("../src/app/teachers/page");
    const { MAX_CLASS_MEMBERS, MAX_TEACHER_CLASSES, MAX_LEARNER_CLASSES } = await import("../src/db/queries/classes");
    const html = renderToStaticMarkup(<TeachersPage />);

    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain("Free Python classes for teachers");
    expect(html).toContain(`up to ${MAX_CLASS_MEMBERS} learners`);
    expect(html).toContain(`up to ${MAX_TEACHER_CLASSES} classes`);
    expect(html).toContain(`up to ${MAX_LEARNER_CLASSES} classes`);
    expect(html).toContain('href="/classes"');
    expect(html).toContain('href="/signup"');
    expect(html).toContain("Moving from Trinket");
    expect(html).not.toContain(String.fromCharCode(0x2014));

    const description = String(metadata.description);
    expect(description.length).toBeGreaterThanOrEqual(100);
    expect(description.length).toBeLessThanOrEqual(155);
  });
});
