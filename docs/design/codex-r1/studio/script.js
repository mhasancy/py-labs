(() => {
  const root = document.documentElement;
  const theme = document.querySelector('[data-theme]');
  theme?.addEventListener('click', () => {
    const dark = root.classList.toggle('dark');
    theme.textContent = dark ? 'Light theme' : 'Dark theme';
  });
  const homeView = document.querySelector('[data-view]');
  homeView?.addEventListener('click', () => {
    const enabled = homeView.getAttribute('aria-pressed') !== 'true';
    homeView.setAttribute('aria-pressed', String(enabled));
    homeView.textContent = enabled ? 'Show guest example' : 'Show signed-in example';
    document.getElementById('mission').hidden = !enabled;
  });
  if (document.body.dataset.page !== 'lab') return;
  const tasks = {
    write: { kind: '01 / WRITE IT', title: 'A warm welcome', brief: 'Create a variable called name with the value Ada. Print a greeting using that variable.', starter: '# Write your greeting here\nname = "Ada"\nprint("Hello,", name)', output: 'Hello, Ada', hint: 'Put text inside quotation marks. Pass the greeting and your variable to print.' },
    complete: { kind: '02 / COMPLETE IT', title: 'Two useful names', brief: 'Give the item a name and a price, then complete the final line to show both.', starter: 'item = "Notebook"\nprice = 4\nprint(____, ____)', output: 'Notebook 4', hint: 'Use the variable names item and price in the two gaps. Do not put variable names inside quotes.' },
    fix: { kind: '03 / FIX IT', title: 'A missing name', brief: 'This program uses two different names for the same thing. Make the names match.', starter: 'learner = "Ada"\nprint("Hello,", student)', output: 'Hello, Ada', hint: 'Python treats learner and student as different names. Only learner has a value here.' },
    predict: { kind: '04 / PREDICT, THEN RUN', title: 'What changes?', brief: 'Before viewing the sample, predict which value will be printed after the second assignment. This prototype does not execute Python.', starter: 'score = 3\nscore = 8\nprint(score)', output: '8', hint: 'The second assignment replaces the value associated with score.' },
    trace: { kind: '05 / TRACE IT', title: 'Follow the value', brief: 'Follow total after each line: first 2, then 5. Use the draft to note your reasoning before viewing the sample.', starter: 'total = 2\ntotal = total + 3\nprint(total)\n# After line 1: ...\n# After line 2: ...', output: '5', hint: 'The expression on the right is evaluated using the old value, then the result is assigned to total.' },
    refactor: { kind: '06 / REFACTOR IT', title: 'Make the name clear', brief: 'Replace x with a name that explains what 12 represents. Keep the printed result the same.', starter: 'x = 12\nprint("Pencils:", x)', output: 'Pencils: 12', hint: 'Try pencil_count. Change the name both where you assign it and where you use it.' },
    challenge: { kind: '07 / MINI CHALLENGE', title: 'A tiny receipt', brief: 'Store a price of 4 and a quantity of 3 in variables. Print their product with the label Total:.', starter: 'price = 4\nquantity = 3\n# Calculate and print the total', output: 'Total: 12', hint: 'Multiply price by quantity with *. Give the result a name, then pass it to print.' }
  };
  let selected = 'write';
  let signedIn = false;
  const drafts = new Map();
  const code = document.getElementById('code');
  const output = document.getElementById('output');
  const result = document.getElementById('result-note');
  const hint = document.getElementById('hint');
  const hintButton = document.querySelector('[data-hint]');
  const previewButton = document.querySelector('[data-output]');
  const viewButton = document.querySelector('[data-lab-view]');
  function setView(enabled) {
    signedIn = enabled;
    document.getElementById('guest-lock').hidden = enabled;
    code.disabled = !enabled;
    previewButton.disabled = !enabled;
    viewButton.setAttribute('aria-pressed', String(enabled));
    viewButton.textContent = enabled ? 'Show guest example' : 'Show signed-in example';
    document.getElementById('editor-mode').textContent = enabled ? 'SAMPLE LEARNER / LOCAL DRAFT' : 'GUEST PREVIEW';
  }
  viewButton.addEventListener('click', () => setView(!signedIn));
  document.querySelector('[data-unlock]').addEventListener('click', () => { setView(true); code.focus({ preventScroll: true }); });
  document.querySelectorAll('[data-task]').forEach(button => button.addEventListener('click', () => {
    drafts.set(selected, code.value);
    selected = button.dataset.task;
    const task = tasks[selected];
    document.querySelectorAll('[data-task]').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
    document.getElementById('task-kind').textContent = task.kind;
    document.getElementById('task-title').textContent = task.title;
    document.getElementById('task-brief').textContent = task.brief;
    document.getElementById('expected-output').textContent = task.output;
    code.value = drafts.get(selected) ?? task.starter;
    hint.textContent = task.hint;
    hint.hidden = true;
    hintButton.setAttribute('aria-expanded', 'false');
    hintButton.textContent = 'Need a small hint?';
    output.textContent = 'Sample output will appear here.\nYour code is not executed in this prototype.';
    result.textContent = 'No run, grading or progress has been recorded.';
  }));
  hintButton.addEventListener('click', () => {
    hint.hidden = !hint.hidden;
    hintButton.setAttribute('aria-expanded', String(!hint.hidden));
    hintButton.textContent = hint.hidden ? 'Need a small hint?' : 'Hide hint';
  });
  previewButton.addEventListener('click', () => {
    output.textContent = tasks[selected].output;
    result.textContent = 'Illustrative output only. Your draft was not executed or graded. No XP or progress saved.';
  });
  if (new URLSearchParams(location.search).get('view') === 'learner') setView(true);
})();
