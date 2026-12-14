/**
 * Which quiz questions become flashcards. A flashcard is answered in your
 * head, so the two kinds that need a drag or a pairing on screen (putting lines
 * in order, matching snippets to outputs) are left out. Quizzes and exams still
 * use every kind.
 */
import "server-only";
import { MODULES, moduleQuestions } from "@/content";

export const FLASHCARD_EXCLUDED_KINDS: ReadonlySet<string> = new Set(["order-lines", "match-output"]);

export function flashcardQuestions<T extends { kind: string }>(questions: T[]): T[] {
  return questions.filter((question) => !FLASHCARD_EXCLUDED_KINDS.has(question.kind));
}

/** Modules that keep at least one card after filtering, so a link only ever opens a deck that exists. */
export function flashcardModuleIds(): Promise<Set<string>> {
  // The content is fixed per deployment, so the answer is worked out once per isolate.
  cached ??= (async () => {
    const ids = new Set<string>();
    await Promise.all(
      MODULES.map(async (courseModule) => {
        if (flashcardQuestions(await moduleQuestions(courseModule.id)).length > 0) ids.add(courseModule.id);
      }),
    );
    return ids;
  })();
  return cached;
}

let cached: Promise<Set<string>> | undefined;
