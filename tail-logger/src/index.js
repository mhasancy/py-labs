// Tail Worker: stores a summary row per pylabs invocation for 3 days. Own D1, no app code/bindings.
const worker = {
  async tail(events, env) {
    const ins = env.LOGDB.prepare(
      "INSERT INTO req_log(ts,outcome,method,path,status,cpu_ms,wall_ms,error) VALUES(?,?,?,?,?,?,?,?)");
    const rows = events.map((e) => {
      const req = e.event?.request;
      let path = null;
      try { path = req ? new URL(req.url).pathname : null; } catch { /* keep null */ } // no query string (AGENTS.md log rules)
      const err = e.exceptions?.[0];
      return ins.bind(e.eventTimestamp ?? Date.now(), e.outcome, req?.method ?? null, path,
        e.event?.response?.status ?? null, e.cpuTime ?? null, e.wallTime ?? null,
        err ? `${err.name}: ${String(err.message).slice(0, 200)}` : null);
    });
    if (rows.length) await env.LOGDB.batch(rows);
  },
  async scheduled(_controller, env) {
    await env.LOGDB.prepare("DELETE FROM req_log WHERE ts < ?").bind(Date.now() - 3 * 864e5).run();
  },
};

export default worker;
