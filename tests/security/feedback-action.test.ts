import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  limit: vi.fn<() => Promise<boolean>>(),
  insert: vi.fn(),
  values: vi.fn(),
  run: vi.fn<() => Promise<void>>(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: mocks.limit }));
vi.mock("@/lib/session", () => ({ currentUser: async () => ({ id: 7 }), requireAdmin: async () => ({ id: 1 }) }));
vi.mock("@/db/queries/admin", () => ({ deleteFeedbackItem: vi.fn() }));
vi.mock("@/db/client", () => ({ getDb: async () => ({ insert: mocks.insert }) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "user-agent": "Mozilla Windows Chrome/100", "cf-connecting-ip": "192.0.2.1", "cf-ipcity": "Private City" }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { submitFeedback } from "../../src/app/actions/feedback";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.limit.mockResolvedValue(true);
  mocks.insert.mockReturnValue({ values: mocks.values });
  mocks.values.mockReturnValue({ run: mocks.run });
  mocks.run.mockResolvedValue();
});

describe("feedback mutation fail-closed behavior", () => {
  it("does not insert when the distributed limiter denies the request", async () => {
    mocks.limit.mockResolvedValue(false);
    expect(await submitFeedback("A real message")).toMatchObject({ ok: false });
    expect(mocks.limit).toHaveBeenCalledWith("feedback", "7");
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("rejects runtime invalid input without touching storage", async () => {
    expect(await submitFeedback({ forged: "message" } as unknown as string)).toMatchObject({ ok: false });
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("stores the normalized result without raw request identifiers", async () => {
    expect(await submitFeedback("  A bug  ", undefined, { url: "/account/alice?token=SECRET", viewport: "800x600" })).toEqual({ ok: true });
    const value = mocks.values.mock.calls[0]?.[0] as { userId: number; message: string };
    expect(value.userId).toBe(7);
    expect(value.message).toContain("A bug");
    expect(value.message).toContain("/account/:item");
    expect(value.message).toContain("192.0.2.1");
    for (const secret of ["alice", "SECRET", "Private City", "Chrome/100"]) expect(value.message).not.toContain(secret);
  });
  it("never returns success or raw SQL errors when durable quota enforcement rejects the insert", async () => {
    mocks.run.mockRejectedValue(new Error("feedback_daily_budget: secret connection details"));
    const result = await submitFeedback("A bug");
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain("secret connection");
  });
});
