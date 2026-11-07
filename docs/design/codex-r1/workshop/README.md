# C. Workshop

Project-first Python learning: the first visual is a useful artifact, a small expense receipt, rather than a terminal or a progress dashboard. The course shelf makes the prerequisite sequence legible without turning it into a game. The Lab treats code as a workbench with a brief, seven task types and room to experiment.

- [Home](home.html): project preview, course sequence, expandable project descriptions, guest and signed-in mission preview.
- [Lesson Lab](lab.html): guest lock, explicit signed-in design preview, seven selectable tasks, retained in-page task drafts, hints and sample feedback.
- Both pages offer light and dark themes. All colors reference the parent token snapshot, with no new token values.

## Design decisions

The receipt is original HTML and CSS, not third-party art. Its restrained typography carries the project-first identity without external fonts, images, libraries or icon packs. Filled primary actions indicate what to do next. Course restrictions are visible text, not hover-only tooltips. The compact course shelf leaves room for project context.

Lab tasks use native buttons with pressed state. The editor is an explicitly labelled textarea with ordinary Tab navigation; no keyboard trap or simulated CodeMirror is introduced. Sample feedback changes text inside a reserved output area. Editor dimensions do not animate. Tasks preserve drafts during the page session. Every nonessential motion is disabled under reduced-motion preference; the prototype only uses native smooth anchor scrolling.

## Production mapping and boundaries

This is an R1 clickable direction, not a deployed app or completed R2-R7 work. Learner mode is a local design preview; it cannot authenticate, unlock a course or persist progress. The disabled guest editor represents the required Lab sign-in boundary. Real authorization belongs on primary in the existing server actions.

The sample feedback button never evaluates Python, reads the edited code as a grade, or awards XP. A production Lab must use the independently hosted runner and existing run/input/stop ownership. Its controls must retain the same stable editor and terminal layout. Real hints, trace tables and prediction fields need the later Lab engine work; these screens illustrate their task briefs only.

The course names and prerequisite hierarchy follow THREE_COURSE_PLAN.md. Placement remains subject to the owner's pending policy decision. The sample project is a planned Practical Python project, not a claim that Foundations learners have unlocked it. The page contains no real learner records or metrics.

No component code was copied. The direction uses original layout work and existing PyLabs tokens. Parent R1 research records external inspiration and source/licence checks separately. Browser verification and executed results belong in the shared TESTING_EVIDENCE.md addendum, integrated by the parent agent.
