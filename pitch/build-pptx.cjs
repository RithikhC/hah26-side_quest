/**
 * Builds pitch/MizanAI_Pitch_Deck.pptx — the single source of the pitch deck (the PDF is exported from it).
 *   npm run deck:pptx
 * Structured deck: theme + layouts + placeholders + sections, speaker notes on every slide.
 */
const path = require('path');
const pptxgen = require('pptxgenjs');

const ROOT = path.resolve(__dirname, '..');
const IMG = (p) => path.join(ROOT, p);
const OUT = path.join(__dirname, 'MizanAI_Pitch_Deck.pptx');
const APPLY_THEME = process.env.APPLY_THEME; // optional: path to the pptx skill's scripts/apply_theme.js

const THEME = {
  name: 'MizanAI',
  headFontFace: 'Calibri',
  bodyFontFace: 'Calibri',
  colors: {
    dk1: '0F172A', lt1: 'FFFFFF', dk2: '334155', lt2: 'F3F5F9',
    accent1: '0D9488', accent2: 'B7791F', accent3: '7C3AED', accent4: 'E11D48', accent5: '16A34A', accent6: '2563EB',
    hlink: '0D9488', folHlink: '7C3AED',
  },
};
const HEX = { teal: '0D9488', gold: 'B7791F', violet: '7C3AED', red: 'E11D48', green: '16A34A', blue: '2563EB', line: 'E4E8F0', muted: '64748B', tealTint: 'E7F5F3', goldTint: 'FBF3E4', violetTint: 'F1ECFD', grayTint: 'F6F7FA' };

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.333" x 7.5"
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = 'MizanAI UAE — Pitch Deck';
pres.author = 'Team side_quest (Hack After Hours 2026)';
const C = pres.SchemeColor;
const MX = 0.75, CW = 11.83, TOP = 2.05; // margin, content width, content top

// ---------------------------------------------------------------- layouts
pres.defineSlideMaster({
  title: 'MZ_TITLE',
  background: { color: 'FFFFFF' },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: MX, y: 2.4, w: 6.8, h: 1.3, fontSize: 60, bold: true, color: C.text1, valign: 'top', align: 'left', margin: 0 }, text: '' } },
    { placeholder: { options: { name: 'body', type: 'body', x: MX, y: 4.3, w: 6.5, h: 1.2, fontSize: 22, color: C.text1, valign: 'top', align: 'left', margin: 0 }, text: '' } },
  ],
});
pres.defineSlideMaster({
  title: 'MZ_CONTENT',
  background: { color: 'FFFFFF' },
  margin: [0.5, 0.75, 0.6, 0.75],
  objects: [
    { placeholder: { options: { name: 'kicker', type: 'body', x: MX, y: 0.5, w: CW, h: 0.3, fontSize: 12, bold: true, color: C.accent1, charSpacing: 2, margin: 0, valign: 'top', align: 'left' }, text: '' } },
    { placeholder: { options: { name: 'title', type: 'title', x: MX, y: 0.85, w: CW, h: 0.9, fontSize: 36, bold: true, color: C.text1, valign: 'top', align: 'left', margin: 0 }, text: '' } },
    { text: { text: 'MizanAI UAE · independent prototype, not affiliated with MoHRE', options: { x: MX, y: 7.02, w: 6, h: 0.28, fontSize: 10, color: HEX.muted, margin: 0 } } },
  ],
  slideNumber: { x: 12.08, y: 7.02, w: 0.5, h: 0.28, fontSize: 10, color: HEX.muted, align: 'right' },
});

