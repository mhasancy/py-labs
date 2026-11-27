const base = process.env.MONITOR_URL;
if (!base || !base.startsWith("https://")) throw new Error("Set MONITOR_URL to the deployed HTTPS app origin");
if (!process.env.HEALTH_CHECK_TOKEN) throw new Error("Set HEALTH_CHECK_TOKEN");
const outcomes = [];
for (let attempt = 0; attempt < 3; attempt++) {
  const start = performance.now();
  try {
    const response = await fetch(new URL("/api/health?ready=1", base), {
      headers: { authorization: `Bearer ${process.env.HEALTH_CHECK_TOKEN}` },
      signal: AbortSignal.timeout(10_000), redirect: "error",
    });
    const data = await response.json();
    outcomes.push({ ok: response.ok && data.status === "ok" && data.ready === true, durationMs: Math.round(performance.now() - start) });
  } catch { outcomes.push({ ok: false, durationMs: 10_000 }); }
}
console.log(JSON.stringify({ event: "availability_probe", outcomes }));
if (outcomes.filter(row => !row.ok).length >= 2 || outcomes.every(row => row.durationMs > 3000)) process.exit(1);
