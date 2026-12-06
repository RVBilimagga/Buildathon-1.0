import pw from 'playwright';
const { chromium } = pw;
const OUT = 'C:/Users/venup/h4h_buildathon/deck/shots';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const settle = async () => { await page.waitForLoadState('networkidle'); await page.waitForTimeout(1500); };

await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
await settle();
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/landing.png`, fullPage: false });

await page.goto('http://localhost:3000/plan?scenario=heatwave', { waitUntil: 'networkidle' });
await settle();
// Scroll so the whole 48 h timeline (incl. its axis labels) sits inside the 900 px frame.
await page.evaluate(() => {
  const el = document.querySelector('#timeline');
  const r = el.getBoundingClientRect();
  window.scrollTo(0, window.scrollY + r.bottom - 880);
});
await page.waitForTimeout(800);
console.log('timeline box after scroll', await page.locator('#timeline').first().boundingBox());
await page.screenshot({ path: `${OUT}/plan.png`, fullPage: false });

const opt = page.locator('#optimizer').first();
await opt.scrollIntoViewIfNeeded();
await page.waitForTimeout(800);
const box = await opt.boundingBox();
console.log('optimizer box', box);
await opt.screenshot({ path: `${OUT}/optimizer.png` });
const text = await page.locator('#optimizer').first().innerText();
console.log('--- OPTIMIZER TEXT ---\n' + text);
await browser.close();
