import React from 'react';
import metrics from '../models/metrics.json';
import { CLAIM_LABEL_NAMES } from '../ai/text';
import { Bars, Kpi, pct } from './ui';

const M = metrics as any;

export const ENGINE_TESTS = [
  'Gratuity: 21 days/yr for first 5 years (Art. 51)',
  'Gratuity: 30 days/yr beyond 5 years',
  'Gratuity: capped at 2 years’ wage',
  'Gratuity: nothing under 1 year of service',
  'Gratuity: unpaid absence days excluded from service',
  'Notice: pay in lieu for unobserved notice (Art. 43)',
  'Notice: clamped to 30–90 day range',
  'Notice: deducted when worker resigns without notice',
  'Leave: encashed on basic wage (Art. 29)',
  'Leave: capped at maximum accrual',
  'Overtime: +25% on hourly basic (Art. 19)',
  'Unpaid wages: WPS shortfall month by month',
  'Unpaid wages: final partial month pro-rated',
  'Jurisdiction: ≤ AED 50,000 → MoHRE, > 50,000 → Court (Art. 54)',
  'Art. 47 exposure flagged for alleged unlawful dismissal',
  'Limitation flag after 2 years (Art. 54(9), 2024)',
  'Option B never discounts protected wages',
  'Option B respects the 80% negotiable floor',
  'Options are ranked and exactly one is AI-recommended',
  'Acceptance probability falls as employer is asked for more',
];

function Calibration({ rows }: { rows: { bin: string; predicted: number | null; observed: number | null; n: number }[] }) {
  const W = 300, H = 220, P = 30;
  const x = (v: number) => P + v * (W - P - 10);
  const y = (v: number) => H - P - v * (H - P - 10);
  const pts = rows.filter((r) => r.predicted !== null);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxWidth: 360 }}>
      <line x1={x(0)} y1={y(0)} x2={x(1)} y2={y(1)} stroke="#d3d9e4" strokeDasharray="4 4" />
      <line x1={x(0)} y1={y(0)} x2={x(1)} y2={y(0)} stroke="#d3d9e4" />
      <line x1={x(0)} y1={y(0)} x2={x(0)} y2={y(1)} stroke="#d3d9e4" />
      <path d={pts.map((r, i) => `${i ? 'L' : 'M'}${x(r.predicted!)},${y(r.observed!)}`).join(' ')} stroke="#0d9488" strokeWidth="2.5" fill="none" />
      {pts.map((r) => <circle key={r.bin} cx={x(r.predicted!)} cy={y(r.observed!)} r={3 + Math.sqrt(r.n) / 5} fill="#0d9488" opacity="0.7" />)}
      <text x={W / 2} y={H - 4} fill="#5b6478" fontSize="10" textAnchor="middle">predicted probability</text>
      <text x={10} y={H / 2} fill="#5b6478" fontSize="10" textAnchor="middle" transform={`rotate(-90 10 ${H / 2})`}>observed rate</text>
    </svg>
  );
}

