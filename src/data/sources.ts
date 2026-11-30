/**
 * Every number MizanAI shows, with where it comes from.
 * Three kinds of evidence — never mixed up:
 *   CITED      real-world fact, published source
 *   MEASURED   computed by us, reproducible with `npm run ml` / `npm test` — but on SYNTHETIC data
 *   ASSUMED    a parameter of our simulator; illustrative only, NOT a real UAE statistic
 */

export interface Ref { id: number; title: string; publisher: string; url?: string; supports: string }

export const REFS: Ref[] = [
  { id: 1, publisher: 'Gulf News', title: 'UAE resolves 99% of labour disputes without courts in H1 2026', url: 'https://gulfnews.com/uae/how-99-of-uae-labour-disputes-settled-without-court-1.500631337', supports: '185,793 disputes settled in H1 2026 (98.6%); 2,481 referred to courts' },
  { id: 2, publisher: 'Emirates 24|7', title: 'MoHRE resolves 98.6% of UAE labour disputes amicably in first half of 2026', url: 'https://www.emirates247.com/uae/uaes-mohre-resolves-986-of-labour-disputes-amicably-in-first-half-of-2026/4256', supports: 'Same H1 2026 figures (second, independent report)' },
  { id: 3, publisher: 'Gulf News', title: 'Could AI help resolve your labour complaint faster? UAE seeks public feedback', url: 'https://gulfnews.com/uae/government/uae-plans-to-use-ai-to-speed-up-labour-complaint-resolution-1.500760213', supports: 'MoHRE survey on AI: automatic entitlement calculation and AI-proposed settlements reviewed by specialists' },
  { id: 4, publisher: 'MoHRE eConsultation', title: 'Labor Complaints (public consultation)', url: 'https://mohre.gov.ae/en/digital-participation/econsultation-and-decision/details?id=3699', supports: 'Official consultation page' },
  { id: 5, publisher: 'UAE Government portal (u.ae)', title: 'Resolving labour disputes', url: 'https://u.ae/en/information-and-services/jobs/Sector-of-employment/employment-in-the-private-sector/labour-dispute', supports: '14-day amicable settlement window; MoHRE decision for claims ≤ AED 50,000' },
  { id: 6, publisher: 'Clyde & Co', title: 'Significant amendments to the UAE Labour Law: Articles 54 and 60 (Decree-Law 9/2024)', url: 'https://www.clydeco.com/en/insights/2024/09/significant-amendments-to-the-uae-labour-law', supports: 'AED 50,000 MoHRE threshold; 2-year limitation from termination' },
  { id: 7, publisher: 'UAE Government portal', title: 'End of service benefits for workers in the private sector', url: 'https://beta.government.ae/information-and-services/jobs/end-of-service-benefits-for-employees-in-the-private-sector', supports: 'Gratuity: 21 days/yr (first 5 yrs), 30 days/yr after, cap of 2 years’ wage' },
  { id: 8, publisher: 'UAE Government portal (u.ae)', title: 'Terminating employment contracts', url: 'https://u.ae/en/information-and-services/jobs/employment-in-the-private-sector/job-offers-and-work-permits-and-contracts/terminating-employment-contracts', supports: 'Notice rules; Art. 47 compensation capped at 3 months’ wage' },
  { id: 9, publisher: 'UAE Federal Government', title: 'Federal Decree-Law No. 33 of 2021 on the Regulation of Labour Relations (Arts. 13, 19, 22, 29, 43, 47, 51, 54)', supports: 'Primary legal source for every engine formula' },
  { id: 10, publisher: 'MizanAI (this repo)', title: 'Synthetic datasets & evaluation: data/*.csv|jsonl, ml/generate.ts, ml/train.ts, ml/metrics.json', url: 'https://github.com/RithikhC/hah26-side_quest', supports: 'All model metrics — reproducible with npm run ml' },
];

