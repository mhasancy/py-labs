/**
 * Answers the Worker gives before OpenNext loads (custom-worker.mjs), for
 * addresses that need no page render: old addresses that only redirect, and
 * paths no route of the app can serve. A request that reaches Next costs a
 * cold start of 100 to 450 ms of CPU against the free plan's 10 ms (production
 * logs, the week to 2026-12-21: 1,500 legacy 308s and 1,600 404s over the
 * limit), so these are answered here in well under a millisecond.
 *
 * Import-safe from custom-worker.mjs: no "server-only", no Next imports, no
 * curriculum bundle. The old addresses use src/content/routing.json, a few
 * kilobytes of ids written by the content pipeline.
 */
import routing from "../content/routing.json";
import {
  CERTIFICATES_PATH,
  CHEATSHEETS_PATH,
  COURSES_PATH,
  LABS_PATH,
  QUIZZES_PATH,
  certificateHref,
  cheatSheetHref,
  courseHref,
  finalExamHref,
  lessonHref,
  lessonLabHref,
  lessonQuizHref,
  moduleExamHref,
  moduleHref,
  moduleLabHref,
  placementHref,
} from "./course-url";
import { lessonIdFromSlug } from "./lesson-url";

type Routing = {
  courses: string[];
  /** Module id to its course id. */
  modules: Record<string, string>;
  /** Lesson id to its module id. */
  lessons: Record<string, string>;
  /** Merged-away lesson id to the lesson that absorbed it. */
  aliases: Record<string, string>;
};

const data = routing as Routing;
const courses = new Set(data.courses);
const lookup = (record: Record<string, string>, key: string): string | undefined => (Object.hasOwn(record, key) ? record[key] : undefined);

/** Same as canonicalLessonId in src/lib/routes.ts: a reader slug, an id, or an id merged into another lesson. */
function canonicalLessonId(segment: string): string {
  const id = lessonIdFromSlug(segment);
  return lookup(data.lessons, id) ? id : (lookup(data.aliases, id) ?? id);
}

function forLesson(lessonId: string, href: (courseId: string, moduleId: string, lessonId: string) => string, fallback: string): string {
  const moduleId = lookup(data.lessons, lessonId);
  const courseId = moduleId ? lookup(data.modules, moduleId) : undefined;
  return moduleId && courseId ? href(courseId, moduleId, lessonId) : fallback;
}

function forModule(moduleId: string, href: (courseId: string, moduleId: string) => string, fallback: string): string {
  const courseId = lookup(data.modules, moduleId);
  return courseId ? href(courseId, moduleId) : fallback;
}

function forCourse(courseId: string, href: (courseId: string) => string, fallback: string): string {
  return courses.has(courseId) ? href(courseId) : fallback;
}

/**
 * The current address of an old one (before the section-first paths of
 * 2026-12-07), or null when the path is not one. It gives the same answer as
 * the route handler in the old folder (src/app/{lesson,lab,quiz,module,
 * practice,cheatsheet,course,certificate,exam}; tests/edge-paths.test.ts
 * checks every id), and those handlers stay for `next dev` and any request
 * this declines: a trailing slash, an empty or malformed segment,
 * `/lab/module` and `/certificate/verify`.
 */
export function legacyPagePath(pathname: string): string | null {
  if (pathname.length > 200 || pathname.endsWith("/")) return null;
  let segments: string[];
  try {
    segments = pathname.split("/").slice(1).map(decodeURIComponent);
  } catch {
    return null;
  }
  if (segments.some((segment) => segment === "")) return null;
  const [head, first, second] = segments;
  if (segments.length === 1) {
    if (head === "lab") return LABS_PATH;
    if (head === "certificate") return CERTIFICATES_PATH;
    return null;
  }
  if (segments.length === 2) {
    switch (head) {
      case "lesson": return forLesson(canonicalLessonId(first), lessonHref, COURSES_PATH);
      case "lab": return first === "module" ? null : forLesson(canonicalLessonId(first), lessonLabHref, LABS_PATH);
      case "quiz": return forLesson(canonicalLessonId(first), lessonQuizHref, QUIZZES_PATH);
      case "module": return forModule(first, moduleHref, COURSES_PATH);
      case "practice": return forModule(first, moduleLabHref, LABS_PATH);
      case "cheatsheet": return forModule(first, cheatSheetHref, CHEATSHEETS_PATH);
      case "course": return forCourse(first, courseHref, COURSES_PATH);
      case "certificate": return first === "verify" ? null : forCourse(first, certificateHref, CERTIFICATES_PATH);
      default: return null;
    }
  }
  if (segments.length === 3) {
    if (head === "lab" && first === "module") return forModule(second, moduleLabHref, LABS_PATH);
    if (head === "exam" && first === "module") return forModule(second, moduleExamHref, QUIZZES_PATH);
    if (head === "exam" && first === "final") return forCourse(second, finalExamHref, QUIZZES_PATH);
    if (head === "exam" && first === "placement") return forCourse(second, placementHref, QUIZZES_PATH);
  }
  return null;
}

/**
 * Every first path segment Next can answer: the route folders of src/app (a
 * folder holding a page or route file), its metadata files, the old paths
 * next.config.ts redirects, and the files in public/. tests/edge-paths.test.ts
 * keeps the list equal to those sources, so a new top-level page fails a test
 * until it is added here.
 */
export const APP_SEGMENTS: ReadonlySet<string> = new Set([
  // src/app route folders
  "about", "account", "achievements", "admin", "api", "certificate", "certificates", "cheatsheet", "cheatsheets",
  "classes", "contact", "course", "courses", "dashboard", "exam", "files", "flashcards", "forgot", "guide",
  "interview-questions", "lab", "labs", "leaderboard", "lesson", "module", "notes", "p", "playground", "practice",
  "privacy", "projects", "quiz", "quizzes", "reference", "review", "search", "signin", "signup", "teachers", "terms", "xp",
  // src/app metadata files
  "apple-icon.svg", "icon.svg", "sitemap.xml",
  // next.config.ts redirects
  "bookmarks", "notifications", "saved", "docs",
  // public/
  "_headers", "codemirror", "favicon.svg", "icon-192.png", "icon-512.png", "llms.txt", "manifest.webmanifest", "og-image.png", "robots.txt", "sw.js",
  // Next's own
  "_next",
]);

/**
 * Whether any route of the app could answer this path. False only when the
 * first segment is none of APP_SEGMENTS; a path the Worker cannot read (a
 * malformed escape) is left for Next to answer.
 */
export function isAppPath(pathname: string): boolean {
  const first = pathname.split("/")[1] ?? "";
  if (first === "") return true;
  try {
    return APP_SEGMENTS.has(decodeURIComponent(first));
  } catch {
    return true;
  }
}

/**
 * A request for a build file that does not exist: the static assets answer
 * every file under /_next/static/ before the Worker runs, so one that reaches
 * the Worker is missing (an old build's chunk, a source map that is never
 * published).
 */
export function isMissingStaticFile(pathname: string): boolean {
  return pathname.startsWith("/_next/static/");
}
