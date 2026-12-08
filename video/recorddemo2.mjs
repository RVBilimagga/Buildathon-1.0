// 4K / 60 fps demo recorder.
// Slow-motion capture: page clock (rAF, performance.now, Date.now, timers, CSS/WAAPI animations)
// runs SLOW x slower; we grab true 3840x2160 screenshots as fast as CDP allows (~20/s real),
// then retime frames by 1/SLOW, giving ~60 real frames per output second. Narration muxed per scene.
// Usage: node record4k.mjs <baseUrl>
import { chromium } from 'playwright';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const BASE = process.argv[2] || 'http://localhost:3000';
const SLOW = 3;
const DIR = new URL('.', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const FR = `${DIR}framesd2`;
fs.rmSync(FR, { recursive: true, force: true });
fs.mkdirSync(FR);
const dur = JSON.parse(fs.readFileSync(`${DIR}demo2/durations.json`, 'utf8'));

const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--use-angle=d3d11', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, colorScheme: 'dark' });
const page = await ctx.newPage();

await page.addInitScript(R => {
  // slow the page clock
  const pn = performance.now.bind(performance), t0 = pn();
  const vnow = () => t0 + (pn() - t0) * R;
  performance.now = vnow;
  const dn = Date.now, d0 = dn();
  Date.now = () => d0 + (dn() - d0) * R;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => raf(() => cb(vnow()));
  const st = window.setTimeout.bind(window), si = window.setInterval.bind(window);
  window.setTimeout = (f, ms = 0, ...a) => st(f, ms / R, ...a);
  window.setInterval = (f, ms = 0, ...a) => si(f, ms / R, ...a);
  // fake cursor (headless has none)
  addEventListener('DOMContentLoaded', () => {
    const c = document.createElement('div');
    c.id = '__cursor';
    c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2.5l15.5 9.2-6.6 1.6-3.4 6.2z" fill="#fff" stroke="#000" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    c.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:2147483647;filter:drop-shadow(0 3px 6px rgba(0,0,0,.35));transform:translate(var(--x,960px),var(--y,540px)) scale(var(--s,1));transform-origin:4px 3px;transition:transform 90ms linear';
    document.body.appendChild(c);
    const pos = JSON.parse(sessionStorage.__cur || '[960,540]');
    c.style.setProperty('--x', pos[0] - 4 + 'px'); c.style.setProperty('--y', pos[1] - 3 + 'px');
    addEventListener('mousemove', e => { c.style.setProperty('--x', e.clientX - 4 + 'px'); c.style.setProperty('--y', e.clientY - 3 + 'px'); sessionStorage.__cur = JSON.stringify([e.clientX, e.clientY]); }, true);
    addEventListener('mousedown', () => c.style.setProperty('--s', '.82'), true);
    addEventListener('mouseup', () => c.style.setProperty('--s', '1'), true);
  });
}, 1 / SLOW);

const cdp = await ctx.newCDPSession(page);
const slowAnims = () => cdp.send('Animation.enable').then(() => cdp.send('Animation.setPlaybackRate', { playbackRate: 1 / SLOW })).catch(() => {});
page.on('load', slowAnims);

// frame grabber
const frames = [];
let grabbing = false, writes = [];
async function grabLoop() {
  while (grabbing) {
    try {
      const t = performance.now();
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 93, optimizeForSpeed: true });
      const i = frames.length;
      frames.push((t + performance.now()) / 2);
      writes.push(fs.promises.writeFile(`${FR}/${String(i).padStart(6, '0')}.jpg`, Buffer.from(data, 'base64')));
    } catch { await new Promise(r => setTimeout(r, 20)); }
  }
}

