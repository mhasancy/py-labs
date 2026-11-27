/**
 * Trailing-edge debounce: invokes `fn` with the latest arguments once `waitMs`
 * has passed without another call. Used to keep fast input handlers (search,
 * filters) from re-rendering or re-filtering on every keystroke.
 */
export function debounce<Args extends unknown[]>(
  fn: (...args: Args) => void,
  waitMs: number,
): (...args: Args) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: Args) => {
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      fn(...args);
    }, waitMs);
  };
}
