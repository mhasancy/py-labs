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
  Type,
  MessageSquare,
  Lightbulb,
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
    requiredSeconds: 600, // 10 minutes
    resetOnReload: true,
    enabled: signedIn,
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
              is a full in-browser IDE for running Python code, testing algorithms, and saving scripts to your personal cloud drive.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                    <HardDrive size={16} className="text-primary" />
                    Cloud Saving &amp; Autosave
                  </h4>
                  <Badge tone="good" className="text-[10px]">Cloud Sync</Badge>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  Click <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] text-fg">Save</kbd> to store scripts into PyLabs Drive. Toggle <strong>Autosave</strong> to automatically back up your code after a 1.5-second typing pause.
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                    <ShieldCheck size={16} className="text-primary" />
                    Conflict &amp; Duplicate Protection
                  </h4>
                  <Badge tone="neutral" className="text-[10px]">Version Safe</Badge>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  When saving an existing file, choose to overwrite with optimistic version checking or click <strong>Save a copy</strong> to create a new script branch without losing changes.
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                    <Keyboard size={16} className="text-primary" />
                    Interactive Console (input)
                  </h4>
                  <Badge tone="neutral" className="text-[10px]">Live I/O</Badge>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  When your code calls <code>input(&quot;prompt&quot;)</code>, the terminal pauses execution and opens a responsive input prompt to accept user keystrokes in real time.
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                    <Code2 size={16} className="text-primary" />
                    Customizable Editor
                  </h4>
                  <Badge tone="neutral" className="text-[10px]">UI Controls</Badge>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  Scale editor typography with <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] text-fg">- 14px +</kbd> controls, and drag the central split divider to balance editor and console pane sizes.
                </p>
              </div>
            </div>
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
              Reinforce what you learn through progressive assessments designed to validate your genuine Python proficiency:
            </p>

            <div className="grid gap-4 md:grid-cols-2">
              {/* Card 1: 29 Lesson Quizzes */}
              <div className="rounded-2xl border border-border/80 bg-gradient-to-b from-card to-bg-subtle/30 p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-good/10 text-good">
                      <CheckCircle2 size={18} />
                    </div>
                    <div>
                      <h4 className="font-bold text-fg text-sm">29 Lesson Quizzes</h4>
                      <p className="text-[11px] text-muted-fg">Tested after every lesson</p>
                    </div>
                  </div>
                  <Badge tone="good" className="text-xs font-semibold px-2 py-0.5">
                    10 Questions
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border border-border/60 bg-bg-subtle/60 p-2.5">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-muted-fg block">Time Budget</span>
                    <span className="font-semibold text-fg">1 min / question</span>
                  </div>
                  <div className="rounded-lg border border-border/60 bg-bg-subtle/60 p-2.5">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-muted-fg block">Prerequisite</span>
                    <span className="font-semibold text-fg">Complete lesson timer</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-muted-fg uppercase tracking-wider block">Scoring Breakdown</span>
                  <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
                    <div className="rounded-lg border border-good/30 bg-good/5 p-2">
                      <span className="block font-bold text-good">+2 XP</span>
                      <span className="text-[10px] text-muted-fg">Per Correct</span>
                    </div>
                    <div className="rounded-lg border border-bad/30 bg-bad/5 p-2">
                      <span className="block font-bold text-bad">-2 XP</span>
                      <span className="text-[10px] text-muted-fg">Per Incorrect</span>
                    </div>
                    <div className="rounded-lg border border-primary/30 bg-primary/5 p-2">
                      <span className="block font-bold text-primary">+10 XP</span>
                      <span className="text-[10px] text-muted-fg">100% Bonus</span>
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-muted-fg bg-bg-subtle/50 rounded-lg p-2.5 border border-border/50">
                  <strong className="text-fg">Auto-Submit:</strong> Quizzes automatically lock and grade on the server when the 10-minute countdown expires.
                </p>
              </div>

              {/* Card 2: Comprehensive Final Exam */}
              <div className="rounded-2xl border border-border/80 bg-gradient-to-b from-card to-bg-subtle/30 p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <GraduationCap size={18} />
                    </div>
                    <div>
                      <h4 className="font-bold text-fg text-sm">Comprehensive Final Exam</h4>
                      <p className="text-[11px] text-muted-fg">Official course certification</p>
                    </div>
                  </div>
                  <Badge tone="primary" className="text-xs font-semibold px-2 py-0.5">
                    50 Qs · 50 Min
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border border-border/60 bg-bg-subtle/60 p-2.5">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-muted-fg block">Passing Grade</span>
                    <span className="font-semibold text-fg">80% or Higher</span>
                  </div>
                  <div className="rounded-lg border border-border/60 bg-bg-subtle/60 p-2.5">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-muted-fg block">Completion Award</span>
                    <span className="font-bold text-good">+50 XP Award</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-muted-fg uppercase tracking-wider block">Official Certificate Includes</span>
                  <div className="rounded-lg border border-border/60 bg-bg-subtle/40 p-2.5 space-y-1 text-xs text-muted-fg">
                    <div className="flex items-center gap-2 text-fg">
                      <CheckCircle2 size={13} className="text-primary shrink-0" />
                      <span>Tamper-proof cryptographic Verification ID &amp; QR hash</span>
                    </div>
                    <div className="flex items-center gap-2 text-fg">
                      <CheckCircle2 size={13} className="text-primary shrink-0" />
                      <span>Permanent public URL verification for resume / LinkedIn</span>
                    </div>
                    <div className="flex items-center gap-2 text-fg">
                      <CheckCircle2 size={13} className="text-primary shrink-0" />
                      <span>High-resolution printable PDF certificate download</span>
                    </div>
                  </div>
                </div>

                <div className="pt-0.5">
                  <ButtonLink href="/certificate" size="sm" variant="outline" className="w-full justify-center text-xs">
                    Open Certificate Portal →
                  </ButtonLink>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3.5 text-xs">
              <span className="text-fg">
                Check pending exam eligibility or review your earned certificates anytime in the portal:
              </span>
              <ButtonLink href="/certificate" size="sm" variant="outline" className="shrink-0 text-xs">
                View Certificate Portal →
              </ButtonLink>
            </div>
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
              Every registered learner receives a personal encrypted Cloud Drive backed by Cloudflare R2 storage for saving scripts and assets:
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                    <HardDrive size={16} className="text-primary" />
                    100 MiB Cloud Storage
                  </h4>
                  <Badge tone="neutral" className="text-[10px]">10 MiB / file</Badge>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  Store Python scripts (<code>.py</code>), configuration files, text notes, JSON datasets, and reference documents securely up to your account allowance.
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                    <Play size={16} className="text-good" />
                    1-Click Playground Launch
                  </h4>
                  <Badge tone="good" className="text-[10px]">Instant Run</Badge>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  Open any saved <code>.py</code> file directly into the Playground editor with one click to test, run, and continue coding without manual downloads.
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                    <ShieldCheck size={16} className="text-primary" />
                    Controlled File Sharing
                  </h4>
                  <Badge tone="neutral" className="text-[10px]">Read-Only</Badge>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  Grant access to specific learners or share with the administrator. Shared files open in read-only mode, and recipients can clone them to their own Drive via <em>Save a copy</em>.
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-primary" />
                    Data Ownership &amp; Privacy
                  </h4>
                  <Badge tone="neutral" className="text-[10px]">Self-Service</Badge>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  Download or delete your files at any time. File deletion instantly revokes access and queues underlying storage for automated garbage collection.
                </p>
              </div>
            </div>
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
              Mastery is reinforced through three distinct, hands-on practice formats available throughout the platform:
            </p>

            <div className="space-y-4">
              {/* Box 1: 53 Coding Challenges */}
              <div className="rounded-2xl border border-border/80 bg-gradient-to-b from-card to-bg-subtle/30 p-5 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Code2 size={18} />
                    </div>
                    <div>
                      <h4 className="font-bold text-fg text-sm">53 Coding Challenges</h4>
                      <p className="text-[11px] text-muted-fg">Graded practice problems across all curriculum modules</p>
                    </div>
                  </div>
                  <Badge tone="primary" className="text-xs font-semibold px-2 py-0.5">
                    5 to 20 XP
                  </Badge>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-muted-fg uppercase tracking-wider block">XP Award by Difficulty</span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                    <div className="rounded-lg border border-border/60 bg-bg-subtle/60 p-2.5">
                      <span className="text-[10px] text-muted-fg block">Easy</span>
                      <span className="font-bold text-good">+5 XP</span>
                    </div>
                    <div className="rounded-lg border border-border/60 bg-bg-subtle/60 p-2.5">
                      <span className="text-[10px] text-muted-fg block">Medium</span>
                      <span className="font-bold text-good">+10 XP</span>
                    </div>
                    <div className="rounded-lg border border-border/60 bg-bg-subtle/60 p-2.5">
                      <span className="text-[10px] text-muted-fg block">Hard</span>
                      <span className="font-bold text-good">+15 XP</span>
                    </div>
                    <div className="rounded-lg border border-border/60 bg-bg-subtle/60 p-2.5">
                      <span className="text-[10px] text-muted-fg block">Very Hard</span>
                      <span className="font-bold text-good">+20 XP</span>
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-2 text-xs">
                  <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/20 bg-amber-500/5 p-2.5 text-muted-fg">
                    <span className="font-bold text-amber-500 shrink-0 inline-flex items-center gap-1.5">
                      <Lightbulb size={14} className="shrink-0" />
                      Hint Penalty:
                    </span>
                    <span>Each revealed hint deducts <strong>10% of base XP</strong> (minimum 1 XP). XP never drops below 0.</span>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-lg border border-border/60 bg-bg-subtle/50 p-2.5 text-muted-fg">
                    <span className="font-bold text-fg shrink-0">🚫 Solution Reveal:</span>
                    <span>Opening the full solution instantly zeroes out XP (<strong>0 XP</strong>) to preserve academic integrity.</span>
                  </div>
                </div>
              </div>

              {/* 2-Column Row for Worked Examples & Active Recall Cards */}
              <div className="grid gap-4 md:grid-cols-2">
                {/* Box 2: Worked Examples */}
                <div className="rounded-2xl border border-border/80 bg-gradient-to-b from-card to-bg-subtle/30 p-5 space-y-3.5 shadow-xs">
                  <div className="flex items-center justify-between border-b border-border/60 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-9 items-center justify-center rounded-xl bg-good/10 text-good">
                        <Sparkles size={18} />
                      </div>
                      <div>
                        <h4 className="font-bold text-fg text-sm">Worked Examples</h4>
                        <p className="text-[11px] text-muted-fg">Interactive lesson demonstrations</p>
                      </div>
                    </div>
                    <Badge tone="good" className="text-xs font-semibold px-2 py-0.5">
                      +2 XP Each
                    </Badge>
                  </div>

                  <div className="space-y-2 text-xs text-muted-fg">
                    <p className="leading-relaxed">
                      Every lesson provides a runnable worked example demonstrating key concepts in action.
                    </p>
                    <div className="rounded-lg border border-good/20 bg-good/5 p-2.5 space-y-1 text-fg">
                      <span className="font-semibold text-xs block text-good">How to Claim XP:</span>
                      <p className="text-[11px] text-muted-fg leading-relaxed">
                        Modify the starter code with your own changes and run it in the browser to produce valid fresh output.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Box 3: Active Recall Cards */}
                <div className="rounded-2xl border border-border/80 bg-gradient-to-b from-card to-bg-subtle/30 p-5 space-y-3.5 shadow-xs">
                  <div className="flex items-center justify-between border-b border-border/60 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-9 items-center justify-center rounded-xl bg-warn/10 text-warn">
                        <Zap size={18} />
                      </div>
                      <div>
                        <h4 className="font-bold text-fg text-sm">Active Recall Cards</h4>
                        <p className="text-[11px] text-muted-fg">Spaced repetition memory review</p>
                      </div>
                    </div>
                    <Badge tone="neutral" className="text-xs font-semibold px-2 py-0.5">
                      Smart Schedule
                    </Badge>
                  </div>

                  <div className="space-y-2 text-xs text-muted-fg">
                    <p className="leading-relaxed">
                      Interactive flashcards covering built-in functions, slice syntax, methods, and data structures.
                    </p>
                    <div className="rounded-lg border border-border/60 bg-bg-subtle/50 p-2.5 space-y-1 text-fg">
                      <span className="font-semibold text-xs block text-fg">Leitner Retention Engine:</span>
                      <p className="text-[11px] text-muted-fg leading-relaxed">
                        Cards are resurfaced on spaced review intervals to cement syntax into your long-term memory.
                      </p>
                    </div>
                  </div>
                </div>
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
              PyLabs features an intuitive, transparent XP reward system where every educational milestone is verified. Review complete mechanics on the{" "}
              <Link href="/xp" className="text-primary hover:underline font-semibold">
                XP System &amp; Tracker page
              </Link>
              .
            </p>

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-3.5 space-y-2">
                <div className="flex items-center justify-between border-b border-border/50 pb-2">
                  <span className="font-semibold text-fg flex items-center gap-1.5">
                    <Clock size={14} className="text-primary" /> Active Reading &amp; Study
                  </span>
                  <Badge tone="neutral" className="text-[10px]">Time-Based</Badge>
                </div>
                <div className="space-y-1.5 text-muted-fg">
                  <div className="flex justify-between items-center">
                    <span>Lesson Reading:</span>
                    <span className="font-semibold text-good tabular-nums">+1 XP / min</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Cheat Sheet Study (5 min):</span>
                    <span className="font-semibold text-good tabular-nums">+5 XP</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Documentation Study (10 min):</span>
                    <span className="font-semibold text-good tabular-nums">+15 XP</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-3.5 space-y-2">
                <div className="flex items-center justify-between border-b border-border/50 pb-2">
                  <span className="font-semibold text-fg flex items-center gap-1.5">
                    <HelpCircle size={14} className="text-purple-500" /> Quizzes &amp; Final Exam
                  </span>
                  <Badge tone="neutral" className="text-[10px]">Assessments</Badge>
                </div>
                <div className="space-y-1.5 text-muted-fg">
                  <div className="flex justify-between items-center">
                    <span>Correct / Incorrect Answer:</span>
                    <span className="font-semibold tabular-nums text-fg"><span className="text-good">+2</span> / <span className="text-bad">-2 XP</span></span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>100% Perfect Quiz Bonus:</span>
                    <span className="font-semibold text-good tabular-nums">+10 XP</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Final Exam Certification:</span>
                    <span className="font-semibold text-good tabular-nums">+50 XP</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-3.5 space-y-2">
                <div className="flex items-center justify-between border-b border-border/50 pb-2">
                  <span className="font-semibold text-fg flex items-center gap-1.5">
                    <Code2 size={14} className="text-emerald-500" /> Coding &amp; Exercises
                  </span>
                  <Badge tone="neutral" className="text-[10px]">Practical</Badge>
                </div>
                <div className="space-y-1.5 text-muted-fg">
                  <div className="flex justify-between items-center">
                    <span>Practice Challenges (Easy–V.Hard):</span>
                    <span className="font-semibold text-good tabular-nums">5 to 20 XP</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Worked Example Modified:</span>
                    <span className="font-semibold text-good tabular-nums">+2 XP</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Hint Penalty:</span>
                    <span className="font-semibold text-bad tabular-nums">-10% base XP</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-3.5 space-y-2">
                <div className="flex items-center justify-between border-b border-border/50 pb-2">
                  <span className="font-semibold text-fg flex items-center gap-1.5">
                    <Trophy size={14} className="text-amber-500" /> Identity &amp; Discovery
                  </span>
                  <Badge tone="neutral" className="text-[10px]">One-Time</Badge>
                </div>
                <div className="space-y-1.5 text-muted-fg">
                  <div className="flex justify-between items-center">
                    <span>Security Question Setup:</span>
                    <span className="font-semibold text-good tabular-nums">+10 XP</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Google Link / Phone Verification:</span>
                    <span className="font-semibold text-good tabular-nums">+10 XP each</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Real Name Added / Removed:</span>
                    <span className="font-semibold tabular-nums text-fg"><span className="text-good">+20</span> / <span className="text-bad">-20 XP</span></span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-card p-3.5 text-xs">
              <div className="space-y-0.5">
                <p className="font-semibold text-fg">Public Leaderboard Qualification:</p>
                <p className="text-muted-fg">
                  Learners must have <strong>more than 0 XP</strong> to appear on the rankings. This keeps the leaderboard active and free of inactive placeholders.
                </p>
              </div>
              <ButtonLink href="/leaderboard" size="sm" variant="outline" className="shrink-0 text-xs">
                View Leaderboard →
              </ButtonLink>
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
              PyLabs does not require an email at signup. To protect your access, three automated recovery methods are provided in your{" "}
              <Link href="/account" className="text-primary hover:underline font-medium">
                Account Settings
              </Link>
              :
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                    <ShieldCheck size={16} className="text-primary" />
                    Security Questions
                  </h4>
                  <Badge tone="good" className="text-[10px]">+10 XP</Badge>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  Choose 3 security prompts and configure secret answers. Answers are securely hashed, enabling self-service password reset if you forget credentials.
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                    <Sparkles size={16} className="text-primary" />
                    Verified Mobile Phone
                  </h4>
                  <Badge tone="good" className="text-[10px]">+10 XP</Badge>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  Attach an SMS-verified phone number to your account to receive one-time SMS passcodes for instantaneous password recovery.
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-good" />
                    Google Account Link
                  </h4>
                  <Badge tone="good" className="text-[10px]">+10 XP</Badge>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  Link your Google identity for 1-click sign-in convenience and instant account recovery without remembering separate passwords.
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                    <HelpCircle size={16} className="text-muted-fg" />
                    Supervised Admin Help
                  </h4>
                  <Badge tone="neutral" className="text-[10px]">Fail-Safe</Badge>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  If you lose access without any automated recovery channel configured, you can submit a recovery request directly to platform administrators.
                </p>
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
        id: "accessibility-font-size",
        title: "10. Text Size & Accessibility Zoom",
        icon: Type,
        badge: "Accessibility",
        description:
          "Scale reading and editor fonts globally or per-page, with persistent settings synced to your profile.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-fg">
            <p>
              PyLabs includes a dedicated typography scaling engine designed for comfortable reading across all screen sizes and visual preferences:
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                    <Type size={16} className="text-primary" />
                    Two Scope Modes
                  </h4>
                  <Badge tone="primary" className="text-[10px]">Global &amp; Local</Badge>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  Choose <strong>All pages</strong> to apply text scaling globally across every course lesson and reference guide, or select <strong>This page only</strong> to set a custom zoom level exclusively on the current route.
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                    <Sparkles size={16} className="text-good" />
                    Dual-Layer Persistence
                  </h4>
                  <Badge tone="good" className="text-[10px]">Instant &amp; Synced</Badge>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  Your chosen zoom factor (from 90% up to 130%) is cached in browser <code>localStorage</code> for zero-flicker rendering and automatically saved to your user profile in the database.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border/70 bg-card p-4 space-y-2 text-xs">
              <h5 className="font-semibold text-fg">Where to find the controls:</h5>
              <ul className="space-y-1 text-muted-fg">
                <li>• <strong>Header Navigation:</strong> Click the text size dropdown (e.g. <code>100%</code>) in the top navigation bar.</li>
                <li>• <strong>Lesson Headers:</strong> Inline steppers are embedded directly beside the lesson title and bookmark button.</li>
                <li>• <strong>Mobile &amp; Tablets:</strong> A floating accessibility button is anchored on the bottom-left corner with iOS safe-area support.</li>
              </ul>
            </div>
          </div>
        ),
      },
      {
        id: "feedback-support",
        title: "11. Feedback, Bug Reporting & Support",
        icon: MessageSquare,
        badge: "Support",
        description:
          "Submit feedback with screenshots, receive solutions from administrators, and get assistance.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-fg">
            <p>
              We continuously improve PyLabs based on learner bug reports, suggestions, and feedback:
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                    <MessageSquare size={16} className="text-primary" />
                    Bottom-Right Feedback Button
                  </h4>
                  <Badge tone="primary" className="text-[10px]">Always Ready</Badge>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  Click the floating chat icon at the bottom-right corner of any page to open the feedback panel. Type your observation or issue and hit send.
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-fg text-sm flex items-center gap-2">
                    <Sparkles size={16} className="text-primary" />
                    Screenshot Attachment &amp; Paste
                  </h4>
                  <Badge tone="neutral" className="text-[10px]">Visual Proof</Badge>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  Attach an image file or simply paste an image directly from your clipboard (<kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] text-fg">Ctrl+V</kbd>). Screenshots are downscaled and kept for 30 days.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-xs space-y-1">
              <strong className="font-semibold text-fg">Admin Solutions:</strong>
              <p className="text-muted-fg">
                When you report an exercise bug or confusion while signed in, administrators can review your diagnostic telemetry and reply with personalized solutions and explanations directly through your notification feed.
              </p>
            </div>
          </div>
        ),
      },
      {
        id: "faq",
        title: "12. Frequently Asked Questions (FAQ)",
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
              {
                q: "Can I use PyLabs on mobile phones and tablets?",
                a: "Yes! PyLabs is fully responsive across mobile phones, tablets, and desktops. Tap targets meet 44px touch standards, multi-column tables scroll horizontally without breaking screen layouts, bottom activity bars automatically clear phone gesture indicators, and typography can be zoomed globally or per-page.",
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
    <div className="w-full space-y-8">
      {/* Active Study Timer */}
      {signedIn ? (
        <div className="space-y-2.5" data-testid="docs-study-timer">
          <XpTimerBanner isPaused={isPaused} reason={pauseReason} />
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-card/60 px-4 py-3 text-xs">
            <div className="flex items-center gap-2">
              <Clock size={15} className={isPaused ? "text-warn" : "text-primary"} />
              <span className="font-semibold text-fg">Active Study Timer</span>
              <Badge tone={isCompleted ? "good" : "neutral"} className="text-[11px]">
                {isCompleted ? "15m target reached" : `${formattedActive} / ${formattedRequired}`}
              </Badge>
              {isPaused && (
                <Badge tone="warn" className="text-[11px]">Paused</Badge>
              )}
            </div>
            <div className="flex items-center gap-2">
              {xpNotice ? (
                <span
                  role="status"
                  aria-live="polite"
                  className="inline-flex items-center gap-1 rounded-full bg-good/20 px-2.5 py-0.5 text-xs font-semibold text-good animate-in fade-in"
                >
                  <Sparkles size={12} /> +{xpNotice} XP earned!
                </span>
              ) : (
                <span className="text-muted-fg">
                  +15 XP for 10 min active study
                </span>
              )}
            </div>
          </div>
          <Progress value={progressPercent} label="Docs study progress" />
        </div>
      ) : null}

      {/* Hero Header */}
      <header className="rounded-2xl border border-border/70 bg-gradient-to-br from-card via-bg-subtle/30 to-card p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2">
              <Badge tone="primary" className="px-2.5 py-0.5 font-semibold text-xs">
                <BookOpen size={12} className="mr-1 inline" /> Platform Documentation
              </Badge>
              <span className="text-xs text-muted-fg">Complete User Guide</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-fg">
              Learn Everything You Can Do on <span className="text-primary">PyLabs</span>
            </h1>
            <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
              Your comprehensive handbook for interactive Python learning, the in-browser
              playground, cloud drive saving, coding practice, verifiable certificates, and
              platform features.
            </p>
          </div>

          {/* Quick Search */}
          <div className="w-full md:w-80 shrink-0">
            <div className="relative">
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-fg"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search topics (e.g. playground, certificate)..."
                className="h-10 w-full rounded-xl border border-border/80 bg-card pl-10 pr-4 text-sm text-fg shadow-xs transition-all focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
            {search && (
              <p className="mt-1.5 text-[11px] text-muted-fg text-right">
                {filteredSections.length} {filteredSections.length === 1 ? "section" : "sections"} found
              </p>
            )}
          </div>
        </div>
      </header>

      {/* Two-Column Documentation Layout */}
      <div className="lg:grid lg:grid-cols-[260px_1fr] xl:grid-cols-[280px_1fr] lg:gap-8 items-start">
        {/* Sticky Table of Contents Sidebar */}
        <aside className="hidden lg:block sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto space-y-4 pr-1">
          <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-border/50">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                <BookOpen size={13} className="text-primary" /> On This Page
              </span>
              <Badge tone="neutral" className="text-[10px] font-semibold px-1.5 py-0.5">
                {filteredSections.length} / {sections.length}
              </Badge>
            </div>
            <nav className="space-y-1">
              {filteredSections.map((s) => {
                const Icon = s.icon;
                return (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-muted-fg hover:bg-bg-subtle hover:text-fg transition-all group"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Icon size={14} className="shrink-0 text-muted-fg group-hover:text-primary transition-colors" />
                      <span className="truncate">{s.title.replace(/^\d+\.\s*/, "")}</span>
                    </span>
                    <span className="text-[10px] text-muted-fg/60 shrink-0 font-normal">{s.badge}</span>
                  </a>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Content Column */}
        <div className="min-w-0 space-y-6">
          {/* Mobile Quick Nav Pills */}
          <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none text-xs">
            {filteredSections.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="shrink-0 rounded-lg border border-border/70 bg-card px-2.5 py-1.5 font-medium text-muted-fg hover:text-primary hover:border-primary/40 transition-colors flex items-center gap-1.5"
              >
                <s.icon size={12} className="text-primary" />
                <span>{s.badge}</span>
              </a>
            ))}
          </div>

          {/* Section Cards */}
          {filteredSections.length > 0 ? (
            filteredSections.map((sec) => {
              const Icon = sec.icon;
              return (
                <section
                  key={sec.id}
                  id={sec.id}
                  className="scroll-mt-24 rounded-2xl border border-border/70 bg-card p-5 sm:p-7 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Icon size={18} />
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
      </div>
    </div>
  );
}
