/**
 * Outbound SMS for recovery codes.
 *
 * There is no paid service wired in by default — the app's promise is that
 * everything runs locally for free. Two transports:
 *
 *  1. `SMS_API_URL` set  → POSTs `{ to, body }` as JSON. Point it at any
 *     gateway that accepts a webhook-style POST (Twilio via a tiny proxy,
 *     MSG91, a self-hosted GSM modem bridge, …). `SMS_API_TOKEN` is sent as
 *     `Authorization: Bearer <token>` when present.
 *  2. Otherwise         → the message is printed to the server console, which
 *     is exactly right for local development and tests.
 */
import "server-only";

export async function sendSms(to: string, body: string): Promise<void> {
  const url = process.env.SMS_API_URL;
  if (!url) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SMS service is not configured.");
    }
    console.log(`[sms] (console transport) to=${to} body=${body}`);
    return;
  }

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(process.env.SMS_API_TOKEN
        ? { authorization: `Bearer ${process.env.SMS_API_TOKEN}` }
        : {}),
    },
    body: JSON.stringify({ to, body }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`SMS gateway responded ${response.status}.`);
  }
}
