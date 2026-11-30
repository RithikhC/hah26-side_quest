/**
 * Deterministic UAE Labour Law entitlement engine.
 * Federal Decree-Law No. 33 of 2021 (as amended, incl. Federal Decree-Law No. 9 of 2024 on Art. 54).
 *
 * DESIGN RULE: no machine-learning model ever produces an AED figure.
 * Every number in a settlement comes from this file, with the article and formula attached,
 * so a human mediator can audit it line by line.
 */

export type TerminationType =
  | 'terminated_with_notice'
  | 'terminated_no_notice'
  | 'resigned'
  | 'contract_expiry'
  | 'unlawful_dismissal_alleged';

export interface WpsRecord {
  month: string; // YYYY-MM
  expected: number; // total wage due for the month (AED)
  paid: number; // amount actually credited via WPS (AED)
  paidDay: number | null; // day of following month on which it was paid (null = never)
}

export interface CaseFacts {
  basicMonthly: number;
  allowancesMonthly: number;
  startDate: string; // ISO yyyy-mm-dd
  endDate: string; // ISO yyyy-mm-dd (last working day)
  unpaidAbsenceDays: number; // unpaid leave/absence, excluded from service (Art. 51)
  terminationType: TerminationType;
  noticeDaysContract: number; // agreed notice period (Art. 43: 30-90 days)
  noticeDaysServed: number;
  unusedLeaveDays: number;
  overtimeHours: number; // unpaid normal-day overtime hours claimed
  ticketOwed: boolean;
  ticketAmount: number;
  employeeDebts: number; // advances / loans owed by worker to employer
  wps: WpsRecord[];
  finalMonthDaysWorked: number; // days worked in the final (unpaid, partial) month not in WPS
  finalMonthPaid: boolean;
  complaintDate: string; // ISO
}

export interface LineItem {
  key: string;
  label: string;
  labelAr: string;
  article: string;
  formula: string;
  amount: number;
  /** Protected components (earned wages) are never discounted in a compromise. */
  protected: boolean;
  /** 'statutory' = computed from records; 'evidence' = depends on worker evidence the mediator must verify */
  basis: 'statutory' | 'evidence' | 'deduction';
}

export interface Flag {
  level: 'info' | 'warn' | 'risk';
  text: string;
}

export interface EntitlementResult {
  serviceDays: number;
  serviceYears: number;
  dailyBasic: number;
  dailyTotal: number;
  items: LineItem[];
  total: number;
  protectedTotal: number;
  negotiableTotal: number;
  jurisdiction: 'MOHRE' | 'COURT';
  jurisdictionNote: string;
  courtExposureArt47: number;
  flags: Flag[];
}

export const MOHRE_THRESHOLD = 50_000;
export const DAYS_PER_MONTH_BASIS = 30; // daily wage = monthly / 30 (configurable assumption, documented in README)

const round2 = (n: number) => Math.round(n * 100) / 100;

export function daysBetween(a: string, b: string): number {
  const d1 = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10));
  const d2 = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10));
  return Math.round((d2 - d1) / 86_400_000);
}

export const fmtAED = (n: number) =>
  'AED ' + n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });

/** WPS analysis: what was due vs what was credited, month by month. */
export function wpsShortfall(wps: WpsRecord[]) {
  let shortfall = 0;
  const months: { month: string; short: number }[] = [];
  for (const r of wps) {
    const s = Math.max(0, r.expected - r.paid);
    if (s > 0.5) months.push({ month: r.month, short: s });
    shortfall += s;
  }
  return { shortfall: round2(shortfall), months };
}

