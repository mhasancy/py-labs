const { chromium } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

// Public research pages only. Never access authenticated browser profiles.
const references = [
  ['framer', 'https://www.framer.com/marketplace/templates/categories/education/'],
  ['motion', 'https://motion.dev/examples'],
  ['shadcn', 'https://ui.shadcn.com/blocks'],
  ['gsap', 'https://gsap.com/showcase/'],
];
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const dir = path.join(__dirname, 'references');
  fs.mkdirSync(dir, { recursive: true });
  const records = [];
  for (const [name, url] of references) {
    try {
      const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(2000);
      await page.screenshot({ path: path.join(dir, name + '.jpg'), type: 'jpeg', quality: 80 });
      records.push({ name, url, status: response.status(), title: await page.title(), screenshot: `references/${name}.jpg` });
    } catch (error) {
      records.push({ name, url, error: error.message.split('\n')[0] });
    }
    console.log(JSON.stringify(records.at(-1)));
  }
  fs.writeFileSync(path.join(dir, 'capture.json'), JSON.stringify(records, null, 2));
  await browser.close();
})();
