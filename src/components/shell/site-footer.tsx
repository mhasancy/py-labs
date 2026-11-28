import Link from "next/link";
import { Logo } from "@/components/logo";
import { DISPLAY_VERSION } from "@/lib/version";
import { DOCS_NAV, PRIMARY_NAV } from "./nav-items";
import { PauseMotionButton } from "./pause-motion";
import { WhatsAppMark } from "./whatsapp-mark";

const FOOT_LINK =
  "inline-flex min-h-11 items-center text-sm text-muted-foreground transition-colors duration-(--motion-quick) ease-crisp hover:text-foreground";

/**
 * Site footer, Run it "footer-dark": the wordmark and one line on the left,
 * the sections on the right, and a legal row with the version and the
 * "Pause motion" control. Server component; only the control is a client island.
 */
export function SiteFooter({ motionPaused }: { motionPaused: boolean }) {
  return (
    <footer className="relative z-10 border-t border-border bg-background" data-testid="site-footer">
      <div className="shell-container grid gap-x-12 gap-y-6 py-10 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="space-y-2">
          <Link href="/" className="manual-foot-brand inline-flex items-center gap-3 text-foreground">
            <Logo size={36} className="text-primary-text" />
            PyLabs
          </Link>
          <p className="max-w-sm text-sm text-muted-foreground">Python courses with Labs and quizzes that run in your browser.</p>
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3">
          {[...PRIMARY_NAV, DOCS_NAV].map((item) => (
            <Link key={item.href} href={item.href} className={FOOT_LINK} data-testid={item.href === "/docs" ? "link-footer-docs" : undefined}>
              {item.label}
            </Link>
          ))}
          <Link href="/certificate/verify" className={FOOT_LINK} data-testid="link-footer-verify">
            Verify a certificate
          </Link>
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
            className="group ml-auto inline-flex min-h-11 items-center gap-1.5 text-sm"
          >
            Crafted with care by
            <WhatsAppMark className="shrink-0" />
            <span className="font-semibold text-primary-text group-hover:underline">Mahadi</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
