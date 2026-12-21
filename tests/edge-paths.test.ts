import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vite-plus/test";
import routing from "../src/content/routing.json";
import { APP_SEGMENTS, isAppPath, isMissingStaticFile, legacyPagePath } from "@/lib/edge-paths";
import * as lessonRoute from "../src/app/lesson/[id]/route";
import * as labLessonRoute from "../src/app/lab/[lessonId]/route";
import * as quizRoute from "../src/app/quiz/[lessonId]/route";
import * as moduleRoute from "../src/app/module/[id]/route";
import * as practiceRoute from "../src/app/practice/[moduleId]/route";
import * as cheatsheetRoute from "../src/app/cheatsheet/[id]/route";
import * as courseRoute from "../src/app/course/[courseId]/route";
import * as certificateCourseRoute from "../src/app/certificate/[courseId]/route";
import * as labModuleRoute from "../src/app/lab/module/[moduleId]/route";
import * as examModuleRoute from "../src/app/exam/module/[id]/route";
import * as examFinalRoute from "../src/app/exam/final/[courseId]/route";
import * as examPlacementRoute from "../src/app/exam/placement/[courseId]/route";
import * as labRoute from "../src/app/lab/route";
import * as certificateRoute from "../src/app/certificate/route";

vi.mock("server-only", () => ({}));

type Handler = (request: Request, context: { params: Promise<Record<string, string>> }) => Promise<Response> | Response;
const ORIGIN = "https://pylabs.mahadi.net";

/** Old address patterns and the route handler that answers each in Next. */
const ROUTES: Array<{ pattern: string; route: { GET: unknown }; param?: string; skip?: string[] }> = [
  { pattern: "/lesson/:id", route: lessonRoute, param: "id" },
  { pattern: "/lab/:lessonId", route: labLessonRoute, param: "lessonId", skip: ["module"] },
  { pattern: "/quiz/:lessonId", route: quizRoute, param: "lessonId" },
  { pattern: "/module/:id", route: moduleRoute, param: "id" },
  { pattern: "/practice/:moduleId", route: practiceRoute, param: "moduleId" },
  { pattern: "/cheatsheet/:id", route: cheatsheetRoute, param: "id" },
  { pattern: "/course/:courseId", route: courseRoute, param: "courseId" },
  { pattern: "/certificate/:courseId", route: certificateCourseRoute, param: "courseId", skip: ["verify"] },
  { pattern: "/lab/module/:moduleId", route: labModuleRoute, param: "moduleId" },
  { pattern: "/exam/module/:id", route: examModuleRoute, param: "id" },
  { pattern: "/exam/final/:courseId", route: examFinalRoute, param: "courseId" },
  { pattern: "/exam/placement/:courseId", route: examPlacementRoute, param: "courseId" },
  { pattern: "/lab", route: labRoute },
  { pattern: "/certificate", route: certificateRoute },
];

const odd = ["no-such-id", "constructor", "__proto__", "toString", "hasOwnProperty"];
const ids = [
  ...Object.keys(routing.lessons), ...Object.keys(routing.aliases), "introduction-to-python",
  ...Object.keys(routing.modules), ...routing.courses, ...odd,
];

async function handlerLocation(route: { GET: unknown }, path: string, params: Record<string, string>): Promise<string | null> {
  const response = await (route.GET as Handler)(new Request(`${ORIGIN}${path}?ref=old-link`), { params: Promise.resolve(params) });
  expect(response.status).toBe(308);
  return response.headers.get("location");
}

