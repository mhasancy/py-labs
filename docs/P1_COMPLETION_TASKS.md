# P1 course structure and certificates tasks, 2026-11-07

Owner decisions (2026-11-07): ship machinery only (all 12 current modules stay in the legacy course, which keeps issuing; the three new courses are defined but unreleased until P8 to P10); allow test out with one placement attempt per 24 hours per course; keep the proposed course names.

- [x] Add the course registry (`content/courses.json`) and a validated `course` field on every module; publish `COURSES` in the bundle.
- [x] Course helpers: final target id per course (legacy keeps `all`), placement target id, course modules and lessons, final question pool per course.
- [x] Certificate queries take a course id: `issueCertificate(userId, courseId)`, `certificateForUser(userId, courseId)`; verification accepts every known course id including the legacy one.
- [x] Unlock helper on primary: prerequisite certificate, legacy certificate, or passed placement exam; enforced in `beginQuiz` and `submitExercise`.
- [x] Per-course final and placement in `beginQuiz`: course gate checks only that course's modules; unreleased courses refuse; placement limited to one attempt per 24 hours and never issues a certificate.
- [x] Update callers (final exam, certificate, course, dashboard pages) to the legacy course id without changing what learners see.
- [x] Tests: gating, bypass attempts, placement limit, legacy verification, per-course issuance.
- [x] Docs: THREE_COURSE_PLAN tick, CONTENT_AND_LEARNING_ENGINE certificate rule, AGENT_LOG entry, TESTING_EVIDENCE results.
- [x] Run typecheck, lint, test, test:security, test:integration, coverage check, docs:validate.
