#!/usr/bin/env python3
"""Run pinned detectors without printing secrets or making credential-verification calls."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import runpy
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
# Copies of generated reports and integrity-pinned third-party code are not first-party source.
EXCLUDED = (
    r"^docs/COMPLETE_UPDATED_FILES\.md$", r"^docs/evidence/.*sbom.*\.json$",
    r"^runner/public/pyodide/", r"^public/codemirror/",
    r"^node_modules/", r"^\.next/", r"^\.open-next/", r"^\.wrangler/",
    r"^artifacts/", r"^coverage/", r"^test-results/",
    # SHA-256 file digests only: the release manifest and the graphify cache once committed
    # in history (now gitignored). Reviewed 2026-12-02: 536 history matches, all digests.
    r"^RELEASE_SHA256\.json$", r"^graphify-out/",
)
# Exact known-invalid URI fixtures used to assert that credential-bearing URLs are rejected.
# Path + detector + SHA-256 must all match; another credential in the same file still fails.
SYNTHETIC_URI_FIXTURES = {
    "tests/cache-strategy.test.ts": "537802637de3c7c55aa4980a695c469845cfb12a5c0707615fcffdd5b048b1e3",
    "tests/python-isolation.test.ts": "d3954db20ddc54bf4053ea3e9ef5bbe0964f8e00543d40055ab257514bca78b8",
    "tests/security/privacy.test.ts": "1340e191f197d87f9a6b772ca28aab13ba201dcff4036b49b531df0945c3a66a",
}


# Reviewed non-secrets: (path, detector) -> SHA-256 of the exact raw match. The
# Lighthouse reports embed a base64 WebP screenshot whose bytes happen to spell
# "miro" beside a 27-character run; the match lies inside `data:image/webp`.
REVIEWED_FALSE_POSITIVES = {
    ("docs/evidence/lighthouse-home.report.json", "Miro"): "30ca727fba097a1eae17ba6ebd1a580d83cd208629a5296280d791e6162f660e",
    ("docs/evidence/lighthouse-home.report.html", "Miro"): "30ca727fba097a1eae17ba6ebd1a580d83cd208629a5296280d791e6162f660e",
    # Public Wrangler staging version ID 4c178afa-... next to "pnpm" in a rollback/deploy record, not an npm token.
    ("docs/AGENT_LOG.md", "NpmToken"): "0ee8b26970a351961accd37fcac3358760fa6a9ab01564651f988097f02b46ea",
    ("docs/TESTING_EVIDENCE.md", "NpmToken"): "0ee8b26970a351961accd37fcac3358760fa6a9ab01564651f988097f02b46ea",
}


def excluded(path: str) -> bool:
    return any(re.search(pattern, path) for pattern in EXCLUDED)


def source_snapshot(destination: Path) -> int:
    release = runpy.run_path(str(ROOT / "script/release.py"))
    count = 0
    for current, directories, files in os.walk(ROOT, followlinks=False):
        directory = Path(current)
        directories[:] = [name for name in directories if name not in release["BAD_PARTS"]
                          and not (directory / name).is_symlink()
                          and not excluded((directory / name).relative_to(ROOT).as_posix() + "/")]
        for name in files:
            source = directory / name
            relative = source.relative_to(ROOT)
            path = relative.as_posix()
            if excluded(path) or not (path in release["ROOT_FILES"] or relative.parts[0] in release["DIRECTORIES"]):
                continue
            if source.is_symlink():
                raise ValueError("Source snapshot refuses symlinks")
            if release["BAD_NAME"].search(path) or ((name.startswith(".env") and name != ".env.example") or name.startswith(".dev.vars")):
                continue
            target = destination / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, target)
            count += 1
    if count == 0:
        raise ValueError("Source snapshot is empty")
    return count


def safe_path(value: object, scanned_root: Path) -> str:
    path = str(value or "unknown")
    for prefix in (str(scanned_root) + "/", str(ROOT) + "/"):
        if path.startswith(prefix):
            path = path[len(prefix):]
    return path[:300]


def run_private(command: list[str], folder: Path, name: str) -> tuple[int, Path]:
    output = folder / f"{name}.stdout"
    with output.open("wb") as stdout, (folder / f"{name}.stderr").open("wb") as stderr:
        result = subprocess.run(command, cwd=ROOT, stdout=stdout, stderr=stderr, timeout=300, check=False)
    if output.stat().st_size > 64 * 1024 * 1024:
        raise ValueError("Scanner produced an oversized report")
    return result.returncode, output


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--history", action="store_true", help="Scan complete local Git history as well as current release source")
    args = parser.parse_args()
    locks = json.loads((ROOT / "script/security-tools.lock.json").read_text())["tools"]
    binaries = {}
    for tool in locks:
        binary = ROOT / "artifacts/security-tools" / tool["name"]
        if not binary.is_file() or hashlib.sha256(binary.read_bytes()).hexdigest() != tool["executableSha256"]:
            raise ValueError("Pinned scanner missing or modified; run python3 script/install-security-tools.py")
        binaries[tool["name"]] = str(binary)
    findings = []
    synthetic_fixtures = 0
    with tempfile.TemporaryDirectory(prefix="pylabs-secret-scan-") as temporary:
        private = Path(temporary)
        snapshot = private / "source"
        count = source_snapshot(snapshot)
        modes = [("source", snapshot)]
        if args.history:
            if not (ROOT / ".git").exists():
                raise ValueError("History scan requires a Git checkout with full history")
            shallow = subprocess.run(["git", "rev-parse", "--is-shallow-repository"], cwd=ROOT, capture_output=True, text=True, check=True)
            if shallow.stdout.strip() != "false":
                raise ValueError("History scan refuses a shallow checkout; fetch-depth must be 0")
            modes.append(("history", ROOT))
        exclusions = private / "exclude-paths.txt"
        exclusions.write_text("\n".join(EXCLUDED) + "\n")
        for mode, target in modes:
            report = private / f"gitleaks-{mode}.json"
            command = [binaries["gitleaks"], "git" if mode == "history" else "dir", str(target),
                       "--config", str(ROOT / ".gitleaks.toml"), "--redact=100", "--no-banner", "--no-color",
                       "--ignore-gitleaks-allow", "--report-format", "json", "--report-path", str(report), "--timeout", "240"]
            if mode == "history":
                command.extend(["--log-opts=--all"])
            code, _ = run_private(command, private, f"gitleaks-{mode}")
            if code not in (0, 1) or not report.is_file():
                raise ValueError(f"Gitleaks {mode} scan failed (exit {code}); raw diagnostic output withheld")
            leaked = json.loads(report.read_text()) or []
            if not isinstance(leaked, list) or (code == 1 and not leaked):
                raise ValueError("Gitleaks scan did not produce a valid completed report")
            for item in leaked:
                findings.append({"scanner": "gitleaks", "scope": mode, "detector": str(item.get("RuleID", "unknown"))[:100], "path": safe_path(item.get("File"), target)})
            command = [binaries["trufflehog"], "git" if mode == "history" else "filesystem",
                       target.as_uri() if mode == "history" else str(target), "--json", "--no-verification", "--no-update",
                       "--results=verified,unknown,unverified", "--fail", "--fail-on-scan-errors", "--no-color", "--concurrency=4",
                       "--exclude-paths", str(exclusions)]
            code, output = run_private(command, private, f"trufflehog-{mode}")
            if code not in (0, 183):
                raise ValueError(f"TruffleHog {mode} scan failed (exit {code}); raw diagnostic output withheld")
            results = [json.loads(line) for line in output.read_text().splitlines() if line.strip()]
            if code == 183 and not results:
                raise ValueError("TruffleHog failed without a valid finding report")
            for item in results:
                metadata = item.get("SourceMetadata", {}).get("Data", {})
                location = metadata.get("Filesystem", metadata.get("Git", {}))
                path = safe_path(location.get("file"), target)
                fixture = SYNTHETIC_URI_FIXTURES.get(path)
                raw = item.get("Raw")
                if item.get("DetectorName") == "URI" and item.get("Verified") is False and fixture and isinstance(raw, str) and hashlib.sha256(raw.encode()).hexdigest() == fixture:
                    synthetic_fixtures += 1
                    continue
                reviewed = REVIEWED_FALSE_POSITIVES.get((path, str(item.get("DetectorName"))))
                if reviewed and item.get("Verified") is False and isinstance(raw, str) and hashlib.sha256(raw.encode()).hexdigest() == reviewed:
                    synthetic_fixtures += 1
                    continue
                findings.append({"scanner": "trufflehog", "scope": mode, "detector": str(item.get("DetectorName", "unknown"))[:100], "path": path})
        for finding in findings:
            print(json.dumps(finding, ensure_ascii=True))
        print(json.dumps({"status": "fail" if findings else "pass", "sourceFiles": count, "history": args.history,
                          "findings": len(findings), "reviewedSyntheticFixtures": synthetic_fixtures, "credentialVerification": False,
                          "scanners": [{"name": tool["name"], "version": tool["version"]} for tool in locks]}))
    return 1 if findings else 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, KeyError, subprocess.SubprocessError) as error:
        # Never print scanner stderr, source lines, raw matches or bearer values.
        print(json.dumps({"status": "error", "reason": str(error) if isinstance(error, ValueError) else type(error).__name__}))
        raise SystemExit(2)
