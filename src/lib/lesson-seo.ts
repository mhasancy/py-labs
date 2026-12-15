/**
 * Search-facing titles and descriptions for lessons, and the structured data
 * a lesson page carries.
 *
 * A lesson's visible title ("Definite iteration and for loops") is written for
 * a learner who is already inside the course. People searching type the
 * words they know ("python for loop"), so each lesson gets a short search
 * title that leads with those words. The root layout's template adds
 * " · PyLabs", so every title here stays at or under 53 characters and the
 * whole tab title under about 62. tests/lesson-seo.test.ts holds these rules.
 */

import { canonicalUrl } from "@/lib/seo";

export const LESSON_SEO_TITLES: Readonly<Record<string, string>> = {
  "what-is-python": "What is Python? A beginner's introduction",
  "first-program": "Your first Python program: print() and comments",
  "variables-constants": "Python variables and constants, with examples",
  "data-types-conversion": "Python data types and type conversion",
  "operators": "Python operators and expressions, with examples",
  "input-output": "Python input() and f-string output, with examples",
  "strings": "Python strings: indexing, slicing and quotes",
  "string-methods": "Python string methods: split, join, strip, replace",
  "if-else": "Python if, elif and else statements, with examples",
  "for-loop": "Python for loops: range(), enumerate() and examples",
  "while-break-continue": "Python while loops, break and continue",
  "lists": "Python lists: indexing, slicing, append and sort",
  "tuples": "Python tuples and unpacking, with examples",
  "sets": "Python sets: remove duplicates, union, intersection",
  "dictionaries": "Python dictionaries: get(), items() and examples",
  "nested-data-structures": "Nested lists and dictionaries in Python",
  "comprehensions": "Python list comprehensions, with examples",
  "functions": "Python functions: def, parameters and return",
  "function-arguments": "Python function arguments: keyword, default, *args",
  "lambda-builtins": "Python lambda, map, filter, sorted and zip",
  "recursion": "Python recursion and scope, explained with examples",
  "modules-packages": "Python modules, packages and import",
  "errors-exceptions": "Python errors and tracebacks, explained",
  "try-except-blocks": "Python try, except, else and finally",
  "custom-exceptions": "Raise and define custom exceptions in Python",
  "assert-defensive": "Python assert and defensive programming",
  "big-o-plain-words": "Big-O in plain words: how fast code grows, in Python",
  "binary-search": "Binary search in Python, step by step",
  "insertion-sort": "Insertion sort in Python, with a trace table",
  "merge-sort": "Merge sort in Python: split, sort and merge",
  "stacks": "Python stacks: last in, first out with a list",
  "queues": "Python queues: deque, popleft and first in, first out",
  "assert-tests": "Test Python code with assert: cases and messages",
  "unittest-basics": "Python unittest: test classes, assertEqual and setUp",
  "doctest-examples": "Python doctest: examples that test themselves",
  "dataclasses-intro": "Python dataclasses: fields, defaults and frozen",
  "enum-choices": "Python enums: name, value and a fixed set of choices",
  "sqlite-first-database": "Python sqlite3: make a table, insert rows, select",
  "sqlite-questions": "SQL with Python: WHERE, ORDER BY, COUNT and SUM",
  "text-bar-chart": "Python text bar chart: repeat, ljust and scale",
  "numpy-first-array": "Python NumPy arrays: shape, dtype and slicing",
  "numpy-whole-array-math": "Python NumPy maths: sum, mean and boolean masks",
  "matplotlib-first-chart": "Python Matplotlib: your first bar and line chart",
  "matplotlib-chart-from-data": "Python Matplotlib charts from dicts, SQLite and NumPy",
  "file-handling": "Read and write text files in Python",
  "csv-processing": "Read and write CSV files in Python",
  "json-handling": "Python JSON: load, dump, loads and dumps",
  "pathlib-files": "Python pathlib: paths, folders and files",
  "context-managers": "Python with statement and context managers",
  "encodings-binary": "Python text encodings, UTF-8, bytes and binary",
  "datetime-dates": "Python datetime: dates, times and strftime",
  "random-module": "Python random module and secrets, with examples",
  "regex-basics": "Python regular expressions (re module) for beginners",
  "regex-advanced": "Advanced Python regex: groups, lookarounds, flags",
  "oop-classes": "Python classes and objects for beginners",
  "init-self-attributes": "Python __init__, self and attributes",
  "inheritance": "Python inheritance, super() and overriding",
  "encapsulation-property": "Python encapsulation and @property",
  "methods-class-static": "Python classmethod and staticmethod",
  "dunder-methods": "Python dunder methods: __repr__, __eq__, __add__",
  "iterators-generators": "Python iterators, iter() and next()",
  "generator-expressions": "Python generator expressions and lazy evaluation",
  "generators-yield": "Python generators and yield, with examples",
  "itertools-tools": "Python itertools: chain, groupby, islice and more",
  "specialized-collections": "Python collections: Counter, defaultdict, deque",
  "decorators": "Python decorators explained, with examples",
  "type-annotations": "Python type hints and annotations",
  "pattern-matching": "Python match case: structural pattern matching",
  "data-pipeline": "Build a data pipeline in Python with generators",
  "project-bank-account": "Python OOP project: bank account system",
  "project-caesar-cipher": "Python project: Caesar cipher encrypt and decrypt",
  "project-expense-tracker": "Python project: expense tracker with CSV",
  "project-guessing-game": "Python project: number guessing game",
  "project-log-analyzer": "Python project: server log analyzer with regex",
  "project-password-generator": "Python project: secure password generator",
  "project-tip-calculator": "Python project: tip calculator and bill splitter",
  "project-todo-list": "Python project: to-do list manager",
  "standard-algorithms": "Linear search, bubble sort and totals in Python",
  "validation-checks": "Validation checks in Python: range, type, format",
  "test-data": "Normal, extreme and boundary test data in Python",
  "two-d-lists": "Python 2D lists: rows, columns and nested loops",
  "pseudocode-to-python": "Exam pseudocode to Python, step by step",
  "project-word-stats": "Python project: word counter and text statistics",
};

