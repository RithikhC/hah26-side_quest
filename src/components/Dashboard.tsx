import React, { useMemo } from 'react';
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
        <Kpi label="Avg. settlement likelihood" value={pct(avgP)} note="Model estimate · trained on synthetic data" color="#0d9488" />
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
          <h3 className="h3">Context — published figures</h3>
          <div className="grid g3">
            <div><div className="big" style={{ color: '#0d9488' }}>185,793</div><div className="xs muted">disputes settled by MoHRE, Jan–Jun 2026 (98.6%) <span className="badge b-green" style={{ fontSize: 9 }}>[1]</span></div></div>
            <div><div className="big" style={{ color: '#b7791f' }}>≈1,026</div><div className="xs muted">per day on average (185,793 ÷ 181 days) <span className="badge b-blue" style={{ fontSize: 9 }}>derived</span></div></div>
            <div><div className="big" style={{ color: '#7c3aed' }}>14 days</div><div className="xs muted">legal window to attempt amicable settlement (Art. 54) <span className="badge b-green" style={{ fontSize: 9 }}>[5]</span></div></div>
          </div>
          <div className="small muted mt12">MoHRE is consulting the public on AI that calculates entitlements and proposes settlements reviewed by specialists [3]. We have <b>not</b> measured time saved — a pilot would measure minutes per case, first-proposal acceptance and days to payment against today’s baseline.</div>
          <a className="xs" href="#/sources">See all sources & how each number is justified →</a>
        </div>
      </div>
    </div>
  );
}
