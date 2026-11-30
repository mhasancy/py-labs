import Link from "@/components/link";
import { NextBand } from "@/components/flow/next-band";
import { WordmarkLines } from "@/components/flow/wordmark-lines";
import { Logo } from "@/components/logo";
import { DISPLAY_VERSION } from "@/lib/version";
import { DOCS_NAV, MORE_NAV, PRIMARY_NAV, type NavItem } from "./nav-items";
import { PauseMotionButton } from "./pause-motion";
import { WhatsAppMark } from "./whatsapp-mark";

const FOOT_LINK =
  "text-link inline-flex min-h-11 items-center text-sm text-muted-foreground transition-colors duration-(--motion-quick) ease-crisp hover:text-foreground sm:min-h-9";

function Column({ title, items, children }: { title: string; items: readonly NavItem[]; children?: React.ReactNode }) {
  return (
    <div>
      <p className="pb-1 text-sm font-semibold text-foreground">{title}</p>
      <ul>
        {items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className={FOOT_LINK} data-testid={item.href === "/docs" ? "link-footer-docs" : undefined}>
              {item.label}
            </Link>
          </li>
        ))}
        {children}
      </ul>
    </div>
  );
}

/**
 * Site footer: the mark and one line on the left, three short columns of
 * places on the right, and a row with the version, the "Pause motion" control
 * and the maker link. Server component; only the control is a client island.
 */
export function SiteFooter({ motionPaused }: { motionPaused: boolean }) {
  return (
    <footer className="relative border-t border-border bg-background" data-testid="site-footer">
      <NextBand />
      <div className="shell-container grid gap-x-12 gap-y-12 pt-16 pb-8 sm:pt-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-3">
          <Link href="/" className="inline-flex min-h-11 items-center gap-3 text-xl font-bold tracking-tight text-foreground">
            <Logo size={28} className="text-primary" />
            PyLabs
          </Link>
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            Python courses you learn by writing the code, running it, and fixing what breaks. It all happens in your browser.
          </p>
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3">
          <Column title="Learn" items={PRIMARY_NAV} />
          <Column title="Look up" items={MORE_NAV} />
          <Column title="About" items={[DOCS_NAV]}>
            <li>
              <Link href="/certificate/verify" className={FOOT_LINK} data-testid="link-footer-verify">
                Verify a certificate
              </Link>
            </li>
            <li>
              <Link href="/privacy" className={FOOT_LINK} data-testid="link-footer-privacy">
                Privacy
              </Link>
            </li>
            <li>
              <Link href="/terms" className={FOOT_LINK} data-testid="link-footer-terms">
                Terms
              </Link>
            </li>
          </Column>
        </nav>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-border-subtle pt-3 text-sm text-muted-foreground lg:col-span-2">
          <span>
            &copy; {new Date().getFullYear()} PyLabs <span className="font-mono text-xs">{DISPLAY_VERSION}</span>
          </span>
          <PauseMotionButton initialPaused={motionPaused} />
          <a
            href="https://wa.me/+8801621737078"
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex min-h-11 items-center gap-1.5 text-sm sm:ml-auto"
          >
            Crafted with care by
            <WhatsAppMark className="shrink-0" />
            <span className="text-link font-semibold text-primary-text">Mahadi</span>
            <span className="sr-only">(WhatsApp, opens in a new tab)</span>
          </a>
        </div>
      </div>
      {/* The name once more, at the width of the page; the first link says it in words. */}
      <div className="shell-container" aria-hidden="true">
        <p className="wordmark">
          <span className="wordmark-rest">PyLabs</span>
          <span className="wordmark-ink">PyLabs</span>
          <WordmarkLines text="PyLabs" />
        </p>
      </div>
    </footer>
  );
}
