"use client";

import React, { useState } from "react";
import { Bug, CheckCircle2, ChevronRight, Lightbulb, Play, RotateCcw, Target, Terminal } from "lucide-react";

import { Badge } from "@/components/ui";
import { CodeCard } from "@/components/code";
import { highlightPython } from "@/components/python-code";
import { LessonHeader } from "@/components/lesson-frame";
import { FINAL_PASS_RATIO, type LessonSummary } from "@/lib/assessment-contract";

// Inline code pill, same look as the Introduction lesson.
function C({ children }: { children: React.ReactNode }) {
  return (
    <code className="px-1.5 py-0.5 rounded bg-primary-subtle text-primary-text font-mono text-xs font-semibold">
      {children}
    </code>
  );
}

function YourTurn({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-xl border border-primary-border bg-primary-subtle px-4 py-2.5 text-sm text-foreground">
      <Target size={15} className="text-primary-text shrink-0 mt-0.5" />
      <span><strong>Your turn:</strong> {children}</span>
    </p>
  );
}

function SectionTitle({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">{title}</h2>
      <p className="text-base text-muted-foreground mt-1.5 leading-relaxed max-w-3xl">{children}</p>
    </div>
  );
}

const cardClass = "rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xs space-y-6 scroll-mt-28";
const chipClass = (active: boolean) =>
  `inline-flex min-h-11 sm:min-h-9 items-center whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold font-mono transition-all cursor-pointer ${
    active
      ? "bg-primary text-primary-foreground border-primary shadow-xs"
      : "bg-card border-border text-muted-foreground hover:text-foreground hover:bg-muted"
  }`;

// =========================================================================
// DATA
// =========================================================================

const COUNTDOWN = ['print("3")', 'print("2")', 'print("1")', 'print("Lift off!")'];
const COUNTDOWN_OUTPUT = ["3", "2", "1", "Lift off!"];

const SEP_CHOICES = [
  { code: null, value: " ", label: "default (a space)" },
  { code: '"-"', value: "-", label: '"-"' },
  { code: '", "', value: ", ", label: '", "' },
  { code: '" | "', value: " | ", label: '" | "' },
  { code: '""', value: "", label: '"" (nothing)' },
];
const END_CHOICES = [
  { code: null, value: "\n", label: "default (new line)" },
  { code: '"!"', value: "!", label: '"!"' },
  { code: '" "', value: " ", label: '" "' },
  { code: '"..."', value: "...", label: '"..."' },
];
const FOODS = ['"pizza"', '"pasta"', '"salad"'];

const BUGS = [
  {
    id: "quote",
    label: "Missing quote",
    code: 'print("Hello, World!)',
    clue: "SyntaxError: unterminated string literal",
    fix: 'Every piece of text needs a quote at the start and at the end. Add the missing " before the closing bracket.',
  },
  {
    id: "bracket",
    label: "Missing bracket",
    code: 'print("Hello, World!"',
    clue: "SyntaxError: '(' was never closed",
    fix: "Brackets come in pairs. Add ) at the end of the line.",
  },
  {
    id: "capital",
    label: "Capital letter",
    code: 'Print("Hello, World!")',
    clue: "NameError: name 'Print' is not defined. Did you mean: 'print'?",
    fix: "Python cares about capital letters. print and Print are different words to Python. Use a small p.",
  },
];

const PROJECT_CODE = `print("+--------------------+")
print("|    PLAYER CARD     |")
print("+--------------------+")
print("Name:", "Sam")
print("Level:", 6)
print("Likes", "games", "music", "maths", sep=" * ")
print("Loading power", end="")
print("...", "100%")`;

