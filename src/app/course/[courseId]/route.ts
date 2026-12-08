// Old URL (before the section-first paths of 2026-12-07): a 308 to the new one. See src/lib/legacy-routes.ts.
import { getCourse } from "@/content";
import { COURSES_PATH, courseHref } from "@/lib/course-url";
import { legacyRoute } from "@/lib/legacy-routes";

const route = legacyRoute<"courseId">(({ courseId }) => (getCourse(courseId) ? courseHref(courseId) : COURSES_PATH));
export const GET = route.GET;
export const HEAD = route.HEAD;
