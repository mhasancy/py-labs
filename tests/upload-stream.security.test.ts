import { describe, it, expect, vi } from "vite-plus/test";
import { boundedUploadStream } from "@/lib/upload-stream";

function body(value: string) { return new Blob([value]).stream(); }
function chunksOf(...chunks: number[][]) {
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      const chunk = chunks.shift();
      if (chunk) controller.enqueue(Uint8Array.from(chunk));
      else controller.close();
    },
  });
}

describe("bounded streaming upload", () => {
  it("streams exactly the declared UTF-8 bytes", async () => {
    const code = "print('hello')\n";
    expect(await new Response(boundedUploadStream(body(code), new TextEncoder().encode(code).length)).text()).toBe(code);
  });

  it("rejects oversized and truncated bodies including short prefixes", async () => {
    for (const [value, length, message] of [["abcd", 3, "exceeds"], ["abc", 4, "shorter"], ["abcdef", 5, "exceeds"], ["abcdef", 7, "shorter"]] as const) {
      await expect(new Response(boundedUploadStream(body(value), length)).text()).rejects.toThrow(message);
    }
  });

  it.each([[0], [-1], [1.5], [Number.NaN], [Number.POSITIVE_INFINITY], [Number.MAX_SAFE_INTEGER + 1]])("rejects invalid declared length %s", (length) => {
    expect(() => boundedUploadStream(body("a"), length)).toThrow("positive safe integer");
  });

  it("rejects DOS and complete ELF signatures across chunk boundaries", async () => {
    await expect(new Response(boundedUploadStream(chunksOf([0x4d], [], [0x5a]), 2)).text()).rejects.toThrow("Executable");
    await expect(new Response(boundedUploadStream(chunksOf([0x7f], [0x45], [0x4c], [0x46, 0]), 5)).text()).rejects.toThrow("Executable");
  });

  it("does not reject binary NUL bytes or an incomplete ELF prefix", async () => {
    const bytes = [0x7f, 0x45, 0, 1, 0, 255];
    const result = await new Response(boundedUploadStream(chunksOf(bytes.slice(0, 1), [], bytes.slice(1, 3), bytes.slice(3)), bytes.length)).arrayBuffer();
    expect(new Uint8Array(result)).toEqual(Uint8Array.from(bytes));
  });

  it.each(["a", "ab", "abc", "abcd", "abcdef"])('preserves a %s payload across one-byte chunks', async (value) => {
    const chunks = [...new TextEncoder().encode(value)].map(byte => [byte]);
    expect(await new Response(boundedUploadStream(chunksOf(...chunks), chunks.length)).text()).toBe(value);
  });

  it("uses the native known-length wrapper when provided", async () => {
    const calls: number[] = [];
    class FixedLengthFixture extends TransformStream<Uint8Array, Uint8Array> {
      constructor(size: number) { super(); calls.push(size); }
    }
    vi.stubGlobal("FixedLengthStream", FixedLengthFixture);
    try {
      expect(await new Response(boundedUploadStream(body("a\0b"), 3)).text()).toBe("a\0b");
      expect(calls).toEqual([3]);
    } finally { vi.unstubAllGlobals(); }
  });
});