// ---------------------------------------------------------------- helpers
const shadow = () => ({ type: 'outer', color: '0F172A', opacity: 0.08, blur: 6, offset: 1.5, angle: 90 });
function card(slide, x, y, w, h, opt = {}) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, {
    x, y, w, h, rectRadius: 0.12, fill: { color: opt.fill ?? 'FFFFFF' }, line: { color: opt.line ?? HEX.line, width: 1 },
    shadow: opt.noShadow ? undefined : shadow(), objectName: opt.name ?? 'card',
  });
}
const txt = (slide, text, o) => slide.addText(text, { isTextBox: true, margin: 0, valign: 'top', fontSize: 16, color: C.text2, ...o });
const shot = (slide, file, x, y, w, h, name) => slide.addImage({ path: IMG(file), x, y, w, h, objectName: name, altText: name, shadow: shadow() });
const content = (section, kicker, title) => {
  const s = pres.addSlide({ masterName: 'MZ_CONTENT', sectionTitle: section });
  s.addText(kicker.toUpperCase(), { placeholder: 'kicker' });
  s.addText(title, { placeholder: 'title' });
  return s;
};
const sup = (t) => ({ text: t, options: { superscript: true, fontSize: 11 } });
const bullets = (items, o = {}) => items.map((t, i) => ({ text: t, options: { bullet: true, breakLine: i < items.length - 1, ...o } }));
/** numbered circle badge */
function badge(slide, x, y, label, color, d = 0.5) {
  slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color }, line: { color }, objectName: `badge ${label}` });
  txt(slide, label, { x, y, w: d, h: d, fontSize: 16, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });
}
/** card with heading + body (+ optional small tag) */
function infoCard(slide, x, y, w, h, { tag, tagColor, head, body, fill, line, headColor, bodySize = 15 }) {
  card(slide, x, y, w, h, { fill, line, name: head });
  let ty = y + 0.22;
  if (tag) { txt(slide, tag, { x: x + 0.28, y: ty, w: w - 0.56, h: 0.25, fontSize: 11, bold: true, color: tagColor ?? C.accent1, charSpacing: 1 }); ty += 0.3; }
  txt(slide, head, { x: x + 0.28, y: ty, w: w - 0.56, h: 0.4, fontSize: 19, bold: true, color: headColor ?? C.text1 });
  txt(slide, body, { x: x + 0.28, y: ty + 0.45, w: w - 0.56, h: h - (ty - y) - 0.6, fontSize: bodySize });
}

// ================================================================ 1. INTRO
pres.addSection({ title: 'Intro' });
{
  const s = pres.addSlide({ masterName: 'MZ_TITLE', sectionTitle: 'Intro' });
  txt(s, 'HACK AFTER HOURS 2026 · TRACK 04 · FUTURE OF WORK', { x: MX, y: 1.95, w: 6.8, h: 0.3, fontSize: 12, bold: true, color: C.accent1, charSpacing: 2 });
  s.addText([{ text: 'Mizan', options: { color: C.text1 } }, { text: 'AI', options: { color: C.accent1 } }, { text: ' UAE', options: { color: C.accent2, fontSize: 30 } }], { placeholder: 'title' });
  txt(s, 'ميزان = “balance” in Arabic', { x: MX, y: 3.6, w: 6.5, h: 0.45, fontSize: 18, color: HEX.muted });
  s.addText([{ text: 'An AI copilot that helps labour-dispute mediators ' }, { text: 'read, calculate and propose settlements', options: { bold: true } }, { text: ' — ' }, { text: 'a human makes every decision.', options: { bold: true, color: C.accent1 } }], { placeholder: 'body' });
  txt(s, [{ text: 'Live demo: ', options: { color: HEX.muted } }, { text: 'rithikhc.github.io/hah26-side_quest', options: { bold: true, color: C.text1 } }], { x: MX, y: 5.8, w: 6.5, h: 0.4, fontSize: 15 });
  txt(s, 'Independent student prototype, designed for MoHRE’s process — not affiliated with MoHRE.', { x: MX, y: 6.3, w: 6.5, h: 0.5, fontSize: 12, color: HEX.muted, italic: true });
  shot(s, 'docs/screenshots/06-decide.png', 7.85, 1.95, 4.75, 2.97, 'App screenshot: decision screen');
  s.addNotes('MizanAI — mizan means balance. An internal tool for MoHRE conciliation specialists: it reads complaints, calculates entitlements, predicts what both sides accept and proposes options. A human decides. Independent student team, not affiliated with MoHRE.');
}

