/**
 * Builds pitch/MizanAI_Pitch_Deck.pptx — the single source of the pitch deck (the PDF is exported from it).
 *   npm run deck:pptx            → static, styled deck
 *   pitch/animate-pptx.ps1        → adds transitions + entrance animations through PowerPoint
 * Animated shapes are named  aNN_<effect>_<id>  : shapes sharing NN are grouped and animated together, in NN order.
 */
const path = require('path');
const pptxgen = require('pptxgenjs');

const ROOT = path.resolve(__dirname, '..');
const IMG = (p) => path.join(ROOT, p);
const OUT = path.join(__dirname, 'MizanAI_Pitch_Deck.pptx');
const APPLY_THEME = process.env.APPLY_THEME;

const THEME = {
  name: 'MizanAI Vivid',
  headFontFace: 'Calibri',
  bodyFontFace: 'Calibri',
  colors: {
    dk1: '0F172A', lt1: 'FFFFFF', dk2: '0B2530', lt2: 'F3F7F9',
    accent1: '0D9488', accent2: 'F59E0B', accent3: '7C3AED', accent4: 'F43F5E', accent5: '16A34A', accent6: '0EA5E9',
    hlink: '0D9488', folHlink: '7C3AED',
  },
};
const H = {
  teal: '0D9488', tealBright: '2DD4BF', amber: 'F59E0B', amberDeep: 'D97706', violet: '7C3AED', coral: 'F43F5E', green: '16A34A', sky: '0EA5E9',
  ink: '0F172A', body: '334155', muted: '64748B', line: 'E2E8F0', dark: '0B2530', dark2: '12384A',
  tealTint: 'E6F6F4', amberTint: 'FEF3DC', violetTint: 'F1EBFE', coralTint: 'FFE8EC', skyTint: 'E2F4FC', greenTint: 'E5F6EA', grayTint: 'F4F6F9',
};

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE';
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = 'MizanAI UAE — Pitch Deck';
pres.author = 'Team side_quest (Hack After Hours 2026)';
const C = pres.SchemeColor;
const MX = 0.75, CW = 11.83, TOP = 2.05;

// ---------------------------------------------------------------- layouts
pres.defineSlideMaster({
  title: 'MZ_TITLE',
  background: { color: H.dark },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: MX, y: 2.35, w: 6.9, h: 1.3, fontSize: 64, bold: true, color: C.background1, valign: 'top', align: 'left', margin: 0 }, text: '' } },
    { placeholder: { options: { name: 'body', type: 'body', x: MX, y: 4.3, w: 6.5, h: 1.2, fontSize: 22, color: C.background1, valign: 'top', align: 'left', margin: 0 }, text: '' } },
  ],
});
pres.defineSlideMaster({
  title: 'MZ_CONTENT',
  background: { color: 'FFFFFF' },
  margin: [0.5, 0.75, 0.6, 0.75],
  objects: [
    { placeholder: { options: { name: 'kicker', type: 'body', x: MX, y: 0.5, w: 9, h: 0.3, fontSize: 12, bold: true, color: C.accent1, charSpacing: 2, margin: 0, valign: 'top', align: 'left' }, text: '' } },
    { placeholder: { options: { name: 'title', type: 'title', x: MX, y: 0.85, w: 11.4, h: 0.9, fontSize: 36, bold: true, color: C.text1, valign: 'top', align: 'left', margin: 0 }, text: '' } },
    { text: { text: 'MizanAI UAE · independent prototype, not affiliated with MoHRE', options: { x: MX, y: 7.02, w: 6, h: 0.28, fontSize: 10, color: H.muted, margin: 0 } } },
  ],
  slideNumber: { x: 12.08, y: 7.02, w: 0.5, h: 0.28, fontSize: 10, color: H.muted, align: 'right' },
});
pres.defineSlideMaster({
  title: 'MZ_CLOSE',
  background: { color: H.dark },
  objects: [
    { placeholder: { options: { name: 'kicker', type: 'body', x: MX, y: 0.5, w: 9, h: 0.3, fontSize: 12, bold: true, color: '2DD4BF', charSpacing: 2, margin: 0, valign: 'top', align: 'left' }, text: '' } },
    { placeholder: { options: { name: 'title', type: 'title', x: MX, y: 0.85, w: 10.5, h: 0.9, fontSize: 40, bold: true, color: C.background1, valign: 'top', align: 'left', margin: 0 }, text: '' } },
  ],
});

