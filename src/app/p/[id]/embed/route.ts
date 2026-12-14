/**
 * Embeddable view of a public code link (feature showcase plan T11, owner
 * answer Q4, 2026-12-14). Other websites may frame this one route: the
 * middleware sends `frame-ancestors *` for `/p/<id>/embed` only, and every
 * other page keeps its own framing rules.
 *
 * It is a small standalone HTML document, not a page in the site layout, so
 * it carries no header, footer, menu, sign-in state or script. It shows the
 * code read-only with links that open PyLabs in a new tab. Nothing runs here:
 * the isolated runner only accepts this app's origins as its frame ancestors,
 * so running inside another website would need a runner change the owner has
 * not approved (docs/AUTHENTICATION_AND_SECURITY.md, "Embedded public links").
 *
 * It reads the same way as /p/[id] (readPublicCode): ids this app did not
 * issue, turned-off links and unpublishable files all answer the same
 * "no longer shared" 404, and every open is charged to the per-IP public
 * link budget. It sets no cookie and is private, no-store and never indexed.
 */
import { readPublicCode } from "@/lib/public-link-read";
import { publicLinkPath } from "@/lib/public-links";
import { publicName } from "@/lib/public-name";

const escapeHtml = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

/** System colours only: this document has no site stylesheet, and the design tokens live in globals.css. */
const STYLE = `
:root{color-scheme:light dark;font-family:system-ui,sans-serif;font-size:16px;line-height:1.5}
body{margin:0;padding:12px;background:Canvas;color:CanvasText}
header{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px 12px;margin-bottom:8px}
h1{margin:0;font-size:1rem;font-family:ui-monospace,monospace;word-break:break-all}
p{margin:0}
.meta{font-size:.875rem;color:GrayText}
pre{margin:0;padding:12px;overflow:auto;border:1px solid GrayText;border-radius:6px;max-height:70vh}
code{font-family:ui-monospace,"JetBrains Mono",monospace;font-size:.875rem;white-space:pre}
nav{display:flex;flex-wrap:wrap;gap:8px 16px;margin-top:8px}
a{color:LinkText;min-height:44px;display:inline-flex;align-items:center}
`;

function page(nonce: string, title: string, body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="strict-origin-when-cross-origin"><title>${escapeHtml(title)}</title><style nonce="${escapeHtml(nonce)}">${STYLE}</style></head><body>${body}</body></html>`;
}

function respond(html: string, status: number): Response {
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const nonce = request.headers.get("x-nonce") ?? "";
  const origin = new URL(request.url).origin;
  const { id } = await params;
  const read = await readPublicCode(id);
  if (read.status === "limited") {
    return respond(page(nonce, "Shared Python code", `<p>Too many programs were opened from this connection. Please try again later.</p>`), 429);
  }
  if (read.status === "missing") {
    return respond(page(nonce, "Shared Python code", `<p>This program is no longer shared.</p><nav><a href="${origin}/" target="_blank" rel="noopener noreferrer">Learn Python on PyLabs</a></nav>`), 404);
  }
  const { link, code } = read;
  // A public name only, as on /p/[id]: a username would let any reader share files with the owner.
  const owner = link.ownerName ? publicName(link.ownerName) : "a PyLabs learner";
  const full = `${origin}${publicLinkPath(link.id)}`;
  const body = `<header><h1>${escapeHtml(link.fileName)}</h1><p class="meta">Shared by ${escapeHtml(owner)} on PyLabs</p></header>`
    + `<pre aria-label="Python code"><code>${escapeHtml(code)}</code></pre>`
    + `<nav><a href="${escapeHtml(`${origin}/playground?link=${link.id}`)}" target="_blank" rel="noopener noreferrer">Run it on PyLabs</a>`
    + `<a href="${escapeHtml(full)}" target="_blank" rel="noopener noreferrer">Open on PyLabs</a></nav>`;
  return respond(page(nonce, `${link.fileName} on PyLabs`, body), 200);
}
