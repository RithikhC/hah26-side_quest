/**
 * Builds pitch/MizanAI_Pitch_Deck.pptx (editable PowerPoint) with the same content as pitch/deck.html.
 *   node pitch/build-pptx.cjs
 * Structured deck: theme + layouts + placeholders + sections, speaker notes on every slide.
 */
const path = require('path');
const pptxgen = require('pptxgenjs');

const ROOT = path.resolve(__dirname, '..');
const IMG = (p) => path.join(ROOT, p);
const OUT = path.join(__dirname, 'MizanAI_Pitch_Deck.pptx');
const APPLY_THEME = process.env.APPLY_THEME; // path to the pptx skill's scripts/apply_theme.js (optional)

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
const HEX = { teal: '0D9488', gold: 'B7791F', violet: '7C3AED', red: 'E11D48', green: '16A34A', blue: '2563EB', line: 'E4E8F0', muted: '64748B', text: '0F172A', body: '334155', tealTint: 'E7F5F3', goldTint: 'FBF3E4' };

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.333" x 7.5"
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = 'MizanAI UAE — Pitch Deck';
pres.author = 'Team side_quest (Hack After Hours 2026)';
const C = pres.SchemeColor;

const MX = 0.75, CW = 11.83; // margin & content width

// ---------------------------------------------------------------- layouts
pres.defineSlideMaster({
  title: 'MZ_TITLE',
  background: { color: 'FFFFFF' },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: MX, y: 2.45, w: 6.6, h: 1.3, fontSize: 60, bold: true, color: C.text1, valign: 'top', align: 'left', margin: 0 }, text: '' } },
    { placeholder: { options: { name: 'body', type: 'body', x: MX, y: 4.35, w: 6.4, h: 1.2, fontSize: 22, color: C.text1, valign: 'top', align: 'left', margin: 0 }, text: '' } },
  ],
});
pres.defineSlideMaster({
  title: 'MZ_CONTENT',
  background: { color: 'FFFFFF' },
  margin: [0.5, 0.75, 0.6, 0.75],
  objects: [
    { placeholder: { options: { name: 'kicker', type: 'body', x: MX, y: 0.45, w: CW, h: 0.3, fontSize: 12, bold: true, color: C.accent1, charSpacing: 2, margin: 0, valign: 'top', align: 'left' }, text: '' } },
    { placeholder: { options: { name: 'title', type: 'title', x: MX, y: 0.8, w: CW, h: 1.25, fontSize: 36, bold: true, color: C.text1, valign: 'top', align: 'left', margin: 0 }, text: '' } },
    { text: { text: 'MizanAI UAE', options: { x: MX, y: 7.02, w: 3, h: 0.28, fontSize: 10, color: HEX.muted, margin: 0 } } },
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
const txt = (slide, text, o) => slide.addText(text, { isTextBox: true, margin: 0, valign: 'top', fontSize: 14, color: C.text2, ...o });
const shot = (slide, file, x, y, w, h, name) =>
  slide.addImage({ path: IMG(file), x, y, w, h, objectName: name, altText: name, shadow: shadow(), rounding: false });
const content = (section, kicker, title) => {
  const s = pres.addSlide({ masterName: 'MZ_CONTENT', sectionTitle: section });
  s.addText(kicker.toUpperCase(), { placeholder: 'kicker' });
  s.addText(title, { placeholder: 'title' });
  return s;
};
const sup = (t) => ({ text: t, options: { superscript: true, fontSize: 11 } });

// ================================================================ 1. TITLE
pres.addSection({ title: 'Opening' });
{
  const s = pres.addSlide({ masterName: 'MZ_TITLE', sectionTitle: 'Opening' });
  txt(s, 'HACK AFTER HOURS 2026 · TRACK 04 · FUTURE OF WORK', { x: MX, y: 2.0, w: 6.6, h: 0.3, fontSize: 12, bold: true, color: C.accent1, charSpacing: 2 });
  s.addText([
    { text: 'Mizan', options: { color: C.text1 } },
    { text: 'AI', options: { color: C.accent1 } },
    { text: ' UAE', options: { color: C.accent2, fontSize: 30 } },
  ], { placeholder: 'title' });
  txt(s, 'ميزان · الوساطة العمالية', { x: MX, y: 3.6, w: 6.4, h: 0.5, fontSize: 22, color: HEX.muted, rtlMode: true, align: 'left' });
  s.addText([
    { text: 'The AI copilot that ', options: {} },
    { text: 'calculates, predicts and proposes', options: { bold: true } },
    { text: ' labour-dispute settlements — ', options: {} },
    { text: 'and lets a human decide.', options: { bold: true, color: C.accent1 } },
  ], { placeholder: 'body' });
  txt(s, [
    { text: 'Live demo: ', options: { color: HEX.muted } }, { text: 'rithikhc.github.io/hah26-side_quest', options: { bold: true, color: C.text1, breakLine: true } },
    { text: 'Code: ', options: { color: HEX.muted } }, { text: 'github.com/RithikhC/hah26-side_quest', options: { color: C.text1 } },
  ], { x: MX, y: 5.75, w: 6.4, h: 0.7, fontSize: 14 });
  shot(s, 'docs/screenshots/06-decide.png', 7.75, 1.75, 4.85, 3.03, 'App screenshot: AI-ranked settlement options');
  txt(s, 'The mediator’s decision screen: three AI-ranked options, a human approves.', { x: 7.75, y: 4.95, w: 4.85, h: 0.5, fontSize: 12, color: HEX.muted, italic: true });
  s.addNotes('MizanAI UAE — an AI copilot for MoHRE conciliation specialists. It reads complaints, computes entitlements with a tested legal engine, predicts what both sides will accept and proposes three settlement options. A human mediator makes every decision.');
}

// ================================================================ 2. PROBLEM
pres.addSection({ title: 'Problem & solution' });
{
  const s = content('Problem & solution', '01 · The problem', '185,793 labour disputes settled in six months — each inside a 14-day legal window');
  const stats = [
    { big: '185,793', color: C.accent1, body: [{ text: 'disputes settled by MoHRE, Jan–Jun 2026 — 98.6% of cases; 2,481 went to court ' }, sup('[1][2]')] },
    { big: '≈1,026 / day', color: C.accent2, body: [{ text: 'on average — our arithmetic: 185,793 ÷ 181 days' }] },
    { big: '14 days', color: C.accent3, body: [{ text: 'legal window for MoHRE to attempt an amicable settlement (Art. 54) ' }, sup('[5]')] },
  ];
  stats.forEach((st, i) => {
    const x = MX + i * (3.75 + 0.29);
    card(s, x, 2.3, 3.75, 1.9, { name: `stat ${i + 1}` });
    txt(s, st.big, { x: x + 0.3, y: 2.5, w: 3.2, h: 0.75, fontSize: 40, bold: true, color: st.color, fontFace: THEME.headFontFace });
    txt(s, st.body, { x: x + 0.3, y: 3.3, w: 3.2, h: 0.8, fontSize: 14 });
  });
  card(s, MX, 4.5, CW, 1.35, { fill: HEX.tealTint, line: '9FD8D0', noShadow: true, name: 'why now' });
  txt(s, 'Why now', { x: MX + 0.3, y: 4.65, w: 4, h: 0.35, fontSize: 20, bold: true, color: C.text1 });
  txt(s, [
    { text: 'MoHRE is asking the public whether AI should ' }, { text: 'calculate entitlements automatically', options: { bold: true } },
    { text: ' and ' }, { text: 'propose amicable settlements reviewed by human specialists', options: { bold: true } }, { text: ' ' }, sup('[3][4]'),
    { text: '. MizanAI is a working prototype of exactly that model.' },
  ], { x: MX + 0.3, y: 5.05, w: CW - 0.6, h: 0.7, fontSize: 16 });
  txt(s, [{ text: 'Being honest: ', options: { bold: true } }, { text: 'MoHRE already resolves almost all disputes without court. Our goal is faster, consistent, auditable work inside the 14-day window — not fixing a broken system.' }],
    { x: MX, y: 6.05, w: CW, h: 0.6, fontSize: 14, color: HEX.muted });
  txt(s, '[n] = numbered reference on the final slide', { x: 4.0, y: 7.02, w: 5, h: 0.28, fontSize: 10, color: HEX.muted, align: 'center' });
  s.addNotes('All figures are cited: MoHRE settled 185,793 disputes in H1 2026 (Gulf News, Emirates 24|7). The law gives 14 days for amicable settlement. MoHRE is now consulting the public on AI-calculated entitlements and AI-proposed settlements reviewed by humans. We say upfront that the current system already works well — our value is speed, consistency and auditability.');
}

// ================================================================ 3. SOLUTION
{
  const s = content('Problem & solution', '02 · The solution', 'AI reads, checks the maths and forecasts. A human makes every decision');
  const steps = [
    ['AI', C.accent3, '1 · Intake', 'Classifies EN/AR complaints, extracts facts, reconciles them with contract & WPS records, flags unclaimed rights.'],
    ['ENGINE', C.accent1, '2 · Entitlements', 'Deterministic Decree-Law 33/2021 engine. Every dirham cites its article. ≤ AED 50k → MoHRE, > 50k → court.'],
    ['AI', C.accent3, '3 · Predict', 'Two-sided acceptance model, explained drivers, similar past cases, escalation forecast.'],
    ['HUMAN', C.accent2, '4 · Decide', 'Three ranked options A/B/C. The mediator picks, adjusts, justifies overrides and approves.'],
    ['OUTPUT', C.accent2, '5 · Settle', 'Plain summary for the worker + formal English/Arabic agreement + sealed audit trail.'],
  ];
  const w = 2.21, gap = 0.195;
  steps.forEach(([tag, col, head, body], i) => {
    const x = MX + i * (w + gap);
    card(s, x, 2.2, w, 2.1, { name: `step ${i + 1}` });
    txt(s, tag, { x: x + 0.18, y: 2.35, w: w - 0.36, h: 0.25, fontSize: 11, bold: true, color: col, charSpacing: 1 });
    txt(s, head, { x: x + 0.18, y: 2.63, w: w - 0.36, h: 0.4, fontSize: 17, bold: true, color: C.text1 });
    txt(s, body, { x: x + 0.18, y: 3.05, w: w - 0.36, h: 1.2, fontSize: 12 });
  });
  shot(s, 'pitch/queue-crop.png', MX + 0.3, 4.55, CW - 0.6, (CW - 0.6) * 430 / 2160, 'App screenshot: AI-triaged case queue');
  s.addNotes('Five steps per case. Learned models are used where uncertainty is real — reading complaints and predicting behaviour. Every dirham comes from a deterministic, tested legal engine. Nothing is issued without a named mediator’s approval.');
}

// ================================================================ 4. DEMO intake
pres.addSection({ title: 'Demo' });
{
  const s = content('Demo', '03 · Demo — intake & entitlements', 'From free text to an article-by-article calculation');
  const w = 5.7, h = w / 1.6;
  shot(s, 'docs/screenshots/02-intake.png', MX, 2.05, w, h, 'App screenshot: AI intake');
  shot(s, 'docs/screenshots/03-entitlements.png', MX + w + 0.43, 2.05, w, h, 'App screenshot: entitlement calculation');
  txt(s, [{ text: 'AI intake: ', options: { bold: true, color: C.text1 } }, { text: 'extracted facts (gold) and the words behind each claim tag (violet), checked against the official contract and WPS record.' }], { x: MX, y: 5.8, w, h: 0.9, fontSize: 14 });
  txt(s, [{ text: 'Entitlements: ', options: { bold: true, color: C.text1 } }, { text: 'fictional demo case — AED 39,226 line by line with Art. 22/51/43/29/19 formulas. Earned wages marked Protected.' }], { x: MX + w + 0.43, y: 5.8, w, h: 0.9, fontSize: 14 });
  s.addNotes('Open case MZ-2026-04172 (Arjun Menon). The AI tags claim types and highlights extracted facts; the mediator confirms them. The legal engine then computes each line with its article. The payroll strip shows September half-paid and October missed.');
}

// ================================================================ 5. DEMO decide
{
  const s = content('Demo', '04 · Demo — prediction & the human decision', 'The AI estimates what both sides will accept, and the mediator decides');
  const w = 7.25, h = w / 1.6;
  shot(s, 'docs/screenshots/06-decide.png', MX, 2.1, w, h, 'App screenshot: three ranked settlement options');
  const hdr = (t) => ({ text: t, options: { bold: true, color: HEX.muted, fontSize: 11 } });
  s.addTable([
    [hdr('OPTION (DEMO CASE)'), hdr('PAYOUT AED'), hdr('EST. ACCEPT*')],
    ['A · Full statutory', '39,227', { text: '19%', options: { bold: true, color: C.accent4 } }],
    [{ text: 'B · Fast-track ★', options: { bold: true } }, '33,765', { text: '65%', options: { bold: true, color: C.accent5 } }],
    ['C · Installments', '39,227', { text: '34%', options: { bold: true } }],
  ], { x: 8.4, y: 2.1, w: 4.18, colW: [1.9, 1.18, 1.1], fontSize: 14, color: C.text1, border: { type: 'solid', pt: 0.75, color: HEX.line }, rowH: 0.42, fill: { color: 'FFFFFF' } });
  txt(s, [{ text: 'Option B compromises only on negotiable items — ' }, { text: 'unpaid wages stay at 100%', options: { bold: true, color: C.text1 } }, { text: ', enforced in code and unit-tested.' }], { x: 8.4, y: 4.0, w: 4.18, h: 0.9, fontSize: 14 });
  txt(s, 'The mediator must confirm “this decision is mine”; overriding the AI requires a written reason.', { x: 8.4, y: 4.95, w: 4.18, h: 0.75, fontSize: 14 });
  txt(s, '* Model estimates for a fictional demo case, from a model trained on simulated data — illustrative of the method, not a real-world prediction.', { x: 8.4, y: 5.85, w: 4.18, h: 0.75, fontSize: 10, color: HEX.muted, italic: true });
  s.addNotes('At a full 100% demand the model estimates the worker would accept (99%) but the employer probably not (19%). The AI searches compromise levels and recommends B at AED 33,765 — but unpaid wages are never discounted. The mediator reviews, ticks “this decision is mine” and approves. These probabilities come from a model trained on simulated data.');
}

// ================================================================ 6. DEMO outputs
{
  const s = content('Demo', '05 · Demo — two outputs after human approval', 'Two outputs: a plain summary and a formal agreement');
  const h = 3.6, w1 = h * 1740 / 910, w2 = h * 1010 / 870;
  const x2 = MX + CW - w2;
  txt(s, 'SIMPLE VIEW · FOR THE WORKER', { x: MX, y: 2.05, w: 5, h: 0.3, fontSize: 12, bold: true, color: C.accent1, charSpacing: 1 });
  txt(s, 'FORMAL AGREEMENT · TO SIGN', { x: x2, y: 2.05, w: w2, h: 0.3, fontSize: 12, bold: true, color: C.accent2, charSpacing: 1 });
  shot(s, 'pitch/simple-crop.png', MX, 2.45, w1, h, 'App screenshot: plain-language summary for the worker');
  shot(s, 'pitch/formal-crop.png', x2, 2.45, w2, h, 'App screenshot: formal bilingual settlement agreement');
  txt(s, 'Plain English + Arabic: how much, how it’s paid, what it covers, and “you can say no”.', { x: MX, y: 6.2, w: w1, h: 0.6, fontSize: 14 });
  txt(s, 'Bilingual, ID & establishment fields, “Arabic text prevails” clause, signatures; audit data kept separate.', { x: x2, y: 6.2, w: w2, h: 0.7, fontSize: 13 });
  s.addNotes('Only after approval are outputs generated: a plain-language summary for the worker in English and Arabic, and a formal bilingual agreement with ID fields, an Arabic-prevails clause and signature lines. Every AI suggestion and human action is logged and sealed with SHA-256.');
}

// ================================================================ 7. AI COMPONENT
pres.addSection({ title: 'AI & evidence' });
{
  const s = content('AI & evidence', '06 · AI / data component — central, not cosmetic', 'Four AI components, and one rule that never bends');
  const items = [
    ['PREDICT', C.accent3, 'Two-sided settlement model', 'P(settle) = P(worker accepts) × P(employer accepts) — two logistic models trained jointly. Learns that “more money” helps one side and hurts the other.'],
    ['CLASSIFY', C.accent3, 'Claim-type classifier (EN + AR)', 'TF-IDF uni/bi-grams with Arabic normalisation → one-vs-rest logistic regression, 7 claim types, word-level explanations.'],
    ['DETECT · RECOMMEND', C.accent3, 'WPS anomalies + similar past cases', 'Robust z-score on payroll; the 25 nearest past cases drive the escalation forecast (days and recovery).'],
    ['ZERO AI MATH', C.accent1, 'Deterministic legal engine', 'No model ever outputs an AED figure. Every number is a tested pure function that cites its article.'],
  ];
  const w = 5.76, h = 1.95;
  items.forEach(([tag, col, head, body], i) => {
    const x = MX + (i % 2) * (w + 0.31), y = 2.15 + Math.floor(i / 2) * (h + 0.3);
    card(s, x, y, w, h, { line: i === 3 ? '9FD8D0' : HEX.line, name: head });
    txt(s, tag, { x: x + 0.3, y: y + 0.2, w: w - 0.6, h: 0.25, fontSize: 11, bold: true, color: col, charSpacing: 1 });
    txt(s, head, { x: x + 0.3, y: y + 0.5, w: w - 0.6, h: 0.4, fontSize: 20, bold: true, color: C.text1 });
    txt(s, body, { x: x + 0.3, y: y + 0.95, w: w - 0.6, h: 0.9, fontSize: 14 });
  });
  txt(s, 'All inference runs in the browser — no complaint text leaves the device, no API keys.', { x: MX, y: 6.65, w: CW, h: 0.3, fontSize: 12, color: HEX.muted });
  s.addNotes('The AI is central: the classifier routes every complaint, the two-sided model ranks every option, and precedent search grounds the forecast. The one rule that never bends: the money maths is never done by a model.');
}

// ================================================================ 8. RESULTS
{
  const s = content('AI & evidence', '07 · How we tested it', 'Measured on held-out synthetic data, against baselines');
  const stats = [['0.814', C.accent1, 'Settlement AUC', 'single LR: 0.723'], ['73.4%', C.accent5, 'Settlement accuracy', 'rule-of-thumb 56.8%'], ['0.797', C.accent3, 'Claim micro-F1', 'on unseen wordings'], ['20 / 20', C.accent2, 'Legal unit tests', 'hand-calculated cases']];
  const w = 2.73;
  stats.forEach(([big, col, l1, l2], i) => {
    const x = MX + i * (w + 0.3);
    card(s, x, 2.15, w, 1.55, { name: l1 });
    txt(s, big, { x: x + 0.25, y: 2.27, w: w - 0.5, h: 0.65, fontSize: 36, bold: true, color: col });
    txt(s, [{ text: l1, options: { bold: true, color: C.text1, breakLine: true } }, { text: l2, options: { color: HEX.muted } }], { x: x + 0.25, y: 2.95, w: w - 0.5, h: 0.65, fontSize: 13 });
  });
  card(s, MX, 3.95, 5.6, 2.85, { name: 'accuracy chart card' });
  s.addChart(pres.charts.BAR, [{ name: 'Accuracy', labels: ['MizanAI model', 'Rule: offers ≥ 90% settle', 'Always majority'], values: [73.4, 56.8, 54.8] }], {
    x: MX + 0.15, y: 4.05, w: 5.3, h: 2.65, barDir: 'bar', chartColors: ['0D9488', '94A3B8', '94A3B8'], invertedColors: ['0D9488'],
    showTitle: true, title: 'Accuracy on synthetic test set (%)', titleFontSize: 13, titleColor: '334155', titleFontFace: '+mn-lt',
    showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '0.0', dataLabelFontSize: 11, dataLabelColor: '334155', dataLabelFontFace: '+mn-lt',
    catAxisLabelColor: '334155', catAxisLabelFontSize: 11, catAxisLabelFontFace: '+mn-lt', catAxisOrientation: 'maxMin',
    valAxisHidden: true, valAxisMinVal: 0, valAxisMaxVal: 100, valGridLine: { style: 'none' }, catGridLine: { style: 'none' }, showLegend: false,
    varyColors: true, objectName: 'accuracy chart',
  });
  const rx = MX + 5.9, rw = CW - 5.9;
  card(s, rx, 3.95, rw, 1.25, { name: 'stable across groups' });
  txt(s, 'Stable across groups (synthetic)', { x: rx + 0.3, y: 4.08, w: rw - 0.6, h: 0.35, fontSize: 18, bold: true, color: C.text1 });
  txt(s, 'AUC ≈ 0.81 for salaries < AED 3k, 3–8k and > 8k. Nationality, gender and religion are never features.', { x: rx + 0.3, y: 4.47, w: rw - 0.6, h: 0.65, fontSize: 14 });
  card(s, rx, 5.4, rw, 1.4, { name: 'honest limits' });
  txt(s, 'Honest limits', { x: rx + 0.3, y: 5.5, w: rw - 0.6, h: 0.35, fontSize: 18, bold: true, color: C.text1 });
  txt(s, [{ text: 'Trained on a documented simulator (real files are confidential) ' }, sup('[10]'), { text: '. Proves the pipeline works — not real-world accuracy. Arabic F1 only 0.52. A pilot would start by retraining on anonymised MoHRE data.' }], { x: rx + 0.3, y: 5.88, w: rw - 0.6, h: 0.85, fontSize: 13 });
  s.addNotes('All model metrics are on held-out synthetic data and are labelled that way. The two-sided model beats a single logistic regression (AUC 0.814 vs 0.723) and a rule of thumb. The 20 legal unit tests run on real code. The honest limit: real-world accuracy must be re-measured in a pilot.');
}

// ================================================================ 9. IMPACT
pres.addSection({ title: 'Impact & close' });
{
  const s = content('Impact & close', '08 · Impact & feasibility — what we can and cannot claim', 'We won’t invent impact numbers. Here is what is true today, and what a pilot must prove');
  const w = 5.76, y = 2.25, h = 3.55;
  card(s, MX, y, w, h, { line: '9ED8B0', name: 'verifiable today' });
  txt(s, '✓ Verifiable today', { x: MX + 0.3, y: y + 0.22, w: w - 0.6, h: 0.4, fontSize: 20, bold: true, color: C.accent5 });
  const L1 = ['Every AED line cites its article; formulas follow published rules [5–9]', '20 / 20 legal-engine unit tests pass (npm test)', 'Earned wages can never be discounted — enforced and tested', 'No settlement without a named human approval + audit trail', 'All AI runs in the browser — no complaint text sent to a server'];
  txt(s, L1.map((t, i) => ({ text: t, options: { bullet: true, breakLine: i < L1.length - 1 } })), { x: MX + 0.3, y: y + 0.75, w: w - 0.6, h: h - 0.95, fontSize: 15, paraSpaceAfter: 6 });
  const x2 = MX + w + 0.31;
  card(s, x2, y, w, h, { line: 'E8C98F', name: 'needs a pilot' });
  txt(s, '? Needs a pilot to measure', { x: x2 + 0.3, y: y + 0.22, w: w - 0.6, h: 0.4, fontSize: 20, bold: true, color: C.accent2 });
  const L2 = ['Minutes per case vs. today’s baseline', 'Calculation discrepancies vs. specialists', 'First-proposal acceptance rate', 'Days from complaint to payment', 'Arabic intake accuracy on real complaints'];
  txt(s, L2.map((t, i) => ({ text: t, options: { bullet: true, breakLine: i < L2.length - 1 } })), { x: x2 + 0.3, y: y + 0.75, w: w - 0.6, h: h - 0.95, fontSize: 15, paraSpaceAfter: 6 });
  txt(s, [{ text: 'Feasibility: ', options: { bold: true, color: C.text1 } }, { text: 'a static web app with in-browser models — no paid APIs or servers. Pilot path: one service centre, anonymised historical files, then live WPS & contract-registry integration.' }], { x: MX, y: 6.05, w: CW, h: 0.75, fontSize: 15 });
  s.addNotes('We deliberately do not claim time saved or settlement-rate improvements — we have not measured them. Left: what anyone can verify today. Right: what a pilot with MoHRE must measure against today’s baseline.');
}

// ================================================================ 10. THANK YOU + REFERENCES
{
  const s = content('Impact & close', 'Thank you · شكراً', 'AI proposes. Humans decide.');
  const lw = 5.75;
  txt(s, [{ text: 'Live demo: ', options: { color: HEX.muted } }, { text: 'rithikhc.github.io/hah26-side_quest', options: { bold: true, color: C.text1, breakLine: true } }, { text: 'Code: ', options: { color: HEX.muted } }, { text: 'github.com/RithikhC/hah26-side_quest', options: { color: C.text1 } }],
    { x: MX, y: 1.5, w: lw, h: 0.55, fontSize: 12 });
  const team = [['Rithikh Chandran', 'Team lead · product & pitch'], ['Tejaswini Rammohan', 'ML & data'], ['Chrislyn Ann', 'Frontend & UX'], ['Hania Faizal', 'Legal research & testing']];
  team.forEach(([n, r], i) => {
    const x = MX + (i % 2) * 2.95, y = 2.15 + Math.floor(i / 2) * 0.72;
    card(s, x, y, 2.8, 0.62, { name: n, noShadow: true });
    txt(s, [{ text: n, options: { bold: true, color: C.text1, breakLine: true } }, { text: r, options: { color: HEX.muted, fontSize: 10.5 } }], { x: x + 0.15, y: y + 0.08, w: 2.5, h: 0.5, fontSize: 12.5 });
  });
  txt(s, 'MODELS WE TRAINED & DATA USED', { x: MX, y: 3.72, w: lw, h: 0.25, fontSize: 10.5, bold: true, color: C.accent1, charSpacing: 1 });
  const th = (t) => ({ text: t, options: { bold: true, color: HEX.muted, fontSize: 9.5 } });
  s.addTable([
    [th('MODEL'), th('TRAINED ON'), th('TESTED ON')],
    [{ text: 'Claim classifier — TF-IDF + logistic regression (7 labels, EN/AR)', options: { bold: false } }, '2,630 synthetic complaints', '870 held-out, unseen wordings'],
    ['Two-sided settlement model — 2 logistic regressions, joint max-likelihood (Adam)', '4,800 synthetic cases', '1,200 held-out'],
    ['Precedent search (k-NN, k=25)', { text: 'lookup over 1,500 synthetic cases — no training', options: { colspan: 2 } }],
    ['Rules, not trained', { text: 'labour-law engine · entity extraction · WPS anomaly check', options: { colspan: 2 } }],
  ], { x: MX, y: 4.0, w: lw, colW: [2.85, 1.45, 1.45], fontSize: 10, color: C.text2, border: { type: 'solid', pt: 0.5, color: HEX.line }, margin: 0.04, fill: { color: 'FFFFFF' } });
  txt(s, 'All trained from scratch in TypeScript by us (npm run ml). No pretrained models, no external datasets, no LLM inside the app. Datasets generated by ml/generate.ts [10]. Demo people & companies are fictional; not an official MoHRE system.',
    { x: MX, y: 5.95, w: lw, h: 0.6, fontSize: 10, color: HEX.muted });

  const rx = 6.85, rw = MX + CW - rx;
  txt(s, 'REFERENCES', { x: rx, y: 1.5, w: rw, h: 0.25, fontSize: 10.5, bold: true, color: C.accent1, charSpacing: 1 });
  const refs = [
    ['Gulf News', 'UAE resolves 99% of labour disputes without courts in H1 2026 (gulfnews.com)'],
    ['Emirates 24|7', 'MoHRE resolves 98.6% of UAE labour disputes amicably in H1 2026 (emirates247.com)'],
    ['Gulf News', 'Could AI help resolve your labour complaint faster? UAE seeks public feedback'],
    ['MoHRE eConsultation', 'Labor Complaints (mohre.gov.ae)'],
    ['u.ae', 'Resolving labour disputes — 14-day window, AED 50k MoHRE decisions'],
    ['Clyde & Co', 'Amendments to UAE Labour Law, Arts. 54 & 60 (Decree-Law 9/2024)'],
    ['UAE Government', 'End of service benefits, private sector — gratuity 21/30 days, 2-yr cap'],
    ['u.ae', 'Terminating employment contracts — notice; Art. 47 max 3 months’ wage'],
    ['Federal Decree-Law No. 33 of 2021', 'Arts. 13, 19, 22, 29, 43, 47, 51, 54'],
    ['Our synthetic datasets', 'historical_cases.csv (6,000) · complaints.jsonl (3,500 EN/AR) · ml/metrics.json'],
  ];
  txt(s, refs.map(([a, b], i) => [{ text: `${i + 1}. `, options: { color: HEX.muted } }, { text: a, options: { bold: true, color: C.text1 } }, { text: ` — ${b}`, options: { breakLine: i < refs.length - 1 } }]).flat(),
    { x: rx, y: 1.8, w: rw, h: 2.95, fontSize: 10, paraSpaceAfter: 3 });
  txt(s, 'HOW TO READ OUR NUMBERS', { x: rx, y: 4.45, w: rw, h: 0.25, fontSize: 10.5, bold: true, color: C.accent1, charSpacing: 1 });
  const k = (t, col) => ({ text: t, options: { bold: true, color: col } });
  s.addTable([
    [k('Cited', HEX.green), '185,793 · 2,481 · 98.6% [1–2] · 14 days [5] · AED 50k · 2 yrs [6] · gratuity [7] · 3 months [8]'],
    [k('Derived', HEX.blue), '≈1,026/day = 185,793 ÷ 181 days'],
    [k('Measured', HEX.violet), '20/20 unit tests (real code); AUC 0.814, accuracy 73.4%, F1 0.797 — on synthetic held-out data [10]'],
    [k('Illustrative', HEX.gold), 'Demo-case acceptance (19% / 65% / 34%) and escalation times — from models trained on simulated behaviour'],
  ], { x: rx, y: 4.73, w: rw, colW: [1.0, rw - 1.0], fontSize: 10, color: C.text2, border: { type: 'solid', pt: 0.5, color: HEX.line }, margin: 0.04, fill: { color: 'FFFFFF' } });
  s.addNotes('Thank you. Full links to every reference are in the README (section 6) and on the Sources & numbers page of the app. All models were trained by us from scratch on synthetic data generated by ml/generate.ts.');
}

(async () => {
  await pres.writeFile({ fileName: OUT });
  if (APPLY_THEME) {
    const { applyTheme } = require(APPLY_THEME);
    await applyTheme(OUT, THEME);
  }
  console.log('wrote', OUT);
})();