// ---------------------------------------------------------------- helpers
let uid = 0;
const A = (order, effect = 'fade') => `a${String(order).padStart(2, '0')}_${effect}_${uid++}`;
const shadow = () => ({ type: 'outer', color: '0F172A', opacity: 0.12, blur: 8, offset: 2, angle: 90 });
function card(slide, x, y, w, h, o = {}) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, {
    x, y, w, h, rectRadius: o.r ?? 0.14, fill: { color: o.fill ?? 'FFFFFF' }, line: { color: o.line ?? o.fill ?? H.line, width: 1 },
    shadow: o.noShadow ? undefined : shadow(), objectName: o.anim ?? `card_${uid++}`,
  });
}
const txt = (slide, text, o = {}) => {
  const { anim, ...rest } = o;
  slide.addText(text, { isTextBox: true, margin: 0, valign: 'top', fontSize: 16, color: C.text2, objectName: anim ?? `text_${uid++}`, ...rest });
};
const circle = (slide, x, y, d, color, o = {}) =>
  slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color, transparency: o.transparency ?? 0 }, line: { color, transparency: o.transparency ?? 0 }, objectName: o.anim ?? `deco_${uid++}` });
/** coloured circle with a glyph / number inside */
function icon(slide, x, y, d, color, glyph, anim, size) {
  circle(slide, x, y, d, color, { anim });
  txt(slide, glyph, { x, y, w: d, h: d, fontSize: size ?? Math.round(d * 30), bold: true, color: 'FFFFFF', align: 'center', valign: 'middle', anim, fontFace: /[☀-➿\u{1F300}-\u{1FAFF}]/u.test(glyph) ? 'Segoe UI Emoji' : undefined });
}
const shot = (slide, file, x, y, w, h, anim) => {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x - 0.06, y: y - 0.06, w: w + 0.12, h: h + 0.12, rectRadius: 0.08, fill: { color: 'FFFFFF' }, line: { color: H.line }, shadow: shadow(), objectName: anim });
  slide.addImage({ path: IMG(file), x, y, w, h, objectName: anim, altText: 'App screenshot' });
};
/** soft decorative blobs in the corners (not animated) */
function deco(slide, c1, c2) {
  circle(slide, 11.9, -1.6, 3.0, c1, { transparency: 82 });
  circle(slide, 12.7, 1.05, 1.0, c2, { transparency: 70 });
}
const content = (section, kicker, title, c1, c2) => {
  const s = pres.addSlide({ masterName: 'MZ_CONTENT', sectionTitle: section });
  deco(s, c1, c2);
  s.addText(kicker.toUpperCase(), { placeholder: 'kicker' });
  s.addText(title, { placeholder: 'title' });
  return s;
};
const sup = (t) => ({ text: t, options: { superscript: true, fontSize: 11 } });
const bullets = (items, o = {}) => items.map((t, i) => ({ text: t, options: { bullet: true, breakLine: i < items.length - 1, ...o } }));

