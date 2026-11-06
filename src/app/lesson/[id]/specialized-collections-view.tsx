"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState } from "react";
import {
  Terminal,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Server,
  Bug,
  Lightbulb,
  Sliders,
  ListChecks,
  Eye,
  EyeOff,
  Cpu,
  Boxes,
  FileText,
  ShieldCheck,
  Database,
  Hash,
  Package,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/specialized-collections.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { LessonHeader } from "@/components/lesson-frame";
import { useLessonSecrets } from "./use-lesson-secrets";
import { focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "Foundations" },
  { id: "syntax-anatomy", label: "Syntax Anatomy" },
  { id: "execution-architecture", label: "C-Extension Engine" },
  { id: "comparison-matrix", label: "Container Matrix" },
  { id: "syntax-reference", label: "Syntax Sandbox" },
  { id: "walkthroughs", label: "Walkthroughs" },
  { id: "anti-patterns", label: "Anti-Patterns" },
  { id: "real-world", label: "Production Systems" },
  { id: "case-study", label: "Rate Limiting" },
  { id: "guided-exercises", label: "Guided Labs" },
  { id: "practice-tasks", label: "Practice Tasks" },
  { id: "takeaways-glossary", label: "Key Takeaways" },
  { id: "quiz-booster", label: "Quiz Booster" },
  { id: "faq-reference", label: "Questions" },
];