const PRACTICE: {
  title: string;
  code: string | null;
  options: string[];
  correctIdx: number;
  explanation: React.ReactNode;
}[] = [
  {
    title: "1. What does this print?",
    code: 'print("Hi", "there")',
    options: ["Hi there", "Hithere", "Hi, there"],
    correctIdx: 0,
    explanation: "A comma between values prints them with one space in between. The comma itself is not printed.",
  },
  {
    title: "2. What does this print?",
    code: 'print(3, 4, 5, sep="-")',
    options: ["3 4 5", "3-4-5", "345"],
    correctIdx: 1,
    explanation: (
      <>
        <C>sep</C> replaces the space between values, so every gap becomes a dash.
      </>
    ),
  },
  {
    title: "3. What does this print?",
    code: 'print("Go", end="!")\nprint("Now")',
    options: ["Go!Now", "Go! and Now on two lines", "Go Now!"],
    correctIdx: 0,
    explanation: (
      <>
        <C>end=&quot;!&quot;</C> puts ! where the new line would go, so the next print carries on straight after it.
      </>
    ),
  },
  {
    title: "4. Which line has a mistake?",
    code: null,
    options: ['print("Hello")', 'print("Hello)', 'print("Hello", "there")'],
    correctIdx: 1,
    explanation: "The text opens with a quote but never closes it, so Python cannot tell where the text ends.",
  },
  {
    title: "5. What does this print?",
    code: 'print(7 + 3, "apples")',
    options: ["10 apples", "7 + 3 apples", "An error"],
    correctIdx: 0,
    explanation: "7 + 3 has no quotes, so Python works out the maths first. Then the comma adds a space before the text.",
  },
  {
    title: "6. What does sep change?",
    code: null,
    options: ["The gap between values", "What comes at the end of the line", "The colour of the text"],
    correctIdx: 0,
    explanation: (
      <>
        <C>sep</C> is the separator between values. <C>end</C> is what comes after the last one.
      </>
    ),
  },
];

const KEY_TAKEAWAYS: React.ReactNode[] = [
  <>
    <C>print()</C> shows whatever is inside its brackets. Each print starts on a new line.
  </>,
  <>Python runs your lines from top to bottom, one at a time, in order.</>,
  <>Text needs quotes. Numbers and maths do not.</>,
  <>
    Commas print several values with a space between them. <C>sep</C> changes the gap and <C>end</C> changes what comes after.
  </>,
  <>Errors are clues. Read the last line, fix one thing, and run again.</>,
];

const JUMP_SECTIONS = [
  { id: "hello", label: "Hello" },
  { id: "order", label: "In order" },
  { id: "many", label: "Many values" },
  { id: "gaps", label: "sep and end" },
  { id: "bugs", label: "Bug hunt" },
  { id: "project", label: "Project" },
  { id: "practice", label: "Practice" },
  { id: "takeaways", label: "Takeaways" },
];

// =========================================================================
// MAIN COMPONENT
// =========================================================================

