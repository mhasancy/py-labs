/** Real upload handlers and byte validation; auth and reserved storage are adapted locally. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { StorageWrite } from "@/lib/storage-accounting";

const boundary = vi.hoisted(() => ({
  signedIn: true,
  writes: [] as Array<{ input: StorageWrite; bytes: Uint8Array }>,
  write: vi.fn<(input: StorageWrite) => Promise<{ id: number; version: number }>>(),
  revalidate: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: boundary.revalidate }));
vi.mock("@/lib/session", () => ({
  currentUser: async () => boundary.signedIn ? { id: 7, role: "learner" } : null,
  requireUser: async () => {
    if (!boundary.signedIn) throw new Error("Sign in required");
    return { id: 7, role: "learner" };
  },
}));
vi.mock("@/lib/api-context", () => ({
  withApiContext: <R extends Request, A extends unknown[]>(
    _route: string,
    handler: (request: R, ...args: A) => Promise<Response>,
  ) => handler,
}));
vi.mock("@/db/queries/users", () => ({ getUserByUsername: vi.fn() }));
vi.mock("@/db/queries/files", () => ({
  getFile: vi.fn(), revokeFileShare: vi.fn(), renameFile: vi.fn(),
  shareFileWithAdmin: vi.fn(), shareFileWithUser: vi.fn(),
}));
vi.mock("@/lib/storage-accounting", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/storage-accounting")>();
  return {
    ...actual,
    writeFileWithReservation: boundary.write,
    admitAndSaveFile: (input: Parameters<typeof actual.admitAndSaveFile>[0]) =>
      actual.admitAndSaveFile(input, boundary.write),
    deleteFileWithReconciliation: vi.fn(),
    storageErrorMessage: (error: unknown) => error instanceof Error ? error.message : "Storage failed",
  };
});
vi.mock("@/lib/rate-limit", () => ({
  enforceRateLimit: async () => true,
}));

import { POST } from "@/app/api/files/upload/route";
import { uploadFile } from "@/app/actions/files";
import { config as middlewareConfig } from "@/middleware";
import { ALLOWED_EXTENSIONS, MAX_FILE_BYTES, uploadPolicy } from "@/lib/storage";

// This independent list is the exact operator-requested policy, including macros and archives.
const REQUESTED_EXTENSIONS = [
  ".css", ".csv", ".doc", ".docm", ".docx", ".dot", ".dotm", ".dotx", ".gif", ".htm", ".html",
  ".ipynb", ".jpeg", ".jpg", ".json", ".less", ".log", ".md", ".odp", ".ods", ".odt", ".pages",
  ".pdf", ".png", ".pot", ".potm", ".potx", ".pps", ".ppsm", ".ppsx", ".ppt", ".pptm", ".pptx",
  ".py", ".rar", ".rtf", ".sass", ".scss", ".shtml", ".sql", ".svg", ".toml", ".tsv", ".txt",
  ".webp", ".xhtml", ".xls", ".xlsb", ".xlsm", ".xlsx", ".xlt", ".xltm", ".xltx", ".yaml", ".yml", ".zip",
] as const;
const ORIGIN = "https://app.example.invalid";
const encode = (value: string) => new TextEncoder().encode(value);

/** Representative family headers and NUL bytes, not a claim to validate file formats or scan malware. */
function fixture(extension: string): Uint8Array {
  if ([".doc", ".dot", ".xls", ".xlt", ".ppt", ".pps", ".pot"].includes(extension)) {
    return Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0, 0, 0]);
  }
  if ([".docm", ".docx", ".dotm", ".dotx", ".odp", ".ods", ".odt", ".pages", ".potm", ".potx",
    ".ppsm", ".ppsx", ".pptm", ".pptx", ".xlsb", ".xlsm", ".xlsx", ".xltm", ".xltx", ".zip"].includes(extension)) {
    return Uint8Array.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0, 0, 0, 0x08, 0, 0, 0]);
  }
  if (extension === ".png") return Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]);
  if (extension === ".gif") return Uint8Array.from([...encode("GIF89a"), 1, 0, 1, 0]);
  if ([".jpg", ".jpeg"].includes(extension)) return Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, ...encode("JFIF"), 0]);
  if (extension === ".webp") return Uint8Array.from([...encode("RIFF"), 12, 0, 0, 0, ...encode("WEBPVP8 "), 0]);
  if (extension === ".rar") return Uint8Array.from([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0]);
  if (extension === ".pdf") return Uint8Array.from([...encode("%PDF-1.7\n"), 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0]);
  if ([".html", ".htm", ".xhtml", ".shtml"].includes(extension)) return encode("<!doctype html><html><body>Example</body></html>");
  if (extension === ".svg") return encode('<svg xmlns="http://www.w3.org/2000/svg"><title>Example</title></svg>');
  if (extension === ".rtf") return encode("{\\rtf1\\ansi Example}");
  if (extension === ".ipynb") return encode('{"cells":[],"metadata":{},"nbformat":4,"nbformat_minor":5}');
  if (extension === ".json") return encode('{"example":true}');
  return encode("Example learner content\n");
}

