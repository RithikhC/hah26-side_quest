import React, { useMemo } from 'react';
import bank from '../models/case_bank.json';
import { Bars, Kpi, aed, pct } from './ui';

type Row = [string, string, number, number, number, number, number, number, number, number, number, string, number, number, number, number, number];
const B = bank as unknown as Row[];

export default function Insights() {
  const d = useMemo(() => {
    const byOffer: { label: string; value: number; n: number }[] = [];
    for (let lo = 0.6; lo < 1.0; lo += 0.05) {
      const rows = B.filter((r) => r[5] >= lo - 1e-9 && (lo >= 0.95 ? r[5] <= 1 : r[5] < lo + 0.05));
      byOffer.push({ label: `${Math.round(lo * 100)}–${Math.round(Math.min(1, lo + 0.05) * 100)}%`, value: rows.filter((r) => r[14]).length / Math.max(rows.length, 1), n: rows.length });
    }
    const group = (key: (r: Row) => string) => {
      const m: Record<string, Row[]> = {};
      B.forEach((r) => (m[key(r)] ??= []).push(r));
      return Object.entries(m).map(([k, rs]) => ({ k, n: rs.length, settle: rs.filter((r) => r[14]).length / rs.length, claim: rs.reduce((s, r) => s + r[4], 0) / rs.length, recov: rs.filter((r) => !r[14]).reduce((s, r) => s + r[16], 0) / Math.max(1, rs.filter((r) => !r[14]).length) }));
    };
    const sectors = group((r) => r[1]).sort((a, b) => b.n - a.n);
    const cats = group((r) => `Category ${r[9]}`).sort((a, b) => a.k.localeCompare(b.k));
    const wpsBands = group((r) => (r[7] >= 0.9 ? 'WPS ≥ 90% on time' : r[7] >= 0.7 ? 'WPS 70–90%' : 'WPS < 70%')).sort((a, b) => b.settle - a.settle);
    const esc = B.filter((r) => !r[14]);
    const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
    const settled = B.filter((r) => r[14]);
    return {
      byOffer, sectors, cats, wpsBands,
      settleRate: settled.length / B.length,
      daysSettled: med(settled.map((r) => r[15])),
      daysMohre: med(esc.filter((r) => r[4] <= 50000).map((r) => r[15])),
      daysCourt: med(esc.filter((r) => r[4] > 50000).map((r) => r[15])),
      lostValue: esc.reduce((s, r) => s + r[4] * (1 - r[16]), 0) / esc.length,
    };
  }, []);

  return (
    <div className="fade">
      <div className="topbar">
        <div>
          <h1 className="h1">Insights — the data behind the decisions</h1>
          <p className="sub">The analytics layer a MoHRE manager would use: patterns across {B.length.toLocaleString()} past conciliation outcomes.</p>
        </div>
      </div>
      <div className="flag warn mb12"><span>⚠</span><span><b>Simulated data.</b> These numbers come from our synthetic generator (<span className="mono">ml/generate.ts</span>), whose behaviour is set by our own assumptions. They show what the insight layer does — they are <b>not</b> real UAE statistics. With real anonymised records the same page would show real patterns.</span></div>
      <div className="grid g4">
        <Kpi label="Amicable settlement rate" value={pct(d.settleRate)} note="simulated" color="#0d9488" />
        <Kpi label="Median days · settled" value={d.daysSettled} note="simulated" color="#16a34a" />
        <Kpi label="Median days · escalated" value={`${d.daysMohre} / ${d.daysCourt}`} note="simulated · MoHRE decision / court" color="#e11d48" />
        <Kpi label="Avg. value lost when escalated" value={aed(d.lostValue)} note="simulated assumption" color="#b7791f" />
      </div>

      <div className="grid g2 mt16">
        <div className="card">
          <h2 className="h2">Settlement rate by offer level</h2>
          <div className="xs muted mb12">In the simulated data, acceptance peaks at {d.byOffer.reduce((m, b) => (b.value > m.value ? b : m)).label}, not at 100% — the pattern Option B is designed for. Real data would confirm or refute it.</div>
          <Bars fmt={(v) => pct(v)} max={1} data={d.byOffer.map((b) => ({ label: `${b.label} (n=${b.n})`, value: b.value, color: b.value === Math.max(...d.byOffer.map((x) => x.value)) ? '#0d9488' : '#94a3b8' }))} />
        </div>
        <div className="card">
          <h2 className="h2">Employer behaviour predicts outcomes</h2>
          <div className="xs muted mb12">In the simulated data, payroll discipline (WPS) and employer classification are strong signals. If real data shows the same, they could guide proactive inspection.</div>
          <Bars fmt={(v) => pct(v)} max={1} data={[...d.wpsBands.map((g) => ({ label: `${g.k} — settle`, value: g.settle, color: '#0d9488' })), ...d.cats.map((g) => ({ label: `${g.k} — settle`, value: g.settle, color: '#7c3aed' }))]} />
          <div className="xs dim mt8">When escalated, workers of low-WPS employers recover only {pct(d.wpsBands.find((g) => g.k.startsWith('WPS <'))?.recov ?? 0)} of their entitlement vs {pct(d.wpsBands.find((g) => g.k.startsWith('WPS ≥'))?.recov ?? 0)} for compliant employers.</div>
        </div>
      </div>

      <div className="card mt16">
        <h2 className="h2">By sector</h2>
        <table className="t">
          <thead><tr><th>Sector</th><th className="num">Cases</th><th className="num">Avg. claim</th><th className="num">Settle rate</th><th className="num">Recovery if escalated</th></tr></thead>
          <tbody>{d.sectors.map((s) => <tr key={s.k}><td style={{ textTransform: 'capitalize' }}>{s.k}</td><td className="num">{s.n}</td><td className="num">{aed(s.claim)}</td><td className="num">{pct(s.settle)}</td><td className="num">{pct(s.recov)}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
