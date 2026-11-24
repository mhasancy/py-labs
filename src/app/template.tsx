import type { ReactNode } from "react";

/**
 * Page transition (R3). A template re-mounts on every navigation, so each page
 * settles in once with the `page-enter` animation; motion tokens make it
 * instant under reduced or paused motion. Layout, header and footer stay put.
 */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
