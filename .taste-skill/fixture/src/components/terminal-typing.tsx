/** A complete Python example, readable at rest without a decorative typing loop. */
export function TerminalTyping() {
  return (
    <div className="terminal-window app-frame" data-visual aria-label="Python code and its output">
      <div className="terminal-titlebar">
        <span className="terminal-file">hello.py</span>
        <span className="terminal-runtime">Python 3.14</span>
      </div>
      <div className="terminal-editor">
        <div className="terminal-line-numbers" aria-hidden="true">1<br />2<br />3<br />4<br />5<br />6</div>
        <pre><code><span className="terminal-comment"># Your first few lines of Python</span>{"\n"}<span className="terminal-keyword">def</span>{" greet(name):\n    "}<span className="terminal-keyword">return</span>{" "}<span className="terminal-string">{'f"Hello, {name}!"'}</span>{"\n\nmessage = greet("}<span className="terminal-string">{'"Python"'}</span>{")\n"}<span className="text-primary">print</span>{"(message)"}</code></pre>
      </div>
      <div className="terminal-output">
        <div className="terminal-output-label"><span>Output</span><span className="text-good">Completed</span></div>
        <pre>Hello, Python!</pre>
      </div>
    </div>
  );
}
