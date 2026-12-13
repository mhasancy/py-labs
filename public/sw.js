/*
 * PyLabs offline reading (WI-13 step 2). Design and limits: docs/OFFLINE_READING.md.
 *
 * Registered only from lesson Read pages, with scope /courses/. It caches the
 * guest copy of each lesson a learner opens (fetched without cookies, so it
 * holds no learner data) and the /_next/static files those lessons use. Online
 * navigations always go to the network first. API calls, Server Actions, RSC
 * requests and other origins are never intercepted.
 */
"use strict";

const SW_VERSION = "1";
const CACHE_PREFIX = "pylabs-offline-";
const PAGES = `${CACHE_PREFIX}pages-v${SW_VERSION}`;
const ASSETS = `${CACHE_PREFIX}assets-v${SW_VERSION}`;
const MAX_PAGES = 40;
const MAX_ASSETS = 300;
const MAX_PAGE_CHARS = 1_500_000;
const MAX_ASSET_BYTES = 2_000_000;
const MAX_ASSET_REFS = 120;
const REFRESH_MS = 24 * 60 * 60 * 1000;
const SAVES_PER_MINUTE = 10;
const SAVED_AT = "x-pylabs-saved-at";
const SAVED_TITLE = "x-pylabs-title";

const LESSON_PATH = /^\/courses\/[a-z0-9][a-z0-9-]{0,79}\/[a-z0-9][a-z0-9-]{0,79}\/[a-z0-9][a-z0-9-]{0,119}$/;
const ASSET_PATH = /^\/_next\/static\/[A-Za-z0-9._~\/-]{1,300}$/;
const ASSET_REF = /\/_next\/static\/[A-Za-z0-9._~\/-]{1,300}/g;

/** True for a lesson Read page address: /courses/{course}/{module}/{lesson}. */
function isLessonPath(path) {
  return typeof path === "string" && LESSON_PATH.test(path) && !path.includes("..");
}

/** True for a hashed static file this worker may cache. */
function isAssetPath(path) {
  return typeof path === "string" && ASSET_PATH.test(path) && !path.includes("..");
}

/** The cache key of a lesson: its absolute address with no query or fragment. */
function pageKey(path) {
  return new URL(path, self.location.origin).href;
}

/** Static files a saved page uses, deduplicated and capped. */
function assetRefs(html) {
  const found = new Set();
  for (const match of String(html).matchAll(ASSET_REF)) {
    const path = match[0].replace(/[.\/]+$/, "");
    if (isAssetPath(path)) found.add(path);
    if (found.size >= MAX_ASSET_REFS) break;
  }
  return [...found];
}

/** The page title, for the offline list. */
function pageTitle(html) {
  const match = /<title[^>]*>([^<]{1,200})<\/title>/i.exec(String(html));
  if (!match) return "";
  return match[1]
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"")
    .replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&").trim();
}

/** True when a saved copy is missing its date or older than a day. */
function isStale(response, now) {
  const savedAt = Number(response.headers.get(SAVED_AT));
  return !Number.isFinite(savedAt) || savedAt <= 0 || now - savedAt >= REFRESH_MS;
}

/** True for a plain same-origin 200 HTML page with no redirect. */
function isSavablePage(response) {
  return Boolean(response) && response.status === 200 && response.type === "basic" && !response.redirected
    && (response.headers.get("content-type") || "").toLowerCase().startsWith("text/html");
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c]);
}