export function SpecializedCollectionsView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
  const secrets = useLessonSecrets(lesson.id, signedIn);
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || (lessonData as any).worked_examples || (lessonData as any).code_examples || [];
  const pitfalls = (lessonData as any).common_pitfalls || enriched.common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || (lessonData as any).real_world_applications || [];
  const guidedExercises = (lessonData as any).practice_exercises || enriched.exercises || [];
  const additionalQuizzes = (lessonData as any).interactive_quiz || enriched.quiz_questions || [];
  // Secret paths mirror the arrays rendered above.
  const labsPath = (lessonData as any).practice_exercises ? "practice_exercises" : "enriched_content.exercises";
  const quizPath = (lessonData as any).interactive_quiz ? "interactive_quiz" : "enriched_content.quiz_questions";

  // Syntax sandbox tab state
  const [syntaxTab, setSyntaxTab] = useState<"counter" | "defaultdict" | "deque" | "namedtuple" | "chainmap">("counter");

  // Solution display state
  const [revealedSolutions, setRevealedSolutions] = useState<Record<string, boolean>>({});
  const toggleSolution = async (id: string, idx: number) => {
    if (!revealedSolutions[id] && !(await secrets.reveal(`${labsPath}.${idx}.solution_code`, `${labsPath}.${idx}.tests`))) return;
    setRevealedSolutions((prev) => ({ ...prev, [id]: !prev[id] }));
  };
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});
  const toggleHint = async (id: string, idx: number) => {
    if (!revealedHints[id] && !(await secrets.reveal(`${labsPath}.${idx}.hint`))) return;
    setRevealedHints((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Interactive Quiz State
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState<Record<string, boolean>>({});

  const handleSelectOption = (qId: string, optIdx: number) => {
    if (quizSubmitted[qId]) return;
    setSelectedAnswers((prev) => ({ ...prev, [qId]: optIdx }));
  };

  const handleCheckQuiz = async (qId: string, qIdx: number) => {
    if (!(await secrets.reveal(`${quizPath}.${qIdx}.answer`, `${quizPath}.${qIdx}.explain`))) return;
    setQuizSubmitted((prev) => ({ ...prev, [qId]: true }));
  };

  const handleResetQuiz = (qId: string) => {
    setSelectedAnswers((prev) => {
      const next = { ...prev };
      delete next[qId];
      return next;
    });
    setQuizSubmitted((prev) => {
      const next = { ...prev };
      delete next[qId];
      return next;
    });
  };

  return (
    <div className="space-y-12 pb-16">
      <LessonHeader lesson={lesson} sections={NAV_ITEMS} />

      {/* 3. Section 01: Deep Foundations */}
      <section id="foundations" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <Layers className="h-6 w-6 text-primary-text" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Deep Architectural Foundations
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4 text-muted-foreground text-sm leading-relaxed">
            <p>
              While Python&apos;s built-in <code>list</code>, <code>dict</code>, and <code>set</code> handle general-purpose storage,
              the <strong className="text-foreground"><code>collections</code></strong> standard module provides high-performance
              container types engineered for specialized algorithmic access patterns.
            </p>
            <p>
              Choosing the right container eliminates defensive boilerplate, prevents catastrophic algorithmic bottlenecks,
              and significantly reduces system memory usage:
            </p>
            <div className="rounded-xl border border-highlight-border bg-highlight-subtle p-4 text-xs space-y-2">
              <span className="font-semibold text-highlight-text flex items-center gap-1.5">
                <Package className="h-4 w-4" />
                The Mental Model: Specialized Tools for Targeted Workloads
              </span>
              <p className="text-muted-foreground">
                Think of <strong><code>Counter</code></strong> as a frequency histogram bag;
                <strong><code>defaultdict</code></strong> as a self-initializing map that never raises <code>KeyError</code>;
                <strong><code>deque</code></strong> as a conveyor belt with strict $O(1)$ push/pop at both head and tail;
                <strong><code>namedtuple</code></strong> as an immutable record pairing zero memory overhead with dot-attribute syntax;
                and <strong><code>ChainMap</code></strong> as a transparent, zero-copy configuration overlay stack.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-success-text" />
              Core Invariant Guarantees
            </h3>
            <ul className="space-y-2.5 text-xs text-muted-foreground">
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-success mt-1.5 shrink-0" />
                <span><strong>deque Head Operations:</strong> <code>popleft()</code> and <code>appendleft()</code> run in $O(1)$ constant time without pointer array shifts.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-success mt-1.5 shrink-0" />
                <span><strong>defaultdict Mutation:</strong> Subscript queries <code>d[missing]</code> automatically insert the key; use <code>key in d</code> for safe non-mutating checks.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-success mt-1.5 shrink-0" />
                <span><strong>namedtuple Immutability:</strong> Records cannot be mutated in place; field updates require <code>._replace()</code> which emits a new instance.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-success mt-1.5 shrink-0" />
                <span><strong>ChainMap Write Target:</strong> All write/delete mutations strictly target <code>maps[0]</code> (the first mapping).</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* 4. Section 02: Syntax Anatomy */}
      <section id="syntax-anatomy" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <Terminal className="h-6 w-6 text-info-text" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Syntax Anatomy &amp; Import Paradigms
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-text">Counter &amp; defaultdict</span>
              <span className="text-3xs font-mono text-muted-foreground">Aggregation Patterns</span>
            </div>
            <pre className="text-xs font-mono bg-muted p-3 rounded-lg border border-border-subtle text-foreground overflow-x-auto">
{`from collections import Counter, defaultdict

# 1. Frequency tallying with Counter
counts = Counter(["apple", "banana", "apple"])
top_item = counts.most_common(1)  # [('apple', 2)]

# 2. Grouping with defaultdict(list)
roster = defaultdict(list)
roster["Eng"].append("Alice")  # Auto-inserts empty list!`}
            </pre>
            <p className="text-xs text-muted-foreground">
              <code>Counter.most_common(k)</code> uses <code>heapq.nlargest</code> under the hood to find top items in $O(N \log k)$ without sorting.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-highlight-text">deque &amp; namedtuple</span>
              <span className="text-3xs font-mono text-muted-foreground">Queues &amp; Records</span>
            </div>
            <pre className="text-xs font-mono bg-muted p-3 rounded-lg border border-border-subtle text-foreground overflow-x-auto">
{`from collections import deque, namedtuple

# 1. Double-ended queue & circular buffer
q = deque(maxlen=100)
q.appendleft("priority_job")
job = q.popleft()  # Strict O(1)!

# 2. Lightweight named tuple record
Point = namedtuple("Point", ["x", "y"])
p = Point(10, 20)  # Dot access: p.x, p.y`}
            </pre>
            <p className="text-xs text-muted-foreground">
              <code>namedtuple</code> uses <code>__slots__ = ()</code>, matching the memory footprint of a raw tuple with dot notation.
            </p>
          </div>
        </div>
      </section>

      {/* 5. Section 03: C-Extension Engine */}
      <section id="execution-architecture" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <Cpu className="h-6 w-6 text-success-text" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            CPython Engine: The Memory &amp; Complexity Architecture
          </h2>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 space-y-6">
          <div className="space-y-3">
            <h3 className="text-base font-bold text-foreground">
              Inside CPython: Why deque Slashes Queue Latency from Seconds to Milliseconds
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              In Python, a standard <code>list</code> is a contiguous array of pointers. Calling <code>list.pop(0)</code> forces CPython
              to execute <code>memmove()</code>, shifting all $N-1$ element pointers to the left. At 100,000 items, popping takes seconds!
              In contrast, <code>collections.deque</code> is implemented in C as a doubly linked list of fixed-size 64-element blocks.
            </p>
          </div>

          {/* Architecture Comparison Diagram */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-danger-border bg-danger-subtle p-4 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-danger-text">
                Python List as FIFO Queue (O(N) Array Shift)
              </span>
              <pre className="text-xs font-mono bg-background p-3 rounded border border-border-subtle text-muted-foreground overflow-x-auto">
{`list.pop(0) removes element at index 0:
[item_0] [item_1] [item_2] ... [item_N]
   X       <--      <--           <--
CPython must shift N-1 pointers in RAM!
Latency: O(N) linear penalty on EVERY pop!`}
              </pre>
            </div>

            <div className="rounded-xl border border-success-border bg-success-subtle p-4 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-success-text">
                collections.deque (O(1) Block Unlinking)
              </span>
              <pre className="text-xs font-mono bg-background p-3 rounded border border-border-subtle text-foreground overflow-x-auto">
{`deque.popleft() unlinks from head block:
[Block 1 (64 objs)] <--> [Block 2] <--> [Block 3]
  ^ Pop from head directly!
Zero pointer shifting! Never moves other blocks!
Latency: Strict O(1) constant time!`}
              </pre>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs pt-2">
            <div className="p-3.5 rounded-xl border border-border-subtle bg-muted">
              <p className="font-semibold text-foreground mb-1">1. __missing__() Hook</p>
              <p className="text-muted-foreground"><code>defaultdict</code> overrides the C-level <code>__missing__(key)</code> hook to invoke <code>default_factory()</code> at native speed.</p>
            </div>
            <div className="p-3.5 rounded-xl border border-border-subtle bg-muted">
              <p className="font-semibold text-foreground mb-1">2. Zero __dict__ namedtuple</p>
              <p className="text-muted-foreground"><code>namedtuple</code> sets <code>__slots__ = ()</code>, bypassing dynamic dictionary allocation to match raw tuple memory.</p>
            </div>
            <div className="p-3.5 rounded-xl border border-border-subtle bg-muted">
              <p className="font-semibold text-foreground mb-1">3. Zero-Copy ChainMap</p>
              <p className="text-muted-foreground"><code>ChainMap</code> holds a list of dictionary references, performing hierarchical lookups without copying data.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Section 04: Container Comparison Matrix */}
      <section id="comparison-matrix" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <Boxes className="h-6 w-6 text-warning-text" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Container Matrix: Choosing the Right Data Structure
          </h2>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-border bg-muted font-bold uppercase tracking-wider text-foreground">
              <tr>
                <th className="p-3.5 sm:p-4">Container</th>
                <th className="p-3.5 sm:p-4">Underlying Engine</th>
                <th className="p-3.5 sm:p-4">Head / Left Op</th>
                <th className="p-3.5 sm:p-4">Tail / Right Op</th>
                <th className="p-3.5 sm:p-4">Primary Use Case</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle text-muted-foreground">
              <tr className="bg-primary-subtle">
                <td className="p-3.5 sm:p-4 font-bold text-foreground"><code>Counter</code></td>
                <td className="p-3.5 sm:p-4 font-mono">dict subclass</td>
                <td className="p-3.5 sm:p-4 font-mono">O(1) lookup</td>
                <td className="p-3.5 sm:p-4 font-mono">O(1) tally</td>
                <td className="p-3.5 sm:p-4">Frequency analysis, histograms, multiset arithmetic (+, -, &amp;, |).</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground"><code>defaultdict</code></td>
                <td className="p-3.5 sm:p-4 font-mono">dict subclass (__missing__)</td>
                <td className="p-3.5 sm:p-4 font-mono">O(1) auto-insert</td>
                <td className="p-3.5 sm:p-4 font-mono">O(1) lookup</td>
                <td className="p-3.5 sm:p-4">One-to-many grouping without manual <code>if key not in d:</code> guards.</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground"><code>deque</code></td>
                <td className="p-3.5 sm:p-4 font-mono">Doubly linked 64-ptr blocks</td>
                <td className="p-3.5 sm:p-4 font-mono text-success-text font-bold">O(1) push/pop</td>
                <td className="p-3.5 sm:p-4 font-mono text-success-text font-bold">O(1) push/pop</td>
                <td className="p-3.5 sm:p-4">High-throughput FIFO queues and fixed-capacity sliding window buffers.</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground"><code>namedtuple</code></td>
                <td className="p-3.5 sm:p-4 font-mono">tuple subclass (__slots__)</td>
                <td className="p-3.5 sm:p-4 font-mono">O(1) attr read</td>
                <td className="p-3.5 sm:p-4 font-mono">Immutable</td>
                <td className="p-3.5 sm:p-4">Lightweight domain models and database records with zero __dict__ RAM.</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground"><code>ChainMap</code></td>
                <td className="p-3.5 sm:p-4 font-mono">Mapping reference list</td>
                <td className="p-3.5 sm:p-4 font-mono">O(M) layered query</td>
                <td className="p-3.5 sm:p-4 font-mono">Writes to maps[0]</td>
                <td className="p-3.5 sm:p-4">Layered configuration cascades without deep copying.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 7. Section 05: Syntax Reference Sandbox */}
      <section id="syntax-reference" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <Sliders className="h-6 w-6 text-primary-text" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Interactive Syntax Reference Sandbox
          </h2>
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 border-b border-border-subtle pb-2">
            {[
              { id: "counter", label: "1. Counter & Algebra" },
              { id: "defaultdict", label: "2. defaultdict Grouping" },
              { id: "deque", label: "3. deque Ring Buffer" },
              { id: "namedtuple", label: "4. namedtuple Records" },
              { id: "chainmap", label: "5. ChainMap Overlays" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSyntaxTab(tab.id as any)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${focusRing} ${
                  syntaxTab === tab.id
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-muted hover:bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            {syntaxTab === "counter" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">Counter Frequency Analysis &amp; Multiset Math</h4>
                <p className="text-xs text-muted-foreground">
                  Automatic frequency tracking, top-N element retrieval, and arithmetic operations:
                </p>
                <CodeCard
                  code={`from collections import Counter

# 1. Automatic tallying of an iterable
words = ["apple", "banana", "apple", "cherry", "apple", "banana"]
counts = Counter(words)
print("Apple occurrences:", counts["apple"])
print("Missing item count:", counts["durian"]) # Returns 0, NOT KeyError!

# 2. Extract Top-K most common
print("Top 2 most common:", counts.most_common(2))

# 3. Counter arithmetic
cart_a = Counter(apples=4, oranges=2)
cart_b = Counter(apples=1, oranges=3, milk=2)
print("Combined carts (+):", cart_a + cart_b)
print("Cart A minus B (-):", cart_a - cart_b)`}
                  caption="Run Counter and multiset arithmetic"
                  expectedOutput="Apple occurrences: 3&#10;Missing item count: 0&#10;Top 2 most common: [('apple', 3), ('banana', 2)]&#10;Combined carts (+): Counter({'apples': 5, 'oranges': 5, 'milk': 2})&#10;Cart A minus B (-): Counter({'apples': 3})"
                  runnable={true}
                  lessonId="specialized-collections"
                />
              </div>
            )}

            {syntaxTab === "defaultdict" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">defaultdict: Zero-Boilerplate Accumulation</h4>
                <p className="text-xs text-muted-foreground">
                  Using <code>defaultdict(list)</code> and <code>defaultdict(int)</code> to accumulate records cleanly:
                </p>
                <CodeCard
                  code={`from collections import defaultdict

# 1. Grouping into lists: eliminates 'if key not in d:'
student_grades = [
    ("Alice", "A"), ("Bob", "B"), ("Carol", "A"), ("Dave", "C")
]

grade_map = defaultdict(list)
for student, grade in student_grades:
    grade_map[grade].append(student)

print("Grade Groups:")
for g, names in sorted(grade_map.items()):
    print(f"  Grade {g}: {names}")

# 2. Running numeric counters:
views = defaultdict(int)
views["homepage"] += 1
views["homepage"] += 5
print("Homepage Views:", views["homepage"])`}
                  caption="Test defaultdict grouping and counting"
                  expectedOutput="Grade Groups:&#10;  Grade A: ['Alice', 'Carol']&#10;  Grade B: ['Bob']&#10;  Grade C: ['Dave']&#10;Homepage Views: 6"
                  runnable={true}
                  lessonId="specialized-collections"
                />
              </div>
            )}

            {syntaxTab === "deque" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">collections.deque: Sliding Window Ring Buffer</h4>
                <p className="text-xs text-muted-foreground">
                  Demonstrating $O(1)$ push/pop at both ends and automatic eviction with <code>maxlen</code>:
                </p>
                <CodeCard
                  code={`from collections import deque

# 1. Bounded ring buffer: maxlen=3
recent_events = deque(maxlen=3)

for event_id in range(1, 6):
    recent_events.append(f"Event-{event_id}")
    print(f"Added Event-{event_id} -> Buffer:", list(recent_events))

# 2. O(1) double-ended queue operations:
task_queue = deque(["task_2", "task_3"])
task_queue.appendleft("urgent_task_1") # Push head
task_queue.append("task_4")            # Push tail

print("Pop head (O(1)):", task_queue.popleft())
print("Pop tail (O(1)):", task_queue.pop())
print("Remaining:       ", list(task_queue))`}
                  caption="Test deque bounded ring buffer and O(1) pops"
                  expectedOutput="Added Event-1 -> Buffer: ['Event-1']&#10;Added Event-2 -> Buffer: ['Event-1', 'Event-2']&#10;Added Event-3 -> Buffer: ['Event-1', 'Event-2', 'Event-3']&#10;Added Event-4 -> Buffer: ['Event-2', 'Event-3', 'Event-4']&#10;Added Event-5 -> Buffer: ['Event-3', 'Event-4', 'Event-5']&#10;Pop head (O(1)): urgent_task_1&#10;Pop tail (O(1)): task_4&#10;Remaining:        ['task_2', 'task_3']"
                  runnable={true}
                  lessonId="specialized-collections"
                />
              </div>
            )}

            {syntaxTab === "namedtuple" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">namedtuple: Zero-Overhead Immutable Records</h4>
                <p className="text-xs text-muted-foreground">
                  Dot-attribute access, immutability, tuple unpacking, and updates via <code>._replace()</code>:
                </p>
                <CodeCard
                  code={`from collections import namedtuple

# 1. Define Point namedtuple
Point = namedtuple("Point", ["x", "y", "label"])
pt = Point(10, 20, "Sensor_Alpha")

# 2. Access via dot notation and index
print(f"pt.x={pt.x}, pt.y={pt.y}, pt.label={pt.label}")
print("Tuple index [0]:", pt[0])

# 3. Tuple unpacking:
x_val, y_val, lbl = pt
print("Unpacked x:", x_val)

# 4. Updating fields: ._replace() returns a NEW instance
pt_moved = pt._replace(x=99)
print("Original pt.x:", pt.x)
print("Moved pt.x:   ", pt_moved.x)
print("As dict:      ", pt._asdict())`}
                  caption="Test namedtuple dot access and _replace"
                  expectedOutput="pt.x=10, pt.y=20, pt.label=Sensor_Alpha&#10;Tuple index [0]: 10&#10;Unpacked x: 10&#10;Original pt.x: 10&#10;Moved pt.x:    99&#10;As dict:       {'x': 10, 'y': 20, 'label': 'Sensor_Alpha'}"
                  runnable={true}
                  lessonId="specialized-collections"
                />
              </div>
            )}

            {syntaxTab === "chainmap" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">ChainMap: Cascading Layered Configuration</h4>
                <p className="text-xs text-muted-foreground">
                  Layered configuration resolution (CLI &rarr; Config File &rarr; Defaults) without data copying:
                </p>
                <CodeCard
                  code={`from collections import ChainMap

defaults = {"host": "localhost", "port": 8000, "workers": 4}
config_file = {"port": 8080, "ssl": True}
cli_flags = {"workers": 16}  # Highest precedence

# ChainMap resolves left to right (first match wins)
cfg = ChainMap(cli_flags, config_file, defaults)

print("Workers (from CLI):    ", cfg["workers"])
print("Port (from File):       ", cfg["port"])
print("Host (from Defaults):   ", cfg["host"])
print("SSL (from File):        ", cfg["ssl"])`}
                  caption="Test ChainMap layered configuration resolution"
                  expectedOutput="Workers (from CLI):     16&#10;Port (from File):        8080&#10;Host (from Defaults):    localhost&#10;SSL (from File):         True"
                  runnable={true}
                  lessonId="specialized-collections"
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 8. Section 06: Tiered Walkthroughs */}
      <section id="walkthroughs" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <Zap className="h-6 w-6 text-warning-text" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Tiered Walkthroughs: From Foundation to Mastery
          </h2>
        </div>

        <div className="space-y-6">
          {workedExamples.map((ex: any, idx: number) => {
            const parsed = parseTierHeading(ex.title || `Level ${idx + 1}`);
            return (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-card p-6 space-y-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2">
                    {parsed.tier ? (
                      <span className={parsed.tier.className}>
                        {parsed.tier.label}
                      </span>
                    ) : (
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary-subtle text-primary-text border border-primary-border">
                        Level {idx + 1}
                      </span>
                    )}
                    <h3 className="text-base font-bold text-foreground">
                      {parsed.cleanTitle}
                    </h3>
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">
                    Difficulty: {ex.difficulty || "Standard"}
                  </span>
                </div>

                <div className="space-y-2 text-sm text-muted-foreground">
                  <p><strong>Problem:</strong> {ex.problem || ex.description}</p>
                </div>

                <CodeCard
                  code={ex.solution || ex.code}
                  caption={`Walkthrough: ${parsed.cleanTitle}`}
                  expectedOutput={ex.output}
                  runnable={true}
                  lessonId="specialized-collections"
                  isWorkedExample={true}
                />

                {ex.explanation && (
                  <div className="rounded-xl border border-border-subtle bg-muted p-3.5 text-xs text-muted-foreground leading-relaxed">
                    <strong className="text-foreground">Architectural Insight: </strong>
                    {ex.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 9. Section 07: Anti-Patterns & Common Pitfalls */}
      <section id="anti-patterns" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <Bug className="h-6 w-6 text-danger-text" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Anti-Patterns &amp; Production Pitfalls
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {pitfalls.map((pf: any, idx: number) => {
            const parsed = parseTierHeading(pf.name || pf.title);
            const isBeginner = parsed.tier?.tone === "beginner";
            const isIntermediate = parsed.tier?.tone === "intermediate";
            return (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-card p-5 space-y-3.5 shadow-sm"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle
                    className={`h-4 w-4 shrink-0 ${
                      isBeginner
                        ? "text-success-text"
                        : isIntermediate
                        ? "text-warning-text"
                        : "text-danger-text"
                    }`}
                  />
                  <h3 className="text-sm font-bold text-foreground">
                    {parsed.cleanTitle}
                  </h3>
                </div>

                <div className="space-y-1.5">
                  <span className="text-2xs font-bold uppercase tracking-wider text-danger-text">
                    Defective Code Pattern
                  </span>
                  <pre className="text-xs font-mono bg-danger-subtle text-danger-text p-2.5 rounded-lg border border-danger-border overflow-x-auto">
                    {pf.bad_code || pf.buggy_code}
                  </pre>
                </div>

                <div className="space-y-1.5">
                  <span className="text-2xs font-bold uppercase tracking-wider text-success-text">
                    Hardened Production Fix
                  </span>
                  <pre className="text-xs font-mono bg-success-subtle text-success-text p-2.5 rounded-lg border border-success-border overflow-x-auto">
                    {pf.good_code || pf.how_to_fix}
                  </pre>
                </div>

                <div className="rounded-lg bg-muted p-2.5 text-xs text-muted-foreground">
                  <strong className="text-foreground">Why It Happens: </strong>
                  {pf.explanation || pf.why_it_happens}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 10. Section 08: Real-World Systems */}
      <section id="real-world" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <Server className="h-6 w-6 text-info-text" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Production Systems &amp; Industry Architecture
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {realWorld.map((rw: any, idx: number) => (
            <div
              key={idx}
              className="rounded-2xl border border-border bg-card p-5 space-y-3.5 shadow-sm flex flex-col justify-between"
            >
              <div className="space-y-2">
                <span className="text-3xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary-subtle text-primary-text border border-primary-border">
                  {rw.industry || "Cloud Systems"}
                </span>
                <h3 className="text-sm font-bold text-foreground">{rw.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {rw.company_context || rw.description}
                </p>
              </div>

              {rw.code && (
                <div className="space-y-2 pt-2">
                  <pre className="text-xs font-mono bg-muted p-2.5 rounded-lg border border-border-subtle text-foreground overflow-x-auto">
                    {rw.code}
                  </pre>
                  {rw.explanation && (
                    <p className="text-2xs text-muted-foreground">
                      {rw.explanation}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 11. Section 09: Industry Case Study */}
      <section id="case-study" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <Database className="h-6 w-6 text-primary-text" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Engineering Case Study: High-Throughput API Gateway Sliding Rate Limiter
          </h2>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 space-y-6">
          <div className="space-y-3">
            <h3 className="text-lg font-bold text-foreground">
              Architecture Analysis: Rolling 60-Second Sliding Windows with deque(maxlen=N)
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              At enterprise scale, edge API gateways protect backend microservices from denial-of-service spikes
              by bounding requests per client IP within a sliding 60-second window. Naive array implementations
              require sorting or slicing, causing extreme CPU spikes during traffic surges.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl border border-border-subtle bg-muted space-y-2">
              <h4 className="font-bold text-foreground flex items-center gap-1.5">
                <Cpu className="h-4 w-4 text-success-text" />
                1. Strict O(1) Sliding Eviction
              </h4>
              <p className="text-muted-foreground">
                By maintaining a <code>deque</code> of epoch millisecond timestamps per client IP, when a new request arrives,
                the engine loops <code>while timestamps and now - timestamps[0] &gt; 60000: timestamps.popleft()</code>.
                Unlinking expired timestamps runs in $O(1)$ without allocating intermediate list slices.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-border-subtle bg-muted space-y-2">
              <h4 className="font-bold text-foreground flex items-center gap-1.5">
                <Zap className="h-4 w-4 text-warning-text" />
                2. Automatic Bounded Allocation
              </h4>
              <p className="text-muted-foreground">
                Pairing <code>defaultdict(lambda: deque(maxlen=rate_limit))</code> guarantees that memory for each client IP
                is strictly bounded, preventing rogue crawlers from generating uncontrolled memory expansion.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 12. Section 10: Guided Exercises */}
      <section id="guided-exercises" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <Terminal className="h-6 w-6 text-primary-text" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Guided Labs: Hands-On Implementation
          </h2>
        </div>

        <RevealNotice message={secrets.noticeFor(labsPath)} />
        <div className="space-y-6">
          {guidedExercises.map((ex: any, idx: number) => {
            const isRevealed = revealedSolutions[ex.id] || false;
            const isHintShown = revealedHints[ex.id] || false;
            const labHint = secrets.get<string>(`${labsPath}.${idx}.hint`);
            const labTests = secrets.get<string>(`${labsPath}.${idx}.tests`);
            return (
              <div
                key={ex.id || idx}
                className="rounded-2xl border border-border bg-card p-6 space-y-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-primary-subtle text-primary-text border border-primary-border">
                      Lab {idx + 1}
                    </span>
                    <h3 className="text-base font-bold text-foreground">{ex.title}</h3>
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">
                    Difficulty: {ex.difficulty}
                  </span>
                </div>

                <p className="text-sm text-muted-foreground leading-relaxed">
                  {ex.problem || ex.prompt}
                </p>

                {/* Hints */}
                {isHintShown && labHint && (
                  <div className="rounded-xl border border-warning-border bg-warning-subtle p-4 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-warning-text flex items-center gap-1.5">
                      <Lightbulb className="h-3.5 w-3.5" />
                      Implementation Hint
                    </span>
                    <p className="text-xs text-muted-foreground">{labHint}</p>
                  </div>
                )}

                {/* Starter Code */}
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-foreground">Starter Workspace</span>
                  <CodeCard
                    code={ex.starter_code}
                    caption={`Lab ${idx + 1} Starter Code`}
                    runnable={true}
                    lessonId="specialized-collections"
                  />
                </div>

                {/* Test Verification */}
                {isRevealed && labTests && (
                  <div className="rounded-xl border border-border-subtle bg-muted p-4 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Verification Test Cases
                    </span>
                    <pre className="text-xs font-mono text-muted-foreground overflow-x-auto">
                      {labTests}
                    </pre>
                  </div>
                )}

                {/* Solution Toggle */}
                <div className="pt-2">
                  <button
                    onClick={() => toggleHint(ex.id, idx)}
                    className={`mr-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-accent text-xs font-semibold text-foreground transition-colors ${focusRing}`}
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    {isHintShown ? "Hide Hint" : "Show Hint"}
                  </button>
                  <button
                    onClick={() => toggleSolution(ex.id, idx)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-accent text-xs font-semibold text-foreground transition-colors ${focusRing}`}
                  >
                    {isRevealed ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        Hide Reference Solution
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        Reveal Reference Solution
                      </>
                    )}
                  </button>

                  {isRevealed && (
                    <div className="mt-3 space-y-2">
                      <span className="text-xs font-semibold text-success-text">
                        Production Reference Implementation
                      </span>
                      <CodeCard
                        code={secrets.get<string>(`${labsPath}.${idx}.solution_code`) ?? ""}
                        caption={`Lab ${idx + 1} Solution`}
                        runnable={true}
                        lessonId="specialized-collections"
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 13. Section 11: Practice Tasks */}
      <section id="practice-tasks" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <ListChecks className="h-6 w-6 text-info-text" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Independent Practice Tasks
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-sm flex flex-col justify-between">
            <div className="space-y-2">
              <span className="text-3xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-success-subtle text-success-text border border-success-border">
                Task 1 &bull; Easy
              </span>
              <h3 className="text-sm font-bold text-foreground">Token Frequency Normalizer</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Build a text normalizer that processes a paragraph, strips non-alphabetic chars, and uses
                <code>Counter.most_common()</code> to emit top terms and vocabulary diversity metrics.
              </p>
            </div>
            <div className="text-2xs text-muted-foreground font-mono bg-muted p-2.5 rounded-lg border border-border-subtle">
              Target: Counter.most_common(k)
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-sm flex flex-col justify-between">
            <div className="space-y-2">
              <span className="text-3xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-warning-subtle text-warning-text border border-warning-border">
                Task 2 &bull; Medium
              </span>
              <h3 className="text-sm font-bold text-foreground">Multi-Dimensional Tree Store</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Implement a recursive <code>tree = lambda: defaultdict(tree)</code> nested store to represent
                filesystem folder hierarchies and calculate directory subtree item tallies.
              </p>
            </div>
            <div className="text-2xs text-muted-foreground font-mono bg-muted p-2.5 rounded-lg border border-border-subtle">
              Target: Recursive defaultdict(tree)
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-sm flex flex-col justify-between">
            <div className="space-y-2">
              <span className="text-3xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-danger-subtle text-danger-text border border-danger-border">
                Task 3 &bull; Hard
              </span>
              <h3 className="text-sm font-bold text-foreground">Zero-Copy Config Layer Stack</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Build a multi-level execution sandbox context manager using <code>ChainMap.new_child()</code>.
                Local variable modifications must stay confined to the child map without mutating the parent context.
              </p>
            </div>
            <div className="text-2xs text-muted-foreground font-mono bg-muted p-2.5 rounded-lg border border-border-subtle">
              Target: ChainMap.new_child() scope isolation
            </div>
          </div>
        </div>
      </section>

      {/* 14. Section 12: Key Takeaways & Cheat Sheet */}
      <section id="takeaways-glossary" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <FileText className="h-6 w-6 text-primary-text" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Key Takeaways &amp; Quick Cheat Sheet
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-success-text" />
              Core Invariants &amp; Rules
            </h3>
            <ul className="space-y-2 text-xs text-muted-foreground">
              {((lessonData as any).key_takeaways || (lessonData as any).keyTakeaways || []).map((point: string, pIdx: number) => (
                <li key={pIdx} className="flex items-start gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-success mt-1.5 shrink-0" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
              <Hash className="h-4 w-4 text-primary-text" />
              Cheat Sheet Reference
            </h3>
            <div className="space-y-1.5 font-mono text-xs text-muted-foreground">
              {[
                "Counter(iterable), Automatic frequency tallying.",
                "counter.most_common(k), O(N log k) top-k heap query.",
                "defaultdict(factory), Auto-insert default on missing key.",
                "deque(maxlen=N), Strict O(1) double-ended circular buffer.",
                "namedtuple(name, fields), Zero-__dict__ immutable record.",
                "ChainMap(*maps), Zero-copy layered dictionary search.",
                "OrderedDict.move_to_end(k), LRU cache eviction ordering."
              ].map((cs: string, cIdx: number) => (
                <div key={cIdx} className="p-2 rounded bg-muted border border-border-subtle">
                  {cs}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 15. Section 13: Quiz Booster */}
      <section id="quiz-booster" className="space-y-6 scroll-mt-28">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <ListChecks className="h-6 w-6 text-info-text" />
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              Interactive Quiz Assessment ({additionalQuizzes.length} Questions)
            </h2>
          </div>
          <div className="text-xs text-muted-foreground font-mono">
            Answered: {Object.keys(quizSubmitted).length} / {additionalQuizzes.length}
          </div>
        </div>

        <RevealNotice message={secrets.noticeFor(quizPath)} />
        <div className="space-y-6">
          {additionalQuizzes.map((qItem: any, qIdx: number) => {
            const isSubmitted = quizSubmitted[qItem.id] || false;
            const selectedOpt = selectedAnswers[qItem.id];
            const quizAnswer = secrets.get<number>(`${quizPath}.${qIdx}.answer`);
            const quizExplain = secrets.get<string>(`${quizPath}.${qIdx}.explain`);
            const isCorrect = selectedOpt === quizAnswer;

            return (
              <div
                key={qItem.id || qIdx}
                className={`rounded-2xl border p-5 sm:p-6 space-y-4 transition-colors ${
                  isSubmitted
                    ? isCorrect
                      ? "border-success-border bg-success-subtle"
                      : "border-danger-border bg-danger-subtle"
                    : "border-border bg-card"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                    Question {qIdx + 1} of {additionalQuizzes.length}
                  </span>
                  <span className="text-xs font-mono uppercase text-muted-foreground">
                    Kind: {qItem.kind} &bull; {qItem.difficulty}
                  </span>
                </div>

                <div
                  className="text-sm font-medium text-foreground leading-relaxed [&_pre]:p-2.5 [&_pre]:my-2 [&_pre]:bg-muted [&_pre]:rounded-lg [&_pre]:text-xs [&_pre]:font-mono"
                  dangerouslySetInnerHTML={{ __html: qItem.q }}
                />

                <div className="space-y-2">
                  {qItem.options.map((opt: string, optIdx: number) => {
                    const isSelected = selectedOpt === optIdx;
                    let optStyle =
                      "border-border-subtle hover:border-primary-border hover:bg-accent text-foreground";

                    if (isSubmitted) {
                      if (optIdx === quizAnswer) {
                        optStyle = "border-success bg-success-subtle text-success-text font-semibold";
                      } else if (isSelected) {
                        optStyle = "border-danger bg-danger-subtle text-danger-text font-semibold";
                      } else {
                        optStyle = "border-border-subtle opacity-50 text-muted-foreground";
                      }
                    } else if (isSelected) {
                      optStyle = "border-primary bg-primary-subtle text-primary-text font-semibold";
                    }

                    return (
                      <button
                        key={optIdx}
                        onClick={() => handleSelectOption(qItem.id, optIdx)}
                        disabled={isSubmitted}
                        className={`w-full text-left p-3 rounded-xl border text-xs sm:text-sm transition-all flex items-start gap-2.5 ${focusRing} ${optStyle}`}
                      >
                        <span className="font-mono text-xs opacity-60 mt-0.5 shrink-0">
                          {String.fromCharCode(65 + optIdx)}.
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2">
                  {!isSubmitted ? (
                    <button
                      onClick={() => handleCheckQuiz(qItem.id, qIdx)}
                      disabled={selectedOpt === undefined}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${focusRing} ${
                        selectedOpt !== undefined
                          ? "bg-primary text-primary-foreground shadow-sm hover:opacity-90"
                          : "bg-muted text-muted-foreground cursor-not-allowed"
                      }`}
                    >
                      Verify Answer
                    </button>
                  ) : (
                    <div className="flex items-center gap-3">
                      <span
                        className={`text-xs font-bold flex items-center gap-1.5 ${
                          isCorrect
                            ? "text-success-text"
                            : "text-danger-text"
                        }`}
                      >
                        {isCorrect ? (
                          <>
                            <CheckCircle2 className="h-4 w-4" /> Correct!
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="h-4 w-4" /> Incorrect
                          </>
                        )}
                      </span>
                      <button
                        onClick={() => handleResetQuiz(qItem.id)}
                        className={`text-xs text-muted-foreground hover:text-foreground underline ${focusRing}`}
                      >
                        Retry
                      </button>
                    </div>
                  )}
                </div>

                {isSubmitted && quizExplain && (
                  <div className="rounded-xl border border-border-subtle bg-muted p-3 text-xs text-muted-foreground leading-relaxed">
                    <strong className="text-foreground">Explanation: </strong>
                    {quizExplain}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 16. Section 14: Study Guide & FAQ */}
      <section id="faq-reference" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <Lightbulb className="h-6 w-6 text-warning-text" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Common questions
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            {
              question: "Why does accessing d[missing] in defaultdict mutate the dictionary?",
              answer: "defaultdict implements the __missing__(key) protocol. When a key is requested via brackets d[key], if absent, Python calls default_factory(), stores the resulting object in the dictionary, and returns it. To read without modifying, use 'key in d' or d.get(key)."
            },
            {
              question: "Why is deque.popleft() O(1) while list.pop(0) is O(N)?",
              answer: "A list is a contiguous memory array; removing index 0 forces CPython to shift all subsequent element pointers left. A deque is a doubly-linked list of 64-element blocks; popping left simply unlinks the front element or block in constant time."
            },
            {
              question: "Why does pt.x = 5 fail on a namedtuple?",
              answer: "namedtuples are genuine subclasses of tuple and inherit tuple's strict immutability. To produce an updated record, use pt._replace(x=5), which allocates and returns a new namedtuple instance."
            },
            {
              question: "How does Counter.most_common(k) avoid sorting the entire dataset?",
              answer: "Counter.most_common(k) uses heapq.nlargest internally. This extracts the top-k elements in O(N log k) time and O(k) memory, vastly outperforming a full O(N log N) sort when k is much smaller than N."
            }
          ].map((faqItem: any, fIdx: number) => (
            <div
              key={fIdx}
              className="rounded-2xl border border-border bg-card p-5 space-y-2.5 shadow-sm"
            >
              <h3 className="text-sm font-bold text-foreground flex items-start gap-2">
                <span className="text-highlight-text font-mono font-bold">Q{fIdx + 1}:</span>
                <span>{faqItem.question}</span>
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed pl-6">
                {faqItem.answer}
              </p>
            </div>
          ))}
        </div>
      </section>

    </div>
  );
}
