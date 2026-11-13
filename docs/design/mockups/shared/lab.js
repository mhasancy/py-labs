// R1 mockup Lab: seven tasks of the for loop lesson, run in real CPython (Pyodide 314.0.5, as the app's runner)
// inside a disposable worker. One clean interpreter per run; one more is warmed behind it. Watchdog 5 s.
// Lab tasks are practice: a pass is saved locally and earns no XP (the app's rule).
const TASKS = [
  { id: 'write', kind: 'Write it', title: 'Count to ten',
    prompt: 'Print the numbers 1 to 10 on one line, with a space between them.',
    starter: '# print 1 to 10 on one line\n',
    hint: 'range(1, 11) gives 1 to 10. print(n, end=" ") keeps them on one line.',
    tests: [
      { name: 'Prints 1 to 10', check: (o) => o.replace(/\s+/g, ' ').trim() === '1 2 3 4 5 6 7 8 9 10', fail: (o) => `Expected 1 2 3 4 5 6 7 8 9 10, got ${o.trim() || 'nothing'}` },
      { name: 'Uses a for loop', check: (o, src) => /\bfor\b/.test(src), fail: () => 'Write it with a for loop, not ten print calls.' },
    ] },
  { id: 'complete', kind: 'Complete it', title: 'The three times table',
    prompt: 'Replace ___ so each line shows the answer: 3 x 1 = 3 up to 3 x 5 = 15.',
    starter: 'for n in range(1, 6):\n    print(3, "x", n, "=", ___)\n',
    hint: 'The answer is 3 times n.',
    tests: [
      { name: 'Five lines, 3 to 15', check: (o) => o.trim() === [1, 2, 3, 4, 5].map((n) => `3 x ${n} = ${3 * n}`).join('\n'), fail: (o) => `Line one should read 3 x 1 = 3; yours: ${o.trim().split('\n')[0] || 'nothing'}` },
    ] },
  { id: 'fix', kind: 'Fix it', title: 'The even total',
    prompt: 'This program should add up the even numbers and print 30. It prints 15. Fix one line.',
    starter: '# even numbers only\nnumbers = (3, 8, 5, 12, 7, 10)\ntotal = 0\nfor n in numbers:\n    if n % 2 == 1:\n        total += n\nprint(total)\n',
    hint: 'n % 2 is 0 for an even number.',
    tests: [
      { name: 'Prints 30', check: (o) => o.trim() === '30', fail: (o) => `Expected 30, got ${o.trim() || 'nothing'}` },
      { name: 'Keeps the for loop', check: (o, src) => /\bfor\b/.test(src), fail: () => 'Keep the loop; change the test inside it.' },
      { name: 'Does not print 30 directly', check: (o, src) => !/print\(\s*30\s*\)/.test(src), fail: () => 'Let the loop work out the total.' },
    ] },
  { id: 'predict', kind: 'Predict, then run', title: 'Squares',
    prompt: 'Type what this program prints, then run it to compare.',
    starter: 'for n in range(1, 4):\n    print(n * n, end=" ")\n', predict: true,
    hint: 'range(1, 4) stops before 4.',
    tests: [
      { name: 'Your guess matches the output', check: (o, src, guess) => guess.replace(/\s+/g, ' ').trim() === o.replace(/\s+/g, ' ').trim(), fail: (o, src, guess) => `You guessed ${guess.trim() || 'nothing'}; it printed ${o.trim()}` },
    ] },
  { id: 'trace', kind: 'Trace it', title: 'The running total',
    prompt: 'Fill in total after each pass of the loop, then run the program to check your table.',
    starter: 'total = 0\nfor n in (3, 8, 5, 12):\n    if n % 2 == 0:\n        total += n\n    print(total)\n', trace: ['3', '8', '5', '12'],
    hint: 'total only grows when n is even.',
    tests: [
      { name: 'Your table matches the trace', check: (o, src, guess, table) => table.join(',') === o.trim().split('\n').join(','), fail: (o, src, guess, table) => `The program printed ${o.trim().split('\n').join(', ')}; your table says ${table.map((v) => v || '?').join(', ')}` },
    ] },
  { id: 'refactor', kind: 'Refactor it', title: 'One-line squares',
    prompt: 'Rewrite the loop as one list comprehension. The output must stay the same.',
    starter: 'squares = []\nfor n in range(1, 5):\n    squares.append(n * n)\nprint(squares)\n',
    hint: 'squares = [n * n for n in range(1, 5)]',
    tests: [
      { name: 'Prints the same list', check: (o) => o.trim() === '[1, 4, 9, 16]', fail: (o) => `Expected the list 1, 4, 9, 16; got ${o.trim() || 'nothing'}` },
      { name: 'Uses a comprehension', check: (o, src) => /\[[^\]\n]*\bfor\b[^\]\n]*\]/.test(src) && !/append\(/.test(src), fail: () => 'Build the list inside square brackets, without append().' },
    ] },
  { id: 'challenge', kind: 'Mini challenge', title: 'Count the vowels',
    prompt: 'Print how many vowels the word programming has. Let the code count them.',
    starter: 'word = "programming"\n',
    hint: 'Loop over the letters and add 1 when a letter is in "aeiou".',
    tests: [
      { name: 'Prints 3', check: (o) => o.trim() === '3', fail: (o) => `Expected 3, got ${o.trim() || 'nothing'}` },
      { name: 'Counts with code', check: (o, src) => !/print\(\s*3\s*\)/.test(src) && /(for|sum|count)/.test(src), fail: () => 'Count the letters with a loop or sum(), not print(3).' },
    ] },
];

