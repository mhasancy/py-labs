/**
 * WI-14 AI hints: the pure settings, cost, prompt and cleaning helpers.
 */
import { describe, expect, it } from "vite-plus/test";
import {
  AI_HINT_MAX_CHARS,
  aiHintSettings,
  answerText,
  buildHintMessages,
  cleanHint,
  lastChars,
  normalizeCode,
  solutionLine,
  worstCaseNeurons,
} from "../src/lib/ai-hint-prompt";

const base = {
  AI_HINTS_ENABLED: "true",
  AI_HINTS_MODEL: "@cf/ibm-granite/granite-4.0-h-micro",
  AI_DAILY_NEURON_CAP: "7000",
  AI_HINTS_PER_STUDENT_PER_DAY: "5",
  AI_MODEL_INPUT_NEURONS_PER_M: "1542",
  AI_MODEL_OUTPUT_NEURONS_PER_M: "10158",
};

describe("aiHintSettings", () => {
  it("reads a complete configuration", () => {
    expect(aiHintSettings(base)).toEqual({
      enabled: true,
      model: "@cf/ibm-granite/granite-4.0-h-micro",
      cap: 7000,
      perStudent: 5,
      inputPerMillion: 1542,
      outputPerMillion: 10158,
    });
  });

  it("is off unless the switch is exactly true", () => {
    for (const value of [undefined, "false", "TRUE", "1", "yes"]) {
      expect(aiHintSettings({ ...base, AI_HINTS_ENABLED: value }).enabled).toBe(false);
    }
  });

  it("refuses a cap above the safety limit or a malformed cap", () => {
    for (const cap of ["9001", "10000", "-5", "7000.5", "abc", "", undefined]) {
      const settings = aiHintSettings({ ...base, AI_DAILY_NEURON_CAP: cap });
      expect(settings.cap).toBe(0);
      expect(settings.enabled).toBe(false);
    }
    expect(aiHintSettings({ ...base, AI_DAILY_NEURON_CAP: "9000" }).cap).toBe(9000);
  });

  it("switches off when the model or a price is missing or malformed", () => {
    expect(aiHintSettings({ ...base, AI_MODEL_INPUT_NEURONS_PER_M: "" }).enabled).toBe(false);
    expect(aiHintSettings({ ...base, AI_MODEL_OUTPUT_NEURONS_PER_M: "0" }).enabled).toBe(false);
    expect(aiHintSettings({ ...base, AI_HINTS_MODEL: "gpt-4o" }).enabled).toBe(false);
    expect(aiHintSettings({ ...base, AI_HINTS_MODEL: "https://example.com/model" }).enabled).toBe(false);
  });

  it("bounds the per-student allowance and needs at least one", () => {
    expect(aiHintSettings({ ...base, AI_HINTS_PER_STUDENT_PER_DAY: "500" }).perStudent).toBe(50);
    expect(aiHintSettings({ ...base, AI_HINTS_PER_STUDENT_PER_DAY: "0" }).enabled).toBe(false);
  });
});

describe("worstCaseNeurons", () => {
  it("counts two characters a token plus the full output allowance, rounded up", () => {
    const prices = { inputPerMillion: 1542, outputPerMillion: 10158 };
    // 1000 chars -> 500 tokens * 1542 + 250 * 10158 = 771,000 + 2,539,500 = 3,310,500 -> 3.31 -> 4
    expect(worstCaseNeurons(1000, prices)).toBe(4);
    expect(worstCaseNeurons(0, prices)).toBe(3);
    expect(worstCaseNeurons(1, { inputPerMillion: 1, outputPerMillion: 1 }, 1)).toBe(1);
  });

  it("never reserves less than a longer input would cost", () => {
    const prices = { inputPerMillion: 1542, outputPerMillion: 10158 };
    expect(worstCaseNeurons(8000, prices)).toBeGreaterThan(worstCaseNeurons(100, prices));
  });
});

