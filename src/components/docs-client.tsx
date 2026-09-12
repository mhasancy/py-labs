"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  Code2,
  GraduationCap,
  HardDrive,
  HelpCircle,
  Keyboard,
  Layers,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import { Badge, Button, ButtonLink, Card, Progress } from "@/components/ui";
import { useXpTimer } from "@/hooks/use-xp-timer";
import { submitTimerCompletion } from "@/app/actions/timer";
import { XpTimerBanner } from "@/components/xp-timer-banner";
import { emitXpToast } from "@/components/xp-toast";

type DocSection = {
  id: string;
  title: string;
  icon: React.ElementType;
  badge: string;
  description: string;
  content: React.ReactNode;
};

export function DocsClient({ signedIn = false }: { signedIn?: boolean }) {
  const [search, setSearch] = useState("");
  const [expandedFaq, setExpandedFaq] = useState<string | null>(null);
  const [xpNotice, setXpNotice] = useState<number | null>(null);

  const {
    formattedActive,
    formattedRequired,
    progressPercent,
    isCompleted,
    isPaused,
    pauseReason,
  } = useXpTimer({
    feature: "docs",
    requiredSeconds: 900, // 15 minutes
    resetOnReload: true,
    onComplete: async (secs) => {
      if (!signedIn) return;
      try {
        const result = await submitTimerCompletion("docs", secs);
        if (result.ok && result.xpAwarded > 0) {
          setXpNotice(result.xpAwarded);
          emitXpToast(result.xpAwarded, "Docs study time completed");
          window.setTimeout(() => setXpNotice(null), 4000);
        }
      } catch {
        // Silently handle network errors
      }
    },
  });

  const toggleFaq = (id: string) => {
    setExpandedFaq((prev) => (prev === id ? null : id));
  };

  const sections: DocSection[] = useMemo(
    () => [
      {
        id: "getting-started",
        title: "1. Getting Started & Account Creation",
        icon: Sparkles,
        badge: "Basics",
        description:
          "Learn how PyLabs works, how to create an ID without mandatory email, and how to configure your profile.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-fg">
            <p>
              PyLabs is a modern, interactive platform designed to teach Python by
              actually writing and running code directly in your browser. No
              installation, complex terminal setups, or compilers are required.
            </p>
            <div className="grid gap-3 sm:grid-cols-2 pt-2">
              <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4">
                <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                  <span className="flex size-6 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                    1
                  </span>
                  Username-First Account
                </h4>
                <p className="mt-1.5 text-xs text-muted-fg">
                  You can register with just a unique username (4–15 characters:
                  lowercase letters, digits, dots, hyphens and underscores,
                  starting with a letter) and a password. An email address is
                  entirely optional, putting your privacy and simplicity first.
                </p>
              </div>
              <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4">
                <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                  <span className="flex size-6 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                    2
                  </span>
                  Personalized Learning Profile
                </h4>
                <p className="mt-1.5 text-xs text-muted-fg">
                  Set your display name, optional school/institution, daily lesson
                  targets, and manage multiple recovery methods in your{" "}
                  <Link href="/account" className="text-primary hover:underline">
                    Account Settings
                  </Link>
                  .
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-xs">
              <strong className="font-semibold text-fg">Tip:</strong> Google Sign-In
              is also available at the bottom of the sign-in and registration forms as a
              convenient one-click option. You can also link Google OAuth to your username
              at any time from Account Settings.
            </div>
          </div>
        ),
      },
      {
        id: "curriculum-lessons",
        title: "2. Curriculum & Interactive Lessons",
        icon: BookOpen,
        badge: "Course",
        description:
          "Explore the 6 structured modules, 29 in-depth lessons, and client-side Python execution engine.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-fg">
            <p>
              The course takes you from foundational syntax all the way to
              object-oriented architecture and practical standard library usage:
            </p>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {[
                { mod: "Module 1", name: "Python Fundamentals", lessons: "Lessons 1–5" },
                { mod: "Module 2", name: "Control Flow & Logic", lessons: "Lessons 6–10" },
                { mod: "Module 3", name: "Data Collections", lessons: "Lessons 11–15" },
                { mod: "Module 4", name: "Functions & Scope", lessons: "Lessons 16–20" },
                { mod: "Module 5", name: "Object-Oriented Programming", lessons: "Lessons 21–25" },
                { mod: "Module 6", name: "Ecosystem & File I/O", lessons: "Lessons 26–29" },
              ].map((m) => (
                <div
                  key={m.mod}
                  className="rounded-lg border border-border/70 bg-card p-3 shadow-xs"
                >
                  <span className="text-[10px] font-bold tracking-wider text-primary uppercase">
                    {m.mod}
                  </span>
                  <h5 className="mt-0.5 text-xs font-semibold text-fg">{m.name}</h5>
                  <p className="text-[11px] text-muted-fg">{m.lessons}</p>
                </div>
              ))}
            </div>
            <div className="space-y-2 pt-2">
              <h4 className="font-semibold text-fg text-sm">Client-Side WebAssembly Execution</h4>
              <p>
                Every code editor runs on <strong>Pyodide (Python compiled to WebAssembly)</strong>.
                When you press Run, Python executes in a disposable browser worker on a separate
                execution origin. Use Stop to end a run. Submitting practice or saving a file sends
                that work to PyLabs; running code alone does not save it. Startup, execution time
                and available memory depend on your device.
              </p>
            </div>
          </div>
        ),
      },
      {
        id: "playground",
        title: "3. In-Browser Python Playground & Cloud Save",
        icon: Play,
        badge: "Playground",
        description:
          "Write any script, adjust font size, auto-save to PyLabs Drive, and resize code/output panes.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-fg">
            <p>
              The{" "}
              <Link href="/playground" className="text-primary hover:underline font-medium">
                Python Playground
              </Link>{" "}
              is a full-featured online workspace where you can prototype scripts, test
              algorithms, and experiment with Python standard libraries freely.
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-muted-fg">
              <li>
                <strong className="text-fg">Cloud File Saving:</strong> Signed-in learners can click{" "}
                <kbd className="rounded border border-border bg-bg-subtle px-1.5 py-0.5 font-mono text-[11px]">Save</kbd>{" "}
                to store scripts directly into PyLabs Drive.
              </li>
              <li>
                <strong className="text-fg">Autosave Mode:</strong> Toggle Autosave to automatically
                save after a 1.5-second pause in typing. Saves still use your upload budget;
                check the save status and keep a local copy of important work.
              </li>
              <li>
                <strong className="text-fg">Duplicate Resolution:</strong> When saving a file with an
                existing name, choose an explicit version-checked overwrite or Save a copy with
                a new name. If another save changed the version, reload or save a separate copy.
              </li>
              <li>
                <strong className="text-fg">Interactive input():</strong> When your script calls{" "}
                <code>input()</code>, the output console presents an interactive prompt to enter data.
              </li>
              <li>
                <strong className="text-fg">Customizable Workspace:</strong> Use{" "}
                <kbd className="rounded border border-border bg-bg-subtle px-1.5 py-0.5 font-mono text-[11px]">- 14px +</kbd>{" "}
                to scale font size, and drag the central divider to your preferred split ratio.
              </li>
            </ul>
          </div>
        ),
      },
      {
        id: "quizzes-exams-certificates",
        title: "4. Quizzes, Exams & Verifiable Certificates",
        icon: GraduationCap,
        badge: "Credentials",
        description:
          "Test your knowledge with 290 quiz questions, complete module exams, and earn your official certificate.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-fg">
            <p>
              Reinforce what you learn through multiple assessment layers designed to build
              unshakeable confidence:
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4">
                <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-good" />
                  Lesson Quizzes
                </h4>
                <p className="mt-1 text-xs text-muted-fg">
                  Each of the 29 lessons features 10 targeted multiple-choice questions. Quizzes are{" "}
                  <strong>gated behind full lesson completion</strong> (active study time met + marked complete).
                  Attempts have a running <strong>dynamic countdown timer</strong> (1 minute per question) and
                  auto-submit when time expires. Scoring: <strong className="text-good">+2 XP</strong> correct,{" "}
                  <strong className="text-bad">-2 XP</strong> incorrect, and{" "}
                  <strong className="text-primary">+10 XP</strong> spotless bonus.
                </p>
              </div>
              <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4">
                <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                  <GraduationCap size={16} className="text-primary" />
                  Official Certificate &amp; Final Exam
                </h4>
                <p className="mt-1 text-xs text-muted-fg">
                  Complete every required lesson and score at least 80% on the server-scored final
                  exam (50 questions, 50 min timer) to earn <strong>+50 XP</strong> and receive your verifiable
                  certificate with your name, issue date, and unique cryptographically secure verification ID.
                </p>
              </div>
            </div>
            <p className="text-xs">
              Review your earned awards and check pending certificates on your{" "}
              <Link href="/certificate" className="text-primary hover:underline font-medium">
                Certificate Portal
              </Link>
              , or access it directly from your learner profile menu in the navigation bar.
            </p>
          </div>
        ),
      },
      {
        id: "drive-storage",
        title: "5. PyLabs Cloud Drive & File Sharing",
        icon: HardDrive,
        badge: "Storage",
        description:
          "Upload supported project files, grant specific recipients access, and open scripts in Playground.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-fg">
            <p>
              PyLabs includes a private, encrypted Cloud Drive powered by Cloudflare R2:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-muted-fg">
              <li>
                <strong className="text-fg">File Storage:</strong> Store scripts, text notes, JSON
                datasets and supported reference files up to 10 MiB per file, within your 100 MiB
                retained-storage allowance. Pending uploads and files awaiting deletion still count.
              </li>
              <li>
                <strong className="text-fg">Open in Playground:</strong> Any saved <code>.py</code> file
                in your Drive can be opened directly into the Playground editor with a single click.
              </li>
              <li>
                <strong className="text-fg">Secure Sharing:</strong> Grant access to a named learner
                or explicitly share with the administrator. Recipients must sign in. Shared Python
                opens read-only; Save a copy keeps their changes in their own Drive.
              </li>
              <li>
                <strong className="text-fg">Full Ownership:</strong> You have complete control over
                your files; download or delete them from Drive. Deletion removes access immediately
                and queues stored bytes for cleanup. Account Settings also offers learner account deletion.
              </li>
            </ul>
          </div>
        ),
      },
      {
        id: "practice-flashcards",
        title: "6. Practice Exercises, Worked Examples & Flashcards",
        icon: Layers,
        badge: "Practice",
        description:
          "Work through 53 coding challenges, run modified worked examples, and review flashcards.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-fg">
            <p>
              Mastery comes from hands-on repetition. PyLabs provides three specialized training
              modes:
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs">
                <h4 className="font-semibold text-fg text-sm flex items-center gap-1.5">
                  <Code2 size={16} className="text-primary" />
                  53 Practice Exercises
                </h4>
                <p className="mt-1.5 text-xs text-muted-fg">
                  Solve coding challenges directly in your browser. Earn <strong>5 / 10 / 15 / 20 XP</strong>{" "}
                  based on difficulty. Each hint deducts 10% of base XP (min 1 XP). Viewing the solution zeroes out the reward.
                </p>
              </div>
              <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs">
                <h4 className="font-semibold text-fg text-sm flex items-center gap-1.5">
                  <Sparkles size={16} className="text-primary" />
                  Worked Examples
                </h4>
                <p className="mt-1.5 text-xs text-muted-fg">
                  Every lesson features an interactive worked example. Modify the starter code and run it to produce
                  valid, different output to earn <strong>+2 XP</strong>.
                </p>
              </div>
              <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs">
                <h4 className="font-semibold text-fg text-sm flex items-center gap-1.5">
                  <Zap size={16} className="text-warn" />
                  Spaced Repetition Flashcards
                </h4>
                <p className="mt-1.5 text-xs text-muted-fg">
                  Active recall cards covering built-in methods, slice syntax, and data structures.
                  Review due cards to cement long-term memory retention.
                </p>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "xp-leaderboard",
        title: "7. XP Scoring, Streaks & Public Leaderboard",
        icon: Trophy,
        badge: "Gamification",
        description:
          "Earn XP across study time, exercises, quizzes, and exploration. View full mechanics on the XP Tracker.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-fg">
            <p>
              PyLabs features a unified XP architecture where every action is rewarded transparently.
              Explore your personal breakdown on the{" "}
              <Link href="/xp" className="text-primary hover:underline font-semibold">
                XP System &amp; Tracker page
              </Link>
              .
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-border/80 rounded-lg overflow-hidden">
                <thead className="bg-bg-subtle text-muted-fg">
                  <tr>
                    <th className="p-2.5 font-medium">Category</th>
                    <th className="p-2.5 font-medium">Reward / Formula</th>
                    <th className="p-2.5 font-medium">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  <tr>
                    <td className="p-2.5 font-medium text-fg">Lesson Completion</td>
                    <td className="p-2.5 font-bold text-primary">+1 XP per minute</td>
                    <td className="p-2.5 text-muted-fg">Active study timer required before marking complete</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-medium text-fg">Cheat Sheet Study</td>
                    <td className="p-2.5 font-bold text-primary">+5 XP</td>
                    <td className="p-2.5 text-muted-fg">Requires 5 minutes active study time</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-medium text-fg">Docs Study Time</td>
                    <td className="p-2.5 font-bold text-primary">+15 XP</td>
                    <td className="p-2.5 text-muted-fg">Requires 15 minutes active study time</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-medium text-fg">Coding Practice</td>
                    <td className="p-2.5 font-bold text-primary">+5 to +20 XP</td>
                    <td className="p-2.5 text-muted-fg">Tiered by difficulty: 5, 10, 15, or 20 XP</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-medium text-fg">Worked Examples</td>
                    <td className="p-2.5 font-bold text-primary">+2 XP</td>
                    <td className="p-2.5 text-muted-fg">Meaningfully modified code with fresh output</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-medium text-fg">Quiz Answers</td>
                    <td className="p-2.5 font-bold text-primary">+2 XP / -2 XP</td>
                    <td className="p-2.5 text-muted-fg">+2 per correct, -2 per incorrect, +10 perfect bonus</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-medium text-fg">Account Security</td>
                    <td className="p-2.5 font-bold text-good">+10 XP each</td>
                    <td className="p-2.5 text-muted-fg">Security questions, Google linking, phone verification</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-medium text-fg">Meaningful Name</td>
                    <td className="p-2.5 font-bold text-good">+20 XP / -20 XP</td>
                    <td className="p-2.5 text-muted-fg">+20 XP for real name (&quot;First Last&quot;), -20 XP if removed</td>
                  </tr>
                  <tr>
                    <td className="p-2.5 font-medium text-fg">Exploration Rewards</td>
                    <td className="p-2.5 font-bold text-primary">+5 XP each</td>
                    <td className="p-2.5 text-muted-fg">First bookmark, /bookmarks visit, /xp visit, notes, goals</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-3.5 text-xs space-y-1">
              <p className="font-semibold text-fg">Leaderboard Ranking Rule:</p>
              <p className="text-muted-fg">
                To keep rankings active and spam-free, learners must have <strong>more than 0 XP</strong>{" "}
                to appear on the{" "}
                <Link href="/leaderboard" className="text-primary hover:underline">
                  Public Leaderboard
                </Link>
                . Any account with 0 XP is excluded until they complete their first activity.
              </p>
            </div>
          </div>
        ),
      },
      {
        id: "security-recovery",
        title: "8. Account Security & Recovery Methods",
        icon: ShieldCheck,
        badge: "Security",
        description:
          "Explore our 3-tier recovery options, security questions, phone OTP, and Google linking.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-fg">
            <p>
              Because PyLabs doesn&apos;t force you to provide an email during signup, we offer three
              independent, secure recovery channels in your{" "}
              <Link href="/account" className="text-primary hover:underline font-medium">
                Account Settings
              </Link>
              :
            </p>
            <div className="space-y-2 text-xs">
              <div className="rounded-lg border border-border/80 bg-card p-3">
                <strong className="font-semibold text-fg">1. Security Questions (+10 XP):</strong> Set up
                encrypted answers to security questions you choose. Answers are hashed for security.
              </div>
              <div className="rounded-lg border border-border/80 bg-card p-3">
                <strong className="font-semibold text-fg">2. Verified Phone Number (+10 XP):</strong> Link an
                optional phone number to receive instant SMS verification codes for password resets.
              </div>
              <div className="rounded-lg border border-border/80 bg-card p-3">
                <strong className="font-semibold text-fg">3. Google Account Linking (+10 XP):</strong> Attach
                your verified Google identity to enable convenient one-click sign-in and recovery.
              </div>
              <div className="rounded-lg border border-border/80 bg-card p-3">
                <strong className="font-semibold text-fg">4. Supervised Admin Recovery:</strong> If you
                ever lose access without automated recovery configured, you can submit a supervised reset
                request directly to platform administrators.
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "shortcuts-tips",
        title: "9. Pro Tips & Keyboard Shortcuts",
        icon: Keyboard,
        badge: "Shortcuts",
        description:
          "Boost your learning speed with keyboard navigation and editor commands.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-fg">
            <p>Use these keyboard shortcuts inside any PyLabs code editor:</p>
            <div className="grid gap-2 sm:grid-cols-2 text-xs">
              <div className="flex items-center justify-between rounded-lg border border-border/80 bg-bg-subtle/60 px-3 py-2">
                <span className="text-fg font-medium">Run Code</span>
                <kbd className="rounded border border-border bg-card px-2 py-0.5 font-mono font-bold text-fg">
                  Ctrl + Enter
                </kbd>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border/80 bg-bg-subtle/60 px-3 py-2">
                <span className="text-fg font-medium">Run Code (macOS)</span>
                <kbd className="rounded border border-border bg-card px-2 py-0.5 font-mono font-bold text-fg">
                  Cmd + Enter
                </kbd>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border/80 bg-bg-subtle/60 px-3 py-2">
                <span className="text-fg font-medium">Auto-Indent / Tab</span>
                <kbd className="rounded border border-border bg-card px-2 py-0.5 font-mono font-bold text-fg">
                  Tab
                </kbd>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border/80 bg-bg-subtle/60 px-3 py-2">
                <span className="text-fg font-medium">Comment Line</span>
                <kbd className="rounded border border-border bg-card px-2 py-0.5 font-mono font-bold text-fg">
                  Ctrl + /
                </kbd>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "faq",
        title: "10. Frequently Asked Questions (FAQ)",
        icon: HelpCircle,
        badge: "FAQ",
        description: "Answers to the most common questions about PyLabs and Python learning.",
        content: (
          <div className="space-y-3">
            {[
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
            ].map((faq, index) => {
              const isOpen = expandedFaq === `faq-${index}`;
              return (
                <div
                  key={index}
                  className="rounded-xl border border-border/80 bg-card overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(`faq-${index}`)}
                    className="flex w-full items-center justify-between p-4 text-left font-semibold text-sm text-fg hover:bg-bg-subtle/50 transition-colors"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      size={16}
                      className={`shrink-0 text-muted-fg transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen ? (
                    <div className="border-t border-border/60 p-4 pt-3 text-xs leading-relaxed text-muted-fg bg-bg-subtle/30">
                      {faq.a}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ),
      },
    ],
    [expandedFaq],
  );

  const filteredSections = useMemo(() => {
    if (!search.trim()) return sections;
    const q = search.toLowerCase();
    return sections.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.badge.toLowerCase().includes(q),
    );
  }, [sections, search]);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="space-y-3" data-testid="docs-study-timer">
        <XpTimerBanner isPaused={isPaused} reason={pauseReason} />
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 text-sm">
          <div className="flex items-center gap-2">
            <Clock size={16} className={isPaused ? "text-warn" : "text-primary"} />
            <span className="font-medium text-fg">Active Study Timer</span>
            <Badge tone={isCompleted ? "good" : "neutral"} className="text-xs">
              {isCompleted ? "15m target reached" : `${formattedActive} / ${formattedRequired}`}
            </Badge>
            {isPaused && (
              <Badge tone="warn" className="text-xs">Paused</Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            {xpNotice ? (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1 rounded-full bg-good/20 px-2 py-0.5 text-xs font-semibold text-good animate-in fade-in"
              >
                <Sparkles size={12} /> +{xpNotice} XP earned!
              </span>
            ) : (
              <span className="text-xs text-muted-fg">
                {signedIn ? "+15 XP for 15 min active study" : "Sign in to earn +15 XP"}
              </span>
            )}
          </div>
        </div>
        <Progress value={progressPercent} label="Docs study progress" />
      </div>

      {/* Hero Header */}
      <header className="rounded-3xl border border-border/80 bg-gradient-to-b from-card to-bg-subtle/40 p-6 sm:p-10 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="primary" className="px-3 py-1 font-semibold text-xs">
            <BookOpen size={13} className="mr-1 inline" /> Platform Documentation
          </Badge>
          <span className="text-xs text-muted-fg">Complete User Guide</span>
        </div>

        <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight text-fg">
          Learn Everything You Can Do on <span className="text-primary">PyLabs</span>
        </h1>
        <p className="mt-2.5 max-w-3xl text-sm sm:text-base leading-relaxed text-muted-fg">
          Your comprehensive handbook for interactive Python learning, the in-browser
          playground, cloud drive saving, coding practice, verifiable certificates, and
          platform features.
        </p>

        {/* Quick Search */}
        <div className="relative mt-6 max-w-lg">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-fg"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documentation (e.g. playground, certificate, streaks)..."
            className="h-11 w-full rounded-xl border border-border bg-card/80 pl-10 pr-4 text-base text-fg shadow-xs backdrop-blur-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 md:text-sm"
          />
        </div>

        {/* Quick Navigation Pills */}
        <div className="mt-6 flex flex-wrap gap-2 pt-2 border-t border-border/60 text-xs">
          <span className="text-muted-fg font-medium py-1">Quick Jump:</span>
          {sections.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="rounded-lg border border-border/70 bg-card px-2.5 py-1 font-medium text-fg/80 hover:border-primary/40 hover:text-primary transition-colors"
            >
              {s.badge}
            </a>
          ))}
        </div>
      </header>

      {/* Main Content Sections */}
      <div className="space-y-6">
        {filteredSections.length > 0 ? (
          filteredSections.map((sec) => {
            const Icon = sec.icon;
            return (
              <section
                key={sec.id}
                id={sec.id}
                className="scroll-mt-24 rounded-2xl border border-border/80 bg-card p-5 sm:p-8 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon size={20} />
                    </div>
                    <div>
                      <h2 className="text-lg sm:text-xl font-bold text-fg">
                        {sec.title}
                      </h2>
                      <p className="text-xs text-muted-fg mt-0.5">
                        {sec.description}
                      </p>
                    </div>
                  </div>
                  <Badge tone="neutral" className="text-xs font-semibold">
                    {sec.badge}
                  </Badge>
                </div>

                <div className="mt-5">{sec.content}</div>
              </section>
            );
          })
        ) : (
          <Card className="p-12 text-center">
            <HelpCircle size={32} className="mx-auto text-muted-fg/40" />
            <h3 className="mt-3 text-base font-semibold text-fg">
              No documentation sections found
            </h3>
            <p className="mt-1 text-xs text-muted-fg">
              Try searching for something else, like &quot;playground&quot;, &quot;saving&quot;, or &quot;certificate&quot;.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSearch("")}
              className="mt-4"
            >
              Clear search filter
            </Button>
          </Card>
        )}
      </div>

      {/* Call to Action Footer */}
      <Card className="p-6 sm:p-8 bg-gradient-to-r from-primary/10 via-card to-primary/5 text-center">
        <h3 className="text-lg font-bold text-fg">Ready to start coding?</h3>
        <p className="mt-1 text-xs sm:text-sm text-muted-fg max-w-xl mx-auto">
          Jump into lesson one or open the playground right now to test out your Python skills.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <ButtonLink href="/course" variant="primary">
            Start Learning Course →
          </ButtonLink>
          <ButtonLink href="/playground" variant="outline">
            Open Python Playground
          </ButtonLink>
        </div>
      </Card>
    </div>
  );
}
