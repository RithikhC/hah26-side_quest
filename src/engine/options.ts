/**
 * Human-in-the-loop 3-Option Decision Engine.
 * Combines: deterministic entitlements (labourLaw.ts) + learned acceptance model + precedent statistics.
 * Produces 3 RANKED options. It never "decides": the mediator must pick, may adjust, and must sign.
 */
import { computeEntitlements, analyseWps, daysBetween, type EntitlementResult } from './labourLaw';
import { predictSettlement, similarCases, ESCALATION, type Precedent } from '../ai/models';
import { evidenceScore, type DemoCase, TODAY } from '../data/cases';
import type { SettlementCase } from '../ai/features';

export const LIQUIDITY_DISCOUNT_MONTHLY = 0.04; // a worker with no income values cash now far above cash in 6 months
export const NEGOTIABLE_FLOOR = 0.8; // guardrail: compromise never below 80% of negotiable components
export const ACCEPT_LOW = 0.25;

const disc = (days: number) => Math.pow(1 - LIQUIDITY_DISCOUNT_MONTHLY, days / 30);

export interface Analysis {
  ent: EntitlementResult;
  wps: ReturnType<typeof analyseWps>;
  evidence: number;
  baseCase: SettlementCase;
  precedents: Precedent[];
  precedentStats: { n: number; settleRate: number; escalatedRecovery: number; escalatedDays: number; settledDays: number };
  escalation: { days: number; recovery: number; venue: string };
  slaDaysLeft: number;
}

export function analyse(c: DemoCase): Analysis {
  const ent = computeEntitlements(c.facts);
  const wps = analyseWps(c.facts.wps);
  const evidence = evidenceScore(c.evidence);
  const baseCase: SettlementCase = {
    entitlement: Math.max(ent.total, 500),
    offerRatio: 1,
    installment: 0,
    wpsCompliance: +wps.compliance.toFixed(2),
    monthsUnpaid: +(wps.monthsUnpaidEq + (c.facts.finalMonthPaid ? 0 : c.facts.finalMonthDaysWorked / 30)).toFixed(2),
    tenureYears: ent.serviceYears,
    employerCategory: c.employer.category,
    priorDisputes: c.employer.priorDisputes,
    termination: c.facts.terminationType,
    daysSinceExit: Math.max(1, daysBetween(c.facts.endDate, c.facts.complaintDate)),
    salaryMonthly: c.facts.basicMonthly + c.facts.allowancesMonthly,
    evidenceScore: evidence,
  };
  const precedents = similarCases(baseCase, 25);
  const esc = precedents.filter((p) => !p.settled);
  const set = precedents.filter((p) => p.settled);
  const med = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0);
  const precedentStats = {
    n: precedents.length,
    settleRate: set.length / precedents.length,
    escalatedRecovery: esc.length ? esc.reduce((s, p) => s + p.finalRatio, 0) / esc.length : 0,
    escalatedDays: med(esc.map((p) => p.days)),
    settledDays: med(set.map((p) => p.days)),
  };
  const venueStats = ent.jurisdiction === 'MOHRE' ? ESCALATION.mohre : ESCALATION.court;
  // blend precedent evidence with population statistics (shrinkage when few neighbours escalated)
  const k = Math.min(esc.length, 10) / 10;
  const escalation = {
    days: Math.round(k * precedentStats.escalatedDays + (1 - k) * venueStats.median_days) || venueStats.median_days,
    recovery: k * precedentStats.escalatedRecovery + (1 - k) * venueStats.mean_recovery,
    venue: ent.jurisdiction === 'MOHRE' ? 'MoHRE binding decision' : 'Labour Court',
  };
  const slaDaysLeft = 14 - daysBetween(c.filed, TODAY);
  return { ent, wps, evidence, baseCase, precedents, precedentStats, escalation, slaDaysLeft };
}

