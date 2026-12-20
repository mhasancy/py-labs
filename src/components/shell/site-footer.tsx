import Link from "@/components/link";
import { NextBand } from "@/components/flow/next-band";
import { Logo } from "@/components/logo";
import { DISPLAY_VERSION } from "@/lib/version";
import { FooterFrame, FooterWordmark } from "./footer-frame";
import { EXPLORE_PRACTICE_NAV, EXPLORE_REFERENCE_NAV, GUIDE_NAV, PRIMARY_NAV, type NavItem } from "./nav-items";
import { PauseMotionButton } from "./pause-motion";

const FOOT_LINK =
  "text-link inline-flex min-h-11 items-center text-sm text-muted-foreground transition-colors duration-(--motion-quick) ease-crisp hover:text-foreground sm:min-h-9";

function Column({ title, items, children }: { title: string; items: readonly NavItem[]; children?: React.ReactNode }) {
  return (
    <div>
      <p className="pb-1 text-sm font-semibold text-foreground">{title}</p>
      <ul>
        {items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className={FOOT_LINK} data-testid={item.href === "/guide" ? "link-footer-guide" : undefined}>
              {item.label}
            </Link>
          </li>
        ))}
        {children}
      </ul>
    </div>
  );
}

/** Reference pages sit with practice; the community pages get their own column (gate G5). */
const PRACTICE_AND_REFERENCE = [
  ...EXPLORE_PRACTICE_NAV,
  ...EXPLORE_REFERENCE_NAV.filter((item) => item.href === "/reference" || item.href === "/cheatsheets"),
];
const COMMUNITY = EXPLORE_REFERENCE_NAV.filter((item) => item.href !== "/reference" && item.href !== "/cheatsheets");

/**
 * Site footer: the mark and one line on the left, four short columns of
 * places on the right, and a row with the version, the "Pause motion" control
 * and the maker link. Server component; only the control is a client island.
 */
export function SiteFooter({ motionPaused }: { motionPaused: boolean }) {
  return (
    <FooterFrame>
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

        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4">
          <Column title="Learn" items={PRIMARY_NAV} />
          <Column title="Practice and reference" items={PRACTICE_AND_REFERENCE} />
          <Column title="Community and schools" items={COMMUNITY}>
            <li>
              <Link href="/certificates" className={FOOT_LINK} data-testid="link-footer-certificates">
                Certificates
              </Link>
            </li>
            <li>
              <Link href="/certificate/verify" className={FOOT_LINK} data-testid="link-footer-verify">
                Verify a certificate
              </Link>
            </li>
          </Column>
          <Column title="About" items={[GUIDE_NAV]}>
            <li>
              <Link href="/about" className={FOOT_LINK} data-testid="link-footer-about">
                About PyLabs
              </Link>
            </li>
            <li>
              <Link href="/contact" className={FOOT_LINK} data-testid="link-footer-contact">
                Contact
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
          <Link
            href="/contact"
            className="group inline-flex min-h-11 items-center gap-1.5 text-sm sm:ml-auto"
            data-testid="link-footer-maker"
          >
            Crafted with care by
            <span className="text-link font-semibold text-primary-text">Mahadi</span>
          </Link>
        </div>
      </div>
      <FooterWordmark />
    </FooterFrame>
  );
}
