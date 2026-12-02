// R1 mockups: axe (WCAG 2.0/2.1 A and AA rules) on every mockup page, both themes, desktop and phone, with
// reduced motion on and off. Serve docs/design/mockups first:  python -m http.server 8731 --bind 127.0.0.1
// Run from the repository root:  node docs/design/mockups/tools/a11y.mjs
// Automated evidence only; it is not an assistive-technology audit.
import { chromium } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

const BASE = process.env.R1_BASE || 'http://127.0.0.1:8731/';
const pages = (process.env.R1_PAGES || 'run-it,d1-home,d1-lab,d2-home,d2-lab,d3-home,d3-lab,index').split(',');
const browser = await chromium.launch({ channel: 'chrome' });
let total = 0;
for (const name of pages) {
  for (const theme of ['dark', 'light']) {
    for (const [w, h, motion] of [[1440, 900, 'no-preference'], [390, 844, 'reduce']]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: motion });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(`${BASE}${name}.html?theme=${theme}`, { waitUntil: 'load' });
      await page.waitForTimeout(2600);
      // scroll through once so moments and lazy parts reach their resting state
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } scrollTo(0, 0); });
      await page.waitForTimeout(600);
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      const v = res.violations.map((x) => `${x.id} (${x.impact}, ${x.nodes.length}): ${x.nodes[0]?.target?.join(' ')} | ${(x.nodes[0]?.any?.[0]?.message || '').slice(0, 140)}`);
      total += res.violations.length;
      console.log(`${name.padEnd(8)} ${theme.padEnd(5)} ${String(w).padEnd(4)} ${motion.padEnd(13)} violations ${res.violations.length}  overflow ${overflow}px  script errors ${errors.length}${v.length ? '\n    ' + v.join('\n    ') : ''}${errors.length ? '\n    error: ' + errors[0] : ''}`);
      await ctx.close();
    }
  }
}
await browser.close();
console.log(`total violations ${total}`);
process.exit(total ? 1 : 0);