export function computeEntitlements(f: CaseFacts): EntitlementResult {
  const items: LineItem[] = [];
  const flags: Flag[] = [];
  const totalMonthly = f.basicMonthly + f.allowancesMonthly;
  const dailyBasic = f.basicMonthly / DAYS_PER_MONTH_BASIS;
  const dailyTotal = totalMonthly / DAYS_PER_MONTH_BASIS;

  // ---- Service length (Art. 51: unpaid absence days are not counted) ----
  const rawDays = daysBetween(f.startDate, f.endDate) + 1;
  const serviceDays = Math.max(0, rawDays - (f.unpaidAbsenceDays || 0));
  const serviceYears = serviceDays / 365;

  // ---- 1. Unpaid wages (WPS shortfall + final partial month) — PROTECTED ----
  const { shortfall, months } = wpsShortfall(f.wps);
  if (shortfall > 0) {
    items.push({
      key: 'unpaid_wages',
      label: 'Unpaid wages (WPS shortfall)',
      labelAr: 'الأجور غير المدفوعة (نظام حماية الأجور)',
      article: 'Art. 22 — wages due on time via WPS',
      formula: months.map((m) => `${m.month}: ${fmtAED(m.short)}`).join(' + '),
      amount: round2(shortfall),
      protected: true,
      basis: 'statutory',
    });
  }
  if (!f.finalMonthPaid && f.finalMonthDaysWorked > 0) {
    const amt = round2(f.finalMonthDaysWorked * dailyTotal);
    items.push({
      key: 'final_month',
      label: `Final month salary (${f.finalMonthDaysWorked} days)`,
      labelAr: `أجر الشهر الأخير (${f.finalMonthDaysWorked} يوماً)`,
      article: 'Art. 22 — wage for days worked',
      formula: `${f.finalMonthDaysWorked} days × ${fmtAED(dailyTotal)}/day (total wage ÷ 30)`,
      amount: amt,
      protected: true,
      basis: 'statutory',
    });
  }

  // ---- 2. End-of-service gratuity (Art. 51) ----
  if (serviceYears >= 1) {
    const first = Math.min(serviceYears, 5);
    const beyond = Math.max(serviceYears - 5, 0);
    const raw = first * 21 * dailyBasic + beyond * 30 * dailyBasic;
    const cap = 24 * f.basicMonthly; // total gratuity may not exceed two years' wage
    const amt = round2(Math.min(raw, cap));
    items.push({
      key: 'gratuity',
      label: 'End-of-service gratuity',
      labelAr: 'مكافأة نهاية الخدمة',
      article: 'Art. 51 — 21 days/yr (first 5 yrs), 30 days/yr thereafter, capped at 2 yrs wage',
      formula:
        `${first.toFixed(2)} yrs × 21 × ${fmtAED(dailyBasic)}` +
        (beyond > 0 ? ` + ${beyond.toFixed(2)} yrs × 30 × ${fmtAED(dailyBasic)}` : '') +
        (raw > cap ? ` → capped at ${fmtAED(cap)}` : ''),
      amount: amt,
      protected: false,
      basis: 'statutory',
    });
  } else {
    flags.push({ level: 'info', text: 'Service under 1 year — no end-of-service gratuity is due (Art. 51).' });
  }

  // ---- 3. Notice (Art. 43) ----
  const noticeContract = Math.min(90, Math.max(30, f.noticeDaysContract || 30));
  if (f.noticeDaysContract && (f.noticeDaysContract < 30 || f.noticeDaysContract > 90)) {
    flags.push({ level: 'warn', text: `Contract notice of ${f.noticeDaysContract} days is outside the 30–90 day range of Art. 43; ${noticeContract} days applied.` });
  }
  const shortDays = Math.max(0, noticeContract - (f.noticeDaysServed || 0));
  if (shortDays > 0 && (f.terminationType === 'terminated_no_notice' || f.terminationType === 'unlawful_dismissal_alleged' || f.terminationType === 'terminated_with_notice')) {
    items.push({
      key: 'notice_pay',
      label: `Pay in lieu of notice (${shortDays} days)`,
      labelAr: `بدل مهلة الإشعار (${shortDays} يوماً)`,
      article: 'Art. 43 — compensation equal to wage for the unobserved notice period',
      formula: `${shortDays} days × ${fmtAED(dailyTotal)}/day (total wage ÷ 30)`,
      amount: round2(shortDays * dailyTotal),
      protected: false,
      basis: 'statutory',
    });
  }
  if (shortDays > 0 && f.terminationType === 'resigned') {
    items.push({
      key: 'notice_owed_by_worker',
      label: `Notice not served by worker (${shortDays} days)`,
      labelAr: `بدل مهلة الإشعار المستحق على العامل (${shortDays} يوماً)`,
      article: 'Art. 43 — the party that does not observe notice compensates the other',
      formula: `− ${shortDays} days × ${fmtAED(dailyTotal)}/day`,
      amount: -round2(shortDays * dailyTotal),
      protected: false,
      basis: 'deduction',
    });
    flags.push({ level: 'warn', text: 'Worker resigned without serving full notice — notice compensation is deducted (Art. 43).' });
  }

  // ---- 4. Leave encashment (Art. 29 — on basic wage) ----
  if (f.unusedLeaveDays > 0) {
    // sanity: accrual is 30 days/yr (2 days/month in first year after 6 months)
    const maxAccrual = serviceYears >= 1 ? 30 * Math.ceil(serviceYears) : serviceDays >= 183 ? 2 * Math.floor(serviceDays / 30) : 0;
    const days = Math.min(f.unusedLeaveDays, maxAccrual);
    if (days < f.unusedLeaveDays) flags.push({ level: 'warn', text: `Claimed ${f.unusedLeaveDays} leave days exceeds maximum accrual (${maxAccrual}); capped.` });
    if (f.unusedLeaveDays > 30) flags.push({ level: 'info', text: 'Leave balance above 30 days — verify carry-forward was agreed (Art. 29).' });
    if (days > 0)
      items.push({
        key: 'leave',
        label: `Unused annual leave (${days} days)`,
        labelAr: `بدل الإجازة السنوية غير المستخدمة (${days} يوماً)`,
        article: 'Art. 29 — cash allowance for untaken leave, on basic wage',
        formula: `${days} days × ${fmtAED(dailyBasic)}/day (basic ÷ 30)`,
        amount: round2(days * dailyBasic),
        protected: false,
        basis: 'statutory',
      });
  }

  // ---- 5. Overtime (Art. 19 — +25% on normal-hours wage) ----
  if (f.overtimeHours > 0) {
    const hourly = dailyBasic / 8;
    items.push({
      key: 'overtime',
      label: `Overtime (${f.overtimeHours} hrs)`,
      labelAr: `أجر العمل الإضافي (${f.overtimeHours} ساعة)`,
      article: 'Art. 19 — hourly wage + at least 25%',
      formula: `${f.overtimeHours} h × ${fmtAED(hourly)}/h × 1.25`,
      amount: round2(f.overtimeHours * hourly * 1.25),
      protected: false,
      basis: 'evidence',
    });
    flags.push({ level: 'warn', text: 'Overtime depends on attendance evidence — mediator must verify timesheets before approval.' });
  }

  // ---- 6. Repatriation ticket (Art. 13) ----
  if (f.ticketOwed && f.ticketAmount > 0) {
    items.push({
      key: 'ticket',
      label: 'Repatriation ticket',
      labelAr: 'تذكرة العودة',
      article: 'Art. 13 — employer bears the cost of the worker’s return',
      formula: `Economy fare estimate ${fmtAED(f.ticketAmount)}`,
      amount: round2(f.ticketAmount),
      protected: false,
      basis: 'evidence',
    });
  }

  // ---- 7. Deductions ----
  if (f.employeeDebts > 0) {
    items.push({
      key: 'debts',
      label: 'Advances / loans owed by worker',
      labelAr: 'الخصومات (سلف وقروض)',
      article: 'Art. 51 — amounts owed by the worker may be deducted',
      formula: `− ${fmtAED(f.employeeDebts)}`,
      amount: -round2(f.employeeDebts),
      protected: false,
      basis: 'deduction',
    });
  }

  const total = round2(items.reduce((s, i) => s + i.amount, 0));
  const protectedTotal = round2(items.filter((i) => i.protected).reduce((s, i) => s + i.amount, 0));
  const negotiableTotal = round2(total - protectedTotal);

  // ---- Jurisdiction gate (Art. 54 as amended by Federal Decree-Law No. 9 of 2024) ----
  const jurisdiction = total <= MOHRE_THRESHOLD ? 'MOHRE' : 'COURT';
  const jurisdictionNote =
    jurisdiction === 'MOHRE'
      ? `Claim ${fmtAED(total)} ≤ AED 50,000 → MoHRE may issue a binding decision if conciliation fails.`
      : `Claim ${fmtAED(total)} > AED 50,000 → if conciliation fails, refer to the Labour Court.`;

  // ---- Art. 47 exposure (court may award up to 3 months' wage if dismissal followed a valid complaint/lawsuit) ----
  const courtExposureArt47 = f.terminationType === 'unlawful_dismissal_alleged' ? round2(3 * totalMonthly) : 0;
  if (courtExposureArt47 > 0)
    flags.push({ level: 'risk', text: `Unlawful dismissal alleged — if the dismissal followed a valid complaint, a court may award up to ${fmtAED(courtExposureArt47)} (max. 3 months’ wage, Art. 47). Not included in the statutory total.` });

  // ---- Limitation (Art. 54(9) as amended by Decree-Law 9/2024: 2 years from termination) ----
  const sinceExit = daysBetween(f.endDate, f.complaintDate);
  if (sinceExit > 730) flags.push({ level: 'risk', text: `Complaint filed ${sinceExit} days after termination — limitation risk (2 years, Art. 54(9) as amended 2024).` });

  if (total > MOHRE_THRESHOLD * 0.9 && total <= MOHRE_THRESHOLD)
    flags.push({ level: 'info', text: 'Claim is within 10% of the AED 50,000 threshold — small changes can move it to court.' });

  return {
    serviceDays,
    serviceYears,
    dailyBasic: round2(dailyBasic),
    dailyTotal: round2(dailyTotal),
    items,
    total,
    protectedTotal,
    negotiableTotal,
    jurisdiction,
    jurisdictionNote,
    courtExposureArt47,
    flags,
  };
}

