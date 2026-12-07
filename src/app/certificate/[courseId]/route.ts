// Old URL (before the section-first paths of 2026-12-07): a 308 to the new one. See src/lib/legacy-routes.ts.
// The static verify/ folder beside it keeps /certificate/verify/{id} as a page.
import { getCourse } from "@/content";
import { CERTIFICATES_PATH, certificateHref } from "@/lib/course-url";
import { legacyRoute } from "@/lib/legacy-routes";

const route = legacyRoute<"courseId">(({ courseId }) => (getCourse(courseId) ? certificateHref(courseId) : CERTIFICATES_PATH));
export const GET = route.GET;
export const HEAD = route.HEAD;