export interface OptionLine { key: string; label: string; labelAr: string; statutory: number; offered: number; protected: boolean }

export interface SettlementOption {
  id: 'A' | 'B' | 'C';
  title: string;
  titleAr: string;
  tagline: string;
  payout: number;
  ratio: number; // payout / statutory total
  negotiableRatio: number;
  installments: number;
  daysToCash: number;
  pAccept: number;
  workerValue: number; // risk- and time-adjusted value to worker (AED)
  employerSaving: number;
  lines: OptionLine[];
  terms: string[];
  termsAr: string[];
  rationale: string[];
  rank: number;
  courtPacket: boolean;
}

export function priceOption(a: Analysis, negotiableRatio: number, installments: number) {
  const { ent } = a;
  const lines: OptionLine[] = ent.items.map((i) => ({
    key: i.key,
    label: i.label,
    labelAr: i.labelAr,
    statutory: i.amount,
    offered: i.protected || i.amount < 0 ? i.amount : Math.round(i.amount * negotiableRatio),
    protected: i.protected,
  }));
  const payout = Math.max(0, lines.reduce((s, l) => s + l.offered, 0));
  const ratio = ent.total > 0 ? payout / ent.total : 1;
  const pAccept = predictSettlement({ ...a.baseCase, offerRatio: +ratio.toFixed(3), installment: installments > 1 ? 1 : 0 });
  const daysToCash = installments > 1 ? 7 + ((installments + 1) / 2) * 30 : 7;
  const escValue = ent.total * a.escalation.recovery * disc(a.escalation.days);
  const workerValue = pAccept * payout * disc(daysToCash) + (1 - pAccept) * escValue;
  return { lines, payout, ratio, pAccept, daysToCash, workerValue, escValue };
}

