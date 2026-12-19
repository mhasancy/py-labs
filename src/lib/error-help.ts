/**
 * Plain-language help for the errors beginners meet most (WI-11).
 *
 * A pure lookup: it reads the error kind from the cleaned traceback and
 * returns fixed copy. No network call, no randomness, nothing about the
 * learner leaves the page. Kinds that are not in the table return null, so
 * the card shows only Python's own message.
 */
export type ErrorHelp = { kind: string; title: string; text: string; tip: string };

type Entry = Omit<ErrorHelp, "kind">;

const TIME_LIMIT = "time limit";

const HELP: Record<string, Entry> = {
  SyntaxError: {
    title: "Python could not read this line",
    text: "Something in the line breaks Python's grammar, so nothing ran. Look at the highlighted line and the one just before it.",
    tip: "Check for a missing colon, bracket or quote mark.",
  },
  IndentationError: {
    title: "The spaces at the start of a line are off",
    text: "Python uses the spaces at the start of a line to group code. A line is indented more or less than Python expected.",
    tip: "Lines in the same block need the same number of spaces, usually 4.",
  },
  NameError: {
    title: "Python does not know this name yet",
    text: "You used a name before giving it a value, or spelled it differently. Names are case sensitive.",
    tip: "Check the spelling, or create the variable first.",
  },
  TypeError: {
    title: "These two values do not work together",
    text: "You used an operation on a type that does not support it, such as adding text to a number.",
    tip: "Turn one value into the other type first, for example str(age) or int(text).",
  },
  ValueError: {
    title: "The type is right but the value is not",
    text: "The function got a value it cannot use, such as int(\"hello\").",
    tip: "Check what the value looks like before you convert it.",
  },
  ZeroDivisionError: {
    title: "You divided by zero",
    text: "Dividing by zero has no answer, so Python stops.",
    tip: "Check that the number you divide by is not 0 before you divide.",
  },
  IndexError: {
    title: "That position is not in the list",
    text: "Positions start at 0, so the last item is at len(items) - 1.",
    tip: "Print len(...) to see how many items there are.",
  },
  KeyError: {
    title: "That key is not in the dictionary",
    text: "You asked for a key the dictionary does not have. Keys must match exactly.",
    tip: "Use .get(key) or check with \"if key in d\" first.",
  },
  AttributeError: {
    title: "This value does not have that method",
    text: "You called a method that this type of value does not have.",
    tip: "Print type(value) to see what you are working with.",
  },
  ModuleNotFoundError: {
    title: "Python cannot find that module",
    text: "The module name is misspelled, or it is not part of the Python that runs in your browser.",
    tip: "Check the spelling. PyLabs runs Python's built-in modules, plus NumPy, Matplotlib and turtle.",
  },
  EOFError: {
    title: "This program asks for input",
    text: "The code calls input(), but there was no line left to read.",
    tip: "Type one answer per line in the Input for input() box, then press Run again.",
  },
  RecursionError: {
    title: "The function called itself too many times",
    text: "Every recursive function needs a base case that stops the calls.",
    tip: "Check that each call moves closer to the base case.",
  },
  FileNotFoundError: {
    title: "That file is not there",
    text: "Python looked for the file and could not find it. The name may be spelled differently, or the file was never created in this program.",
    tip: "Create the file in the same program before you open it.",
  },
  [TIME_LIMIT]: {
    title: "The program took too long",
    text: "It ran longer than the time limit, often because a loop never ends.",
    tip: "Check that the loop's condition becomes false at some point.",
  },
};

const KIND_LINE = /^(\w+(?:Error|Exception)|KeyboardInterrupt)\b/;
// A run can also time out while Python starts or while it waits for typed
// input. Neither is a slow loop, so the "took too long" copy does not fit.
const NOT_A_SLOW_PROGRAM = /startup|input wait|input timed out/i;

function entry(kind: string): ErrorHelp {
  return { kind, ...HELP[kind] };
}

/** The error kind on the last traceback line that names one, if any. */
export function errorKind(error: string): string | null {
  let found: string | null = null;
  for (const line of error.split("\n")) {
    const match = KIND_LINE.exec(line.trim());
    if (match) found = match[1];
  }
  return found;
}

export function explainError(
  error: string,
  opts: { inputUnavailable?: boolean; timedOut?: boolean } = {},
): ErrorHelp | null {
  if (opts.timedOut) return NOT_A_SLOW_PROGRAM.test(error) ? null : entry(TIME_LIMIT);
  if (opts.inputUnavailable) return entry("EOFError");
  const kind = errorKind(error);
  if (!kind || !Object.hasOwn(HELP, kind)) return null;
  const help = entry(kind);
  if (kind === "NameError") {
    const lines = error.split("\n").filter((line) => line.trim().startsWith("NameError"));
    const suggestion = /Did you mean: '([^']+)'\?/.exec(lines.at(-1) ?? "");
    if (suggestion) help.tip = `${help.tip} Python suggests ${suggestion[1]}.`;
  }
  return help;
}