/** WPS compliance & anomaly analysis (robust z-score on paid ratio). */
export interface WpsMonthAnalysis extends WpsRecord {
  status: 'paid' | 'late' | 'partial' | 'missed';
  ratio: number;
  z: number;
  anomaly: boolean;
}

export function analyseWps(wps: WpsRecord[]) {
  const ratios = wps.map((r) => (r.expected > 0 ? r.paid / r.expected : 1));
  const sorted = [...ratios].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 1;
  const mad = [...ratios.map((r) => Math.abs(r - median))].sort((a, b) => a - b)[Math.floor(ratios.length / 2)] || 0.02;
  const months: WpsMonthAnalysis[] = wps.map((r, i) => {
    const ratio = ratios[i];
    const status: WpsMonthAnalysis['status'] =
      r.paid <= 0.01 ? 'missed' : ratio < 0.98 ? 'partial' : r.paidDay !== null && r.paidDay > 15 ? 'late' : 'paid';
    const z = (0.6745 * (ratio - median)) / Math.max(mad, 0.02);
    return { ...r, status, ratio, z, anomaly: Math.abs(z) > 3.5 || status === 'missed' || status === 'partial' };
  });
  const onTime = months.filter((m) => m.status === 'paid').length;
  const compliance = months.length ? onTime / months.length : 1;
  const monthsUnpaidEq = months.reduce((s, m) => s + Math.max(0, 1 - m.ratio), 0);
  return { months, compliance, monthsUnpaidEq, firstAnomaly: months.find((m) => m.anomaly)?.month ?? null };
}
