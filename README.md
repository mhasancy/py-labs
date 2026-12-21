# Screenshots for the UI consistency pull requests

Before and after screenshots referenced from the draft pull requests of the UI consistency work (see `docs/UI_CONSISTENCY_REVIEW_2026-12-21.md` on those branches). This branch has no shared history with `main` and is never merged; it only hosts the images so they do not enter the repository's history. Delete it once the pull requests are merged or closed.

Each folder is one pull request: `prN/before` is `main` 5fe48bd, `prN/after` is that pull request's branch, both from a local production build (`pnpm audit:ui:serve`) with reduced motion, at device pixel ratio 2.

`pr5` shows hover and keyboard focus, so its `before` is the part 4 branch (ab3611f), where the rest of the page already matches; the stills show each move's end state.

`pr6/before` is the part 5 branch (ce6917a); these three faults are on `main` too.
