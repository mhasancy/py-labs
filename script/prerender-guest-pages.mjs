/**
 * Renders every public page in the sitemap once, as a signed-out visitor with
 * default settings sees it, and writes each one into the static assets under
 * /__guest-prerender/, gzipped, for the deploy to upload (docs/PUBLIC_PAGE_CACHING.md,
 * "Built pages"). The Worker serves these with a fresh CSP nonce, so a visitor
 * never waits on a Next render for them and the free 10 ms CPU limit is never
 * at stake. Runs on the deploying computer, after `pnpm test:worker` has built
 * .wrangler/security-smoke/custom-worker.js, with only disposable local state.
 *
 * Besides the sitemap it builds the guest pages those pages link to, up to two
 * links away (exam pages, Playground snippets and templates, `?kind=` and
 * `?deck=` views, the sign-in pages), because crawlers follow every link and
 * each of those was a full render (CPU limit work, 2026-12-21). A linked URL is
 * filed under the name the Worker computes for it (prerenderPathForUrl), so a
 * query the Worker would render live is never built.
 *
 * Usage: node --import tsx script/prerender-guest-pages.mjs <production|staging>
 */
import { createHash, randomBytes } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { prerenderPathForUrl } from "../src/lib/guest-html-cache.ts";

export const PRERENDER_DIR = ".open-next/assets/__guest-prerender";
export const FORMAT = 1;
/** Headers that differ per request or never belong in a stored copy. */
const DROPPED_HEADERS = new Set(["set-cookie", "x-request-id", "content-length", "date", "x-guest-cache", "cache-control", "x-d1-bookmark"]);
const CONCURRENCY = 4;
/** How many links away from the sitemap the build follows, and the most pages it builds. */
export const LINK_HOPS = 2;
export const MAX_PAGES = 2_000;

/** Same as prerenderAssetPath in src/lib/guest-html-cache.ts, minus the leading folder. */
export function prerenderFileName(pathname) {
  return `${createHash("sha256").update(pathname).digest("hex").slice(0, 40)}.page.gz`;
}

const ENTITIES = { "&amp;": "&", "&quot;": '"', "&#x27;": "'", "&#39;": "'", "&lt;": "<", "&gt;": ">" };

/**
 * The built-page names of the guest pages a page links to: every `href` on the
 * app's own origin that the Worker's guest store could answer, once each, as
 * prerenderPathForUrl names it (allowed query keys kept, ignored ones dropped).
 */
