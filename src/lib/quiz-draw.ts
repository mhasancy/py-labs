/**
 * The draw for a lesson quiz (plan V13). A lesson keeps a bank of questions;
 * one attempt shows QUIZ_ATTEMPT_SIZE of them, so a retake differs. The draw
 * is pure and has no server imports, so the browser can use it for guest
 * practice too. The server uses it when it issues a signed-in attempt and
 * stores the drawn ids, so finalization marks only what was drawn.
 */

export const QUIZ_ATTEMPT_SIZE = 12;
/** The mix of one attempt: 5 easy, 5 medium and 2 hard. */
export const QUIZ_DRAW_MIX: Readonly<Record<string, number>> = { easy: 5, medium: 5, hard: 2 };
const MIN_PREDICT_OUTPUT = 3;
const TRIES = 300;

type Drawable = { id: string; kind: string; difficulty: string };

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pick<T extends Drawable>(pool: readonly T[], size: number, random: () => number): T[] {
  const chosen = new Set<T>();
  const order = shuffled(pool, random);
  for (const [difficulty, want] of Object.entries(QUIZ_DRAW_MIX)) {
    let taken = 0;
    for (const question of order) {
      if (taken >= want) break;
      if (question.difficulty === difficulty && !chosen.has(question)) {
        chosen.add(question);
        taken += 1;
      }
    }
  }
  // A difficulty with too few questions is topped up from whatever is left.
  for (const question of order) {
    if (chosen.size >= size) break;
    chosen.add(question);
  }
  return [...chosen];
}

/**
 * Draws one attempt from a lesson's bank: the fixed difficulty mix, every kind
 * the bank has at least once, and at least three predict-output questions when
 * the bank has that many. A bank no larger than the attempt is returned whole.
 * Questions come back in bank order so the quiz reads the way the lesson does.
 */
export function drawLessonQuestions<T extends Drawable>(pool: readonly T[], random: () => number = Math.random, size = QUIZ_ATTEMPT_SIZE): T[] {
  if (pool.length <= size) return [...pool];
  const kinds = new Set(pool.map((question) => question.kind));
  const predictions = pool.filter((question) => question.kind === "predict-output").length;
  const needPredict = Math.min(MIN_PREDICT_OUTPUT, predictions);
  let best: T[] = [];
  for (let attempt = 0; attempt < TRIES; attempt += 1) {
    const drawn = pick(pool, size, random);
    best = drawn;
    const drawnKinds = new Set(drawn.map((question) => question.kind));
    const predicted = drawn.filter((question) => question.kind === "predict-output").length;
    if (drawnKinds.size === kinds.size && predicted >= needPredict) break;
  }
  const keep = new Set(best);
  return pool.filter((question) => keep.has(question));
}
