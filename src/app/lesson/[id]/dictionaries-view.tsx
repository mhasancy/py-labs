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
  Key,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/dictionaries.json";
import { useLessonSecrets } from "./use-lesson-secrets";
import { parseTierHeading } from "@/lib/level-tiers";
import { LessonHeader } from "@/components/lesson-frame";
import { focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "Foundations" },
  { id: "syntax-anatomy", label: "Syntax Anatomy" },
  { id: "execution-architecture", label: "Compact Hash Table" },
  { id: "comparison-matrix", label: "Collection Matrix" },
  { id: "syntax-reference", label: "Syntax Sandbox" },
  { id: "walkthroughs", label: "Walkthroughs" },
  { id: "anti-patterns", label: "Anti-Patterns" },
  { id: "real-world", label: "Production Systems" },
  { id: "case-study", label: "In-Memory Cache" },
  { id: "guided-exercises", label: "Guided Labs" },
  { id: "practice-tasks", label: "Practice Tasks" },
  { id: "takeaways-glossary", label: "Key Takeaways" },
  { id: "quiz-booster", label: "Quiz Booster" },
  { id: "faq-reference", label: "Questions" },
];

export function DictionariesView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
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
  const [syntaxTab, setSyntaxTab] = useState<"construction" | "retrieval" | "mutation" | "views" | "algebra">("construction");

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
              A Python <strong className="text-foreground">dictionary (<code>dict</code>)</strong> is an associative array
              mapping unique, immutable <strong className="text-foreground">keys</strong> to arbitrary <strong className="text-foreground">values</strong>.
              Unlike sequence collections (lists and tuples) where items are accessed via positional indices (<code>0, 1, 2, ...</code>),
              dictionaries allow instantaneous $O(1)$ access using semantic keys: <code>user[&quot;email&quot;]</code>, <code>metrics[&quot;p99_latency&quot;]</code>,
              or coordinate tuples <code>coords[(40.7128, -74.0060)]</code>.
            </p>
            <p>
              Underneath Python&apos;s surface, dictionaries are the engine that runs the language itself. Module namespaces,
              class attribute tables (<code>__dict__</code>), function keyword arguments (<code>**kwargs</code>), and global variable scopes
              (<code>globals()</code>) are all implemented directly as Python dictionaries.
            </p>
            <div className="rounded-xl border border-primary-border bg-primary-subtle p-4 text-xs space-y-2">
              <span className="font-semibold text-primary-text flex items-center gap-1.5">
                <Zap className="h-4 w-4" />
                Guaranteed Insertion Order (Python 3.7+ / PEP 468)
              </span>
              <p className="text-muted-foreground">
                Since Python 3.7 (originally an implementation detail in CPython 3.6), dictionaries are guaranteed by the language specification
                to strictly preserve insertion order. When you iterate over a dictionary, items yield in the exact order they were inserted.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-success-text" />
              Dictionary Invariant Rules
            </h3>
            <ul className="space-y-2.5 text-xs text-muted-foreground">
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-success mt-1.5 shrink-0" />
                <span><strong>Key Immutability:</strong> Keys must be hashable (implementing <code>__hash__()</code> and <code>__eq__()</code>). Strings, numbers, and frozen tuples are allowed; lists and dicts are not.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-success mt-1.5 shrink-0" />
                <span><strong>Key Uniqueness:</strong> Inserting a duplicate key silently overwrites the previous value at that key.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-success mt-1.5 shrink-0" />
                <span><strong>Value Arbitrariness:</strong> Values can be any Python object, mutable or immutable, nested to arbitrary depth.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-success mt-1.5 shrink-0" />
                <span><strong>Dynamic View Objects:</strong> <code>keys()</code>, <code>values()</code>, and <code>items()</code> return live views that reflect updates without copying memory.</span>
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
            Syntax Anatomy &amp; Construction Paradigms
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-text">Literal &amp; Constructor</span>
              <span className="text-3xs font-mono text-muted-foreground">Standard &amp; Clean</span>
            </div>
            <pre className="text-xs font-mono bg-muted p-3 rounded-lg border border-border-subtle text-foreground overflow-x-auto">
{`# 1. Standard literal syntax
user = {"id": 101, "role": "admin", "active": True}

# 2. Keyword constructor (clean identifiers)
params = dict(timeout=30, retries=3, debug=False)

# 3. From iterable of key-value 2-tuples
pairs = dict([("region", "us-east-1"), ("tier", "p2")])`}
            </pre>
            <p className="text-xs text-muted-foreground">
              Literal syntax <code>&#123;&quot;a&quot;: 1&#125;</code> compiles down to the <code>BUILD_MAP</code> CPython bytecode instruction,
              making it measurably faster than invoking the callable <code>dict()</code> constructor.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-warning-text">Zip Pairing &amp; Comprehensions</span>
              <span className="text-3xs font-mono text-muted-foreground">Dynamic Generation</span>
            </div>
            <pre className="text-xs font-mono bg-muted p-3 rounded-lg border border-border-subtle text-foreground overflow-x-auto">
{`# 1. Parallel iterable pairing with zip()
headers = ["Host", "User-Agent", "Accept"]
values = ["api.pylabs.org", "curl/8.1", "*/*"]
req_headers = dict(zip(headers, values))

# 2. Dictionary comprehension with filtering
squares = {x: x**2 for x in range(6) if x % 2 == 0}
# Result: {0: 0, 2: 4, 4: 16}`}
            </pre>
            <p className="text-xs text-muted-foreground">
              <code>dict(zip(keys, values))</code> cleanly fuses two equal-length iterables in $O(N)$ linear time without manual indexing.
            </p>
          </div>
        </div>
      </section>

      {/* 5. Section 03: CPython Hash Table & Compact Dict Architecture */}
      <section id="execution-architecture" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <Cpu className="h-6 w-6 text-success-text" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            CPython Architecture: The PEP 468 Compact Hash Table
          </h2>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 space-y-6">
          <div className="space-y-3">
            <h3 className="text-base font-bold text-foreground">
              How PEP 468 Slashed Dict Memory by 25% and Guaranteed Order
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Prior to Python 3.6, CPython implemented dictionaries as a classic sparse hash table where each row in an allocated 
              bucket table held a full 24-byte struct <code>(hash, key_ptr, value_ptr)</code>. To maintain $O(1)$ lookups without excessive collisions,
              hash tables maintain a low load factor ($&lt; 66\%$), leaving roughly one-third of the array completely empty (<code>DKIX_EMPTY</code>),
              wasting massive RAM and causing iteration order to depend on memory address hashes.
            </p>
          </div>

          {/* Architecture Comparison Diagram */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-danger-border bg-danger-subtle p-4 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-danger-text">
                Legacy Sparse Table (Python &lt; 3.6): 24-Byte Waste
              </span>
              <pre className="text-xs font-mono bg-background p-3 rounded border border-border-subtle text-muted-foreground overflow-x-auto">
{`Slot  Hash       Key        Value
------------------------------------------
0     -          EMPTY      EMPTY    <-- 24 bytes wasted!
1     1928471    "name"     "Alice"  <-- 24 bytes
2     -          EMPTY      EMPTY    <-- 24 bytes wasted!
3     8391024    "role"     "Admin"  <-- 24 bytes
4     -          EMPTY      EMPTY    <-- 24 bytes wasted!

Result: Massive memory waste + Non-deterministic order`}
              </pre>
            </div>

            <div className="rounded-xl border border-success-border bg-success-subtle p-4 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-success-text">
                Modern Compact Dict (PEP 468, 3.7+): Dense + Sparse
              </span>
              <pre className="text-xs font-mono bg-background p-3 rounded border border-border-subtle text-foreground overflow-x-auto">
{`# 1. Sparse Indices Array (tiny int8 integers):
indices = [-1,  0, -1,  1, -1, -1, -1, -1]  # 1 byte each!

# 2. Dense Entries Array (Contiguous, packed in order):
entries = [
  Row 0: [hash("name"), "name", "Alice"],
  Row 1: [hash("role"), "role", "Admin"]
]

Result: 20-25% RAM savings + Strict Insertion Order!`}
              </pre>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs pt-2">
            <div className="p-3.5 rounded-xl border border-border-subtle bg-muted">
              <p className="font-semibold text-foreground mb-1">1. Hash Computation</p>
              <p className="text-muted-foreground">CPython calls <code>hash(key)</code>. SipHash randomized per process prevents HashDoS collision attacks.</p>
            </div>
            <div className="p-3.5 rounded-xl border border-border-subtle bg-muted">
              <p className="font-semibold text-foreground mb-1">2. Sparse Index Lookup</p>
              <p className="text-muted-foreground"><code>slot = hash &amp; (table_size - 1)</code>. Reads the byte at <code>indices[slot]</code>.</p>
            </div>
            <div className="p-3.5 rounded-xl border border-border-subtle bg-muted">
              <p className="font-semibold text-foreground mb-1">3. Dense Array Access</p>
              <p className="text-muted-foreground">Uses the index to directly fetch <code>entries[index]</code>. Checks identity (<code>is</code>) then equality (<code>==</code>).</p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Section 04: Comparison Matrix */}
      <section id="comparison-matrix" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border pb-3">
          <Boxes className="h-6 w-6 text-warning-text" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Collection Matrix: When to Use Dict vs Others
          </h2>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-border bg-muted font-bold uppercase tracking-wider text-foreground">
              <tr>
                <th className="p-3.5 sm:p-4">Data Structure</th>
                <th className="p-3.5 sm:p-4">Key / Index Type</th>
                <th className="p-3.5 sm:p-4">Lookup Cost</th>
                <th className="p-3.5 sm:p-4">Insertion Order</th>
                <th className="p-3.5 sm:p-4">Primary Use Case</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle text-muted-foreground">
              <tr className="bg-primary-subtle">
                <td className="p-3.5 sm:p-4 font-bold text-foreground flex items-center gap-1.5">
                  <Key className="h-3.5 w-3.5 text-primary-text" />
                  <code>dict</code>
                </td>
                <td className="p-3.5 sm:p-4 font-mono">Any Hashable Key</td>
                <td className="p-3.5 sm:p-4 font-mono font-semibold text-success-text">O(1) Avg</td>
                <td className="p-3.5 sm:p-4 font-semibold text-success-text">Yes (3.7+)</td>
                <td className="p-3.5 sm:p-4">Key-value mappings, entity records, JSON API payloads, fast associative lookup.</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground"><code>list</code></td>
                <td className="p-3.5 sm:p-4 font-mono">Integer Index (0..N-1)</td>
                <td className="p-3.5 sm:p-4 font-mono">O(1) by index, O(N) by value</td>
                <td className="p-3.5 sm:p-4 font-semibold text-success-text">Yes</td>
                <td className="p-3.5 sm:p-4">Ordered sequences, stacks, dynamic buffers, queues.</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground"><code>set</code></td>
                <td className="p-3.5 sm:p-4 font-mono">No keys (values only)</td>
                <td className="p-3.5 sm:p-4 font-mono font-semibold text-success-text">O(1) Avg</td>
                <td className="p-3.5 sm:p-4 text-danger-text font-semibold">No</td>
                <td className="p-3.5 sm:p-4">Deduplication, membership testing, Venn set algebra.</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground"><code>collections.defaultdict</code></td>
                <td className="p-3.5 sm:p-4 font-mono">Any Hashable Key</td>
                <td className="p-3.5 sm:p-4 font-mono font-semibold text-success-text">O(1) Avg</td>
                <td className="p-3.5 sm:p-4 font-semibold text-success-text">Yes (3.7+)</td>
                <td className="p-3.5 sm:p-4">Grouping and accumulation without manual <code>setdefault()</code> guards.</td>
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
              { id: "construction", label: "1. Construction" },
              { id: "retrieval", label: "2. Retrieval & Containment" },
              { id: "mutation", label: "3. Mutation & Update" },
              { id: "views", label: "4. Deletion & Eviction" },
              { id: "algebra", label: "5. View Set Algebra" },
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
            {syntaxTab === "construction" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">Dictionary Construction Idioms</h4>
                <p className="text-xs text-muted-foreground">
                  Five distinct ways to construct dictionaries depending on data source, memory efficiency, and readability:
                </p>
                <CodeCard
                  code={`# 1. Standard literal (fastest CPython bytecode)
d1 = {"host": "localhost", "port": 5432}

# 2. Keyword constructor (clean strings)
d2 = dict(host="localhost", port=5432)

# 3. From key-value 2-tuples
d3 = dict([("status", 200), ("reason", "OK")])

# 4. Uniform default initialization
d4 = dict.fromkeys(["cpu_pct", "mem_pct", "disk_pct"], 0.0)

# 5. Parallel iterable pairing with zip()
keys = ["lat", "lon", "elev"]
vals = [37.7749, -122.4194, 16]
geo = dict(zip(keys, vals))

print("Literal:", d1)
print("Fromkeys:", d4)
print("Zipped Geo:", geo)`}
                  caption="Run construction paradigms"
                  expectedOutput="Literal: {'host': 'localhost', 'port': 5432}&#10;Fromkeys: {'cpu_pct': 0.0, 'mem_pct': 0.0, 'disk_pct': 0.0}&#10;Zipped Geo: {'lat': 37.7749, 'lon': -122.4194, 'elev': 16}"
                  runnable={true}
                  lessonId="dictionaries"
                />
              </div>
            )}

            {syntaxTab === "retrieval" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">Safe Retrieval &amp; O(1) Containment</h4>
                <p className="text-xs text-muted-foreground">
                  Comparing direct index lookup, safe <code>.get()</code> with fallback, and key vs value containment:
                </p>
                <CodeCard
                  code={`profile = {"username": "alex_dev", "tier": "premium"}

# 1. Direct indexing: raises KeyError if missing
user = profile["username"]

# 2. Safe .get(): returns fallback without exception
email = profile.get("email", "support@pylabs.org")
custom_val = profile.get("phone") # defaults to None

# 3. Key containment: O(1) hash table lookup
has_tier = "tier" in profile  # True

# 4. Value containment: O(N) linear table scan!
is_premium = "premium" in profile.values()  # True

print(f"Username: {user}")
print(f"Email (fallback): {email}")
print(f"Phone (absent): {custom_val}")
print(f"'tier' in profile: {has_tier}")
print(f"'premium' in profile.values(): {is_premium}")`}
                  caption="Compare direct vs get vs membership"
                  expectedOutput="Username: alex_dev&#10;Email (fallback): support@pylabs.org&#10;Phone (absent): None&#10;'tier' in profile: True&#10;'premium' in profile.values(): True"
                  runnable={true}
                  lessonId="dictionaries"
                />
              </div>
            )}

            {syntaxTab === "mutation" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">Mutation, In-Place Updates &amp; Merges</h4>
                <p className="text-xs text-muted-foreground">
                  Mutating keys, batch updating with <code>.update()</code>, and Python 3.9+ merge operators:
                </p>
                <CodeCard
                  code={`cache = {"item_1": 100, "item_2": 200}

# 1. Insert new key or update existing key
cache["item_3"] = 300
cache["item_1"] = 150  # Overwritten

# 2. Batch update from another dictionary
cache.update({"item_4": 400, "item_2": 250})

# 3. Python 3.9+ union merge operators
overrides = {"item_5": 500, "item_1": 999}
merged = cache | overrides  # Creates new dict; right-hand side takes precedence

print("Cache:", cache)
print("Merged with overrides:", merged)`}
                  caption="Test dictionary mutation and merge operators"
                  expectedOutput="Cache: {'item_1': 150, 'item_2': 250, 'item_3': 300, 'item_4': 400}&#10;Merged with overrides: {'item_1': 999, 'item_2': 250, 'item_3': 300, 'item_4': 400, 'item_5': 500}"
                  runnable={true}
                  lessonId="dictionaries"
                />
              </div>
            )}

            {syntaxTab === "views" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">Deletion, Safe Pop &amp; LIFO Eviction</h4>
                <p className="text-xs text-muted-foreground">
                  Understanding <code>del</code>, <code>pop()</code>, and <code>popitem()</code> in modern Python:
                </p>
                <CodeCard
                  code={`stack_store = {"job_a": "queued", "job_b": "running", "job_c": "completed"}

# 1. del: removes key, raises KeyError if absent
del stack_store["job_a"]

# 2. pop: removes key and returns value (with optional default)
status_b = stack_store.pop("job_b")
missing = stack_store.pop("unknown_job", "NOT_FOUND")

# 3. popitem: removes and returns last (key, value) in LIFO order
last_k, last_v = stack_store.popitem()

print(f"Popped status_b: {status_b}")
print(f"Safe pop missing: {missing}")
print(f"LIFO popitem: {last_k} -> {last_v}")
print(f"Remaining store: {stack_store}")`}
                  caption="Test del, pop, and LIFO popitem"
                  expectedOutput="Popped status_b: running&#10;Safe pop missing: NOT_FOUND&#10;LIFO popitem: job_c -> completed&#10;Remaining store: {}"
                  runnable={true}
                  lessonId="dictionaries"
                />
              </div>
            )}

            {syntaxTab === "algebra" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">Dynamic Dictionary Views &amp; Set Algebra</h4>
                <p className="text-xs text-muted-foreground">
                  Dictionary <code>.keys()</code> and <code>.items()</code> views support set operators (<code>&amp;</code>, <code>|</code>, <code>-</code>, <code>^</code>):
                </p>
                <CodeCard
                  code={`dev_config = {"host": "localhost", "port": 8000, "debug": True, "log": "DEBUG"}
prod_config = {"host": "0.0.0.0", "port": 443, "ssl": True, "log": "WARN"}

# Set intersection (&): shared keys
shared_keys = dev_config.keys() & prod_config.keys()

# Set difference (-): keys unique to dev
dev_exclusive = dev_config.keys() - prod_config.keys()

# Symmetric difference (^): keys not in both
divergent_keys = dev_config.keys() ^ prod_config.keys()

print("Shared Keys:     ", sorted(shared_keys))
print("Dev-Only Keys:   ", sorted(dev_exclusive))
print("Divergent Keys:  ", sorted(divergent_keys))`}
                  caption="Execute dictionary view set algebra"
                  expectedOutput="Shared Keys:      ['host', 'log', 'port']&#10;Dev-Only Keys:    ['debug']&#10;Divergent Keys:   ['debug', 'ssl']"
                  runnable={true}
                  lessonId="dictionaries"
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
                  lessonId="dictionaries"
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
            Engineering Case Study: High-Throughput In-Memory Key-Value Caching
          </h2>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 space-y-6">
          <div className="space-y-3">
            <h3 className="text-lg font-bold text-foreground">
              Architecture Analysis: Redis-Style In-Memory Store with LIFO Trimming
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              In latency-critical distributed architectures, applications avoid relational database bottlenecks by buffering
              frequently queried objects inside in-memory key-value stores. Python dictionaries are the ideal backbone
              because CPython compact hash maps guarantee $O(1)$ amortized read and write performance.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl border border-border-subtle bg-muted space-y-2">
              <h4 className="font-bold text-foreground flex items-center gap-1.5">
                <Zap className="h-4 w-4 text-warning-text" />
                1. Avoiding Mutation Invalidation
              </h4>
              <p className="text-muted-foreground">
                When evicting expired keys during batch purges, code must never call <code>del d[k]</code> while directly
                iterating over <code>d.items()</code>. Snapshotting the target keys into an immutable list with
                <code>[k for k, v in d.items() if expired]</code> prevents catastrophic <code>RuntimeError: dictionary changed size</code> crashes.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-border-subtle bg-muted space-y-2">
              <h4 className="font-bold text-foreground flex items-center gap-1.5">
                <Cpu className="h-4 w-4 text-success-text" />
                2. Constant-Time Capacity Limiting
              </h4>
              <p className="text-muted-foreground">
                When cache memory reaches its limit, <code>dict.popitem()</code> evicts the last inserted element in $O(1)$ constant time
                by popping directly from the tail of CPython&apos;s dense entries array, eliminating costly array shifts.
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
                    lessonId="dictionaries"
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
                        lessonId="dictionaries"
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
              <h3 className="text-sm font-bold text-foreground">Nested Config Flattener</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Write a function <code>flatten_dict(d: dict, sep: str = &quot;.&quot;) -&gt; dict</code> that transforms
                a nested dictionary like <code>&#123;&quot;db&quot;: &#123;&quot;host&quot;: &quot;localhost&quot;, &quot;port&quot;: 5432&#125;&#125;</code> into
                a flat dictionary <code>&#123;&quot;db.host&quot;: &quot;localhost&quot;, &quot;db.port&quot;: 5432&#125;</code>.
              </p>
            </div>
            <div className="text-2xs text-muted-foreground font-mono bg-muted p-2.5 rounded-lg border border-border-subtle">
              Target: Recursion + dict unpacking
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-sm flex flex-col justify-between">
            <div className="space-y-2">
              <span className="text-3xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-warning-subtle text-warning-text border border-warning-border">
                Task 2 &bull; Medium
              </span>
              <h3 className="text-sm font-bold text-foreground">Multi-Key Composite Indexer</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Build an in-memory indexer for user event records. Given a list of event dictionaries,
                index them by composite tuple key <code>(user_id, event_type)</code> to enable instant $O(1)$ event history lookups.
              </p>
            </div>
            <div className="text-2xs text-muted-foreground font-mono bg-muted p-2.5 rounded-lg border border-border-subtle">
              Target: Tuple keys + setdefault()
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-sm flex flex-col justify-between">
            <div className="space-y-2">
              <span className="text-3xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-danger-subtle text-danger-text border border-danger-border">
                Task 3 &bull; Hard
              </span>
              <h3 className="text-sm font-bold text-foreground">LRU Cache with Move-to-End</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Implement a Least-Recently-Used (LRU) cache using a standard Python dictionary.
                When a key is read or updated, delete and reinsert it so that <code>next(iter(d))</code> always yields the oldest key.
              </p>
            </div>
            <div className="text-2xs text-muted-foreground font-mono bg-muted p-2.5 rounded-lg border border-border-subtle">
              Target: Insertion order manipulation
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
