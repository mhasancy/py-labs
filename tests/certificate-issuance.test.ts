import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { applyLocalMigrations } from "../script/migrations";
import {
  createUser,
  getCertificateIssuance,
  getCertificateIssuanceForUser,
  issueCertificate,
} from "@/lib/queries";

vi.mock("server-only", () => ({}));

process.env.PYQUEST_DB = join(mkdtempSync(join(tmpdir(), "pyquest-cert-")), "test.db");
beforeAll(() => {
  const database = new Database(process.env.PYQUEST_DB);
  applyLocalMigrations(database);
  database.close();
});

describe("Certificate issuance & public verification", () => {
  it("issues certificates idempotently and supports public lookup", async () => {
    const user = await createUser({
      username: "certifieduser",
      name: "Certified Learner",
      passwordHash: "dummyhash",
    });

    // 1. Initial check: user has no certificate
    const before = await getCertificateIssuanceForUser(user.id);
    expect(before).toBeUndefined();

    // 2. Issue certificate
    const cert = await issueCertificate({
      userId: user.id,
      userName: user.name,
      finalScore: 92,
      passingScore: 80,
    });

    expect(cert).toBeDefined();
    expect(cert.id).toMatch(/^PQ-CERT-[A-Z0-9]{8}$/);
    expect(cert.finalScore).toBe(92);
    expect(cert.passingScore).toBe(80);
    expect(cert.revokedAt).toBeNull();

    // 3. Idempotency: issuing again returns same record
    const second = await issueCertificate({
      userId: user.id,
      userName: user.name,
      finalScore: 95, // different score
    });
    expect(second.id).toBe(cert.id);
    expect(second.finalScore).toBe(92); // original preserved

    // 4. Public lookup by ID
    const publicRecord = await getCertificateIssuance(cert.id);
    expect(publicRecord).toBeDefined();
    expect(publicRecord?.id).toBe(cert.id);
    expect(publicRecord?.userName).toBe("Certified Learner");
    expect(publicRecord?.finalScore).toBe(92);

    // 5. Lookup non-existent ID returns undefined
    const missing = await getCertificateIssuance("PQ-CERT-DOESNOTEXIST");
    expect(missing).toBeUndefined();
  });
});
