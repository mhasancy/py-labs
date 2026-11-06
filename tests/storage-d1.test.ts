import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vite-plus/test";
import { insertedRowId, rowsWritten } from "@/db/client";

vi.mock("server-only", () => ({}));

describe("binding-resolved D1 client", () => {
  it("normalizes write metadata from SQLite and D1", () => {
    expect(rowsWritten({ changes: 2, lastInsertRowid: 10 })).toBe(2);
    expect(rowsWritten({ meta: { changes: 3, last_row_id: 11 } })).toBe(3);
    expect(rowsWritten(undefined)).toBe(0);

    expect(insertedRowId({ lastInsertRowid: BigInt(12) })).toBe(12);
    expect(insertedRowId({ meta: { last_row_id: 13 } })).toBe(13);
    expect(insertedRowId(undefined)).toBe(0);
  });

  it("keeps better-sqlite3 off the module-scope Worker import graph", () => {
    const source = readFileSync(
      new URL("../src/db/client.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toMatch(
      /import\s+(?:type\s+)?[^;\n]+\s+from\s+["']better-sqlite3["']/,
    );
    expect(source).toContain('["better", "sqlite3"].join("-")');
    expect(source).toContain("getCloudflareContext");
    expect(source).toContain("env as { DB?: D1Binding }");
  });
});
