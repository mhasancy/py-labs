import { afterAll, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./fixture";
vi.mock("server-only", () => ({}));
const fixture = queryFixture("certificates");
const certificates = await import("@/db/queries/certificates");
afterAll(() => fixture.close());

describe("certificate domain primary trust boundary", () => {
  it("returns no certificate for missing or unqualified users", async () => {
    expect(await certificates.certificateForUser(1, "python-from-scratch-v1")).toBeUndefined();
    expect(await certificates.issueCertificate(1, "python-from-scratch-v1")).toBeUndefined();
    expect(await certificates.issueCertificate(999, "python-from-scratch-v1")).toBeUndefined();
    expect(await certificates.verifyCertificate("not-an-id")).toEqual({ valid: false });
    expect(await certificates.verifyCertificate(crypto.randomUUID())).toEqual({ valid: false });
  });
  it("keeps the old certificate import identical to the implementation", async () => {
    const legacy = await import("@/lib/certificates");
    expect(legacy.issueCertificate).toBe(certificates.issueCertificate);
    expect(legacy.verifyCertificate).toBe(certificates.verifyCertificate);
  });
});
