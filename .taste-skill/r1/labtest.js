async () => {
  const q = (s) => document.querySelector(s);
  const wait = (pred, ms = 20000) => new Promise((r) => { const t0 = Date.now(); const f = () => pred() || Date.now() - t0 > ms ? r(Date.now() - t0) : setTimeout(f, 100); f(); });
  const res = [];
  q('[data-run]').click();
  await wait(() => q('[data-lab]').dataset.phase === 'finished');
  res.push('run1: ' + q('[data-result-title]').textContent + ' | ' + q('[data-result-detail]').textContent + ' | out=' + q('[data-out]').textContent.trim());
  const ta = q('.lab-ed__ta'); ta.value = ta.value.replace('n % 2 == 1', 'n % 2 == 0'); ta.dispatchEvent(new Event('input'));
  q('[data-run]').click();
  await new Promise((r) => setTimeout(r, 50));
  await wait(() => q('[data-lab]').dataset.phase === 'finished');
  res.push('run2: ' + q('[data-result-title]').textContent + ' | ' + q('[data-result-detail]').textContent + ' | out=' + q('[data-out]').textContent.trim() + ' | ' + q('[data-status]').textContent);
  res.push('progress: ' + q('[data-progress]').textContent);
  ta.value = 'while True:\n    pass\n'; ta.dispatchEvent(new Event('input'));
  q('[data-run]').click(); await new Promise((r) => setTimeout(r, 50));
  const t = await wait(() => q('[data-lab]').dataset.phase === 'finished', 30000);
  res.push('loop: ' + t + 'ms ' + q('[data-out]').textContent.trim());
  return res.join('\n');
}
