#!/usr/bin/env tsx
/**
 * Update all 72 lesson titles across:
 * 1. data/curriculum/enriched/ (all 12 module files)
 * 2. content/lessons/ (all 72 lesson files)
 * 3. content/enriched/ (all 72 lesson files)
 * 4. content/m1.json through m12.json (via convert-enriched-to-blocks pipeline)
 * 
 * Usage:
 *   pnpm tsx script/update-lesson-titles.ts
 */

import { readFile, writeFile, readdir } from 'fs/promises';
import { existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = join(__dirname, '..');
const CURRICULUM_DIR = join(ROOT_DIR, 'data', 'curriculum', 'enriched');
const LESSONS_DIR = join(ROOT_DIR, 'content', 'lessons');
const ENRICHED_DIR = join(ROOT_DIR, 'content', 'enriched');

// Complete 72 Lesson Title Map (Canonical IDs + Aliases)
export const NEW_TITLES: Record<string, string> = {
  // Module 1 (Basics)
  'what-is-python': 'What is Python and Why Learn It?',
  'first-program': 'Your First Python Program: Hello World and Beyond',
  'syntax-comments': 'Python Syntax, Indentation & Comments: Writing Clean Code',
  'variables-constants': 'Variables & Dynamic Typing: Storing and Managing Data',
  'data-types-conversion': 'Core Data Types & Type Conversion: int, float, str, bool',

  // Module 2 (Flow)
  'operators': 'Arithmetic, Assignment & Bitwise Operators: Complete Guide',
  'operator-precedence': 'Operator Precedence & Evaluation Order: PEMDAS for Python',
  'input-output': 'Input & Output (I/O): print(), input(), and File I/O Basics',
  'if-else': 'Conditional Statements: if, elif, else - Making Decisions in Code',
  'for-loop': 'Definite Iteration: The for Loop and Iterating Over Sequences',
  'while-break-continue': 'Indefinite Loops: while, break, continue & Loop Control',

  // Module 3 (Data Structures)
  'lists': 'Python Lists: Creation, Indexing, Slicing, and Methods',
  'list-algorithms': 'List Algorithms: Sorting, Searching, Copying, and Performance',
  'tuples': 'Tuples: Immutable Sequences and When to Use Them',
  'strings': 'Working with Strings: Creation, Indexing, and Immutability',
  'string-methods': 'String Methods & Text Processing: upper(), lower(), split(), join()',
  'comprehensions': 'List Comprehensions: Pythonic One-Liners for Transforming Data',

  // Module 4 (Dictionaries & Sets)
  'dictionaries': 'Dictionaries: Key-Value Stores and Hash Maps',
  'dict-methods': 'Dictionary Methods & Merging: keys(), values(), items(), get()',
  'dictionary-methods': 'Dictionary Methods & Merging: keys(), values(), items(), get()',
  'sets': 'Sets: Unordered Collections and Uniqueness',
  'sets-dicts': 'Set Algebra & Operations: Union, Intersection, Difference',
  'set-algebra': 'Set Algebra & Operations: Union, Intersection, Difference',
  'specialized-collections': 'Specialized Collections: Counter, defaultdict, OrderedDict',
  'nested-data-structures': 'Nested JSON Modeling: APIs, Config Files, and Complex Data',
  'nested-json': 'Nested JSON Modeling: APIs, Config Files, and Complex Data',

  // Module 5 (Functions)
  'functions': 'Functions: Definition, Parameters, Return Values, and Scope',
  'function-arguments': 'Function Arguments: Parameters, Positional & Keyword Arguments',
  'variable-arguments': 'Function Arguments: *args, **kwargs, and Variadic Parameters',
  'scope-recursion': 'Variable Scope & Closures: LEGB Rule and Nested Functions',
  'variable-scope': 'Variable Scope & Closures: LEGB Rule and Nested Functions',
  'recursion': 'Recursion & Call Stack: Base Cases, Recursive Cases, and Stack Frames',
  'introspection': 'Introspection & Annotations: type hints, __doc__, __name__',
  'introspection-annotations': 'Introspection & Annotations: type hints, __doc__, __name__',

  // Module 6 (Functional Python)
  'lambda-builtins': 'Lambda, Map, Filter, Reduce: Functional Programming Basics',
  'lambda-map-filter': 'Lambda, Map, Filter, Reduce: Functional Programming Basics',
  'map-filter-reduce': 'Functional Programming Patterns: Immutability and Pure Functions',
  'functional-patterns': 'Functional Programming Patterns: Immutability and Pure Functions',
  'modules-packages': 'Modules & Packages: Import, from ... import, and Package Structure',
  'decorators': 'Decorators & Closures: Function Wrappers and Lexical Scoping',
  'decorators-closures': 'Decorators & Closures: Function Wrappers and Lexical Scoping',
  'generator-expressions': 'Generator Expressions: Memory-Efficient Iteration',
  'comprehensions-advanced': 'Advanced Comprehensions: Nested, Conditional, and Dict Comprehensions',

  // Module 7 (Files & Data)
  'file-handling': 'File Handling: open(), with statement, and Context Managers',
  'pathlib-files': 'Modern pathlib.Path: Object-Oriented Filesystem Paths',
  'pathlib': 'Modern pathlib.Path: Object-Oriented Filesystem Paths',
  'csv-processing': 'CSV Processing: Reading, Writing, and Parsing Comma-Separated Values',
  'json-handling': 'JSON Serialization: json.dumps(), json.loads(), and API Data',
  'json-serialization': 'JSON Serialization: json.dumps(), json.loads(), and API Data',
  'encodings-binary': 'UTF-8 & Binary Data: Text Encoding, Decoding, and Binary Files',
  'utf8-binary': 'UTF-8 & Binary Data: Text Encoding, Decoding, and Binary Files',
  'data-pipeline': 'ETL Data Pipelines: Extract, Transform, Load Patterns',
  'etl-pipelines': 'ETL Data Pipelines: Extract, Transform, Load Patterns',

  // Module 8 (Next Steps / Errors)
  'errors-exceptions': 'Errors & Exceptions: Syntax Errors vs Runtime Exceptions',
  'try-except-blocks': 'Advanced try/except/else/finally: Exception Handling Patterns',
  'try-except-else-finally': 'Advanced try/except/else/finally: Exception Handling Patterns',
  'custom-exceptions': 'Custom Exceptions: Creating Your Own Exception Classes',
  'assert-defensive': 'Defensive Assertions: Debugging and Input Validation',
  'defensive-assertions': 'Defensive Assertions: Debugging and Input Validation',
  'pattern-matching': 'Structural Pattern Matching: match/case for Python 3.10+',

  // Module 9 (OOP)
  'oop-classes': 'Classes & Objects: Blueprint and Instance Creation',
  'classes-objects': 'Classes & Objects: Blueprint and Instance Creation',
  'init-self-attributes': '__init__ & self: Constructor Methods and Instance Attributes',
  'init-self': '__init__ & self: Constructor Methods and Instance Attributes',
  'methods-class-static': 'Class/Static Methods: @classmethod, @staticmethod, and When to Use',
  'class-static-methods': 'Class/Static Methods: @classmethod, @staticmethod, and When to Use',
  'inheritance': 'Inheritance & Polymorphism: is-a Relationships and Method Overriding',
  'inheritance-polymorphism': 'Inheritance & Polymorphism: is-a Relationships and Method Overriding',
  'encapsulation-property': '@property Encapsulation: Getters, Setters, and Data Hiding',
  'property-encapsulation': '@property Encapsulation: Getters, Setters, and Data Hiding',
  'dunder-methods': 'Dunder Methods: __str__, __repr__, __len__, and Operator Overloading',

  // Module 10 (Protocols & Advanced)
  'iterators-generators': 'Iterator Protocol: __iter__(), __next__(), and Iterables',
  'iterator-protocol': 'Iterator Protocol: __iter__(), __next__(), and Iterables',
  'generators-yield': 'Generator Functions: yield, yield from, and Lazy Evaluation',
  'generator-functions': 'Generator Functions: yield, yield from, and Lazy Evaluation',
  'context-managers': 'Custom Context Managers: __enter__(), __exit__(), and Resource Management',
  'itertools-tools': 'itertools Power Tools: chain(), cycle(), islice(), groupby()',
  'type-annotations': 'Type Hints & Generics: Static Typing with mypy and typing module',
  'type-hints': 'Type Hints & Generics: Static Typing with mypy and typing module',

  // Module 11 (Standard Library Tools)
  'regex-basics': 'Regular Expressions: re.search(), re.match(), and Pattern Matching',
  'regex-search': 'Regular Expressions: re.search(), re.match(), and Pattern Matching',
  'regex-advanced': 'Advanced Regex: re.sub(), Capture Groups, and Lookahead/Lookbehind',
  'datetime-dates': 'Dates & Times: datetime, timedelta, and Timezone Handling',
  'datetime': 'Dates & Times: datetime, timedelta, and Timezone Handling',
  'datetime-parsing': 'strptime/strftime: Parsing and Formatting Dates',
  'strptime-strftime': 'strptime/strftime: Parsing and Formatting Dates',
  'random-module': 'Pseudo-Randomness & Secrets: random, secrets, and Cryptographic Randomness',
  'random-secrets': 'Pseudo-Randomness & Secrets: random, secrets, and Cryptographic Randomness',
  'math-statistics': 'Math & Statistics: math module, statistics.mean(), median(), stdev()',

  // Module 12 (Projects)
  'project-guessing-game': 'Project: Number Guessing Game - Random Numbers and User Input',
  'number-guessing-game': 'Project: Number Guessing Game - Random Numbers and User Input',
  'project-tip-calculator': 'Project: Tip & Bill Splitter - Calculations and Formatting',
  'tip-bill-splitter': 'Project: Tip & Bill Splitter - Calculations and Formatting',
  'project-todo-list': 'Project: To-Do List Manager - Lists, Dictionaries, and File I/O',
  'todo-list-manager': 'Project: To-Do List Manager - Lists, Dictionaries, and File I/O',
  'project-word-stats': 'Project: Text Word Statistics - String Methods and Counting',
  'text-word-statistics': 'Project: Text Word Statistics - String Methods and Counting',
  'project-caesar-cipher': 'Project: Caesar Cipher - Character Encoding and Cryptography Basics',
  'caesar-cipher': 'Project: Caesar Cipher - Character Encoding and Cryptography Basics',
  'project-credit-card': 'Project: Credit Card Validator (Luhn) - Algorithm Implementation',
  'credit-card-validator': 'Project: Credit Card Validator (Luhn) - Algorithm Implementation',
  'project-bank-account': 'Project: OOP Bank Account - Classes, Encapsulation, and Methods',
  'oop-bank-account': 'Project: OOP Bank Account - Classes, Encapsulation, and Methods',
  'project-log-analyzer': 'Project: Web Server Log Analyzer - File Parsing and Statistics',
  'web-server-log-analyzer': 'Project: Web Server Log Analyzer - File Parsing and Statistics',
  'project-password-generator': 'Project: Password Generator - Random Strings and Security',
  'password-generator': 'Project: Password Generator - Random Strings and Security',
  'project-expense-tracker': 'Project: Personal Expense Tracker - Data Management and Reporting',
  'personal-expense-tracker': 'Project: Personal Expense Tracker - Data Management and Reporting'
};

async function updateLessonTitles(): Promise<void> {
  console.log('='.repeat(70));
  console.log(' UPDATING 72 LESSON TITLES ACROSS CURRICULUM AND CONTENT FILES');
  console.log('='.repeat(70));

  let curriculumUpdated = 0;
  let lessonsUpdated = 0;
  let enrichedUpdated = 0;

  // 1. Update data/curriculum/enriched/ (all 12 module files)
  console.log('\n[1/4] Updating data/curriculum/enriched/*.json...');
  if (existsSync(CURRICULUM_DIR)) {
    const curriculumFiles = (await readdir(CURRICULUM_DIR)).filter(f => f.endsWith('.json'));
    for (const file of curriculumFiles) {
      const filePath = join(CURRICULUM_DIR, file);
      const raw = await readFile(filePath, 'utf-8');
      const data = JSON.parse(raw);
      const lessons = data.lessons || data.modules?.[0]?.lessons || [];

      let fileUpdated = 0;
      for (const lesson of lessons) {
        const id = lesson.lesson_id || lesson.id;
        if (id && NEW_TITLES[id]) {
          lesson.title = NEW_TITLES[id];
          fileUpdated++;
          curriculumUpdated++;
        }
      }

      await writeFile(filePath, JSON.stringify(data, null, 2) + '\n', 'utf-8');
      console.log(`  ✓ ${file}: updated ${fileUpdated} lesson titles`);
    }
  }

  // 2. Update content/lessons/*.json
  console.log('\n[2/4] Updating content/lessons/*.json...');
  if (existsSync(LESSONS_DIR)) {
    const lessonFiles = (await readdir(LESSONS_DIR)).filter(f => f.endsWith('.json'));
    for (const file of lessonFiles) {
      const filePath = join(LESSONS_DIR, file);
      const raw = await readFile(filePath, 'utf-8');
      const data = JSON.parse(raw);
      const id = data.lesson_id || data.id || file.replace('.json', '');

      if (NEW_TITLES[id]) {
        data.title = NEW_TITLES[id];
        if (data.enriched_content) {
          data.enriched_content.title = NEW_TITLES[id];
        }
        await writeFile(filePath, JSON.stringify(data, null, 2) + '\n', 'utf-8');
        lessonsUpdated++;
      }
    }
    console.log(`  ✓ Updated ${lessonsUpdated} files in ${LESSONS_DIR}`);
  }

  // 3. Update content/enriched/*.json
  console.log('\n[3/4] Updating content/enriched/*.json...');
  if (existsSync(ENRICHED_DIR)) {
    const enrichedFiles = (await readdir(ENRICHED_DIR)).filter(f => f.endsWith('.json'));
    for (const file of enrichedFiles) {
      const filePath = join(ENRICHED_DIR, file);
      const raw = await readFile(filePath, 'utf-8');
      const data = JSON.parse(raw);
      const id = data.id || data.lesson_id || file.replace('.json', '');

      if (NEW_TITLES[id]) {
        data.title = NEW_TITLES[id];
        if (data.enriched_content) {
          data.enriched_content.title = NEW_TITLES[id];
        }
        await writeFile(filePath, JSON.stringify(data, null, 2) + '\n', 'utf-8');
        enrichedUpdated++;
      }
    }
    console.log(`  ✓ Updated ${enrichedUpdated} files in ${ENRICHED_DIR}`);
  }

  // 4. Re-run conversion script to propagate new titles into content/m1..m12.json and bundle.json
  console.log('\n[4/4] Running conversion pipeline (script/convert-enriched-to-blocks.ts)...');
  const { stdout } = await execAsync('pnpm tsx script/convert-enriched-to-blocks.ts', { cwd: ROOT_DIR });
  console.log(stdout.trim());

  console.log('\n' + '='.repeat(70));
  console.log(' SUCCESS: ALL 72 LESSON TITLES UPDATED & REBUILT');
  console.log('='.repeat(70));
  console.log(`- Curriculum files updated: ${curriculumUpdated} titles`);
  console.log(`- Lesson files updated:     ${lessonsUpdated} titles`);
  console.log(`- Enriched files updated:   ${enrichedUpdated} titles`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  updateLessonTitles().catch((err) => {
    console.error('❌ Failed to update lesson titles:', err);
    process.exit(1);
  });
}
