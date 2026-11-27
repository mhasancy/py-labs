import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import {
  PythonCode,
  QuizPrompt,
  QuizText,
  highlightPython,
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

  it("escapes code text instead of injecting markup", () => {
    const html = renderToStaticMarkup(<PythonCode code={"1 < 2 and 3 > 1"} />);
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
    // The four leading spaces survive as individual text runs rather than
    // collapsing to one.
    expect((html.match(/<span> <\/span>/g) ?? []).length).toBeGreaterThanOrEqual(4);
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
    expect(html).toContain("bg-bg-subtle/70");
    expect(html).not.toContain('data-testid="quiz-code-block"');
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
