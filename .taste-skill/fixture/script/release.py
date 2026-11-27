#!/usr/bin/env python3
"""Allowlisted source packaging and fail-closed package inspection. Never edits inputs."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
DIRECTORIES = {"src", "public", "content", "docs", "migrations", "script", "tests", "runner", ".github", "monitoring", "patches"}
ROOT_FILES = {".env.example", ".gitignore", ".gitattributes", ".editorconfig", ".nvmrc", "AGENTS.md", "CLAUDE.md", "README.md", "CHANGELOG.md", "MANIFEST.md", "package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", "next.config.ts", "next-env.d.ts", "open-next.config.ts", "wrangler.jsonc", "tsconfig.json", "eslint.config.mjs", "postcss.config.mjs", "vitest.config.mts", "playwright.config.ts", "components.json", "drizzle.config.ts", "custom-worker.mjs", "cloudflare-env.d.ts", "wrangler.types.env", "tsconfig.worker.json", "openapi.yaml", "redocly.yaml", ".gitleaks.toml", "playwright.a11y.config.ts", "playwright.visual.config.ts"}
BAD_PARTS = {"node_modules", ".git", ".next", ".open-next", ".wrangler", "storage", "uploads", "__pycache__", "test-results", "playwright-report", ".data-import", "vendor"}
BAD_NAME = re.compile(r"(?:\.(?:db|sqlite|sqlite3)(?:-(?:wal|shm))?$|\.pem$|\.key$|\.log$|\.tsbuildinfo$|\.pyc$)", re.I)
SECRET_PATTERNS = [
    re.compile(rb"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
    re.compile(rb"GOCSPX-[A-Za-z0-9_-]{20,}"),
    re.compile(rb"(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})"),
    re.compile(rb"AKIA[0-9A-Z]{16}"),
]
CREDENTIAL_FALLBACK = re.compile(
    rb"process\.env\.(?:ADMIN_PASSWORD|GOOGLE_CLIENT_SECRET|SESSION_SECRET|SMS_API_TOKEN|SMS_API_KEY|RECOVERY_PEPPER|RATE_LIMIT_SECRET|CRON_SECRET|HEALTH_CHECK_TOKEN)\s*(?:\?\?|\|\|)\s*[\"']([^\"'\r\n]+)[\"']"
)

def validate(name: str, data: bytes) -> list[str]:
    parts = PurePosixPath(name).parts
    errors = []
    if name.startswith("/") or ".." in parts or "\\" in name:
        errors.append("unsafe path")
    if any(p in BAD_PARTS for p in parts) or BAD_NAME.search(name):
        errors.append("runtime data or private key file")
    base = parts[-1] if parts else ""
    if (base.startswith(".env") and base != ".env.example") or base.startswith(".dev.vars"):
        errors.append("local environment file")
    if data.startswith(b"SQLite format 3\x00"):
        errors.append("SQLite content")
    if any(p.search(data) for p in SECRET_PATTERNS):
        errors.append("credential signature")
    if CREDENTIAL_FALLBACK.search(data):
        errors.append("literal fallback for a runtime credential")
    if base == ".env.example":
        for line in data.decode("utf-8").splitlines():
            match = re.match(r"(?:export\s+)?([A-Z0-9_]*(?:SECRET|PASSWORD|TOKEN|API_KEY|PEPPER)[A-Z0-9_]*)=(.*)", line)
            if match and match[2].strip() not in {"", "<SET_WITH_WRANGLER_SECRET_PUT>", "<GENERATE_RANDOM_32_BYTES>"}:
                errors.append("populated secret in environment example")
    if base == "wrangler.jsonc":
        # Every runtime secret must be set using Wrangler's secret store.
        if re.search(rb'"(?:ADMIN_PASSWORD|GOOGLE_CLIENT_SECRET|SESSION_SECRET|SMS_API_TOKEN|SMS_API_KEY|RECOVERY_PEPPER|RATE_LIMIT_SECRET|CRON_SECRET|HEALTH_CHECK_TOKEN)"\s*:', data):
            errors.append("secret key present in Wrangler configuration")
    return errors

def inspect(path: Path) -> None:
    failures = []
    with zipfile.ZipFile(path) as archive:
        seen = set()
        for item in archive.infolist():
            if item.filename in seen:
                failures.append(f"{item.filename}: duplicate path")
            seen.add(item.filename)
            if item.is_dir():
                continue
            if item.file_size > 32 * 1024 * 1024 or (item.external_attr >> 16) & 0o170000 == 0o120000:
                failures.append(f"{item.filename}: oversized file or symlink")
                continue
            failures.extend(f"{item.filename}: {reason}" for reason in validate(item.filename, archive.read(item)))
        manifest_path = "pylabs/RELEASE_SHA256.json"
        try:
            manifest = json.loads(archive.read(manifest_path))
            if not isinstance(manifest, dict):
                raise ValueError("manifest must be an object")
            expected = {f"pylabs/{name}" for name in manifest}
            actual = {i.filename for i in archive.infolist() if not i.is_dir() and i.filename != manifest_path}
            if expected != actual:
                failures.append("checksum manifest does not match archive contents")
            for name, digest in manifest.items():
                archive_name = f"pylabs/{name}"
                if archive_name in actual and hashlib.sha256(archive.read(archive_name)).hexdigest() != digest:
                    failures.append(f"{name}: checksum mismatch")
        except (KeyError, ValueError, TypeError):
            failures.append("missing or invalid release checksum manifest")
    if failures:
        raise ValueError("Release rejected:\n" + "\n".join(failures))

def package(output: Path) -> None:
    selected = []
    for path in sorted(ROOT.rglob("*")):
        relative = path.relative_to(ROOT)
        if any(p in BAD_PARTS for p in relative.parts):
            continue
        if path.is_symlink():
            raise ValueError(f"Symlink in source: {relative}")
        if not path.is_file() or not (str(relative) in ROOT_FILES or relative.parts[0] in DIRECTORIES):
            continue
        if relative.name.startswith(".env") and relative.name != ".env.example":
            continue
        errors = validate(relative.as_posix(), path.read_bytes())
        if errors:
            raise ValueError(f"{relative}: {', '.join(errors)}")
        selected.append((path, relative.as_posix()))
    output.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for path, name in selected:
            archive.write(path, f"pylabs/{name}")
        manifest = {name: hashlib.sha256(path.read_bytes()).hexdigest() for path, name in selected}
        archive.writestr("pylabs/RELEASE_SHA256.json", json.dumps(manifest, indent=2) + "\n")
    inspect(output)
    print(f"PASS: {len(selected)} source files; no runtime data or detected credentials. {output}")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=ROOT / "release" / "PyLabs-Security-Hardened.zip")
    parser.add_argument("--check", type=Path)
    args = parser.parse_args()
    try:
        if args.check:
            inspect(args.check.resolve())
            print("PASS: release inspection")
        else:
            package(args.output.resolve())
    except (ValueError, OSError, zipfile.BadZipFile) as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