export function buildOptions(a: Analysis, overrides?: { bRatio?: number; cInstallments?: number }): SettlementOption[] {
  const { ent } = a;
  const court = ent.jurisdiction === 'COURT';

  // ---- A. Full statutory payout
  const A = priceOption(a, 1, 1);

  // ---- B. Balanced fast-track: optimise the negotiable ratio for the worker's risk-adjusted value
  let bestR = 0.88, bestV = -Infinity;
  for (let r = NEGOTIABLE_FLOOR; r <= 0.951; r += 0.01) {
    const v = priceOption(a, r, 1).workerValue;
    if (v > bestV) { bestV = v; bestR = +r.toFixed(2); }
  }
  const bRatio = overrides?.bRatio ?? bestR;
  const B = priceOption(a, bRatio, 1);

  // ---- C. Structured WPS installments (100%) with automatic court-ready fallback
  const n = overrides?.cInstallments ?? (ent.total > 30000 ? 6 : 3);
  const C = priceOption(a, 1, n);

  const pct = (x: number) => Math.round(x * 100) + '%';
  const opts: SettlementOption[] = [
    {
      id: 'A', title: 'Full Statutory Payout', titleAr: 'السداد الكامل للمستحقات القانونية',
      tagline: '100% of every statutory line, paid in one WPS transfer',
      payout: A.payout, ratio: A.ratio, negotiableRatio: 1, installments: 1, daysToCash: A.daysToCash, pAccept: A.pAccept, workerValue: A.workerValue,
      employerSaving: 0, lines: A.lines, rank: 0, courtPacket: false,
      terms: ['Single payment via WPS within 7 days', 'Service certificate issued (Art. 13)', 'Work permit cancelled by employer'],
      termsAr: ['دفعة واحدة عبر نظام حماية الأجور خلال 7 أيام', 'إصدار شهادة الخدمة (المادة 13)', 'إلغاء تصريح العمل من قبل صاحب العمل'],
      rationale: [
        `Worker receives everything the law grants.`,
        `Model predicts ${pct(A.pAccept)} chance both parties accept at 100% — employer resistance is the main risk.`,
      ],
    },
    {
      id: 'B', title: 'Balanced Fast-Track Compromise', titleAr: 'تسوية ودية سريعة ومتوازنة',
      tagline: `${pct(B.ratio)} of statutory total paid immediately · earned wages protected at 100%`,
      payout: B.payout, ratio: B.ratio, negotiableRatio: bRatio, installments: 1, daysToCash: B.daysToCash, pAccept: B.pAccept, workerValue: B.workerValue,
      employerSaving: A.payout - B.payout, lines: B.lines, rank: 0, courtPacket: false,
      terms: [
        'Immediate payment via WPS within 5 working days',
        `Negotiable items (gratuity, notice, leave, overtime) settled at ${pct(bRatio)}`,
        'Unpaid wages paid in full — never discounted',
        'Service certificate (Art. 13) + mutual withdrawal of counter-claims',
      ],
      termsAr: [
        'دفع فوري عبر نظام حماية الأجور خلال 5 أيام عمل',
        `تسوية البنود القابلة للتفاوض بنسبة ${Math.round(bRatio * 100)}٪`,
        'سداد الأجور غير المدفوعة كاملة دون أي خصم',
        'إصدار شهادة الخدمة (المادة 13) وتنازل متبادل عن المطالبات المقابلة',
      ],
      rationale: [
        `AI searched compromise levels ${Math.round(NEGOTIABLE_FLOOR * 100)}–95% and picked ${pct(bRatio)} as the value-maximising point for the worker.`,
        `Acceptance rises to ${pct(B.pAccept)}; cash arrives in ~${B.daysToCash} days instead of ~${a.escalation.days} days via ${a.escalation.venue}.`,
      ],
    },
    {
      id: 'C', title: court ? 'Court-Ready Packet + Installment Offer' : 'Structured WPS Installments',
      titleAr: court ? 'ملف جاهز للمحكمة مع عرض التقسيط' : 'سداد مقسط عبر نظام حماية الأجور',
      tagline: `100% paid in ${n} monthly WPS installments · auto-escalation if one is missed`,
      payout: C.payout, ratio: C.ratio, negotiableRatio: 1, installments: n, daysToCash: C.daysToCash, pAccept: C.pAccept, workerValue: C.workerValue,
      employerSaving: 0, lines: C.lines, rank: 0, courtPacket: true,
      terms: [
        `${n} equal monthly installments of ${Math.round(C.payout / n).toLocaleString()} AED via WPS`,
        'Default clause: one missed installment → full balance due + evidence packet filed with ' + (court ? 'the Labour Court' : 'MoHRE for a binding decision'),
        'Service certificate (Art. 13) issued on first installment',
      ],
      termsAr: [
        `${n} أقساط شهرية متساوية عبر نظام حماية الأجور`,
        'في حال التأخر عن أي قسط يصبح كامل المبلغ مستحقاً وتُحال الحالة ' + (court ? 'إلى المحكمة العمالية' : 'إلى الوزارة لإصدار قرار ملزم'),
        'إصدار شهادة الخدمة عند سداد القسط الأول',
      ],
      rationale: [
        `Keeps the worker whole (100%) when the employer shows cash-flow stress (WPS compliance ${pct(a.wps.compliance)}).`,
        `Model predicts ${pct(C.pAccept)} acceptance; the evidence bundle is pre-built so escalation costs zero extra days.`,
      ],
    },
  ];
  const order = [...opts].sort((x, y) => y.workerValue - x.workerValue);
  order.forEach((o, i) => (o.rank = i + 1));
  return opts;
}

/** Acceptance curve for the "settlement frontier" chart. */
export function frontier(a: Analysis, installments = 1) {
  const pts: { r: number; p: number; v: number }[] = [];
  for (let r = 0.6; r <= 1.0001; r += 0.02) {
    const o = priceOption(a, r, installments);
    pts.push({ r: o.ratio, p: o.pAccept, v: o.workerValue });
  }
  return pts;
}
