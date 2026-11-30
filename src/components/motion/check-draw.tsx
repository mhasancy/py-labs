/**
 * A tick that draws itself when `checked` turns true (a passing test, a saved
 * Lab step). A tick already checked on first render is drawn without motion.
 * Decorative: say what passed in text beside it. The motion tokens collapse
 * when motion is reduced or paused, so the tick lands drawn.
 */
export function CheckDraw({
  checked,
  className,
}: {
  checked: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ?? "h-4 w-4"}
      aria-hidden="true"
      data-checked={checked ? "true" : "false"}
    >
      <path
        d="M3.5 8.5l3 3 6-7"
        pathLength={1}
        strokeDasharray={1}
        className="check-draw"
        style={{ strokeDashoffset: checked ? 0 : 1, opacity: checked ? 1 : 0 }}
      />
    </svg>
  );
}
