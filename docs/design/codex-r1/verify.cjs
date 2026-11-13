const { chromium } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../..');
const base = '/docs/design/codex-r1/';
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.md': 'text/plain' };

// Isolated static preview server. It never starts the app or reads learner data.
const server = http.createServer((req, res) => {
  if (req.url === '/favicon.ico') { res.writeHead(204).end(); return; }
  const requestPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = path.resolve(root, '.' + requestPath);
  const docs = path.join(root, 'docs') + path.sep;
  if (!file.startsWith(docs) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; object-src 'none'; connect-src 'none'");
  res.setHeader('Cache-Control', 'no-store');
  res.end(fs.readFileSync(file));
});

(async () => {
  const previous = JSON.parse(fs.readFileSync(path.join(__dirname, 'preserved-files.json'), 'utf8').replace(/^\uFEFF/, ''));
  for (const item of previous) assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root, item.path))).digest('hex'), item.sha256, `Changed previous artifact: ${item.path}`);
  console.log(`Preserved ${previous.length} existing design artifacts byte-for-byte.`);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const results = [];
  fs.mkdirSync(path.join(__dirname, 'screenshots'), { recursive: true });
  try {
    for (const direction of (process.argv.slice(2).length ? process.argv.slice(2) : ['studio', 'atlas', 'workshop'])) {
      for (const surface of ['home', 'lab']) {
        for (const width of [1440, 360]) {
          const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
          const page = await context.newPage();
          const errors = [];
          page.on('pageerror', error => errors.push(error.message));
          page.on('console', msg => { if (msg.type() === 'error' && !msg.text().includes('favicon')) errors.push(msg.text()); });
          await page.goto(origin + base + `${direction}/${surface}.html`);
          await page.screenshot({ path: path.join(__dirname, 'screenshots', `${direction}-${surface}-${width === 1440 ? 'desktop' : 'mobile'}.jpg`), fullPage: true, type: 'jpeg', quality: 85 });
          for (const dark of [false, true]) {
            await page.evaluate(value => { document.documentElement.classList.toggle('dark', value); document.querySelector('[data-theme], .theme-toggle').textContent = value ? 'Light theme' : 'Dark theme'; }, dark);
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
            const violations = (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) }));
            results.push({ direction, surface, width, theme: dark ? 'dark' : 'light', overflow, violations, errors: [...errors] });
          }
          const ui = {
            studio: { theme: '[data-theme]', home: '[data-view]', session: '[data-lab-view]', editor: '#code', output: '#output', sample: '[data-output]', hint: '[data-hint]', first: 'write', second: 'fix', mission: '#mission' },
            atlas: { theme: '.theme-toggle', home: '.session-toggle', session: '.session-toggle', editor: '#editor', output: '#output', sample: '#sample-result', hint: '#hint summary', first: 'write', second: 'fix', mission: '.mission' },
            workshop: { theme: '[data-theme]', home: '[data-learner]', session: '[data-learner]', editor: '#code-editor', output: '#terminal', sample: '#sample-button', hint: '#hint-button', first: '0', second: '2', mission: '#mission-title' },
          }[direction];
          const interactionErrors = [];
          let initialEditor = '';
          try {
            const themeBefore = await page.locator('html').getAttribute('class');
            await page.locator(ui.theme).click();
            assert.notEqual(await page.locator('html').getAttribute('class'), themeBefore, 'Theme toggle must change theme');
            if (surface === 'home') {
              const button = page.locator(ui.home).first();
              await button.focus();
              await page.keyboard.press('Enter');
              assert.equal(await button.getAttribute('aria-pressed'), 'true');
              assert(await page.locator(ui.mission).isVisible(), 'Mission is visible');
            } else {
              assert(await page.locator(ui.editor).isDisabled(), 'Guest editor disabled');
              assert(await page.locator(ui.sample).isDisabled(), 'Guest sample disabled');
              await page.locator(ui.session).first().focus();
              await page.keyboard.press('Enter');
              assert(await page.locator(ui.editor).isEnabled(), 'Signed-in editor enabled');
              initialEditor = await page.locator(ui.editor).inputValue();
              await page.locator(ui.editor).fill('# Retained draft\nprint("draft")');
              const bounds = async () => page.evaluate(selectors => selectors.map(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height }; }), [ui.editor, ui.output]);
              const before = await bounds();
              await page.locator(ui.hint).click();
              assert.deepEqual(await bounds(), before, 'Hint must preserve editor/output bounds');
              await page.locator(ui.sample).click();
              assert.deepEqual(await bounds(), before, 'Sample must preserve editor/output bounds');
              assert(!/appear here|Sign in/.test(await page.locator(ui.output).innerText()), 'Sample output shown');
              if (direction === 'atlas') {
                await page.locator('#sample-mismatch').click();
                assert.deepEqual(await bounds(), before, 'Mismatch must preserve bounds');
                assert((await page.locator('#output').innerText()).includes('mismatch'));
              }
              await page.locator(`[data-task="${ui.second}"]`).click();
              await page.locator(`[data-task="${ui.first}"]`).click();
              assert.equal(await page.locator(ui.editor).inputValue(), '# Retained draft\nprint("draft")', 'Draft survives task changes');
              await page.locator(ui.editor).focus();
              await page.keyboard.press('Escape');
              await page.keyboard.press('Tab');
              assert.notEqual(await page.evaluate(() => document.activeElement.id), ui.editor.slice(1), 'Keyboard can leave editor');
              assert.equal(await page.locator(ui.editor).inputValue(), '# Retained draft\nprint("draft")', 'Escape preserves draft');
            }
          } catch (error) { interactionErrors.push(error.message); }
          for (const dark of [false, true]) {
            await page.evaluate(value => { document.documentElement.classList.toggle('dark', value); document.querySelector('[data-theme], .theme-toggle').textContent = value ? 'Light theme' : 'Dark theme'; }, dark);
            const violations = (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) }));
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
            results.push({ direction, surface, width, theme: dark ? 'dark' : 'light', state: 'signed-in', overflow, violations, errors: [...interactionErrors, ...errors] });
          }
          await page.evaluate(value => { document.documentElement.classList.toggle('dark', value); document.querySelector('[data-theme], .theme-toggle').textContent = value ? 'Light theme' : 'Dark theme'; }, direction !== 'atlas');
          if (surface === 'lab' && !interactionErrors.length) { await page.locator(ui.editor).fill(initialEditor); await page.locator(ui.sample).click(); }
          await page.screenshot({ path: path.join(__dirname, 'screenshots', `${direction}-${surface}-${width}-signed-in.jpg`), fullPage: true, type: 'jpeg', quality: 85 });
          await context.close();
        }
      }
    }
    const galleryContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await galleryContext.newPage();
    await page.goto(origin + base + 'index.html');
    await page.screenshot({ path: path.join(__dirname, 'screenshots/gallery.jpg'), fullPage: true, type: 'jpeg', quality: 85 });
    for (const width of [1440, 360]) {
      await page.setViewportSize({ width, height: 1000 });
      const violations = (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations.map(v => v.id);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      results.push({ surface: 'gallery', width, overflow, violations, errors: [] });
    }
    console.log(JSON.stringify(results, null, 2));
    const failed = results.filter(r => r.overflow || r.violations.length || r.errors.length);
    console.log(`${results.length} viewport/theme checks; ${failed.length} failures.`);
    if (failed.length) process.exitCode = 1;
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