describe("old addresses answered before Next loads", () => {
  it("send every id where the route handler in the old folder sends it, keeping the query", async () => {
    let checked = 0;
    for (const route of ROUTES) {
      for (const id of route.param ? ids.filter((value) => !route.skip?.includes(value)) : [""]) {
        const path = route.param ? route.pattern.replace(`:${route.param}`, encodeURIComponent(id)) : route.pattern;
        const expected = await handlerLocation(route.route, path, route.param ? { [route.param]: id } : {});
        expect(`${legacyPagePath(path)}?ref=old-link`, path).toBe(expected);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(1000);
  });
  it("reads an escaped segment as Next does", async () => {
    const lesson = Object.keys(routing.lessons)[0];
    const escaped = `/lesson/${lesson.replace("-", "%2D")}`;
    expect(legacyPagePath(escaped)).toBe(legacyPagePath(`/lesson/${lesson}`));
    expect(`${legacyPagePath(escaped)}?ref=old-link`).toBe(await handlerLocation(lessonRoute, escaped, { id: lesson }));
  });
  it("leaves everything else to Next", () => {
    for (const path of [
      "/", "/courses", "/courses/python-foundations", "/lesson", "/quiz", "/module", "/exam", "/exam/final", "/exam/module",
      "/lesson/a/b", "/lesson/functions/", "/lesson//functions", "/lab/module", "/certificate/verify", "/certificate/verify/abc",
      "/lesson/%E0%A4%A", "/practice", "/course", `/lesson/${"a".repeat(220)}`,
    ]) expect(legacyPagePath(path), path).toBeNull();
  });
  it("is answered in the Worker entry before the guest store and Next, for GET and HEAD only", () => {
    const worker = readFileSync("custom-worker.mjs", "utf8");
    const at = (text: string) => worker.indexOf(text);
    expect(at('request.method === "GET" || request.method === "HEAD" ? legacyPagePath(pathname) : null')).toBeGreaterThan(0);
    expect(at("legacyPagePath(pathname)")).toBeLessThan(at("syncProcessEnv(env);\n    if (guestCacheEnabled"));
    expect(worker).toContain("status: 308, headers: { location: `${moved}${url.search}`");
  });
});

/** The top-level folders of src/app that hold a page or route file somewhere below. */
function routeFolders(): string[] {
  const hasRoute = (dir: string): boolean => readdirSync(dir).some((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return hasRoute(path);
    return /^(page|route)\.(tsx?|jsx?)$/.test(name);
  });
  return readdirSync("src/app").filter((name) => statSync(join("src/app", name)).isDirectory() && hasRoute(join("src/app", name)));
}

describe("paths no route serves", () => {
  it("knows every first segment Next can answer: route folders, metadata files, config redirects and public files", () => {
    const metadata = readdirSync("src/app").filter((name) => /^(icon|apple-icon)\.svg$/.test(name)).concat("sitemap.xml");
    const config = readFileSync("next.config.ts", "utf8");
    const redirects = [...config.matchAll(/source: "\/([^/":]+)/g)].map((match) => match[1]);
    const publicFiles = readdirSync("public");
    const expected = new Set([...routeFolders(), ...metadata, ...redirects, ...publicFiles, "_next"]);
    expect([...APP_SEGMENTS].sort()).toEqual([...expected].sort());
  });
  it("tells the app's paths from the rest", () => {
    for (const path of ["/", "/courses/python-foundations", "/api/health", "/p/abc", "/sitemap.xml", "/docs", "/cours%65s", "/%E0%A4%A"]) expect(isAppPath(path), path).toBe(true);
    for (const path of ["/config.py", "/key.pem", "/.well-known/security.txt", "/uploads", "/wp-admin/setup.php", "/ads.txt", "/Courses", "/ipfs/abc"]) expect(isAppPath(path), path).toBe(false);
  });
  it("treats a build file that reached the Worker as missing", () => {
    expect(isMissingStaticFile("/_next/static/chunks/0cz1d0mv5g_q7.js.map")).toBe(true);
    expect(isMissingStaticFile("/_next/image")).toBe(false);
    expect(isMissingStaticFile("/courses")).toBe(false);
  });
  it("answers an unknown path with a plain 404 unless a browser asks for HTML", () => {
    const worker = readFileSync("custom-worker.mjs", "utf8");
    expect(worker).toContain('if (!isAppPath(pathname) && !(request.headers.get("accept") ?? "").includes("text/html")) return notFound();');
    expect(worker).toContain("if (isMissingStaticFile(pathname)) return notFound();");
  });
});
