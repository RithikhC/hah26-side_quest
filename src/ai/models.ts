/** In-browser inference for MizanAI's learned models. Nothing leaves the device. */
import clf from '../models/claim_classifier.json';
import sm from '../models/settlement_model.json';
import bank from '../models/case_bank.json';
import { CLAIM_LABELS, type ClaimLabel, tokenize, vectorize, sigmoid, type TfidfModel } from './text';
import { featureVector, similarityVector, FEATURE_NAMES, type SettlementCase, type Termination } from './features';

const tfidf: TfidfModel = { vocab: (clf as any).vocab, idf: (clf as any).idf };
const W = (clf as any).weights as Record<string, { w: number[]; b: number }>;

export interface ClaimPrediction {
  label: ClaimLabel;
  prob: number;
}

/** Multi-label claim-type classification + per-word evidence for highlighting. */
export function classifyComplaint(text: string) {
  const toks = tokenize(text);
  const x = vectorize(toks, tfidf);
  const preds: ClaimPrediction[] = CLAIM_LABELS.map((label) => {
    let z = W[label].b;
    for (const [j, v] of x) z += W[label].w[j] * v;
    return { label, prob: sigmoid(z) };
  }).sort((a, b) => b.prob - a.prob);

  // word-level evidence: unigram contribution to any predicted label
  const active = preds.filter((p) => p.prob >= 0.5).map((p) => p.label);
  const wordScore: Record<string, { label: ClaimLabel; score: number }> = {};
  for (const [j, v] of x) {
    const tok = invVocab()[j];
    if (!tok || tok.includes('_')) continue;
    for (const label of active) {
      const s = W[label].w[j] * v;
      if (s > 0.3 && (!wordScore[tok] || wordScore[tok].score < s)) wordScore[tok] = { label, score: s };
    }
  }
  return { preds, wordScore };
}
let _inv: string[] | null = null;
function invVocab() {
  if (!_inv) {
    _inv = [];
    for (const [t, i] of Object.entries(tfidf.vocab)) _inv[i] = t;
  }
  return _inv;
}

// ---------------------------------------------------------------- settlement model (dual-party)
type Side = { w: number[]; b: number };
const M = sm as unknown as {
  features: string[]; mean: number[]; std: number[]; worker: Side; employer: Side;
  escalation: { mohre: { median_days: number; mean_recovery: number }; court: { median_days: number; mean_recovery: number }; settled_median_days: number };
};
export const ESCALATION = M.escalation;

const zOf = (c: SettlementCase) => featureVector(c).map((v, j) => (v - M.mean[j]) / M.std[j]);
const side = (s: Side, z: number[]) => sigmoid(s.b + z.reduce((acc, v, j) => acc + v * s.w[j], 0));

/** P(settle) = P(worker accepts) × P(employer accepts) */
export function predictSides(c: SettlementCase) {
  const z = zOf(c);
  const worker = side(M.worker, z), employer = side(M.employer, z);
  return { worker, employer, joint: worker * employer };
}
export const predictSettlement = (c: SettlementCase) => predictSides(c).joint;

/** Exact additive explanation in each side's logit space: contribution_j = w_j · z_j */
export function explainSettlement(c: SettlementCase) {
  const z = zOf(c);
  return FEATURE_NAMES.map((f, j) => ({ feature: f as string, worker: z[j] * M.worker.w[j], employer: z[j] * M.employer.w[j] }))
    .filter((d) => Math.abs(d.worker) + Math.abs(d.employer) > 0.04)
    .sort((a, b) => Math.abs(b.worker) + Math.abs(b.employer) - (Math.abs(a.worker) + Math.abs(a.employer)));
}

// ---------------------------------------------------------------- precedent search (k-NN)
type BankRow = [string, string, number, number, number, number, number, number, number, number, number, string, number, number, number, number, number];
const B = bank as unknown as BankRow[];
const rowCase = (r: BankRow): SettlementCase => ({
  salaryMonthly: r[2], tenureYears: r[3], entitlement: r[4], offerRatio: r[5], installment: r[6] as 0 | 1, wpsCompliance: r[7],
  monthsUnpaid: r[8], employerCategory: r[9] as 1 | 2 | 3, priorDisputes: r[10], termination: r[11] as Termination, daysSinceExit: r[12], evidenceScore: r[13],
});
let bankVecs: number[][] | null = null;

export interface Precedent {
  id: string; sector: string; entitlement: number; offerRatio: number; settled: boolean; days: number; finalRatio: number; distance: number; termination: string;
}

export function similarCases(c: SettlementCase, k = 25): Precedent[] {
  if (!bankVecs) bankVecs = B.map((r) => similarityVector(rowCase(r)));
  const q = similarityVector(c);
  return B.map((r, i) => ({ r, d: Math.sqrt(bankVecs![i].reduce((s, v, j) => s + (v - q[j]) ** 2, 0)) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, k)
    .map(({ r, d }) => ({ id: r[0], sector: r[1], entitlement: r[4], offerRatio: r[5], settled: r[14] === 1, days: r[15], finalRatio: r[16], distance: d, termination: r[11] }));
}

export const BANK_SIZE = B.length;
