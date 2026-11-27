# Browser editor assets

CodeMirror **5.65.16** is vendored under `public/codemirror/5.65.16/`. The six runtime assets and MIT license retain their upstream content. Their source URLs, byte sizes and SHA-256 hashes are recorded in `public/codemirror/manifest.json`.

The previous runtime fetched the editor stylesheet from jsDelivr, which the strict application CSP correctly blocked. `src/lib/editor.ts` now loads all editor assets from the application origin; no new script/style origin exception is required. The loader waits for stylesheet completion, times out each asset after 15 seconds, removes failed elements and clears rejected loader promises so a later attempt can retry.

Run:

```sh
node script/verify-editor-assets.mjs
node script/verify-assessment-boundary.mjs
```

The first command checks the fixed asset allowlist, pinned source locations, hashes, sizes and license. It uses no network. Updating the editor requires an intentional version/source/manifest/verifier change, dependency review and production CSP/browser regression testing. These files are third-party source, not application-authored code; retain the MIT license when redistributing.

The second command checks that a client component cannot pull in the full curriculum through runtime TypeScript imports. Type-only imports are erased and Next Server Action imports stop at their server boundary. Public guest quiz/flashcard payloads intentionally contain the educational content they display; this guard prevents an accidental full-bank JavaScript bundle, not access to openly published course material.

Browser regression checks should open a lesson/playground under production CSP, confirm a styled `.CodeMirror` editor, capture any `securitypolicyviolation` events, and verify that Tab can leave the editor. Python execution must still use the separate isolated runner.
