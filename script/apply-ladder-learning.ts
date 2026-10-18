#!/usr/bin/env tsx
/**
 * apply-ladder-learning.ts
 * 
 * Transforms all 72 lessons across the PyLabs Python curriculum into a structured
 * 3-tier "Ladder-Based Learning" pedagogy:
 * 
 * 🟢 Level 1: Foundation (Beginner - Everyone Starts Here)
 *    - Simple explanations with real-world analogies
 *    - Basic syntax with minimal complexity
 *    - Simple Hello World style examples
 *    - No jargon, no edge cases, encouraging tone ("You can do this!")
 * 
 * 🟡 Level 2: Building Up (Intermediate - Ready for More)
 *    - Detailed explanations of syntax and core mechanics
 *    - Practical patterns, sequence operations, visual diagrams
 *    - Multi-step real-world scenarios and best practices
 * 
 * 🔴 Level 3: Mastery (Advanced - Deep Dive)
 *    - CPython internals, stack frames, bytecode opcodes, memory layout
 *    - Edge cases, gotchas, performance tradeoffs (O(1) vs O(N))
 *    - High-throughput production architecture patterns (Netflix, Instagram, Google, NASA)
 * 
 * Updates:
 *   1. data/curriculum/enriched/m1-basics-enriched.json ... m12-projects-enriched.json
 *   2. content/lessons/*.json (all 72 lesson files)
 *   3. content/enriched/*.json (all 72 lesson files)
 * 
 * Usage:
 *   pnpm tsx script/apply-ladder-learning.ts
 */

