/**
 * Records a ~2-minute captioned demo video of MizanAI by driving the real app in Microsoft Edge.
 *   1. npm run dev            (app on http://localhost:5173)
 *   2. node scripts/record-demo.mjs   → demo/MizanAI_Demo.mp4  (needs ffmpeg on PATH)
 * Frames come from the Chrome DevTools screencast; ffmpeg turns them into an H.264 MP4.
 */
import { chromium } from 'playwright-core';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const URL = process.env.DEMO_URL ?? 'http://localhost:5173/';
const W = 1440, H = 900;
const OUT_DIR = 'demo';
const FRAMES = path.join(OUT_DIR, 'frames');
rmSync(FRAMES, { recursive: true, force: true });
mkdirSync(FRAMES, { recursive: true });

const OVERLAY = `
(() => {
  const css = document.createElement('style');
  css.textContent = \`
  #__cap { position: fixed; left: 50%; bottom: 34px; transform: translateX(-50%); max-width: 1100px; z-index: 99999;
    background: rgba(15,23,42,.9); color: #fff; font: 600 25px/1.4 Inter, 'Segoe UI', sans-serif; padding: 12px 24px;
    border-radius: 14px; text-align: center; box-shadow: 0 10px 30px rgba(0,0,0,.25); transition: opacity .25s; pointer-events: none; }
  #__cap:empty { opacity: 0; padding: 0; }
  #__card { position: fixed; inset: 0; z-index: 99998; background-color: #fff; background-image: linear-gradient(135deg,#fff 55%,rgba(13,148,136,.08));
    display: flex; flex-direction: column; justify-content: center; padding: 0 140px; font-family: Inter, 'Segoe UI', sans-serif; color: #0f172a; }
  #__card .k { font: 600 15px 'JetBrains Mono', monospace; letter-spacing: 3px; color: #0d9488; text-transform: uppercase; }
  #__card h1 { font: 700 76px/1.05 'Space Grotesk', Inter, sans-serif; margin: 16px 0; letter-spacing: -2px; }
  #__card h2 { font: 700 46px/1.15 'Space Grotesk', Inter, sans-serif; margin: 14px 0; }
  #__card p { font-size: 25px; line-height: 1.5; color: #334155; margin: 8px 0; max-width: 1100px; }
  #__card .src { font-size: 16px; color: #64748b; }
  .__ring { position: fixed; width: 46px; height: 46px; margin: -23px 0 0 -23px; border-radius: 50%; border: 4px solid #f59e0b;
    background: rgba(245,158,11,.18); z-index: 99997; pointer-events: none; animation: __pulse .7s ease-out 2; }
  @keyframes __pulse { from { transform: scale(.4); opacity: 1 } to { transform: scale(1.5); opacity: .2 } }\`;
  document.documentElement.appendChild(css);
  const cap = document.createElement('div'); cap.id = '__cap'; document.documentElement.appendChild(cap);
  window.__cap = (t) => { cap.textContent = t || ''; };
  window.__card = (html) => { let c = document.getElementById('__card'); if (!html) { c && c.remove(); return; }
    if (!c) { c = document.createElement('div'); c.id = '__card'; document.documentElement.appendChild(c); } c.innerHTML = html; };
  window.__ring = (x, y) => { const r = document.createElement('div'); r.className = '__ring'; r.style.left = x + 'px'; r.style.top = y + 'px';
    document.documentElement.appendChild(r); setTimeout(() => r.remove(), 1500); };
})();`;

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const page = await ctx.newPage();

// ---- screencast capture
const cdp = await ctx.newCDPSession(page);
const frames = [];
cdp.on('Page.screencastFrame', async (f) => {
  const file = path.join(FRAMES, `f${String(frames.length).padStart(5, '0')}.jpg`);
  writeFileSync(file, Buffer.from(f.data, 'base64'));
  frames.push({ file, t: f.metadata.timestamp });
  try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch {}
});

const wait = (ms) => page.waitForTimeout(ms);
const ensure = () => page.evaluate('if (!window.__cap) {' + OVERLAY + '}');
const cap = async (t) => { await ensure(); await page.evaluate((x) => window.__cap(x), t); };
const card = async (h) => { await ensure(); await page.evaluate((x) => window.__card(x), h); };
const scrollTo = (y) => page.evaluate((v) => window.scrollTo({ top: v, behavior: 'smooth' }), y);
async function click(locator) {
  await locator.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  await wait(500);
  const b = await locator.boundingBox();
  await ensure();
  if (b) await page.evaluate(([x, y]) => window.__ring(x, y), [b.x + b.width / 2, b.y + b.height / 2]);
  await wait(650);
  await locator.click();
}
// a "tick" keeps frames flowing so static scenes still have duration
const keepAlive = setInterval(() => page.evaluate(() => document.body.style.setProperty('--tick', String(Math.random()))).catch(() => {}), 200);

