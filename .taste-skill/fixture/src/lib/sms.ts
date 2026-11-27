import "server-only";
/** HTTPS-only gateway with bounded latency. OTPs and recipients never enter logs. */
export async function sendSms(to: string, body: string): Promise<void> {
  const url = process.env.SMS_GATEWAY_URL || process.env.SMS_API_URL;
  const token = process.env.SMS_API_KEY || process.env.SMS_API_TOKEN;
  if (!url) {
    // Tests inject a mock gateway; no console or filesystem transport exists.
    throw new Error("SMS gateway is not configured");
  }
  const parsed = new URL(url);
  const localTestGateway = process.env.SMS_ALLOW_LOCAL_TEST_GATEWAY === "true"
    && process.env.ALLOW_LOCAL_DATABASE === "true"
    && parsed.hostname === "127.0.0.1"
    && !("WebSocketPair" in globalThis);
  if ((parsed.protocol !== "https:" && !(localTestGateway && parsed.protocol === "http:")) || parsed.username || parsed.password || !token) {
    throw new Error("SMS gateway requires HTTPS and an API credential");
  }
  const response = await fetch(parsed, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ to, body }),
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  await response.body?.cancel();
  if (!response.ok) throw new Error(`SMS gateway failed (${response.status})`);
}
