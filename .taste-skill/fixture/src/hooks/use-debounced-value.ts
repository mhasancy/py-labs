"use client";

/**
 * Returns `value` delayed by `delayMs` of quiet time: rapid updates (typing)
 * keep the input responsive while expensive consumers (filtering, sorting)
 * only recompute once the learner pauses.
 */
import { useEffect, useState } from "react";

export function useDebouncedValue<T>(value: T, delayMs = 200): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
