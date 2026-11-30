/**
 * Demo conciliation queue. ALL PEOPLE, EMPLOYERS AND RECORDS ARE FICTIONAL (synthetic demo data).
 * In production these would arrive from the complaint intake channel + the contract and WPS registries.
 */
import type { CaseFacts, WpsRecord } from '../engine/labourLaw';

export interface Evidence {
  contractRegistered: boolean;
  wpsStatements: boolean;
  terminationLetter: boolean;
  timesheets: boolean;
  payslips: boolean;
}

export interface DemoCase {
  id: string;
  filed: string; // ISO date complaint filed (14-day conciliation clock starts)
  worker: { name: string; role: string; nameAr: string };
  employer: { name: string; nameAr: string; sector: string; category: 1 | 2 | 3; priorDisputes: number };
  complaint: string;
  lang: 'en' | 'ar';
  facts: CaseFacts;
  evidence: Evidence;
}

export const TODAY = '2026-11-30';

export function evidenceScore(e: Evidence) {
  return +(0.3 * +e.contractRegistered + 0.3 * +e.wpsStatements + 0.15 * +e.terminationLetter + 0.1 * +e.timesheets + 0.15 * +e.payslips).toFixed(2);
}

/** Build a 12-month WPS series ending at `lastMonth` (YYYY-MM) with per-month overrides. */
function wps(lastMonth: string, expected: number, overrides: Record<string, Partial<WpsRecord>> = {}, n = 12): WpsRecord[] {
  let y = +lastMonth.slice(0, 4), m = +lastMonth.slice(5, 7);
  const out: WpsRecord[] = [];
  for (let i = 0; i < n; i++) {
    const key = `${y}-${String(m).padStart(2, '0')}`;
    out.unshift({ month: key, expected, paid: expected, paidDay: 3 + ((y * 7 + m * 3) % 5), ...overrides[key] });
    m--;
    if (m === 0) { m = 12; y--; }
  }
  return out;
}

const base = { unpaidAbsenceDays: 0, overtimeHours: 0, ticketOwed: false, ticketAmount: 0, employeeDebts: 0, finalMonthDaysWorked: 0, finalMonthPaid: true };

