import { afterEach, describe, expect, it, vi } from "vite-plus/test";
vi.mock("server-only", () => ({}));
import { sendSms } from "@/lib/sms";
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe("production SMS transport", () => {
  it("fails closed with no provider and never prints an OTP", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SMS_GATEWAY_URL", ""); vi.stubEnv("SMS_API_URL", "");
    const logger = vi.spyOn(console, "log").mockImplementation(() => undefined);
    await expect(sendSms("+12025550123", "Code: 123456")).rejects.toThrow("not configured");
    expect(logger).not.toHaveBeenCalled();
  });
  it("requires HTTPS plus credentials and refuses redirect following", async () => {
    vi.stubEnv("SMS_GATEWAY_URL", "http://gateway.example.invalid/send");
    vi.stubEnv("SMS_API_KEY", "test-token");
    await expect(sendSms("+12025550123", "synthetic code")).rejects.toThrow("HTTPS");
    vi.stubEnv("SMS_GATEWAY_URL", "https://gateway.example.invalid/send");
    const fetcher = vi.fn(async () => new Response(null, { status: 202 }));
    vi.stubGlobal("fetch", fetcher);
    await sendSms("+12025550123", "synthetic code");
    expect(fetcher).toHaveBeenCalledWith(expect.any(URL), expect.objectContaining({ redirect: "error", signal: expect.any(AbortSignal), headers: expect.objectContaining({ authorization: "Bearer test-token" }) }));
  });
  it("allows an explicit local test gateway but never allows it in workerd", async () => {
    vi.stubEnv("SMS_GATEWAY_URL", "http://127.0.0.1:8999/send");
    vi.stubEnv("SMS_API_KEY", "test-token");
    vi.stubEnv("SMS_ALLOW_LOCAL_TEST_GATEWAY", "true");
    vi.stubEnv("ALLOW_LOCAL_DATABASE", "true");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 202 })));
    await expect(sendSms("+12025550123", "synthetic code")).resolves.toBeUndefined();
    vi.stubGlobal("WebSocketPair", class {});
    await expect(sendSms("+12025550123", "synthetic code")).rejects.toThrow("HTTPS");
  });
});
