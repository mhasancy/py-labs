/** Server-only shared data access. See docs/ARCHITECTURE.md for consistency boundaries. */
import "server-only";

export const now = () => Date.now();

export const DAY = 86_400_000;