function request(filename: string, bytes: Uint8Array, headers: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}/api/files/upload`, {
    method: "POST",
    headers: {
      origin: ORIGIN,
      "content-length": String(bytes.byteLength),
      "x-file-name": encodeURIComponent(filename),
      // A client-declared MIME must not replace the server-owned extension mapping.
      "content-type": "application/x-client-invented",
      ...headers,
    },
    body: new Blob([Uint8Array.from(bytes).buffer]),
  });
}

function form(filename: string, bytes: Uint8Array): FormData {
  const data = new FormData();
  data.set("file", new File([Uint8Array.from(bytes).buffer], filename, { type: "application/x-client-invented" }));
  return data;
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", ORIGIN);
  boundary.signedIn = true;
  boundary.writes.length = 0;
  boundary.revalidate.mockClear();
  boundary.write.mockReset();
  boundary.write.mockImplementation(async (input) => {
    // A production storage reservation must precede starting either upload stream.
    expect(typeof input.body).toBe("function");
    if (typeof input.body !== "function") throw new Error("Expected deferred upload body");
    const bytes = new Uint8Array(await new Response(input.body()).arrayBuffer());
    boundary.writes.push({ input, bytes });
    return { id: boundary.writes.length, version: 1 };
  });
});
afterEach(() => vi.unstubAllEnvs());

describe("all operator-requested upload formats", () => {
  it("exposes exactly the 56 requested formats and accepts uppercase extensions", () => {
    expect(REQUESTED_EXTENSIONS).toHaveLength(56);
    expect(ALLOWED_EXTENSIONS).toEqual([...REQUESTED_EXTENSIONS].sort());
    for (const extension of REQUESTED_EXTENSIONS) {
      expect(uploadPolicy(`Example${extension}`), extension).toEqual({ allowed: true });
      expect(uploadPolicy(`Example${extension.toUpperCase()}`), extension).toEqual({ allowed: true });
    }
  });

  it.each(REQUESTED_EXTENSIONS)("streams %s through the real HTTP upload route", async (extension) => {
    const bytes = fixture(extension);
    const filename = `example${extension.toUpperCase()}`;
    const result = await POST(request(filename, bytes));
    expect(result.status).toBe(201);
    expect(await result.json()).toEqual({ ok: true, message: `${filename} uploaded.` });
    expect(result.headers.get("Cache-Control")).toBe("private, no-store");
    expect(boundary.writes).toHaveLength(1);
    expect(boundary.writes[0].bytes).toEqual(bytes);
    expect(boundary.writes[0].input).toMatchObject({ userId: 7, name: filename, size: bytes.byteLength });
    expect(boundary.writes[0].input.mimeType).not.toBe("application/x-client-invented");
  });

  it.each(REQUESTED_EXTENSIONS)("streams %s through the compatibility Server Action", async (extension) => {
    const bytes = fixture(extension);
    const filename = `example${extension.toUpperCase()}`;
    expect(await uploadFile(null, form(filename, bytes))).toEqual({ ok: true, message: `${filename} uploaded.` });
    expect(boundary.writes).toHaveLength(1);
    expect(boundary.writes[0].bytes).toEqual(bytes);
    expect(boundary.writes[0].input).toMatchObject({ userId: 7, name: filename, size: bytes.byteLength });
    expect(boundary.writes[0].input.mimeType).not.toBe("application/x-client-invented");
    expect(boundary.revalidate).toHaveBeenCalledWith("/files");
  });

  it.each(["setup.exe", "README", "notes.pdf.exe", "script.js"])("refuses unsupported final extension %s in both entry points", async (filename) => {
    const bytes = encode("harmless test bytes");
    expect((await POST(request(filename, bytes))).status).toBe(415);
    expect((await uploadFile(null, form(filename, bytes))).ok).toBe(false);
    expect(boundary.write).not.toHaveBeenCalled();
  });

  it.each([
    { name: "PE", bytes: Uint8Array.from([0x4d, 0x5a, 0x90, 0, 3, 0]) },
    { name: "ELF", bytes: Uint8Array.from([0x7f, 0x45, 0x4c, 0x46, 2, 1, 1, 0]) },
  ])("rejects renamed $name executables in both entry points", async ({ bytes }) => {
    const result = await POST(request("installer.exe.pdf", bytes));
    expect(result.status).toBe(409);
    expect(await result.json()).toMatchObject({ ok: false, message: expect.stringMatching(/executable/i) });
    expect(await uploadFile(null, form("installer.exe.pdf", bytes))).toMatchObject({ ok: false, message: expect.stringMatching(/executable/i) });
    expect(boundary.writes).toHaveLength(0);
    expect(boundary.revalidate).not.toHaveBeenCalled();
  });

  it("names the refusal even when storage replaces the stream's error", async () => {
    // A storage backend may reject a failed body stream with its own generic
    // error. The learner must still learn the file was refused, not that
    // storage is down.
    boundary.write.mockImplementation(async (input) => {
      if (typeof input.body !== "function") throw new Error("Expected deferred upload body");
      await new Response(input.body()).arrayBuffer().catch(() => undefined);
      throw new Error("Storage failed");
    });
    const bytes = Uint8Array.from([0x4d, 0x5a, 0x90, 0]);
    const executable = "Executable programs cannot be uploaded, whatever the file is named.";
    const result = await POST(request("renamed.zip", bytes));
    expect(result.status).toBe(409);
    expect(await result.json()).toEqual({ ok: false, message: executable });
    expect(await uploadFile(null, form("renamed.zip", bytes))).toEqual({ ok: false, message: executable });

    const png = fixture(".png");
    expect(await (await POST(request("image.png", png, { "content-length": String(png.length - 1) }))).json())
      .toEqual({ ok: false, message: "The upload did not match its declared size. Try again." });
  });

  it("keeps declared-length checks for binary HTTP bodies", async () => {
    const bytes = fixture(".png");
    expect((await POST(request("image.png", bytes, { "content-length": String(bytes.length - 1) }))).status).toBe(409);
    expect((await POST(request("image.png", bytes, { "content-length": String(bytes.length + 1) }))).status).toBe(409);
    expect(boundary.writes).toHaveLength(0);
  });

  it("keeps the upload route outside middleware, which would cut the body at 10 MB", () => {
    const matches = (path: string) => middlewareConfig.matcher.some((source) => new RegExp(`^${source}$`).test(path));
    expect(matches("/api/files/upload")).toBe(false);
    expect(matches("/api/files/3")).toBe(true);
    expect(matches("/files")).toBe(true);
  });

  it("rejects invalid or oversized lengths before reserving storage", async () => {
    const bytes = fixture(".zip");
    for (const length of ["-1", "invalid", ""]) {
      expect((await POST(request("archive.zip", bytes, { "content-length": length }))).status).toBe(411);
    }
    for (const length of ["0", String(MAX_FILE_BYTES + 1)]) {
      expect((await POST(request("archive.zip", bytes, { "content-length": length }))).status).toBe(413);
    }
    expect((await uploadFile(null, form("archive.zip", new Uint8Array()))).ok).toBe(false);
    expect((await uploadFile(null, form("archive.zip", new Uint8Array(MAX_FILE_BYTES + 1)))).ok).toBe(false);
    expect(boundary.write).not.toHaveBeenCalled();
  });

  it("requires the existing origin and authentication checks before storage admission", async () => {
    const bytes = fixture(".docx");
    expect((await POST(request("essay.docx", bytes, { origin: "https://untrusted.example.invalid" }))).status).toBe(403);
    boundary.signedIn = false;
    expect((await POST(request("essay.docx", bytes))).status).toBe(401);
    await expect(uploadFile(null, form("essay.docx", bytes))).rejects.toThrow("Sign in required");
    expect(boundary.write).not.toHaveBeenCalled();
  });
});
