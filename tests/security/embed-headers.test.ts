/**
 * Embedding a shared program on other websites (plan T11, owner answer Q4).
 * Only /p/<id>/embed may be framed by any site; every other route keeps its
 * framing rules. The embed sets no cookie, shows no code for a link that is
 * no longer shared, and escapes the code it shows.
 */
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

const read = vi.hoisted(() => ({ result: { status: "missing" } as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/public-link-read", () => ({ readPublicCode: async () => read.result }));

import { SESSION_COOKIE } from "../../src/lib/session-cookie";

const ID = "abcdefghijklmnopqrstuv";

async function headersFor(path: string, cookie?: string) {
  const { NextRequest } = await import("next/server");
  const { middleware } = await import("../../src/middleware");
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.example");
  const response = middleware(new NextRequest(`https://app.example${path}`, { headers: cookie ? { cookie } : {} }));
  return { csp: response.headers.get("Content-Security-Policy") ?? "", cookies: response.headers.getSetCookie() };
}

async function embed() {
  const { GET } = await import("../../src/app/p/[id]/embed/route");
  return GET(new Request(`https://app.example/p/${ID}/embed`, { headers: { "x-nonce": "dGVzdC1ub25jZS1mb3ItcG9saWN5" } }), { params: Promise.resolve({ id: ID }) });
}

afterEach(() => {
  vi.unstubAllEnvs();
  read.result = { status: "missing" };
});

describe("public code embed", () => {
  it("lets any site frame the embed route and nothing else", async () => {
    expect((await headersFor(`/p/${ID}/embed`)).csp).toContain("frame-ancestors *");
    for (const path of [`/p/${ID}`, "/playground", "/", `/p/${ID}/embed/extra`]) {
      const { csp } = await headersFor(path);
      expect(csp).toContain("frame-ancestors 'self'");
      expect(csp).not.toContain("frame-ancestors *");
    }
  });

  it("sets no cookie on the embed, even with a session cookie", async () => {
    // The same request to the normal page renews the session, so the embed result is not an accident of setup.
    expect((await headersFor(`/p/${ID}`, `${SESSION_COOKIE}=${"T".repeat(43)}`)).cookies.length).toBeGreaterThan(0);
    expect((await headersFor(`/p/${ID}/embed`, `${SESSION_COOKIE}=${"T".repeat(43)}`)).cookies).toEqual([]);
  });

  it("shows no code for a link that is no longer shared", async () => {
    const response = await embed();
    expect(response.status).toBe(404);
    const html = await response.text();
    expect(html).toContain("This program is no longer shared");
    expect(html).not.toContain("<pre");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Set-Cookie")).toBeNull();
  });

  it("escapes the code and links back to PyLabs in a new tab, with no script", async () => {
    read.result = {
      status: "ok",
      link: { id: ID, fileName: "hello<x>.py", ownerName: "Asha Rahman", fileSize: 40, storageKey: "k" },
      code: 'print("</code><script>alert(1)</script>")',
    };
    const response = await embed();
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).not.toContain("<script");
    expect(html).toContain("&lt;/code&gt;&lt;script&gt;");
    expect(html).toContain("hello&lt;x&gt;.py");
    expect(html).toContain("Asha R.");
    expect(html).not.toContain("Asha Rahman");
    expect(html).toContain(`href="https://app.example/p/${ID}" target="_blank" rel="noopener noreferrer"`);
    expect(html).toContain('<style nonce="dGVzdC1ub25jZS1mb3ItcG9saWN5">');
  });
});
