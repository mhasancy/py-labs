async () => {
  const q = (s) => document.querySelector(s);
  const wait = (pred, ms = 20000) => new Promise((r) => { const t0 = Date.now(); const f = () => pred() || Date.now() - t0 > ms ? r() : setTimeout(f, 100); f(); });
  await wait(() => /ready/.test(q('[data-status]').textContent));
  const ta = q('.lab-ed__ta'); ta.value = ta.value.replace('n % 2 == 1', 'n % 2 == 0'); ta.dispatchEvent(new Event('input'));
  q('[data-run]').click(); await new Promise((r) => setTimeout(r, 50));
  await wait(() => q('[data-lab]').dataset.phase === 'finished');
  await new Promise((r) => setTimeout(r, 700));
  return q('[data-result-title]').textContent;
}
