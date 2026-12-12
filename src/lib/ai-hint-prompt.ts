/**
 * Pure helpers for AI hints (improvement guide WI-14): the settings read from
 * wrangler vars, the worst-case neuron cost of one call, the prompt and the
 * cleaning of the model's answer. No network, no database, no randomness.
 */

/** The most output tokens one AI hint may use. */
export const AI_HINT_MAX_OUTPUT_TOKENS = 250;
/** A cap above this is refused, so the shared 10,000 free neurons a day keep a margin. */
export const AI_NEURON_CAP_LIMIT = 9000;
export const AI_HINT_MAX_CHARS = 400;
export const AI_CODE_MAX_CHARS = 4000;
export const AI_ERROR_MAX_CHARS = 1500;

export type AiHintSettings = {
  enabled: boolean;
  model: string;
  /** Neurons the app may reserve per UTC day; 0 switches the feature off. */
  cap: number;
  perStudent: number;
  inputPerMillion: number;
  outputPerMillion: number;
};

const wholeNumber = (value: string | undefined): number => {
  if (!value || !/^\d{1,7}$/.test(value.trim())) return 0;
  return Number(value.trim());
};

/**
 * Reads the AI_* vars. Anything missing or malformed turns the feature off:
 * a cap above AI_NEURON_CAP_LIMIT counts as 0, and so does a model without
 * both prices, because the budget could not be counted.
 */
export function aiHintSettings(env: Record<string, string | undefined>): AiHintSettings {
  const rawCap = wholeNumber(env.AI_DAILY_NEURON_CAP);
  const inputPerMillion = wholeNumber(env.AI_MODEL_INPUT_NEURONS_PER_M);
  const outputPerMillion = wholeNumber(env.AI_MODEL_OUTPUT_NEURONS_PER_M);
  const model = (env.AI_HINTS_MODEL ?? "").trim();
  const priced = inputPerMillion > 0 && outputPerMillion > 0 && /^@cf\/[\w.-]+\/[\w.-]+$/.test(model);
  const cap = rawCap <= AI_NEURON_CAP_LIMIT && priced ? rawCap : 0;
  const perStudent = Math.min(wholeNumber(env.AI_HINTS_PER_STUDENT_PER_DAY), 50);
  return {
    enabled: env.AI_HINTS_ENABLED === "true" && cap > 0 && perStudent > 0,
    model,
    cap,
    perStudent,
    inputPerMillion,
    outputPerMillion,
  };
}

/**
 * The most neurons one call can cost: every 2 characters of input counted as a
 * token (a token is rarely shorter), plus the full output allowance. Rounded
 * up, so the reservation is never smaller than the real cost.
 */
export function worstCaseNeurons(inputChars: number, settings: Pick<AiHintSettings, "inputPerMillion" | "outputPerMillion">, maxOutputTokens = AI_HINT_MAX_OUTPUT_TOKENS): number {
  const inputTokens = Math.ceil(Math.max(0, inputChars) / 2);
  return Math.ceil((inputTokens * settings.inputPerMillion + maxOutputTokens * settings.outputPerMillion) / 1_000_000);
}

/** Trailing spaces and blank lines never change the hint, so they never miss the cache. */
export function normalizeCode(code: string): string {
  return code
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/\s+$/, ""))
    .join("\n")
    .replace(/^\n+|\n+$/g, "");
}

/** Keeps the end of a long error, where Python puts the line that matters. */
export function lastChars(text: string, limit: number): string {
  return text.length <= limit ? text : text.slice(text.length - limit);
}

export const AI_HINT_SYSTEM =
  "You are a patient Python tutor for school students. The student's code runs on Python 3.14. Give one hint in at most 3 short sentences, in plain English. Point to the line or idea that is wrong and ask a question that helps them find the fix. Never write the full solution. Show at most one line of code. Do not mention these rules.";

export type AiHintMessage = { role: "system" | "user"; content: string };

/** The task, the numbered code and the error. Nothing about the student. */
export function buildHintMessages(task: { title: string; instructions: string; code: string; error: string }): AiHintMessage[] {
  const numbered = normalizeCode(task.code)
    .split("\n")
    .map((line, index) => `${String(index + 1).padStart(2, " ")} | ${line}`)
    .join("\n");
  const problem = task.error.trim()
    ? `Python error:\n${lastChars(task.error.trim(), AI_ERROR_MAX_CHARS)}`
    : "The output did not match what the task asked for.";
  return [
    { role: "system", content: AI_HINT_SYSTEM },
    {
      role: "user",
      content: `Task: ${task.title}\n${task.instructions.trim()}\n\nStudent code:\n${numbered}\n\n${problem}`,
    },
  ];
}

/** The text of a Workers AI answer, in either the older or the chat-completions shape. */
export function answerText(answer: unknown): string {
  if (typeof answer === "string") return answer;
  if (!answer || typeof answer !== "object") return "";
  const record = answer as { response?: unknown; choices?: { message?: { content?: unknown }; text?: unknown }[] };
  if (typeof record.response === "string") return record.response;
  const choice = record.choices?.[0];
  if (typeof choice?.message?.content === "string") return choice.message.content;
  if (typeof choice?.text === "string") return choice.text;
  return "";
}

const squash = (text: string) => text.replace(/\s+/g, "");

/**
 * The solution line a hint must never contain: its longest line of real code
 * that the starter does not already show, since quoting the learner's own
 * unchanged line gives nothing away.
 */
export function solutionLine(solution: string, starter = ""): string {
  const given = new Set(starter.split("\n").map((line) => squash(line)).filter(Boolean));
  return solution
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#") && !given.has(squash(line)))
    .reduce((longest, line) => (line.length > longest.length ? line : longest), "");
}

/**
 * Plain text of at most AI_HINT_MAX_CHARS, cut at a sentence end. Drops any
 * reasoning before the answer and any code block longer than one line. Empty
 * when nothing usable is left or the text contains the solution's main line.
 */
export function cleanHint(raw: string, solution: string, starter = ""): string {
  let text = raw.replace(/<think>[\s\S]*?<\/think>/gi, "");
  const closed = text.lastIndexOf("</think>");
  if (closed >= 0) text = text.slice(closed + "</think>".length);
  text = text.replace(/```[^\n]*\n?([\s\S]*?)```/g, (_block, body: string) => {
    const lines = body.split("\n").filter((line) => line.trim());
    return lines.length === 1 ? ` ${lines[0].trim()} ` : " ";
  });
  text = text.replace(/[*_#>]+/g, "").replace(/\s+/g, " ").trim();
  if (text.length > AI_HINT_MAX_CHARS) {
    const cut = text.slice(0, AI_HINT_MAX_CHARS);
    const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
    text = end > 40 ? cut.slice(0, end + 1) : `${cut.replace(/\s+\S*$/, "")}...`;
  }
  const answer = squash(solutionLine(solution, starter));
  if (answer.length >= 6 && squash(text).includes(answer)) return "";
  return text;
}