// ================================================================ 2. PROBLEM
pres.addSection({ title: 'Problem & solution' });
{
  const s = content('Problem & solution', '01 · Problem', 'About 1,000 disputes a day, 14 days each');
  const stats = [
    { big: '185,793', color: C.accent1, body: [{ text: 'disputes settled by MoHRE, Jan–Jun 2026 ' }, sup('[1]')] },
    { big: '≈ 1,026', color: C.accent2, body: [{ text: 'per day on average (185,793 ÷ 181 days)' }] },
    { big: '14 days', color: C.accent3, body: [{ text: 'legal window to settle each one (Art. 54) ' }, sup('[2]')] },
  ];
  stats.forEach((st, i) => {
    const x = MX + i * (3.75 + 0.29);
    card(s, x, TOP, 3.75, 1.75, { name: `stat ${i + 1}` });
    txt(s, st.big, { x: x + 0.3, y: TOP + 0.2, w: 3.2, h: 0.75, fontSize: 40, bold: true, color: st.color });
    txt(s, st.body, { x: x + 0.3, y: TOP + 1.0, w: 3.2, h: 0.7, fontSize: 15 });
  });
  txt(s, 'For every complaint, a specialist must read it, check the contract and payroll, calculate what is owed, and find a deal both sides accept.',
    { x: MX, y: 4.2, w: CW, h: 0.8, fontSize: 18, color: C.text1 });
  card(s, MX, 5.3, CW, 0.95, { fill: HEX.tealTint, line: '9FD8D0', noShadow: true, name: 'why now' });
  txt(s, [{ text: 'Why now: ', options: { bold: true, color: C.text1 } }, { text: 'MoHRE is asking the public if AI should calculate entitlements and propose settlements reviewed by specialists ' }, sup('[3]')],
    { x: MX + 0.3, y: 5.55, w: CW - 0.6, h: 0.5, fontSize: 16 });
  s.addNotes('Cited figures. About a thousand disputes a day, each with a 14-day legal window. MoHRE itself is consulting on AI that calculates and proposes settlements, with humans reviewing.');
}

// ================================================================ 3. SOLUTION + INNOVATION
{
  const s = content('Problem & solution', '02 · Solution & innovation', 'A copilot inside MoHRE — the human decides');
  const steps = [
    ['Worker', 'Complains to MoHRE, as today', HEX.muted, HEX.grayTint],
    ['MizanAI', 'Reads, checks records, calculates, drafts 3 options', HEX.violet, HEX.violetTint],
    ['Mediator', 'Reviews and approves', HEX.gold, HEX.goldTint],
    ['Outcome', 'Signed settlement — or a ready case file', HEX.teal, HEX.tealTint],
  ];
  const w = 2.6, gap = 0.47, sh = 1.55;
  steps.forEach(([head, body, col, fill], i) => {
    const x = MX + i * (w + gap);
    card(s, x, TOP, w, sh, { fill, line: col, noShadow: true, name: head });
    txt(s, head, { x: x + 0.22, y: TOP + 0.15, w: w - 0.44, h: 0.42, fontSize: 20, bold: true, color: col });
    txt(s, body, { x: x + 0.22, y: TOP + 0.62, w: w - 0.44, h: 0.85, fontSize: 14 });
    if (i < 3) s.addShape(pres.shapes.LINE, { x: x + w + 0.07, y: TOP + sh / 2, w: gap - 0.14, h: 0, line: { color: '94A3B8', width: 2, endArrowType: 'triangle' }, objectName: `arrow ${i + 1}` });
  });
  const hdr = (t, col) => ({ text: t, options: { bold: true, color: col, fontSize: 13, fill: { color: HEX.grayTint } } });
  const rows = [
    ['Complaints read by hand', 'AI tags claims in English & Arabic'],
    ['Calculations vary by person', 'One tested engine, every line cites the law'],
    ['Deals based on gut feel', '3 options ranked by likely acceptance'],
    ['Hard to trace decisions', 'Every step logged and sealed'],
  ];
  s.addTable([[hdr('TODAY*', HEX.muted), hdr('WITH MIZANAI', HEX.teal)], ...rows.map(([a, b]) => [a, { text: b, options: { bold: true, color: C.text1 } }])],
    { x: MX, y: 3.95, w: 7.3, colW: [3.1, 4.2], fontSize: 14, color: C.text2, border: { type: 'solid', pt: 0.75, color: HEX.line }, rowH: 0.48, margin: 0.08, fill: { color: 'FFFFFF' } });
  txt(s, '* Based on public info and MoHRE’s own consultation.', { x: MX, y: 6.45, w: 7.3, h: 0.3, fontSize: 10, color: HEX.muted, italic: true });
  const rx = 8.4, rw = MX + CW - rx;
  card(s, rx, 3.95, rw, 2.75, { name: 'what is new' });
  txt(s, 'What is new', { x: rx + 0.25, y: 4.1, w: rw - 0.5, h: 0.4, fontSize: 18, bold: true, color: C.text1 });
  txt(s, bullets(['Worker & employer acceptance predicted separately', 'No AI in the money maths', 'Unpaid wages never discounted', 'Human sign-off + audit trail']), { x: rx + 0.25, y: 4.55, w: rw - 0.5, h: 2.05, fontSize: 14, paraSpaceAfter: 5 });
  s.addNotes('Workers still complain to MoHRE. MizanAI sits inside MoHRE and prepares each case; the mediator decides. Compared with today it reads, checks, calculates consistently and ranks options — and what is new is the two-sided prediction, no AI in the maths, wage protection and human sign-off.');
}

