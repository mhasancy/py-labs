/**
 * Page transition (R3). Next remounts a template on navigation between
 * top-level sections, so the `page-enter` keyframe in globals.css plays once
 * per change. CSS only: no client JavaScript, and the server HTML is the final
 * page. Reduced or paused motion makes the duration zero.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