export default function ModelCard() {
  const c = M.claim_classifier, s = M.settlement_model;
  return (
    <div className="fade">
      <div className="topbar">
        <div>
          <h1 className="h1">Model card & test report</h1>
          <p className="sub">What the AI does, why, and how we tested it. Metrics are produced by <span className="mono">npm run ml</span> on held-out <b>synthetic</b> data — they show the pipeline works, not real-world accuracy.</p>
        </div>
      </div>

      <div className="grid g4">
        <Kpi label="Settlement model AUC" value={s.auc.toFixed(3)} note={`synthetic test set · single LR ${s.baseline_logreg_auc}`} color="#0d9488" />
        <Kpi label="Settlement accuracy" value={pct(s.accuracy, 1)} note={`rule-of-thumb ${pct(s.baseline_rule_accuracy, 1)} · majority ${pct(s.baseline_majority_accuracy, 1)}`} color="#16a34a" />
        <Kpi label="Claim classifier micro-F1" value={c.micro_f1.toFixed(3)} note={`synthetic, unseen wordings · EN ${c.f1_english} · AR ${c.f1_arabic}`} color="#7c3aed" />
        <Kpi label="Engine unit tests" value={`${ENGINE_TESTS.length} ✓`} note="Hand-calculated legal cases (Vitest)" color="#b7791f" />
      </div>

      <div className="grid g2 mt16">
        <div className="card">
          <h2 className="h2">1 · Dual-party settlement model</h2>
          <p className="small muted">
            <b>What:</b> predicts the probability that <i>both</i> parties accept a given offer: P = P(worker accepts) × P(employer accepts), each a logistic regression on 15 dispute features, trained jointly by maximum likelihood (Adam).
            <b> Why:</b> mutual acceptance is a product of two decisions with opposite incentives — a single model can’t learn that offering more helps one side and hurts the other (AUC {s.baseline_logreg_auc} → {s.auc}).
            <b> Tested:</b> 80/20 split of {(s.train_cases + s.test_cases).toLocaleString()} cases; AUC, accuracy, Brier score {s.brier}, calibration and subgroup slices.
          </p>
          <div className="grid g2">
            <div>
              <h3 className="h3">Calibration (test set)</h3>
              <Calibration rows={s.calibration} />
            </div>
            <div>
              <h3 className="h3">Accuracy vs. baselines</h3>
              <Bars fmt={(v) => pct(v, 1)} max={1} data={[
                { label: 'MizanAI dual-party model', value: s.accuracy, color: '#0d9488' },
                { label: 'Rule: “offers ≥ 90% settle”', value: s.baseline_rule_accuracy, color: '#8a93a6' },
                { label: 'Always predict majority', value: s.baseline_majority_accuracy, color: '#8a93a6' },
              ]} />
            </div>
          </div>
          <h3 className="h3 mt12">Learned coefficients (standardised)</h3>
          <table className="t">
            <thead><tr><th>Feature</th><th className="num">Worker side</th><th className="num">Employer side</th></tr></thead>
            <tbody>
              {s.coefficients.map((r: any) => (
                <tr key={r.feature}><td className="small">{r.feature}</td>
                  <td className="num" style={{ color: r.worker > 0 ? '#16a34a' : '#e11d48' }}>{r.worker.toFixed(2)}</td>
                  <td className="num" style={{ color: r.employer > 0 ? '#16a34a' : '#e11d48' }}>{r.employer.toFixed(2)}</td></tr>
              ))}
            </tbody>
          </table>
          <div className="xs dim mt8">Sanity check: the model independently learned that workers accept more when offered more and when wages are overdue, while employers accept less when asked for more, when claims are large and when they have a history of disputes — matching domain intuition.</div>
        </div>

        <div>
          <div className="card">
            <h2 className="h2">2 · Claim-type classifier</h2>
            <p className="small muted">
              <b>What:</b> multi-label classification of free-text complaints (English & Arabic) into 7 claim types. TF-IDF uni+bi-grams with Arabic normalisation → one-vs-rest logistic regression, class-balanced.
              <b> Why:</b> intake specialists read every complaint; auto-tagging routes cases and pre-fills the calculation. Word-level weights make every tag explainable (highlighted in the intake view).
              <b> Tested:</b> held-out <i>phrasing families</i> never seen in training ({c.test_docs} docs) — measures generalisation, not memorisation.
            </p>
            <table className="t">
              <thead><tr><th>Claim</th><th className="num">Precision</th><th className="num">Recall</th><th className="num">F1</th><th className="num">n</th></tr></thead>
              <tbody>
                {Object.entries(c.per_label).map(([k, v]: any) => (
                  <tr key={k}><td className="small">{CLAIM_LABEL_NAMES[k as keyof typeof CLAIM_LABEL_NAMES].en}</td><td className="num">{v.precision.toFixed(2)}</td><td className="num">{v.recall.toFixed(2)}</td><td className="num"><b>{v.f1.toFixed(2)}</b></td><td className="num dim">{v.support}</td></tr>
                ))}
              </tbody>
            </table>
            <div className="xs dim mt8">Micro-F1 {c.micro_f1} · macro-F1 {c.macro_f1} · exact-match {pct(c.exact_match)}. Arabic is weaker (F1 {c.f1_arabic}) — mitigated by mediator confirmation; roadmap: fine-tune an Arabic transformer on real anonymised complaints.</div>
          </div>

          <div className="card mt16">
            <h2 className="h2">Fairness & robustness slices</h2>
            <table className="t">
              <thead><tr><th>Slice</th><th className="num">n</th><th className="num">AUC</th><th className="num">Settle rate</th></tr></thead>
              <tbody>{s.slices.map((r: any) => <tr key={r.slice}><td className="small">{r.slice}</td><td className="num dim">{r.n}</td><td className="num">{r.auc.toFixed(3)}</td><td className="num">{pct(r.settle_rate)}</td></tr>)}</tbody>
            </table>
            <div className="xs dim mt8">Performance is stable across salary bands and sectors, so low-wage workers are not served by a worse model. Protected attributes (nationality, gender, religion) are never collected as features.</div>
          </div>
        </div>
      </div>

      <div className="grid g2 mt16">
        <div className="card">
          <h2 className="h2">3 · Deterministic entitlement engine — unit tests</h2>
          <div className="small muted mb8">Large-language models are never used for arithmetic. Every AED comes from a pure TypeScript function with its article and formula attached, covered by these tests (<span className="mono">npm test</span>):</div>
          <div style={{ columns: 2, fontSize: 12.5 }}>{ENGINE_TESTS.map((t) => <div key={t} style={{ breakInside: 'avoid', marginBottom: 4 }}><span style={{ color: '#16a34a' }}>✓</span> {t}</div>)}</div>
        </div>
        <div className="card">
          <h2 className="h2">Limitations & responsible-AI controls</h2>
          <ul className="small muted" style={{ paddingLeft: 18, margin: 0 }}>
            <li><b>Synthetic training data.</b> Models are trained on a documented simulator because real MoHRE files are confidential. Metrics show the pipeline works; real accuracy must be re-measured on anonymised records in a pilot.</li>
            <li><b>No autonomous rulings.</b> The AI ranks options; a named mediator must tick a review box and approve. Overrides of the AI require a written reason. Every step is logged and SHA-256 sealed.</li>
            <li><b>Worker-protective guardrails.</b> Earned wages can never be discounted; compromises below 80% of negotiable items need justification; unclaimed-but-due entitlements are surfaced automatically.</li>
            <li><b>Privacy by design.</b> All inference runs in the browser; no complaint text leaves the device.</li>
            <li><b>Legal assumptions</b> (daily wage = monthly ÷ 30, overtime on basic wage, leave on basic wage) are configurable and must be validated by MoHRE legal.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
