#!/usr/bin/env python3
"""Install only the reviewed scanner binaries; no remote install scripts."""
import hashlib
import io
import json
from pathlib import Path
import platform
import sys
import tarfile
import urllib.request

if platform.system() != "Linux" or platform.machine() not in {"x86_64", "amd64"}:
    raise SystemExit("Scanner installer requires Linux x86_64; use the documented Linux CI job.")
root = Path(__file__).resolve().parents[1]
destination = Path(sys.argv[1] if len(sys.argv) > 1 else root / "artifacts/security-tools").resolve()
destination.mkdir(parents=True, exist_ok=True)
for tool in json.loads((root / "script/security-tools.lock.json").read_text())["tools"]:
    target = destination / tool["name"]
    # Verify the archive on every installation, including updates of an existing tool.
    with urllib.request.urlopen(tool["url"], timeout=45) as response:
        data = response.read(128 * 1024 * 1024 + 1)
    if len(data) > 128 * 1024 * 1024 or hashlib.sha256(data).hexdigest() != tool["sha256"]:
        raise SystemExit("Scanner archive failed its pinned SHA-256 check")
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as archive:
        member = next((m for m in archive.getmembers() if m.name == tool["name"] and m.isfile()), None)
        if member is None or member.size > 256 * 1024 * 1024:
            raise SystemExit("Scanner executable is missing or oversized")
        content = archive.extractfile(member)
        if content is None:
            raise SystemExit("Scanner executable is unreadable")
        executable = content.read()
        if hashlib.sha256(executable).hexdigest() != tool["executableSha256"]:
            raise SystemExit("Scanner executable failed its pinned SHA-256 check")
        target.write_bytes(executable)
        target.chmod(0o700)
    print(f"Verified {tool['name']} {tool['version']}", flush=True)
