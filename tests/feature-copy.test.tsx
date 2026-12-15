/**
 * Pages say what they can do (plan V8). Pages and the Lab hub are called as
 * functions on real migrated SQLite and the returned element tree is read, so
 * these prove the words are on the page, not how the browser lays them out.
 */
import { afterAll, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./db/queries/fixture";

const boundary = vi.hoisted(() => ({ values: new Map<string, string>() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: () => undefined,
    has: () => false,
    set: () => undefined,
    delete: () => undefined,
  }),
}));

const fixture = queryFixture("feature-copy");
afterAll(() => fixture.close());

/** Every string in an element tree (children and string props), without rendering components. */
function textOf(node: unknown): string {
  const seen = new Set<unknown>();
  const parts: string[] = [];
  const walk = (value: unknown): void => {
    if (typeof value === "string" || typeof value === "number") {
      parts.push(String(value));
      return;
    }
    if (value === null || typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) return value.forEach(walk);
    const record = value as Record<string, unknown>;
    if ("$$typeof" in record && "props" in record) return void Object.values((record.props ?? {}) as Record<string, unknown>).forEach(walk);
    Object.values(record).forEach(walk);
  };
  walk(node);
  return parts.join(" ").replace(/\s+/g, " ");
}

describe("what the pages say they can do", { timeout: 60_000 }, () => {
  it("Playground lists turtle, step through, share and embed", async () => {
    const { default: PlaygroundPage } = await import("@/app/playground/page");
    const text = textOf(await PlaygroundPage({ searchParams: Promise.resolve({}) })).toLowerCase();
    for (const word of ["turtle", "step through", "share", "embed"]) expect(text).toContain(word);
  });

  it("the Lab hub intro mentions asking AI for a hint", async () => {
    const { LabHub } = await import("@/components/lab/lab-hub");
    expect(textOf(await LabHub({}))).toContain("ask AI for a hint");
  });

  it("Courses mentions the free certificate", async () => {
    const { default: CoursesPage } = await import("@/app/courses/page");
    expect(textOf(await CoursesPage())).toContain("free certificate");
  });
});
