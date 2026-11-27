async () => {
  const q = (s) => document.querySelector(s), r = [];
  const wait = (p, ms = 30000) => new Promise((res) => { const t0 = Date.now(); const f = () => p() || Date.now() - t0 > ms ? res(Date.now() - t0) : setTimeout(f, 150); f(); });
  q('[data-try-run]').click();
  const t = await wait(() => /Finished|error|could not/.test(q('[data-try-status]').textContent));
  r.push('try: ' + t + 'ms ' + q('[data-try-status]').textContent + ' | ' + q('[data-try-out]').textContent.replace(/\n/g, ' / '));
  q('[data-check]').click(); r.push('quiz1: ' + q('[data-qres]').textContent);
  const list = q('[data-qlines]'); for (const id of ['a', 'b', 'c', 'd']) list.append(list.querySelector(`[data-id="${id}"]`));
  q('[data-check]').click(); r.push('quiz2: ' + q('[data-qres]').textContent);
  q('[data-pass]').click(); await new Promise((x) => setTimeout(x, 2400));
  r.push('board: ' + q('[data-board-msg]').textContent + ' | ' + [...document.querySelectorAll('.row')].map((x) => x.querySelector('span').textContent + ' ' + x.querySelector('b').textContent).join(', '));
  return r.join('\n');
}
