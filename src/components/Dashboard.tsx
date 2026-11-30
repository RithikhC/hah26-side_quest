import React, { useMemo, useState } from 'react';
import { CASES } from '../data/cases';
import { liveCase, type CaseState } from '../state';
import { analyse, buildOptions } from '../engine/options';
import { classifyComplaint } from '../ai/models';
import { CLAIM_LABEL_NAMES } from '../ai/text';
import { aed, pct, Kpi, Bars } from './ui';
import { go } from '../App';

export default function Dashboard({ state }: { state: Record<string, CaseState> }) {
  const rows = useMemo(
    () =>
      CASES.map((c) => {
        const st = state[c.id];
        const a = analyse(liveCase(c, st));
        const opts = buildOptions(a);
        const best = opts.find((o) => o.rank === 1)!;
        const claims = classifyComplaint(c.complaint).preds.filter((p) => p.prob >= 0.5).map((p) => p.label);
        // triage priority: SLA urgency + worker vulnerability (unpaid wages, low salary) + escalation risk
        const vuln = Math.min(1, a.baseCase.monthsUnpaid / 3) * 0.5 + (a.baseCase.salaryMonthly < 4000 ? 0.5 : 0.15);
        const urgency = Math.max(0, 1 - a.slaDaysLeft / 14);
        const priority = Math.round(100 * (0.45 * urgency + 0.35 * vuln + 0.2 * (1 - best.pAccept)));
        return { c, st, a, best, claims, priority };
      }).sort((x, y) => y.priority - x.priority),
    [state],
  );

  const atStake = rows.reduce((s, r) => s + r.a.ent.total, 0);
  const mohre = rows.filter((r) => r.a.ent.jurisdiction === 'MOHRE').length;
  const avgP = rows.reduce((s, r) => s + r.best.pAccept, 0) / rows.length;
  const claimMix: Record<string, number> = {};
  rows.forEach((r) => r.claims.forEach((l) => (claimMix[l] = (claimMix[l] ?? 0) + 1)));

  // impact estimator
  const [vol, setVol] = useState(185793);
  const manualMin = 95, aiMin = 25;
  const hoursSaved = (vol * (manualMin - aiMin)) / 60;

  return (
    <div className="fade">
      <div className="topbar">
        <div>
          <h1 className="h1">Conciliation queue</h1>
          <p className="sub">Every complaint is parsed, priced and risk-scored by AI before a mediator opens it. The 14-day conciliation clock is tracked per case.</p>
        </div>
        <button className="btn primary" onClick={() => go(`#/case/${rows[0].c.id}`)}>Open top-priority case →</button>
      </div>

      <div className="grid g4">
        <Kpi label="Open complaints" value={rows.length} note={`${mohre} within MoHRE binding limit · ${rows.length - mohre} court-bound`} />
        <Kpi label="AED at stake" value={aed(atStake)} note="Computed by the deterministic engine" color="#b7791f" />
        <Kpi label="Avg. settlement likelihood" value={pct(avgP)} note="Best-ranked option per case (AI)" color="#0d9488" />
        <Kpi label="SLA breach risk" value={rows.filter((r) => r.a.slaDaysLeft <= 3).length} note="Cases with ≤ 3 days left of 14" color="#e11d48" />
      </div>

      <div className="card mt16">
        <div className="between mb8">
          <h2 className="h2" style={{ margin: 0 }}>AI-triaged cases</h2>
          <span className="xs muted">Priority = 45% SLA urgency + 35% worker vulnerability + 20% escalation risk</span>
        </div>
        <table className="t">
          <thead>
            <tr>
              <th>Priority</th><th>Case</th><th>Worker · Employer</th><th>Claims detected <span className="ai-tag">AI</span></th>
              <th className="num">Statutory total</th><th>Forum</th><th className="num">Best option</th><th className="num">SLA</th><th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ c, st, a, best, claims, priority }) => (
              <tr key={c.id} className="click" onClick={() => go(`#/case/${c.id}`)}>
                <td>
                  <div className="row"><div className="bar" style={{ width: 54 }}><i style={{ width: `${priority}%`, background: priority > 60 ? '#e11d48' : priority > 40 ? '#b7791f' : '#0d9488' }} /></div><span className="tnum small">{priority}</span></div>
                </td>
                <td className="mono small">{c.id}{c.lang === 'ar' && <span className="badge b-violet" style={{ marginLeft: 6 }}>AR</span>}</td>
                <td><div style={{ fontWeight: 600 }}>{c.worker.name}</div><div className="xs muted">{c.employer.name}</div></td>
                <td><div className="row wrap" style={{ gap: 4 }}>{claims.map((l) => <span key={l} className="badge b-gray">{CLAIM_LABEL_NAMES[l].en}</span>)}</div></td>
                <td className="num" style={{ fontWeight: 600 }}>{aed(a.ent.total)}</td>
                <td>{a.ent.jurisdiction === 'MOHRE' ? <span className="badge b-teal">MoHRE ≤50k</span> : <span className="badge b-red">Court &gt;50k</span>}</td>
                <td className="num"><span className="badge b-violet">{best.id}</span> <span className="small tnum">{pct(best.pAccept)}</span></td>
                <td className="num"><span className={`badge ${a.slaDaysLeft <= 3 ? 'b-red' : a.slaDaysLeft <= 7 ? 'b-gold' : 'b-gray'}`}>{a.slaDaysLeft}d left</span></td>
                <td>{st.decision ? <span className="badge b-green">✓ Approved</span> : st.claims ? <span className="badge b-blue">In review</span> : <span className="badge b-gray">New</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid g-5-7 mt16">
        <div className="card">
          <h3 className="h3">Claim mix in queue <span className="ai-tag">AI</span></h3>
          <Bars data={Object.entries(claimMix).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: CLAIM_LABEL_NAMES[k as keyof typeof CLAIM_LABEL_NAMES].en, value: v }))} />
        </div>
        <div className="card">
          <h3 className="h3">National impact estimator</h3>
          <div className="small muted">Disputes handled per half-year (MoHRE, H1 2026 figure from our problem statement — editable):</div>
          <input className="inp mt8" type="number" value={vol} onChange={(e) => setVol(+e.target.value || 0)} style={{ maxWidth: 200 }} />
          <div className="grid g3 mt12">
            <div><div className="big" style={{ color: '#0d9488' }}>{Math.round(hoursSaved).toLocaleString()}</div><div className="xs muted">specialist hours saved</div></div>
            <div><div className="big" style={{ color: '#b7791f' }}>{Math.round(hoursSaved / 800).toLocaleString()}</div><div className="xs muted">full-time specialists freed (FTE)</div></div>
            <div><div className="big" style={{ color: '#7c3aed' }}>~{Math.round(vol * 0.12).toLocaleString()}</div><div className="xs muted">extra amicable settlements if acceptance rises 12 pts</div></div>
          </div>
          <div className="xs dim mt12">Assumptions (stated, not measured): manual review & calculation ≈ {manualMin} min/case, AI-assisted review ≈ {aiMin} min/case, ≈800 working hours per FTE per half-year. The +12 pt acceptance lift is a target to validate in a pilot.</div>
        </div>
      </div>
    </div>
  );
}