// ================================================================ 1. INTRO (dark)
pres.addSection({ title: 'Intro' });
{
  const s = pres.addSlide({ masterName: 'MZ_TITLE', sectionTitle: 'Intro' });
  circle(s, 9.2, 4.6, 5.4, H.teal, { transparency: 55 });
  circle(s, 11.6, -1.1, 3.0, H.violet, { transparency: 55 });
  circle(s, -1.3, 6.85, 1.9, H.amber, { transparency: 60 });
  txt(s, 'HACK AFTER HOURS 2026 · TRACK 04 · FUTURE OF WORK', { x: MX, y: 1.9, w: 6.9, h: 0.3, fontSize: 12, bold: true, color: H.tealBright, charSpacing: 2, anim: A(1, 'fade') });
  s.addText([{ text: 'Mizan', options: { color: 'FFFFFF' } }, { text: 'AI', options: { color: H.tealBright } }, { text: ' UAE', options: { color: 'FBBF24', fontSize: 32 } }], { placeholder: 'title' });
  txt(s, 'ميزان = “balance” in Arabic', { x: MX, y: 3.6, w: 6.5, h: 0.45, fontSize: 18, color: 'A5B4C3', anim: A(2, 'fade') });
  s.addText([{ text: 'An AI copilot that helps labour-dispute mediators ' }, { text: 'read, calculate and propose settlements', options: { bold: true } }, { text: ' — ' }, { text: 'a human makes every decision.', options: { bold: true, color: H.tealBright } }], { placeholder: 'body' });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: MX, y: 5.75, w: 4.9, h: 0.5, rectRadius: 0.25, fill: { color: H.tealBright }, line: { color: H.tealBright }, objectName: A(4, 'zoom') });
  txt(s, '▶  Live demo: rithikhc.github.io/hah26-side_quest', { x: MX, y: 5.75, w: 4.9, h: 0.5, fontSize: 14, bold: true, color: H.dark, align: 'center', valign: 'middle', anim: A(4, 'zoom') });
  txt(s, 'Independent student prototype, designed for MoHRE’s process — not affiliated with MoHRE.', { x: MX, y: 6.45, w: 6.5, h: 0.45, fontSize: 12, color: 'A5B4C3', italic: true, anim: A(5, 'fade') });
  shot(s, 'docs/screenshots/06-decide.png', 7.9, 1.9, 4.7, 2.94, A(3, 'fly'));
  s.addNotes('MizanAI — mizan means balance. An internal tool for MoHRE conciliation specialists: it reads complaints, calculates entitlements, predicts what both sides accept and proposes options. A human decides. Independent student team, not affiliated with MoHRE.');
}

// ================================================================ 2. PROBLEM
pres.addSection({ title: 'Problem & solution' });
{
  const s = content('Problem & solution', '01 · Problem', 'About 1,000 disputes a day, 14 days each', H.teal, H.amber);
  const stats = [
    { big: '185,793', fill: H.teal, body: [{ text: 'disputes settled by MoHRE, Jan–Jun 2026 ' }, sup('[1]')] },
    { big: '≈ 1,026', fill: H.amberDeep, body: [{ text: 'per day on average (185,793 ÷ 181 days)' }] },
    { big: '14 days', fill: H.violet, body: [{ text: 'legal window to settle each one (Art. 54) ' }, sup('[2]')] },
  ];
  stats.forEach((st, i) => {
    const x = MX + i * (3.75 + 0.29), a = A(1 + i, 'fly');
    card(s, x, TOP, 3.75, 1.75, { fill: st.fill, anim: a });
    txt(s, st.big, { x: x + 0.3, y: TOP + 0.2, w: 3.2, h: 0.75, fontSize: 42, bold: true, color: 'FFFFFF', anim: a });
    txt(s, st.body, { x: x + 0.3, y: TOP + 1.0, w: 3.2, h: 0.7, fontSize: 15, color: 'FFFFFF', anim: a });
  });
  txt(s, 'For every complaint, a specialist must:', { x: MX, y: 4.1, w: CW, h: 0.4, fontSize: 18, bold: true, color: C.text1, anim: A(4, 'fade') });
  const steps = [['📄', 'read it', H.sky], ['🔎', 'check the contract and payroll', H.violet], ['🧮', 'calculate what is owed', H.amberDeep], ['🤝', 'find a deal both sides accept', H.teal]];
  steps.forEach(([g, t, col], i) => {
    const x = MX + i * 2.99, a = A(5 + i, 'zoom');
    icon(s, x, 4.6, 0.58, col, g, a, 20);
    txt(s, t, { x: x + 0.7, y: 4.62, w: 2.2, h: 0.6, fontSize: 15, valign: 'middle', anim: a });
  });
  const w = A(9, 'wipe');
  card(s, MX, 5.5, CW, 0.95, { fill: H.dark, noShadow: true, anim: w });
  txt(s, [{ text: 'Why now: ', options: { bold: true, color: H.tealBright } }, { text: 'MoHRE is asking the public if AI should calculate entitlements and propose settlements reviewed by specialists ', options: { color: 'FFFFFF' } }, { text: '[3]', options: { superscript: true, fontSize: 11, color: 'FFFFFF' } }],
    { x: MX + 0.3, y: 5.75, w: CW - 0.6, h: 0.5, fontSize: 16, anim: w });
  s.addNotes('Cited figures. About a thousand disputes a day, each with a 14-day legal window. For every complaint a specialist reads it, checks the contract and payroll, calculates what is owed and finds a deal. MoHRE itself is consulting on AI that calculates and proposes settlements, with humans reviewing.');
}

