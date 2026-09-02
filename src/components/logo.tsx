/**
 * PyLabs mark: a rounded square holding two nested chevrons that read both as
 * a `>>` prompt and as a path forward. Monochrome, uses `currentColor`, legible
 * at 20px and at 200px.
 */
export function Logo({
  size = 28,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      role="img"
      aria-label="PyLabs"
      className={`logo-glow ${className ?? ""}`}
    >
      <rect
        x="1.25"
        y="1.25"
        width="29.5"
        height="29.5"
        rx="8.5"
        stroke="currentColor"
        strokeWidth="2.5"
      />
      <path
        d="M10 10.5 15.5 16 10 21.5"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18.5 21.5h4.2"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
