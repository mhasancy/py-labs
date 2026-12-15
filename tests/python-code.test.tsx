import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import {
  PromptText,
  PythonCode,
  QuizPrompt,
  QuizText,
  highlightPython,
  optionsAreCode,
} from "../src/components/python-code";

/** Visible text, ignoring the inline wrapping spans. */
function textOf(html: string) {
  return html.replace(/<[^>]*>/g, "");
}

describe("cheat-sheet Python highlighting", () => {
  it("emits the shared CodeMirror token classes for the Pygments palette", () => {
    const html = renderToStaticMarkup(
      <PythonCode
        code={'# note\nprint("Hi")\nif True:\n    total = 10'}
        label="Code"
      />,
    );
    expect(html).toContain("cm-s-PyLabs");
    expect(html).toContain("cm-comment");
    expect(html).toContain("cm-builtin");
    expect(html).toContain("cm-string");
    expect(html).toContain("cm-keyword");
    expect(html).toContain("cm-atom");
    expect(html).toContain("cm-number");
  });

  it("colours a name being called, by itself or on a value", () => {
    const html = renderToStaticMarkup(<code>{highlightPython("total = average(scores)\nwords.append(x)\ndef f(x):")}</code>);
    expect(html).toContain('<span class="cm-call">average</span>');
    expect(html).toContain('<span class="cm-call">append</span>');
    expect(html).toContain('<span class="cm-def">f</span>');
    expect(html).not.toContain('<span class="cm-call">scores</span>');
  });

  it("colours the code inside an f-string's braces as code, as the editor does", () => {
    const html = renderToStaticMarkup(<code>{highlightPython('print(f"Hi {name}, {len(xs) + 1} {{raw}}")')}</code>);
    expect(textOf(html)).toContain("Hi {name}, {len(xs) + 1} {{raw}}");
    expect(html).toContain('<span class="cm-string">f&quot;Hi </span>{name}');
    expect(html).toContain('<span class="cm-builtin">len</span>');
    expect(html).toContain('<span class="cm-number">1</span>');
    expect(html).toContain("{{raw}}&quot;</span>");
  });

  it("leaves a field that is still being typed as text", () => {
    const html = renderToStaticMarkup(<code>{highlightPython('print(f"Hi {na')}</code>);
    expect(html).toContain('<span class="cm-string">f&quot;Hi {na</span>');
  });

  it("escapes code text instead of injecting markup", () => {
    const html = renderToStaticMarkup(<PythonCode code={"1 < 2 and 3 > 1"} label="Code" />);
    expect(html).toContain("&lt;");
    expect(html).toContain("&gt;");
    expect(html).not.toContain("<script");
  });

  it("keeps multi-line code as separate rendered lines", () => {
    const nodes = highlightPython("if x:\n    print(x)");
    const markup = renderToStaticMarkup(<code>{nodes}</code>);
    expect(markup).toContain("\n");
  });
});

describe("quiz prompt rendering", () => {
  it("highlights embedded <pre> code with the shared palette", () => {
    const html = renderToStaticMarkup(
      <QuizPrompt
        html={'What does this print?<pre>if x:\n    print("Hi")</pre>'}
      />,
    );
    expect(textOf(html)).toContain("What does this print?");
    expect(html).toContain("cm-s-PyLabs");
    expect(html).toContain("cm-keyword");
    expect(html).toContain("cm-builtin");
    expect(html).toContain("cm-string");
    expect(html).not.toContain("<pre>if x:");
  });

  it("escapes a bare angle bracket in prose instead of dropping it", () => {
    const html = renderToStaticMarkup(
      <QuizPrompt html={"Is 3 < 5 true?"} />,
    );
    expect(html).toContain("Is 3 &lt; 5 true?");
    expect(html).not.toContain("<5");
  });

  it("highlights code that has no <pre> wrapper", () => {
    const html = renderToStaticMarkup(
      <QuizPrompt html={"while index < len(guesses):"} />,
    );
    expect(html).toContain("cm-keyword");
    expect(html).toContain("cm-builtin");
    expect(html).toContain("&lt;");
  });

  it("highlights a plain code prompt without a <pre> wrapper", () => {
    const html = renderToStaticMarkup(
      <QuizPrompt
        html={
          "Which line is the bug?\nwith open('tasks.txt', 'w', encoding='utf-8') as file:\n    file.write('New task\\n')"
        }
      />,
    );
    expect(html).toContain("Which line is the bug?");
    expect(html).toContain("cm-keyword");
    expect(html).toContain("cm-builtin");
    expect(html).toContain("cm-string");
  });
});

