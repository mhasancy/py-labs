// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { readCookie, writeCookie } from "../src/lib/browser-cookie";

const original = Object.getOwnPropertyDescriptor(Document.prototype, "cookie")!;

function sandbox() {
  // A sandboxed frame without allow-same-origin throws on any cookie access.
  const deny = () => {
    throw new DOMException("The document is sandboxed and lacks the 'allow-same-origin' flag.", "SecurityError");
  };
  Object.defineProperty(document, "cookie", { configurable: true, get: deny, set: deny });
}

afterEach(() => {
  delete (document as { cookie?: string }).cookie;
  Object.defineProperty(Document.prototype, "cookie", original);
  for (const name of ["a", "sample_flag_long"]) document.cookie = `${name}=; path=/; max-age=0`;
});

describe("browser cookie access", () => {
  it("reads one cookie by exact name, keeping '=' in the value", () => {
    document.cookie = "a=1";
    document.cookie = "sample_flag_long=x%3Dy=z";
    expect(readCookie("a")).toBe("1");
    expect(readCookie("sample_flag_long")).toBe("x%3Dy=z");
    expect(readCookie("sample_flag")).toBeUndefined();
  });

  it("writes a cookie and reports success", () => {
    expect(writeCookie("a=2; path=/")).toBe(true);
    expect(readCookie("a")).toBe("2");
  });

  it("treats a sandboxed document as having no cookies instead of throwing", () => {
    sandbox();
    expect(() => document.cookie).toThrow();
    expect(readCookie("pylabs_xp_toast")).toBeUndefined();
    expect(writeCookie("a=3")).toBe(false);
  });
});
