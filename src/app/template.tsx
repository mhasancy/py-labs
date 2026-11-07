/**
 * Re-mounts on every navigation, so each new page fades in (REDESIGN_PLAN R3).
 * Server HTML is fully visible content; the fade is CSS only and off under
 * reduced motion.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="shell-page-enter">{children}</div>;
}