const KEYWORDS = new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case'.split(' '));
const BUILTINS = new Set('print range len input int str float list dict set tuple sum min max sorted enumerate zip open abs round type isinstance any all map filter reversed'.split(' '));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function highlight(src) {
  const re = /(#[^\n]*)|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)|(\s+)|([^\sA-Za-z0-9_])/g;
  let out = '', m, prev = '';
  while ((m = re.exec(src))) {
    const [t, c, s, n, w] = m;
    if (c) out += `<span class="syn-c">${esc(t)}</span>`;
    else if (s) out += `<span class="syn-s">${esc(t)}</span>`;
    else if (n) out += `<span class="syn-n">${t}</span>`;
    else if (w) out += KEYWORDS.has(w) ? `<span class="syn-k">${w}</span>` : BUILTINS.has(w) ? `<span class="syn-b">${w}</span>` : prev === 'def' || prev === 'class' ? `<span class="syn-f">${w}</span>` : esc(w);
    else out += /\s/.test(t) ? t : `<span class="syn-o">${esc(t)}</span>`;
    if (w) prev = w; else if (!/^\s+$/.test(t)) prev = '';
  }
  return out + '\n';
}

const root = document.querySelector('[data-lab]');
const $ = (sel) => root.querySelector(sel);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const store = { get: () => { try { return JSON.parse(localStorage.getItem('r1-lab-done') || '[]'); } catch { return []; } },
  set: (v) => { try { localStorage.setItem('r1-lab-done', JSON.stringify(v)); } catch {} } };
let done = new Set(store.get().length ? store.get() : ['write', 'complete']);
const startAt = Math.max(0, TASKS.findIndex((t) => t.id === new URLSearchParams(location.search).get('task')));
let index = new URLSearchParams(location.search).get('task') ? startAt : 2;
const drafts = {};

// ---- interpreter pool: one warm worker waits; each run consumes it and a fresh one is warmed behind it
let warm = null, warmReady = false, loadFailed = false, running = null;
function warmUp() {
  warmReady = false;
  try { warm = new Worker(new URL('py-worker.js', import.meta.url), { type: 'module' }); }
  catch { loadFailed = true; setStatus('Python cannot start in this browser.'); return; }
  const w = warm;
  w.addEventListener('message', (e) => {
    if (e.data.type === 'ready' && w === warm) { warmReady = true; if (!running) setStatus('Python is ready.'); }
    if (e.data.type === 'load-error' && w === warm) { loadFailed = true; setStatus('Python could not load. This mockup fetches CPython from jsdelivr, so it needs a network connection.'); }
  });
}

// ---- UI
const editorBox = $('[data-editor]');
editorBox.innerHTML = '<div class="lab-ed"><pre class="lab-ed__hl" aria-hidden="true"><code></code></pre><textarea class="lab-ed__ta" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Python code" aria-describedby="lab-keys"></textarea><ol class="lab-ed__gutter" aria-hidden="true"></ol></div><p class="lab-ed__keys" id="lab-keys">Ctrl and Enter runs. Tab indents. Escape leaves the editor.</p>';
const ta = editorBox.querySelector('textarea'), hl = editorBox.querySelector('code'), gutter = editorBox.querySelector('.lab-ed__gutter');
function paint() {
  hl.innerHTML = highlight(ta.value);
  const n = ta.value.split('\n').length;
  if (gutter.children.length !== n) gutter.innerHTML = Array.from({ length: n }, (_, i) => `<li>${i + 1}</li>`).join('');
}
ta.addEventListener('input', () => { drafts[TASKS[index].id] = ta.value; paint(); });
ta.addEventListener('scroll', () => { hl.parentElement.scrollTop = ta.scrollTop; hl.parentElement.scrollLeft = ta.scrollLeft; gutter.scrollTop = ta.scrollTop; });
ta.addEventListener('keydown', (e) => {
  if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); document.execCommand('insertText', false, '    '); }
  else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
  else if (e.key === 'Escape') { ta.blur(); $('[data-run]').focus(); }
});