// ================================================================ 3. SOLUTION + INNOVATION
{
  const s = content('Problem & solution', '02 · Solution & innovation', 'A copilot inside MoHRE — the human decides', H.violet, H.teal);
  const steps = [
    ['👷', 'Worker', 'Complains to MoHRE, as today', H.sky, H.skyTint],
    ['🤖', 'MizanAI', 'Reads, checks records, calculates, drafts 3 options', H.violet, H.violetTint],
    ['🧑‍⚖️', 'Mediator', 'Reviews and approves', H.amberDeep, H.amberTint],
    ['✅', 'Outcome', 'Signed settlement — or a ready case file', H.teal, H.tealTint],
  ];
  const w = 2.6, gap = 0.47, sh = 1.6;
  steps.forEach(([g, head, body, col, fill], i) => {
    const x = MX + i * (w + gap), a = A(1 + i * 2, 'fly');
    card(s, x, TOP, w, sh, { fill, line: col, anim: a });
    icon(s, x + 0.2, TOP + 0.18, 0.5, col, g, a, 17);
    txt(s, head, { x: x + 0.8, y: TOP + 0.22, w: w - 0.95, h: 0.42, fontSize: 19, bold: true, color: col, anim: a });
    txt(s, body, { x: x + 0.22, y: TOP + 0.8, w: w - 0.44, h: 0.75, fontSize: 14, anim: a });
    if (i < 3) s.addShape(pres.shapes.LINE, { x: x + w + 0.07, y: TOP + sh / 2, w: gap - 0.14, h: 0, line: { color: col, width: 2.5, endArrowType: 'triangle' }, objectName: A(2 + i * 2, 'wipe') });
  });
  const hdr = (t) => ({ text: t, options: { bold: true, color: 'FFFFFF', fontSize: 13, fill: { color: t.startsWith('TODAY') ? '64748B' : H.teal } } });
  const rows = [
    ['Complaints read by hand', 'AI tags claims in English & Arabic'],
    ['Calculations vary by person', 'One tested engine, every line cites the law'],
    ['Deals based on gut feel', '3 options ranked by likely acceptance'],
    ['Hard to trace decisions', 'Every step logged and sealed'],
  ];
  s.addTable([[hdr('TODAY*'), hdr('WITH MIZANAI')], ...rows.map(([a, b], i) => [{ text: a, options: { fill: { color: i % 2 ? 'FFFFFF' : H.grayTint } } }, { text: b, options: { bold: true, color: H.teal, fill: { color: i % 2 ? 'FFFFFF' : H.tealTint } } }])],
    { x: MX, y: 3.95, w: 7.3, colW: [3.1, 4.2], fontSize: 14, color: C.text2, border: { type: 'solid', pt: 0.75, color: H.line }, rowH: 0.48, margin: 0.08 });
  txt(s, '* Based on public info and MoHRE’s own consultation.', { x: MX, y: 6.45, w: 7.3, h: 0.3, fontSize: 10, color: H.muted, italic: true });
  const rx = 8.4, rw = MX + CW - rx, a = A(10, 'fly');
  card(s, rx, 3.95, rw, 2.75, { fill: H.violet, anim: a });
  txt(s, '✨ What is new', { x: rx + 0.25, y: 4.1, w: rw - 0.5, h: 0.4, fontSize: 18, bold: true, color: 'FFFFFF', anim: a });
  txt(s, bullets(['Worker & employer acceptance predicted separately', 'No AI in the money maths', 'Unpaid wages never discounted', 'Human sign-off + audit trail']), { x: rx + 0.25, y: 4.58, w: rw - 0.5, h: 2.05, fontSize: 14, color: 'FFFFFF', paraSpaceAfter: 5, anim: a });
  s.addNotes('Workers still complain to MoHRE. MizanAI sits inside MoHRE and prepares each case; the mediator decides. Compared with today it reads, checks, calculates consistently and ranks options — and what is new is the two-sided prediction, no AI in the maths, wage protection and human sign-off.');
}

