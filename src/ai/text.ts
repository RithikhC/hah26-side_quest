/** Shared text pipeline (used identically at training time in ml/train.ts and at inference time in the browser). */

export const CLAIM_LABELS = [
  'unpaid_wages',
  'gratuity',
  'notice_pay',
  'leave_encashment',
  'overtime',
  'unlawful_termination',
  'repatriation_ticket',
] as const;
export type ClaimLabel = (typeof CLAIM_LABELS)[number];

export const CLAIM_LABEL_NAMES: Record<ClaimLabel, { en: string; ar: string; article: string }> = {
  unpaid_wages: { en: 'Unpaid wages', ar: 'أجور غير مدفوعة', article: 'Art. 22' },
  gratuity: { en: 'End-of-service gratuity', ar: 'مكافأة نهاية الخدمة', article: 'Art. 51' },
  notice_pay: { en: 'Notice pay', ar: 'بدل الإشعار', article: 'Art. 43' },
  leave_encashment: { en: 'Leave encashment', ar: 'بدل الإجازة', article: 'Art. 29' },
  overtime: { en: 'Overtime', ar: 'العمل الإضافي', article: 'Art. 19' },
  unlawful_termination: { en: 'Unlawful dismissal', ar: 'فصل تعسفي', article: 'Art. 47' },
  repatriation_ticket: { en: 'Repatriation ticket', ar: 'تذكرة العودة', article: 'Art. 13' },
};

const STOP = new Set(
  'the a an and or to of in on for my me i is was were be been have has had it this that with at by from as are not no they them their we our you your he she his her its so but if then than also please sir madam dear am do did does'.split(' '),
);

/** Normalise Arabic letter variants and strip diacritics so spelling variants share tokens. */
function normaliseArabic(s: string) {
  return s
    .replace(/[ً-ْـ]/g, '')
    .replace(/[إأآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');
}

/** crude stemming for English plurals / -ing so "salaries/salary" and "paying/paid" overlap */
export const stem = (w: string) => (/^[a-z]+$/.test(w) ? w.replace(/(ies)$/, 'y').replace(/(ing|ed|s)$/, '') : w);
/** Normalise a single surface word exactly as tokenize() does (used for highlighting). */
export const normWord = (w: string) => stem(normaliseArabic(w.toLowerCase()));

export function tokenize(text: string): string[] {
  const t = normaliseArabic(text.toLowerCase()).replace(/[0-9٠-٩]+/g, ' ');
  const words = t.split(/[^\p{L}]+/u).filter((w) => w.length > 1 && !STOP.has(w));
  const stems = words.map(stem);
  const out = [...stems];
  for (let i = 0; i < stems.length - 1; i++) out.push(stems[i] + '_' + stems[i + 1]);
  return out;
}

export interface TfidfModel {
  vocab: Record<string, number>;
  idf: number[];
}

export function vectorize(tokens: string[], m: TfidfModel): Map<number, number> {
  const tf = new Map<number, number>();
  for (const tok of tokens) {
    const idx = m.vocab[tok];
    if (idx !== undefined) tf.set(idx, (tf.get(idx) ?? 0) + 1);
  }
  let norm = 0;
  for (const [i, c] of tf) {
    const v = (1 + Math.log(c)) * m.idf[i];
    tf.set(i, v);
    norm += v * v;
  }
  norm = Math.sqrt(norm) || 1;
  for (const [i, v] of tf) tf.set(i, v / norm);
  return tf;
}

export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