const listEl = $('[data-task-list]');
function renderList() {
  listEl.innerHTML = TASKS.map((t, i) => `<li><button type="button" class="lab-task${i === index ? ' is-on' : ''}${done.has(t.id) ? ' is-done' : ''}" data-i="${i}"${i === index ? ' aria-current="step"' : ''}><span class="lab-task__dot" aria-hidden="true"></span><span class="lab-task__kind">${t.kind}</span><span class="lab-task__title">${t.title}</span><span class="sr-only">${done.has(t.id) ? ', done' : ''}</span></button></li>`).join('');
  const k = done.size / TASKS.length;
  for (const el of document.querySelectorAll('[data-progress]')) el.textContent = `${done.size} of ${TASKS.length}`;
  for (const el of document.querySelectorAll('[data-progress-bar]')) el.style.setProperty('--k', k.toFixed(3));
}
listEl.addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (b) show(+b.dataset.i, true); });

function setStatus(text) { const s = $('[data-status]'); if (s) s.textContent = text; }
function show(i, focus) {
  stop(true);
  index = i; const t = TASKS[i];
  $('[data-task-kind]').textContent = t.kind;
  $('[data-task-title]').textContent = t.title;
  $('[data-task-prompt]').textContent = t.prompt;
  ta.value = drafts[t.id] ?? t.starter; paint();
  const pred = $('[data-predict]'); pred.hidden = !t.predict; if (t.predict) pred.querySelector('input').value = '';
  const tr = $('[data-trace]'); tr.hidden = !t.trace;
  if (t.trace) tr.querySelector('tbody').innerHTML = t.trace.map((n, k) => `<tr><td>${k + 1}</td><td>${n}</td><td><input inputmode="numeric" aria-label="total after pass ${k + 1}" autocomplete="off"></td></tr>`).join('');
  $('[data-hint-text]').hidden = true; $('[data-hint-text]').textContent = t.hint;
  $('[data-tests]').innerHTML = t.tests.map((x) => `<li class="lab-test"><span class="lab-test__box" aria-hidden="true"></span>${x.name}</li>`).join('');
  $('[data-out]').innerHTML = '<span class="lab-out__empty">Run the program to see its output here.</span>';
  setResult(null);
  renderList();
  history.replaceState(null, '', `?task=${t.id}${location.search.includes('theme=') ? '&' + location.search.match(/theme=\w+/)[0] : ''}`);
  if (focus) ta.focus();
}

function setResult(state, title, detail) {
  const r = $('[data-result]');
  r.dataset.state = state || 'idle';
  r.hidden = !state;
  if (!state) return;
  r.querySelector('[data-result-title]').textContent = title;
  r.querySelector('[data-result-detail]').textContent = detail;
  $('[data-next]').hidden = state !== 'pass' || index === TASKS.length - 1;
  if (!reduced.matches) { r.classList.remove('is-anim'); void r.offsetWidth; r.classList.add('is-anim'); }
}