// ================================================================ 4. DEMO
pres.addSection({ title: 'Demo' });
{
  const s = content('Demo', '03 · Demo', 'From complaint to signed settlement in four steps');
  const w = 2.8, h = 1.75, gap = 0.21;
  const shots = [['docs/screenshots/02-intake.png', '1 · AI reads the complaint', 'Claims tagged, facts checked against records'], ['docs/screenshots/03-entitlements.png', '2 · Engine calculates', 'AED 39,226, each line cites the law'], ['docs/screenshots/06-decide.png', '3 · Mediator decides', 'AI suggests option B*; human approves'], ['docs/screenshots/07-settlement-simple.png', '4 · Settlement', 'Plain summary + bilingual agreement']];
  shots.forEach(([f, head, body], i) => {
    const x = MX + i * (w + gap);
    shot(s, f, x, TOP + 0.1, w, h, head);
    txt(s, head, { x, y: TOP + h + 0.3, w, h: 0.4, fontSize: 16, bold: true, color: C.text1 });
    txt(s, body, { x, y: TOP + h + 0.72, w, h: 0.7, fontSize: 14 });
  });
  card(s, MX, 5.6, CW, 0.75, { fill: HEX.grayTint, noShadow: true, name: 'video' });
  txt(s, [{ text: 'Watch: ', options: { bold: true, color: C.text1 } }, { text: '2-minute captioned walkthrough (demo/MizanAI_Demo.mp4) · try it live at rithikhc.github.io/hah26-side_quest' }], { x: MX + 0.3, y: 5.82, w: CW - 0.6, h: 0.4, fontSize: 15 });
  txt(s, '* Fictional case; acceptance estimates come from a model trained on synthetic data.', { x: MX, y: 6.55, w: CW, h: 0.3, fontSize: 10, color: HEX.muted, italic: true });
  s.addNotes('Play the video here, or walk through these four steps live. Fictional case Arjun Menon: AI reads, the engine calculates AED 39,226, the mediator approves option B, and the outputs are a plain summary and a formal agreement.');
}

// ================================================================ 5. AI + TESTING
pres.addSection({ title: 'AI & testing' });
{
  const s = content('AI & testing', '04 · AI / data & how we tested it', 'Three AI parts, one rule-based core');
  const lw = 5.6;
  const parts = [['Complaint classifier', 'Tags 7 claim types (EN + AR)', HEX.violet], ['Settlement model', 'Predicts if each side accepts', HEX.violet], ['Payroll check + similar cases', 'Finds missed salary, past cases', HEX.violet], ['Legal engine — no AI', 'Every AED from tested rules', HEX.teal]];
  parts.forEach(([h, b, col], i) => {
    const y = TOP + i * 1.12;
    card(s, MX, y, lw, 0.95, { name: h, line: i === 3 ? '9FD8D0' : HEX.line });
    txt(s, h, { x: MX + 0.25, y: y + 0.13, w: lw - 0.5, h: 0.38, fontSize: 17, bold: true, color: col });
    txt(s, b, { x: MX + 0.25, y: y + 0.52, w: lw - 0.5, h: 0.35, fontSize: 14 });
  });
  const rx = MX + lw + 0.45, rw = CW - lw - 0.45;
  txt(s, [{ text: 'Data: ', options: { bold: true, color: C.text1 } }, { text: 'our own synthetic datasets — 6,000 dispute outcomes and 3,500 complaints — because real files are confidential.' }], { x: rx, y: TOP, w: rw, h: 0.85, fontSize: 15 });
  const stats = [['0.814', C.accent1, 'Settlement AUC'], ['73.4%', C.accent5, 'Accuracy (rule: 56.8%)'], ['0.797', C.accent3, 'Classifier F1'], ['20 / 20', C.accent2, 'Legal unit tests']];
  const sw = (rw - 0.25) / 2, sh = 1.25;
  stats.forEach(([big, col, l], i) => {
    const x = rx + (i % 2) * (sw + 0.25), y = TOP + 1.0 + Math.floor(i / 2) * (sh + 0.2);
    card(s, x, y, sw, sh, { name: l });
    txt(s, big, { x: x + 0.22, y: y + 0.12, w: sw - 0.44, h: 0.6, fontSize: 30, bold: true, color: col });
    txt(s, l, { x: x + 0.22, y: y + 0.75, w: sw - 0.44, h: 0.4, fontSize: 13, bold: true, color: C.text1 });
  });
  txt(s, 'Tested on held-out synthetic data. Real accuracy must be re-measured in a pilot.', { x: rx, y: TOP + 3.85, w: rw, h: 0.6, fontSize: 13, color: HEX.muted });
  s.addNotes('Three AI parts: classifier, two-sided settlement model, payroll check plus similar-case search. The money is calculated by rules, not AI. We trained the models ourselves on synthetic data and tested on held-out sets; the legal engine has 20 passing unit tests.');
}

