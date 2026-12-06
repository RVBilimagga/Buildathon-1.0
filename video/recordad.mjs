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
const FR = `${DIR}framesad`;
fs.rmSync(FR, { recursive: true, force: true });
fs.mkdirSync(FR);
const dur = JSON.parse(fs.readFileSync(`${DIR}ad/durations.json`, 'utf8'));

const browser = await chromium.launch();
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
await page.goto(`${BASE}/plan?scenario=heatwave&theme=dark`, { waitUntil: 'networkidle' });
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
await scene('a1', async () => { await sleep(2200); await scrollToSel('#story', 0, 1200); await sleep(700); await scrollBy(1000, 1100); }, 0.2);
await scene('a2', async () => {
  await page.goto(`${BASE}/plan?scenario=heatwave&theme=dark`, { waitUntil: 'domcontentloaded' });
  await page.locator('#timeline').waitFor();
  await sleep(300);
  await moveTo('[data-testid=workload-heavy]');
  await scrollToSel('#timeline', 100, 900);
  const box = await page.locator('#timeline').boundingBox();
  for (const f of [0.15, 0.4, 0.6]) { await glide(box.x + box.width * f, box.y + box.height * 0.6, 500); await sleep(450); }
}, 0.2);
await scene('a3', async () => {
  await scrollToSel('#optimizer', 90, 1000);
  const box = await page.locator('#optimizer').boundingBox();
  await glide(box.x + box.width * 0.3, box.y + 110, 700);
  await sleep(1500);
  await glide(box.x + box.width * 0.75, box.y + box.height * 0.6, 800);
}, 0.2);
await scene('a4', async () => {
  await scrollToSel('#alert', 120, 1000);
  await moveTo('[data-testid=lang-hi]');
  await sleep(900);
  await moveTo('[data-testid=share-whatsapp]', { click: false });
}, 0.2);
await scene('a5', async () => {
  await page.goto(`${BASE}/?theme=dark`, { waitUntil: 'domcontentloaded' });
  await sleep(700);
  await moveTo('[data-testid=theme-toggle]');
  await sleep(500);
  await glide(1000, 640, 800);
}, 2.6);
await sleep(600);
grabbing = false; await loop; await Promise.all(writes);
await browser.close();

// retime: output time = real time / SLOW
const t0 = frames[0];
let list = '';
for (let i = 0; i < frames.length; i++) {
  const d = (i + 1 < frames.length ? frames[i + 1] - frames[i] : 500) / 1000 / SLOW;
  list += `file 'framesad/${String(i).padStart(6, '0')}.jpg'\nduration ${Math.max(d, 0.001).toFixed(5)}\n`;
}
list += `file 'framesad/${String(frames.length - 1).padStart(6, '0')}.jpg'\n`;
fs.writeFileSync(`${DIR}framesad.txt`, list);
const off = Object.fromEntries(Object.entries(starts).map(([k, v]) => [k, Math.max(0, (v - t0) / 1000 / SLOW + 0.2)]));
fs.writeFileSync(`${DIR}scene_offsets_ad.json`, JSON.stringify(off, null, 2));
const realFps = frames.length / ((frames.at(-1) - t0) / 1000 / SLOW);
console.log('frames', frames.length, 'effective fps', realFps.toFixed(1), off);

const names = Object.keys(off);
const total = frames.length ? (frames.at(-1) - t0) / 1000 / SLOW + 2 : 30;
const hasMusic = fs.existsSync(`${DIR}ad/music.mp3`);
const args = ['-y', '-f', 'concat', '-safe', '0', '-i', `${DIR}framesad.txt`];
names.forEach(n => args.push('-i', `${DIR}ad/${n}.mp3`));
if (hasMusic) args.push('-stream_loop', '-1', '-i', `${DIR}ad/music.mp3`);
let fc = names.map((n, i) => `[${i + 1}:a]adelay=${Math.round(off[n] * 1000)}:all=1[a${i}]`).join(';')
  + ';' + names.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${names.length}:normalize=0[vo]`;
if (hasMusic) {
  const m = names.length + 1;
  fc += `;[vo]asplit[vo1][vo2];[${m}:a]atrim=0:${total.toFixed(2)},volume=0.35,afade=t=in:d=1.2,afade=t=out:st=${(total - 2.5).toFixed(2)}:d=2.5[mus];[mus][vo1]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[duck];[duck][vo2]amix=inputs=2:normalize=0[a]`;
} else fc += ';[vo]anull[a]';
args.push('-filter_complex', fc + ';[0:v]tpad=stop_mode=clone:stop_duration=3,fps=60,scale=3840:2160:flags=lanczos,format=yuv420p[v]',
  '-map', '[v]', '-map', '[a]', '-t', total.toFixed(2), '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-profile:v', 'high', '-level', '5.2',
  '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', `${DIR}HeatShift_ad_4k.mp4`);
execFileSync('ffmpeg', args, { stdio: ['ignore', 'ignore', 'inherit'] });
