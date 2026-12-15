# Data structures and algorithms module: content plan (plan V14, owner answer R7)

Status: **waiting for the owner's approval.** No lesson content is written until this plan is approved (plan V14, Step 1). Written on branch `claude/guest-quiz-practice`; the module itself gets its own branch `claude/dsa-module` after approval.

Read with: `content/CONTENT_SPEC.md` (lesson budget, quiz kinds, Lab task shapes), `content/course-plan.json`, and the model for this plan, `2026-12-14-exam-skills-module-content-plan.md`.

## Owner decisions this plan needs

| # | Question | Proposal |
|---|---|---|
| D1 | Which course holds the module? | **Python in Depth, as a new module after `data-pipeline` (m17) and before the projects module (m18).** The lessons need functions, recursion (Foundations m5), lists and `collections.deque` (Foundations, `specialized-collections`) and classes (Practical), all taught earlier. Python Foundations is the other option, but merge sort needs recursion and stacks need classes to be taught well. |
| D2 | Does the Python in Depth final exam and certificate then cover the module? | **No for now,** the same stance as the Exam skills module: keep it out of the final exam's pool for one season, so certificates already earned mean the same thing. Revisit at the next season boundary. |
| D3 | How is Big-O taught? | **In plain words, as counting steps, with no formal notation beyond the names.** Lesson 1 counts operations in real Python on lists of 10, 100 and 1,000 items and names "grows like n", "grows like n squared", "grows like log n". No proofs, no limits, no best-and-worst-case tables. |
| D4 | Order of the six lessons | **Big-O first** (the other five use its words), then searching, then the two sorts, then the two collections. |

## Module