// ================================================================ 6. IMPACT + FEASIBILITY
pres.addSection({ title: 'Impact & business' });
{
  const s = content('Impact & business', '05 · Impact & feasibility', 'Who benefits, and can it work?');
  const who = [['Workers', 'Faster deals, wages protected, clear summary', HEX.teal], ['Mediators', 'Less reading and maths', HEX.gold], ['MoHRE', 'Consistent, auditable decisions', HEX.violet], ['Employers', 'Clear, law-cited figures', HEX.blue]];
  const w = 2.75;
  who.forEach(([h, b, col], i) => {
    const x = MX + i * (w + 0.277);
    card(s, x, TOP, w, 1.5, { name: h });
    txt(s, h, { x: x + 0.22, y: TOP + 0.15, w: w - 0.44, h: 0.42, fontSize: 19, bold: true, color: col });
    txt(s, b, { x: x + 0.22, y: TOP + 0.62, w: w - 0.44, h: 0.8, fontSize: 14 });
  });
  infoCard(s, MX, 3.85, 5.76, 2.8, { head: '✓ Feasible today', headColor: HEX.green, line: '9ED8B0', body: bullets(['Working app, live online', 'AI runs in the browser — no servers, no paid AI', '20/20 legal unit tests pass', 'Human approval on every settlement']), bodySize: 15 });
  infoCard(s, MX + 6.07, 3.85, 5.76, 2.8, { head: '? Still to prove', headColor: HEX.gold, line: 'E8C98F', body: bullets(['Legal review by MoHRE', 'Retraining on real, anonymised data', 'Minutes saved per case (not measured yet)', 'Arabic accuracy on real complaints']), bodySize: 15 });
  s.addNotes('Impact for all four groups. It is technically feasible today. What is left is validation — legal review, real data, and measuring time saved. We do not quote impact numbers we have not measured.');
}

// ================================================================ 7. IMPLEMENTATION + BUSINESS MODEL
{
  const s = content('Impact & business', '06 · Implementation & business model', 'How it reaches the real world');
  const phases = [['Validate', 'Legal review of every rule'], ['Shadow pilot', 'Runs beside specialists, no effect on outcomes'], ['Integrate', 'Complaint system, WPS, UAE Pass, UAE hosting'], ['Scale', 'All centres + worker self-check']];
  const w = 2.75;
  s.addShape(pres.shapes.LINE, { x: MX + 0.25, y: TOP + 0.3, w: CW - 0.5, h: 0, line: { color: 'CBD5E1', width: 2 }, objectName: 'timeline' });
  phases.forEach(([head, body], i) => {
    const x = MX + i * (w + 0.277);
    badge(s, x, TOP + 0.05, String(i + 1), HEX.teal, 0.5);
    txt(s, head, { x, y: TOP + 0.72, w, h: 0.4, fontSize: 18, bold: true, color: C.text1 });
    txt(s, body, { x, y: TOP + 1.12, w: w - 0.1, h: 0.75, fontSize: 14 });
  });
  const items = [['MAIN · B2G', HEX.teal, 'Government licence', 'Annual licence for MoHRE: setup, integration, training, support'], ['ADD-ON · B2B', HEX.gold, 'Employer check', 'Paid check of final settlements before disputes'], ['FREE', HEX.violet, 'Workers', '“What am I owed?” self-check in plain language']];
  const cw = 3.75;
  items.forEach(([tag, col, head, body], i) => {
    infoCard(s, MX + i * (cw + 0.29), 4.1, cw, 1.95, { tag, tagColor: col, head, body, bodySize: 14 });
  });
  txt(s, 'We are not linked with MoHRE today — the route in is their AI consultation and a pilot proposal. Pricing will be set after the pilot; low running costs because AI runs in the browser.',
    { x: MX, y: 6.25, w: CW, h: 0.6, fontSize: 12, color: HEX.muted });
  s.addNotes('Four phases, with a safe shadow pilot where MizanAI runs beside real specialists without affecting outcomes. Business model: an annual government licence, a paid employer check as an add-on, and free for workers. No invented prices — set after the pilot.');
}

