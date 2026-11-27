"""Verify every worked example and coding-lab solution against real CPython.

Runs each worked example and every module lab's `solution` in a throwaway working directory
(file-handling snippets write there). Exit code 1 lists every mismatch.
"""

import json
import subprocess
import sys
import tempfile
from pathlib import Path

CONTENT = Path(__file__).resolve().parent.parent / "content"

packs = {}
for name in ("practice.json", "practice2.json", "practice3.json"):
    packs.update(json.loads((CONTENT / name).read_text(encoding="utf-8")))

labs = json.loads((CONTENT / "coding-practice.json").read_text(encoding="utf-8"))

checked = 0
failures = []

with tempfile.TemporaryDirectory() as workdir:
    for lesson_id, pack in sorted(packs.items()):
        cases = []
        if pack.get("example") and pack["example"].get("output"):
            cases.append(("example", pack["example"]))
        for index, problem in enumerate(pack.get("problems", []), start=1):
            if problem.get("code") and problem.get("output"):
                cases.append((f"problem {index}", problem))

        for label, case in cases:
            checked += 1
            result = subprocess.run(
                [sys.executable, "-I", "-c", case["code"]],
                capture_output=True,
                text=True,
                cwd=workdir,
                timeout=20,
            )
            actual = result.stdout.rstrip("\n")
            expected = case["output"].rstrip("\n")
            if result.returncode != 0 or actual != expected:
                failures.append(
                    f"{lesson_id} {label}\n"
                    f"  expected: {expected!r}\n"
                    f"  actual:   {actual!r}"
                    + (
                        f"\n  stderr:   {result.stderr.strip()[:300]}"
                        if result.returncode
                        else ""
                    )
                )

    lab_count = 0
    for module_id, pack in sorted(labs.items()):
        for lab in pack.get("labs", []):
            lab_count += 1
            result = subprocess.run(
                [sys.executable, "-I", "-c", lab["solution"]],
                capture_output=True,
                text=True,
                cwd=workdir,
                timeout=20,
            )
            actual = result.stdout.rstrip("\n")
            expected = (lab.get("expectedOutput") or "").rstrip("\n")
            if result.returncode != 0 or actual != expected:
                failures.append(
                    f"{module_id}/{lab['id']}\n"
                    f"  expected: {expected!r}\n"
                    f"  actual:   {actual!r}"
                    + (
                        f"\n  stderr:   {result.stderr.strip()[:300]}"
                        if result.returncode
                        else ""
                    )
                )

print(f"[verify-practice] {checked} snippets checked")
print(f"[verify-labs] {lab_count} lab solutions checked")
if failures:
    print(f"{len(failures)} FAILURES:")
    for failure in failures:
        print("FAIL", failure)
sys.exit(1 if failures else 0)