/** The page shown for an address with no saved copy while offline. */
function offlinePage(lessons) {
  const items = lessons.map((lesson) => `<li><a href="${escapeHtml(lesson.path)}">${escapeHtml(lesson.title || lesson.path)}</a></li>`).join("");
  const list = items
    ? `<p>These lessons are saved on this device and open without a connection:</p><ul>${items}</ul>`
    : "<p>No lessons are saved on this device yet. Open a lesson while you are online and it will be here next time.</p>";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>You are offline - PyLabs</title></head><body><main><h1>You are offline</h1><p>This page needs a connection. Running code, quizzes and progress need one too.</p>${list}</main></body></html>`;
  return new Response(html, {
    status: 503,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** Saved lessons, newest first, for the offline page. */
async function savedLessons() {
  const cache = await caches.open(PAGES);
  const lessons = [];
  for (const request of await cache.keys()) {
    const path = new URL(request.url).pathname;
    if (!isLessonPath(path)) continue;
    const response = await cache.match(request);
    let title = "";
    try { title = decodeURIComponent((response && response.headers.get(SAVED_TITLE)) || ""); } catch { title = ""; }
    lessons.push({ path, title });
  }
  return lessons.reverse();
}

let saveWindowStart = 0;
let savesInWindow = 0;

/** At most SAVES_PER_MINUTE saves a minute from one running worker. */
function takeSaveSlot(now) {
  if (now - saveWindowStart >= 60_000) { saveWindowStart = now; savesInWindow = 0; }
  if (savesInWindow >= SAVES_PER_MINUTE) return false;
  savesInWindow += 1;
  return true;
}

async function trimPages(cache) {
  const keys = await cache.keys();
  for (const request of keys.slice(0, Math.max(0, keys.length - MAX_PAGES))) await cache.delete(request);
}

/** Drop static files no saved lesson uses first, then the oldest, until under the limit. */
async function pruneAssets() {
  const assets = await caches.open(ASSETS);
  let keys = await assets.keys();
  if (keys.length <= MAX_ASSETS) return;
  const pages = await caches.open(PAGES);
  const used = new Set();
  for (const request of await pages.keys()) {
    const response = await pages.match(request);
    if (response) for (const path of assetRefs(await response.text())) used.add(pageKey(path));
  }
  for (const request of keys) {
    if (keys.length <= MAX_ASSETS) break;
    if (!used.has(request.url)) { await assets.delete(request); keys = keys.filter((key) => key !== request); }
  }
  for (const request of keys.slice(0, Math.max(0, keys.length - MAX_ASSETS))) await assets.delete(request);
}

function assetSizeAllowed(response) {
  const length = Number(response.headers.get("content-length"));
  return !Number.isFinite(length) || length <= MAX_ASSET_BYTES;
}

/** Stores a response the caller has checked is a same-origin ("basic") answer. */
async function storeAsset(cache, key, response) {
  if (!response.ok || response.redirected || !assetSizeAllowed(response)) return false;
  const body = await response.blob();
  if (body.size > MAX_ASSET_BYTES) return false;
  await cache.put(key, new Response(body, { status: 200, headers: response.headers }));
  return true;
}

async function saveAssets(paths) {
  const cache = await caches.open(ASSETS);
  for (const path of paths) {
    const key = pageKey(path);
    if (await cache.match(key)) continue;
    try {
      const response = await fetch(key, { credentials: "omit" });
      if (response.type === "basic") await storeAsset(cache, key, response);
    } catch {
      // A missing file only means that part of the page does not load offline.
    }
  }
  await pruneAssets();
}

/** Save, or refresh after a day, the guest copy of one lesson. */
async function saveLesson(path, now = Date.now()) {
  if (!isLessonPath(path)) return "rejected";
  const cache = await caches.open(PAGES);
  const key = pageKey(path);
  const existing = await cache.match(key);
  if (existing && !isStale(existing, now)) return "fresh";
  if (!takeSaveSlot(now)) return "busy";
  let response;
  try {
    // Accept text/html like a browser page load, so the Worker can answer from its
    // guest page cache instead of rendering the lesson a second time.
    response = await fetch(key, {
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      referrerPolicy: "no-referrer",
      headers: { Accept: "text/html" },
    });
  } catch {
    return "failed";
  }
  if (!isSavablePage(response)) return "skipped";
  const html = await response.text();
  if (html.length > MAX_PAGE_CHARS) return "too-large";
  const headers = new Headers(response.headers);
  headers.delete("set-cookie");
  headers.set(SAVED_AT, String(now));
  headers.set(SAVED_TITLE, encodeURIComponent(pageTitle(html)));
  await cache.delete(key);
  await cache.put(key, new Response(html, { status: 200, statusText: "OK", headers }));
  await trimPages(cache);
  await saveAssets(assetRefs(html));
  return "saved";
}

async function navigate(event) {
  try {
    const preloaded = await event.preloadResponse;
    if (preloaded) return preloaded;
    return await fetch(event.request);
  } catch {
    const path = new URL(event.request.url).pathname;
    if (isLessonPath(path)) {
      const saved = await (await caches.open(PAGES)).match(pageKey(path));
      if (saved) return saved;
    }
    return offlinePage(await savedLessons());
  }
}

async function staticAsset(event) {
  const cache = await caches.open(ASSETS);
  const key = new URL(event.request.url).href;
  const hit = await cache.match(key);
  if (hit) return hit;
  const response = await fetch(event.request);
  if (response.ok && response.type === "basic") {
    const copy = response.clone();
    event.waitUntil(storeAsset(cache, key, copy).then((stored) => (stored ? pruneAssets() : undefined)).catch(() => undefined));
  }
  return response;
}

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(CACHE_PREFIX) && name !== PAGES && name !== ASSETS) await caches.delete(name);
    }
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(navigate(event));
    return;
  }
  if (!url.search && isAssetPath(url.pathname)) event.respondWith(staticAsset(event));
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "save-lesson" || !isLessonPath(data.path)) return;
  event.waitUntil(saveLesson(data.path).catch(() => "failed"));
});
