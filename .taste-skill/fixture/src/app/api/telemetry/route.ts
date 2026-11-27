import { withApiContext } from "@/lib/api-context";
import { enforceRateLimit } from "@/lib/rate-limit";
import { parseClientErrorReport } from "@/lib/error-reporting";
import { logEvent } from "@/lib/observability";
import { recordOperationalEvent } from "@/lib/operational-metrics";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const handlePOST = async function POST(request: Request): Promise<Response> {
  // CORS alone does not protect POST ingestion. Reject cross-origin before parsing.
  const expectedOrigin = new URL(process.env.NEXT_PUBLIC_APP_URL || request.url).origin;
  if (request.headers.get("origin") !== expectedOrigin) return new Response(null, { status: 403, headers });
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return new Response(null, { status: 415, headers });
  if (!await enforceRateLimit("telemetry", undefined, request.headers)) return new Response(null, { status: 429, headers: { ...headers, "Retry-After": "3600" } });
  try {
    if (Number(request.headers.get("content-length") || "0") > 1024 || !request.body) return new Response(null, { status: 413, headers });
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    let timedOut = false;
    const deadline = setTimeout(() => { timedOut = true; void reader.cancel().catch(() => undefined); }, 3000);
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 1024) { await reader.cancel(); return new Response(null, { status: 413, headers }); }
        chunks.push(value);
      }
    } finally {
      clearTimeout(deadline);
    }
    if (timedOut) return new Response(null, { status: 408, headers });
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const report = parseClientErrorReport(JSON.parse(new TextDecoder().decode(bytes)));
    if (!report) return new Response(null, { status: 400, headers });
    logEvent("client.infrastructure_error", { component: report.event, release: report.release, ...(report.digest ? { digest: report.digest } : {}) }, "warn");
    await recordOperationalEvent(report.event);
    return new Response(null, { status: 204, headers });
  } catch {
    // No request payload or parser exception is logged.
    return new Response(null, { status: 400, headers });
  }
};

export const POST = withApiContext("/api/telemetry", handlePOST);
