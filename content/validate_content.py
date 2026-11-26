#!/usr/bin/env python3
"""Validate PyLabs quiz banks and reference entries.

- quizzes/<lessonId>.json : 10 to 40 questions, 4 options per choice question, unique ids, answer spread,
  every <pre> snippet in predict-output questions runs and matches an option.
- reference/<category>.json : id/name/signature/example present, examples run and
  their real stdout equals the declared output, related ids resolve.
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent
LESSON_IDS: list[str] = []
module_files = sorted(
    [p for p in ROOT.glob("m*.json") if re.match(r"^m\d+\.json$", p.name)],
    key=lambda p: int(p.stem[1:])
)
for m_path in module_files:
    data = json.loads(m_path.read_text(encoding="utf-8"))
    # m*.json lists lesson ids in order; each lesson lives in lessons/<id>.json.
    LESSON_IDS.extend(data["lessons"])

CATEGORIES = ["builtin", "list", "dict", "string", "set", "tuple", "file"]
KINDS = {"concept", "predict-output", "spot-the-bug", "syntax"}
# P7 kinds without four options; the content build and script/validate-quiz.mjs check them.
OTHER_KINDS = {"true-false", "multi-select", "fill-blank", "order-lines", "match-output"}
DIFFS = {"easy", "medium", "hard"}

errors: list[str] = []
warnings: list[str] = []


def run_python(source: str) -> tuple[str, str]:
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "snippet.py"
        path.write_text(source, encoding="utf-8")
        proc = subprocess.run(
            [sys.executable, str(path)],
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=30,
            cwd=tmp,
        )
    return proc.stdout, proc.stderr


def check_quizzes() -> int:
    seen_ids: set[str] = set()
    total = 0
    for lesson_id in LESSON_IDS:
        path = ROOT / "quizzes" / f"{lesson_id}.json"
        if not path.exists():
            errors.append(f"missing quiz bank: quizzes/{lesson_id}.json")
            continue
        bank = json.loads(path.read_text(encoding="utf-8"))
        if bank.get("lessonId") != lesson_id:
            errors.append(f"{path.name}: lessonId mismatch")
        questions = bank.get("questions", [])
        if not 10 <= len(questions) <= 40:
            errors.append(f"{path.name}: expected 10 to 40 questions, found {len(questions)}")
        answer_positions = Counter()
        kinds = Counter()
        diffs = Counter()
        for index, question in enumerate(questions, 1):
            total += 1
            label = f"{path.name} q{index}"
            qid = question.get("id")
            if not qid:
                errors.append(f"{label}: missing id")
            elif qid in seen_ids:
                errors.append(f"{label}: duplicate id {qid}")
            else:
                seen_ids.add(qid)
            if question.get("kind") in OTHER_KINDS:
                # Shapes: script/content/quiz-questions.mjs; code runs: script/validate-quiz.mjs.
                kinds[question.get("kind")] += 1
                continue
            options = question.get("options", [])
            if len(options) != 4:
                errors.append(f"{label}: expected 4 options, found {len(options)}")
            if len(set(options)) != len(options):
                errors.append(f"{label}: duplicate options")
            answer = question.get("answer")
            if not isinstance(answer, int) or not 0 <= answer < len(options):
                errors.append(f"{label}: bad answer index {answer!r}")
                continue
            answer_positions[answer] += 1
            if not question.get("explain"):
                errors.append(f"{label}: missing explain")
            kind = question.get("kind")
            if kind not in KINDS:
                errors.append(f"{label}: bad kind {kind!r}")
            kinds[kind] += 1
            diff = question.get("difficulty")
            if diff not in DIFFS:
                errors.append(f"{label}: bad difficulty {diff!r}")
            diffs[diff] += 1
            if kind == "predict-output":
                snippets = re.findall(r"<pre>(.*?)</pre>", question.get("q", ""), re.S)
                if not snippets:
                    errors.append(f"{label}: predict-output without <pre> snippet")
                    continue
                source = snippets[0]
                stdout, stderr = run_python(source)
                if stderr.strip() and "Error" in stderr:
                    got = stderr.strip().splitlines()[-1]
                else:
                    got = stdout.strip()
                declared = str(options[answer]).strip()
                norm = lambda s: re.sub(r"\s+", " ", s.replace("\\n", " ")).strip()
                if norm(got) != norm(declared):
                    errors.append(
                        f"{label}: real output {got!r} != correct option {declared!r}"
                    )
        if questions:
            if len(answer_positions) < 3:
                warnings.append(
                    f"{path.name}: answers cluster in {len(answer_positions)} positions "
                    f"({dict(answer_positions)})"
                )
            if kinds["predict-output"] < 3:
                warnings.append(
                    f"{path.name}: only {kinds['predict-output']} predict-output questions"
                )
            if kinds["spot-the-bug"] < 1:
                warnings.append(f"{path.name}: no spot-the-bug question")
    return total


def check_reference() -> int:
    all_ids: set[str] = set()
    docs = {}
    for category in CATEGORIES:
        path = ROOT / "reference" / f"{category}.json"
        if not path.exists():
            errors.append(f"missing reference file: reference/{category}.json")
            continue
        doc = json.loads(path.read_text(encoding="utf-8"))
        docs[category] = doc
        for entry in doc.get("entries", []):
            eid = entry.get("id")
            if not eid:
                errors.append(f"{category}: entry without id ({entry.get('name')})")
            elif eid in all_ids:
                errors.append(f"{category}: duplicate id {eid}")
            else:
                all_ids.add(eid)

    total = 0
    for category, doc in docs.items():
        if doc.get("category") != category:
            errors.append(f"{category}.json: category field mismatch")
        if not doc.get("label") or not doc.get("blurb"):
            errors.append(f"{category}.json: missing label/blurb")
        entries = doc.get("entries", [])
        names = [e.get("name", "") for e in entries]
        if names != sorted(names):
            warnings.append(f"{category}.json: entries not sorted by name")
        for entry in entries:
            total += 1
            label = f"{category}:{entry.get('id')}"
            for field in ("name", "signature", "summary", "description", "returns", "example"):
                if not entry.get(field):
                    errors.append(f"{label}: missing {field}")
            for rel in entry.get("related", []):
                if rel not in all_ids:
                    errors.append(f"{label}: related id {rel} does not exist")
            for suffix in ("", "2"):
                source = entry.get(f"example{suffix}")
                if not source:
                    continue
                stdout, stderr = run_python(source)
                if stderr.strip():
                    errors.append(
                        f"{label}: example{suffix} raised: {stderr.strip().splitlines()[-1]}"
                    )
                    continue
                declared = str(entry.get(f"output{suffix}", "")).strip()
                if stdout.strip() != declared:
                    errors.append(
                        f"{label}: example{suffix} printed {stdout.strip()!r} "
                        f"but output says {declared!r}"
                    )
    return total


def main() -> int:
    quiz_count = check_quizzes()
    ref_count = check_reference()
    print(f"checked {quiz_count} quiz questions and {ref_count} reference entries")
    for warning in warnings:
        print(f"WARN  {warning}")
    for error in errors:
        print(f"ERROR {error}")
    print(f"{len(errors)} errors, {len(warnings)} warnings")
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