// ================================================================ 4. DEMO
pres.addSection({ title: 'Demo' });
{
  const s = content('Demo', '03 · Demo', 'From complaint to signed settlement in four steps', H.amber, H.coral);
  const w = 2.8, h = 1.75, gap = 0.21;
  const cols = [H.sky, H.violet, H.amberDeep, H.teal];
  const shots = [['docs/screenshots/02-intake.png', 'AI reads the complaint', 'Claims tagged, facts checked against records'], ['docs/screenshots/03-entitlements.png', 'Engine calculates', 'AED 39,226, each line cites the law'], ['docs/screenshots/06-decide.png', 'Mediator decides', 'AI suggests option B*; human approves'], ['docs/screenshots/07-settlement-simple.png', 'Settlement', 'Plain summary + bilingual agreement']];
  shots.forEach(([f, head, body], i) => {
    const x = MX + i * (w + gap), a = A(1 + i, 'zoom');
    shot(s, f, x, TOP + 0.2, w, h, a);
    icon(s, x - 0.15, TOP + 0.02, 0.5, cols[i], String(i + 1), a, 17);
    txt(s, head, { x, y: TOP + h + 0.4, w, h: 0.4, fontSize: 16, bold: true, color: cols[i], anim: a });
    txt(s, body, { x, y: TOP + h + 0.82, w, h: 0.7, fontSize: 14, anim: a });
  });
  const b = A(5, 'wipe');
  card(s, MX, 5.6, CW, 0.75, { fill: H.amberTint, line: 'FCD34D', noShadow: true, anim: b });
  txt(s, [{ text: '▶  Watch: ', options: { bold: true, color: H.amberDeep } }, { text: '2-minute captioned walkthrough (demo/MizanAI_Demo.mp4) · try it live at rithikhc.github.io/hah26-side_quest' }], { x: MX + 0.3, y: 5.82, w: CW - 0.6, h: 0.4, fontSize: 15, anim: b });
  txt(s, '* Fictional case; acceptance estimates come from a model trained on synthetic data.', { x: MX, y: 6.55, w: CW, h: 0.3, fontSize: 10, color: H.muted, italic: true });
  s.addNotes('Play the video here, or walk through these four steps live. Fictional case Arjun Menon: AI reads, the engine calculates AED 39,226, the mediator approves option B, and the outputs are a plain summary and a formal agreement.');
}

