# B. Atlas

Atlas makes the learning path the main visual. A numbered route connects the courses, while each stage states its prerequisite before a learner opens it. The light default, quiet rules and architectural spacing give the journey a clear beginning and direction. It is an original Codex concept alongside the existing agent gallery.

- [Home](home.html): split introduction and three-stage course path; expandable Intermediate and Advanced outlines; signed-in mission preview.
- [Lesson Lab](lab.html): compact numbered task roadmap, focused brief and stable editor/output panels; guest sign-in lock, task switching, draft retention, hints, sample success and mismatch states.
- [Comparison gallery](../index.html).

## Interaction review

Use **Preview signed in** on either page to switch the illustrative learner state. The state is kept in session storage when the browser permits it, including navigation between Home and Lab. The guest Lab hides the task brief and disables practice controls. **Dark theme** and **Light theme** change the token palette without changing layout.

In the signed-in Lab, select a task, edit the draft, open a hint and choose **Show sample result**. All output is predefined and explicitly labelled as a demonstration. It does not depend on the editor contents and grants no progress or XP. **Preview a mismatch** illustrates constructive feedback. Switching tasks retains drafts and prediction text in memory until the page is closed or refreshed. Six task kinds fit the first-program concept; a refactoring task is deliberately omitted because it is not useful at this stage.

## Design choices

- The course path is visible without scrolling a carousel or discovering hover states. Later courses explain what unlocks them.
- The Lab translates that path into a compact vertical roadmap. Selected controls have semantic pressed state as well as a visible tint.
- The homepage uses explicit stage numbering and module groups. It does not repeat an IDE shell or decorate the lesson with game currency.
- Native details controls keep exploration and hints keyboard accessible. Controls use visible focus and a minimum touch height. Layouts collapse for narrow screens.
- No animation dependency or custom keyframes. Native anchor scrolling is disabled under reduced motion; no pointer-following effect or scroll interception.
- Every colour references the parent token snapshot. Typography uses the existing rem scale and system fallbacks; no font download is required.

## Production mapping and boundaries

These are standalone design prototypes, not application routes. No Python runtime, authentication, quiz grading, XP, certificate issuance, account data or API calls are present. A production implementation would use the shared UI kit and the separate-origin runner, while maintaining the primary-authority prerequisite and assessment checks. The guest preview control is only a design review toggle, not an authentication design.

Course outlines, project examples and learner state are illustrative, drawn from the three-course plan. Completion and unlock counts are not invented. The current certificate prerequisite proposal is shown; any placement-exam alternative remains subject to the plan's separate decision.

Pattern references supplied by parent research: the [Framer education gallery](https://www.framer.com/marketplace/templates/categories/education/) for immediately scannable stage/outcome previews, and the [Motion example gallery](https://motion.dev/examples) for visible active-category selection. This concept adapts the hierarchy only. No third-party component, template code, imagery or library is copied or installed. Research provenance and visual QA are recorded in the parent Codex R1 documents.

## Review selectors

- Session toggle: `.session-toggle`; signed-in mission: `.mission`; guest lock: `.guest-lock`.
- Theme toggle: `.theme-toggle`; theme class: `html.dark`.
- Tasks: `[data-task]`; active task: `[data-task][aria-pressed="true"]`.
- Editor: `#editor`; sample result: `#sample-result`; mismatch: `#sample-mismatch`.
- Output: `#output`; status: `#feedback`; hint: `#hint`.

Executed validation results belong only in `docs/TESTING_EVIDENCE.md`. The parent session owns shared log insertion and browser QA.