await page.goto(URL + '#/queue', { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
const t0 = Date.now();
const mark = (s) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s  ${s}`);

// ---------------------------------------------------------------- 0. Title
mark('title');
await card(`<div class="k">Hack After Hours 2026 · Track 04 · Future of Work</div>
  <h1>Mizan<span style="color:#0d9488">AI</span> <span style="color:#b7791f;font-size:40px">UAE</span></h1>
  <p style="font-size:30px;color:#0f172a">An AI copilot for UAE labour-dispute conciliation.</p>
  <p style="font-size:30px"><b>AI proposes. <span style="color:#0d9488">Humans decide.</span></b></p>`);
await wait(4000);

// ---------------------------------------------------------------- 1. Problem
mark('problem');
await card(`<div class="k">The problem</div>
  <h2><span style="color:#0d9488">185,793</span> labour disputes settled by MoHRE in Jan–Jun 2026</h2>
  <p>Each complaint has a <b>14-day</b> legal window for an amicable settlement (Art. 54).</p>
  <p>MoHRE is now asking the public whether AI should <b>calculate entitlements</b> and <b>propose settlements reviewed by human specialists</b>.</p>
  <p class="src">Sources: Gulf News & Emirates 24|7 (H1 2026 figures); Gulf News & MoHRE eConsultation (AI survey); UAE Decree-Law 33/2021.</p>`);
await wait(7500);
await card(null);

// ---------------------------------------------------------------- 2. Queue
mark('queue');
await cap('The mediator’s queue: every complaint is already read, priced and risk-scored by AI.');
await wait(4000);
await cap('Cases are prioritised by deadline, worker vulnerability and escalation risk.');
await wait(3000);

// ---------------------------------------------------------------- 3. Intake
mark('intake');
await click(page.locator('tr', { hasText: 'Arjun Menon' }).first());
await cap('Arjun’s complaint: the AI tags the claim types and highlights the facts it extracted.');
await wait(4500);
await cap('It checks what he says against the official contract and WPS payroll record.');
await scrollTo(430);
await wait(4000);
await cap('The mediator confirms the claims. The AI only suggests.');
await click(page.getByRole('button', { name: /Confirm intake/ }));
await wait(800);

// ---------------------------------------------------------------- 4. Entitlements
mark('entitlements');
await cap('Every dirham comes from a tested UAE Labour Law engine, not from AI.');
await wait(4000);
await cap('Each line cites its article: wages, gratuity (Art. 51), notice (Art. 43), leave (Art. 29).');
await wait(3500);
await scrollTo(650);
await cap('Payroll check: September half-paid, October missed. AED 39,226, so MoHRE can decide.');
await wait(4000);
await click(page.getByRole('button', { name: /Predict settlement risk/ }));
await wait(600);

// ---------------------------------------------------------------- 5. Risk
mark('risk');
await cap('The model estimates acceptance for each side: worker 99%, employer 19% at a full 100% demand.');
await wait(4500);
await scrollTo(380);
await cap('It explains why, and plots how acceptance changes with the offer. (Model trained on synthetic data.)');
await wait(4500);
await click(page.getByRole('button', { name: /Generate 3 settlement options/ }));
await wait(600);

// ---------------------------------------------------------------- 6. Decide
mark('decide');
await cap('Three ranked options. The AI recommends B: AED 33,765, with an estimated 65% chance both sides accept.');
await wait(5000);
await cap('Unpaid wages always stay at 100%. Only negotiable items can be compromised.');
await wait(4000);
await cap('But the mediator decides: review, confirm, approve.');
await click(page.getByText(/I have reviewed the calculation/));
await wait(500);
await click(page.getByRole('button', { name: /Approve option/ }));
mark('approved');
await wait(1000);

// ---------------------------------------------------------------- 7. Settlement
mark('settlement');
await cap('Only after approval: a plain-language summary for the worker, in English and Arabic.');
mark('s-summary');
await wait(4500);
await scrollTo(300);
await wait(2000);
await scrollTo(0);
await wait(600);
await cap('And a formal bilingual agreement to sign. Every step is logged in a sealed audit trail.');
mark('s-formal-click');
await click(page.getByRole('button', { name: /Formal agreement/ }));
mark('s-formal-shown');
await wait(4000);

// ---------------------------------------------------------------- 8. Arabic case
mark('arabic');
await page.goto(URL + '#/case/MZ-2026-04155');
await cap('It reads Arabic complaints too, and flags rights the worker forgot to claim.');
await wait(5500);

// ---------------------------------------------------------------- 9. Trust
mark('trust');
await page.goto(URL + '#/sources');
await cap('Every number is cited, measured or labelled as an assumption. No invented figures.');
await wait(4500);

// ---------------------------------------------------------------- 10. End
mark('end');
await cap('');
await card(`<div class="k">Thank you</div>
  <h1 style="font-size:64px">AI proposes. <span style="color:#0d9488">Humans decide.</span></h1>
  <p>Live demo: <b>rithikhc.github.io/hah26-side_quest</b></p>
  <p style="font-size:21px;color:#64748b">Rithikh Chandran · Tejaswini Rammohan · Chrislyn Ann · Hania Faizal</p>
  <p class="src">Prototype · all people, employers and cases are fictional · not an official MoHRE system</p>`);
await wait(4500);
mark('done');

await cdp.send('Page.stopScreencast');
clearInterval(keepAlive);
await browser.close();

// ---------------------------------------------------------------- encode
const lines = [];
for (let i = 0; i < frames.length; i++) {
  const dur = i + 1 < frames.length ? Math.max(0.001, frames[i + 1].t - frames[i].t) : 1.0;
  lines.push(`file '${path.resolve(frames[i].file).replace(/\\/g, '/')}'`, `duration ${dur.toFixed(4)}`);
}
lines.push(`file '${path.resolve(frames[frames.length - 1].file).replace(/\\/g, '/')}'`);
writeFileSync(path.join(OUT_DIR, 'frames.txt'), lines.join('\n'));
const total = frames.at(-1).t - frames[0].t + 1;
console.log(`${frames.length} frames, ${total.toFixed(1)} s`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(OUT_DIR, 'frames.txt'),
  '-vf', 'scale=1440:900,fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-movflags', '+faststart',
  path.join(OUT_DIR, 'MizanAI_Demo.mp4')], { stdio: 'inherit' });
rmSync(FRAMES, { recursive: true, force: true });
console.log('→ demo/MizanAI_Demo.mp4');
