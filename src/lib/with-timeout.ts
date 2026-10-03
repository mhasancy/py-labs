/** Rejects if a server action has not settled in `ms`, so a stuck request cannot leave a button loading forever. */
export function withTimeout<T>(work: Promise<T>, ms = 20_000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("TIMEOUT")), ms);
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}