// ================================================================ 5. AI + TESTING
pres.addSection({ title: 'AI & testing' });
{
  const s = content('AI & testing', '04 · AI / data & how we tested it', 'Three AI parts, one rule-based core', H.sky, H.violet);
  const lw = 5.6;
  const parts = [['🔍', 'Complaint classifier', 'Tags 7 claim types (EN + AR)', H.violet], ['🤝', 'Settlement model', 'Predicts if each side accepts', H.coral], ['💳', 'Payroll check + similar cases', 'Finds missed salary, past cases', H.sky], ['⚖️', 'Legal engine — no AI', 'Every AED from tested rules', H.teal]];
  parts.forEach(([g, h, b, col], i) => {
    const y = TOP + i * 1.12, a = A(1 + i, 'fly');
    card(s, MX, y, lw, 0.95, { anim: a, line: i === 3 ? H.teal : H.line });
    icon(s, MX + 0.2, y + 0.17, 0.62, col, g, a, 20);
    txt(s, h, { x: MX + 1.0, y: y + 0.13, w: lw - 1.2, h: 0.38, fontSize: 17, bold: true, color: col, anim: a });
    txt(s, b, { x: MX + 1.0, y: y + 0.52, w: lw - 1.2, h: 0.35, fontSize: 14, anim: a });
  });
  const rx = MX + lw + 0.45, rw = CW - lw - 0.45, d = A(5, 'fade');
  card(s, rx, TOP, rw, 0.85, { fill: H.grayTint, noShadow: true, anim: d });
  txt(s, [{ text: '🗂️ Data: ', options: { bold: true, color: C.text1 } }, { text: 'our own synthetic datasets — 6,000 dispute outcomes and 3,500 complaints — because real files are confidential.' }], { x: rx + 0.2, y: TOP + 0.1, w: rw - 0.4, h: 0.7, fontSize: 14, anim: d });
  const stats = [['0.814', H.teal, 'Settlement AUC'], ['73.4%', H.green, 'Accuracy (rule: 56.8%)'], ['0.797', H.violet, 'Classifier F1'], ['20 / 20', H.amberDeep, 'Legal unit tests']];
  const sw = (rw - 0.25) / 2, sh = 1.25;
  stats.forEach(([big, col, l], i) => {
    const x = rx + (i % 2) * (sw + 0.25), y = TOP + 1.05 + Math.floor(i / 2) * (sh + 0.2), a = A(6 + i, 'zoom');
    card(s, x, y, sw, sh, { fill: col, anim: a });
    txt(s, big, { x: x + 0.22, y: y + 0.12, w: sw - 0.44, h: 0.6, fontSize: 32, bold: true, color: 'FFFFFF', anim: a });
    txt(s, l, { x: x + 0.22, y: y + 0.77, w: sw - 0.44, h: 0.4, fontSize: 13, bold: true, color: 'FFFFFF', anim: a });
  });
  txt(s, 'Tested on held-out synthetic data. Real accuracy must be re-measured in a pilot.', { x: rx, y: TOP + 3.9, w: rw, h: 0.6, fontSize: 13, color: H.muted, anim: A(10, 'fade') });
  s.addNotes('Three AI parts: classifier, two-sided settlement model, payroll check plus similar-case search. The money is calculated by rules, not AI. We trained the models ourselves on synthetic data and tested on held-out sets; the legal engine has 20 passing unit tests.');
}

// ================================================================ 6. IMPACT + FEASIBILITY
pres.addSection({ title: 'Impact & business' });
{
  const s = content('Impact & business', '05 · Impact & feasibility', 'Who benefits, and can it work?', H.green, H.sky);
  const who = [['👷', 'Workers', 'Faster deals, wages protected, clear summary', H.teal, H.tealTint], ['🧑‍💼', 'Mediators', 'Less reading and maths', H.amberDeep, H.amberTint], ['🏛️', 'MoHRE', 'Consistent, auditable decisions', H.violet, H.violetTint], ['🏢', 'Employers', 'Clear, law-cited figures', H.sky, H.skyTint]];
  const w = 2.75;
  who.forEach(([g, h, b, col, fill], i) => {
    const x = MX + i * (w + 0.277), a = A(1 + i, 'fly');
    card(s, x, TOP, w, 1.6, { fill, line: col, anim: a });
    icon(s, x + 0.2, TOP + 0.2, 0.55, col, g, a, 18);
    txt(s, h, { x: x + 0.85, y: TOP + 0.27, w: w - 1.0, h: 0.42, fontSize: 19, bold: true, color: col, anim: a });
    txt(s, b, { x: x + 0.22, y: TOP + 0.88, w: w - 0.44, h: 0.65, fontSize: 14, anim: a });
  });
  const y2 = 3.95, cw = 5.76;
  const blocks = [['✓', 'Feasible today', H.green, H.greenTint, ['Working app, live online', 'AI runs in the browser — no servers, no paid AI', '20/20 legal unit tests pass', 'Human approval on every settlement']], ['?', 'Still to prove', H.amberDeep, H.amberTint, ['Legal review by MoHRE', 'Retraining on real, anonymised data', 'Minutes saved per case (not measured yet)', 'Arabic accuracy on real complaints']]];
  blocks.forEach(([g, head, col, fill, items], i) => {
    const x = MX + i * (cw + 0.31), a = A(5 + i, 'fly');
    card(s, x, y2, cw, 2.7, { fill, line: col, anim: a });
    icon(s, x + 0.25, y2 + 0.22, 0.55, col, g, a, 20);
    txt(s, head, { x: x + 0.95, y: y2 + 0.28, w: cw - 1.2, h: 0.45, fontSize: 20, bold: true, color: col, anim: a });
    txt(s, bullets(items), { x: x + 0.3, y: y2 + 0.95, w: cw - 0.6, h: 1.65, fontSize: 15, paraSpaceAfter: 4, anim: a });
  });
  s.addNotes('Impact for all four groups. It is technically feasible today. What is left is validation — legal review, real data, and measuring time saved. We do not quote impact numbers we have not measured.');
}

