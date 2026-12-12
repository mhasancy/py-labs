/**
 * Escape from a code editor moves focus forward, to the first control after the
 * editor, so Tab carries on through the page instead of going back into the
 * editor (WCAG 2.1.2, no keyboard trap). It was the open keyboard finding in
 * docs/ACCESSIBILITY_REPORT.md: Escape used to focus a button above the editor.
 */
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function focusAfter(element: Element | null | undefined): boolean {
  if (!element) return false;
  const next = [...document.querySelectorAll<HTMLElement>(FOCUSABLE)].find(
    (candidate) =>
      !element.contains(candidate) &&
      element.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING &&
      candidate.getClientRects().length > 0 &&
      !candidate.closest('[aria-hidden="true"], [inert]'),
  );
  if (next) {
    next.focus();
    return true;
  }
  // Nothing follows: leave the editor all the same, so the next Tab goes to the browser.
  (document.activeElement as HTMLElement | null)?.blur();
  return false;
}