export function linkedPagePaths(html, appOrigin) {
  const found = new Set();
  for (const [, raw] of html.matchAll(/\shref="([^"]*)"/g)) {
    const href = raw.replace(/&(?:amp|quot|lt|gt|#x27|#39);/g, entity => ENTITIES[entity]);
    // The app links by absolute path; an anchor ("#main") or a relative link names no other page.
    if (!(href.startsWith("/") && !href.startsWith("//")) && !href.startsWith(`${appOrigin}/`)) continue;
    let url;
    try { url = new URL(href, `${appOrigin}/`); } catch { continue; }
    if (url.origin !== appOrigin) continue;
    const name = prerenderPathForUrl(url);
    if (name) found.add(name);
  }
  return [...found];
}

/** One built page file, before gzip: a JSON line of metadata, then the HTML. */
export function pageFile({ nonce, headers, year }, body) {
  return `${JSON.stringify({ format: FORMAT, nonce, year, headers })}\n${body}`;
}

/** Next's own markers in a streamed boundary: a redirect or a not-found, which are not failures. */
const NEXT_CONTROL_DIGEST = /^NEXT_(REDIRECT|NOT_FOUND|HTTP_ERROR_FALLBACK)\b/;

/**
 * Whether the page holds a part that failed to render on this computer (a
 * Suspense boundary streamed with an error digest). Such a copy must not be
 * stored: in the browser React cannot rebuild a server part, so the whole
 * page fails for every guest (React error 441; /playground on 2026-12-14).
 */
export function failedBoundary(body) {
  for (const match of body.matchAll(/data-dgst=(["'])(.*?)\1/g)) {
    if (!NEXT_CONTROL_DIGEST.test(match[2])) return true;
  }
  return false;
}

/** Whether the home page must stay live: its weekly lesson count reads the database. */
export function homeNeedsLiveRender(vars) {
  return String(vars?.HOME_WEEKLY_COUNT_MIN ?? "").trim() !== "";
}

/** The sitemap's paths on the app's own origin, with no query string, each once. */
export function sitemapPaths(xml, appOrigin) {
  const seen = new Set();
  for (const [, loc] of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    let url;
    try { url = new URL(loc.trim()); } catch { continue; }
    if (url.origin !== appOrigin || url.search || url.hash) continue;
    seen.add(url.pathname);
  }
  return [...seen];
}

async function main() {
  const target = process.argv[2] ?? "production";
  if (!["staging", "production"].includes(target)) throw new Error("Use staging or production");
  const root = JSON.parse(await readFile("wrangler.jsonc", "utf8"));
  const vars = target === "production" ? root.vars : { ...root.vars, ...root.env[target].vars };
  const appOrigin = new URL(vars.NEXT_PUBLIC_APP_URL).origin;
  const bundle = resolve(".wrangler/security-smoke/custom-worker.js");
  await readFile(bundle); // A missing build fails here, before anything starts.

  // Never serve last deploy's pages: start from an empty folder.
  await rm(PRERENDER_DIR, { recursive: true, force: true });

  const require = createRequire(import.meta.url);
  const fromWrangler = createRequire(require.resolve("wrangler/package.json"));
  const { Miniflare, convertV4MiniflareOptions } = fromWrangler("miniflare");
  const temporary = await mkdtemp(join(tmpdir(), "pylabs-prerender-"));
  const secret = randomBytes(32).toString("hex");
  const runtime = new Miniflare(convertV4MiniflareOptions({
    cf: false, resourcePersistencePath: temporary, logRequests: false,
    workers: [{
      name: "pylabs-prerender", modules: true, scriptPath: bundle,
      compatibilityDate: root.compatibility_date ?? "2026-09-02",
      compatibilityFlags: root.compatibility_flags ?? ["nodejs_compat", "global_fetch_strictly_public"],
      unsafeRegisterWorker: false, d1Databases: { DB: "pylabs-prerender-db" }, r2Buckets: { BUCKET: "pylabs-prerender-bucket" },
      assets: { directory: resolve(".open-next/assets"), binding: "ASSETS", routerConfig: { has_user_worker: true } },
      // The target's own settings, so the pages match what it renders. Secrets are throwaway: no public page shows one.
      bindings: {
        ...vars, NODE_ENV: "production", DB_LOG_SAMPLE_RATE: "0",
        ADMIN_EMAIL: "operator@example.invalid", CRON_SECRET: secret, HEALTH_CHECK_TOKEN: secret, RATE_LIMIT_SECRET: secret, RECOVERY_PEPPER: secret,
      },
    }],
  }));

  const year = new Date().getUTCFullYear();
  const skipped = [];
  let written = 0;
  let bytes = 0;
  let linked = 0;
  let capped = false;
  try {
    const sitemap = await runtime.dispatchFetch(`${appOrigin}/sitemap.xml`);
    if (!sitemap.ok) throw new Error(`sitemap.xml answered ${sitemap.status}`);
    const homeLive = homeNeedsLiveRender(vars);
    let paths = sitemapPaths(await sitemap.text(), appOrigin);
    if (homeLive) {
      paths = paths.filter(path => path !== "/");
      skipped.push("/ (weekly lesson count is on)");
    }
    await mkdir(PRERENDER_DIR, { recursive: true });
    // Every name is built once: the sitemap first, then the pages they link to, in waves.
    const seen = new Set([...paths, ...(homeLive ? ["/"] : [])]);
    let wave = paths;
    for (let hop = 0; wave.length > 0; hop += 1) {
      const queue = [...wave];
      const found = [];
      const work = async () => {
        for (let path = queue.shift(); path !== undefined; path = queue.shift()) {
          const response = await runtime.dispatchFetch(`${appOrigin}${path}`, { headers: { accept: "text/html" } });
          const body = await response.text();
          const policy = response.headers.get("content-security-policy") ?? "";
          const nonce = policy.match(/'nonce-([A-Za-z0-9+/=]{16,})'/)?.[1];
          // Only what the live guest cache would keep: a public page path, a clean 200 HTML page, its nonce in the body.
          const reason = response.status !== 200 ? `status ${response.status}`
            : !(response.headers.get("content-type") ?? "").startsWith("text/html") ? "not HTML"
            : response.headers.has("set-cookie") ? "sets a cookie"
            : !response.headers.has("x-guest-cache") ? "not a public page path"
            : !nonce || !body.includes(nonce) ? "no nonce in body"
            : failedBoundary(body) ? "a part failed to render"
            : null;
          if (reason) { skipped.push(`${path} (${reason})`); continue; }
          const headers = [];
          response.headers.forEach((value, name) => { if (!DROPPED_HEADERS.has(name.toLowerCase())) headers.push([name, value]); });
          // Gzipped: about a tenth of the upload, and the Worker unpacks it natively.
          const file = gzipSync(pageFile({ nonce, headers, year }, body), { level: 9 });
          await writeFile(join(PRERENDER_DIR, prerenderFileName(path)), file);
          written += 1;
          bytes += file.length;
          if (hop > 0) linked += 1;
          if (hop >= LINK_HOPS) continue;
          for (const name of linkedPagePaths(body, appOrigin)) {
            if (seen.has(name)) continue;
            if (seen.size >= MAX_PAGES) { capped = true; break; }
            seen.add(name);
            found.push(name);
          }
        }
      };
      await Promise.all(Array.from({ length: CONCURRENCY }, work));
      wave = found;
    }
  } finally {
    await runtime.dispose();
    await rm(temporary, { recursive: true, force: true });
  }
  console.log(`[prerender] ${target}: ${written} public pages built, ${linked} of them reached by links from the sitemap's pages (${(bytes / 1e6).toFixed(1)} MB gzipped)`);
  if (capped) console.log(`[prerender] stopped at ${MAX_PAGES} pages; raise MAX_PAGES if the site grew`);
  for (const line of skipped) console.log(`[prerender] skipped ${line}`);
  if (written === 0) throw new Error("No public page was built; check the sitemap and the bundle.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => {
    console.error(`[prerender] ${error.message}`);
    process.exit(1);
  });
}
