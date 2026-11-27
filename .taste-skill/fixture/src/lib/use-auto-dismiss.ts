import { useEffect, useState } from "react";

/**
 * Reveals a transient action result for a fixed window, then hides it again —
 * the same "toast that clears itself" behaviour used for upload results. A new
 * result restarts the window; a falsy value clears immediately. Errors are
 * deliberately left to the caller so they can stay until the user corrects them.
 */
export function useAutoDismiss(value: unknown, delay = 3000): boolean {
  const [dismissed, setDismissed] = useState<unknown>(null);

  useEffect(() => {
    if (!value) return;
    const timer = setTimeout(() => setDismissed(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return Boolean(value) && dismissed !== value;
}
