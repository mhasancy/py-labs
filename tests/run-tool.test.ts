/** Deploy scripts start pnpm and git without `shell: true`, so Node prints no DEP0190 warning. */
import { afterEach, describe, expect, it } from "vite-plus/test";
import { resolveTool } from "../script/run-tool.mjs";

const saved = process.env.npm_execpath;
afterEach(() => {
  if (saved === undefined) delete process.env.npm_execpath;
  else process.env.npm_execpath = saved;
});

describe("resolveTool", () => {
  it("changes nothing outside Windows", () => {
    expect(resolveTool("pnpm", ["lint"], "linux")).toEqual(["pnpm", ["lint"], {}]);
    expect(resolveTool("opennextjs-cloudflare", ["build"], "darwin")).toEqual(["opennextjs-cloudflare", ["build"], {}]);
  });

  it("starts git and node directly on Windows", () => {
    expect(resolveTool("git", ["status"], "win32")).toEqual(["git", ["status"], {}]);
    expect(resolveTool("node", ["a.mjs"], "win32")).toEqual([process.execPath, ["a.mjs"], {}]);
  });

  it("runs the pnpm executable that started the script, with no shell", () => {
    process.env.npm_execpath = "C:\\pnpm\\pnpm.exe";
    expect(resolveTool("pnpm", ["exec", "wrangler", "--env", ""], "win32")).toEqual(["C:\\pnpm\\pnpm.exe", ["exec", "wrangler", "--env", ""], {}]);
    expect(resolveTool("opennextjs-cloudflare", ["build"], "win32")).toEqual(["C:\\pnpm\\pnpm.exe", ["exec", "opennextjs-cloudflare", "build"], {}]);
  });

  it("runs a JavaScript pnpm entry with this Node", () => {
    process.env.npm_execpath = "C:\\npm\\node_modules\\pnpm\\bin\\pnpm.cjs";
    expect(resolveTool("pnpm", ["lint"], "win32")).toEqual([process.execPath, ["C:\\npm\\node_modules\\pnpm\\bin\\pnpm.cjs", "lint"], {}]);
  });

  it("falls back to one quoted cmd line, never an argument array with a shell", () => {
    process.env.npm_execpath = "C:\\npm\\npm-cli.js";
    const [file, args, options] = resolveTool("pnpm", ["exec", "opennextjs-cloudflare", "deploy", "--env", ""], "win32");
    expect(args).toBeUndefined();
    expect(options).toEqual({ shell: true });
    expect(file).toBe('pnpm exec opennextjs-cloudflare deploy --env ""');
  });
});