// ================================================================ 8. THANK YOU + REFERENCES
pres.addSection({ title: 'Close' });
{
  const s = content('Close', 'Thank you · شكراً', 'AI proposes. Humans decide.');
  const lw = 5.75;
  txt(s, [{ text: 'Live demo: ', options: { color: HEX.muted } }, { text: 'rithikhc.github.io/hah26-side_quest', options: { bold: true, color: C.text1, breakLine: true } }, { text: 'Code & video: ', options: { color: HEX.muted } }, { text: 'github.com/RithikhC/hah26-side_quest', options: { color: C.text1 } }], { x: MX, y: 1.85, w: lw, h: 0.6, fontSize: 14 });
  const team = [['Rithikh Chandran', 'Team lead · product & pitch'], ['Tejaswini Rammohan', 'ML & data'], ['Chrislyn Ann', 'Frontend & UX'], ['Hania Faizal', 'Legal research & testing']];
  team.forEach(([n, r], i) => {
    const x = MX + (i % 2) * 2.95, y = 2.7 + Math.floor(i / 2) * 0.85;
    card(s, x, y, 2.8, 0.72, { name: n, noShadow: true });
    txt(s, [{ text: n, options: { bold: true, color: C.text1, breakLine: true } }, { text: r, options: { color: HEX.muted, fontSize: 12 } }], { x: x + 0.15, y: y + 0.1, w: 2.5, h: 0.55, fontSize: 14 });
  });
  txt(s, bullets(['Datasets: our own synthetic data — 6,000 dispute outcomes, 3,500 complaints (EN + AR)', 'Models trained by us from scratch; no pretrained models or LLM in the app']), { x: MX, y: 4.6, w: lw, h: 1.2, fontSize: 12, paraSpaceAfter: 4 });
  txt(s, 'Independent student prototype · demo people and companies are fictional · not affiliated with MoHRE.', { x: MX, y: 6.2, w: lw, h: 0.5, fontSize: 11, color: HEX.muted, italic: true });
  const rx = 6.85, rw = MX + CW - rx;
  txt(s, 'REFERENCES', { x: rx, y: 1.85, w: rw, h: 0.25, fontSize: 11, bold: true, color: C.accent1, charSpacing: 1 });
  const refs = [['Gulf News / Emirates 24|7', 'MoHRE settled 185,793 disputes (98.6%) in H1 2026'], ['u.ae', 'Resolving labour disputes — 14-day window, AED 50k decisions'], ['Gulf News · MoHRE eConsultation', 'UAE seeks public feedback on AI for labour complaints'], ['Clyde & Co', 'Decree-Law 9/2024 amendments to Art. 54'], ['UAE Government portal', 'End-of-service gratuity rules'], ['Federal Decree-Law No. 33 of 2021', 'UAE Labour Law'], ['Our data', 'data/ and ml/metrics.json in the repo']];
  txt(s, refs.map(([a, b], i) => [{ text: `${i + 1}. `, options: { color: HEX.muted } }, { text: a, options: { bold: true, color: C.text1 } }, { text: ` — ${b}`, options: { breakLine: i < refs.length - 1 } }]).flat(), { x: rx, y: 2.2, w: rw, h: 3.3, fontSize: 12, paraSpaceAfter: 6 });
  txt(s, 'Full links: README §6 and the “Sources & numbers” page in the app.', { x: rx, y: 5.8, w: rw, h: 0.4, fontSize: 11, color: HEX.muted });
  s.addNotes('Thank you. Full reference links are in the README and the app. Questions welcome.');
}

(async () => {
  await pres.writeFile({ fileName: OUT });
  if (APPLY_THEME) {
    const { applyTheme } = require(APPLY_THEME);
    await applyTheme(OUT, THEME);
  }
  console.log('wrote', OUT);
})();
