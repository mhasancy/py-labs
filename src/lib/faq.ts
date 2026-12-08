/**
 * Public FAQ pairs shown on /docs and mirrored as FAQPage structured data.
 *
 * Single-sourced on purpose: src/app/docs/page.tsx passes this list to
 * guide-client.tsx and serializes the same entries for crawlers, so the
 * visible answers and the indexed answers cannot drift apart. Counts come
 * from the generated content bundle, so they follow the curriculum. Server
 * only: the client component receives the list as a prop.
 */
import { COURSES, STATS } from "@/content";

export type FaqItem = { q: string; a: string };

export const FAQ_ITEMS: FaqItem[] = [
  {
    q: "Is PyLabs completely free?",
    a: `Yes. All ${COURSES.length} courses (${STATS.modules} modules and ${STATS.lessons} lessons), ${STATS.questions} quiz questions, ${STATS.labTasks} Lab tasks, the Python playground and course certificates are free, with no paywalls or subscriptions.`,
  },
  {
    q: "Do I need to install Python on my computer?",
    a: "No. PyLabs executes Python directly in your web browser via Pyodide WebAssembly. You can write and run code on Windows, macOS, Linux, Chromebooks, and even mobile devices.",
  },
  {
    q: "What are the requirements for choosing a username?",
    a: "Your username serves as your unique login ID across PyLabs. It must be between 4 and 15 characters long, start with a letter, and contain only lowercase letters, digits, dots, hyphens, and underscores (e.g., alex.dev, py_coder, ada-1).",
  },
  {
    q: "Can I save my progress without creating an account?",
    a: "As a guest you can read lessons, run worked examples, use the playground and check lesson-quiz answers, but nothing is saved and nothing earns XP. A free account is needed for coding practice (lesson Labs, module labs and the practice hub), saved quiz and exam results, XP, season leaderboards, Drive files and certificates.",
  },
  {
    q: "How do XP and seasons work?",
    a: "XP comes only from completed lessons and server-graded quizzes and exams. Lab tasks, streaks and achievements earn 0 XP, and there are no penalties. Seasons are fixed four-month UTC periods (January to April, May to August, September to December). Each course has its own season leaderboard, and when a season closes the top 3, top 10 and top 10% of each course board earn a badge. Lifetime XP and your level never reset.",
  },
  {
    q: "Can I skip a course I already know?",
    a: "Yes. Every course is open from the start, so you can begin wherever you like. Each course builds on the one before it; its placement exam is an optional skill check and earns no XP.",
  },
  {
    q: "Can I download or share my Python scripts?",
    a: "You can save scripts to your Drive, grant a named signed-in learner or the administrator access, and download files you are authorized to access. Shared Python opens read-only with Save a copy; files are not public links.",
  },
  {
    q: "What should I do if I forget my password?",
    a: "Visit the Forgot Password page (/forgot). If you linked Google or saved two security questions, you can reset it yourself. Phone recovery is paused. If not, you can request supervised admin recovery.",
  },
  {
    q: "Can I use PyLabs on mobile phones and tablets?",
    a: "Yes. PyLabs is responsive across mobile phones, tablets, and desktops. Tap targets meet 44px touch standards, wide tables scroll horizontally without breaking the layout, bottom bars clear phone gesture indicators, and text size can be changed for every page or one page.",
  },
];