const sleep = ms => page.waitForTimeout(ms * SLOW);
let cur = [960, 540];
async function glide(x, y, ms = 650) {
  const steps = Math.round(ms / 16);
  const [sx, sy] = cur;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    await page.mouse.move(sx + (x - sx) * e, sy + (y - sy) * e);
    await page.waitForTimeout(16 * SLOW);
  }
  cur = [x, y];
}
async function moveTo(sel, { click = true, fx = 0.5, fy = 0.5 } = {}) {
  const el = page.locator(sel).first();
  const b = await el.boundingBox();
  if (!b) return;
  await glide(b.x + b.width * fx, b.y + b.height * fy);
  await sleep(220);
  if (click) { await page.mouse.down(); await sleep(90); await page.mouse.up(); }
}
async function scrollToSel(sel, offset = 90, ms = 1300) {
  const to = await page.locator(sel).first().evaluate((el, o) => el.getBoundingClientRect().top + scrollY - o, offset).catch(() => null);
  if (to == null) return;
  await page.evaluate(([to, ms]) => new Promise(r => {
    const from = scrollY, t0 = performance.now();
    const step = now => { const t = Math.min(1, (now - t0) / ms), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; scrollTo(0, from + (to - from) * e); t < 1 ? requestAnimationFrame(step) : r(); };
    requestAnimationFrame(step);
  }), [to, ms]);
}

const starts = {};
async function scene(name, fn, tail = 0.6) {
  const s = performance.now();
  starts[name] = s;
  await fn();
  const left = (dur[name] + tail) * 1000 * SLOW - (performance.now() - s);
  if (left > 0) await page.waitForTimeout(left);
}

await page.goto(`${BASE}/?theme=dark`, { waitUntil: 'networkidle' });
await page.goto(`${BASE}/plan?theme=dark`, { waitUntil: 'networkidle' });
await page.goto(`${BASE}/?theme=dark`, { waitUntil: 'domcontentloaded' });
await slowAnims();
grabbing = true; const loop = grabLoop();
await sleep(300);
async function scrollBy(dy, ms = 1300) {
  await page.evaluate(([dy, ms]) => new Promise(r => {
    const from = scrollY, to = from + dy, t0 = performance.now();
    const step = now => { const t = Math.min(1, (now - t0) / ms), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; scrollTo(0, from + (to - from) * e); t < 1 ? requestAnimationFrame(step) : r(); };
    requestAnimationFrame(step);
  }), [dy, ms]);
}
const hoverIf = async (sel, o = {}) => { if (await page.locator(sel).count()) await moveTo(sel, { click: false, ...o }); };
await scene('d1', async () => {
  await sleep(3500);
  await glide(700, 640, 1200); await sleep(900);
  await hoverIf('#hero a[href="/plan"]'); await sleep(1200);
  await hoverIf('#hero a[href*="scenario=heatwave"]');
});
await scene('d2', async () => { await scrollToSel('#story', 0, 1600); await sleep(3200); await scrollBy(1000, 1500); });
await scene('d3', async () => { await sleep(600); await scrollBy(1000, 1500); await sleep(2500); });
await scene('d4', async () => { await scrollToSel('#stats', 80, 1600); });
await scene('d5', async () => {
  await scrollToSel('#how', 60, 1500); await sleep(2200);
  if (await page.locator('#how [role=tab] >> nth=1').count()) { await moveTo('#how [role=tab] >> nth=1'); }
  await sleep(1500); await glide(1100, 700, 900);
});
await scene('d6', async () => {
  await page.goto(`${BASE}/plan`, { waitUntil: 'domcontentloaded' });
  await page.locator('#city-input').waitFor();
  await sleep(1200);
  await moveTo('#city-input', { fx: 0.3 });
  await page.keyboard.press('Control+A');
  await page.keyboard.type('Nagpur', { delay: 90 * SLOW });
  await page.locator('[data-testid=city-option]').first().waitFor({ timeout: 10000 }).catch(() => {});
  await sleep(500);
  if (await page.locator('[data-testid=city-option]').count()) await moveTo('[data-testid=city-option]');
  await sleep(700);
  await moveTo('[data-testid=workload-heavy]');
  await sleep(500);
  await moveTo('#hours-slider', { click: false, fx: 0.62 });
  await sleep(500);
  await hoverIf('#acclimatized-toggle');
  await sleep(500);
  await moveTo('[data-testid=scenario-heatwave]');
  await sleep(1200);
});
await scene('d7', async () => {
  await scrollToSel('#timeline', 560, 1400); await sleep(2200);
  await scrollToSel('#timeline', 110, 1200); await sleep(400);
  const box = await page.locator('#timeline').boundingBox();
  for (const f of [0.12, 0.28, 0.42, 0.58]) { await glide(box.x + box.width * f, box.y + box.height * 0.55, 650); await sleep(900); }
});
await scene('d8', async () => {
  await scrollToSel('#optimizer', 90, 1400);
  await sleep(800);
  const box = await page.locator('#optimizer').boundingBox();
  await glide(box.x + box.width * 0.3, box.y + 90, 900); await sleep(1600);
  await glide(box.x + box.width * 0.5, box.y + box.height * 0.32, 900); await sleep(1600);
  await glide(box.x + box.width * 0.75, box.y + box.height * 0.85, 900);
});
await scene('d9', async () => {
  await scrollToSel('text=Recommended schedule', 110, 1400); await sleep(800);
  await glide(900, 560, 1200); await glide(1300, 760, 1200);
});
await scene('d10', async () => {
  await scrollToSel('#alert', 140, 1300);
  await sleep(600);
  await moveTo('[data-testid=lang-hi]');
  await sleep(1800);
  await moveTo('[data-testid=share-whatsapp]', { click: false });
});
await scene('d11', async () => {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await sleep(1400);
  await moveTo('[data-testid=theme-toggle]');
  await sleep(1400);
  await glide(1000, 620, 900);
}, 2.8);
await sleep(600);
grabbing = false; await loop; await Promise.all(writes);
await browser.close();

