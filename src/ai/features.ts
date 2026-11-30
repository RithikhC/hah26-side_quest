/** Feature engineering for the settlement-outcome model. Shared by training (ml/train.ts) and inference (browser). */

export type Termination = 'terminated_with_notice' | 'terminated_no_notice' | 'resigned' | 'contract_expiry' | 'unlawful_dismissal_alleged';

export interface SettlementCase {
  entitlement: number; // statutory total, AED
  offerRatio: number; // offered payout / statutory total
  installment: 0 | 1; // paid in installments?
  wpsCompliance: number; // share of last months paid fully & on time (0-1)
  monthsUnpaid: number; // month-equivalents of unpaid wages
  tenureYears: number;
  employerCategory: 1 | 2 | 3; // MoHRE establishment classification (1 = best compliance)
  priorDisputes: number; // disputes against employer in last 24 months
  termination: Termination;
  daysSinceExit: number;
  salaryMonthly: number;
  evidenceScore: number; // 0-1: registered contract, WPS trail, written termination, timesheets
}

export const FEATURE_NAMES = [
  'Claim size (log)',
  'Offer ratio',
  'Installment plan',
  'WPS compliance',
  'Months of unpaid wages',
  'Tenure (log yrs)',
  'Employer category 2',
  'Employer category 3',
  'Employer prior disputes (log)',
  'Terminated without notice',
  'Unlawful dismissal alleged',
  'Resigned',
  'Time since exit (log months)',
  'Monthly salary (log)',
  'Evidence strength',
] as const;

export function featureVector(c: SettlementCase): number[] {
  return [
    Math.log(Math.max(c.entitlement, 500) / 15000),
    c.offerRatio,
    c.installment,
    c.wpsCompliance,
    c.monthsUnpaid,
    Math.log1p(c.tenureYears),
    c.employerCategory === 2 ? 1 : 0,
    c.employerCategory === 3 ? 1 : 0,
    Math.log1p(c.priorDisputes),
    c.termination === 'terminated_no_notice' ? 1 : 0,
    c.termination === 'unlawful_dismissal_alleged' ? 1 : 0,
    c.termination === 'resigned' ? 1 : 0,
    Math.log1p(c.daysSinceExit / 30),
    Math.log(Math.max(c.salaryMonthly, 1000) / 5000),
    c.evidenceScore,
  ];
}

/** Features used for nearest-neighbour "similar past cases" (offer terms excluded — we match on the dispute, not the deal). */
export function similarityVector(c: SettlementCase): number[] {
  const f = featureVector(c);
  return [f[0] * 1.5, f[3], f[4] * 0.5, f[5], f[8], f[9], f[10], f[11], f[13], f[14]];
}
