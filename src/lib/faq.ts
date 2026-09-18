/**
 * Public FAQ pairs shown on /docs and mirrored as FAQPage structured data.
 *
 * Single-sourced on purpose: docs-client.tsx renders this list and
 * src/app/docs/page.tsx serializes the same entries for crawlers, so the
 * visible answers and the indexed answers cannot drift apart.
 */

export type FaqItem = { q: string; a: string };

export const FAQ_ITEMS: FaqItem[] = [
  {
    q: "Is PyLabs completely free?",
    a: "Yes! All 29 lessons, 290 quiz questions, 53 practice exercises, the Python playground, and certificate generation are 100% free with no paywalls or hidden subscriptions.",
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
    a: "You can read lessons and run code as a guest visitor. However, creating a free account allows you to save quiz scores, preserve exercise completions, build daily streaks, climb the leaderboard, and earn official certificates.",
  },
  {
    q: "Can I download or share my Python scripts?",
    a: "You can save scripts to your Drive, grant a named signed-in learner or the administrator access, and download files you are authorized to access. Shared Python opens read-only with Save a copy; files are not public links.",
  },
  {
    q: "What should I do if I forget my password?",
    a: "Visit the Forgot Password page (/forgot). If you linked Google, a phone number, or answered security questions, you can reset it immediately. If not, you can request supervised admin recovery.",
  },
  {
    q: "Can I use PyLabs on mobile phones and tablets?",
    a: "Yes! PyLabs is fully responsive across mobile phones, tablets, and desktops. Tap targets meet 44px touch standards, multi-column tables scroll horizontally without breaking screen layouts, bottom activity bars automatically clear phone gesture indicators, and typography can be zoomed globally or per-page.",
  },
];
