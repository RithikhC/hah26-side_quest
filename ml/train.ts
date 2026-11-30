/**
 * Trains and evaluates MizanAI's two learned models, then exports them as JSON for in-browser inference.
 *
 *   1. Claim-type classifier: TF-IDF (uni+bi-grams, EN+AR) -> one-vs-rest logistic regression (multi-label)
 *   2. Settlement-outcome model: engineered features -> L2 logistic regression -> P(both parties accept)
 *
 *   npx tsx ml/train.ts   ->  src/models/*.json  +  ml/metrics.json
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { CLAIM_LABELS, tokenize, vectorize, sigmoid, type TfidfModel } from '../src/ai/text';
import { featureVector, FEATURE_NAMES, type SettlementCase, type Termination } from '../src/ai/features';

mkdirSync('src/models', { recursive: true });
let seed = 7;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296), seed / 4294967296);

// ------------------------------------------------------------------ metrics helpers
function auc(scores: number[], y: number[]) {
  const idx = scores.map((s, i) => [s, y[i]] as const).sort((a, b) => a[0] - b[0]);
  let rankSum = 0, pos = 0;
  idx.forEach(([, yy], r) => { if (yy === 1) { rankSum += r + 1; pos++; } });
  const neg = y.length - pos;
  return (rankSum - (pos * (pos + 1)) / 2) / (pos * neg);
}
const r3 = (x: number) => Math.round(x * 1000) / 1000;

// ================================================================== 1. CLAIM CLASSIFIER
type Doc = { id: string; split: string; lang: string; text: string; labels: string[] };
const docs: Doc[] = readFileSync('data/complaints.jsonl', 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const train = docs.filter((d) => d.split === 'train');
const test = docs.filter((d) => d.split === 'test');

const df = new Map<string, number>();
const trainTok = train.map((d) => tokenize(d.text));
for (const toks of trainTok) for (const t of new Set(toks)) df.set(t, (df.get(t) ?? 0) + 1);
const vocabList = [...df.entries()].filter(([, c]) => c >= 2).map(([t]) => t).sort();
const vocab: Record<string, number> = {};
vocabList.forEach((t, i) => (vocab[t] = i));
const N = train.length;
const idf = vocabList.map((t) => Math.log((1 + N) / (1 + (df.get(t) ?? 0))) + 1);
const tfidf: TfidfModel = { vocab, idf };
const Xtr = trainTok.map((t) => vectorize(t, tfidf));
const Xte = test.map((d) => vectorize(tokenize(d.text), tfidf));
const V = vocabList.length;

const clfWeights: Record<string, { w: number[]; b: number }> = {};
for (const label of CLAIM_LABELS) {
  const y = train.map((d) => (d.labels.includes(label) ? 1 : 0));
  const pos = y.reduce((s: number, v) => s + v, 0);
  const posW = Math.min(4, (y.length - pos) / Math.max(pos, 1)); // class-balance rare claim types
  const w = new Float64Array(V);
  let b = 0;
  const lr = 12.0, lambda = 2e-5;
  for (let epoch = 0; epoch < 700; epoch++) {
    const g = new Float64Array(V);
    let gb = 0;
    for (let i = 0; i < Xtr.length; i++) {
      let z = b;
      for (const [j, v] of Xtr[i]) z += w[j] * v;
      const err = (sigmoid(z) - y[i]) * (y[i] ? posW : 1);
      for (const [j, v] of Xtr[i]) g[j] += err * v;
      gb += err;
    }
    for (let j = 0; j < V; j++) w[j] -= lr * (g[j] / Xtr.length + lambda * w[j]);
    b -= lr * (gb / Xtr.length);
  }
  clfWeights[label] = { w: Array.from(w, (x) => Math.round(x * 1e4) / 1e4), b: r3(b) };
}

function predictDoc(x: Map<number, number>) {
  const out: Record<string, number> = {};
  for (const label of CLAIM_LABELS) {
    let z = clfWeights[label].b;
    for (const [j, v] of x) z += clfWeights[label].w[j] * v;
    out[label] = sigmoid(z);
  }
  return out;
}

const perLabel: Record<string, { precision: number; recall: number; f1: number; support: number }> = {};
let TP = 0, FP = 0, FN = 0, exact = 0;
const byLang: Record<string, { tp: number; fp: number; fn: number }> = { en: { tp: 0, fp: 0, fn: 0 }, ar: { tp: 0, fp: 0, fn: 0 } };
const preds = Xte.map(predictDoc);
for (const label of CLAIM_LABELS) {
  let tp = 0, fp = 0, fn = 0, sup = 0;
  test.forEach((d, i) => {
    const yt = d.labels.includes(label), yp = preds[i][label] >= 0.5;
    if (yt) sup++;
    if (yt && yp) tp++; else if (!yt && yp) fp++; else if (yt && !yp) fn++;
    const L = byLang[d.lang];
    if (yt && yp) L.tp++; else if (!yt && yp) L.fp++; else if (yt && !yp) L.fn++;
  });
  TP += tp; FP += fp; FN += fn;
  const p = tp / (tp + fp || 1), r = tp / (tp + fn || 1);
  perLabel[label] = { precision: r3(p), recall: r3(r), f1: r3((2 * p * r) / (p + r || 1)), support: sup };
}
test.forEach((d, i) => {
  const pl = CLAIM_LABELS.filter((l) => preds[i][l] >= 0.5);
  if (pl.length === d.labels.length && pl.every((l) => d.labels.includes(l))) exact++;
});
const microP = TP / (TP + FP), microR = TP / (TP + FN);
const langF1 = (L: { tp: number; fp: number; fn: number }) => r3((2 * L.tp) / (2 * L.tp + L.fp + L.fn));
const clfMetrics = {
  train_docs: train.length,
  test_docs: test.length,
  vocab_size: V,
  micro_precision: r3(microP),
  micro_recall: r3(microR),
  micro_f1: r3((2 * microP * microR) / (microP + microR)),
  macro_f1: r3(Object.values(perLabel).reduce((s, x) => s + x.f1, 0) / CLAIM_LABELS.length),
  exact_match: r3(exact / test.length),
  f1_english: langF1(byLang.en),
  f1_arabic: langF1(byLang.ar),
  per_label: perLabel,
  note: 'Test set uses phrasing families never seen in training (held-out wording), so scores measure generalisation, not memorisation.',
};
writeFileSync('src/models/claim_classifier.json', JSON.stringify({ vocab, idf: idf.map(r3), weights: clfWeights, labels: CLAIM_LABELS }));
console.log('claim classifier', { micro_f1: clfMetrics.micro_f1, macro_f1: clfMetrics.macro_f1, en: clfMetrics.f1_english, ar: clfMetrics.f1_arabic, V });

// ================================================================== 2. SETTLEMENT MODEL
const lines = readFileSync('data/historical_cases.csv', 'utf8').trim().split('\n');
const head = lines[0].split(',');
const recs = lines.slice(1).map((l) => {
  const v = l.split(',');
  const o: Record<string, string> = {};
  head.forEach((h, i) => (o[h] = v[i]));
  return o;
});
const toCase = (o: Record<string, string>): SettlementCase => ({
  entitlement: +o.entitlement, offerRatio: +o.offer_ratio, installment: +o.installment as 0 | 1, wpsCompliance: +o.wps_compliance,
  monthsUnpaid: +o.months_unpaid, tenureYears: +o.tenure_years, employerCategory: +o.employer_category as 1 | 2 | 3,
  priorDisputes: +o.prior_disputes, termination: o.termination as Termination, daysSinceExit: +o.days_since_exit,
  salaryMonthly: +o.salary_monthly, evidenceScore: +o.evidence_score,
});
// shuffle & split 80/20
const order = recs.map((_, i) => i).sort(() => rand() - 0.5);
const cut = Math.floor(order.length * 0.8);
const trIdx = order.slice(0, cut), teIdx = order.slice(cut);
const Xall = recs.map((o) => featureVector(toCase(o)));
const yall = recs.map((o) => +o.settled);
const F = FEATURE_NAMES.length;
const mean = Array(F).fill(0), std = Array(F).fill(0);
for (const i of trIdx) Xall[i].forEach((v, j) => (mean[j] += v / trIdx.length));
for (const i of trIdx) Xall[i].forEach((v, j) => (std[j] += (v - mean[j]) ** 2 / trIdx.length));
for (let j = 0; j < F; j++) std[j] = Math.sqrt(std[j]) || 1;
const Z = Xall.map((x) => x.map((v, j) => (v - mean[j]) / std[j]));

// ---- (i) baseline: single logistic regression on P(settle)
const w = Array(F).fill(0);
let b = 0;
for (let epoch = 0; epoch < 2000; epoch++) {
  const g = Array(F).fill(0);
  let gb = 0;
  for (const i of trIdx) {
    const p = sigmoid(b + Z[i].reduce((s, v, j) => s + v * w[j], 0));
    const e = p - yall[i];
    for (let j = 0; j < F; j++) g[j] += e * Z[i][j];
    gb += e;
  }
  for (let j = 0; j < F; j++) w[j] -= 0.5 * (g[j] / trIdx.length + 1e-3 * w[j]);
  b -= 0.5 * (gb / trIdx.length);
}
const predictLR = (i: number) => sigmoid(b + Z[i].reduce((s, v, j) => s + v * w[j], 0));

// ---- (ii) MizanAI dual-party model: P(settle) = P(worker accepts) x P(employer accepts)
//      Each side is a logistic regression; trained jointly by maximum likelihood on the observed joint outcome.
//      Initialised with domain priors (worker likes higher offers, employer likes lower) so the two sides are identifiable.
const OFFER = FEATURE_NAMES.indexOf('Offer ratio');
const INST = FEATURE_NAMES.indexOf('Installment plan');
const wW = Array(F).fill(0), wE = Array(F).fill(0);
let bW = 2, bE = 0.5;
wW[OFFER] = 1.5; wE[OFFER] = -1.5; wW[INST] = -0.3; wE[INST] = 0.3;
const mW = Array(F + 1).fill(0), vW = Array(F + 1).fill(0), mE = Array(F + 1).fill(0), vE = Array(F + 1).fill(0);
const lrA = 0.05, b1 = 0.9, b2 = 0.999, l2 = 1e-3;
for (let epoch = 1; epoch <= 1500; epoch++) {
  const gW = Array(F + 1).fill(0), gE = Array(F + 1).fill(0);
  for (const i of trIdx) {
    const a = sigmoid(bW + Z[i].reduce((s, v, j) => s + v * wW[j], 0));
    const e = sigmoid(bE + Z[i].reduce((s, v, j) => s + v * wE[j], 0));
    const p = Math.min(Math.max(a * e, 1e-6), 1 - 1e-6);
    const dLdp = (p - yall[i]) / (p * (1 - p));
    const dA = dLdp * e * a * (1 - a), dE = dLdp * a * e * (1 - e);
    for (let j = 0; j < F; j++) { gW[j] += dA * Z[i][j]; gE[j] += dE * Z[i][j]; }
    gW[F] += dA; gE[F] += dE;
  }
  const step = (wv: number[], g: number[], m: number[], v: number[], setB: (d: number) => void) => {
    for (let j = 0; j <= F; j++) {
      const gj = g[j] / trIdx.length + (j < F ? l2 * wv[j] : 0);
      m[j] = b1 * m[j] + (1 - b1) * gj; v[j] = b2 * v[j] + (1 - b2) * gj * gj;
      const d = (lrA * (m[j] / (1 - b1 ** epoch))) / (Math.sqrt(v[j] / (1 - b2 ** epoch)) + 1e-8);
      if (j < F) wv[j] -= d; else setB(d);
    }
  };
  step(wW, gW, mW, vW, (d) => (bW -= d));
  step(wE, gE, mE, vE, (d) => (bE -= d));
}
const predictDual = (i: number) => sigmoid(bW + Z[i].reduce((s, v, j) => s + v * wW[j], 0)) * sigmoid(bE + Z[i].reduce((s, v, j) => s + v * wE[j], 0));
const predict = predictDual;
const lrAuc = r3(auc(teIdx.map(predictLR), teIdx.map((i) => yall[i])));
const pte = teIdx.map(predict), yte = teIdx.map((i) => yall[i]);
const acc = pte.filter((p, k) => (p >= 0.5 ? 1 : 0) === yte[k]).length / pte.length;
const brier = pte.reduce((s, p, k) => s + (p - yte[k]) ** 2, 0) / pte.length;
const base = yte.reduce((s, y) => s + y, 0) / yte.length;
const calib = Array.from({ length: 10 }, (_, k) => {
  const ks = pte.map((p, i) => [p, yte[i]] as const).filter(([p]) => p >= k / 10 && p < (k + 1) / 10);
  return { bin: `${k * 10}-${k * 10 + 10}%`, predicted: ks.length ? r3(ks.reduce((s, x) => s + x[0], 0) / ks.length) : null, observed: ks.length ? r3(ks.reduce((s, x) => s + x[1], 0) / ks.length) : null, n: ks.length };
});
// rule-of-thumb baseline a mediator might use: "offer >= 90% will settle"
const ruleAcc = teIdx.filter((i) => ((+recs[i].offer_ratio >= 0.9 ? 1 : 0) === yall[i])).length / teIdx.length;
// fairness / robustness slices
const slice = (name: string, f: (o: Record<string, string>) => boolean) => {
  const ks = teIdx.map((i, k) => k).filter((k) => f(recs[teIdx[k]]));
  return { slice: name, n: ks.length, auc: r3(auc(ks.map((k) => pte[k]), ks.map((k) => yte[k]))), settle_rate: r3(ks.reduce((s, k) => s + yte[k], 0) / ks.length) };
};
const slices = [
  slice('Salary < AED 3,000', (o) => +o.salary_monthly < 3000),
  slice('Salary AED 3,000–8,000', (o) => +o.salary_monthly >= 3000 && +o.salary_monthly <= 8000),
  slice('Salary > AED 8,000', (o) => +o.salary_monthly > 8000),
  slice('Construction', (o) => o.sector === 'construction'),
  slice('Hospitality', (o) => o.sector === 'hospitality'),
  slice('Claim ≤ AED 50k (MoHRE)', (o) => +o.entitlement <= 50000),
  slice('Claim > AED 50k (Court)', (o) => +o.entitlement > 50000),
];

// court / escalation statistics (data-driven inputs for the option ranking)
const esc = recs.filter((o) => o.settled === '0');
const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const escStats = {
  mohre: { median_days: med(esc.filter((o) => +o.entitlement <= 50000).map((o) => +o.days_to_resolution)), mean_recovery: r3(esc.filter((o) => +o.entitlement <= 50000).reduce((s, o) => s + +o.final_ratio, 0) / esc.filter((o) => +o.entitlement <= 50000).length) },
  court: { median_days: med(esc.filter((o) => +o.entitlement > 50000).map((o) => +o.days_to_resolution)), mean_recovery: r3(esc.filter((o) => +o.entitlement > 50000).reduce((s, o) => s + +o.final_ratio, 0) / esc.filter((o) => +o.entitlement > 50000).length) },
  settled_median_days: med(recs.filter((o) => o.settled === '1').map((o) => +o.days_to_resolution)),
};

const settleMetrics = {
  train_cases: trIdx.length, test_cases: teIdx.length,
  auc: r3(auc(pte, yte)), accuracy: r3(acc), brier: r3(brier),
  baseline_majority_accuracy: r3(Math.max(base, 1 - base)), baseline_rule_accuracy: r3(ruleAcc),
  settle_rate_test: r3(base), calibration: calib, slices, escalation: escStats,
  baseline_logreg_auc: lrAuc,
  coefficients: FEATURE_NAMES.map((n, j) => ({ feature: n, worker: r3(wW[j]), employer: r3(wE[j]) })),
};
writeFileSync('src/models/settlement_model.json', JSON.stringify({ features: FEATURE_NAMES, mean: mean.map((x) => +x.toFixed(5)), std: std.map((x) => +x.toFixed(5)), worker: { w: wW.map((x) => +x.toFixed(5)), b: +bW.toFixed(5) }, employer: { w: wE.map((x) => +x.toFixed(5)), b: +bE.toFixed(5) }, escalation: escStats }));
console.log('settlement model', { lrAuc, auc: settleMetrics.auc, acc: settleMetrics.accuracy, brier: settleMetrics.brier, rule: settleMetrics.baseline_rule_accuracy, base: settleMetrics.baseline_majority_accuracy });

// ================================================================== 3. CASE BANK for nearest-neighbour precedent search
const bank = order.slice(0, 1500).map((i) => {
  const o = recs[i];
  return [o.case_id, o.sector, +o.salary_monthly, +o.tenure_years, +o.entitlement, +o.offer_ratio, +o.installment, +o.wps_compliance, +o.months_unpaid, +o.employer_category, +o.prior_disputes, o.termination, +o.days_since_exit, +o.evidence_score, +o.settled, +o.days_to_resolution, +o.final_ratio];
});
writeFileSync('src/models/case_bank.json', JSON.stringify(bank));

writeFileSync('ml/metrics.json', JSON.stringify({ generated: new Date().toISOString().slice(0, 10), claim_classifier: clfMetrics, settlement_model: settleMetrics }, null, 2));
writeFileSync('src/models/metrics.json', JSON.stringify({ claim_classifier: clfMetrics, settlement_model: settleMetrics }));
console.log('done -> src/models/*.json, ml/metrics.json');
