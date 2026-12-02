/**
 * Page transition and page grid. Next remounts a template on navigation between
 * top-level sections, so the `page-enter` keyframe in globals.css plays once
 * per change. The same wrapper is the page grid (trace.css): one content
 * column, with `page-full` roots for pages whose bands run edge to edge. CSS
 * only: no client JavaScript, and the server HTML is the final page. Reduced
 * or paused motion makes the duration zero.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
