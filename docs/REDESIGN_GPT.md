# PyLabs redesign

Software for people learning Python in the browser.

- [x] Inventory the current routes, design tokens, existing runner and responsive shell.
- [x] Design and build the public homepage around a working Python interaction and the course catalog.
- [x] Carry the visual system through the public and signed-in learning experience.
- [x] Fix the browser findings in editor input, keyboard labels, contrast, touch targets and startup layout.
- [x] Use a block container for reference return text that includes lists.
- [x] Make long flashcard code reachable by keyboard so it can scroll horizontally.
- [x] Verify interaction, reduced motion, keyboard access and mobile layouts. Run the project checks and record the open findings.
- [x] Record verification and the session handoff.

## Direction

The homepage puts the existing forest and lime palette, Outfit and DM Mono around a centered editor. The primary action opens the next lesson. The first screen lets visitors edit and run the same kind of example they will find in a lesson, using the existing isolated Python runtime. The reader can follow a four-step debugging walkthrough by scrolling or selecting a step, then try a sample quiz. A catalog of released courses and a compact learning toolkit connect the homepage to the rest of PyLabs.

The shared shell and page headers carry the same typography, borders and surfaces across public tools and signed-in pages. The display size is reserved for the homepage headline. The existing motion preference controls the entrance and scroll effects. Interactive examples continue to work with that preference enabled.

The checks, measurements and outstanding gate findings are in [Testing evidence](TESTING_EVIDENCE.md#addendum-2026-11-28-pylabs-redesign).
