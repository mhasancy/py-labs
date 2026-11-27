import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  user: { id: 7, role: "learner" },
  erase: vi.fn(), recent: vi.fn(), limit: vi.fn(), cookieDelete: vi.fn(), redirect: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({
  requireUser: async () => mocks.user,
  requireRecentAuthentication: mocks.recent,
  SESSION_COOKIE: "fixture-session",
}));
vi.mock("@/lib/account-erasure", () => ({ eraseOwnAccount: mocks.erase }));
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: mocks.limit }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "fixture-bearer" }), delete: mocks.cookieDelete }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
import { deleteAccount } from "../../src/app/actions/auth";

beforeEach(() => {
  vi.clearAllMocks(); mocks.user.role = "learner";
  mocks.recent.mockResolvedValue(undefined); mocks.limit.mockResolvedValue(true); mocks.erase.mockResolvedValue(true);
  mocks.redirect.mockImplementation(() => { throw new Error("NEXT_REDIRECT"); });
});
const confirmation = (value = "DELETE") => { const form = new FormData(); form.set("confirmation", value); form.set("userId", "999"); return form; };
describe("erasure action authorization and confirmation", () => {
  it("requires exact explicit confirmation and a fresh session", async () => {
    expect(await deleteAccount(undefined, confirmation("delete"))).toMatchObject({ ok: false });
    expect(mocks.erase).not.toHaveBeenCalled();
    mocks.recent.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(deleteAccount(undefined, confirmation())).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.erase).not.toHaveBeenCalled();
  });
  it("refuses operator erasure, rate denial and a failed transaction", async () => {
    mocks.user.role = "admin";
    expect(await deleteAccount(undefined, confirmation())).toMatchObject({ ok: false });
    mocks.user.role = "learner"; mocks.limit.mockResolvedValue(false);
    expect(await deleteAccount(undefined, confirmation())).toMatchObject({ ok: false });
    expect(mocks.erase).not.toHaveBeenCalled();
    mocks.limit.mockResolvedValue(true); mocks.erase.mockResolvedValue(false);
    expect(await deleteAccount(undefined, confirmation())).toMatchObject({ ok: false });
    expect(mocks.cookieDelete).not.toHaveBeenCalled();
  });
  it("takes the account ID from the session and clears the cookie only after success", async () => {
    await expect(deleteAccount(undefined, confirmation())).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.erase).toHaveBeenCalledWith(7, "fixture-bearer");
    expect(mocks.cookieDelete).toHaveBeenCalledWith("fixture-session");
    expect(mocks.redirect).toHaveBeenCalledWith("/signin?reason=account-deleted");
  });
});
