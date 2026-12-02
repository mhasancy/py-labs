/**
 * Cookie access that never throws. A document in a sandboxed frame without
 * `allow-same-origin` (the public tool routes may be embedded that way) throws
 * a SecurityError on any `document.cookie` read or write; in a mount effect
 * that error unmounts the whole client tree. Treat such a document as having
 * no cookies.
 */
export function readCookie(name: string): string | undefined {
  try {
    if (typeof document === "undefined") return undefined;
    for (const part of document.cookie.split(";")) {
      const [key, ...rest] = part.trim().split("=");
      if (key === name) return rest.join("=");
    }
  } catch {
    // Sandboxed document: no cookie access.
  }
  return undefined;
}

/** Writes a cookie string; false when the document may not use cookies. */
export function writeCookie(cookie: string): boolean {
  try {
    if (typeof document === "undefined") return false;
    document.cookie = cookie;
    return true;
  } catch {
    return false;
  }
}
