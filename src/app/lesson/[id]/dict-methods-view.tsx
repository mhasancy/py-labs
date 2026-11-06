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
  GitMerge,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/dict-methods.json";
import { useLessonSecrets } from "./use-lesson-secrets";
import { parseTierHeading } from "@/lib/level-tiers";
import { LessonHeader } from "@/components/lesson-frame";
import { focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "Foundations" },
  { id: "syntax-anatomy", label: "Syntax Anatomy" },
  { id: "execution-architecture", label: "Merging Engine" },
  { id: "comparison-matrix", label: "Method Matrix" },
  { id: "syntax-reference", label: "Syntax Sandbox" },
  { id: "walkthroughs", label: "Walkthroughs" },
  { id: "anti-patterns", label: "Anti-Patterns" },
  { id: "real-world", label: "Production Systems" },
  { id: "case-study", label: "Config Merger" },
  { id: "guided-exercises", label: "Guided Labs" },
  { id: "practice-tasks", label: "Practice Tasks" },
  { id: "takeaways-glossary", label: "Key Takeaways" },
  { id: "quiz-booster", label: "Quiz Booster" },
  { id: "faq-reference", label: "Questions" },
];

export function DictMethodsView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
  const secrets = useLessonSecrets(lesson.id, signedIn);
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || (lessonData as any).worked_examples || [];
  const pitfalls = enriched.common_pitfalls || (lessonData as any).common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const guidedExercises = enriched.exercises || (lessonData as any).exercises || [];
  const additionalQuizzes = enriched.quiz_questions || [];
  // Secret paths mirror the arrays rendered above (enriched content wins).
  const labsPath = enriched.exercises ? "enriched_content.exercises" : "exercises";
  const boosterPath = "enriched_content.quiz_questions";

  // Syntax sandbox tab state
  const [syntaxTab, setSyntaxTab] = useState<"merging" | "setdefault" | "pop" | "copy" | "diffing">("merging");

  // Solution display state
  const [revealedSolutions, setRevealedSolutions] = useState<Record<string, boolean>>({});
  const toggleSolution = async (id: string, idx: number) => {
    if (!revealedSolutions[id] && !(await secrets.reveal(`${labsPath}.${idx}.solution`))) return;
    setRevealedSolutions((prev) => ({ ...prev, [id]: !prev[id] }));
  };
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});
  const toggleHints = async (id: string, idx: number) => {
    if (!revealedHints[id] && !(await secrets.reveal(`${labsPath}.${idx}.hints`, `${labsPath}.${idx}.test_cases`))) return;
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
    if (!(await secrets.reveal(`${boosterPath}.${qIdx}.answer`, `${boosterPath}.${qIdx}.explain`))) return;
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
              In production Python microservices, distributed architectures, and data engineering pipelines,
              dictionaries are rarely static. Services constantly merge multi-tiered configuration layers
              (defaults, environment flags, dynamic cluster overrides), compute delta diffs between database models,
              and group high-throughput streaming events.
            </p>
            <p>
              In Python 3.9+, <strong className="text-foreground">PEP 584</strong> introduced dedicated dictionary
              merge operators (<code>|</code> and <code>|=</code>), replacing legacy unpacking tricks like <code>&#123;**d1, **d2&#125;</code>.
              These operators are not merely cosmetic: they retain subclass types, provide deterministic right-hand precedence,
              and make dictionary algebra as natural as numeric arithmetic.
            </p>
            <div className="rounded-xl border border-info-border bg-info-subtle p-4 text-xs space-y-2">
              <span className="font-semibold text-info-text flex items-center gap-1.5">
                <GitMerge className="h-4 w-4" />
                The Merge Operator Invariant: Rightmost Operand Wins
              </span>
              <p className="text-muted-foreground">
                In any merge expression <code>merged = base | overrides</code>, if a key exists in both dictionaries,
                the right-hand value strictly takes precedence (<code>merged[k] = overrides[k]</code>). Neither <code>base</code> nor
                <code>overrides</code> is mutated.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-success-text" />
              Method Mechanics &amp; Guarantees
            </h3>
            <ul className="space-y-2.5 text-xs text-muted-foreground">
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-success mt-1.5 shrink-0" />
                <span><strong>Binary Merge (<code>|</code>):</strong> Allocates a brand new dictionary. Pure function with zero mutation side effects.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-success mt-1.5 shrink-0" />
                <span><strong>Augmented Update (<code>|=</code>):</strong> Mutates the left-hand dictionary in place, reusing its internal hash buckets.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-success mt-1.5 shrink-0" />
                <span><strong>Single-Pass <code>setdefault()</code>:</strong> Searches and lazily inserts default values without redundant hash lookups.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-success mt-1.5 shrink-0" />
                <span><strong>Shallow Copy Warning:</strong> <code>dict.copy()</code> only clones the top-level container; nested sub-dictionaries share pointer addresses!</span>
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
            Syntax Anatomy &amp; Core Operations
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-text">PEP 584 Merging</span>
              <span className="text-3xs font-mono text-muted-foreground">Python 3.9+</span>
            </div>
            <pre className="text-xs font-mono bg-muted p-3 rounded-lg border border-border-subtle text-foreground overflow-x-auto">
{`# 1. Binary merge operator (|): produces new dict
defaults = {"host": "localhost", "port": 8000}
overrides = {"port": 443, "ssl": True}
config = defaults | overrides
# Result: {'host': 'localhost', 'port': 443, 'ssl': True}

# 2. In-place update operator (|=): mutates defaults in place
defaults |= overrides`}
            </pre>
            <p className="text-xs text-muted-foreground">
              Clean, readable, and type-safe. Right-hand operand resolves all key collisions cleanly.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-success-text">Accumulator &amp; Deletion</span>
              <span className="text-3xs font-mono text-muted-foreground">O(1) Mechanics</span>
            </div>
            <pre className="text-xs font-mono bg-muted p-3 rounded-lg border border-border-subtle text-foreground overflow-x-auto">
{`# 1. setdefault: query and lazy insertion in one lookup
catalog = {}
catalog.setdefault("electronics", []).append("laptop")

# 2. Safe pop with fallback default
val = catalog.pop("apparel", [])  # Returns [], no KeyError!

# 3. LIFO popitem: removes last inserted pair
catalog["books"] = ["python-guide"]
last_pair = catalog.popitem()  # ('books', ['python-guide'])`}
            </pre>
            <p className="text-xs text-muted-foreground">
              <code>setdefault()</code> avoids double-lookup performance overhead when accumulating values.
            </p>
          </div>
        </div>
      </section>

      {/* 5. Section 03: Merging Architecture & Shallow Overwrite Pitfall */}
      <section id="execution-architecture" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <Cpu className="h-6 w-6 text-success-text" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            CPython Execution Architecture: Shallow vs. Deep Merging
          </h2>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 space-y-6">
          <div className="space-y-3">
            <h3 className="text-base font-bold text-foreground">
              The Critical Blind Spot: Why | and .update() Obliterate Nested Sub-Trees
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Both Python&apos;s <code>.update()</code> method and PEP 584&apos;s <code>|</code> operator perform <strong>shallow merges</strong>.
              They operate strictly on the top-level keys. If both dictionaries contain a nested dictionary under the same key,
              the right-hand child completely replaces the left-hand child, destroying all non-conflicting inner keys!
            </p>
          </div>

          {/* Architecture Comparison Diagram */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-danger-border bg-danger-subtle p-4 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-danger-text">
                The Shallow Merge Blind Spot (base | overrides)
              </span>
              <pre className="text-xs font-mono bg-background p-3 rounded border border-border-subtle text-muted-foreground overflow-x-auto">
{`base = {"db": {"host": "localhost", "port": 5432}}
override = {"db": {"port": 9999}}

merged = base | override

Result:
merged = {"db": {"port": 9999}}
# FATAL: 'host' was completely deleted from memory!`}
              </pre>
            </div>

            <div className="rounded-xl border border-success-border bg-success-subtle p-4 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-success-text">
                The Hardened Recursive Deep-Merge Pattern
              </span>
              <pre className="text-xs font-mono bg-background p-3 rounded border border-border-subtle text-foreground overflow-x-auto">
{`def deep_merge(base: dict, overrides: dict) -> dict:
    merged = base.copy()
    for k, v in overrides.items():
        if k in merged and isinstance(merged[k], dict) and isinstance(v, dict):
            merged[k] = deep_merge(merged[k], v)
        else:
            merged[k] = v
    return merged

Result:
{"db": {"host": "localhost", "port": 9999}} # Preserved!`}
              </pre>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs pt-2">
            <div className="p-3.5 rounded-xl border border-border-subtle bg-muted">
              <p className="font-semibold text-foreground mb-1">1. Memory Allocation</p>
              <p className="text-muted-foreground"><code>d1 | d2</code> allocates a brand new dictionary table sized to hold <code>len(d1) + len(d2)</code> entries.</p>
            </div>
            <div className="p-3.5 rounded-xl border border-border-subtle bg-muted">
              <p className="font-semibold text-foreground mb-1">2. Pointer Copying</p>
              <p className="text-muted-foreground">Values are copied by object reference. Nested lists or dicts still share pointers unless <code>deepcopy()</code> is run.</p>
            </div>
            <div className="p-3.5 rounded-xl border border-border-subtle bg-muted">
              <p className="font-semibold text-foreground mb-1">3. Right-Hand Precedence</p>
              <p className="text-muted-foreground">CPython iterates over <code>d2</code>, overwriting existing hash slots if <code>hash(k)</code> matches an entry in <code>d1</code>.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Section 04: Comparison Matrix */}
      <section id="comparison-matrix" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <Boxes className="h-6 w-6 text-warning-text" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Method Matrix: Comparing Mutation &amp; Merging Approaches
          </h2>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-border bg-muted font-bold uppercase tracking-wider text-foreground">
              <tr>
                <th className="p-3.5 sm:p-4">Method / Operator</th>
                <th className="p-3.5 sm:p-4">Mutates In Place?</th>
                <th className="p-3.5 sm:p-4">Returns</th>
                <th className="p-3.5 sm:p-4">Collision Policy</th>
                <th className="p-3.5 sm:p-4">Ideal Use Case</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle text-muted-foreground">
              <tr className="bg-primary-subtle">
                <td className="p-3.5 sm:p-4 font-bold text-foreground"><code>d1 | d2</code> (PEP 584)</td>
                <td className="p-3.5 sm:p-4 text-success-text font-semibold">No</td>
                <td className="p-3.5 sm:p-4 font-mono">New dict</td>
                <td className="p-3.5 sm:p-4 font-semibold text-primary-text">Right operand wins</td>
                <td className="p-3.5 sm:p-4">Pure functions, config merging where inputs must remain immutable.</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground"><code>d1 |= d2</code></td>
                <td className="p-3.5 sm:p-4 text-danger-text font-semibold">Yes (mutates d1)</td>
                <td className="p-3.5 sm:p-4 font-mono">None (or d1)</td>
                <td className="p-3.5 sm:p-4 font-semibold text-primary-text">Right operand wins</td>
                <td className="p-3.5 sm:p-4">Memory-efficient in-place batch updates on large active caches.</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground"><code>d.update(other)</code></td>
                <td className="p-3.5 sm:p-4 text-danger-text font-semibold">Yes (mutates d)</td>
                <td className="p-3.5 sm:p-4 font-mono">None</td>
                <td className="p-3.5 sm:p-4 font-semibold text-primary-text">Argument wins</td>
                <td className="p-3.5 sm:p-4">Legacy in-place update, accepts keyword arguments <code>d.update(a=1)</code>.</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground"><code>d.setdefault(k, v)</code></td>
                <td className="p-3.5 sm:p-4 text-warning-text font-semibold">Conditional</td>
                <td className="p-3.5 sm:p-4 font-mono">Value at key</td>
                <td className="p-3.5 sm:p-4">Existing key untouched</td>
                <td className="p-3.5 sm:p-4">Single-pass grouping into lists/sets without double lookup.</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground"><code>copy.deepcopy(d)</code></td>
                <td className="p-3.5 sm:p-4 text-success-text font-semibold">No</td>
                <td className="p-3.5 sm:p-4 font-mono">Cloned dict</td>
                <td className="p-3.5 sm:p-4">N/A</td>
                <td className="p-3.5 sm:p-4">Deeply isolated replication of nested configuration trees.</td>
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
              { id: "merging", label: "1. PEP 584 Merging" },
              { id: "setdefault", label: "2. setdefault() Idiom" },
              { id: "pop", label: "3. Safe Extraction & Pop" },
              { id: "copy", label: "4. Shallow vs Deep Copy" },
              { id: "diffing", label: "5. View Schema Diffing" },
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
            {syntaxTab === "merging" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">PEP 584 Union Operators (| and |=)</h4>
                <p className="text-xs text-muted-foreground">
                  Comparing immutable binary merge <code>d1 | d2</code> with in-place augmented update <code>d1 |= d2</code>:
                </p>
                <CodeCard
                  code={`base = {"host": "localhost", "port": 8000, "debug": True}
overrides = {"port": 443, "ssl": True}

# 1. Binary merge (|): creates brand new dictionary
merged = base | overrides
print("Merged:", merged)
print("Base untouched:", base["port"])  # Still 8000!

# 2. In-place merge (|=): mutates base directly
base |= overrides
print("Base after |=:", base)`}
                  caption="Run PEP 584 merge operators"
                  expectedOutput="Merged: {'host': 'localhost', 'port': 443, 'debug': True, 'ssl': True}&#10;Base untouched: 8000&#10;Base after |=: {'host': 'localhost', 'port': 443, 'debug': True, 'ssl': True}"
                  runnable={true}
                  lessonId="dict-methods"
                />
              </div>
            )}

            {syntaxTab === "setdefault" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">The setdefault() Accumulator Idiom</h4>
                <p className="text-xs text-muted-foreground">
                  Grouping items into partitioned lists with a single hash lookup instead of an <code>if key not in d:</code> double lookup:
                </p>
                <CodeCard
                  code={`workers_by_dept = {}

employees = [
    ("Alice", "Engineering"),
    ("Bob", "Sales"),
    ("Carol", "Engineering"),
    ("Dave", "Marketing")
]

for name, dept in employees:
    # Single-pass lookup & initialization:
    workers_by_dept.setdefault(dept, []).append(name)

print("Department Roster:")
for dept, names in sorted(workers_by_dept.items()):
    print(f"  {dept:<15}: {', '.join(names)}")`}
                  caption="Test single-pass setdefault accumulator"
                  expectedOutput="Department Roster:&#10;  Engineering    : Alice, Carol&#10;  Marketing      : Dave&#10;  Sales          : Bob"
                  runnable={true}
                  lessonId="dict-methods"
                />
              </div>
            )}

            {syntaxTab === "pop" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">Safe Extraction: pop(), popitem(), and clear()</h4>
                <p className="text-xs text-muted-foreground">
                  Safely removing keys with fallback defaults and inspecting LIFO removal:
                </p>
                <CodeCard
                  code={`session = {"token": "xyz987", "user": "alex", "role": "admin"}

# 1. pop() removes and returns value
auth_token = session.pop("token")

# 2. pop() with default prevents KeyError
ip_addr = session.pop("ip_address", "127.0.0.1")

# 3. popitem() removes last inserted pair (LIFO)
last_pair = session.popitem()

print(f"Auth Token: {auth_token}")
print(f"IP Address: {ip_addr}")
print(f"LIFO Pair:  {last_pair}")
print(f"Remaining:  {session}")`}
                  caption="Test pop, fallback default, and popitem"
                  expectedOutput="Auth Token: xyz987&#10;IP Address: 127.0.0.1&#10;LIFO Pair:  ('role', 'admin')&#10;Remaining:  {'user': 'alex'}"
                  runnable={true}
                  lessonId="dict-methods"
                />
              </div>
            )}

            {syntaxTab === "copy" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">Shallow Copy vs. Deep Copy Mutability</h4>
                <p className="text-xs text-muted-foreground">
                  Demonstrating how <code>dict.copy()</code> leaks nested state mutations, while <code>copy.deepcopy()</code> guarantees complete isolation:
                </p>
                <CodeCard
                  code={`import copy

original = {"service": "api", "settings": {"timeout": 30}}

# 1. Shallow copy: 'settings' dictionary address is shared!
shallow = original.copy()
shallow["settings"]["timeout"] = 999
print("Shallow mutation leaked into original:", original["settings"]["timeout"])

# 2. Deep copy: completely isolated recursive clone!
deep = copy.deepcopy(original)
deep["settings"]["timeout"] = 15
print("Deep mutation isolated:", original["settings"]["timeout"], "vs deep:", deep["settings"]["timeout"])`}
                  caption="Compare shallow copy vs deepcopy"
                  expectedOutput="Shallow mutation leaked into original: 999&#10;Deep mutation isolated: 999 vs deep: 15"
                  runnable={true}
                  lessonId="dict-methods"
                />
              </div>
            )}

            {syntaxTab === "diffing" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">View Set Algebra for Schema Diffing</h4>
                <p className="text-xs text-muted-foreground">
                  Using <code>.items()</code> and <code>.keys()</code> set algebra to detect unchanged, added, and modified fields:
                </p>
                <CodeCard
                  code={`schema_v1 = {"host": "localhost", "port": 80, "ssl": False, "env": "dev"}
schema_v2 = {"host": "localhost", "port": 443, "ssl": True, "region": "us-east"}

# 1. Identical key-value pairs (Intersection of items)
identical = schema_v1.items() & schema_v2.items()

# 2. Added keys in schema_v2
added_keys = schema_v2.keys() - schema_v1.keys()

# 3. Deleted keys in schema_v2
deleted_keys = schema_v1.keys() - schema_v2.keys()

print("Identical Pairs: ", identical)
print("Added Keys:      ", added_keys)
print("Deleted Keys:    ", deleted_keys)`}
                  caption="Execute schema diffing with dictionary views"
                  expectedOutput="Identical Pairs:  {('env', 'dev'), ('host', 'localhost')}&#10;Added Keys:       {'region'}&#10;Deleted Keys:     {'env'}"
                  runnable={true}
                  lessonId="dict-methods"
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
                    Difficulty: {ex.difficulty}
                  </span>
                </div>

                <div className="space-y-2 text-sm text-muted-foreground">
                  <p><strong>Problem:</strong> {ex.problem}</p>
                </div>

                <CodeCard
                  code={ex.solution}
                  caption={`Walkthrough: ${parsed.cleanTitle}`}
                  expectedOutput={ex.output}
                  runnable={true}
                  lessonId="dict-methods"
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
            const parsed = parseTierHeading(pf.name);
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
                    {pf.buggy_code}
                  </pre>
                  <p className="text-2xs font-mono text-danger-text">
                    Error Behavior: {pf.error_behavior}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <span className="text-2xs font-bold uppercase tracking-wider text-success-text">
                    Hardened Production Fix
                  </span>
                  <pre className="text-xs font-mono bg-success-subtle text-success-text p-2.5 rounded-lg border border-success-border overflow-x-auto">
                    {pf.how_to_fix}
                  </pre>
                </div>

                <div className="rounded-lg bg-muted p-2.5 text-xs text-muted-foreground">
                  <strong className="text-foreground">Why It Happens: </strong>
                  {pf.why_it_happens}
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
                  {rw.industry}
                </span>
                <h3 className="text-sm font-bold text-foreground">{rw.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {rw.company_context}
                </p>
              </div>

              <div className="space-y-2 pt-2">
                <pre className="text-xs font-mono bg-muted p-2.5 rounded-lg border border-border-subtle text-foreground overflow-x-auto">
                  {rw.code}
                </pre>
                <p className="text-2xs text-muted-foreground">
                  {rw.explanation}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 11. Section 09: Industry Case Study */}
      <section id="case-study" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <Database className="h-6 w-6 text-primary-text" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Engineering Case Study: Multi-Tier Config Loading &amp; Schema Evolution
          </h2>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 space-y-6">
          <div className="space-y-3">
            <h3 className="text-lg font-bold text-foreground">
              Microservice Architecture: Cascading Config Overrides &amp; Schema Drift Detection
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Modern containerized cloud platforms resolve application configuration dynamically across
              multiple infrastructure tiers: internal container defaults &rarr; cluster Helm chart values &rarr;
              per-environment ConfigMaps &rarr; secret managers.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl border border-border-subtle bg-muted space-y-2">
              <h4 className="font-bold text-foreground flex items-center gap-1.5">
                <GitMerge className="h-4 w-4 text-info-text" />
                1. Chained PEP 584 Cascades
              </h4>
              <p className="text-muted-foreground">
                Chaining <code>resolved = defaults | cluster_cfg | env_vars | cli_args</code> provides clean,
                readable precedence where later operands overwrite earlier layers without mutating shared templates in place.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-border-subtle bg-muted space-y-2">
              <h4 className="font-bold text-foreground flex items-center gap-1.5">
                <Cpu className="h-4 w-4 text-success-text" />
                2. Automated Schema Drift Diffing
              </h4>
              <p className="text-muted-foreground">
                Before applying hot reloads, systems diff deployed configurations against active runtime state using
                view set algebra: <code>v_new.keys() - v_old.keys()</code> identifies new feature gates, while
                <code>v_old.keys() - v_new.keys()</code> flags deprecated flags pending clean teardown.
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
            const hintsShown = revealedHints[ex.id] || false;
            const labHints = secrets.get<string[]>(`${labsPath}.${idx}.hints`) ?? [];
            const labTests = secrets.get<{ input: string; expected: string }[]>(`${labsPath}.${idx}.test_cases`) ?? [];
            const labSolution = secrets.get<string>(`${labsPath}.${idx}.solution`);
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
                  {ex.prompt}
                </p>

                {ex.hintCount > 0 && (
                  <button
                    onClick={() => toggleHints(ex.id, idx)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-accent text-xs font-semibold text-foreground transition-colors ${focusRing}`}
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    {hintsShown ? "Hide Hints & Test Cases" : `Show Hints & Test Cases (${ex.hintCount} hints)`}
                  </button>
                )}

                {/* Hints */}
                {hintsShown && labHints.length > 0 && (
                  <div className="rounded-xl border border-warning-border bg-warning-subtle p-4 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-warning-text flex items-center gap-1.5">
                      <Lightbulb className="h-3.5 w-3.5" />
                      Implementation Hints
                    </span>
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      {labHints.map((hint: string, hIdx: number) => (
                        <li key={hIdx} className="flex items-start gap-2">
                          <span className="h-1 w-1 rounded-full bg-warning mt-2 shrink-0" />
                          <span>{hint}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Starter Code */}
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-foreground">Starter Workspace</span>
                  <CodeCard
                    code={ex.starter_code}
                    caption={`Lab ${idx + 1} Starter Code`}
                    runnable={true}
                    lessonId="dict-methods"
                  />
                </div>

                {/* Test Cases */}
                {hintsShown && labTests.length > 0 && (
                  <div className="rounded-xl border border-border-subtle bg-muted p-4 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Verification Test Cases
                    </span>
                    <div className="space-y-1.5 text-xs font-mono">
                      {labTests.map((tc, tIdx) => (
                        <div key={tIdx} className="flex items-center justify-between text-muted-foreground border-b border-border-subtle pb-1 last:border-0 last:pb-0">
                          <span>{tc.input}</span>
                          <span className="text-primary-text font-semibold">&rarr; {tc.expected}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Solution Toggle */}
                <div className="pt-2">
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

                  {isRevealed && labSolution !== undefined && (
                    <div className="mt-3 space-y-2">
                      <span className="text-xs font-semibold text-success-text">
                        Production Reference Implementation
                      </span>
                      <CodeCard
                        code={labSolution}
                        caption={`Lab ${idx + 1} Solution`}
                        runnable={true}
                        lessonId="dict-methods"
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
              <h3 className="text-sm font-bold text-foreground">Bidirectional Dict Inverter</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Write a function <code>invert_mapping(d: dict[str, str]) -&gt; dict[str, str]</code> that reverses
                keys and values. If duplicate values exist, raise a <code>ValueError</code> to ensure strict bijection.
              </p>
            </div>
            <div className="text-2xs text-muted-foreground font-mono bg-muted p-2.5 rounded-lg border border-border-subtle">
              Target: Bijection validation + comprehension
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-sm flex flex-col justify-between">
            <div className="space-y-2">
              <span className="text-3xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-warning-subtle text-warning-text border border-warning-border">
                Task 2 &bull; Medium
              </span>
              <h3 className="text-sm font-bold text-foreground">Event Partition Accumulator</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Build a stream batching processor. Given an event list with <code>severity</code> levels,
                use <code>setdefault()</code> to partition events into a dictionary mapping severity to lists of payloads.
              </p>
            </div>
            <div className="text-2xs text-muted-foreground font-mono bg-muted p-2.5 rounded-lg border border-border-subtle">
              Target: Single-pass setdefault grouping
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-sm flex flex-col justify-between">
            <div className="space-y-2">
              <span className="text-3xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-danger-subtle text-danger-text border border-danger-border">
                Task 3 &bull; Hard
              </span>
              <h3 className="text-sm font-bold text-foreground">Recursive Deep Config Flattener</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Implement a multi-level JSON merger and flattener. Accept arbitrary nested dictionary depths,
                merge them without destructive overwriting, and emit dot-notated environment strings.
              </p>
            </div>
            <div className="text-2xs text-muted-foreground font-mono bg-muted p-2.5 rounded-lg border border-border-subtle">
              Target: Recursive tree traversal + merge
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
              {(enriched.key_takeaways || []).map((point: string, pIdx: number) => (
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
              {(enriched.cheat_sheet_reference || []).map((cs: string, cIdx: number) => (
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

        <RevealNotice message={secrets.noticeFor(boosterPath)} />
        <div className="space-y-6">
          {additionalQuizzes.map((qItem: any, qIdx: number) => {
            const isSubmitted = quizSubmitted[qItem.id] || false;
            const selectedOpt = selectedAnswers[qItem.id];
            const answerKey = secrets.get<number>(`${boosterPath}.${qIdx}.answer`);
            const explainText = secrets.get<string>(`${boosterPath}.${qIdx}.explain`);
            const isCorrect = selectedOpt === answerKey;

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
                      if (optIdx === answerKey) {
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

                {isSubmitted && explainText && (
                  <div className="rounded-xl border border-border-subtle bg-muted p-3 text-xs text-muted-foreground leading-relaxed">
                    <strong className="text-foreground">Explanation: </strong>
                    {explainText}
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
          {(enriched.faq || []).map((faqItem: any, fIdx: number) => (
            <div
              key={fIdx}
              className="rounded-2xl border border-border bg-card p-5 space-y-2.5 shadow-sm"
            >
              <h3 className="text-sm font-bold text-foreground flex items-start gap-2">
                <span className="text-warning-text font-mono font-bold">Q{fIdx + 1}:</span>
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