// ================================================================ 7. IMPLEMENTATION + BUSINESS MODEL
{
  const s = content('Impact & business', '06 · Implementation & business model', 'How it reaches the real world', H.violet, H.amber);
  const phases = [['Validate', 'Legal review of every rule', H.sky], ['Shadow pilot', 'Runs beside specialists, no effect on outcomes', H.violet], ['Integrate', 'Complaint system, WPS, UAE Pass, UAE hosting', H.amberDeep], ['Scale', 'All centres + worker self-check', H.teal]];
  const w = 2.75;
  s.addShape(pres.shapes.LINE, { x: MX + 0.3, y: TOP + 0.3, w: CW - 0.6, h: 0, line: { color: 'CBD5E1', width: 3, dashType: 'dash' }, objectName: A(1, 'wipe') });
  phases.forEach(([head, body, col], i) => {
    const x = MX + i * (w + 0.277), a = A(2 + i, 'zoom');
    icon(s, x, TOP + 0.02, 0.58, col, String(i + 1), a, 18);
    txt(s, head, { x, y: TOP + 0.75, w, h: 0.4, fontSize: 18, bold: true, color: col, anim: a });
    txt(s, body, { x, y: TOP + 1.15, w: w - 0.1, h: 0.75, fontSize: 14, anim: a });
  });
  const items = [['MAIN · B2G', H.teal, '🏛️  Government licence', 'Annual licence for MoHRE: setup, integration, training, support'], ['ADD-ON · B2B', H.amberDeep, '🏢  Employer check', 'Paid check of final settlements before disputes'], ['FREE', H.violet, '👷  Workers', '“What am I owed?” self-check in plain language']];
  const cw = 3.75;
  items.forEach(([tag, col, head, body], i) => {
    const x = MX + i * (cw + 0.29), y = 4.1, a = A(6 + i, 'fly');
    card(s, x, y, cw, 1.95, { anim: a, line: col });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.25, y: y + 0.22, w: 1.55, h: 0.32, rectRadius: 0.16, fill: { color: col }, line: { color: col }, objectName: a });
    txt(s, tag, { x: x + 0.25, y: y + 0.22, w: 1.55, h: 0.32, fontSize: 10, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle', anim: a });
    txt(s, head, { x: x + 0.25, y: y + 0.66, w: cw - 0.5, h: 0.42, fontSize: 18, bold: true, color: C.text1, anim: a });
    txt(s, body, { x: x + 0.25, y: y + 1.1, w: cw - 0.5, h: 0.75, fontSize: 14, anim: a });
  });
  txt(s, 'We are not linked with MoHRE today — the route in is their AI consultation and a pilot proposal. Pricing will be set after the pilot; low running costs because AI runs in the browser.',
    { x: MX, y: 6.25, w: CW, h: 0.6, fontSize: 12, color: H.muted, anim: A(9, 'fade') });
  s.addNotes('Four phases, with a safe shadow pilot where MizanAI runs beside real specialists without affecting outcomes. Business model: an annual government licence, a paid employer check as an add-on, and free for workers. No invented prices — set after the pilot.');
}