export const CASES: DemoCase[] = [
  {
    id: 'MZ-2026-04172',
    filed: '2026-11-24',
    worker: { name: 'Arjun Menon', nameAr: 'أرجون مينون', role: 'Site Supervisor' },
    employer: { name: 'Falcon Ridge Contracting LLC', nameAr: 'فالكون ريدج للمقاولات ذ.م.م', sector: 'construction', category: 2, priorDisputes: 1 },
    lang: 'en',
    complaint:
      'My name is Arjun. I worked as a site supervisor with Falcon Ridge Contracting since June 2021. My basic salary is AED 4,500 and with housing and transport my total salary is AED 6,500. They only paid half salary in September and nothing for October. On 10 November 2026 they terminated me without any notice. They refuse to pay my end of service gratuity and my 14 days of annual leave. I also worked 40 hours overtime in October that was never paid. I have a family to support, please help.',
    facts: {
      ...base,
      basicMonthly: 4500, allowancesMonthly: 2000, startDate: '2021-06-01', endDate: '2026-11-10',
      terminationType: 'terminated_no_notice', noticeDaysContract: 30, noticeDaysServed: 0, unusedLeaveDays: 14, overtimeHours: 40,
      finalMonthDaysWorked: 10, finalMonthPaid: false, complaintDate: '2026-11-24',
      wps: wps('2026-10', 6500, { '2026-03': { paidDay: 19 }, '2026-06': { paidDay: 22 }, '2026-09': { paid: 3250, paidDay: 18 }, '2026-10': { paid: 0, paidDay: null } }),
    },
    evidence: { contractRegistered: true, wpsStatements: true, terminationLetter: false, timesheets: true, payslips: true },
  },
  {
    id: 'MZ-2026-04168',
    filed: '2026-11-22',
    worker: { name: 'Maria Santos', nameAr: 'ماريا سانتوس', role: 'Front Office Associate' },
    employer: { name: 'Desert Bloom Hospitality LLC', nameAr: 'ديزرت بلوم للضيافة ذ.م.م', sector: 'hospitality', category: 1, priorDisputes: 0 },
    lang: 'en',
    complaint:
      'I resigned from Desert Bloom Hospitality and served my full 30 days notice. My last day was 31 October 2026. I joined the hotel in February 2019. My basic salary is AED 3,200. The company has still not paid my gratuity for more than 7 years of service and I have 22 days of annual leave remaining which they say they will not pay.',
    facts: {
      ...base,
      basicMonthly: 3200, allowancesMonthly: 1800, startDate: '2019-02-10', endDate: '2026-10-31',
      terminationType: 'resigned', noticeDaysContract: 30, noticeDaysServed: 30, unusedLeaveDays: 22, complaintDate: '2026-11-22',
      wps: wps('2026-10', 5000),
    },
    evidence: { contractRegistered: true, wpsStatements: true, terminationLetter: true, timesheets: false, payslips: true },
  },
  {
    id: 'MZ-2026-04155',
    filed: '2026-11-19',
    worker: { name: 'Mohammed Rafiq', nameAr: 'محمد رفيق', role: 'Mason' },
    employer: { name: 'Crescent Stone Builders LLC', nameAr: 'كريسنت ستون للبناء ذ.م.م', sector: 'construction', category: 3, priorDisputes: 6 },
    lang: 'ar',
    complaint:
      'لم أستلم راتبي منذ أربعة أشهر. تم إنهاء خدمتي دون إشعار مسبق. الشركة ترفض دفع تذكرة العودة إلى بلدي. أرجو مساعدتي في هذه الشكوى.',
    facts: {
      ...base,
      basicMonthly: 1400, allowancesMonthly: 600, startDate: '2023-01-15', endDate: '2026-11-05',
      terminationType: 'terminated_no_notice', noticeDaysContract: 30, noticeDaysServed: 0, unusedLeaveDays: 0, ticketOwed: true, ticketAmount: 1250,
      finalMonthDaysWorked: 5, finalMonthPaid: false, complaintDate: '2026-11-19',
      wps: wps('2026-10', 2000, { '2026-04': { paidDay: 25 }, '2026-05': { paidDay: 28 }, '2026-07': { paid: 0, paidDay: null }, '2026-08': { paid: 0, paidDay: null }, '2026-09': { paid: 0, paidDay: null }, '2026-10': { paid: 0, paidDay: null } }),
    },
    evidence: { contractRegistered: true, wpsStatements: true, terminationLetter: false, timesheets: false, payslips: false },
  },
  {
    id: 'MZ-2026-04149',
    filed: '2026-11-18',
    worker: { name: 'Daniel Okafor', nameAr: 'دانيال أوكافور', role: 'Senior Systems Engineer' },
    employer: { name: 'Gulfline Systems LLC', nameAr: 'جلف لاين للأنظمة ذ.م.م', sector: 'technology', category: 1, priorDisputes: 1 },
    lang: 'en',
    complaint:
      'I was dismissed on 20 October 2026 one week after I raised a formal complaint about unpaid bonuses. I believe this dismissal is illegal and revenge for my complaint. My contract says 90 days notice but they asked me to leave immediately. I joined in April 2016. My basic salary is AED 22,000 and I have 30 days of annual leave not taken. They have not paid my gratuity.',
    facts: {
      ...base,
      basicMonthly: 22000, allowancesMonthly: 11000, startDate: '2016-04-01', endDate: '2026-10-20',
      terminationType: 'unlawful_dismissal_alleged', noticeDaysContract: 90, noticeDaysServed: 0, unusedLeaveDays: 30, complaintDate: '2026-11-18',
      wps: wps('2026-10', 33000, { '2026-10': { paid: 22000, paidDay: 2 } }),
    },
    evidence: { contractRegistered: true, wpsStatements: true, terminationLetter: true, timesheets: false, payslips: true },
  },
  {
    id: 'MZ-2026-04161',
    filed: '2026-11-21',
    worker: { name: 'Priya Nair', nameAr: 'بريا ناير', role: 'Staff Nurse' },
    employer: { name: 'Oasis Care Medical Centre LLC', nameAr: 'مركز أويسس كير الطبي ذ.م.م', sector: 'healthcare', category: 2, priorDisputes: 2 },
    lang: 'en',
    complaint:
      'My contract ended on 15 November 2026 and was not renewed. During the last months we worked 12 hours every day but they pay only 8 hours. I calculated 120 hours overtime from my rota. I also have 18 days of annual leave. They paid my gratuity but nothing for overtime or leave.',
    facts: {
      ...base,
      basicMonthly: 7000, allowancesMonthly: 4000, startDate: '2022-08-01', endDate: '2026-11-15',
      terminationType: 'contract_expiry', noticeDaysContract: 30, noticeDaysServed: 30, unusedLeaveDays: 18, overtimeHours: 120, complaintDate: '2026-11-21',
      wps: wps('2026-10', 11000, { '2026-08': { paidDay: 17 } }),
    },
    evidence: { contractRegistered: true, wpsStatements: true, terminationLetter: true, timesheets: true, payslips: true },
  },
  {
    id: 'MZ-2026-04176',
    filed: '2026-11-27',
    worker: { name: 'Ahmed Hassan', nameAr: 'أحمد حسن', role: 'Delivery Driver' },
    employer: { name: 'Swift Lane Logistics LLC', nameAr: 'سويفت لين للخدمات اللوجستية ذ.م.م', sector: 'logistics', category: 2, priorDisputes: 3 },
    lang: 'en',
    complaint:
      'Salary is delayed for more than 2 months and the WPS shows no transfer. I served my notice and my last day was 20 November 2026. My basic salary is AED 2,800 and total salary is AED 4,000. I joined in March 2022. I want my salary and my gratuity.',
    facts: {
      ...base,
      basicMonthly: 2800, allowancesMonthly: 1200, startDate: '2022-03-01', endDate: '2026-11-20',
      terminationType: 'terminated_with_notice', noticeDaysContract: 30, noticeDaysServed: 30, unusedLeaveDays: 6, complaintDate: '2026-11-27',
      finalMonthDaysWorked: 20, finalMonthPaid: false,
      wps: wps('2026-10', 4000, { '2026-09': { paid: 0, paidDay: null }, '2026-10': { paid: 0, paidDay: null } }),
    },
    evidence: { contractRegistered: true, wpsStatements: true, terminationLetter: true, timesheets: false, payslips: false },
  },
  {
    id: 'MZ-2026-04130',
    filed: '2026-11-17',
    worker: { name: 'Li Wei', nameAr: 'لي وي', role: 'Store Cashier' },
    employer: { name: 'Palm Mart Retail LLC', nameAr: 'بالم مارت للتجزئة ذ.م.م', sector: 'retail', category: 2, priorDisputes: 0 },
    lang: 'en',
    complaint:
      'I resigned and left on 5 November 2026 because I got a new job. I could not serve the notice. The company is holding my end of service benefits and my leave salary for 12 days. I joined the company in May 2023.',
    facts: {
      ...base,
      basicMonthly: 2500, allowancesMonthly: 1000, startDate: '2023-05-14', endDate: '2026-11-05',
      terminationType: 'resigned', noticeDaysContract: 30, noticeDaysServed: 0, unusedLeaveDays: 12, employeeDebts: 800, complaintDate: '2026-11-17',
      finalMonthDaysWorked: 5, finalMonthPaid: false,
      wps: wps('2026-10', 3500),
    },
    evidence: { contractRegistered: true, wpsStatements: true, terminationLetter: false, timesheets: false, payslips: true },
  },
  {
    id: 'MZ-2026-04181',
    filed: '2026-11-28',
    worker: { name: 'Joseph Mensah', nameAr: 'جوزيف منساه', role: 'Security Guard' },
    employer: { name: 'Sentinel Shield Security Services LLC', nameAr: 'سنتينل شيلد للخدمات الأمنية ذ.م.م', sector: 'facilities', category: 3, priorDisputes: 4 },
    lang: 'en',
    complaint:
      'I joined in February 2026. They terminated me on 15 November 2026 without notice. I have not been paid for two months. They did not pay me for the night shift extra hours either, about 60 hours of overtime.',
    facts: {
      ...base,
      basicMonthly: 1800, allowancesMonthly: 700, startDate: '2026-02-01', endDate: '2026-11-15',
      terminationType: 'terminated_no_notice', noticeDaysContract: 30, noticeDaysServed: 0, unusedLeaveDays: 0, overtimeHours: 60, complaintDate: '2026-11-28',
      finalMonthDaysWorked: 15, finalMonthPaid: false,
      wps: wps('2026-10', 2500, { '2026-09': { paid: 0, paidDay: null }, '2026-10': { paid: 0, paidDay: null } }, 9),
    },
    evidence: { contractRegistered: true, wpsStatements: true, terminationLetter: false, timesheets: false, payslips: false },
  },
];
