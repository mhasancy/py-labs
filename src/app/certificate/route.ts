// Old URL (before the section-first paths of 2026-12-07): a 308 to the new one. See src/lib/legacy-routes.ts.
import { CERTIFICATES_PATH } from "@/lib/course-url";
import { legacyRedirect } from "@/lib/legacy-routes";

export function GET(request: Request): Response {
  return legacyRedirect(request, CERTIFICATES_PATH);
}
export const HEAD = GET;
