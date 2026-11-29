/**
 * PyLabs mark: three lines of a program with the pointer on the second, indented
 * one. The block takes `currentColor`; the lines take `--logo-ink`, which
 * defaults to the text colour on the brand ground. Legible at 18px and at 200px.
 */
export function Logo({
  size = 28,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" role="img" aria-label="PyLabs" className={className}>
      <rect width="32" height="32" rx="6" fill="currentColor" />
      <g fill="var(--logo-ink, var(--primary-foreground))">
        <path d="M6 10.6 13.4 16 6 21.4Z" />
        <rect x="11" y="6.5" width="15" height="3.4" rx="1" />
        <rect x="16" y="14.3" width="10" height="3.4" rx="1" />
        <rect x="11" y="22.1" width="11" height="3.4" rx="1" />
      </g>
    </svg>
  );
}
