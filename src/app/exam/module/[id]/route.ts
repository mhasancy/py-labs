// Old URL (before the section-first paths of 2026-12-07): a 308 to the new one. See src/lib/legacy-routes.ts.
import { legacyRoute } from "@/lib/legacy-routes";
import { pathForModuleExam } from "@/lib/routes";

const route = legacyRoute<"id">(({ id }) => pathForModuleExam(id));
export const GET = route.GET;
export const HEAD = route.HEAD;
