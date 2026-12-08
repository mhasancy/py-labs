// Old URL (before the section-first paths of 2026-12-07): a 308 to the new one. See src/lib/legacy-routes.ts.
import { getCourse } from "@/content";
import { finalExamHref, QUIZZES_PATH } from "@/lib/course-url";
import { legacyRoute } from "@/lib/legacy-routes";

const route = legacyRoute<"courseId">(({ courseId }) => (getCourse(courseId) ? finalExamHref(courseId) : QUIZZES_PATH));
export const GET = route.GET;
export const HEAD = route.HEAD;