// ================================================================ 8. THANK YOU (dark)
pres.addSection({ title: 'Close' });
{
  const s = pres.addSlide({ masterName: 'MZ_CLOSE', sectionTitle: 'Close' });
  circle(s, 10.4, -1.6, 4.2, H.teal, { transparency: 60 });
  circle(s, -2.2, 6.6, 2.6, H.violet, { transparency: 60 });
  s.addText('THANK YOU · شكراً', { placeholder: 'kicker' });
  s.addText([{ text: 'AI proposes. ' }, { text: 'Humans decide.', options: { color: H.tealBright } }], { placeholder: 'title' });
  const lw = 5.75;
  txt(s, [{ text: 'Live demo: ', options: { color: 'A5B4C3' } }, { text: 'rithikhc.github.io/hah26-side_quest', options: { bold: true, color: 'FFFFFF', breakLine: true } }, { text: 'Code & video: ', options: { color: 'A5B4C3' } }, { text: 'github.com/RithikhC/hah26-side_quest', options: { color: 'FFFFFF' } }], { x: MX, y: 1.85, w: lw, h: 0.6, fontSize: 14, anim: A(1, 'fade') });
  const team = [['RC', 'Rithikh Chandran', 'Team lead · product & pitch', H.teal], ['TR', 'Tejaswini Rammohan', 'ML & data', H.violet], ['CA', 'Chrislyn Ann', 'Frontend & UX', H.amberDeep], ['HF', 'Hania Faizal', 'Legal research & testing', H.coral]];
  team.forEach(([ini, n, r, col], i) => {
    const x = MX + (i % 2) * 2.95, y = 2.7 + Math.floor(i / 2) * 0.88, a = A(2 + i, 'zoom');
    card(s, x, y, 2.8, 0.74, { fill: H.dark2, line: '24506A', noShadow: true, anim: a });
    icon(s, x + 0.12, y + 0.12, 0.5, col, ini, a, 13);
    txt(s, [{ text: n, options: { bold: true, color: 'FFFFFF', breakLine: true } }, { text: r, options: { color: 'A5B4C3', fontSize: 11 } }], { x: x + 0.72, y: y + 0.1, w: 2.0, h: 0.58, fontSize: 13, anim: a });
  });
  txt(s, bullets(['Datasets: our own synthetic data — 6,000 dispute outcomes, 3,500 complaints (EN + AR)', 'Models trained by us from scratch; no pretrained models or LLM in the app']), { x: MX, y: 4.65, w: lw, h: 1.2, fontSize: 12, color: 'DCE6EE', paraSpaceAfter: 4, anim: A(6, 'fade') });
  txt(s, 'Independent student prototype · demo people and companies are fictional · not affiliated with MoHRE.', { x: MX, y: 6.25, w: lw, h: 0.5, fontSize: 11, color: 'A5B4C3', italic: true, anim: A(6, 'fade') });
  const rx = 6.85, rw = MX + CW - rx, p = A(7, 'fly');
  card(s, rx, 1.8, rw, 4.95, { fill: 'FFFFFF', noShadow: true, anim: p });
  txt(s, 'REFERENCES', { x: rx + 0.3, y: 2.0, w: rw - 0.6, h: 0.25, fontSize: 11, bold: true, color: H.teal, charSpacing: 1, anim: p });
  const refs = [['Gulf News / Emirates 24|7', 'MoHRE settled 185,793 disputes (98.6%) in H1 2026'], ['u.ae', 'Resolving labour disputes — 14-day window, AED 50k decisions'], ['Gulf News · MoHRE eConsultation', 'UAE seeks public feedback on AI for labour complaints'], ['Clyde & Co', 'Decree-Law 9/2024 amendments to Art. 54'], ['UAE Government portal', 'End-of-service gratuity rules'], ['Federal Decree-Law No. 33 of 2021', 'UAE Labour Law'], ['Our data', 'data/ and ml/metrics.json in the repo']];
  txt(s, refs.map(([a, b], i) => [{ text: `${i + 1}. `, options: { color: H.muted } }, { text: a, options: { bold: true, color: H.ink } }, { text: ` — ${b}`, options: { breakLine: i < refs.length - 1 } }]).flat(), { x: rx + 0.3, y: 2.35, w: rw - 0.6, h: 3.6, fontSize: 12, paraSpaceAfter: 6, anim: p });
  txt(s, 'Full links: README §6 and the “Sources & numbers” page in the app.', { x: rx + 0.3, y: 6.2, w: rw - 0.6, h: 0.4, fontSize: 11, color: H.muted, anim: p });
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
