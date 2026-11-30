/**
 * Synthetic data generator (seeded, reproducible).
 *
 * WHY SYNTHETIC: MoHRE complaint files contain personal data and are not public. We therefore
 * simulate (a) 6,000 historical conciliation outcomes and (b) 3,500 free-text complaints from a
 * documented behavioural model. The models are trained ONLY on this data; the README explains
 * how they would be retrained on real, anonymised MoHRE records.
 *
 *   npx tsx ml/generate.ts   ->  data/historical_cases.csv, data/complaints.jsonl
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { CLAIM_LABELS, type ClaimLabel } from '../src/ai/text';
import type { Termination } from '../src/ai/features';

// ---------- seeded RNG ----------
let seed = 20261130;
export const rand = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const randn = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());
const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)];
const sig = (z: number) => 1 / (1 + Math.exp(-z));
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

mkdirSync('data', { recursive: true });

// =====================================================================================
// (a) Historical conciliation outcomes
// =====================================================================================
const SECTORS = ['construction', 'hospitality', 'retail', 'logistics', 'facilities', 'healthcare', 'technology', 'manufacturing'];
const TERMS: Termination[] = ['terminated_no_notice', 'terminated_with_notice', 'resigned', 'contract_expiry', 'unlawful_dismissal_alleged'];
const TERM_W = [0.34, 0.2, 0.2, 0.12, 0.14];

function pickTerm(): Termination {
  let u = rand();
  for (let i = 0; i < TERMS.length; i++) if ((u -= TERM_W[i]) < 0) return TERMS[i];
  return TERMS[0];
}

const rows: string[] = [
  'case_id,sector,salary_monthly,tenure_years,entitlement,offer_ratio,installment,wps_compliance,months_unpaid,employer_category,prior_disputes,termination,days_since_exit,evidence_score,settled,days_to_resolution,final_ratio',
];

for (let i = 0; i < 6000; i++) {
  const sector = pick(SECTORS);
  const salary = Math.round(clamp(Math.exp(Math.log(5200) + 0.55 * randn()), 1500, 45000) / 50) * 50;
  const tenure = +clamp(Math.exp(Math.log(3.2) + 0.7 * randn()), 0.4, 18).toFixed(2);
  const cat = (rand() < 0.3 ? 1 : rand() < 0.7 ? 2 : 3) as 1 | 2 | 3;
  const prior = Math.floor(clamp(-Math.log(rand() + 1e-9) * (cat === 3 ? 2.2 : cat === 2 ? 1.0 : 0.4), 0, 15));
  const wps = +clamp((cat === 1 ? 0.92 : cat === 2 ? 0.8 : 0.62) + 0.18 * randn(), 0, 1).toFixed(2);
  const monthsUnpaid = +clamp((1 - wps) * 4 + 0.6 * randn(), 0, 8).toFixed(2);
  const term = pickTerm();
  const daysSinceExit = Math.floor(clamp(-Math.log(rand() + 1e-9) * 35, 1, 420));
  const evidence = +clamp(0.65 + 0.2 * randn() + (cat === 1 ? 0.08 : 0), 0.05, 1).toFixed(2);
  // statutory entitlement ~ wage arrears + gratuity-like component + notice
  const ent = Math.round(
    salary * monthsUnpaid +
      (tenure >= 1 ? Math.min(tenure, 5) * 0.7 * salary * 0.65 + Math.max(tenure - 5, 0) * salary * 0.65 : 0) +
      (term === 'terminated_no_notice' || term === 'unlawful_dismissal_alleged' ? salary : 0) +
      rand() * salary * 0.6,
  );
  // historical offers: mixture of full-statutory offers and compromises
  const offer = +(rand() < 0.25 ? 1 : clamp(0.6 + rand() * 0.4, 0.6, 1)).toFixed(2);
  const inst = (rand() < 0.22 ? 1 : 0) as 0 | 1;
  const unlawful = term === 'unlawful_dismissal_alleged' ? 1 : 0;

  // ---- behavioural ground truth: both parties must accept ----
  const pWorker = sig(1.6 + 20 * (offer - 0.85) + 0.45 * monthsUnpaid - 1.4 * inst - 1.5 * unlawful - 1.6 * (evidence - 0.6) + 0.3 * Math.log1p(daysSinceExit / 30));
  const pEmployer = sig(
    1.7 - 18 * (offer - 0.85) + 3.0 * (wps - 0.6) - 0.7 * prior + 0.8 * inst - 0.8 * Math.log(Math.max(ent, 500) / 15000) +
      2.2 * (evidence - 0.5) + (cat === 1 ? 0.7 : cat === 3 ? -0.8 : 0) - 0.5 * unlawful,
  );
  const settled = rand() < pWorker * pEmployer ? 1 : 0;

  let days: number, finalRatio: number;
  if (settled) {
    days = Math.round(clamp(3 + -Math.log(rand() + 1e-9) * 6 + (inst ? 0 : 0), 2, 14));
    finalRatio = offer;
  } else {
    // escalated: MoHRE binding decision (<=50k) or Labour Court (>50k)
    days = ent <= 50000 ? Math.round(clamp(35 + 25 * rand() + 20 * randn() ** 2, 20, 120)) : Math.round(clamp(120 + 90 * rand() + 60 * randn() ** 2, 75, 420));
    const award = clamp(0.55 + 0.4 * evidence + 0.08 * randn(), 0.2, 1);
    const collection = clamp(0.35 + 0.65 * wps + 0.1 * randn(), 0.1, 1); // insolvent employers often never pay
    finalRatio = +(award * collection).toFixed(2);
  }
  rows.push(
    [
      `H${String(i + 1).padStart(5, '0')}`, sector, salary, tenure, ent, offer, inst, wps, monthsUnpaid, cat, prior, term, daysSinceExit, evidence, settled, days, finalRatio,
    ].join(','),
  );
}
writeFileSync('data/historical_cases.csv', rows.join('\n'));
console.log(`historical_cases.csv: ${rows.length - 1} rows`);

// =====================================================================================
// (b) Free-text complaints (multi-label). Phrasing families 0-5 + ar0/ar2 => train; 6-7 + ar1 => test.
//     Splitting by phrasing family (not by row) checks generalisation to wordings never seen in training.
// =====================================================================================
const P: Record<ClaimLabel, { en: string[]; ar: string[] }> = {
  unpaid_wages: {
    en: [
      'I have not received my salary for {n} months.',
      'The company stopped paying my wages since {m}.',
      'My salary for {m} and {m2} is still pending.',
      'They only paid half salary last month and nothing this month.',
      'Salary is delayed for more than {n} months and the WPS shows no transfer.',
      'Employer owes me {n} months pay, they keep saying next week.',
      'No money credited to my bank account for {m}, my wages are outstanding.',
      'I am working but they did not pay me anything for the last {n} months, salary arrears.',
    ],
    ar: ['لم أستلم راتبي منذ {n} أشهر.', 'الشركة لم تدفع أجري عن شهر {m} والراتب متأخر.', 'صاحب العمل لم يحول الراتب إلى حسابي البنكي منذ {n} أشهر.'],
  },
  gratuity: {
    en: [
      'They refuse to pay my end of service gratuity.',
      'I worked {y} years and the company is not giving my gratuity.',
      'My end-of-service benefits were not paid after I left.',
      'HR says I am not eligible for gratuity but I completed {y} years.',
      'The final settlement does not include my service benefit.',
      'Company is holding my EOSB amount.',
      'I want my gratuity money for {y} years of service.',
      'They calculated my end of service wrong and paid much less than my entitlement for {y} years.',
    ],
    ar: ['الشركة رفضت دفع مكافأة نهاية الخدمة.', 'عملت {y} سنوات ولم أحصل على مكافأة نهاية الخدمة.', 'أطالب بمستحقات نهاية الخدمة عن {y} سنوات عمل.'],
  },
  notice_pay: {
    en: [
      'They terminated me without any notice.',
      'I was fired the same day with no notice period.',
      'My contract says {d} days notice but they asked me to leave immediately.',
      'Company ended my employment without giving notice or notice pay.',
      'Termination letter given on the last day, no notice served.',
      'They did not pay the notice period salary after terminating me.',
      'Manager told me not to come from tomorrow, no prior notice at all.',
      'I received no notice before dismissal and no compensation in lieu of notice.',
    ],
    ar: ['تم إنهاء خدمتي دون إشعار مسبق.', 'لم يتم دفع بدل مهلة الإشعار بعد إنهاء العقد.', 'تم فصلي فوراً بدون إشعار ولم أحصل على بدل الإشعار.'],
  },
  leave_encashment: {
    en: [
      'I have {l} days of annual leave that were never paid.',
      'My unused vacation days are not included in the final settlement.',
      'They did not pay my leave salary for {l} days.',
      'Annual leave balance of {l} days pending encashment.',
      'I did not take leave for {y} years and they refuse to pay leave balance.',
      'Company is not paying my accrued holidays.',
      'Leave encashment for my remaining vacation is missing.',
      'I want payment for the {l} vacation days I could not use because of work pressure.',
    ],
    ar: ['لدي رصيد إجازة سنوية {l} يوماً غير مدفوع.', 'لم تدفع الشركة بدل الإجازة السنوية المتبقية.', 'أطالب ببدل الإجازة السنوية عن {l} يوماً.'],
  },
  overtime: {
    en: [
      'I worked {h} hours overtime and it was not paid.',
      'We work 12 hours every day but they pay only 8 hours.',
      'Extra hours on Fridays were never compensated.',
      'My overtime for {m} is unpaid.',
      'I was forced to do extra shifts without overtime pay.',
      'Night shift extra hours not added to my salary.',
      'They promised overtime payment for the project but never paid it.',
      'Working beyond normal hours for months with zero additional pay, about {h} hours.',
    ],
    ar: ['عملت ساعات إضافية دون أجر.', 'لم تدفع الشركة أجر العمل الإضافي لمدة {h} ساعة.', 'أعمل ساعات إضافية كل يوم بدون أجر إضافي.'],
  },
  unlawful_termination: {
    en: [
      'I was fired because I complained to the ministry.',
      'They dismissed me unfairly after I asked for my salary.',
      'My termination is arbitrary, there was no valid reason.',
      'I believe this dismissal is illegal and revenge for my complaint.',
      'They terminated me after I got sick, which is unfair.',
      'Fired without reason after reporting safety issues.',
      'The termination was abusive and I want compensation.',
      'They let me go only because I refused to sign a lower salary contract, this is unfair dismissal.',
    ],
    ar: ['تم فصلي تعسفياً بعد تقديم شكوى.', 'إنهاء خدمتي كان بدون سبب مشروع وأطلب التعويض.', 'تم فصلي بشكل تعسفي وغير قانوني.'],
  },
  repatriation_ticket: {
    en: [
      'The company refuses to pay my ticket back home.',
      'They will not provide my return air ticket.',
      'I need my repatriation ticket to go back to my country.',
      'Employer is not booking my flight home as per contract.',
      'My annual ticket and return ticket were not given.',
      'Who will pay for my flight home? Company says it is my problem.',
      'No air ticket provided after cancellation of my visa.',
      'They asked me to buy my own ticket to return home even though contract says company pays.',
    ],
    ar: ['الشركة ترفض دفع تذكرة العودة إلى بلدي.', 'لم يتم توفير تذكرة الطيران للعودة.', 'أطالب بتذكرة السفر للعودة إلى بلدي.'],
  },
};
const BACKGROUND = [
  'I am working as a {job} in {city}.',
  'I joined the company in {yr}.',
  'Please help me, I have family to support.',
  'I tried to talk to HR many times.',
  'My visa will be cancelled soon.',
  'I have all the documents and payslips.',
  'This is very stressful for me.',
  'The manager is not answering my calls.',
  'My basic salary is AED {s} per month.',
  'I am requesting the ministry to take action.',
];
const BACKGROUND_AR = ['أعمل في الشركة منذ سنوات.', 'أرجو مساعدتي في هذه الشكوى.', 'لدي جميع المستندات.'];
const JOBS = ['electrician', 'driver', 'cook', 'site supervisor', 'cashier', 'nurse', 'accountant', 'security guard', 'mason', 'sales executive'];
const CITIES = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Al Ain', 'Ras Al Khaimah'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November'];

function fill(t: string) {
  return t
    .replace('{n}', String(1 + Math.floor(rand() * 5)))
    .replace('{m2}', pick(MONTHS))
    .replace('{m}', pick(MONTHS))
    .replace('{y}', String(1 + Math.floor(rand() * 9)))
    .replace('{d}', pick(['30', '60', '90']))
    .replace('{l}', String(5 + Math.floor(rand() * 40)))
    .replace('{h}', String(10 + Math.floor(rand() * 90)))
    .replace('{job}', pick(JOBS))
    .replace('{city}', pick(CITIES))
    .replace('{yr}', String(2015 + Math.floor(rand() * 10)))
    .replace('{s}', String(1500 + Math.floor(rand() * 60) * 100));
}
function typo(s: string) {
  if (rand() > 0.35) return s;
  const w = s.split(' ');
  const i = Math.floor(rand() * w.length);
  if (w[i].length > 4) {
    const j = 1 + Math.floor(rand() * (w[i].length - 2));
    w[i] = w[i].slice(0, j) + w[i][j + 1] + w[i][j] + w[i].slice(j + 2);
  }
  return w.join(' ');
}

const out: string[] = [];
for (let i = 0; i < 3500; i++) {
  const split = rand() < 0.75 ? 'train' : 'test';
  const arabic = rand() < 0.18;
  const k = rand() < 0.35 ? 1 : rand() < 0.7 ? 2 : 3;
  const labels = new Set<ClaimLabel>();
  while (labels.size < k) {
    // realistic co-occurrence: unpaid wages & gratuity are the most common
    const r = rand();
    labels.add(r < 0.3 ? 'unpaid_wages' : r < 0.52 ? 'gratuity' : r < 0.67 ? 'notice_pay' : r < 0.79 ? 'leave_encashment' : r < 0.88 ? 'overtime' : r < 0.95 ? 'unlawful_termination' : 'repatriation_ticket');
  }
  const sentences: string[] = [];
  for (const l of labels) {
    if (arabic) sentences.push(fill(P[l].ar[split === 'train' ? (rand() < 0.5 ? 0 : 2) : 1]));
    else sentences.push(typo(fill(P[l].en[split === 'train' ? Math.floor(rand() * 6) : 6 + Math.floor(rand() * 2)])));
  }
  const nb = Math.floor(rand() * 3);
  for (let b = 0; b < nb; b++) sentences.splice(Math.floor(rand() * (sentences.length + 1)), 0, fill(arabic ? pick(BACKGROUND_AR) : pick(BACKGROUND)));
  out.push(JSON.stringify({ id: `C${i + 1}`, split, lang: arabic ? 'ar' : 'en', text: sentences.join(' '), labels: CLAIM_LABELS.filter((l) => labels.has(l)) }));
}
writeFileSync('data/complaints.jsonl', out.join('\n'));
console.log(`complaints.jsonl: ${out.length} rows`);
