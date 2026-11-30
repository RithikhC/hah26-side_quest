import { describe, it, expect } from 'vitest';
import { computeEntitlements, type CaseFacts } from '../src/engine/labourLaw';
import { analyse, buildOptions, NEGOTIABLE_FLOOR } from '../src/engine/options';
import { CASES } from '../src/data/cases';
import { predictSettlement } from '../src/ai/models';

// Simple baseline: basic 3,000 (daily basic 100), allowances 1,500 (daily total 150)
const base: CaseFacts = {
  basicMonthly: 3000, allowancesMonthly: 1500, startDate: '2020-01-01', endDate: '2022-12-31', unpaidAbsenceDays: 0,
  terminationType: 'contract_expiry', noticeDaysContract: 30, noticeDaysServed: 30, unusedLeaveDays: 0, overtimeHours: 0,
  ticketOwed: false, ticketAmount: 0, employeeDebts: 0, wps: [], finalMonthDaysWorked: 0, finalMonthPaid: true, complaintDate: '2023-01-10',
};
const item = (f: Partial<CaseFacts>, key: string) => computeEntitlements({ ...base, ...f }).items.find((i) => i.key === key);

describe('Art. 51 — end-of-service gratuity', () => {
  it('21 days per year for the first 5 years', () => {
    // 2020-01-01..2022-12-31 = 1096 days = 3.0027 yrs → 3.0027 × 21 × 100
    const g = item({}, 'gratuity')!;
    expect(g.amount).toBeCloseTo((1096 / 365) * 21 * 100, 1);
  });
  it('30 days per year beyond 5 years', () => {
    const g = item({ startDate: '2015-01-01', endDate: '2022-12-31' }, 'gratuity')!;
    const yrs = 2922 / 365;
    expect(g.amount).toBeCloseTo(5 * 21 * 100 + (yrs - 5) * 30 * 100, 1);
  });
  it('is capped at two years of (basic) wage', () => {
    const g = item({ startDate: '1990-01-01', endDate: '2022-12-31' }, 'gratuity')!;
    expect(g.amount).toBe(24 * 3000);
  });
  it('is not due under one year of service', () => {
    expect(item({ startDate: '2022-06-01', endDate: '2022-12-31' }, 'gratuity')).toBeUndefined();
  });
  it('excludes unpaid absence days from service', () => {
    const g = item({ unpaidAbsenceDays: 96 }, 'gratuity')!;
    expect(g.amount).toBeCloseTo((1000 / 365) * 21 * 100, 1);
  });
});

describe('Art. 43 — notice', () => {
  it('pays wage in lieu of unobserved notice (total wage)', () => {
    expect(item({ terminationType: 'terminated_no_notice', noticeDaysServed: 0 }, 'notice_pay')!.amount).toBe(30 * 150);
  });
  it('clamps contractual notice to the 30–90 day range', () => {
    expect(item({ terminationType: 'terminated_no_notice', noticeDaysContract: 120, noticeDaysServed: 0 }, 'notice_pay')!.amount).toBe(90 * 150);
  });
  it('deducts notice when the worker resigns without serving it', () => {
    expect(item({ terminationType: 'resigned', noticeDaysServed: 10 }, 'notice_owed_by_worker')!.amount).toBe(-20 * 150);
  });
});

describe('Art. 29 — leave encashment', () => {
  it('is paid on basic wage', () => {
    expect(item({ unusedLeaveDays: 12 }, 'leave')!.amount).toBe(12 * 100);
  });
  it('is capped at maximum accrual', () => {
    expect(item({ startDate: '2022-01-01', endDate: '2022-12-31', unusedLeaveDays: 200 }, 'leave')!.amount).toBe(30 * 100);
  });
});

describe('Art. 19 — overtime', () => {
  it('pays hourly basic + 25%', () => {
    expect(item({ overtimeHours: 8 }, 'overtime')!.amount).toBeCloseTo(8 * (100 / 8) * 1.25, 2);
  });
});

describe('Unpaid wages (WPS)', () => {
  it('sums the WPS shortfall month by month and marks it protected', () => {
    const w = item({ wps: [ { month: '2022-10', expected: 4500, paid: 4500, paidDay: 3 }, { month: '2022-11', expected: 4500, paid: 2000, paidDay: 20 }, { month: '2022-12', expected: 4500, paid: 0, paidDay: null } ] }, 'unpaid_wages')!;
    expect(w.amount).toBe(2500 + 4500);
    expect(w.protected).toBe(true);
  });
  it('pro-rates the final unpaid month on total wage', () => {
    expect(item({ finalMonthDaysWorked: 10, finalMonthPaid: false }, 'final_month')!.amount).toBe(1500);
  });
});

describe('Art. 54 — jurisdiction & limitation', () => {
  it('≤ AED 50,000 → MoHRE; > 50,000 → Court', () => {
    expect(computeEntitlements(base).jurisdiction).toBe('MOHRE');
    expect(computeEntitlements({ ...base, basicMonthly: 40000, allowancesMonthly: 0 }).jurisdiction).toBe('COURT');
  });
  it('flags Art. 47 exposure for alleged unlawful dismissal', () => {
    expect(computeEntitlements({ ...base, terminationType: 'unlawful_dismissal_alleged' }).courtExposureArt47).toBe(3 * 4500);
  });
  it('flags limitation risk only after two years (Art. 54(9) as amended 2024)', () => {
    expect(computeEntitlements({ ...base, complaintDate: '2024-03-01' }).flags.some((f) => f.text.includes('limitation'))).toBe(false);
    expect(computeEntitlements({ ...base, complaintDate: '2025-03-01' }).flags.some((f) => f.text.includes('limitation'))).toBe(true);
  });
});

describe('Decision engine guardrails', () => {
  const a = analyse(CASES[0]);
  const opts = buildOptions(a);
  it('Option B never discounts protected wages', () => {
    const b = opts.find((o) => o.id === 'B')!;
    for (const l of b.lines.filter((l) => l.protected)) expect(l.offered).toBe(l.statutory);
  });
  it('Option B respects the negotiable floor', () => {
    expect(opts.find((o) => o.id === 'B')!.negotiableRatio).toBeGreaterThanOrEqual(NEGOTIABLE_FLOOR);
  });
  it('ranks options 1..3 with exactly one AI pick', () => {
    expect(opts.map((o) => o.rank).sort()).toEqual([1, 2, 3]);
  });
  it('employer acceptance falls as the employer is asked for more', () => {
    const lo = predictSettlement({ ...a.baseCase, offerRatio: 0.85 });
    const hi = predictSettlement({ ...a.baseCase, offerRatio: 1.0 });
    expect(lo).toBeGreaterThan(hi);
  });
});
