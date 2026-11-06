import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vite-plus/test";

const PYTHON = process.platform === "win32" ? "python" : "python3";

function scan(name: string, body: string): string[] {
  const result = spawnSync(PYTHON, ["-B", "-c", [
    "import importlib.util,json,sys",
    "spec=importlib.util.spec_from_file_location('release','script/release.py')",
    "m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)",
    "name,body=json.load(sys.stdin)",
    "print(json.dumps(m.validate(name,body.encode())))",
  ].join("\n")], { encoding: "utf8", input: JSON.stringify([name, body]) });
  if (result.status !== 0) throw new Error("Release scanner did not execute");
  return JSON.parse(result.stdout) as string[];
}

describe("release containment", () => {
  it("packages every patch file the workspace requires, so installs from the ZIP work (F021)", () => {
    const result = spawnSync(PYTHON, ["-B", "-c", [
      "import importlib.util,json,re,pathlib",
      "spec=importlib.util.spec_from_file_location('release','script/release.py')",
      "m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)",
      "text=pathlib.Path('pnpm-workspace.yaml').read_text()",
      "needed=re.findall(r':\\s*(patches/\\S+)', text)",
      "print(json.dumps({'needed':needed,'dirs':sorted(m.DIRECTORIES)}))",
    ].join("\n")], { encoding: "utf8" });
    expect(result.status, result.stderr).toBe(0);
    const { needed, dirs } = JSON.parse(result.stdout) as { needed: string[]; dirs: string[] };
    expect(needed.length).toBeGreaterThan(0);
    for (const file of needed) expect(dirs).toContain(file.split("/")[0]);
  });

  it("detects databases even when renamed as source", () => {
    expect(scan("src/data.ts", "SQLite format 3\u0000fixture")).toContain("SQLite content");
    expect(scan("data.db-wal", "fixture")).toContain("runtime data or private key file");
  });

  it("rejects populated examples and credentials in Wrangler", () => {
    expect(scan(".env.example", "ADMIN_PASSWORD=" + "synthetic-value")).toContain("populated secret in environment example");
    expect(scan("wrangler.jsonc", JSON.stringify({ vars: { SESSION_SECRET: "synthetic-value" } }))).toContain("secret key present in Wrangler configuration");
  });

  it("rejects literal runtime credential fallbacks, including in seeding scripts", () => {
    const code = ["const value = process.env.", "ADMIN_PASSWORD", " ?? ", JSON.stringify("synthetic-only-value"), ";"].join("");
    expect(scan("script/seed.ts", code)).toContain("literal fallback for a runtime credential");
    expect(scan(".env.example", "ADMIN_PASSWORD=\nGOOGLE_CLIENT_SECRET=\n")).toEqual([]);
  });

  it("fails archive validation when an entry no longer matches its digest", () => {
    const result = spawnSync(PYTHON, ["-B", "-c", [
      "import importlib.util,json,hashlib,tempfile,zipfile,pathlib",
      "spec=importlib.util.spec_from_file_location('release','script/release.py')",
      "m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)",
      "with tempfile.TemporaryDirectory() as d:",
      " p=pathlib.Path(d)/'release.zip'",
      " with zipfile.ZipFile(p,'w') as z:",
      "  z.writestr('pylabs/README.md','changed content')",
      "  z.writestr('pylabs/RELEASE_SHA256.json',json.dumps({'README.md':hashlib.sha256(b'original content').hexdigest()}))",
      " try:",
      "  m.inspect(p)",
      "  raise SystemExit('tampered archive was accepted')",
      " except ValueError as e:",
      "  assert 'checksum mismatch' in str(e)",
    ].join("\n")], { encoding: "utf8" });
    expect(result.status, result.stderr).toBe(0);
  });
});
