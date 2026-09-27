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
  'what-is-python': 'What is Python?',
  'first-program': 'Your First Python Program',
  'syntax-comments': 'Syntax, Indentation & Comments',
  'variables-constants': 'Variables & Dynamic Typing',
  'data-types-conversion': 'Core Data Types & Type Conversion',

  // Module 2 (Flow)
  'operators': 'Operators & Expressions',
  'operator-precedence': 'Operator Precedence & Evaluation',
  'input-output': 'Interactive Input & Output',
  'if-else': 'Conditional Branching (if / elif / else)',
  'for-loop': 'Definite Iteration & for Loops',
  'while-break-continue': 'Indefinite Loops & Loop Control',

  // Module 3 (Data Structures)
  'lists': 'Lists & Indexing Operations',
  'list-algorithms': 'List Algorithms & Performance',
  'tuples': 'Tuples & Immutable Sequences',
  'strings': 'Strings & Immutability',
  'string-methods': 'String Methods & Text Processing',
  'comprehensions': 'List Comprehensions',

  // Module 4 (Dictionaries & Sets)
  'dictionaries': 'Dictionaries & Key-Value Stores',
  'dict-methods': 'Dictionary Methods & Merging',
  'dictionary-methods': 'Dictionary Methods & Merging',
  'sets': 'Sets & Uniqueness',
  'sets-dicts': 'Set Operations & Venn Algebra',
  'set-algebra': 'Set Operations & Venn Algebra',
  'specialized-collections': 'Specialized Collections (collections)',
  'nested-data-structures': 'Nested Data Structures & JSON',
  'nested-json': 'Nested Data Structures & JSON',

  // Module 5 (Functions)
  'functions': 'Defining Functions & Return Values',
  'function-arguments': 'Parameters & Positional/Keyword Args',
  'variable-arguments': 'Flexible Arguments (*args, **kwargs)',
  'scope-recursion': 'Scope Resolution & The LEGB Rule',
  'variable-scope': 'Scope Resolution & The LEGB Rule',
  'recursion': 'Recursion & The Call Stack',
  'introspection': 'Function Introspection & Type Annotations',
  'introspection-annotations': 'Function Introspection & Type Annotations',

  // Module 6 (Functional Python)
  'lambda-builtins': 'Lambda, map() & filter()',
  'lambda-map-filter': 'Lambda, map() & filter()',
  'map-filter-reduce': 'Functional Design Patterns',
  'functional-patterns': 'Functional Design Patterns',
  'modules-packages': 'Modules & Package Architecture',
  'decorators': 'Decorators & Function Wrappers',
  'decorators-closures': 'Decorators & Function Wrappers',
  'generator-expressions': 'Generator Expressions & Memory',
  'comprehensions-advanced': 'Advanced & Nested Comprehensions',

  // Module 7 (Files & Data)
  'file-handling': 'File Handling with Context Managers',
  'pathlib-files': 'Modern Filesystem Paths with pathlib',
  'pathlib': 'Modern Filesystem Paths with pathlib',
  'csv-processing': 'CSV Processing & Parsing',
  'json-handling': 'JSON Serialization & Deserialization',
  'json-serialization': 'JSON Serialization & Deserialization',
  'encodings-binary': 'Encodings & Binary Data (UTF-8 / bytes)',
  'utf8-binary': 'Encodings & Binary Data (UTF-8 / bytes)',
  'data-pipeline': 'ETL Data Pipeline Architecture',
  'etl-pipelines': 'ETL Data Pipeline Architecture',

  // Module 8 (Next Steps / Errors)
  'errors-exceptions': 'Errors vs Runtime Exceptions',
  'try-except-blocks': 'Robust Exception Handling',
  'try-except-else-finally': 'Robust Exception Handling',
  'custom-exceptions': 'Custom Exception Hierarchies',
  'assert-defensive': 'Defensive Programming & Assertions',
  'defensive-assertions': 'Defensive Programming & Assertions',
  'pattern-matching': 'Structural Pattern Matching (match/case)',

  // Module 9 (OOP)
  'oop-classes': 'Classes & Object Blueprints',
  'classes-objects': 'Classes & Object Blueprints',
  'init-self-attributes': 'Constructors & Instance Attributes',
  'init-self': 'Constructors & Instance Attributes',
  'methods-class-static': 'Instance, Class & Static Methods',
  'class-static-methods': 'Instance, Class & Static Methods',
  'inheritance': 'Inheritance & Method Resolution Order',
  'inheritance-polymorphism': 'Inheritance & Method Resolution Order',
  'encapsulation-property': 'Encapsulation with @property',
  'property-encapsulation': 'Encapsulation with @property',
  'dunder-methods': 'Operator Overloading with Dunder Methods',

  // Module 10 (Protocols & Advanced)
  'iterators-generators': 'The Iterator Protocol (__iter__, __next__)',
  'iterator-protocol': 'The Iterator Protocol (__iter__, __next__)',
  'generators-yield': 'Generator Functions & yield',
  'generator-functions': 'Generator Functions & yield',
  'context-managers': 'Custom Context Managers',
  'itertools-tools': 'Combinatorics & Streams with itertools',
  'type-annotations': 'Static Typing & Generics (typing)',
  'type-hints': 'Static Typing & Generics (typing)',

  // Module 11 (Standard Library Tools)
  'regex-basics': 'Regex Patterns & Searching',
  'regex-search': 'Regex Patterns & Searching',
  'regex-advanced': 'Advanced Regex (Groups & Lookaround)',
  'datetime-dates': 'Dates & Timestamps with datetime',
  'datetime': 'Dates & Timestamps with datetime',
  'datetime-parsing': 'Date Parsing & Formatting (strptime/strftime)',
  'strptime-strftime': 'Date Parsing & Formatting (strptime/strftime)',
  'random-module': 'Randomness vs Cryptographic Secrets',
  'random-secrets': 'Randomness vs Cryptographic Secrets',
  'math-statistics': 'Mathematical Calculations & Statistics',

  // Module 12 (Projects)
  'project-guessing-game': 'Project: Number Guessing Game',
  'number-guessing-game': 'Project: Number Guessing Game',
  'project-tip-calculator': 'Project: Tip & Bill Splitter',
  'tip-bill-splitter': 'Project: Tip & Bill Splitter',
  'project-todo-list': 'Project: CLI To-Do Manager',
  'todo-list-manager': 'Project: CLI To-Do Manager',
  'project-word-stats': 'Project: Text & Word Statistics',
  'text-word-statistics': 'Project: Text Word Statistics',
  'project-caesar-cipher': 'Project: Caesar Cipher Engine',
  'caesar-cipher': 'Project: Caesar Cipher Engine',
  'project-credit-card': 'Project: Luhn Credit Card Validator',
  'credit-card-validator': 'Project: Luhn Credit Card Validator',
  'project-bank-account': 'Project: Object-Oriented Bank Account',
  'oop-bank-account': 'Project: Object-Oriented Bank Account',
  'project-log-analyzer': 'Project: Web Server Log Analyzer',
  'web-server-log-analyzer': 'Project: Web Server Log Analyzer',
  'project-password-generator': 'Project: Secure Password Generator',
  'password-generator': 'Project: Secure Password Generator',
  'project-expense-tracker': 'Project: Personal Expense Tracker',
  'personal-expense-tracker': 'Project: Personal Expense Tracker'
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
