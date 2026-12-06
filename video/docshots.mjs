// README + deck screenshots, both themes. Usage: node docshots.mjs http://localhost:3000
import { chromium } from 'playwright';
import fs from 'node:fs';
const BASE = process.argv[2] || 'http://localhost:3000';
const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
fs.mkdirSync(`${ROOT}docs/screenshots`, { recursive: true });
fs.mkdirSync(`${ROOT}deck/shots`, { recursive: true });
const b = await chromium.launch();
for (const theme of ['dark', 'light']) {
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2, colorScheme: theme });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/?theme=${theme}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${ROOT}docs/screenshots/landing-${theme}.png` });
  if (theme === 'dark') await p.screenshot({ path: `${ROOT}deck/shots/landing.png` });
  await p.goto(`${BASE}/plan?scenario=heatwave&theme=${theme}`, { waitUntil: 'networkidle' });
  await p.locator('[data-testid=workload-heavy]').click();
  await p.waitForTimeout(1500);
  await p.locator('#timeline').evaluate(el => scrollTo(0, el.getBoundingClientRect().top + scrollY - 420));
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${ROOT}docs/screenshots/plan-${theme}.png` });
  if (theme === 'dark') {
    await p.screenshot({ path: `${ROOT}deck/shots/plan.png` });
    await p.locator('#optimizer').evaluate(el => scrollTo(0, el.getBoundingClientRect().top + scrollY - 90));
    await p.waitForTimeout(1200);
    await p.screenshot({ path: `${ROOT}deck/shots/optimizer.png` });
  }
  await ctx.close();
}
await b.close();
console.log('shots done');
