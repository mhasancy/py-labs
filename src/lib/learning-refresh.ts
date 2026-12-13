/** Same-tab view revisions only: no learner identity, source or persistent data. */
let revision = 0;
const refreshedRoutes = new Map<string, number>();
const MAX_REMEMBERED_ROUTES = 64;
// Quiz results, reviews and notes also change /quizzes, /review, /certificates
// and /notes: their clients mark progress dirty instead of the Server Action
// calling revalidatePath, which would re-render the open page in the response.
const progressPages = new Set([
  "/", "/dashboard", "/courses", "/labs", "/achievements", "/leaderboard",
  "/quizzes", "/review", "/certificates", "/notes",
]);

export function markLearningDirty(): void {
  revision++;
}

function learningPath(pathname: string): string | null {
  const path = pathname === "/" ? pathname : pathname.replace(/\/$/, "");
  if (progressPages.has(path)) return path;
  // Public curriculum slugs only (course, module, lesson): never arbitrary URLs or query strings.
  return /^\/(?:courses|labs)(?:\/[a-z0-9][a-z0-9-]{0,99}){1,3}$/.test(path) ? path : null;
}

/** A controller belongs to the mounted root layout. Save completion alone does
 * not call it or notify an active editor. Each affected route gets one refresh
 * per dirty revision, so visiting Dashboard cannot consume the Lab's update. */
export function createLearningNavigationRefresh(): (
  pathname: string,
  actualPathname: string,
  refresh: () => void,
  restoredFromBfcache?: boolean,
) => boolean {
  let previousPath: string | null = null;
  return (pathname, actualPathname, refresh, restoredFromBfcache = false) => {
    // Ignore an effect retained from the route being left during navigation.
    if (pathname !== actualPathname) return false;
    if (pathname === previousPath && !restoredFromBfcache) return false;
    previousPath = pathname;
    const path = learningPath(pathname);
    if (!path || revision === 0 || refreshedRoutes.get(path) === revision) return false;
    const before = refreshedRoutes.get(path);
    const selected = revision;
    refreshedRoutes.delete(path);
    refreshedRoutes.set(path, selected);
    if (refreshedRoutes.size > MAX_REMEMBERED_ROUTES) {
      refreshedRoutes.delete(refreshedRoutes.keys().next().value!);
    }
    try { refresh(); }
    catch (error) {
      if (refreshedRoutes.get(path) === selected) {
        if (before === undefined) refreshedRoutes.delete(path);
        else refreshedRoutes.set(path, before);
      }
      throw error;
    }
    return true;
  };
}
