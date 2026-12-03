import Link from "next/link";
import { Logo } from "@/components/logo";
import { DISPLAY_VERSION } from "@/lib/version";
import { DOCS_NAV, MORE_NAV, PRIMARY_NAV } from "./nav-items";
import { PauseMotionButton } from "./pause-motion";
import { WhatsAppMark } from "./whatsapp-mark";

const FOOT_LINK =
  "inline-flex min-h-11 items-center text-sm text-muted-foreground underline-offset-4 transition-colors duration-(--motion-quick) ease-crisp hover:text-foreground hover:underline";

/**
 * Learning and reference destinations stay available from every route.
 */
export function SiteFooter({ motionPaused }: { motionPaused: boolean }) {
  return (
    <footer className="relative z-10 border-t border-border bg-background" data-testid="site-footer">
      <div className="shell-container grid gap-x-12 gap-y-8 py-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <div className="space-y-2">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-lg font-bold text-foreground">
            <Logo size={24} className="text-primary-text" />
            PyLabs
          </Link>
          <p className="max-w-sm text-sm text-muted-foreground">Python lessons, practice, and a place to try your own ideas.</p>
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-4 [&_a]:w-full">
          <div>
            <p className="text-sm font-semibold">Learn</p>
            <ul>
              {PRIMARY_NAV.map((item) => (
                <li key={item.href}><Link href={item.href} className={FOOT_LINK}>{item.label}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold">Resources</p>
            <ul>
              {MORE_NAV.slice(0, 2).map((item) => (
                <li key={item.href}><Link href={item.href} className={FOOT_LINK}>{item.label}</Link></li>
              ))}
              <li><Link href={DOCS_NAV.href} className={FOOT_LINK} data-testid="link-footer-docs">{DOCS_NAV.label}</Link></li>
              <li><Link href="/certificate/verify" className={FOOT_LINK} data-testid="link-footer-verify">Verify a certificate</Link></li>
            </ul>
          </div>
        </nav>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border-subtle pt-4 text-sm text-muted-foreground md:col-span-2">
          <span>&copy; {new Date().getFullYear()} PyLabs</span>
          <Link href="/privacy" className={FOOT_LINK} data-testid="link-footer-privacy">
            Privacy
          </Link>
          <Link href="/terms" className={FOOT_LINK} data-testid="link-footer-terms">
            Terms
          </Link>
          <span className="font-mono text-xs text-foreground">{DISPLAY_VERSION}</span>
          <PauseMotionButton initialPaused={motionPaused} />
          <a
            href="https://wa.me/+8801621737078"
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex min-h-11 items-center gap-1.5 text-sm sm:ml-auto"
          >
            <WhatsAppMark className="shrink-0" />
            <span className="font-semibold text-primary-text group-hover:underline">Contact Mahadi</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
