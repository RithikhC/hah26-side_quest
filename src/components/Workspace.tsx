import React, { useEffect, useMemo, useState } from 'react';
import { CASES, evidenceScore, type Evidence } from '../data/cases';
import { liveCase, now, sha256, type CaseState, type Decision } from '../state';
import { analyse, buildOptions, frontier, NEGOTIABLE_FLOOR, ACCEPT_LOW, type SettlementOption } from '../engine/options';
import { classifyComplaint, explainSettlement, predictSides } from '../ai/models';
import { extractEntities } from '../ai/extract';
import { CLAIM_LABELS, CLAIM_LABEL_NAMES, normWord, type ClaimLabel } from '../ai/text';
import { fmtAED, type CaseFacts, type TerminationType } from '../engine/labourLaw';
import { aed, pct, Gauge, Flag, Thinking } from './ui';
import Draft from './Draft';
import { go } from '../App';

const STEPS = [
  ['AI intake', 'Parse & reconcile'],
  ['Entitlements', 'Deterministic engine'],
  ['Risk & precedents', 'Predict & explain'],
  ['Decide', 'Human approves'],
  ['Settlement', 'Bilingual draft'],
];

const ITEM_TO_CLAIM: Record<string, ClaimLabel> = { unpaid_wages: 'unpaid_wages', final_month: 'unpaid_wages', gratuity: 'gratuity', notice_pay: 'notice_pay', leave: 'leave_encashment', overtime: 'overtime', ticket: 'repatriation_ticket' };
const TERM_LABEL: Record<TerminationType, string> = {
  terminated_no_notice: 'Terminated by employer — no notice',
  terminated_with_notice: 'Terminated by employer — with notice',
  resigned: 'Resigned by worker',
  contract_expiry: 'Contract expired',
  unlawful_dismissal_alleged: 'Unlawful dismissal alleged',
};

type Props = { id: string; st: CaseState; update: (f: (s: CaseState) => CaseState) => void; routeStep?: number };

