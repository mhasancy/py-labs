#!/usr/bin/env python3
"""Generate complete changed files from a clean baseline digest manifest, without Git history."""
from pathlib import Path
import hashlib
import importlib.util
import json
import re

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("release", ROOT / "script/release.py")
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)
baseline = {name: digest for line in (ROOT / "docs/evidence/p1-source-manifest.sha256").read_text(encoding="utf-8").splitlines() if line and not line.startswith("#") for digest, name in [line.split("  ", 1)]}
version = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
codebook = ROOT / "docs/COMPLETE_UPDATED_FILES.md"
index = ROOT / "docs/CHANGED_FILES.md"
for path in (codebook, index):
    if not path.exists():
        path.write_text("", encoding="utf-8")
changed = []
for path in sorted(ROOT.rglob("*")):
    relative = path.relative_to(ROOT)
    if any(part in release.BAD_PARTS for part in relative.parts) or not path.is_file():
        continue
    name = relative.as_posix()
    if name not in release.ROOT_FILES and relative.parts[0] not in release.DIRECTORIES:
        continue
    if path.name.startswith(".env") and path.name != ".env.example":
        continue
    if path.is_symlink():
        raise ValueError(f"Unexpected source symlink: {name}")
    data = path.read_bytes()
    errors = release.validate(name, data)
    if errors:
        raise ValueError(f"Unsafe release path {name}: {', '.join(errors)}")
    if baseline.get(name) != hashlib.sha256(data).hexdigest() or path in (codebook, index):
        changed.append((path, name, "UPDATED" if name in baseline else "NEW FILE"))
new = sum(status == "NEW FILE" for _, _, status in changed)
updated = len(changed) - new
index.write_text(f"""# Complete cumulative change index — v{version}

Compared with the clean v1.6.0 P0/P1 source: **{new} new files and {updated} updated files**. The ZIP includes the entire repository, including unchanged P0/P1 implementations and required pinned runner assets. `COMPLETE_UPDATED_FILES.md` provides the complete final text of each changed UTF-8 file; binary artifacts are included at their exact paths in the ZIP.

`P2_IMPLEMENTATION.md` maps all twelve requested areas to original audit sections, implementation, impact and migration/configuration changes. The version-specific `V1_7_*_UPDATE.md` notes describe subsequent fixes; these are also included in the complete files below. `SECURITY_AUDIT_SUMMARY.md` retains the cumulative security and repair summary. The audit was Markdown without pages; no page references are invented. `MIGRATION_ROLLBACK.md` and `DEPLOYMENT_CHECKLIST.md` give deployment order and operator gates.

No prior file contents, secrets or runtime records are embedded in the baseline digest manifest. The archive excludes Git history, databases, uploads, environment secrets and browser test state. Binary dependency archives and the coverage HTML archive are source/evidence assets, not runtime user uploads.

| Status | Complete repository path |
| --- | --- |
""" + "".join(f"| [{status}] | `{name}` |\n" for _, name, status in changed), encoding="utf-8")
with codebook.open("w", encoding="utf-8") as output:
    output.write(f"""# Complete updated files — v{version}

Complete final file contents for cumulative changes since v1.6.0, including P2 improvements and subsequent release fixes. Copy only the content inside the fence below its exact path. Use the ZIP to preserve unchanged source, pinned interpreter assets and file permissions. `[NEW FILE]` and `[UPDATED]` headings correspond to `CHANGED_FILES.md`.

`P2_IMPLEMENTATION.md` explains each fix, audit section, impact and configuration/migration changes. This companion omits only its own recursive contents. Binary files are provided in full at their paths in the ZIP and identified here by size and SHA-256. No text file content is abbreviated.

""")
    binary = 0
    for path, name, status in changed:
        if path == codebook:
            continue
        data = path.read_bytes()
        output.write(f"## [{status}] `{name}`\n\n")
        try:
            content = data.decode("utf-8")
            if "\x00" in content:
                raise ValueError("binary")
        except (UnicodeDecodeError, ValueError):
            binary += 1
            output.write(f"Binary file provided completely at this exact path in the ZIP. Size: {len(data):,} bytes. SHA-256: `{hashlib.sha256(data).hexdigest()}`.\n\n")
            continue
        fence = "`" * max(6, max((len(run) for run in re.findall(r"`+", content)), default=0) + 1)
        extension = path.suffix.lstrip(".")
        language = {"ts": "typescript", "tsx": "tsx", "mts": "typescript", "mjs": "javascript", "js": "javascript", "py": "python", "sh": "bash", "md": "markdown", "yml": "yaml"}.get(extension, extension if extension in {"json", "jsonc", "css", "html", "yaml", "sql"} else "text")
        output.write(f"{fence}{language}\n{content}")
        if not content.endswith("\n"):
            output.write("\n")
        output.write(f"{fence}\n\n")
print(json.dumps({"release": version, "newFiles": new, "updatedFiles": updated, "binaryFiles": binary, "completeFileBytes": codebook.stat().st_size}))