export function FirstProgramView({ lesson }: { lesson: LessonSummary }) {
  const [step, setStep] = useState(0);
  const [sepIdx, setSepIdx] = useState(0);
  const [endIdx, setEndIdx] = useState(0);
  const [bugIdx, setBugIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});

  const sep = SEP_CHOICES[sepIdx];
  const end = END_CHOICES[endIdx];
  const args = [FOODS.join(", "), sep.code && `sep=${sep.code}`, end.code && `end=${end.code}`].filter(Boolean).join(", ");
  const gapsCode = `print(${args})\nprint("Yum!")`;
  const gapsOutput = ["pizza", "pasta", "salad"].join(sep.value) + end.value + "Yum!";
  const bug = BUGS[bugIdx];
  const answeredCount = Object.keys(answers).length;

  return (
    <div className="space-y-10 sm:space-y-14 pb-16">
      <LessonHeader lesson={lesson} sections={JUMP_SECTIONS} />

      {/* HELLO, WORLD */}
      <section id="hello" className={cardClass}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border-subtle pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Play className="h-5 w-5 text-primary-text" />
              <h2 className="text-2xl font-bold tracking-tight text-foreground">Make Python say hello</h2>
            </div>
            <p className="text-base text-muted-foreground mt-1 leading-relaxed max-w-3xl">
              Since the 1970s, people learning a new language start by making the computer say &ldquo;Hello, World!&rdquo;. In the last lesson you met <C>print</C>. Now it is your turn to write with it.
            </p>
          </div>
          <Badge tone="good">Runs in your browser</Badge>
        </div>

        <YourTurn>Press Run. Then change the second line so Python says hello to you by name, and run it again.</YourTurn>
        <CodeCard code={'print("Hello, World!")\nprint("Hello, Sam!")'} caption="hello.py" runnable />
      </section>

      {/* TOP TO BOTTOM */}
      <section id="order" className="space-y-5 scroll-mt-28">
        <SectionTitle title="Python reads from top to bottom">
          A program is a list of steps. Python does the first line, then the next, and never skips ahead. Press Step to be Python and run this countdown one line at a time.
        </SectionTitle>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-border bg-muted p-4 space-y-1 font-mono text-sm">
            <span className="text-xs font-semibold text-primary-text font-sans">Your program</span>
            <ol className="pt-1 space-y-1">
              {COUNTDOWN.map((line, i) => (
                <li
                  key={line}
                  className={`flex items-center gap-3 rounded-lg border px-3 py-1.5 transition-colors ${
                    i === step - 1 ? "border-primary-border bg-card" : "border-transparent"
                  }`}
                >
                  <span className="w-4 text-xs text-muted-foreground">{i + 1}</span>
                  <span className="cm-s-PyLabs text-syn-fg">{highlightPython(line)}</span>
                  {i === step - 1 && <ChevronRight size={14} className="ml-auto text-primary-text" aria-hidden="true" />}
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-2xl border border-border bg-muted p-4 space-y-2">
            <span className="text-xs font-semibold text-primary-text flex items-center gap-1.5">
              <Terminal size={13} /> Screen
            </span>
            <pre
              role="status"
              aria-live="polite"
              className="min-h-[8.5rem] rounded-lg border border-border bg-background p-3 font-mono text-sm text-foreground"
            >
              {step === 0 ? <span className="text-muted-foreground italic">Nothing yet. Press Step.</span> : COUNTDOWN_OUTPUT.slice(0, step).join("\n")}
            </pre>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={step >= COUNTDOWN.length}
                onClick={() => setStep((s) => s + 1)}
                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-semibold text-sm flex items-center gap-1.5 shadow-xs hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-40"
              >
                <Play size={13} /> {step === 0 ? "Step" : `Step (line ${Math.min(step + 1, COUNTDOWN.length)})`}
              </button>
              <button
                type="button"
                onClick={() => setStep(0)}
                className="px-3 py-2 rounded-xl border border-border bg-card text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <RotateCcw size={12} /> Start again
              </button>
            </div>
          </div>
        </div>

        {step >= COUNTDOWN.length && (
          <p className="flex items-start gap-2 rounded-xl border border-success-border bg-success-subtle px-4 py-2.5 text-sm text-success-text">
            <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
            <span>Lift off! Four prints made four lines, in the same order as the code.</span>
          </p>
        )}

        <YourTurn>Swap two lines so the countdown goes wrong, and predict the screen before you press Run.</YourTurn>
        <CodeCard code={COUNTDOWN.join("\n")} caption="countdown.py" runnable />
      </section>

      {/* MANY VALUES */}
      <section id="many" className="space-y-5 scroll-mt-28">
        <SectionTitle title="Print many things at once">
          Put commas between values to print them on one line. Python adds a space between each one for you. You can mix text and numbers, as long as the text has quotes.
        </SectionTitle>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { code: 'print("I am", 12, "years old")', out: "I am 12 years old", note: "Commas become spaces." },
            { code: 'print("Score:", 7 + 3)', out: "Score: 10", note: "No quotes on 7 + 3, so Python does the maths." },
            { code: 'print("7 + 3")', out: "7 + 3", note: "Quotes mean text, shown exactly as written." },
          ].map((ex) => (
            <div key={ex.code} className="rounded-2xl border border-border bg-card p-4 space-y-2 shadow-2xs">
              <pre className="cm-s-PyLabs overflow-x-auto rounded-lg border border-border bg-muted p-2.5 font-mono text-xs text-syn-fg">
                <code>{highlightPython(ex.code)}</code>
              </pre>
              <pre className="rounded-lg border border-border bg-background p-2.5 font-mono text-xs text-foreground">{ex.out}</pre>
              <p className="text-sm text-muted-foreground leading-relaxed">{ex.note}</p>
            </div>
          ))}
        </div>

        <YourTurn>Make Python print your name, your age and your favourite food on one line.</YourTurn>
        <CodeCard code={'print("My name is", "Sam")\nprint("I am", 12, "years old")'} caption="about_me.py" runnable />
      </section>

      {/* SEP AND END */}
      <section id="gaps" className={cardClass}>
        <SectionTitle title="Change the gaps with sep and end">
          <C>sep</C> is what goes <strong className="text-foreground">between</strong> values. <C>end</C> is what goes <strong className="text-foreground">after</strong> the last one. Normally sep is a space and end is a new line. Pick different ones and watch the screen change.
        </SectionTitle>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="w-12 text-sm font-semibold font-mono text-foreground">sep</span>
            {SEP_CHOICES.map((c, i) => (
              <button key={c.label} type="button" aria-pressed={sepIdx === i} onClick={() => setSepIdx(i)} className={chipClass(sepIdx === i)}>
                {c.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="w-12 text-sm font-semibold font-mono text-foreground">end</span>
            {END_CHOICES.map((c, i) => (
              <button key={c.label} type="button" aria-pressed={endIdx === i} onClick={() => setEndIdx(i)} className={chipClass(endIdx === i)}>
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-border bg-muted p-4 space-y-2">
            <span className="text-xs font-semibold text-primary-text">Code</span>
            <pre className="cm-s-PyLabs overflow-x-auto rounded-lg border border-border bg-background p-3 font-mono text-sm text-syn-fg">
              <code>{highlightPython(gapsCode)}</code>
            </pre>
          </div>
          <div className="rounded-2xl border border-border bg-muted p-4 space-y-2">
            <span className="text-xs font-semibold text-primary-text flex items-center gap-1.5">
              <Terminal size={13} /> Screen
            </span>
            <pre role="status" aria-live="polite" className="overflow-x-auto rounded-lg border border-border bg-background p-3 font-mono text-sm text-foreground">
              {gapsOutput}
            </pre>
          </div>
        </div>

        <p className="flex items-start gap-2 text-sm text-muted-foreground leading-relaxed">
          <Lightbulb size={15} className="text-primary-text shrink-0 mt-0.5" />
          <span>
            Real uses: <C>sep=&quot;-&quot;</C> writes a date like 2026-10-19, and <C>end=&quot;&quot;</C> keeps words like &ldquo;Loading&rdquo; on the same line as what comes next.
          </span>
        </p>

        <YourTurn>Print today&apos;s date with dashes, then make &ldquo;Loading&rdquo; and &ldquo;done!&rdquo; appear on one line.</YourTurn>
        <CodeCard code={'print(2026, 10, 19, sep="/")\nprint("Loading", end="...")\nprint("done!")'} caption="gaps.py" runnable />
      </section>

      {/* BUG HUNT */}
      <section id="bugs" className="space-y-5 scroll-mt-28">
        <SectionTitle title="Bug hunt: fix the three classic mistakes">
          Every programmer makes these. Run the broken code, read the <strong className="text-foreground">last line</strong> of the error, then fix it. Errors are clues, not a telling-off.
        </SectionTitle>

        <div className="flex flex-wrap gap-2">
          {BUGS.map((b, i) => (
            <button
              key={b.id}
              type="button"
              aria-pressed={bugIdx === i}
              onClick={() => setBugIdx(i)}
              className={`inline-flex items-center gap-1.5 cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all ${
                bugIdx === i
                  ? "bg-primary text-primary-foreground shadow-xs font-semibold"
                  : "bg-card border border-border text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <Bug size={13} className="shrink-0" />
              <span>Bug {i + 1}: {b.label}</span>
            </button>
          ))}
        </div>

        <div key={bug.id} className="space-y-3">
          <CodeCard code={bug.code} caption={`bug_${bugIdx + 1}.py`} runnable />
          <details className="group rounded-2xl border border-border bg-card p-4 shadow-2xs">
            <summary className="cursor-pointer list-none select-none text-sm font-semibold text-primary-text flex items-center gap-2">
              <ChevronRight size={14} className="transition-transform group-open:rotate-90 shrink-0" />
              Stuck? Show the clue and the fix
            </summary>
            <div className="mt-3 pt-3 border-t border-border-subtle space-y-2 text-sm">
              <pre className="overflow-x-auto rounded-lg border border-danger-border bg-danger-subtle p-2.5 font-mono text-xs text-danger-text">{bug.clue}</pre>
              <p className="text-foreground leading-relaxed">{bug.fix}</p>
            </div>
          </details>
        </div>
      </section>

      {/* MINI PROJECT */}
      <section id="project" className={cardClass}>
        <SectionTitle title="Mini project: your player card">
          Put it all together. This program prints a card for a game character. Make it yours.
        </SectionTitle>

        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-foreground">
          {[
            <>Change the name to yours.</>,
            <>Change the level to your school year.</>,
            <>Swap the <C>&quot; * &quot;</C> separator for something else.</>,
            <>Add one more line about you.</>,
          ].map((task, i) => (
            <li key={i} className="flex items-start gap-2 rounded-xl border border-border bg-muted px-3 py-2">
              <Target size={14} className="text-primary-text shrink-0 mt-0.5" />
              <span>{task}</span>
            </li>
          ))}
        </ul>

        <CodeCard code={PROJECT_CODE} caption="player_card.py" runnable />
      </section>

      {/* PRACTICE */}
      <section id="practice" className={cardClass}>
        <SectionTitle title="Check your instincts">
          Guess first, then read why. A wrong guess is where the learning happens.
        </SectionTitle>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PRACTICE.map((q, qIdx) => {
            const selected = answers[qIdx];
            const answered = selected !== undefined;
            return (
              <div key={q.title} className="rounded-2xl border border-border bg-muted p-5 space-y-3">
                <h3 className="text-sm sm:text-base font-semibold text-foreground">{q.title}</h3>
                {q.code && (
                  <pre className="cm-s-PyLabs rounded-2xl border border-border bg-card p-3 text-sm font-mono text-syn-fg overflow-x-auto">
                    <code>{highlightPython(q.code)}</code>
                  </pre>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  {q.options.map((opt, oIdx) => {
                    // After a guess, show the right answer too, so a wrong guess still teaches.
                    let style = "border-border bg-card hover:border-primary-border text-foreground";
                    if (answered && oIdx === q.correctIdx) style = "border-success bg-success-subtle text-success-text font-semibold";
                    else if (selected === oIdx) style = "border-danger bg-danger-subtle text-danger-text font-semibold";
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                        className={`rounded-xl px-4 py-2 text-xs font-semibold font-mono border transition-all cursor-pointer ${style}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {answered && (
                  <p className="text-sm text-muted-foreground pt-2 border-t border-border-subtle leading-relaxed">
                    <strong className={selected === q.correctIdx ? "text-success-text" : "text-danger-text"}>
                      {selected === q.correctIdx ? "Correct! " : `Not quite. The answer is "${q.options[q.correctIdx]}". `}
                    </strong>
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="pt-2 border-t border-border-subtle text-xs font-mono font-semibold text-foreground">
          {answeredCount < PRACTICE.length
            ? `${answeredCount} of ${PRACTICE.length} answered`
            : `You got ${PRACTICE.filter((q, i) => answers[i] === q.correctIdx).length} of ${PRACTICE.length} right. Change any answer to try again.`}
        </div>
      </section>

      {/* TAKEAWAYS */}
      <section id="takeaways" className="space-y-6 pt-4 border-t border-border scroll-mt-28">
        <SectionTitle title="What to remember">Five ideas to keep from your first program:</SectionTitle>
        <div className="rounded-2xl border border-primary-border bg-primary-subtle p-4 sm:p-5 shadow-xs">
          <ul className="grid grid-cols-1 gap-2">
            {KEY_TAKEAWAYS.map((point, idx) => (
              <li key={idx} className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-2.5 shadow-2xs">
                <CheckCircle2 size={16} className="text-primary-text shrink-0 mt-0.5" />
                <span className="text-foreground leading-relaxed text-sm">{point}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="flex items-start gap-2 rounded-xl border border-primary-border bg-primary-subtle px-4 py-2.5 text-sm text-foreground">
          <CheckCircle2 size={15} className="text-primary-text shrink-0 mt-0.5" />
          <span>
            <strong>Finish the lesson:</strong> get at least {Math.ceil(lesson.quizCount * FINAL_PASS_RATIO)} of {lesson.quizCount} in the lesson quiz. That marks this lesson complete, and the lab opens once the whole module is done.
          </span>
        </p>
      </section>
    </div>
  );
}
