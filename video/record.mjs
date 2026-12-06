// Records the HeatShift demo headless via CDP screencast (high-res JPEG frames),
// then muxes ElevenLabs narration segments at each scene start with ffmpeg.
// Usage: node record.mjs <baseUrl>
import { chromium } from 'playwright';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const BASE = process.argv[2] || 'http://localhost:3000';
const DIR = new URL('.', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const FR = `${DIR}frames`;
fs.rmSync(FR, { recursive: true, force: true });
fs.mkdirSync(FR);
const dur = JSON.parse(fs.readFileSync(`${DIR}audio/durations.json`, 'utf8'));

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.6 });
const page = await ctx.newPage();

// fake cursor: headless has none
await page.addInitScript(() => {
  addEventListener('DOMContentLoaded', () => {
    const c = document.createElement('div');
    c.id = '__cursor';
    c.style.cssText = 'position:fixed;left:0;top:0;width:18px;height:18px;border-radius:50%;background:rgba(255,255,255,.92);box-shadow:0 0 0 2px rgba(0,0,0,.55),0 4px 14px rgba(0,0,0,.5);pointer-events:none;z-index:2147483647;transform:translate(-50%,-50%) translate(var(--x,800px),var(--y,450px)) scale(var(--s,1));transition:transform 120ms ease-out';
    document.body.appendChild(c);
    const pos = JSON.parse(sessionStorage.__cur || '[800,450]');
    c.style.setProperty('--x', pos[0] + 'px'); c.style.setProperty('--y', pos[1] + 'px');
    addEventListener('mousemove', e => { c.style.setProperty('--x', e.clientX + 'px'); c.style.setProperty('--y', e.clientY + 'px'); sessionStorage.__cur = JSON.stringify([e.clientX, e.clientY]); }, true);
    addEventListener('mousedown', () => c.style.setProperty('--s', '.7'), true);
    addEventListener('mouseup', () => c.style.setProperty('--s', '1'), true);
  });
});

const cdp = await ctx.newCDPSession(page);
const frames = [];
cdp.on('Page.screencastFrame', async f => {
  const i = frames.length;
  fs.writeFileSync(`${FR}/${String(i).padStart(6, '0')}.jpg`, Buffer.from(f.data, 'base64'));
  frames.push(f.metadata.timestamp);
  await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
});

const sleep = ms => page.waitForTimeout(ms);
let cur = [800, 450];
async function moveTo(sel, { click = true, dx = 0, dy = 0 } = {}) {
  const el = page.locator(sel).first();
  await el.scrollIntoViewIfNeeded();
  const b = await el.boundingBox();
  const x = b.x + b.width / 2 + dx, y = b.y + b.height / 2 + dy;
  const steps = 28;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, e = 1 - Math.pow(1 - t, 3);
    await page.mouse.move(cur[0] + (x - cur[0]) * e, cur[1] + (y - cur[1]) * e);
    await sleep(14);
  }
  cur = [x, y];
  await sleep(250);
  if (click) { await page.mouse.down(); await sleep(90); await page.mouse.up(); }
}
async function smoothScroll(to, ms = 1400) {
  await page.evaluate(([to, ms]) => new Promise(r => {
    const from = scrollY, t0 = performance.now();
    const step = now => { const t = Math.min(1, (now - t0) / ms), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; scrollTo(0, from + (to - from) * e); t < 1 ? requestAnimationFrame(step) : r(); };
    requestAnimationFrame(step);
  }), [to, ms]);
}
const yOf = sel => page.locator(sel).first().evaluate(el => el.getBoundingClientRect().top + scrollY - 80);

const t0 = Date.now() / 1000;
const starts = {};
async function scene(name, fn) {
  const s = Date.now();
  starts[name] = s / 1000;
  await fn();
  const left = (dur[name] + (name === 'seg7' ? 2.5 : 0.7)) * 1000 - (Date.now() - s);
  if (left > 0) await sleep(left);
}

await page.goto(BASE, { waitUntil: 'networkidle' });
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
await sleep(600);

