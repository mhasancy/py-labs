/** Node adapter for browser testing the exact Worker request handler and response policies. */
import http from "node:http";
import { readFile } from "node:fs/promises";
import { Readable } from "node:stream";
import ts from "@typescript/typescript6";
import { appOrigin, runnerPort, runnerOrigin } from "./test-origins.mjs";
const root = new URL("../", import.meta.url);
const compiled = ts.transpileModule(await readFile(new URL("src/worker.ts", root), "utf8"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText;
const { default: worker } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);
const env = {
  RUNNER_ALLOWED_ORIGINS: process.env.RUNNER_ALLOWED_ORIGINS || appOrigin,
  ASSETS: {
    async fetch(request) {
      const path = new URL(request.url).pathname;
      if (path.includes("..")) return new Response(null, { status: 404 });
      try {
        const bytes = await readFile(new URL(`public${path}`, root));
        const type = path.endsWith(".wasm") ? "application/wasm" : path.endsWith(".mjs") ? "text/javascript" : path.endsWith(".json") ? "application/json" : "application/octet-stream";
        return new Response(bytes, { headers: { "Content-Type": type } });
      } catch { return new Response(null, { status: 404 }); }
    },
  },
};
const server = http.createServer(async (incoming, outgoing) => {
  try {
    const response = await worker.fetch(new Request(new URL(incoming.url, runnerOrigin), { method: incoming.method }), env);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch { outgoing.writeHead(500); outgoing.end("Runner fixture error"); }
});
server.listen(runnerPort, "127.0.0.1", () => console.log(`Runner Worker browser adapter ready on ${runnerOrigin}`));
