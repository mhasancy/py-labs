// Runs pnpm, git and package binaries without `shell: true`.
//
// Node prints DEP0190 when an argument array is passed together with
// `shell: true`, because the shell concatenates the arguments unescaped. The
// deploy scripts only used the shell on Windows, where `pnpm.cmd` and the
// node_modules/.bin shims are batch files that Node cannot start directly.
//
// Instead: pnpm is started from the executable that is running this script
// (npm_execpath, set by `pnpm <script>`), which is a real program or a
// JavaScript file run by this Node. Package binaries go through `pnpm exec`.
// git and node are real executables on every platform. Only when pnpm cannot
// be found that way (a script started by hand on Windows) does it fall back
// to one quoted command line for cmd.exe, which takes no argument array and
// so does not trigger DEP0190.
import { spawnSync } from "node:child_process";
import { basename } from "node:path";

const DIRECT = new Set(["git", "node"]);

function pnpmEntry() {
  const execPath = process.env.npm_execpath;
  if (!execPath || !/pnpm/i.test(basename(execPath))) return null;
  return /\.[cm]?js$/i.test(execPath) ? [process.execPath, [execPath]] : [execPath, []];
}

// cmd.exe quoting for the Windows fallback only: double quotes around anything
// with a space, a quote or a cmd metacharacter, inner quotes doubled.
function quoteForCmd(arg) {
  if (arg === "") return '""';
  return /[\s"&|<>^()%!]/.test(arg) ? `"${arg.replace(/"/g, '""')}"` : arg;
}

/** Returns [file, args, options] for spawnSync, with no argument-array shell. */
export function resolveTool(command, args, platform = process.platform) {
  if (command === "node") return [process.execPath, args, {}];
  // Outside Windows every tool, including the .bin shims on the PATH that
  // `pnpm <script>` sets up, is directly executable: nothing changes there.
  if (DIRECT.has(command) || platform !== "win32") return [command, args, {}];
  const pnpmArgs = command === "pnpm" ? args : ["exec", command, ...args];
  const pnpm = pnpmEntry();
  if (pnpm) return [pnpm[0], [...pnpm[1], ...pnpmArgs], {}];
  return [["pnpm", ...pnpmArgs].map(quoteForCmd).join(" "), undefined, { shell: true }];
}

/** spawnSync for a tool by name; same result object as spawnSync. */
export function runTool(command, args, options = {}) {
  const [file, toolArgs, extra] = resolveTool(command, args);
  return toolArgs === undefined
    ? spawnSync(file, { ...options, ...extra })
    : spawnSync(file, toolArgs, { ...options, ...extra });
}
