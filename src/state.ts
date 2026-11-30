import { CASES, type DemoCase, type Evidence } from './data/cases';
import type { CaseFacts } from './engine/labourLaw';
import type { ClaimLabel } from './ai/text';

export interface AuditEntry { t: string; actor: 'AI' | 'MEDIATOR' | 'SYSTEM'; text: string }

export interface Decision {
  optionId: 'A' | 'B' | 'C';
  title: string;
  payout: number;
  ratio: number;
  negotiableRatio: number;
  installments: number;
  aiRecommended: 'A' | 'B' | 'C';
  pAccept: number;
  mediator: string;
  note: string;
  approvedAt: string;
  hash: string;
  lines: { key?: string; label: string; labelAr: string; statutory: number; offered: number; protected: boolean }[];
  terms: string[];
  termsAr: string[];
}

export interface CaseState {
  facts: CaseFacts;
  evidence: Evidence;
  claims: ClaimLabel[] | null; // null = not yet confirmed by mediator
  decision: Decision | null;
  audit: AuditEntry[];
  step: number;
}

const KEY = 'mizanai-state-v1';

export function initialState(): Record<string, CaseState> {
  const s: Record<string, CaseState> = {};
  for (const c of CASES) s[c.id] = { facts: structuredClone(c.facts), evidence: { ...c.evidence }, claims: null, decision: null, audit: [], step: 0 };
  return s;
}

export function loadState(): Record<string, CaseState> {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...initialState(), ...JSON.parse(raw) };
  } catch {}
  return initialState();
}
export function saveState(s: Record<string, CaseState>) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
}

export function liveCase(base: DemoCase, st: CaseState): DemoCase {
  return { ...base, facts: st.facts, evidence: st.evidence };
}

export const now = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export async function sha256(text: string) {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    // fallback (non-secure context): FNV-1a
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(16).padStart(8, '0');
  }
}
