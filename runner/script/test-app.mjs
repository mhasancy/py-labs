/** Local-only browser fixture. Does not start PyLabs, read its database or receive real credentials. */
import http from "node:http";
import { readFile } from "node:fs/promises";
import ts from "@typescript/typescript6";
import { appOrigin, appPort, runnerOrigin } from "./test-origins.mjs";
const root = new URL("../../", import.meta.url);
let privateRequests = 0;
const bridge = ts.transpileModule(await readFile(new URL("src/lib/python-worker-bridge.ts", root), "utf8"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText.replaceAll('"../../runner/src/protocol"', '"/protocol.mjs"').replaceAll("process.env.NEXT_PUBLIC_PYTHON_RUNNER_URL", JSON.stringify(`${runnerOrigin}/python-runner.html`));
const server = http.createServer(async (request, response) => {
  const path = new URL(request.url, appOrigin).pathname;
  response.setHeader("Cache-Control", "no-store");
  if (path === "/protocol.mjs" || path === "/bridge.mjs") {
    response.setHeader("Content-Type", "text/javascript");
    response.end(path === "/bridge.mjs" ? bridge : await readFile(new URL("runner/public/protocol.mjs", root)));
  } else if (path === "/api/private") {
    privateRequests++;
    response.end("fixture-private-account-data");
  } else if (path === "/metrics") {
    response.setHeader("Content-Type", "application/json");
    response.end(JSON.stringify({ privateRequests }));
  } else {
    response.setHeader("Content-Type", "text/html");
    response.setHeader("Set-Cookie", "fixture_session=not-a-real-session; HttpOnly; SameSite=Lax; Path=/");
    response.end(`<!doctype html><html lang="en"><head><title>Runner security fixture</title></head><body><button id="responsive">Responsive</button><output id="count">0</output><script type="module">
      import { executeInWorker, stopPython, prewarmInWorker, isPythonPrepared, submitInputInWorker } from '/bridge.mjs';
      window.execute = executeInWorker; window.stop = stopPython;
      window.prewarm = prewarmInWorker; window.isWarm = isPythonPrepared;
      window.answer = submitInputInWorker;
      document.querySelector('#responsive').onclick = () => document.querySelector('#count').textContent = String(Number(document.querySelector('#count').textContent) + 1);
      window.ready = true;
    </script></body></html>`);
  }
});
server.listen(appPort, "127.0.0.1", () => console.log(`Runner browser fixture ready on ${appOrigin}`));
