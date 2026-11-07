(() => {
  'use strict';
  const storage = { get(key) { try { return sessionStorage.getItem(key); } catch { return null; } }, set(key, value) { try { sessionStorage.setItem(key, value); } catch { /* File previews may restrict storage. */ } } };
  let signedIn = storage.get('atlas-demo-signed-in') === 'true';
  const root = document.documentElement;
  root.classList.toggle('dark', storage.get('atlas-theme') === 'dark');
  const themeButton = document.querySelector('.theme-toggle');
  function syncTheme() { themeButton.textContent = root.classList.contains('dark') ? 'Light theme' : 'Dark theme'; }
  syncTheme();
  themeButton.addEventListener('click', () => { root.classList.toggle('dark'); storage.set('atlas-theme', root.classList.contains('dark') ? 'dark' : 'light'); syncTheme(); });
  const editor = document.querySelector('#editor');
  const feedback = document.querySelector('#feedback');
  const output = document.querySelector('#output');
  const tasks = {
    write: { number: '01', kind: 'Write it', title: 'Say hello to the world.', description: 'Write a program that prints Hello, Python! on one line. Use the print function and put the message inside quotation marks.', expected: 'Hello, Python!', starter: '# Your first Python program\n\n', hint: 'The text goes between quotes inside print(...). Your program does not need to print the quotes themselves.' },
    complete: { number: '02', kind: 'Complete it', title: 'Give the message a voice.', description: 'Replace the gap with the function that displays a message. Keep the quotation marks and parentheses.', expected: 'I am learning Python.', starter: '____("I am learning Python.")\n', hint: 'The function name is print. It takes the message between its parentheses.' },
    fix: { number: '03', kind: 'Fix it', title: 'Find the missing partner.', description: 'This program has an unfinished string. Fix the quotation marks so it can display its message.', expected: 'Small steps count.', starter: 'print("Small steps count.)\n', hint: 'A string starts and ends with matching quotation marks. Look just before the closing parenthesis.' },
    predict: { number: '04', kind: 'Predict, then run', title: 'What will appear?', description: 'Read the two print calls. Write your prediction below, then reveal a sample result to compare. This prototype does not run your code.', expected: 'Hello\nPython', starter: 'print("Hello")\nprint("Python")\n', hint: 'Each print call puts its message on a new line by default.' },
    trace: { number: '05', kind: 'Trace it', title: 'Follow the program down the page.', description: 'In the trace field, note what line 1 prints and what line 2 prints. The sample result illustrates the order of execution.', expected: 'First\nThen', starter: 'print("First")\nprint("Then")\n', hint: 'Python reads these statements from top to bottom: line 1 prints First, then line 2 prints Then.' },
    challenge: { number: '06', kind: 'Mini challenge', title: 'Send a tiny postcard.', description: 'Use three print calls to write the postcard shown below. Pay attention to the punctuation and line breaks.', expected: 'Hello from Python!\nI made this.\nSee you soon.', starter: '# Write a three-line postcard.\n\n', hint: 'Use one print call for each line. Put each message in quotation marks, including its punctuation.' }
  };
  let selected = 'write';
  const drafts = {};
  const predictions = {};
  function setFeedback(text, tone = '') { if (!feedback) return; feedback.textContent = text; feedback.className = `feedback ${tone}`; }
  function syncSession() {
    document.querySelectorAll('.session-toggle').forEach(button => { button.textContent = signedIn ? 'Preview guest' : 'Preview signed in'; button.setAttribute('aria-pressed', String(signedIn)); });
    document.querySelectorAll('.mission').forEach(el => { el.hidden = !signedIn; });
    const lock = document.querySelector('.guest-lock');
    if (lock) lock.hidden = signedIn;
    if (editor) {
      document.querySelector('.brief').hidden = !signedIn;
      editor.disabled = !signedIn;
      document.querySelector('#prediction').disabled = !signedIn;
      document.querySelector('#sample-result').disabled = !signedIn;
      document.querySelector('#sample-mismatch').disabled = !signedIn;
      output.textContent = signedIn ? 'Your sample output will appear here. No Python code is executed.' : 'Sign in using the demo control to explore the workspace.';
      setFeedback(signedIn ? 'Signed-in demo. Explore the editor and sample feedback.' : 'Guest preview. Practice controls are locked.');
    }
  }
  document.querySelectorAll('.session-toggle').forEach(button => button.addEventListener('click', () => { signedIn = !signedIn; storage.set('atlas-demo-signed-in', String(signedIn)); syncSession(); }));
  syncSession();
  if (!editor) return;
  document.querySelectorAll('[data-task]').forEach(button => button.addEventListener('click', () => {
    drafts[selected] = editor.value;
    predictions[selected] = document.querySelector('#prediction').value;
    selected = button.dataset.task;
    const task = tasks[selected];
    document.querySelectorAll('[data-task]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    document.querySelector('#task-kind').textContent = task.kind;
    document.querySelector('#task-counter').textContent = `TASK ${task.number} OF 06`;
    document.querySelector('#task-title').textContent = task.title;
    document.querySelector('#task-description').textContent = task.description;
    document.querySelector('#expected-output').textContent = task.expected;
    document.querySelector('#hint-text').textContent = task.hint;
    document.querySelector('#hint').open = false;
    editor.value = drafts[selected] ?? task.starter;
    document.querySelector('.prediction').hidden = !['predict', 'trace'].includes(selected);
    document.querySelector('#prediction').value = predictions[selected] ?? '';
    output.textContent = signedIn ? 'Choose Show sample result to inspect predefined example output.' : 'Sign in using the demo control to explore the workspace.';
    setFeedback(`${task.kind} selected. ${signedIn ? 'Your draft stays here when you switch tasks.' : 'Practice controls are locked for guests.'}`);
  }));
  document.querySelector('#sample-result').addEventListener('click', () => {
    if (!signedIn) return;
    output.textContent = tasks[selected].expected;
    setFeedback('Sample success state. This is predefined output, not a verdict on your code. No progress or XP awarded.', 'success');
  });
  document.querySelector('#sample-mismatch').addEventListener('click', () => {
    if (!signedIn) return;
    output.textContent = 'Example mismatch: Hello, python!\nExpected: Hello, Python!\n\nCapitalisation is different.';
    setFeedback('Sample mismatch state. Read the difference, then revise one thing. Your editor draft has been preserved.', 'warning');
  });
})();