export default function Workspace({ id, st, update, routeStep }: Props) {
  const base = CASES.find((c) => c.id === id)!;
  const c = liveCase(base, st);
  const a = useMemo(() => analyse(c), [st.facts, st.evidence]);
  const [step, setStepRaw] = useState(routeStep ?? st.step ?? 0);
  useEffect(() => { if (routeStep !== undefined) setStepRaw(routeStep); }, [routeStep]);
  const setStep = (n: number) => { setStepRaw(n); update((s) => ({ ...s, step: n })); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const log = (actor: 'AI' | 'MEDIATOR' | 'SYSTEM', text: string) => update((s) => ({ ...s, audit: [...s.audit, { t: now(), actor, text }] }));

  return (
    <div className="fade">
      <div className="topbar">
        <div>
          <div className="row small muted"><a href="#/queue" style={{ color: 'inherit' }}>Queue</a> / <span className="mono">{c.id}</span></div>
          <h1 className="h1">{c.worker.name} <span className="muted" style={{ fontWeight: 500 }}>vs</span> {c.employer.name}</h1>
          <div className="row mt8 wrap">
            <span className="badge b-gray">{c.worker.role}</span>
            <span className="badge b-gray">{c.employer.sector}</span>
            <span className="badge b-gray">Employer cat. {c.employer.category} · {c.employer.priorDisputes} prior disputes</span>
            {a.ent.jurisdiction === 'MOHRE' ? <span className="badge b-teal">MoHRE binding authority</span> : <span className="badge b-red">Labour Court referral</span>}
            <span className={`badge ${a.slaDaysLeft <= 3 ? 'b-red' : 'b-gold'}`}>⏱ {a.slaDaysLeft} of 14 days left</span>
            {st.decision && <span className="badge b-green">✓ Approved by {st.decision.mediator}</span>}
          </div>
        </div>
        <div className="right">
          <div className="xs muted">Statutory total</div>
          <div className="big" style={{ color: '#b7791f' }}>{aed(a.ent.total)}</div>
        </div>
      </div>

      <div className="stepper">
        {STEPS.map(([t1, t2], i) => (
          <div key={t1} className={`step ${i === step ? 'active' : ''} ${i < step ? 'done' : ''}`} onClick={() => setStep(i)}>
            <div className="n">{i < step ? '✓' : i + 1}</div>
            <div><div className="t1">{t1}</div><div className="t2">{t2}</div></div>
          </div>
        ))}
      </div>

      {step === 0 && <Intake c={c} st={st} a={a} update={update} log={log} next={() => setStep(1)} />}
      {step === 1 && <Entitlements c={c} st={st} a={a} update={update} log={log} next={() => setStep(2)} />}
      {step === 2 && <Risk a={a} next={() => setStep(3)} />}
      {step === 3 && <Decide c={c} st={st} a={a} update={update} log={log} next={() => setStep(4)} />}
      {step === 4 && <Draft c={c} st={st} a={a} back={() => setStep(3)} />}
    </div>
  );
}

type StepProps = { c: ReturnType<typeof liveCase>; st: CaseState; a: ReturnType<typeof analyse>; update: Props['update']; log: (actor: 'AI' | 'MEDIATOR' | 'SYSTEM', t: string) => void; next: () => void };

// =====================================================================================================
// STEP 1 — AI INTAKE
// =====================================================================================================
function Intake({ c, st, a, update, log, next }: StepProps) {
  const [ready, setReady] = useState(!!st.claims);
  useEffect(() => { if (!ready) { const t = setTimeout(() => setReady(true), 1100); return () => clearTimeout(t); } }, []);
  const cls = useMemo(() => classifyComplaint(c.complaint), [c.complaint]);
  const ext = useMemo(() => extractEntities(c.complaint), [c.complaint]);
  // hybrid: classifier tags + claims implied by extracted entities
  const entityClaims: ClaimLabel[] = [
    ...(ext.leaveDays !== undefined ? ['leave_encashment' as const] : []),
    ...(ext.overtimeHours !== undefined ? ['overtime' as const] : []),
    ...(ext.monthsUnpaid !== undefined ? ['unpaid_wages' as const] : []),
  ];
  const aiClaims = [...new Set([...cls.preds.filter((p) => p.prob >= 0.5).map((p) => p.label), ...entityClaims])];
  const [claims, setClaims] = useState<ClaimLabel[]>(st.claims ?? aiClaims);
  const toggle = (l: ClaimLabel) => setClaims((x) => (x.includes(l) ? x.filter((y) => y !== l) : [...x, l]));

  // unclaimed-but-due entitlements (worker-protective)
  const due = [...new Set(a.ent.items.filter((i) => i.amount > 0 && ITEM_TO_CLAIM[i.key]).map((i) => ITEM_TO_CLAIM[i.key]))];
  const unclaimed = due.filter((l) => !aiClaims.includes(l));

  // highlight complaint
  const highlighted = useMemo(() => {
    const spans = [...ext.spans].sort((x, y) => x.start - y.start);
    const out: React.ReactNode[] = [];
    let pos = 0;
    const words = (txt: string, keyBase: string) =>
      txt.split(/([^\p{L}]+)/u).map((w, i) => {
        const hit = cls.wordScore[normWord(w)];
        return hit && w.length > 2 ? <mark key={keyBase + i} className="kw" title={`${CLAIM_LABEL_NAMES[hit.label].en} evidence (+${hit.score.toFixed(2)})`}>{w}</mark> : <React.Fragment key={keyBase + i}>{w}</React.Fragment>;
      });
    spans.forEach((s, i) => {
      if (s.start < pos) return;
      out.push(...words(c.complaint.slice(pos, s.start), 'p' + i));
      out.push(<mark key={'e' + i} className="ent">{c.complaint.slice(s.start, s.end)}<sup>{s.kind}</sup></mark>);
      pos = s.end;
    });
    out.push(...words(c.complaint.slice(pos), 'end'));
    return out;
  }, [c.complaint]);

  // reconciliation
  const f = c.facts;
  const wpsMonthsUnpaid = a.baseCase.monthsUnpaid;
  const recon: { field: string; claim?: string; record: string; ok: boolean | null }[] = [
    { field: 'Basic salary', claim: ext.basic ? fmtAED(ext.basic) : undefined, record: fmtAED(f.basicMonthly) + ' (MoHRE contract)', ok: ext.basic ? ext.basic === f.basicMonthly : null },
    { field: 'Total salary', claim: ext.total ? fmtAED(ext.total) : undefined, record: fmtAED(f.basicMonthly + f.allowancesMonthly), ok: ext.total ? ext.total === f.basicMonthly + f.allowancesMonthly : null },
    { field: 'Start of service', claim: ext.startMonth, record: f.startDate, ok: ext.startMonth ? f.startDate.startsWith(ext.startMonth) : null },
    { field: 'Last working day', claim: ext.endDate, record: f.endDate, ok: ext.endDate ? ext.endDate === f.endDate : null },
    { field: 'Unused leave', claim: ext.leaveDays !== undefined ? `${ext.leaveDays} days` : undefined, record: `${f.unusedLeaveDays} days (HR record)`, ok: ext.leaveDays !== undefined ? ext.leaveDays === f.unusedLeaveDays : null },
    { field: 'Overtime', claim: ext.overtimeHours !== undefined ? `${ext.overtimeHours} h` : undefined, record: f.overtimeHours ? `${f.overtimeHours} h (timesheets)` : 'no record', ok: ext.overtimeHours !== undefined ? ext.overtimeHours === f.overtimeHours : null },
    { field: 'Unpaid wages', claim: ext.monthsUnpaid !== undefined ? `${ext.monthsUnpaid} months` : undefined, record: `${wpsMonthsUnpaid.toFixed(1)} month-equivalents (WPS)`, ok: ext.monthsUnpaid !== undefined ? Math.abs(ext.monthsUnpaid - wpsMonthsUnpaid) < 0.6 : null },
  ];

  const setEv = (k: keyof Evidence) => update((s) => ({ ...s, evidence: { ...s.evidence, [k]: !s.evidence[k] } }));

  const confirm = () => {
    const ai = aiClaims;
    const added = claims.filter((l) => !ai.includes(l)), removed = ai.filter((l) => !claims.includes(l));
    update((s) => ({ ...s, claims }));
    log('AI', `Classified complaint: ${ai.map((l) => CLAIM_LABEL_NAMES[l].en).join(', ')}; extracted ${ext.spans.length} entities.`);
    if (unclaimed.length) log('AI', `Flagged statutory entitlements the worker did not mention: ${unclaimed.map((l) => CLAIM_LABEL_NAMES[l].en).join(', ')}.`);
    log('MEDIATOR', `Confirmed claim types${added.length ? `; added ${added.map((l) => CLAIM_LABEL_NAMES[l].en).join(', ')}` : ''}${removed.length ? `; removed ${removed.map((l) => CLAIM_LABEL_NAMES[l].en).join(', ')}` : ''}. Evidence score ${evidenceScore(c.evidence)}.`);
    next();
  };

  return (
    <div className="grid g-7-5">
      <div>
        <div className="card">
          <div className="between mb8">
            <h2 className="h2" style={{ margin: 0 }}>Worker complaint</h2>
            <div className="row"><span className="badge b-gray">{c.lang === 'ar' ? 'Arabic · العربية' : 'English'}</span><span className="badge b-gray">Filed {c.filed}</span></div>
          </div>
          {!ready ? <div style={{ padding: 30 }}><Thinking text="Reading complaint · classifying claims · extracting entities · cross-checking WPS…" /></div> : (
            <>
              <div className={`complaint fade ${c.lang === 'ar' ? 'rtl' : ''}`}>{highlighted}</div>
              <div className="legend mt8"><span><i style={{ background: '#b7791f' }} />Extracted entity (rule-based NER)</span><span><i style={{ background: '#7c3aed' }} />Words driving the claim classifier (model weights)</span></div>
            </>
          )}
        </div>

        {ready && (
          <div className="card mt16 fade">
            <h2 className="h2">Claim vs. official record <span className="ai-tag">AI RECONCILIATION</span></h2>
            <table className="t">
              <thead><tr><th>Field</th><th>Worker says (extracted)</th><th>Contract / WPS record</th><th></th></tr></thead>
              <tbody>
                {recon.map((r) => (
                  <tr key={r.field}>
                    <td className="muted">{r.field}</td>
                    <td>{r.claim ?? <span className="dim">not mentioned</span>}</td>
                    <td className="mono small">{r.record}</td>
                    <td>{r.ok === null ? <span className="badge b-gray">—</span> : r.ok ? <span className="badge b-green">✓ match</span> : <span className="badge b-gold">⚠ check</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="xs dim mt8">Calculations always use the official record; mismatches are surfaced for the mediator, never silently resolved.</div>
          </div>
        )}
      </div>

      <div>
        <div className="card">
          <h2 className="h2">Claim types <span className="ai-tag">AI · TF-IDF + LOGISTIC REGRESSION</span></h2>
          <div className="xs muted mb12">Pre-selected where model confidence ≥ 50% or an extracted entity implies the claim. Click to confirm or correct — your choice is logged.</div>
          {!ready ? <Thinking text="Scoring 7 claim types…" /> : (
            <div className="grid" style={{ gap: 8 }}>
              {CLAIM_LABELS.map((l) => {
                const p = cls.preds.find((x) => x.label === l)!.prob;
                const on = claims.includes(l);
                return (
                  <div key={l} className={`chip ${on ? 'on' : ''}`} onClick={() => toggle(l)} style={{ justifyContent: 'space-between' }}>
                    <span className="row"><span className="box">{on ? '✓' : ''}</span>{CLAIM_LABEL_NAMES[l].en} <span className="dim xs">{CLAIM_LABEL_NAMES[l].article}</span>{entityClaims.includes(l) && p < 0.5 && <span className="badge b-gold" style={{ fontSize: 10 }}>entity</span>}</span>
                    <span className="row" style={{ minWidth: 110 }}><span className="bar" style={{ width: 60 }}><i style={{ width: pct(p) }} /></span><span className="xs tnum">{pct(p)}</span></span>
                  </div>
                );
              })}
            </div>
          )}
          {ready && unclaimed.length > 0 && (
            <div className="mt12"><Flag level="warn">
              <b>Worker-protection alert:</b> the records show {unclaimed.map((l) => CLAIM_LABEL_NAMES[l].en).join(', ')} {unclaimed.length > 1 ? 'are' : 'is'} legally due but the worker did not mention {unclaimed.length > 1 ? 'them' : 'it'}. Included in the calculation.
            </Flag></div>
          )}
        </div>

        <div className="card mt16">
          <h2 className="h2">Evidence on file</h2>
          {([
            ['contractRegistered', 'Contract registered with MoHRE'],
            ['wpsStatements', 'WPS salary transfer statements'],
            ['terminationLetter', 'Written termination / resignation'],
            ['timesheets', 'Timesheets / attendance'],
            ['payslips', 'Payslips'],
          ] as [keyof Evidence, string][]).map(([k, l]) => (
            <div key={k} className={`chip ${c.evidence[k] ? 'on' : ''}`} style={{ width: '100%', marginBottom: 6 }} onClick={() => setEv(k)}>
              <span className="box">{c.evidence[k] ? '✓' : ''}</span>{l}
            </div>
          ))}
          <div className="between mt8 small"><span className="muted">Evidence strength (model input)</span><b>{pct(evidenceScore(c.evidence))}</b></div>
        </div>

        <button className="btn primary mt16" style={{ width: '100%', justifyContent: 'center', padding: 12 }} disabled={!ready} onClick={confirm}>
          Confirm intake & compute entitlements →
        </button>
      </div>
    </div>
  );
}

// =====================================================================================================
// STEP 2 — ENTITLEMENTS
// =====================================================================================================
function Entitlements({ c, st, a, update, log, next }: StepProps) {
  const [edit, setEdit] = useState(false);
  const f = c.facts;
  const orig = CASES.find((x) => x.id === c.id)!.facts;
  const set = <K extends keyof CaseFacts>(k: K, v: CaseFacts[K]) => {
    update((s) => ({ ...s, facts: { ...s.facts, [k]: v } }));
  };
  const num = (k: keyof CaseFacts, label: string) => (
    <div className="field"><label>{label}</label>
      <input className={`inp ${f[k] !== orig[k] ? 'changed' : ''}`} type="number" value={f[k] as number} onChange={(e) => set(k, +e.target.value as any)} onBlur={() => f[k] !== orig[k] && log('MEDIATOR', `Edited ${label}: ${orig[k]} → ${f[k]}`)} />
    </div>
  );
  const months = a.wps.months;

  return (
    <div className="grid g-7-5">
      <div>
        <div className="card">
          <div className="between mb8">
            <h2 className="h2" style={{ margin: 0 }}>Statutory entitlements <span className="badge b-teal" style={{ marginLeft: 6 }}>Deterministic · zero AI math</span></h2>
            <span className="xs muted">Federal Decree-Law No. 33 of 2021</span>
          </div>
          <table className="t">
            <thead><tr><th>Component</th><th>Legal basis & formula</th><th className="num">AED</th></tr></thead>
            <tbody>
              {a.ent.items.map((i) => (
                <tr key={i.key}>
                  <td style={{ minWidth: 170 }}>
                    <div style={{ fontWeight: 600 }}>{i.label}</div>
                    <div className="ar xs muted" style={{ textAlign: 'left' }}>{i.labelAr}</div>
                    <div className="row mt8" style={{ gap: 4 }}>
                      {i.protected && <span className="badge b-green">Protected</span>}
                      {i.basis === 'evidence' && <span className="badge b-gold">Needs evidence</span>}
                      {i.basis === 'deduction' && <span className="badge b-red">Deduction</span>}
                    </div>
                  </td>
                  <td><div className="small">{i.article}</div><div className="mono xs muted mt8">{i.formula}</div></td>
                  <td className="num" style={{ fontWeight: 700, color: i.amount < 0 ? '#e11d48' : undefined }}>{Math.round(i.amount).toLocaleString()}</td>
                </tr>
              ))}
              <tr>
                <td colSpan={2} style={{ fontWeight: 700 }}>Statutory total <span className="xs muted">(protected {aed(a.ent.protectedTotal)} · negotiable {aed(a.ent.negotiableTotal)})</span></td>
                <td className="num" style={{ fontWeight: 800, fontSize: 18, color: '#b7791f' }}>{Math.round(a.ent.total).toLocaleString()}</td>
              </tr>
            </tbody>
          </table>
          <div className="xs dim mt8">Service: {a.ent.serviceDays.toLocaleString()} days ({a.ent.serviceYears.toFixed(2)} yrs) · daily basic {fmtAED(a.ent.dailyBasic)} · daily total {fmtAED(a.ent.dailyTotal)} · daily wage = monthly ÷ 30.</div>
        </div>

        <div className="card mt16">
          <div className="between mb8"><h2 className="h2" style={{ margin: 0 }}>WPS payroll timeline <span className="ai-tag">ANOMALY DETECTION</span></h2>
            <span className="small">On-time compliance <b style={{ color: a.wps.compliance > 0.85 ? '#16a34a' : '#b7791f' }}>{pct(a.wps.compliance)}</b></span></div>
          <div className="wps" style={{ gridTemplateColumns: `repeat(${months.length}, 1fr)` }}>
            {months.map((m) => (
              <div key={m.month} className={`wps-cell ${m.status}`} title={`robust z = ${m.z.toFixed(1)}`}>
                <div className="m">{m.month.slice(2)}</div>
                <div className="v">{m.paid >= 1000 ? (m.paid / 1000).toFixed(1) + 'k' : Math.round(m.paid)}</div>
                <div className="xs" style={{ color: m.status === 'paid' ? '#16a34a' : m.status === 'late' ? '#b7791f' : '#e11d48' }}>{m.status === 'late' ? `day ${m.paidDay}` : m.status}</div>
              </div>
            ))}
          </div>
          <div className="legend mt8"><span><i style={{ background: '#16a34a' }} />paid on time</span><span><i style={{ background: '#b7791f' }} />late (&gt;15 days)</span><span><i style={{ background: '#ea580c' }} />partial</span><span><i style={{ background: '#e11d48' }} />missed</span></div>
          {a.wps.firstAnomaly && <div className="small muted mt8">First anomaly detected in <b>{a.wps.firstAnomaly}</b> (robust z-score on paid/expected ratio). Shortfalls flow automatically into the protected "unpaid wages" line.</div>}
        </div>
      </div>

      <div>
        <div className={`card ${a.ent.jurisdiction === 'MOHRE' ? 'glow' : ''}`}>
          <h3 className="h3">Jurisdiction gate · Art. 54 (as amended 2024)</h3>
          <div className="row">
            <div style={{ fontSize: 34 }}>{a.ent.jurisdiction === 'MOHRE' ? '🏛' : '⚖'}</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{a.ent.jurisdiction === 'MOHRE' ? 'MoHRE binding authority' : 'Labour Court referral'}</div>
              <div className="small muted">{a.ent.jurisdictionNote}</div>
            </div>
          </div>
          <div className="bar mt12"><i style={{ width: `${Math.min(100, (a.ent.total / 100000) * 100)}%`, background: a.ent.jurisdiction === 'MOHRE' ? '#0d9488' : '#e11d48' }} /></div>
          <div className="between xs dim mt8"><span>0</span><span style={{ marginLeft: '38%' }}>│ 50,000</span><span>100,000+</span></div>
        </div>

        <div className="card mt16">
          <h3 className="h3">Checks & flags</h3>
          {a.ent.flags.length === 0 && <Flag level="ok">No legal risk flags raised.</Flag>}
          {a.ent.flags.map((fl, i) => <Flag key={i} level={fl.level}>{fl.text}</Flag>)}
          <Flag level="ok">Earned wages are marked <b>Protected</b>: no option may discount them.</Flag>
        </div>

        <div className="card mt16">
          <div className="between"><h3 className="h3" style={{ margin: 0 }}>Case facts (official record)</h3><button className="btn sm" onClick={() => setEdit(!edit)}>{edit ? 'Done' : 'Edit facts'}</button></div>
          {!edit ? (
            <div className="small mt12" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <span className="muted">Basic / allowances</span><span>{fmtAED(f.basicMonthly)} / {fmtAED(f.allowancesMonthly)}</span>
              <span className="muted">Service</span><span>{f.startDate} → {f.endDate}</span>
              <span className="muted">Exit type</span><span>{TERM_LABEL[f.terminationType]}</span>
              <span className="muted">Notice (contract / served)</span><span>{f.noticeDaysContract} / {f.noticeDaysServed} days</span>
              <span className="muted">Unused leave · overtime</span><span>{f.unusedLeaveDays} days · {f.overtimeHours} h</span>
            </div>
          ) : (
            <div className="grid g2 mt12" style={{ gap: 10 }}>
              {num('basicMonthly', 'Basic monthly')}
              {num('allowancesMonthly', 'Allowances monthly')}
              <div className="field"><label>Start date</label><input className="inp" type="date" value={f.startDate} onChange={(e) => set('startDate', e.target.value)} /></div>
              <div className="field"><label>Last working day</label><input className="inp" type="date" value={f.endDate} onChange={(e) => set('endDate', e.target.value)} /></div>
              <div className="field" style={{ gridColumn: '1 / span 2' }}><label>Exit type</label>
                <select className="inp" value={f.terminationType} onChange={(e) => { set('terminationType', e.target.value as TerminationType); log('MEDIATOR', `Changed exit type to "${TERM_LABEL[e.target.value as TerminationType]}"`); }}>
                  {Object.entries(TERM_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select></div>
              {num('noticeDaysContract', 'Notice in contract (days)')}
              {num('noticeDaysServed', 'Notice served (days)')}
              {num('unusedLeaveDays', 'Unused leave days')}
              {num('overtimeHours', 'Overtime hours')}
              {num('employeeDebts', 'Worker debts (AED)')}
              {num('unpaidAbsenceDays', 'Unpaid absence days')}
            </div>
          )}
        </div>

        <button className="btn primary mt16" style={{ width: '100%', justifyContent: 'center', padding: 12 }} onClick={() => { log('SYSTEM', `Entitlements computed: ${aed(a.ent.total)} (${a.ent.items.length} lines, ${a.ent.jurisdiction}).`); next(); }}>
          Predict settlement risk →
        </button>
      </div>
    </div>
  );
}

// =====================================================================================================
// STEP 3 — RISK & PRECEDENTS
// =====================================================================================================
function Frontier({ a, options, sel }: { a: ReturnType<typeof analyse>; options: SettlementOption[]; sel?: string }) {
  const pts = useMemo(() => frontier(a), [a]);
  const W = 520, H = 220, L = 40, B = 30, T = 14, R = 14;
  const x = (r: number) => L + ((r - 0.6) / 0.4) * (W - L - R);
  const y = (p: number) => T + (1 - p) * (H - T - B);
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.r).toFixed(1)},${y(p.p).toFixed(1)}`).join(' ');
  const maxV = Math.max(...pts.map((p) => p.v));
  const vpath = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.r).toFixed(1)},${y(p.v / maxV).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%' }}>
      {[0, 0.25, 0.5, 0.75, 1].map((g) => (
        <g key={g}><line x1={L} x2={W - R} y1={y(g)} y2={y(g)} stroke="#e4e8f0" /><text x={L - 6} y={y(g) + 4} fill="#8a93a6" fontSize="10" textAnchor="end">{g * 100}%</text></g>
      ))}
      {[0.6, 0.7, 0.8, 0.9, 1].map((g) => <text key={g} x={x(g)} y={H - 10} fill="#8a93a6" fontSize="10" textAnchor="middle">{Math.round(g * 100)}%</text>)}
      <text x={(W + L) / 2} y={H} fill="#5b6478" fontSize="10" textAnchor="middle">payout as % of statutory total</text>
      <path d={vpath} stroke="#b7791f" strokeWidth="2" fill="none" strokeDasharray="5 4" opacity="0.8" />
      <path d={path} stroke="#0d9488" strokeWidth="2.5" fill="none" />
      {options.map((o) => (
        <g key={o.id}>
          <circle cx={x(Math.max(0.6, o.ratio))} cy={y(o.pAccept)} r={sel === o.id ? 9 : 7} fill={o.rank === 1 ? '#0d9488' : '#f3f5f9'} stroke={o.installments > 1 ? '#7c3aed' : '#0d9488'} strokeWidth="2" />
          <text x={x(Math.max(0.6, o.ratio))} y={y(o.pAccept) + 4} fontSize="10" fontWeight="700" textAnchor="middle" fill={o.rank === 1 ? '#ffffff' : '#0f172a'}>{o.id}</text>
        </g>
      ))}
    </svg>
  );
}

function Risk({ a, next }: { a: ReturnType<typeof analyse>; next: () => void }) {
  const full = predictSides(a.baseCase);
  const expl = explainSettlement(a.baseCase).slice(0, 7);
  const options = buildOptions(a);
  const ps = a.precedentStats;
  const m = Math.max(...expl.map((e) => Math.max(Math.abs(e.worker), Math.abs(e.employer))), 0.1);
  const escAmount = a.ent.total * a.escalation.recovery;
  return (
    <div>
      <div className="grid g3">
        <div className="card" style={{ textAlign: 'center' }}>
          <h3 className="h3">If full 100% is demanded</h3>
          <div className="row" style={{ justifyContent: 'center', gap: 0 }}>
            <Gauge value={full.worker} label="Worker accepts" size={130} color="#16a34a" />
            <Gauge value={full.employer} label="Employer accepts" size={130} color="#e11d48" />
          </div>
          <div className="small">Mutual acceptance = <b style={{ color: '#0d9488', fontSize: 18 }}>{pct(full.joint)}</b></div>
          <div className="xs dim mt8">Dual-party model: P(settle) = P(worker) × P(employer). Estimate from a model trained on synthetic data.</div>
        </div>
        <div className="card">
          <h3 className="h3">If conciliation fails <span className="badge b-gold" style={{ fontSize: 9 }}>SIMULATED</span></h3>
          <div className="big">{a.escalation.days} days</div>
          <div className="small muted">expected time to resolution via {a.escalation.venue}</div>
          <hr className="sep" />
          <div className="between small"><span className="muted">Expected recovery</span><b>{pct(a.escalation.recovery)} · {aed(escAmount)}</b></div>
          <div className="between small mt8"><span className="muted">vs. amicable settlement</span><b style={{ color: '#0d9488' }}>~{ps.settledDays || 7} days</b></div>
          <div className="xs dim mt8">Durations and recovery come from simulator assumptions (partial awards, employers who never pay) — illustrative, not real MoHRE statistics.</div>
        </div>
        <div className="card">
          <h3 className="h3">Precedent search <span className="ai-tag">k-NN</span></h3>
          <div className="big">{pct(ps.settleRate)}</div>
          <div className="small muted">of the {ps.n} most similar past cases settled amicably</div>
          <hr className="sep" />
          <div className="between small"><span className="muted">Median days (settled / escalated)</span><b>{ps.settledDays} / {ps.escalatedDays}</b></div>
          <div className="between small mt8"><span className="muted">Avg. recovery when escalated</span><b>{pct(ps.escalatedRecovery)}</b></div>
        </div>
      </div>

      <div className="grid g2 mt16">
        <div className="card">
          <h2 className="h2">Why? Drivers of acceptance <span className="ai-tag">EXPLAINABLE AI</span></h2>
          <div className="xs muted mb12">Exact additive contributions (logit) for each party at a 100% offer. Green raises acceptance, red lowers it.</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1fr', gap: 8, alignItems: 'center' }}>
            <div className="xs dim">Feature</div><div className="xs dim" style={{ textAlign: 'center' }}>Worker side</div><div className="xs dim" style={{ textAlign: 'center' }}>Employer side</div>
            {expl.map((e) => (
              <React.Fragment key={e.feature}>
                <div className="small">{e.feature}</div>
                {[e.worker, e.employer].map((v, i) => (
                  <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', alignItems: 'center' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}><div style={{ width: `${v < 0 ? (-v / m) * 100 : 0}%`, height: 9, background: '#e11d48', borderRadius: '3px 0 0 3px' }} /></div>
                    <div style={{ borderLeft: '1px solid #d3d9e4' }}><div style={{ width: `${v > 0 ? (v / m) * 100 : 0}%`, height: 9, background: '#16a34a', borderRadius: '0 3px 3px 0' }} /></div>
                  </div>
                ))}
              </React.Fragment>
            ))}
          </div>
        </div>
        <div className="card">
          <h2 className="h2">Settlement frontier</h2>
          <div className="xs muted">How mutual acceptance (teal) and the worker’s risk-adjusted value (gold, dashed) change with the offer level. The 3 options are plotted.</div>
          <Frontier a={a} options={options} />
          <div className="legend"><span><i style={{ background: '#0d9488' }} />P(both accept)</span><span><i style={{ background: '#b7791f' }} />Worker value (time & risk adjusted)</span><span><i style={{ background: '#7c3aed' }} />installment option</span></div>
        </div>
      </div>

      <div className="card mt16">
        <h2 className="h2">Most similar past cases</h2>
        <table className="t">
          <thead><tr><th>Case</th><th>Sector</th><th>Exit</th><th className="num">Claim</th><th className="num">Offer</th><th>Outcome</th><th className="num">Days</th><th className="num">Worker received</th></tr></thead>
          <tbody>
            {a.precedents.slice(0, 6).map((p) => (
              <tr key={p.id}>
                <td className="mono small">{p.id}</td><td className="small">{p.sector}</td><td className="small muted">{p.termination.replace(/_/g, ' ')}</td>
                <td className="num">{aed(p.entitlement)}</td><td className="num">{pct(p.offerRatio)}</td>
                <td>{p.settled ? <span className="badge b-green">Settled</span> : <span className="badge b-red">Escalated</span>}</td>
                <td className="num">{p.days}</td><td className="num">{pct(p.finalRatio)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="xs dim mt8">From a bank of 1,500 synthetic historical outcomes. Similarity uses dispute facts only (claim size, WPS record, tenure, employer history, exit type, evidence) — never nationality, gender or religion.</div>
      </div>
      <button className="btn primary mt16" style={{ padding: 12 }} onClick={next}>Generate 3 settlement options →</button>
    </div>
  );
}

// =====================================================================================================
// STEP 4 — HUMAN DECISION
// =====================================================================================================
function Decide({ c, st, a, update, log, next }: StepProps) {
  const [bRatio, setBRatio] = useState<number | undefined>(undefined);
  const [inst, setInst] = useState<number | undefined>(undefined);
  const options = useMemo(() => buildOptions(a, { bRatio, cInstallments: inst }), [a, bRatio, inst]);
  const aiOptions = useMemo(() => buildOptions(a), [a]);
  const aiRec = aiOptions.find((o) => o.rank === 1)!;
  const [sel, setSel] = useState<'A' | 'B' | 'C'>(st.decision?.optionId ?? aiRec.id);
  const [mediator, setMediator] = useState(st.decision?.mediator ?? 'S. Al Mansoori (Conciliation Specialist)');
  const [note, setNote] = useState(st.decision?.note ?? '');
  const [reviewed, setReviewed] = useState(false);
  const chosen = options.find((o) => o.id === sel)!;
  const belowFloor = sel === 'B' && chosen.negotiableRatio < NEGOTIABLE_FLOOR - 1e-9;
  const override = sel !== aiRec.id || bRatio !== undefined || inst !== undefined;
  const needNote = override || belowFloor;
  const allLow = options.every((o) => o.pAccept < ACCEPT_LOW);
  const canApprove = reviewed && mediator.trim().length > 2 && (!needNote || note.trim().length >= 8);

  const approve = async () => {
    const payload = { case: c.id, facts: c.facts, total: a.ent.total, option: chosen.id, payout: chosen.payout, lines: chosen.lines, mediator, note, t: new Date().toISOString() };
    const hash = await sha256(JSON.stringify(payload));
    const d: Decision = {
      optionId: chosen.id, title: chosen.title, payout: chosen.payout, ratio: chosen.ratio, negotiableRatio: chosen.negotiableRatio, installments: chosen.installments,
      aiRecommended: aiRec.id, pAccept: chosen.pAccept, mediator, note, approvedAt: new Date().toLocaleString('en-GB'), hash,
      lines: chosen.lines, terms: chosen.terms, termsAr: chosen.termsAr,
    };
    update((s) => ({ ...s, decision: d }));
    log('AI', `Ranked options: ${[...aiOptions].sort((x, y) => x.rank - y.rank).map((o) => `${o.id} (${pct(o.pAccept)} acceptance)`).join(' > ')}. Recommended ${aiRec.id}.`);
    log('MEDIATOR', `Approved option ${chosen.id} — ${aed(chosen.payout)}${override ? ' (override of AI recommendation/parameters)' : ''}. ${note ? 'Reason: ' + note : ''}`);
    log('SYSTEM', `Decision sealed with SHA-256 ${hash.slice(0, 16)}…`);
    next();
  };

  return (
    <div>
      <div className="hero-banner mb12 row between wrap">
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>AI recommends Option {aiRec.id} — {aiRec.title}</div>
          <div className="small muted">Ranked by the worker’s risk- and time-adjusted value: acceptance probability × payout, discounted for delay, versus the forecast escalation outcome. Probabilities are model estimates (trained on synthetic data). <b>You decide.</b></div>
        </div>
        <span className="hitl-pill">● Awaiting human approval</span>
      </div>
      {allLow && <Flag level="risk">All options have &lt; {pct(ACCEPT_LOW)} predicted acceptance (employer history: {c.employer.priorDisputes} disputes, WPS compliance {pct(a.wps.compliance)}). Consider moving straight to a {a.escalation.venue} with the pre-built evidence packet (Option C).</Flag>}

      <div className="grid g3">
        {[...options].sort((x, y) => x.id.localeCompare(y.id)).map((o) => (
          <div key={o.id} className={`opt ${o.id === aiRec.id ? 'rec' : ''} ${sel === o.id ? 'sel' : ''}`} onClick={() => setSel(o.id)}>
            {o.id === aiRec.id && <span className="ribbon badge b-teal">★ AI pick</span>}
            {sel === o.id && <span className="ribbon badge b-gold" style={{ right: o.id === aiRec.id ? 96 : 14 }}>Selected</span>}
            <div className="row"><div className="letter">{o.id}</div><div><div style={{ fontWeight: 700 }}>{o.title}</div><div className="ar xs muted" style={{ textAlign: 'left' }}>{o.titleAr}</div></div></div>
            <div className="amount">{aed(o.payout)}</div>
            <div className="small muted">{o.tagline}</div>
            <div className="mt12">
              <div className="metric"><span>Est. mutual acceptance</span><b style={{ color: o.pAccept >= 0.5 ? '#16a34a' : o.pAccept >= ACCEPT_LOW ? '#b7791f' : '#e11d48' }}>{pct(o.pAccept)}</b></div>
              <div className="metric"><span>Cash in hand</span><b>~{o.daysToCash} days</b></div>
              <div className="metric"><span>Worker risk-adjusted value</span><b>{aed(o.workerValue)}</b></div>
              <div className="metric"><span>Employer saving vs A</span><b>{aed(o.employerSaving)}</b></div>
              <div className="metric"><span>AI rank</span><b>#{o.rank}</b></div>
            </div>
            <ul>{o.terms.map((t) => <li key={t}>{t}</li>)}</ul>
            <div className="xs mt12" style={{ color: '#6d28d9' }}>{o.rationale.map((r) => <div key={r}>› {r}</div>)}</div>
            {o.id === 'B' && sel === 'B' && (
              <div className="mt12" onClick={(e) => e.stopPropagation()}>
                <div className="between xs"><span className="muted">Negotiable items settled at</span><b>{pct(o.negotiableRatio)}</b></div>
                <input type="range" min={0.7} max={1} step={0.01} value={o.negotiableRatio} onChange={(e) => setBRatio(+e.target.value)} />
                {belowFloor && <div className="xs" style={{ color: '#e11d48' }}>Below the {pct(NEGOTIABLE_FLOOR)} guardrail — written justification required.</div>}
              </div>
            )}
            {o.id === 'C' && sel === 'C' && (
              <div className="mt12" onClick={(e) => e.stopPropagation()}>
                <div className="between xs"><span className="muted">Installments</span><b>{o.installments} months</b></div>
                <input type="range" min={2} max={12} step={1} value={o.installments} onChange={(e) => setInst(+e.target.value)} />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="card mt16">
        <h2 className="h2">Mediator approval <span className="human-tag">HUMAN DECISION</span></h2>
        <div className="grid g3" style={{ alignItems: 'end' }}>
          <div className="field"><label>Approving mediator</label><input className="inp" value={mediator} onChange={(e) => setMediator(e.target.value)} /></div>
          <div className="field" style={{ gridColumn: 'span 2' }}><label>Reason / note {needNote && <span style={{ color: '#b7791f' }}>(required — you changed the AI recommendation)</span>}</label>
            <input className="inp" placeholder={needNote ? 'e.g. Employer confirmed cash-flow problem; worker prefers installments' : 'Optional'} value={note} onChange={(e) => setNote(e.target.value)} /></div>
        </div>
        <label className="row mt12 small" style={{ cursor: 'pointer' }}><input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} /> I have reviewed the calculation, the evidence and the AI rationale. This decision is mine.</label>
        <div className="row mt12">
          <button className="btn gold" disabled={!canApprove} onClick={approve}>✍ Approve option {sel} & generate bilingual settlement</button>
          <span className="xs muted">Approval is logged and sealed with a SHA-256 hash.</span>
        </div>
      </div>
    </div>
  );
}
