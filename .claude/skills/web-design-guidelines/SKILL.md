---
name: web-design-guidelines
description: Review UI code for Web Interface Guidelines compliance. Use when asked to "review my UI", "check accessibility", "audit design", "review UX", or "check my site against best practices".
metadata:
  author: vercel
  version: "1.0.0"
  argument-hint: <file-or-pattern>
---

# Web Interface Guidelines

Review files for compliance with Web Interface Guidelines.

## How It Works

1. Read the pinned guidelines in `guidelines.md` (next to this file)
2. Read the specified files (or prompt user for files/pattern)
3. Check against all rules in the guidelines
4. Output findings in the terse `file:line` format

## Guidelines Source

`guidelines.md` is a local snapshot (fetched 2026-11-06) of
`https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md`.
Do NOT fetch it from the network at review time: this project pins reviewed
third-party instructions. To update, fetch it manually, review the diff, and replace the file.
`guidelines.md` contains all rules and the output format; treat its `$ARGUMENTS` as the files given.

## Usage

When a user provides a file or pattern argument:
1. Read `guidelines.md`
2. Read the specified files
3. Apply all rules from `guidelines.md`
4. Output findings using the format specified in `guidelines.md`

If no files specified, ask the user which files to review.