// retime: output time = real time / SLOW
const t0 = frames[0];
let list = '';
for (let i = 0; i < frames.length; i++) {
  const d = (i + 1 < frames.length ? frames[i + 1] - frames[i] : 500) / 1000 / SLOW;
  list += `file 'framesd2/${String(i).padStart(6, '0')}.jpg'\nduration ${Math.max(d, 0.001).toFixed(5)}\n`;
}
list += `file 'framesd2/${String(frames.length - 1).padStart(6, '0')}.jpg'\n`;
fs.writeFileSync(`${DIR}framesd2.txt`, list);
const off = Object.fromEntries(Object.entries(starts).map(([k, v]) => [k, Math.max(0, (v - t0) / 1000 / SLOW + 0.2)]));
fs.writeFileSync(`${DIR}scene_offsets_d2.json`, JSON.stringify(off, null, 2));
const realFps = frames.length / ((frames.at(-1) - t0) / 1000 / SLOW);
console.log('frames', frames.length, 'effective fps', realFps.toFixed(1), off);

const names = Object.keys(off);
const args = ['-y', '-f', 'concat', '-safe', '0', '-i', `${DIR}framesd2.txt`];
names.forEach(n => args.push('-i', `${DIR}demo2/${n}.mp3`));
const fc = names.map((n, i) => `[${i + 1}:a]adelay=${Math.round(off[n] * 1000)}:all=1[a${i}]`).join(';')
  + ';' + names.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${names.length}:normalize=0,afade=t=out:st=0:d=0[a]`;
args.push('-filter_complex', fc.replace(',afade=t=out:st=0:d=0', '') + ';[0:v]tpad=stop_mode=clone:stop_duration=3,fps=60,scale=3840:2160:flags=lanczos,format=yuv420p[v]',
  '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-profile:v', 'high', '-level', '5.2',
  '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', `${DIR}HeatShift_demo2_4k.mp4`);
execFileSync('ffmpeg', args, { stdio: ['ignore', 'ignore', 'inherit'] });