function setBusy(b) {
  root.dataset.busy = b ? 'true' : 'false';
  $('[data-run]').disabled = b; $('[data-stop]').disabled = !b;
}

function run() {
  if (running || loadFailed) return;
  const t = TASKS[index], code = ta.value;
  const out = $('[data-out]'); let text = '', err = '';
  const w = warm; const wasReady = warmReady; warm = null; warmUp();
  if (!w) return;
  setBusy(true); setResult(null);
  setStatus(wasReady ? 'Running.' : 'Starting Python.');
  root.dataset.phase = wasReady ? 'running' : 'starting';
  out.innerHTML = '<span class="lab-out__empty">Running.</span>';
  let frame = 0;
  const flush = () => { frame = 0; out.innerHTML = esc(text) + (err ? `<span class="lab-out__err">${esc(err)}</span>` : ''); out.scrollTop = out.scrollHeight; };
  const queue = () => { if (!frame) frame = requestAnimationFrame(flush); };
  const watchdog = setTimeout(() => finish({ ok: false, error: 'Stopped: the program ran longer than 5 seconds.' }), 5000 + (wasReady ? 0 : 15000));
  running = { w, watchdog };
  w.addEventListener('message', (e) => {
    const m = e.data;
    if (m.type === 'ready') { root.dataset.phase = 'running'; setStatus('Running.'); }
    if (m.type === 'load-error') finish({ ok: false, error: 'Python could not load. This mockup needs a network connection.' });
    if (m.type === 'out') { if (m.stream === 'err') err += m.text; else text += m.text; queue(); }
    if (m.type === 'done') finish(m);
  });
  w.postMessage({ code });
  function finish(m) {
    if (!running || running.w !== w) return;
    clearTimeout(watchdog); w.terminate(); running = null;
    if (frame) cancelAnimationFrame(frame);
    if (!m.ok && m.error) err += (err ? '' : '') + m.error + '\n';
    flush();
    if (!text && !err) out.innerHTML = '<span class="lab-out__empty">The program printed nothing.</span>';
    setBusy(false); root.dataset.phase = 'finished';
    const guess = t.predict ? $('[data-predict] input').value : '';
    const table = t.trace ? [...root.querySelectorAll('[data-trace] input')].map((x) => x.value.trim()) : [];
    const items = [...root.querySelectorAll('[data-tests] .lab-test')];
    let firstFail = null;
    t.tests.forEach((x, k) => {
      const ok = m.ok && x.check(text, code, guess, table);
      items[k].classList.toggle('is-pass', ok); items[k].classList.toggle('is-fail', !ok);
      if (!ok && !firstFail) firstFail = m.ok ? x.fail(text, code, guess, table) : 'The program stopped with an error. Read the last line of the output.';
    });
    if (!firstFail) {
      done.add(t.id); store.set([...done]); renderList();
      setResult('pass', 'Task done', 'Practice saved. Lab tasks are practice, so they earn no XP; quizzes and exams do.');
      setStatus(`Finished in ${m.ms ?? 0} ms. All tests pass.`);
    } else {
      setResult('fail', 'Not yet', firstFail);
      setStatus(`Finished. ${firstFail}`);
    }
  }
}
function stop(silent) {
  if (!running) return;
  clearTimeout(running.watchdog); running.w.terminate(); running = null;
  setBusy(false); root.dataset.phase = 'finished';
  if (!silent) { setResult('fail', 'Stopped', 'You stopped the program. Nothing was saved.'); setStatus('Stopped.'); }
}

$('[data-run]').addEventListener('click', run);
$('[data-stop]').addEventListener('click', () => stop(false));
$('[data-reset]').addEventListener('click', () => { delete drafts[TASKS[index].id]; ta.value = TASKS[index].starter; paint(); ta.focus(); setStatus('Code reset to the starter.'); });
$('[data-hint]').addEventListener('click', () => { const h = $('[data-hint-text]'); h.hidden = !h.hidden; $('[data-hint]').setAttribute('aria-expanded', String(!h.hidden)); });
$('[data-next]').addEventListener('click', () => show(Math.min(TASKS.length - 1, index + 1), true));
addEventListener('pagehide', () => { stop(true); if (warm) warm.terminate(); });

setBusy(false);
show(index, false);
warmUp();