await scene('seg1', async () => { await sleep(1500); await page.mouse.move(700, 500, { steps: 20 }); cur = [700, 500]; });
await scene('seg2', async () => {
  const stats = await page.locator('section').nth(1).evaluate(el => el.getBoundingClientRect().top + scrollY - 40).catch(() => 900);
  await smoothScroll(stats, 1800);
  await sleep(4000);
  await smoothScroll(stats + 700, 2200);
});
await scene('seg3', async () => {
  await page.goto(`${BASE}/plan`, { waitUntil: 'networkidle' });
  await sleep(900);
  await moveTo('#city-input');
  await page.keyboard.type('Nagpur', { delay: 90 });
  await page.locator('[data-testid=city-option]').first().waitFor({ timeout: 8000 }).catch(() => {});
  await sleep(500);
  if (await page.locator('[data-testid=city-option]').count()) await moveTo('[data-testid=city-option]');
  await sleep(500);
  await moveTo('[data-testid=workload-heavy]');
  await sleep(400);
  await moveTo('#hours-slider', { click: false });
  await sleep(300);
  await moveTo('[data-testid=scenario-heatwave]');
  await sleep(1200);
});
await scene('seg4', async () => {
  await smoothScroll(await yOf('#timeline'), 1500);
  await sleep(500);
  const box = await page.locator('#timeline').boundingBox();
  for (const f of [0.15, 0.35, 0.55, 0.62]) {
    const x = box.x + box.width * f, y = box.y + box.height * 0.6;
    await page.mouse.move(x, y, { steps: 25 }); cur = [x, y];
    await sleep(1300);
  }
});
await scene('seg5', async () => {
  await smoothScroll(await yOf('#optimizer'), 1500);
  await sleep(600);
  const box = await page.locator('#optimizer').boundingBox();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.4, { steps: 30 });
  await sleep(2500);
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5, { steps: 30 });
});
await scene('seg6', async () => {
  await smoothScroll(await yOf('#alert'), 1500);
  await sleep(500);
  await moveTo('[data-testid=lang-hi]');
  await sleep(1400);
  await moveTo('[data-testid=share-whatsapp]', { click: false });
});
await scene('seg7', async () => {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await sleep(1200);
});
await sleep(800);
await cdp.send('Page.stopScreencast');
await sleep(300);
await browser.close();

// concat list with real frame durations
const ft0 = frames[0];
let list = '';
for (let i = 0; i < frames.length; i++) {
  const d = (i + 1 < frames.length ? frames[i + 1] - frames[i] : 0.5);
  list += `file 'frames/${String(i).padStart(6, '0')}.jpg'\nduration ${Math.max(d, 0.001).toFixed(4)}\n`;
}
list += `file 'frames/${String(frames.length - 1).padStart(6, '0')}.jpg'\n`;
fs.writeFileSync(`${DIR}frames.txt`, list);

// scene offsets relative to first frame (wall clock ~= frame clock)
const off = Object.fromEntries(Object.entries(starts).map(([k, v]) => [k, Math.max(0, v - ft0 + 0.25)]));
fs.writeFileSync(`${DIR}scene_offsets.json`, JSON.stringify(off, null, 2));
const names = Object.keys(off);
const args = ['-y', '-f', 'concat', '-safe', '0', '-i', `${DIR}frames.txt`];
names.forEach(n => args.push('-i', `${DIR}audio/${n}.mp3`));
const fc = names.map((n, i) => `[${i + 1}:a]adelay=${Math.round(off[n] * 1000)}:all=1[a${i}]`).join(';')
  + ';' + names.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${names.length}:normalize=0[a]`;
args.push('-filter_complex', fc + ';[0:v]tpad=stop_mode=clone:stop_duration=4,fps=60,scale=2560:1440:flags=lanczos,format=yuv420p[v]',
  '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', `${DIR}HeatShift_demo.mp4`);
execFileSync('ffmpeg', args, { stdio: 'inherit' });
console.log('frames', frames.length, 'offsets', off);
