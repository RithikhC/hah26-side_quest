/**
 * Rule-based entity extraction from free-text complaints (English).
 * Deterministic on purpose: extracted values are SUGGESTIONS shown next to the official
 * contract/WPS record, and the mediator confirms every one before it reaches the calculator.
 */
export interface Extracted {
  basic?: number;
  total?: number;
  startMonth?: string; // YYYY-MM
  endDate?: string; // YYYY-MM-DD
  leaveDays?: number;
  overtimeHours?: number;
  monthsUnpaid?: number;
  noticeDays?: number;
  spans: { start: number; end: number; kind: string; value: string }[];
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const num = (s: string) => +s.replace(/,/g, '');
const WORDNUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, half: 0.5 };

export function extractEntities(text: string): Extracted {
  const out: Extracted = { spans: [] };
  const add = (m: RegExpExecArray, kind: string, value: string) => out.spans.push({ start: m.index, end: m.index + m[0].length, kind, value });
  let m: RegExpExecArray | null;

  const basicRe = /basic(?:\s+salary)?(?:\s+is|\s+of|:)?\s*(?:aed|dhs?|dirhams?)?\s*([\d,]{3,7})/gi;
  while ((m = basicRe.exec(text))) { out.basic = num(m[1]); add(m, 'basic', `Basic ${m[1]}`); }

  const totalRe = /(?:total|gross|full)\s+(?:monthly\s+)?salary(?:\s+is|\s+of|:)?\s*(?:aed|dhs?|dirhams?)?\s*([\d,]{3,7})/gi;
  while ((m = totalRe.exec(text))) { out.total = num(m[1]); add(m, 'total', `Total ${m[1]}`); }

  const sinceRe = /(?:since|joined(?:\s+\w+){0,4}\s+in|from)\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(20\d\d)/gi;
  while ((m = sinceRe.exec(text))) {
    out.startMonth = `${m[2]}-${String(MONTHS[m[1].toLowerCase().slice(0, 3)]).padStart(2, '0')}`;
    add(m, 'start', out.startMonth);
  }

  const dateRe = /(?:on|dated)\s+(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(20\d\d)/gi;
  while ((m = dateRe.exec(text))) {
    out.endDate = `${m[3]}-${String(MONTHS[m[2].toLowerCase().slice(0, 3)]).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    add(m, 'end', out.endDate);
  }

  const leaveRe = /(\d{1,3})\s+days?\s+(?:of\s+)?(?:annual\s+)?(?:leave|vacation)/gi;
  while ((m = leaveRe.exec(text))) { out.leaveDays = +m[1]; add(m, 'leave', `${m[1]} leave days`); }

  const otRe = /(\d{1,3})\s+hours?\s+(?:of\s+)?(?:overtime|extra)/gi;
  while ((m = otRe.exec(text))) { out.overtimeHours = +m[1]; add(m, 'overtime', `${m[1]} OT hours`); }

  const unpaidRe = /(?:not\s+(?:been\s+)?paid|no\s+salary|nothing)\s+(?:for\s+)?(\d|one|two|three|four|five|six)\s+months?/gi;
  while ((m = unpaidRe.exec(text))) { out.monthsUnpaid = WORDNUM[m[1].toLowerCase()] ?? +m[1]; add(m, 'unpaid', `${out.monthsUnpaid} months unpaid`); }

  const noticeRe = /(\d{2})\s+days?\s+notice/gi;
  while ((m = noticeRe.exec(text))) { out.noticeDays = +m[1]; add(m, 'notice', `${m[1]} days notice`); }

  return out;
}