/** The search title for a lesson, falling back to its visible title. */
export function lessonSeoTitle(lessonId: string, fallback: string): string {
  return LESSON_SEO_TITLES[lessonId] ?? fallback;
}

/** Longest description a results page shows before it cuts the text. */
export const DESCRIPTION_MAX = 155;

/**
 * Trims a sentence to fit a search result: whole words only, ending on a full
 * stop. Inline code backticks are dropped because snippets show them raw.
 */
export function seoDescription(text: string, max: number = DESCRIPTION_MAX): string {
  const plain = text.replace(/`/g, "").replace(/\s+/g, " ").trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max - 1);
  const atWord = cut.slice(0, Math.max(cut.lastIndexOf(" "), 0)).replace(/[\s,;:.]+$/, "");
  return `${atWord || cut}.`;
}

type FaqItem = { question: string; answer: string };

/**
 * LearningResource and FAQPage data for one lesson page. The FAQ entries are
 * the lesson's own "Common questions", which the page renders as open-able
 * questions, so the markup always matches what a reader can see.
 */
export function lessonJsonLd(input: {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  path: string;
  courseName: string;
  coursePath: string;
  moduleTitle: string;
  faq?: FaqItem[];
  /** ISO date the lesson content last changed; the page shows the same date. */
  dateModified?: string;
}) {
  const url = canonicalUrl(input.path);
  const graph: Record<string, unknown>[] = [
    {
      "@type": "LearningResource",
      "@id": `${url}#lesson`,
      url,
      name: input.title,
      description: seoDescription(input.summary),
      learningResourceType: "Lesson",
      educationalLevel: input.courseName,
      inLanguage: "en",
      isAccessibleForFree: true,
      timeRequired: `PT${Math.max(1, Math.round(input.minutes))}M`,
      ...(input.dateModified ? { dateModified: input.dateModified } : {}),
      about: { "@type": "Thing", name: "Python (programming language)" },
      isPartOf: {
        "@type": "Course",
        name: input.courseName,
        url: canonicalUrl(input.coursePath),
      },
      provider: { "@id": "https://pylabs.mahadi.net/#organization" },
    },
  ];
  const faq = (input.faq ?? []).filter((item) => item.question?.trim() && item.answer?.trim());
  if (faq.length) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${url}#faq`,
      mainEntity: faq.map((item) => ({
        "@type": "Question",
        name: item.question.replace(/`/g, ""),
        acceptedAnswer: { "@type": "Answer", text: item.answer.replace(/`/g, "") },
      })),
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

/**
 * A reference entry's search title: "Python str.split() method: syntax and
 * examples". The bare name ("split()") is shared by several types, so the
 * signature's dotted name keeps every title unique.
 */
export function referenceSeoTitle(entry: { name: string; signature?: string }, category: string): string {
  const base = (entry.signature ?? "").split("(")[0].trim();
  const name = base ? `${base}()` : entry.name;
  const kind = category === "builtin" ? "function" : "method";
  return `Python ${name} ${kind}: syntax and examples`;
}