export type Kind = 'CITED' | 'MEASURED' | 'ASSUMED' | 'DERIVED';
export interface NumberRow { value: string; what: string; kind: Kind; basis: string }

export const NUMBERS: NumberRow[] = [
  { value: '185,793', what: 'Labour disputes settled by MoHRE, Jan–Jun 2026 (98.6% of cases)', kind: 'CITED', basis: 'Refs [1][2]' },
  { value: '2,481', what: 'Disputes referred to courts in H1 2026 (1.4%)', kind: 'CITED', basis: 'Ref [1]' },
  { value: '≈ 1,026 / day', what: 'Average disputes settled per day in H1 2026', kind: 'DERIVED', basis: '185,793 ÷ 181 days (1 Jan–30 Jun 2026)' },
  { value: '14 days', what: 'Window for MoHRE to attempt amicable settlement', kind: 'CITED', basis: 'Art. 54, Ref [5]' },
  { value: 'AED 50,000', what: 'Max claim MoHRE can decide itself; above → court', kind: 'CITED', basis: 'Art. 54 as amended by Decree-Law 9/2024, Refs [5][6]' },
  { value: '2 years', what: 'Limitation period from termination', kind: 'CITED', basis: 'Art. 54(9) as amended 2024, Ref [6]' },
  { value: '21 / 30 days', what: 'Gratuity per year (first 5 yrs / after), cap 2 years’ wage', kind: 'CITED', basis: 'Art. 51, Ref [7]' },
  { value: '30–90 days', what: 'Notice period range', kind: 'CITED', basis: 'Art. 43, Refs [8][9]' },
  { value: '3 months', what: 'Max compensation for dismissal after a valid complaint', kind: 'CITED', basis: 'Art. 47, Ref [8]' },
  { value: '÷ 30, × 1.25', what: 'Daily wage = monthly ÷ 30; overtime +25%', kind: 'ASSUMED', basis: 'Common practice / Art. 19 minimum; configurable, to confirm with MoHRE legal' },
  { value: '20 / 20', what: 'Legal-engine unit tests passing', kind: 'MEASURED', basis: 'npm test — hand-calculated cases (real code, real result)' },
  { value: 'AUC 0.814', what: 'Settlement model, held-out test set', kind: 'MEASURED', basis: 'Synthetic data (1,200 test cases), Ref [10]' },
  { value: '73.4%', what: 'Settlement model accuracy vs 56.8% rule-of-thumb', kind: 'MEASURED', basis: 'Synthetic data, Ref [10]' },
  { value: 'F1 0.797', what: 'Claim classifier micro-F1 on unseen wordings (AR 0.524)', kind: 'MEASURED', basis: 'Synthetic complaints (870 test docs), Ref [10]' },
  { value: '6,000 / 3,500', what: 'Synthetic cases / complaints used for training', kind: 'MEASURED', basis: 'Generated by ml/generate.ts (seeded)' },
  { value: '19% → 65%', what: 'Demo case: predicted acceptance at 100% vs AI option B', kind: 'ASSUMED', basis: 'Output of a model trained on simulated behaviour — illustrative only' },
  { value: '74 vs 7 days', what: 'Demo case: escalation vs settlement time', kind: 'ASSUMED', basis: 'Simulator parameters, not real MoHRE durations' },
  { value: '~65% recovery', what: 'Share of entitlement recovered if escalated', kind: 'ASSUMED', basis: 'Simulator parameter — no public data found' },
];

export const KIND_STYLE: Record<Kind, { cls: string; label: string; help: string }> = {
  CITED: { cls: 'b-green', label: 'Cited', help: 'Published real-world source' },
  DERIVED: { cls: 'b-blue', label: 'Derived', help: 'Simple arithmetic on cited numbers' },
  MEASURED: { cls: 'b-violet', label: 'Measured', help: 'Computed by us, reproducible. Model metrics are on synthetic data' },
  ASSUMED: { cls: 'b-gold', label: 'Assumption', help: 'Simulator parameter or model output on simulated data — illustrative only' },
};
