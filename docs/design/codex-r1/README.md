# Codex R1 comparison set

Open [index.html](index.html) in a browser. The previews are self-contained and work from local files; no installation or app server is needed. The gallery also links to the unchanged earlier agent gallery.

Three independently authored directions each include Home and lesson Lab: [Studio](studio/README.md), [Atlas](atlas/README.md), [Workshop](workshop/README.md). Use the preview controls to inspect signed-in missions, task selection, hints and sample feedback. No Python runs and no real progress is saved.

- [Direction comparison and handoff](directions.md)
- [Research moodboard](moodboard.md)
- [Sources and rights](SOURCES.md)
- [Executed evidence](../../TESTING_EVIDENCE.md#addendum-2026-11-07-codex-r1-comparison)

Review utilities, from the worktree root:

```powershell
node.exe docs/design/codex-r1/inspect.cjs
node.exe docs/design/codex-r1/verify.cjs
```

The browser check uses the installed Edge channel, starts an ephemeral loopback server restricted to documentation files, and closes it on completion. It regenerates only this gallery's screenshots. `capture-references.cjs` separately visits four public research URLs to refresh attributed reference captures. No command starts or changes the production application.
