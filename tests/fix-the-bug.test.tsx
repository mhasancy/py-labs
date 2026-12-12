// @vitest-environment jsdom
/**
 * The "Fix the bug" success moment (WI-4): a Run that prints the preset's
 * `expect` shows "Fixed it!" with a link to the Lab; any other Run does not.
 * The editor is replaced by a stub that reports a chosen Run result, so this
 * proves the playground's wiring, not Pyodide. The content checks prove every
 * preset ships `expect` to the page and keeps `fixed` server-side.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

let nextResult = { ok: true, output: "" };
vi.mock("@/components/code", () => ({
  CodeCard: ({ onResult }: { onResult?: (result: { ok: boolean; output: string }) => void }) => (
    <button type="button" onClick={() => onResult?.(nextResult)}>
      Run
    </button>
  ),
}));
vi.mock("@/components/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const { PlaygroundPresets, fixedTheBug } = await import("../src/components/lesson/activities/play");

const activity = {
  type: "playground" as const,
  id: "try-it",
  nav: "Try it",
  title: "Try it",
  presets: [
    { label: "Fix the bug", icon: "bug", about: "Shout the name.", code: "print(name.Upper())", task: "Fix it.", expect: "ANA" },
  ],
};

afterEach(cleanup);

const run = (result: { ok: boolean; output: string }) => {
  nextResult = result;
  fireEvent.click(screen.getByRole("button", { name: "Run" }));
};

describe("Fix the bug success moment", () => {
  it("matches only a finished Run that prints exactly the expected output", () => {
    expect(fixedTheBug({ ok: true, output: "ANA\n" }, "ANA")).toBe(true);
    expect(fixedTheBug({ ok: true, output: "ANA  \n\n" }, "ANA")).toBe(true);
    expect(fixedTheBug({ ok: true, output: "Ana\n" }, "ANA")).toBe(false);
    expect(fixedTheBug({ ok: false, output: "ANA\n" }, "ANA")).toBe(false);
  });

  it("stays quiet on a failing or different Run", () => {
    render(<PlaygroundPresets activity={activity} labHref="/labs/python-foundations/strings-basics/strings" />);
    run({ ok: false, output: "" });
    run({ ok: true, output: "ana\n" });
    expect(screen.queryByTestId("fix-the-bug-solved")).toBeNull();
  });

  it("shows the success line and the Lab link once the fixed code runs", () => {
    render(<PlaygroundPresets activity={activity} labHref="/labs/python-foundations/strings-basics/strings" />);
    run({ ok: true, output: "ANA\n" });
    const status = screen.getByRole("status");
    expect(status.textContent).toContain("Fixed it! That is exactly what Python wanted.");
    expect(screen.getByRole("link", { name: "Try the Lab" }).getAttribute("href")).toBe("/labs/python-foundations/strings-basics/strings");
    run({ ok: true, output: "ANA\n" });
    expect(screen.getAllByTestId("fix-the-bug-solved")).toHaveLength(1);
  });

  it("leaves out the Lab button when the lesson has no Lab", () => {
    render(<PlaygroundPresets activity={activity} />);
    run({ ok: true, output: "ANA\n" });
    expect(screen.getByRole("status")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });
});

describe("Fix the bug content", () => {
  const presetsIn = (dir: string) =>
    readdirSync(dir)
      .filter((file) => file.endsWith(".json"))
      .flatMap((file) => {
        const lesson = JSON.parse(readFileSync(join(dir, file), "utf8"));
        const activities = lesson.enriched_content?.activities ?? lesson.enriched?.activities ?? lesson.activities ?? [];
        return activities
          .filter((item: { type: string }) => item.type === "playground")
          .flatMap((item: { presets: { label: string; expect?: string; fixed?: string }[] }) => item.presets)
          .filter((preset: { label: string }) => preset.label === "Fix the bug")
          .map((preset: object) => ({ file, ...preset }));
      });

  it("gives every authored preset an expected output and a hidden fix", () => {
    const presets = presetsIn(join("content", "lessons"));
    expect(presets).toHaveLength(60);
    for (const preset of presets) {
      expect(preset.expect, preset.file).toBeTruthy();
      expect(preset.fixed, preset.file).toBeTruthy();
    }
  });

  it("ships the expected output to the page but never the fix", () => {
    const text = readdirSync(join("src", "content", "lessons-public"))
      .map((file) => readFileSync(join("src", "content", "lessons-public", file), "utf8"))
      .join("\n");
    expect(text).toContain('"expect"');
    expect(text).not.toContain('"fixed"');
  });
});