- **id** `data-structures-algorithms`, file `content/m20.json`, title "Data structures and algorithms", blurb: "How fast code grows with its data, and the classic searches, sorts, stacks and queues, written by hand and traced step by step."
- **Lessons, in order:** `big-o-plain-words`, `binary-search`, `insertion-sort`, `merge-sort`, `stacks`, `queues`.
- **Budget for each lesson** (Python in Depth rules, checked by `pnpm validate:lessons`): 1,200 to 2,500 prose words, aiming near 1,500; one `concept_explanation`; exactly 2 worked examples; 3 common pitfalls; 1 real-world example; key takeaways; FAQ; minutes within 25% of words / 150. No `input()` in examples or Labs. No emoji, no em dash.
- **Quiz for each lesson:** exactly 12 questions: 5 easy, 5 medium, 2 hard; every kind at least once (`concept`, `predict-output`, `spot-the-bug`, `syntax`, `true-false`, `multi-select`, `fill-blank`, `order-lines`, `match-output`); at least 3 `predict-output`. Every code answer is run in real CPython.
- **Lab for each lesson:** 8 tasks: `write`, `complete`, `fix`, `predict`, `trace`, `trace`, `refactor`, `challenge` last. Two trace tasks per lesson because tracing is the skill. No set printed unsorted. No timing in any check (a check never depends on how fast the learner's machine is); Big-O is shown by counting steps, not by clocks.
- **Also:** a cheat sheet card for the module in `content/cheatsheets.json`; further reading in `content/related-references.json` (PyLabs references, cheat sheets and projects first, at most one python.org link, per owner answer R6); then `pnpm content` regenerates `src/content/*` (no hand edits); `STATS` drives the counts on Home and in `llms.txt`.

## Lesson 1: `big-o-plain-words` ("How fast does it grow?")

- **Objectives:** count the steps a loop takes; say how the count grows when the list doubles; name the three common shapes (grows like n, like n squared, like log n) and the flat one (the same however big); pick the faster of two approaches by counting, not guessing.
- **Concept sections:** Counting steps, not seconds (why clocks mislead); A loop over n items; A loop inside a loop; Halving (why log n is small); Constant steps (`list[0]`, a dictionary lookup); Reading `in` on a list versus on a set; What this lesson leaves out on purpose.
- **Worked examples:** (1) a step counter added to a linear search and a nested-loop duplicate check, run on 10, 100 and 1,000 items and printed as a table; (2) the same membership test on a list and on a set, counted by a hand-made step counter and explained.
- **Pitfalls:** timing code and trusting one run; counting the lines instead of the loop passes; saying "fast" for small data when the growth is the real question.
- **Real world:** finding a name in a phone book by reading every page versus opening in the middle.
- **Lab:** write a step counter for a loop; complete a nested-loop counter; fix a counter that counts the wrong line; predict the counts for a list of 5; trace a loop's counter (i, count); trace a nested loop (i, j, count); refactor a nested duplicate check to a set with the same output; challenge: return how many comparisons linear search makes for every position in a list of 8.

## Lesson 2: `binary-search` ("Binary search")

- **Objectives:** explain why the list must be sorted; write the loop with `low`, `high` and `mid`; return the index or -1; count how few steps it takes; use `bisect` and say what it does.
- **Concept sections:** The guessing game (higher or lower); Sorted data is the rule; The three pointers; The loop and its stopping condition (`low <= high`); Why it takes about log n steps (link to lesson 1); Off-by-one traps; The standard library `bisect`.
- **Worked examples:** (1) binary search for 23 in a sorted list of 11 numbers, printing `low`, `high`, `mid` each round; (2) the same search with a step counter against linear search on 1,000 sorted numbers.
- **Pitfalls:** running it on an unsorted list and getting a wrong "not found"; `low < high` skipping the last item; `mid = (low + high) / 2` giving a float.
- **Real world:** opening a dictionary near the middle and narrowing down.
- **Lab:** write the search; complete the `mid` update; fix a loop that never ends; predict the index returned; trace a search (low, high, mid, item); trace a failed search for a missing value; refactor a linear search on sorted data to binary search with the same answers; challenge: return the first position of a repeated value.

## Lesson 3: `insertion-sort` ("Insertion sort")

- **Objectives:** sort a list by inserting each item into the sorted part; trace each pass; explain why it is slow on big lists (n squared) and quick on nearly sorted ones; compare it with bubble sort and `sorted()`.
- **Concept sections:** Sorting a hand of cards; The sorted part and the next item; Shifting, not swapping; The inner `while` loop; Tracing one pass; Nearly sorted data; Stable sorting in one paragraph; `sorted()` and `list.sort()` (what real programs use).
- **Worked examples:** (1) insertion sort of six numbers printing the list after each pass; (2) sorting a list of (name, mark) pairs by mark and showing that equal marks keep their order.
- **Pitfalls:** overwriting a value while shifting (forgetting to hold `key`); an inner loop condition that reads index -1; confusing it with bubble sort from the Exam skills module.
- **Real world:** putting new library returns into an already tidy shelf.
- **Lab:** write the outer loop; complete the shifting `while`; fix a sort that loses a value; predict the list after the third pass; trace one pass (i, key, list); trace the whole sort of a short list (pass, list); refactor to sort by the second item of each pair with the same output; challenge: count the shifts for a sorted, a reversed and a mixed list of 6.

## Lesson 4: `merge-sort` ("Merge sort")

- **Objectives:** split a list in halves until each part has one item; merge two sorted lists into one; write the recursive function; explain why it grows like n log n and so beats insertion sort on large data; say what it costs in memory.
- **Concept sections:** Divide and conquer; Merging two sorted lists (the key move); The recursive split and its base case; Following the calls; Why n log n (halving and merging, in plain words); The memory it uses; When to use the built-in.
- **Worked examples:** (1) `merge(left, right)` on two short sorted lists, printing each choice; (2) `merge_sort` of eight numbers printing each split and each merge.
- **Pitfalls:** a missing base case (infinite recursion); forgetting to append the leftover items after one side runs out; merging two unsorted halves.
- **Real world:** two sorted queues of exam scripts joined into one pile.
- **Lab:** write `merge`; complete the leftover appends; fix a base case that never stops; predict the output of one merge; trace a merge (i, j, result); trace the splits of a list of 4; refactor a merge that uses `pop(0)` to use two indexes with the same output; challenge: count how many comparisons `merge_sort` makes on a list of 8.

## Lesson 5: `stacks` ("Stacks")

- **Objectives:** describe last in, first out; build a stack with a list (`append`, `pop`); write a small `Stack` class with `push`, `pop`, `peek`, `is_empty`; use a stack for brackets matching and undo; say what happens on an empty pop.
- **Concept sections:** A pile of plates; Last in, first out; A stack from a list; A `Stack` class that hides the list; Peeking and the empty stack; Matching brackets; Undo; Where stacks are hiding (the call stack, linking to recursion).
- **Worked examples:** (1) a `Stack` class used to reverse a word; (2) a bracket checker for `()[]{}` returning True or False for five test strings.
- **Pitfalls:** `pop` on an empty list raising `IndexError` unhandled; popping from the front with `pop(0)`; checking only the count of brackets and not their order.
- **Real world:** the back button in a browser.
- **Lab:** write `push` and `pop`; complete `peek` and `is_empty`; fix a stack that returns the first item instead of the last; predict a sequence of pushes and pops; trace a stack through five operations (op, stack); trace a bracket check (char, stack); refactor an index-juggling reverse to a stack with the same output; challenge: evaluate a postfix expression like `3 4 + 2 *`.

## Lesson 6: `queues` ("Queues")

- **Objectives:** describe first in, first out; use `collections.deque` (`append`, `popleft`); write a `Queue` class with `enqueue`, `dequeue`, `is_empty`; say why `list.pop(0)` is the wrong tool (link to lesson 1); use a queue for a print queue and a round of turns; meet a circular queue in one paragraph.
- **Concept sections:** A line at the till; First in, first out; Why not a list (the cost of `pop(0)`, counted); `deque` from `collections`; A `Queue` class; A print queue; Taking turns (round robin); Stack or queue: choosing by the order you need.
- **Worked examples:** (1) a `Queue` class serving five customers in order, printing the queue each time; (2) a round-robin of three jobs where each gets two steps and goes to the back if unfinished.
- **Pitfalls:** `dequeue` on an empty queue; using a plain list for a long queue; mixing up the front and the back.
- **Real world:** a help desk ticket line.
- **Lab:** write `enqueue` and `dequeue`; complete `is_empty`; fix a queue that serves the newest first; predict the order of service for a list of arrivals; trace a queue through six operations (op, queue); trace round robin (turn, job, left); refactor a list-based queue to `deque` with the same output; challenge: simulate a bank line where a customer arrives every second step and report the longest queue.

## Checks when the content is written

- `pnpm content`, then `pnpm validate:lessons` and `pnpm validate:labs` (CPython runs every example, block and Lab task), then the content tests. Every algorithm is run against Python's own `sorted()`, `bisect` and `collections.deque` on many random lists, in a throwaway script, before its lesson is written.
- `src/content/stats.json` counts go up; Home and `llms.txt` read `STATS`; `public/llms.txt` is edited by hand only where it states numbers.
- Guide: no new page; the module appears in the course and Lab lists by itself. If a page's text names a count, it reads `STATS`.
- The module stays out of the course final exam's pool (D2). The flashcards page picks up its quiz questions by itself (the existing filter drops the kinds flashcards cannot show).
- AGENT_LOG entry, What's new item, and the plan's V14 boxes.

## Estimate

Six lessons, 72 quiz questions and 48 Lab tasks, about two existing modules. One branch, one lesson per commit, validated lesson by lesson. V15 (testing and tidy code) and V16 (data and databases) each get their own content plan after this one ships.