describe("code and error trimming", () => {
  it("ignores trailing spaces, line endings and blank edges", () => {
    expect(normalizeCode("\n\nx = 1   \r\nprint(x)\t\n\n")).toBe("x = 1\nprint(x)");
  });

  it("keeps the end of a long error", () => {
    expect(lastChars("abcdef", 3)).toBe("def");
    expect(lastChars("abc", 3)).toBe("abc");
  });
});

describe("buildHintMessages", () => {
  it("numbers the code, adds the error and sends no learner fields", () => {
    const messages = buildHintMessages({
      title: "Fix the last item",
      instructions: "Print the last score.",
      code: "scores = [70]\nprint(scores[1])\n",
      error: "IndexError: list index out of range",
    });
    expect(messages).toHaveLength(2);
    expect(messages[0].role).toBe("system");
    expect(messages[1].content).toContain(" 1 | scores = [70]");
    expect(messages[1].content).toContain(" 2 | print(scores[1])");
    expect(messages[1].content).toContain("Python error:\nIndexError: list index out of range");
    expect(Object.keys(messages[1]).sort()).toEqual(["content", "role"]);
  });

  it("describes a wrong output when there is no error", () => {
    const [, user] = buildHintMessages({ title: "t", instructions: "i", code: "print(1)", error: "  " });
    expect(user.content).toContain("The output did not match what the task asked for.");
    expect(user.content).not.toContain("Python error");
  });
});

describe("answerText", () => {
  it("reads both answer shapes and refuses anything else", () => {
    expect(answerText("plain")).toBe("plain");
    expect(answerText({ response: "older" })).toBe("older");
    expect(answerText({ choices: [{ message: { content: "chat" } }] })).toBe("chat");
    expect(answerText({ choices: [{ text: "text" }] })).toBe("text");
    expect(answerText({ choices: [] })).toBe("");
    expect(answerText(null)).toBe("");
    expect(answerText(42)).toBe("");
  });
});

describe("cleanHint", () => {
  const solution = "scores = [70, 85, 92]\nlast = scores[-1]\nprint(\"Last score:\", last)\n";
  const starter = "scores = [70, 85, 92]\nlast = scores[len(scores)]\nprint(\"Last score:\", last)\n";

  it("picks the solution line the starter does not already show", () => {
    expect(solutionLine(solution, starter)).toBe("last = scores[-1]");
    expect(solutionLine("# note\nx = 1\nprint(x)")).toBe("print(x)");
  });

  it("drops reasoning blocks and markdown", () => {
    expect(cleanHint("<think>secret plan</think>**Look** at line 2. What is the _last_ index?", solution, starter))
      .toBe("Look at line 2. What is the last index?");
    expect(cleanHint("thinking out loud</think>Check line 2.", solution, starter)).toBe("Check line 2.");
  });

  it("keeps a one-line code block and drops a longer one", () => {
    expect(cleanHint("Try this:\n```python\nlen(scores) - 1\n```\nDoes it help?", solution, starter)).toBe("Try this: len(scores) - 1 Does it help?");
    expect(cleanHint("Here:\n```python\na = 1\nb = 2\n```\nDone.", solution, starter)).toBe("Here: Done.");
  });

  it("refuses a hint that gives away the solution line, ignoring spaces", () => {
    expect(cleanHint("Write last = scores[ -1 ] on line 2.", solution, starter)).toBe("");
    expect(cleanHint("Line 3 print(\"Last score:\", last) is fine.", solution, starter)).toContain("Line 3");
  });

  it("cuts long text at a sentence end within the limit", () => {
    const long = `${"This sentence talks about the list index. ".repeat(20)}`;
    const cleaned = cleanHint(long, solution, starter);
    expect(cleaned.length).toBeLessThanOrEqual(AI_HINT_MAX_CHARS);
    expect(cleaned.endsWith(".")).toBe(true);
    const words = cleanHint("word ".repeat(200), solution, starter);
    expect(words.length).toBeLessThanOrEqual(AI_HINT_MAX_CHARS + 3);
    expect(words.endsWith("...")).toBe(true);
  });

  it("returns nothing for an empty answer", () => {
    expect(cleanHint("  <think>x</think>  ", solution, starter)).toBe("");
  });
});