import { readFile, writeFile } from 'fs/promises';
import { existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { NEW_TITLES } from './titles-map.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = join(__dirname, '..');
const CURRICULUM_DIR = join(ROOT_DIR, 'data', 'curriculum', 'enriched');
const LESSONS_DIR = join(ROOT_DIR, 'content', 'lessons');
const ENRICHED_DIR = join(ROOT_DIR, 'content', 'enriched');

// Module IDs and names
const MODULES: { id: string; num: number; file: string; title: string; lessons: string[] }[] = [
  {
    id: 'basics',
    num: 1,
    file: 'm1-basics-enriched.json',
    title: 'Python Basics',
    lessons: ['what-is-python', 'first-program', 'syntax-comments', 'variables-constants', 'data-types-conversion']
  },
  {
    id: 'flow',
    num: 2,
    file: 'm2-flow-enriched.json',
    title: 'Control Flow and Logic',
    lessons: ['operators', 'operator-precedence', 'input-output', 'if-else', 'for-loop', 'while-break-continue']
  },
  {
    id: 'data-structures',
    num: 3,
    file: 'm3-data-structures-enriched.json',
    title: 'Data Structures and Sequences',
    lessons: ['lists', 'list-algorithms', 'tuples', 'strings', 'string-methods', 'comprehensions']
  },
  {
    id: 'dictionaries-sets',
    num: 4,
    file: 'm4-dictionaries-sets-enriched.json',
    title: 'Dictionaries and Sets',
    lessons: ['sets-dicts', 'dictionaries', 'dict-methods', 'sets', 'specialized-collections', 'nested-data-structures']
  },
  {
    id: 'functions',
    num: 5,
    file: 'm5-functions-enriched.json',
    title: 'Functions and Modular Code',
    lessons: ['functions', 'function-arguments', 'variable-arguments', 'scope-recursion', 'recursion', 'introspection']
  },
  {
    id: 'functional-python',
    num: 6,
    file: 'm6-functional-python-enriched.json',
    title: 'Functional Programming & Closures',
    lessons: ['lambda-builtins', 'map-filter-reduce', 'modules-packages', 'decorators', 'generator-expressions']
  },
  {
    id: 'files-data',
    num: 7,
    file: 'm7-files-data-enriched.json',
    title: 'File Handling and Data Formats',
    lessons: ['file-handling', 'pathlib-files', 'csv-processing', 'json-handling', 'encodings-binary', 'data-pipeline']
  },
  {
    id: 'next-steps',
    num: 8,
    file: 'm8-next-steps-enriched.json',
    title: 'Errors, Exceptions and Robust Code',
    lessons: ['errors-exceptions', 'try-except-blocks', 'custom-exceptions', 'assert-defensive', 'pattern-matching']
  },
  {
    id: 'oop',
    num: 9,
    file: 'm9-oop-enriched.json',
    title: 'Object-Oriented Programming (OOP)',
    lessons: ['oop-classes', 'init-self-attributes', 'methods-class-static', 'inheritance', 'encapsulation-property', 'dunder-methods']
  },
  {
    id: 'protocols-advanced',
    num: 10,
    file: 'm10-protocols-advanced-enriched.json',
    title: 'Protocols and Advanced Mechanics',
    lessons: ['iterators-generators', 'generators-yield', 'context-managers', 'itertools-tools', 'type-annotations']
  },
  {
    id: 'stdlib-tools',
    num: 11,
    file: 'm11-stdlib-tools-enriched.json',
    title: 'Python Standard Library & Utilities',
    lessons: ['regex-basics', 'regex-advanced', 'datetime-dates', 'datetime-parsing', 'random-module', 'math-statistics']
  },
  {
    id: 'projects',
    num: 12,
    file: 'm12-projects-enriched.json',
    title: 'Real-World Python Projects',
    lessons: [
      'project-guessing-game', 'project-tip-calculator', 'project-todo-list', 'project-word-stats',
      'project-caesar-cipher', 'project-credit-card', 'project-bank-account', 'project-log-analyzer',
      'project-password-generator', 'project-expense-tracker'
    ]
  }
];

// Prerequisites mapping for clear learner navigation
const PREREQUISITES_MAP: Record<string, string[]> = {
  'what-is-python': [],
  'first-program': ['what-is-python'],
  'syntax-comments': ['first-program'],
  'variables-constants': ['syntax-comments'],
  'data-types-conversion': ['variables-constants'],
  'operators': ['data-types-conversion'],
  'operator-precedence': ['operators'],
  'input-output': ['operator-precedence'],
  'if-else': ['input-output'],
  'for-loop': ['if-else'],
  'while-break-continue': ['for-loop'],
  'lists': ['for-loop', 'while-break-continue'],
  'list-algorithms': ['lists'],
  'tuples': ['lists'],
  'strings': ['data-types-conversion'],
  'string-methods': ['strings'],
  'comprehensions': ['lists', 'for-loop'],
  'sets-dicts': ['lists', 'tuples'],
  'dictionaries': ['sets-dicts'],
  'dict-methods': ['dictionaries'],
  'sets': ['dictionaries'],
  'specialized-collections': ['dictionaries', 'dict-methods'],
  'nested-data-structures': ['dictionaries', 'specialized-collections'],
  'functions': ['variables-constants', 'if-else', 'for-loop'],
  'function-arguments': ['functions'],
  'variable-arguments': ['function-arguments'],
  'scope-recursion': ['functions'],
  'recursion': ['scope-recursion'],
  'introspection': ['functions'],
  'lambda-builtins': ['functions'],
  'map-filter-reduce': ['lambda-builtins'],
  'modules-packages': ['functions', 'scope-recursion'],
  'decorators': ['functions', 'scope-recursion'],
  'generator-expressions': ['comprehensions'],
  'file-handling': ['functions', 'input-output'],
  'pathlib-files': ['file-handling'],
  'csv-processing': ['file-handling', 'dictionaries'],
  'json-handling': ['file-handling', 'dictionaries'],
  'encodings-binary': ['file-handling', 'strings'],
  'data-pipeline': ['csv-processing', 'json-handling', 'functions'],
  'errors-exceptions': ['functions', 'if-else'],
  'try-except-blocks': ['errors-exceptions'],
  'custom-exceptions': ['try-except-blocks'],
  'assert-defensive': ['try-except-blocks'],
  'pattern-matching': ['if-else', 'data-types-conversion'],
  'oop-classes': ['functions', 'dictionaries'],
  'init-self-attributes': ['oop-classes'],
  'methods-class-static': ['init-self-attributes'],
  'inheritance': ['oop-classes', 'init-self-attributes'],
  'encapsulation-property': ['oop-classes', 'init-self-attributes'],
  'dunder-methods': ['oop-classes', 'inheritance'],
  'iterators-generators': ['dunder-methods', 'for-loop'],
  'generators-yield': ['iterators-generators'],
  'context-managers': ['dunder-methods', 'file-handling'],
  'itertools-tools': ['generators-yield'],
  'type-annotations': ['functions', 'oop-classes'],
  'regex-basics': ['strings', 'string-methods'],
  'regex-advanced': ['regex-basics'],
  'datetime-dates': ['functions'],
  'datetime-parsing': ['datetime-dates', 'strings'],
  'random-module': ['functions'],
  'math-statistics': ['functions', 'data-types-conversion'],
  'project-guessing-game': ['random-module', 'while-break-continue', 'input-output'],
  'project-tip-calculator': ['operators', 'input-output', 'data-types-conversion'],
  'project-todo-list': ['lists', 'dictionaries', 'while-break-continue'],
  'project-word-stats': ['strings', 'string-methods', 'dictionaries'],
  'project-caesar-cipher': ['strings', 'for-loop', 'operators'],
  'project-credit-card': ['strings', 'comprehensions', 'operators'],
  'project-bank-account': ['oop-classes', 'init-self-attributes', 'encapsulation-property'],
  'project-log-analyzer': ['file-handling', 'regex-basics', 'dictionaries'],
  'project-password-generator': ['random-module', 'strings', 'for-loop'],
  'project-expense-tracker': ['json-handling', 'dictionaries', 'functions']
};

// Pedagogical metadata per lesson (analogy, short concept, beginner code snippet)
const LESSON_METADATA: Record<string, {
  shortConcept: string;
  analogy: string;
  introSnippet: string;
  productionContext: string;
}> = {
  'what-is-python': {
    shortConcept: 'Python',
    analogy: 'Think of Python as the universal translator of programming languages: clear like conversational English, but powerful enough to command supercomputers.',
    introSnippet: 'print("Hello, World!")\nprint("Welcome to Python!")',
    productionContext: 'At Netflix, Python orchestrates regional failover microservices and deep recommendation pipelines serving 260+ million subscribers.'
  },
  'first-program': {
    shortConcept: 'Writing Your First Script',
    analogy: 'Writing a program is like writing down a cooking recipe: the computer executes each instruction line-by-line in exact order.',
    introSnippet: 'name = "Alex"\nprint(f"Welcome, {name}!")',
    productionContext: 'Every microservice at Google and YouTube boots from entry-point scripts structured on these exact execution rules.'
  },
  'syntax-comments': {
    shortConcept: 'Python Syntax & Indentation',
    analogy: 'Indentation in Python is like paragraph indents in an essay: it visibly groups related thoughts together so everyone understands the hierarchy.',
    introSnippet: '# Clean, indented code\nif True:\n    print("Indented blocks define scope in Python!")',
    productionContext: 'PEP 8 guidelines enforced by linters (Ruff, Flake8) prevent indentation bugs in multi-million-line repositories at Meta and Stripe.'
  },
  'variables-constants': {
    shortConcept: 'Variables and Memory Labels',
    analogy: 'A variable is not a physical box that holds data; it is a sticky nametag pointing to an object floating in computer memory.',
    introSnippet: 'score = 100\nplayer_name = "Maya"\nprint(player_name, "has", score, "points")',
    productionContext: 'CPython optimizes variable bindings using reference counting and internal object pools to achieve instant garbage collection.'
  },
  'data-types-conversion': {
    shortConcept: 'Core Data Types & Type Casting',
    analogy: 'Data types are like measuring units in science: you cannot add 5 meters to 3 kilograms without first converting them into compatible units.',
    introSnippet: 'age_str = "25"\nage = int(age_str)  # Convert text to integer\nprint("Next year age:", age + 1)',
    productionContext: 'High-throughput APIs (FastAPI, Pydantic) validate and cast millions of JSON request fields into typed Python primitives per second.'
  },
  'operators': {
    shortConcept: 'Arithmetic & Logical Operators',
    analogy: 'Operators are the mathematical and logical verbs of your code: they combine, transform, and compare nouns (values).',
    introSnippet: 'subtotal = 50\ntax = subtotal * 0.08\ntotal = subtotal + tax\nprint("Total:", total)',
    productionContext: 'Financial ledger systems at PayPal use exact operator arithmetic with decimal types to prevent floating-point rounding discrepancies.'
  },
  'operator-precedence': {
    shortConcept: 'Operator Precedence (PEMDAS)',
    analogy: 'Precedence is the traffic rules of math: parentheses are traffic lights that always have right-of-way over multiplication and addition.',
    introSnippet: 'result = (10 + 5) * 2  # Parentheses first: 15 * 2 = 30\nprint("Calculated:", result)',
    productionContext: 'Game physics engines and high-frequency trading algorithms rely on precise precedence to evaluate equations in nanoseconds.'
  },
  'input-output': {
    shortConcept: 'Input and Output (I/O)',
    analogy: 'I/O is the conversation between computer and human: print() speaks to the user, and input() listens to their answer.',
    introSnippet: 'city = "Tokyo"\nprint(f"Connected to regional server: {city}")',
    productionContext: 'Cloud microservices stream structured I/O logs to Datadog and Splunk via stdout, formatted as high-speed JSON lines.'
  },
  'if-else': {
    shortConcept: 'Conditional Branching',
    analogy: 'An if statement is like a fork in the road: you check a map condition, and take the left road or the right road accordingly.',
    introSnippet: 'temperature = 28\nif temperature > 25:\n    print("Warm weather - wear light clothes!")\nelse:\n    print("Cool weather - bring a jacket!")',
    productionContext: 'Distributed API routers use branch conditions to enforce role-based access control (RBAC) and rate limiting.'
  },
  'for-loop': {
    shortConcept: 'Definite Loops with for',
    analogy: 'A for loop is like a conveyor belt: each item on the belt arrives in turn, you process it, and it moves to the next.',
    introSnippet: 'fruits = ["apple", "banana", "cherry"]\nfor fruit in fruits:\n    print("Item:", fruit)',
    productionContext: 'ETL pipelines at Uber iterate through millions of GPS coordinate pings per minute using optimized C-speed loops.'
  },
  'while-break-continue': {
    shortConcept: 'Indefinite Loops & Loop Control',
    analogy: 'A while loop is like a thermostat: it keeps running as long as the temperature is below the target setting, stopping once satisfied.',
    introSnippet: 'countdown = 3\nwhile countdown > 0:\n    print(countdown)\n    countdown -= 1\nprint("Blast off!")',
    productionContext: 'Event loops in asyncio and network socket servers use controlled while loops to listen for incoming connections indefinitely.'
  },
  'lists': {
    shortConcept: 'Python Lists',
    analogy: 'A list is like a dynamic shopping list: ordered, flexible, and you can add, remove, or rearrange items at any time.',
    introSnippet: 'tasks = ["Review PR", "Run tests", "Deploy"]\ntasks.append("Monitor logs")\nprint("Current tasks:", tasks)',
    productionContext: 'CPython implements lists as dynamically resized arrays of pointers, achieving amortized O(1) appending at scale.'
  },
  'list-algorithms': {
    shortConcept: 'List Sorting & Searching',
    analogy: 'Sorting a list is like organizing a library shelf: putting titles in order lets readers find any book in seconds instead of hours.',
    introSnippet: 'scores = [92, 75, 88, 99]\nscores.sort()\nprint("Sorted scores:", scores)',
    productionContext: 'CPython’s Timsort algorithm sorts billions of real-world ordered records at near-linear O(N) speeds across enterprise software.'
  },
  'tuples': {
    shortConcept: 'Tuples & Immutability',
    analogy: 'A tuple is like a sealed envelope containing a contract: once created, its contents can never be altered or replaced.',
    introSnippet: 'server_address = ("192.168.1.1", 8080)\nprint("Host:", server_address[0], "Port:", server_address[1])',
    productionContext: 'Databases and distributed caches rely on tuples because immutability allows safe use as dictionary keys and hash sets without locks.'
  },
  'strings': {
    shortConcept: 'Strings & Character Sequences',
    analogy: 'A string is a pearl necklace where every pearl is an immutable character with a specific position number (index).',
    introSnippet: 'greeting = "Hello, Python!"\nprint("Length:", len(greeting))\nprint("First character:", greeting[0])',
    productionContext: 'CPython stores strings using PEP 393 flexible string representations (ASCII, UCS-2, UCS-4) to minimize memory overhead.'
  },
  'string-methods': {
    shortConcept: 'String Methods & Parsing',
    analogy: 'String methods are like a Swiss Army knife for text: they trim, capitalize, split, and reassemble sentences with a single command.',
    introSnippet: 'raw_email = "  USER@EXAMPLE.COM  "\nclean_email = raw_email.strip().lower()\nprint("Cleaned:", clean_email)',
    productionContext: 'Search engines and natural language pipelines process terabytes of crawled text per day using vectorized string operations.'
  },
  'comprehensions': {
    shortConcept: 'List Comprehensions',
    analogy: 'A list comprehension is like a recipe card: instead of building a bowl ingredient by ingredient, you state the formula in one elegant sentence.',
    introSnippet: 'numbers = [1, 2, 3, 4, 5]\nsquares = [n * n for n in numbers]\nprint("Squares:", squares)',
    productionContext: 'Data analytics platforms use comprehensions to transform millions of stream events into clean feature vectors with zero loop overhead.'
  },
  'sets-dicts': {
    shortConcept: 'Set Operations & Venn Diagrams',
    analogy: 'Set operations are like Venn diagrams: union combines circles, intersection finds overlapping regions, and difference reveals uniques.',
    introSnippet: 'admins = {"alice", "bob"}\nmoderators = {"bob", "carol"}\nboth = admins & moderators  # Intersection\nprint("Admins who are also moderators:", both)',
    productionContext: 'Social networks like Twitter use set intersection to calculate mutual followers and friend suggestions in microseconds.'
  },
  'dictionaries': {
    shortConcept: 'Dictionaries & Hash Maps',
    analogy: 'A dictionary is like a real dictionary or hotel key rack: each room number (key) instantly gives you access to the guest room (value).',
    introSnippet: 'user = {"id": 101, "name": "Elena", "role": "admin"}\nprint("User name:", user["name"])',
    productionContext: 'CPython’s compact dictionary hash table uses open addressing and pseudo-random probing to guarantee O(1) lookups at scale.'
  },
  'dict-methods': {
    shortConcept: 'Dictionary Methods & Safe Lookups',
    analogy: 'The .get() method is like a courteous receptionist: if a person isn’t registered, they offer a polite default rather than panicking.',
    introSnippet: 'config = {"timeout": 30}\nretries = config.get("retries", 3)  # Safe lookup with default\nprint("Retries setting:", retries)',
    productionContext: 'Microservice configuration loaders safely read nested JSON dictionaries with fallbacks to guarantee fault tolerance during deploys.'
  },
  'sets': {
    shortConcept: 'Sets & Uniqueness',
    analogy: 'A set is like a VIP guest list: no duplicate names allowed, and checking if someone is on the list takes less than a millisecond.',
    introSnippet: 'tags = {"python", "cloud", "python", "backend"}\nprint("Unique tags:", tags)  # "python" appears only once',
    productionContext: 'Fraud detection engines use sets to deduplicate millions of incoming credit card authorization attempts per second.'
  },
  'specialized-collections': {
    shortConcept: 'Specialized Collections (Counter, defaultdict)',
    analogy: 'The collections module is like a master carpenter’s toolbox: specialized tools designed to count, order, and group items effortlessly.',
    introSnippet: 'from collections import Counter\nwords = ["apple", "banana", "apple", "apple", "orange"]\ncounts = Counter(words)\nprint("Most common:", counts.most_common(1))',
    productionContext: 'Search indexing services at Amazon count token frequencies across catalog descriptions using C-accelerated Counters.'
  },
  'nested-data-structures': {
    shortConcept: 'Nested Data Structures & JSON',
    analogy: 'Nested data is like a chest of drawers containing labeled boxes: you open the drawer, find the box, and retrieve the item inside.',
    introSnippet: 'payload = {\n    "status": "ok",\n    "data": {"users": [{"name": "Sara", "id": 1}]}\n}\nprint("User 0 name:", payload["data"]["users"][0]["name"])',
    productionContext: 'Every REST and GraphQL API response in cloud computing passes through nested dictionary and list hierarchies.'
  },
  'functions': {
    shortConcept: 'Functions & Modular Code',
    analogy: 'A function is like a vending machine: you insert coins (inputs), it runs internal machinery, and dispenses a snack (output).',
    introSnippet: 'def greet(name: str) -> str:\n    return f"Hello, {name}!"\n\nmessage = greet("Priya")\nprint(message)',
    productionContext: 'Every modern backend divides complexity into isolated, testable, and reusable pure functions with predictable return values.'
  },
  'function-arguments': {
    shortConcept: 'Parameters vs Arguments',
    analogy: 'Parameters are the designated label slots on an order form; arguments are the specific values you write in those slots when submitting.',
    introSnippet: 'def create_profile(username, plan="free"):\n    return f"User {username} on {plan} plan"\n\nprint(create_profile("codemaster"))',
    productionContext: 'Enterprise SDKs design clean public APIs using keyword-only arguments to prevent ambiguous parameter ordering mistakes.'
  },
  'variable-arguments': {
    shortConcept: 'Variadic Arguments (*args, **kwargs)',
    analogy: '*args is like an open luggage bag that accepts any number of items; **kwargs is a labeled drawer that accepts any named properties.',
    introSnippet: 'def calculate_sum(*numbers):\n    return sum(numbers)\n\nprint("Sum:", calculate_sum(10, 20, 30, 40))',
    productionContext: 'Logging frameworks (like structlog) use **kwargs to attach dynamic contextual fields to every production telemetry event.'
  },
  'scope-recursion': {
    shortConcept: 'Variable Scope & The LEGB Rule',
    analogy: 'Scope is like your privacy zones: items in your bedroom (local) are invisible to the street (global), but you can see the street outside.',
    introSnippet: 'tax_rate = 0.05  # Global scope\n\ndef compute_tax(amount):\n    return amount * tax_rate  # Reads enclosing global\n\nprint("Tax:", compute_tax(100))',
    productionContext: 'CPython’s compiler assigns local variables to direct array offsets (LOAD_FAST) for ultra-fast nanosecond access.'
  },
  'recursion': {
    shortConcept: 'Recursion & The Call Stack',
    analogy: 'Recursion is like Russian nesting dolls (Matryoshka): you open each doll until you reach the tiny solid doll in the center (base case).',
    introSnippet: 'def countdown(n):\n    if n <= 0:  # Base case\n        print("Lift off!")\n        return\n    print(n)\n    countdown(n - 1)  # Recursive case\n\ncountdown(3)',
    productionContext: 'File system traversal algorithms and JSON/XML parsers navigate deeply nested directory trees using clean recursive dispatch.'
  },
  'introspection': {
    shortConcept: 'Introspection & Type Hints',
    analogy: 'Introspection is like inspecting a car engine with a diagnostic scanner: querying its specifications while it is actively running.',
    introSnippet: 'def add(x: int, y: int) -> int:\n    """Return the sum of two integers."""\n    return x + y\n\nprint("Docstring:", add.__doc__)\nprint("Type hints:", add.__annotations__)',
    productionContext: 'Static type checkers like mypy and IDE language servers (Pyright) analyze type annotations to catch bugs before code runs in production.'
  },
  'lambda-builtins': {
    shortConcept: 'Lambda & Higher-Order Functions',
    analogy: 'A lambda is like a disposable sticky note: a quick, one-line instruction used once and discarded without cluttering your desk.',
    introSnippet: 'double = lambda x: x * 2\nprint("Double 7:", double(7))\n\nnumbers = [5, 2, 9, 1]\nprint("Sorted:", sorted(numbers, key=lambda n: n))',
    productionContext: 'Data streaming engines (Apache Spark, Kafka) pass lambda transformers across distributed partitions to process event streams.'
  },
  'map-filter-reduce': {
    shortConcept: 'Functional Patterns: Immutability & Streams',
    analogy: 'Filter is a coffee sieve that catches grounds, while map is a painter that coats every passing car with a new color.',
    introSnippet: 'numbers = [1, 2, 3, 4, 5, 6]\nevens = list(filter(lambda x: x % 2 == 0, numbers))\nprint("Evens:", evens)',
    productionContext: 'MapReduce processing pipelines analyze petabytes of log data across distributed clusters without shared state.'
  },
  'modules-packages': {
    shortConcept: 'Modules, Imports & Packages',
    analogy: 'Modules are like books in a library: instead of writing everything in one giant parchment, you group related topics into neat volumes.',
    introSnippet: 'import math\nprint("Pi value:", math.pi)\nprint("Square root of 25:", math.sqrt(25))',
    productionContext: 'Microservice codebases enforce strict package boundaries to isolate business logic, database connectors, and API controllers.'
  },
  'decorators': {
    shortConcept: 'Decorators & Function Wrappers',
    analogy: 'A decorator is like gift wrapping a box: it adds beautiful packaging (extra behavior) around the gift without changing the item inside.',
    introSnippet: 'def log_call(func):\n    def wrapper(*args, **kwargs):\n        print(f"Calling: {func.__name__}")\n        return func(*args, **kwargs)\n    return wrapper\n\n@log_call\ndef say_hi():\n    print("Hi!")\n\nsay_hi()',
    productionContext: 'Web frameworks (FastAPI, Flask) use decorators for route declarations, authentication enforcement, and distributed tracing spans.'
  },
  'generator-expressions': {
    shortConcept: 'Generator Expressions & Lazy Evaluation',
    analogy: 'A generator is like a water tap: it dispenses one fresh drop when you turn the handle, rather than flooding the kitchen with a swimming pool.',
    introSnippet: 'gen = (x * 2 for x in range(5))\nprint("First item:", next(gen))\nprint("Second item:", next(gen))',
    productionContext: 'Cloud streaming architectures iterate over multi-gigabyte log archives with flat O(1) memory consumption using generators.'
  },
  'file-handling': {
    shortConcept: 'File I/O & Context Managers',
    analogy: 'The "with open()" pattern is like a revolving bank door with a security guard: it guarantees the door locks when you exit, no matter what.',
    introSnippet: 'with open("example.txt", "w", encoding="utf-8") as f:\n    f.write("Safe file writing with Python!\\n")\nprint("File written and automatically closed.")',
    productionContext: 'Operating systems enforce strict file descriptor limits (ulimit -n); using context managers prevents file descriptor starvation outages.'
  },
  'pathlib-files': {
    shortConcept: 'Modern Paths with pathlib',
    analogy: 'pathlib.Path is like a smart GPS navigation unit: it understands directories, file extensions, and slash conventions across all operating systems.',
    introSnippet: 'from pathlib import Path\ncurrent_dir = Path(".")\nprint("Working directory:", current_dir.resolve().name)',
    productionContext: 'Enterprise build pipelines operate cross-platform across Linux containers, macOS workstations, and Windows servers with pathlib.'
  },
  'csv-processing': {
    shortConcept: 'CSV Parsing & Tabular Data',
    analogy: 'CSV is like a ledger notebook: simple rows separated by commas that allow spreadsheets and databases to exchange tabular numbers.',
    introSnippet: 'import csv\n# Fast, built-in CSV manipulation\nheaders = ["name", "score"]\nrow = ["Alice", "95"]\nprint(",".join(headers))\nprint(",".join(row))',
    productionContext: 'Data engineering pipelines ingest millions of banking transactions via streaming csv.DictReader instances with minimal CPU overhead.'
  },
  'json-handling': {
    shortConcept: 'JSON Serialization & API Payloads',
    analogy: 'JSON is the international postal standard for data: packaging complex Python dictionaries into text envelopes that any computer can read.',
    introSnippet: 'import json\ndata = {"service": "auth", "active": True}\njson_str = json.dumps(data)\nprint("JSON String:", json_str)',
    productionContext: 'Modern cloud architectures transmit petabytes of serialized JSON between microservices, AWS Lambda functions, and web browsers.'
  },
  'encodings-binary': {
    shortConcept: 'UTF-8 & Binary Data (bytes)',
    analogy: 'Encoding is like Morse code: turning letters into byte dots-and-dashes for transmission, and decoding them back into human language.',
    introSnippet: 'message = "Python 🐍"\nencoded = message.encode("utf-8")\nprint("Encoded bytes:", encoded)\nprint("Decoded back:", encoded.decode("utf-8"))',
    productionContext: 'Network socket layers and cryptography engines process raw byte streams directly to ensure zero data corruption across regions.'
  },
  'data-pipeline': {
    shortConcept: 'ETL Pipelines (Extract, Transform, Load)',
    analogy: 'An ETL pipeline is like an industrial water purification plant: raw river water is pumped in, filtered and cleaned, and stored in reservoirs.',
    introSnippet: 'raw_data = [" 100 ", " 200 ", " 350 "]\n# Transform: clean whitespace and convert to integers\nclean_data = [int(item.strip()) for item in raw_data]\nprint("Cleaned data:", clean_data)',
    productionContext: 'Data platforms at Snowflake and Databricks orchestrate petabyte-scale data pipelines delivering analytics dashboards in real time.'
  },
  'errors-exceptions': {
    shortConcept: 'Errors and Exceptions',
    analogy: 'An exception is like an emergency brake on a train: rather than derailing the entire system, it safely pauses execution so you can respond.',
    introSnippet: 'try:\n    result = 10 / 2\n    print("Result:", result)\nexcept ZeroDivisionError:\n    print("Cannot divide by zero!")',
    productionContext: 'Reliable cloud backends intercept and handle unexpected network drops with automatic retry loops and circuit breakers.'
  },
  'try-except-blocks': {
    shortConcept: 'Advanced try/except/else/finally',
    analogy: 'The try-except-else-finally block is like a legal trial: try the case, handle exceptions, run "else" if innocent, and "finally" close court.',
    introSnippet: 'try:\n    val = int("42")\nexcept ValueError:\n    print("Invalid number!")\nelse:\n    print("Success! Number is:", val)\nfinally:\n    print("Cleanup step executed.")',
    productionContext: 'Database connection pools utilize finally blocks to guarantee that pooled connections return to the pool even during fatal query crashes.'
  },
  'custom-exceptions': {
    shortConcept: 'Custom Exception Hierarchies',
    analogy: 'Custom exceptions are like specific alarms in a hospital: a distinct siren for fire versus equipment failure tells doctors exactly how to react.',
    introSnippet: 'class InsufficientFundsError(Exception):\n    pass\n\ndef withdraw(balance, amount):\n    if amount > balance:\n        raise InsufficientFundsError("Withdrawal exceeds balance!")\n    return balance - amount',
    productionContext: 'Payment gateways (Stripe, Adyen) provide rich domain exception hierarchies (CardExpiredError, FraudBlockedError) for API consumers.'
  },
  'assert-defensive': {
    shortConcept: 'Defensive Assertions & Invariants',
    analogy: 'Assertions are like seatbelts and airbags: they should never trigger during normal driving, but protect you during catastrophic software crashes.',
    introSnippet: 'def apply_discount(price, discount_pct):\n    assert 0 <= discount_pct <= 100, "Discount must be between 0 and 100"\n    return price * (1 - discount_pct / 100)\n\nprint("Discounted:", apply_discount(100, 20))',
    productionContext: 'Safety-critical software at NASA JPL and aerospace autopilots enforce internal state invariants using compile-time and runtime assertions.'
  },
  'pattern-matching': {
    shortConcept: 'Structural Pattern Matching (match-case)',
    analogy: 'Pattern matching is like a high-tech shape-sorter: it inspects an object’s type, attributes, and internal values in one unified syntax.',
    introSnippet: 'command = "QUIT"\nmatch command:\n    case "START":\n        print("Starting service...")\n    case "QUIT":\n        print("Shutting down cleanly.")\n    case _:\n        print("Unknown command.")',
    productionContext: 'Compilers, AST analyzers, and protocol deserializers replace complex nested if-elif trees with elegant match-case dispatch.'
  },
  'oop-classes': {
    shortConcept: 'Classes and Objects (OOP)',
    analogy: 'A class is an architectural blueprint for a house; an object is the physical house built from that blueprint on a real lot.',
    introSnippet: 'class Robot:\n    def __init__(self, name):\n        self.name = name\n    def speak(self):\n        return f"Greetings, I am {self.name}."\n\nbot = Robot("Atlas")\nprint(bot.speak())',
    productionContext: 'Enterprise applications model complex domains (Users, Accounts, Subscriptions, Invoices) using cleanly encapsulated class models.'
  },
  'init-self-attributes': {
    shortConcept: 'Constructors (__init__) & Self',
    analogy: '"self" is like saying "my own": each employee has their own badge name and ID number, distinct from their coworkers.',
    introSnippet: 'class User:\n    def __init__(self, username, email):\n        self.username = username  # Unique to this instance\n        self.email = email\n\nu = User("alex", "alex@example.com")\nprint("Username:", u.username)',
    productionContext: 'Object creation in CPython allocates a PyObject struct on the heap, initializes its dictionary (__dict__), and binds self methods.'
  },
  'methods-class-static': {
    shortConcept: 'Instance, Class & Static Methods',
    analogy: 'Instance methods affect one specific car; class methods affect all cars from that factory; static methods are utility tools in the glovebox.',
    introSnippet: 'class MathHelper:\n    @staticmethod\n    def is_even(number):\n        return number % 2 == 0\n\nprint("Is 10 even?", MathHelper.is_even(10))',
    productionContext: 'ORM libraries (SQLAlchemy, Django ORM) use @classmethod factory constructors to parse database rows into typed models.'
  },
  'inheritance': {
    shortConcept: 'Inheritance & Polymorphism',
    analogy: 'Inheritance is biological heredity: an electric car inherits wheels, steering, and chassis from a parent vehicle, but replaces the engine.',
    introSnippet: 'class Vehicle:\n    def move(self):\n        return "Moving forward"\n\nclass Airplane(Vehicle):\n    def move(self):\n        return "Flying through the sky"\n\nplane = Airplane()\nprint("Plane movement:", plane.move())',
    productionContext: 'GUI toolkits and HTTP client middleware use polymorphism so callers treat all request handlers identically regardless of subtype.'
  },
  'encapsulation-property': {
    shortConcept: 'Encapsulation & @property',
    analogy: '@property is like a security guard at the vault door: visitors access money through the teller window, which checks authorization first.',
    introSnippet: 'class BankAccount:\n    def __init__(self, balance):\n        self._balance = balance\n    @property\n    def balance(self):\n        return self._balance\n\nacc = BankAccount(1000)\nprint("Balance:", acc.balance)',
    productionContext: 'Domain-Driven Design (DDD) prevents invalid state corruption across microservice entities using encapsulated property setters.'
  },
  'dunder-methods': {
    shortConcept: 'Dunder Methods & Magic Protocols',
    analogy: 'Dunder methods (__str__, __len__) are Python’s secret handshake: they let custom classes speak directly to built-in functions like len() and print().',
    introSnippet: 'class Book:\n    def __init__(self, title, pages):\n        self.title = title\n        self.pages = pages\n    def __len__(self):\n        return self.pages\n\nbook = Book("Fluent Python", 800)\nprint("Length of book:", len(book))',
    productionContext: 'Data science frameworks like PyTorch and NumPy overload arithmetic dunder methods (__add__, __matmul__) to enable tensor math.'
  },
  'iterators-generators': {
    shortConcept: 'The Iterator Protocol',
    analogy: 'An iterator is like a bookmark in a book: it knows exactly which page is next, and advancing it gives you one sentence at a time.',
    introSnippet: 'items = [10, 20, 30]\niterator = iter(items)\nprint("First:", next(iterator))\nprint("Second:", next(iterator))',
    productionContext: 'Database cursor streams fetch millions of records in bounded batches using iterators to prevent out-of-memory container crashes.'
  },
  'generators-yield': {
    shortConcept: 'Generators & The yield Keyword',
    analogy: 'yield is like pressing pause on a movie projector: it hands you the current frame, remembers its exact spot, and waits until you press play.',
    introSnippet: 'def count_up_to(max_val):\n    n = 1\n    while n <= max_val:\n        yield n\n        n += 1\n\nfor num in count_up_to(3):\n    print("Yielded:", num)',
    productionContext: 'Large language model (LLM) serving frameworks stream completion tokens to user interfaces via generator yield pipelines.'
  },
  'context-managers': {
    shortConcept: 'Custom Context Managers (__enter__, __exit__)',
    analogy: 'A context manager is like a personal assistant who turns on the lights when you enter a meeting room and turns them off when you leave.',
    introSnippet: 'class Timer:\n    def __enter__(self):\n        print("Timer started")\n        return self\n    def __exit__(self, exc_type, exc_val, exc_tb):\n        print("Timer stopped")\n\nwith Timer():\n    print("Running critical task...")',
    productionContext: 'Distributed database connection pools, thread locks, and AWS S3 upload streams manage resource leases with custom context managers.'
  },
  'itertools-tools': {
    shortConcept: 'itertools: High-Speed Iteration Tools',
    analogy: 'itertools is an industrial conveyor belt hub: splitting, pairing, cycling, and combining infinite product streams at maximum speed.',
    introSnippet: 'import itertools\ncolors = ["red", "blue"]\ncycles = list(itertools.islice(itertools.cycle(colors), 4))\nprint("Cycled sequence:", cycles)',
    productionContext: 'Recommendation engines combine product candidate pairs and permutations using itertools.product at compiled C speed.'
  },
  'type-annotations': {
    shortConcept: 'Type Hints & Generics (typing)',
    analogy: 'Type hints are like blueprint specifications in engineering: they tell the construction crew exactly what materials to expect.',
    introSnippet: 'from typing import List\n\ndef get_longest_word(words: List[str]) -> str:\n    return max(words, key=len)\n\nprint("Longest:", get_longest_word(["python", "typescript", "rust"]))',
    productionContext: 'Companies with tens of thousands of developers (Meta, Dropbox, Microsoft) rely on strict typing to prevent runtime production outages.'
  },
  'regex-basics': {
    shortConcept: 'Regular Expressions: Pattern Matching',
    analogy: 'A regular expression is like a fingerprint scanner: you define a template, and it instantly searches millions of pages for matching prints.',
    introSnippet: 'import re\ntext = "Order ID: 98452 confirmed"\nmatch = re.search(r"\\d+", text)\nif match:\n    print("Found ID:", match.group())',
    productionContext: 'Web application firewalls (WAFs) and security scanners evaluate incoming HTTP requests against regex patterns to block injection attacks.'
  },
  'regex-advanced': {
    shortConcept: 'Advanced Regex: Lookarounds & Substitution',
    analogy: 'Lookarounds are like a sniper scope: targeting text only when it is immediately preceded or followed by a specific security code.',
    introSnippet: 'import re\n# Redact sensitive credit card numbers\ncard_info = "Account: 4532-8899-1234-5678"\nredacted = re.sub(r"\\d{4}-\\d{4}-\\d{4}-", "XXXX-XXXX-XXXX-", card_info)\nprint("Redacted:", redacted)',
    productionContext: 'Data privacy compliance engines (GDPR, HIPAA) scrub PII, passwords, and tokens from enterprise telemetry with regex substitutions.'
  },
  'datetime-dates': {
    shortConcept: 'Dates, Times & Timezones',
    analogy: 'datetime is the universal clock tower: synchronizing global timestamps across UTC to prevent scheduling chaos between continents.',
    introSnippet: 'from datetime import datetime, timezone\nnow_utc = datetime.now(timezone.utc)\nprint("Current UTC Year:", now_utc.year)\nprint("Current UTC Month:", now_utc.month)',
    productionContext: 'Global trading desks and calendar booking platforms store all database timestamps in UTC to guarantee accurate audit logs.'
  },
  'datetime-parsing': {
    shortConcept: 'strptime & strftime Date Formatting',
    analogy: 'strptime is a translation dictionary for time: converting human date strings into computer timestamps, and vice-versa.',
    introSnippet: 'from datetime import datetime\ndate_str = "2026-09-18"\nparsed_date = datetime.strptime(date_str, "%Y-%m-%d")\nprint("Formatted:", parsed_date.strftime("%B %d, %Y"))',
    productionContext: 'Log ingestion agents parse hundreds of thousands of diverse web server timestamp formats per second into canonical ISO 8601 strings.'
  },
  'random-module': {
    shortConcept: 'Randomness & Cryptographic Secrets',
    analogy: 'random is rolling plastic dice for a board game; secrets is drawing a cryptographic security key inside a fortified bank vault.',
    introSnippet: 'import secrets\nsecure_token = secrets.token_hex(8)\nprint("Cryptographically secure session token:", secure_token)',
    productionContext: 'Authentication servers MUST use secrets (never random) for password resets, session tokens, and CSRF protection to prevent prediction attacks.'
  },
  'math-statistics': {
    shortConcept: 'Math & Statistical Analysis',
    analogy: 'The statistics module is an automated accountant: finding averages, medians, and variance across numbers in a single call.',
    introSnippet: 'import statistics\nlatency_ms = [45, 52, 48, 120, 50, 47]\nprint("Median latency:", statistics.median(latency_ms))\nprint("Mean latency:", round(statistics.mean(latency_ms), 1))',
    productionContext: 'Site reliability engineering (SRE) monitoring agents compute p50, p90, and p99 service latencies to trigger automated auto-scaling.'
  },
  'project-guessing-game': {
    shortConcept: 'Project: Number Guessing Game',
    analogy: 'This project is a classic carnival game: testing feedback loops, user input, condition comparisons, and loop termination in action.',
    introSnippet: 'import random\nsecret = random.randint(1, 10)\nprint("Secret number generated between 1 and 10.")',
    productionContext: 'Interactive CLI tools and diagnostic scripts utilize the exact same loop, input parsing, and stateful tracking mechanics.'
  },
  'project-tip-calculator': {
    shortConcept: 'Project: Tip & Bill Splitter',
    analogy: 'A restaurant bill calculator: computing percentages, splitting totals fairly among diners, and formatting clean currency output.',
    introSnippet: 'bill = 120.0\ntip_pct = 15\ntotal = bill * (1 + tip_pct / 100)\nprint(f"Total with tip: ${total:.2f}")',
    productionContext: 'Point-of-Sale (POS) software at Toast and Square applies tax rates, tips, and itemized bill splits using robust rounding algorithms.'
  },
  'project-todo-list': {
    shortConcept: 'Project: To-Do List Manager',
    analogy: 'A task management board: tracking tasks through pending, in-progress, and completed states with full CRUD operations.',
    introSnippet: 'todos = []\ntodos.append({"task": "Write unit tests", "done": False})\nprint("Tasks in queue:", len(todos))',
    productionContext: 'Task queuing platforms (Jira, Linear, Asana) maintain distributed task state models across millions of teams worldwide.'
  },
  'project-word-stats': {
    shortConcept: 'Project: Text Word Statistics',
    analogy: 'A linguistic analyst tool: measuring vocabulary richness, token frequency, and sentence lengths across documents.',
    introSnippet: 'text = "Python is fast Python is clean"\nwords = text.lower().split()\nprint("Total words:", len(words))\nprint("Unique words:", len(set(words)))',
    productionContext: 'Search indexing and content recommendation engines compute term frequencies (TF-IDF) across crawled web pages.'
  },
  'project-caesar-cipher': {
    shortConcept: 'Project: Caesar Cipher Cryptography',
    analogy: 'The ancient Roman code wheel: rotating every letter forward by a fixed key number so only the sender and receiver can read the message.',
    introSnippet: 'letter = "A"\nshifted = chr(ord(letter) + 3)\nprint(f"Encrypted {letter} -> {shifted}")',
    productionContext: 'Symmetric cryptography, hashing, and token obfuscation build upon fundamental character rotation and modular arithmetic concepts.'
  },
  'project-credit-card': {
    shortConcept: 'Project: Credit Card Validator (Luhn)',
    analogy: 'The Luhn algorithm checksum: a mathematical fingerprint built into every card number to instantly catch mistyped digits.',
    introSnippet: 'def luhn_checksum(digits):\n    return sum(int(d) for d in digits) % 10 == 0\nprint("Quick check:", luhn_checksum("1234"))',
    productionContext: 'Payment checkout forms validate card numbers client-side and server-side before submitting costly gateway authorization requests.'
  },
  'project-bank-account': {
    shortConcept: 'Project: OOP Bank Account Model',
    analogy: 'A digital bank branch: opening accounts, depositing funds, validating overdraft protection, and maintaining an immutable transaction ledger.',
    introSnippet: 'class Account:\n    def __init__(self, owner, balance=0):\n        self.owner = owner\n        self.balance = balance\n\nacc = Account("Elena", 500)\nprint(f"{acc.owner} balance: ${acc.balance}")',
    productionContext: 'Core banking platforms (Finacle, Stripe Treasury) enforce strict encapsulation, balance invariants, and audit trails for accounts.'
  },
  'project-log-analyzer': {
    shortConcept: 'Project: Web Server Log Analyzer',
    analogy: 'A security guard inspecting building entry badges: parsing visitor logs, tallying error codes, and flagging suspicious behavior.',
    introSnippet: 'log_line = \'192.168.1.1 - - [18/Sep/2026:08:00:00] "GET /api/health" 200\'\nstatus_code = log_line.split()[-1]\nprint("Response status:", status_code)',
    productionContext: 'SIEM platforms (Datadog, Elastic, Cloudflare Analytics) parse gigabytes of edge access logs per second to block DDoS attacks.'
  },
  'project-password-generator': {
    shortConcept: 'Project: Secure Password Generator',
    analogy: 'A master locksmith forging an unbreakable combination: mixing uppercase, lowercase, numbers, and symbols into unpredictable keys.',
    introSnippet: 'import secrets, string\nchars = string.ascii_letters + string.digits\npassword = "".join(secrets.choice(chars) for _ in range(12))\nprint("Generated secure password:", password)',
    productionContext: 'Password managers (1Password, Bitwarden) generate high-entropy master passwords and encryption keys using cryptographic RNGs.'
  },
  'project-expense-tracker': {
    shortConcept: 'Project: Personal Expense Tracker',
    analogy: 'A personal financial dashboard: recording category receipts, generating monthly expenditure breakdowns, and persisting data to disk.',
    introSnippet: 'expenses = [{"category": "Food", "amount": 42.50}]\ntotal = sum(item["amount"] for item in expenses)\nprint(f"Total spent: ${total:.2f}")',
    productionContext: 'Enterprise ERP systems (SAP, NetSuite) aggregate multi-currency expenses, category budgets, and compliance reports at scale.'
  }
};

/**
 * A complete ladder text carries all three tier headings. Used as the
 * idempotency marker: a text that already has them is generated output and
 * must never be regenerated from itself.
 */
export function isLadderText(text: string): boolean {
  return text.includes('🟢 Foundation') && text.includes('🟡 Building Up') && text.includes('🔴 Mastery');
}

/**
 * Section content is authored raw HTML. When a `<pre>` starts mid-line the
 * preceding `<p>` opens a type-6 HTML block, which `marked` ends at the first
 * blank line — so a blank line inside `<pre><code>` (seen in decorators,
 * encapsulation-property and oop-classes) would turn the following `# comment`
 * into an `<h1>` inside the code block. Giving every `<pre>` its own paragraph
 * makes marked parse it as a type-1 HTML block, which blank lines cannot split.
 */
export function normalizeHtmlBlocks(html: string): string {
  const parts = String(html).split(/(<pre(?=[\s>])[\s\S]*?<\/pre>)/i);
  let out = '';
  for (const part of parts) {
    if (/^<pre(?=[\s>])/i.test(part)) {
      out = out.replace(/\s+$/, '') + '\n\n' + part + '\n\n';
    } else {
      out += part;
    }
  }
  return out;
}

/**
 * Build the 3-tier Ladder concept explanation for any lesson
 */
export function buildLadderConceptExplanation(
  lessonId: string,
  rawLesson: any,
  meta: { shortConcept: string; analogy: string; introSnippet: string; productionContext: string },
  prereqs: string[]
): string {
  const prereqDisplay = prereqs.length > 0
    ? prereqs.map(p => `\`${p}\``).join(', ')
    : 'None — absolute beginner friendly!';

  // Extract existing content parts. Prefer enriched_content first because the
  // render pipeline selects it first (script/content.mjs).
  const existingConcept = rawLesson.enriched_content?.concept_explanation || rawLesson.concept_explanation || '';
  const mentalModel = rawLesson.mental_model || rawLesson.enriched_content?.mental_model || '';
  const underTheHood = rawLesson.what_happens_under_the_hood || rawLesson.enriched_content?.what_happens_under_the_hood || '';
  const sections = rawLesson.sections || rawLesson.enriched_content?.sections || [];
  const description = rawLesson.description || rawLesson.summary || '';

  // Idempotency guard: this script used to be re-run over its own output, and
  // the fixed-offset slicing below compounded the damage into mid-word
  // fragments ("sername = username", "ndation Example:"). A text that already
  // carries the ladder markers is returned untouched so re-runs are a no-op.
  if (isLadderText(existingConcept)) {
    return existingConcept;
  }

  let foundationBody = '';
  let buildingUpBody = '';
  let masteryBody = '';

  if (existingConcept && existingConcept.length > 300) {
    // Format 1: Has numbered sections like 1.1, 1.2, 1.3, 1.4, 1.5
    const parts = existingConcept.split(/###\s+\d+\.\d+\s+/);
    if (parts.length >= 4) {
      const cleanSection = (txt: string) => txt.replace(/^[^\n]+\n+/, '').trim();
      const p1Clean = cleanSection(parts[1] || '');
      const p2Clean = cleanSection(parts[2] || '');
      const p3Clean = cleanSection(parts[3] || '');
      const p4Clean = cleanSection(parts[4] || '');
      const p5Clean = parts[5] ? cleanSection(parts[5]) : '';

      foundationBody = `${meta.analogy}\n\n${p1Clean}\n\n> *\"You can do this! Everyone starts at the foundation and builds upward step-by-step.\"*`;
      buildingUpBody = `#### How It Works Under the Hood\n${p2Clean}\n\n#### Practical Applications & When to Use It\n${p3Clean}` +
        (p5Clean ? `\n\n#### Architecture & Execution Flow\n\`\`\`\n${p5Clean.replace(/^```[a-z]*\r?\n?/i, '').replace(/\r?\n?```$/i, '')}\n\`\`\`` : '');
      masteryBody = `#### Edge Cases, Gotchas & When NOT to Use It\n${p4Clean}\n\n#### Enterprise Scale Context\n${meta.productionContext}`;
    } else {
      // Non-numbered long text. Split on paragraph boundaries only — the old
      // fixed-offset slices here cut mid-word and produced fragments such as
      // "sername = username" or "ndation Example:".
      const paragraphs = existingConcept.split(/\n{2,}/).map((p: string) => p.trim()).filter(Boolean);
      const foundationText = description || paragraphs[0] || '';
      const remaining = (description ? paragraphs : paragraphs.slice(1)).join('\n\n');
      foundationBody = `${meta.analogy}\n\n${foundationText}\n\n> *\"You can do this! Everyone starts at the foundation and builds upward step-by-step.\"*`;
      buildingUpBody = remaining
        ? `#### Practical Patterns & Usage\n${remaining}`
        : `Mastering ${meta.shortConcept} requires understanding both standard syntax patterns and common operational workflows.`;
      masteryBody = `#### Deep Dive & Advanced Architecture\n\n#### Enterprise Scale Context\n${meta.productionContext}`;
    }
  } else if (mentalModel || underTheHood) {
    // Format 2: Has mental_model and what_happens_under_the_hood
    foundationBody = `${meta.analogy}\n\n${mentalModel}\n\n> *\"You can do this! Take it step-by-step from beginner to advanced.\"*`;
    
    // Building up from code examples and best practices
    const bestPractices = rawLesson.best_practices || rawLesson.enriched_content?.best_practices || [];
    const bpList = bestPractices.length > 0
      ? '\n\n#### Practical Best Practices\n' + bestPractices.map((b: string) => `- ${b}`).join('\n')
      : '';
    buildingUpBody = `Mastering ${meta.shortConcept} requires understanding both standard syntax patterns and common operational workflows.${bpList}`;

    masteryBody = `#### CPython Internals & Virtual Machine\n${underTheHood}\n\n#### Enterprise Scale Context\n${meta.productionContext}`;
  } else if (sections && sections.length > 0) {
    // Format 3: Has sections array
    const sec0 = sections[0];
    const sec1 = sections[1] || sections[0];
    const sec2 = sections[2] || sections[1] || sections[0];
    const secLast = sections[sections.length - 1];
    const secContent = (section: any) => normalizeHtmlBlocks(section?.content || '');

    foundationBody = `${meta.analogy}\n\n${description ? `<p>${description}</p>\n\n` : ''}${secContent(sec0)}\n\n> *\"You can do this! Take it step-by-step from beginner to advanced.\"*`;
    buildingUpBody = `#### ${sec1?.title || 'Core Mechanics'}\n${secContent(sec1)}\n\n` + (sec2 && sec2 !== sec1 ? `#### ${sec2.title}\n${secContent(sec2)}` : '');
    masteryBody = `#### ${secLast?.title || 'Advanced Systems & Architecture'}\n${secContent(secLast)}\n\n#### Enterprise Scale Context\n${meta.productionContext}`;
  } else {
    // Fallback synthesis
    foundationBody = `${meta.analogy}\n\n${description || `Welcome to ${meta.shortConcept}. Here we establish the fundamental concepts and minimal syntax.`}\n\n> *\"You can do this! Take it step-by-step from beginner to advanced.\"*`;
    buildingUpBody = `In everyday software development, ${meta.shortConcept} enables robust and maintainable code through idiomatic Python patterns.`;
    masteryBody = `Under the hood in CPython, ${meta.shortConcept} operates with specific memory layouts and execution lifecycles.\n\n#### Enterprise Scale Context\n${meta.productionContext}`;
  }

  // Ensure simple introductory example is in Foundation
  const introCodeBlock = `\n\n#### 🟢 Simple Foundation Example:\n\`\`\`python\n${meta.introSnippet}\n\`\`\``;

  return `> 💡 **Prerequisites**: ${prereqDisplay}\n> 🎯 **Learning Ladder**: 🟢 Level 1 (Foundation) ➔ 🟡 Level 2 (Building Up) ➔ 🔴 Level 3 (Mastery)\n\n### 🟢 Foundation: What is ${meta.shortConcept}?\n${foundationBody}${introCodeBlock}\n\n### 🟡 Building Up: How It Works & Core Mechanics\n${buildingUpBody}\n\n### 🔴 Mastery: Advanced Patterns & Deep Dive\n${masteryBody}`;
}

/**
 * Build progressive 3-tier worked examples
 */
function buildLadderWorkedExamples(lessonId: string, rawLesson: any, meta: any): any[] {
  const existing = rawLesson.worked_examples || rawLesson.enriched_content?.worked_examples || [];
  const codeExamples = rawLesson.code_examples || rawLesson.enriched_content?.code_examples || [];
  const sections = rawLesson.sections || rawLesson.enriched_content?.sections || [];

  if (existing.length >= 3) {
    return [
      {
        ...existing[0],
        title: existing[0].title.startsWith('🟢') ? existing[0].title : `🟢 Level 1 (Foundation): ${existing[0].title}`,
        difficulty: 'Beginner'
      },
      {
        ...existing[1],
        title: existing[1].title.startsWith('🟡') ? existing[1].title : `🟡 Level 2 (Building Up): ${existing[1].title}`,
        difficulty: 'Intermediate'
      },
      {
        ...existing[2],
        title: existing[2].title.startsWith('🔴') ? existing[2].title : `🔴 Level 3 (Mastery): ${existing[2].title}`,
        difficulty: 'Advanced'
      }
    ];
  }

  // If code_examples exist (Format 2)
  if (codeExamples.length >= 3) {
    const ce0 = codeExamples[0];
    const ce1 = codeExamples[1];
    const ceLast = codeExamples[codeExamples.length - 1];
    return [
      {
        title: `🟢 Level 1 (Foundation): ${ce0.title || 'Basic Usage'}`,
        difficulty: 'Beginner',
        problem: ce0.description || `Understand foundational syntax of ${meta.shortConcept}.`,
        solution: ce0.code,
        output: ce0.output || '',
        explanation: ce0.description || 'Foundational usage demonstrating minimal complexity.'
      },
      {
        title: `🟡 Level 2 (Building Up): ${ce1.title || 'Practical Implementation'}`,
        difficulty: 'Intermediate',
        problem: ce1.description || `Apply ${meta.shortConcept} in a realistic multi-step workflow.`,
        solution: ce1.code,
        output: ce1.output || '',
        explanation: ce1.description || 'Intermediate pattern showing core features working together.'
      },
      {
        title: `🔴 Level 3 (Mastery): ${ceLast.title || 'Production Pattern'}`,
        difficulty: 'Advanced',
        problem: ceLast.description || `Optimized, production-grade implementation of ${meta.shortConcept}.`,
        solution: ceLast.code,
        output: ceLast.output || '',
        explanation: ceLast.description || 'Production pattern handling scale, performance, and edge cases.'
      }
    ];
  }

  // If sections exist (Format 3)
  const gatheredExamples: any[] = [];
  for (const sec of sections) {
    if (sec.codeExamples && Array.isArray(sec.codeExamples)) {
      for (const ce of sec.codeExamples) {
        gatheredExamples.push(ce);
      }
    }
  }

  if (gatheredExamples.length >= 3) {
    return [
      {
        title: `🟢 Level 1 (Foundation): ${gatheredExamples[0].title || 'Getting Started'}`,
        difficulty: 'Beginner',
        problem: gatheredExamples[0].explanation || `Master basic syntax of ${meta.shortConcept}.`,
        solution: gatheredExamples[0].code,
        output: gatheredExamples[0].output || '',
        explanation: gatheredExamples[0].explanation || 'Foundational example demonstrating minimal syntax.'
      },
      {
        title: `🟡 Level 2 (Building Up): ${gatheredExamples[1].title || 'Practical Workflow'}`,
        difficulty: 'Intermediate',
        problem: gatheredExamples[1].explanation || `Handle practical requirements using ${meta.shortConcept}.`,
        solution: gatheredExamples[1].code,
        output: gatheredExamples[1].output || '',
        explanation: gatheredExamples[1].explanation || 'Practical application handling standard real-world requirements.'
      },
      {
        title: `🔴 Level 3 (Mastery): ${gatheredExamples[gatheredExamples.length - 1].title || 'Production Architecture'}`,
        difficulty: 'Advanced',
        problem: gatheredExamples[gatheredExamples.length - 1].explanation || `Production optimization and error resilience for ${meta.shortConcept}.`,
        solution: gatheredExamples[gatheredExamples.length - 1].code,
        output: gatheredExamples[gatheredExamples.length - 1].output || '',
        explanation: gatheredExamples[gatheredExamples.length - 1].explanation || 'Advanced systems pattern built for high reliability at scale.'
      }
    ];
  }

  // Fallback defaults
  return [
    {
      title: `🟢 Level 1 (Foundation): Intro to ${meta.shortConcept}`,
      difficulty: 'Beginner',
      problem: `Write a simple script demonstrating the fundamental syntax of ${meta.shortConcept}.`,
      solution: meta.introSnippet,
      output: '',
      explanation: `This simple example proves that ${meta.shortConcept} is easy to get started with.`
    },
    {
      title: `🟡 Level 2 (Building Up): Practical ${meta.shortConcept} Workflow`,
      difficulty: 'Intermediate',
      problem: `Build a functional data processing script using ${meta.shortConcept}.`,
      solution: `# Level 2 practical workflow\n${meta.introSnippet}\nprint("Processed successfully.")`,
      output: 'Processed successfully.',
      explanation: `Intermediate implementation showing clean separation of concerns and robust logic.`
    },
    {
      title: `🔴 Level 3 (Mastery): Enterprise Resilience for ${meta.shortConcept}`,
      difficulty: 'Advanced',
      problem: `Implement production-grade error handling and performance guardrails for ${meta.shortConcept}.`,
      solution: `try:\n    # High-reliability execution block\n    ${meta.introSnippet.replace(/\n/g, '\n    ')}\nexcept Exception as err:\n    print(f"Handled error safely: {err}")`,
      output: '',
      explanation: `Production pattern ensuring fail-safe execution and zero resource leaks.`
    }
  ];
}

/**
 * Build progressive 3-tier common pitfalls
 */
function buildLadderCommonPitfalls(lessonId: string, rawLesson: any, meta: any): any[] {
  const existing = rawLesson.common_pitfalls || rawLesson.enriched_content?.common_pitfalls || [];

  if (existing.length >= 3) {
    return existing.map((pitfall: any, idx: number) => {
      const name = pitfall.name || pitfall.pitfall || pitfall.title || 'Common Pitfall';
      let tieredName = name;
      if (!name.match(/^[🟢🟡🔴]/)) {
        if (idx === 0 || idx === 1) {
          tieredName = `🟢 Beginner Pitfall: ${name}`;
        } else if (idx === 2 || idx === 3) {
          tieredName = `🟡 Intermediate Pitfall: ${name}`;
        } else {
          tieredName = `🔴 Advanced Pitfall: ${name}`;
        }
      }
      return {
        ...pitfall,
        name: tieredName
      };
    });
  }

  // Synthesize standard tiered pitfalls for lessons missing them
  return [
    {
      name: `🟢 Beginner Pitfall: Syntax or Name Typos in ${meta.shortConcept}`,
      buggy_code: `# Mistyped variable or missing closing parenthesis\nresult = ${meta.shortConcept.toLowerCase().replace(/[^a-z]/g, '_')}_val`,
      error_behavior: 'NameError: name is not defined',
      why_it_happens: 'Beginners frequently encounter typos or forgotten definitions before using an identifier.',
      how_to_fix: `# Declare and verify variables before execution\nval = 10\nprint("Defined correctly:", val)`
    },
    {
      name: `🟡 Intermediate Pitfall: Unintended State Mutation or Scope Leakage`,
      buggy_code: `# Modifying shared state or unexpected variable shadowing\ndef update_state(data=[]):\n    data.append(1)\n    return data`,
      error_behavior: 'Default mutable argument accumulates values across separate function calls.',
      why_it_happens: 'Default arguments in Python are evaluated once at function definition time, not at invocation time.',
      how_to_fix: `def update_state(data=None):\n    if data is None:\n        data = []\n    data.append(1)\n    return data`
    },
    {
      name: `🔴 Advanced Pitfall: Resource Leaks & High-Scale Performance Regressions`,
      buggy_code: `# Opening resources in a tight loop without closing or bounding memory\nfiles = [open(f"log_{i}.txt", "w") for i in range(5000)]`,
      error_behavior: 'OSError: [Errno 24] Too many open files (file descriptor exhaustion)',
      why_it_happens: 'Failing to release system resources leads to process termination under heavy production workloads.',
      how_to_fix: `for i in range(5):\n    with open(f"log_{i}.txt", "w") as f:\n        f.write("Safe")`
    }
  ];
}

/**
 * Build progressive 3-tier real world examples
 */
function buildLadderRealWorldExamples(lessonId: string, rawLesson: any, meta: any): any[] {
  const existing = rawLesson.real_world_examples || rawLesson.enriched_content?.real_world_examples || [];

  if (existing.length >= 3) {
    return existing.map((ex: any, idx: number) => {
      const title = ex.title || ex.company || 'Real-World Example';
      let tieredTitle = title;
      if (!title.match(/^[🟢🟡🔴]/)) {
        if (idx === 0) {
          tieredTitle = `🟢 Simple Script: ${title}`;
        } else if (idx === 1) {
          tieredTitle = `🟡 Scaled Service: ${title}`;
        } else {
          tieredTitle = `🔴 Enterprise Production: ${title}`;
        }
      }
      return {
        ...ex,
        title: tieredTitle
      };
    });
  }

  // Synthesize standard tiered real-world examples for lessons missing them
  return [
    {
      title: `🟢 Simple Script: Local Developer Automation Tool`,
      industry: 'Developer Productivity',
      company_context: 'Individual developers and IT administrators automate everyday repetitive workflows.',
      code: meta.introSnippet,
      output: '',
      explanation: 'A clean standalone script providing fast, local automation with zero dependencies.'
    },
    {
      title: `🟡 Scaled Service: Backend API Service Integration`,
      industry: 'Cloud Microservices',
      company_context: 'SaaS platforms run backend microservices processing requests concurrently.',
      code: `# Service integration layer\ndef handle_request(payload: dict) -> dict:\n    return {"status": "success", "processed": True}`,
      output: '',
      explanation: 'A modular service handler integrating validation and structured responses.'
    },
    {
      title: `🔴 Enterprise Production: High-Throughput Cloud Architecture`,
      industry: 'Distributed Systems',
      company_context: meta.productionContext,
      code: `# High-resilience production pattern\nimport time\n\ndef process_stream(events: list) -> int:\n    processed = 0\n    for event in events:\n        if event:\n            processed += 1\n    return processed`,
      output: '',
      explanation: meta.productionContext
    }
  ];
}

async function run() {
  console.log('='.repeat(70));
  console.log('PYLABS LADDER-BASED LEARNING CURRICULUM RESTRUCTURING');
  console.log('Restructuring all 72 lessons into 🟢 Foundation, 🟡 Building Up, 🔴 Mastery');
  console.log('='.repeat(70));

  let totalUpdated = 0;

  // Process module by module
  for (const mod of MODULES) {
    console.log(`\nProcessing Module ${mod.num}: ${mod.title} (${mod.lessons.length} lessons)...`);

    // Load curriculum module file
    const curriculumPath = join(CURRICULUM_DIR, mod.file);
    let curriculumData: any = { module_id: mod.id, title: mod.title, lessons: [] };
    if (existsSync(curriculumPath)) {
      curriculumData = JSON.parse(await readFile(curriculumPath, 'utf-8'));
    }

    const updatedCurriculumLessons: any[] = [];

    for (const lessonId of mod.lessons) {
      const newTitle = NEW_TITLES[lessonId] || lessonId;
      const meta = LESSON_METADATA[lessonId] || {
        shortConcept: newTitle.split(':')[0].trim(),
        analogy: `Mastering ${newTitle.split(':')[0]} provides essential programming leverage.`,
        introSnippet: `# ${newTitle}\nprint("Learning Python!")`,
        productionContext: `Production systems at scale depend on clean, robust implementations of this concept.`
      };
      const prereqs = PREREQUISITES_MAP[lessonId] || [];

      // Find source data across content/enriched, content/lessons, and curriculumData
      let sourceLesson: any = {};
      const enrichedFilePath = join(ENRICHED_DIR, `${lessonId}.json`);
      const lessonFilePath = join(LESSONS_DIR, `${lessonId}.json`);

      if (existsSync(enrichedFilePath)) {
        sourceLesson = JSON.parse(await readFile(enrichedFilePath, 'utf-8'));
      } else if (existsSync(lessonFilePath)) {
        sourceLesson = JSON.parse(await readFile(lessonFilePath, 'utf-8'));
      } else {
        const found = (curriculumData.lessons || []).find((l: any) => (l.lesson_id || l.id) === lessonId);
        if (found) sourceLesson = found;
      }

      // Build Ladder Components
      const ladderConceptExplanation = buildLadderConceptExplanation(lessonId, sourceLesson, meta, prereqs);
      const ladderWorkedExamples = buildLadderWorkedExamples(lessonId, sourceLesson, meta);
      const ladderCommonPitfalls = buildLadderCommonPitfalls(lessonId, sourceLesson, meta);
      const ladderRealWorldExamples = buildLadderRealWorldExamples(lessonId, sourceLesson, meta);

      // Preserve existing auxiliary fields (quizzes, exercises, takeaways, faq, syntax_reference)
      const existingEc = sourceLesson.enriched_content || {};
      const syntaxRef = sourceLesson.syntax_reference || existingEc.syntax_reference || '';
      const takeaways = sourceLesson.key_takeaways || sourceLesson.keyTakeaways || existingEc.key_takeaways || [
        `🟢 Foundation: Master core ${meta.shortConcept} syntax and mental models before moving to edge cases.`,
        `🟡 Building Up: Apply idiomatic Python patterns and clean functional design to everyday tasks.`,
        `🔴 Mastery: Understand CPython execution mechanics, memory tradeoffs, and production resilience.`
      ];
      const faq = sourceLesson.faq || existingEc.faq || [];
      const exercises = sourceLesson.exercises || existingEc.exercises || [];
      const practiceTasks = sourceLesson.practice_tasks || existingEc.practice_tasks || [];
      const readingTime = sourceLesson.readingTime || sourceLesson.time_estimate_minutes || existingEc.time_estimate_minutes || 20;

      // Construct Unified Enriched Object
      const fullEnrichedContent = {
        ...existingEc,
        title: newTitle,
        prerequisites: prereqs,
        time_estimate_minutes: readingTime,
        concept_explanation: ladderConceptExplanation,
        syntax_reference: syntaxRef,
        worked_examples: ladderWorkedExamples,
        common_pitfalls: ladderCommonPitfalls,
        real_world_examples: ladderRealWorldExamples,
        key_takeaways: takeaways,
        faq: faq,
        exercises: exercises,
        practice_tasks: practiceTasks
      };

      // 1. Prepare curriculum item for data/curriculum/enriched/m*-enriched.json
      const curriculumLessonItem = {
        lesson_id: lessonId,
        module_id: mod.id,
        title: newTitle,
        enriched_content: fullEnrichedContent
      };
      updatedCurriculumLessons.push(curriculumLessonItem);

      // 2. Prepare content/lessons/{lessonId}.json (flat structure with all fields)
      const flatLessonData = {
        ...sourceLesson,
        lesson_id: lessonId,
        id: lessonId,
        module_id: mod.id,
        module: mod.id,
        title: newTitle,
        prerequisites: prereqs,
        time_estimate_minutes: readingTime,
        readingTime: readingTime,
        concept_explanation: ladderConceptExplanation,
        syntax_reference: syntaxRef,
        worked_examples: ladderWorkedExamples,
        common_pitfalls: ladderCommonPitfalls,
        real_world_examples: ladderRealWorldExamples,
        key_takeaways: takeaways,
        keyTakeaways: takeaways,
        faq: faq,
        exercises: exercises,
        practice_tasks: practiceTasks,
        enriched_content: fullEnrichedContent
      };

      // 3. Prepare content/enriched/{lessonId}.json
      const enrichedSingleData = {
        ...sourceLesson,
        lesson_id: lessonId,
        id: lessonId,
        module_id: mod.id,
        title: newTitle,
        prerequisites: prereqs,
        readingTime: readingTime,
        enriched_content: fullEnrichedContent
      };

      // Write files
      await writeFile(lessonFilePath, JSON.stringify(flatLessonData, null, 2) + '\n', 'utf-8');
      await writeFile(enrichedFilePath, JSON.stringify(enrichedSingleData, null, 2) + '\n', 'utf-8');

      totalUpdated++;
      console.log(`  ✓ [${lessonId}] -> Ladder structured`);
    }

    // Save updated curriculum file
    curriculumData.lessons = updatedCurriculumLessons;
    await writeFile(curriculumPath, JSON.stringify(curriculumData, null, 2) + '\n', 'utf-8');
    console.log(`✓ Saved ${mod.file} (${updatedCurriculumLessons.length} lessons)`);
  }

  console.log('\n' + '='.repeat(70));
  console.log(`SUCCESS: All ${totalUpdated} lessons transformed to Ladder-Based Learning structure!`);
  console.log('='.repeat(70));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  run().catch(err => {
    console.error('Fatal error applying ladder learning:', err);
    process.exit(1);
  });
}