describe("quiz answer text", () => {
  it("highlights a code answer option", () => {
    const html = renderToStaticMarkup(
      <QuizText text="with open('tasks.txt', 'w', encoding='utf-8') as file:" />,
    );
    expect(html).toContain("cm-keyword");
    expect(html).toContain("cm-builtin");
    expect(html).toContain("cm-string");
  });

  it("keeps indentation for multi-line code answers", () => {
    const html = renderToStaticMarkup(
      <QuizText text={"count = 1\nwhile count < 3:\n    print(count)"} />,
    );
    expect(html).toContain("cm-keyword");
    expect(html).toContain("cm-builtin");
    // The four leading spaces survive as text rather than collapsing to one.
    expect(textOf(html)).toContain("    print(count)");
  });

  it("leaves prose answers uncoloured", () => {
    const html = renderToStaticMarkup(
      <QuizText text="Reads and runs Python instructions" />,
    );
    expect(html).not.toContain("cm-keyword");
    expect(html).not.toContain("cm-builtin");
    expect(html).toContain("Reads and runs Python instructions");
  });

  it("renders a code answer with a numbered left gutter", () => {
    const html = renderToStaticMarkup(
      <QuizText text={"count = 1\nwhile count < 3:\n    print(count)"} />,
    );
    expect(html).toContain('data-testid="quiz-code-block"');
    expect(html).toContain(">1<");
    expect(html).toContain(">3<");
    expect(html).toContain("cm-keyword");
    // It can scroll sideways on a phone, so a keyboard must reach it (axe scrollable-region-focusable).
    expect(html).toMatch(/<pre tabindex="0" role="region" aria-label="Code"/);
  });

  it("highlights inline code in prose without colouring English keywords", () => {
    const html = renderToStaticMarkup(
      <QuizText text={'What does print("Hi") do?'} />,
    );
    expect(html).toContain("cm-builtin");
    expect(html).toContain("cm-string");
    expect(html).not.toContain("cm-keyword");
    expect(html).not.toContain('data-testid="quiz-code-block"');
  });

  it("shades built-in words and snippets inside a prose question", () => {
    const html = renderToStaticMarkup(
      <QuizText text="What type of value does input() return?" />,
    );
    expect(html).toContain("cm-builtin");
    expect(html).toContain("bg-code-ground");
    expect(html).not.toContain('data-testid="quiz-code-block"');
  });

  it("leaves an English word alone even when a built-in has its name", () => {
    for (const text of ["Which of these print Total: 5? Choose all that apply.", "The next letter of the list, whatever its type", "Open the file and set the range"]) {
      const html = renderToStaticMarkup(<QuizPrompt html={text} />);
      expect(html, text).not.toContain("cm-");
      expect(textOf(html)).toBe(text);
    }
    expect(renderToStaticMarkup(<QuizPrompt html="True or false: it repeats." />)).not.toContain("cm-atom");
    expect(renderToStaticMarkup(<QuizPrompt html="Python's list isn't changed" />)).not.toContain("cm-");
  });

  it("shades calls, values, dunders and errors inside a sentence, and drops the backticks that mark code", () => {
    for (const [text, code] of [
      ["Which values does range(1, 5) produce?", "cm-builtin"],
      ["What does `in` leave behind?", "cm-keyword"],
      ["It raises ValueError instead", "bg-code-ground"],
      ["What does __eq__ compare?", "bg-code-ground"],
      ["A tuple such as (10, 20)", "cm-number"],
    ]) {
      const html = renderToStaticMarkup(<QuizPrompt html={text} />);
      expect(html, text).toContain(code);
      expect(html).not.toContain("`");
    }
  });

  it("sets a quiz question's prompt with the same rules", () => {
    const html = renderToStaticMarkup(<PromptText html={"Which values does range(1, 5) produce? Choose all that apply.<pre>for n in range(3):\n    print(n)</pre>"} />);
    expect((html.match(/<pre/g) ?? []).length).toBe(1);
    expect(textOf(html)).toContain("range(1, 5)");
    expect(html).not.toContain('<span class="cm-builtin">all</span>');
  });

  it("tells options that are code from options that are sentences", () => {
    expect(optionsAreCode(["1, 2, 3, 4", "0, 1, 2"])).toBe(true);
    expect(optionsAreCode(["func", "def", "function"])).toBe(true);
    expect(optionsAreCode(["A second list", "An index and an item"])).toBe(false);
  });

  it("does not shade common English words that are also Python keywords", () => {
    const html = renderToStaticMarkup(
      <QuizText text="Reads and runs Python instructions" />,
    );
    expect(html).not.toContain("cm-keyword");
    expect(html).not.toContain("cm-builtin");
    expect(textOf(html)).toContain("Reads and runs Python instructions");
  });
});

describe("PythonCode scroll label", () => {
  // Any block may scroll sideways on a phone, so every block is a named region
  // a keyboard can reach (the Pitfalls fix block had no label and failed axe).
  it("makes every block focusable and named", () => {
    const html = renderToStaticMarkup(<PythonCode code="print(1)" label="Code, row 3" />);
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('aria-label="Code, row 3"');
  });
});

describe("line numbers on static code (owner, 2026-12-12)", () => {
  it("numbers every line of a PythonCode block, outside the copied code", () => {
    const html = renderToStaticMarkup(<PythonCode code={"items = [1, 2, 3]\nitems[0]\nitems.sort()\n"} label="Code" />);
    expect(html).toContain("code-numbered");
    expect(html).toContain('<span aria-hidden="true" class="code-gutter">1\n2\n3</span>');
    expect(html).toMatch(/<code>[\s\S]*items/);
  });

  it("numbers a quiz prompt's program but not its printed output", () => {
    const program = renderToStaticMarkup(<PromptText html={"What prints?<pre>nums = [10, 20, 30]\nprint(nums[-2])</pre>"} />);
    expect(program).toContain('class="code-gutter">1\n2</span>');
    const output = renderToStaticMarkup(<PromptText html={"Which line is printed?<pre>10\n20</pre>"} />);
    expect(output).not.toContain("code-gutter");
  });
});
