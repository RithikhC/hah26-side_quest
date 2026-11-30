import React from 'react';
import { REFS, NUMBERS, KIND_STYLE } from '../data/sources';

export default function Sources() {
  return (
    <div className="fade">
      <div className="topbar">
        <div>
          <h1 className="h1">Sources & numbers</h1>
          <p className="sub">Every number in MizanAI, and the evidence behind it. We separate real-world facts from what we measured on synthetic data and from simulator assumptions.</p>
        </div>
      </div>

      <div className="grid g4">
        {Object.values(KIND_STYLE).map((k) => (
          <div key={k.label} className="card tight"><span className={`badge ${k.cls}`}>{k.label}</span><div className="small muted mt8">{k.help}</div></div>
        ))}
      </div>

      <div className="card mt16">
        <h2 className="h2">Number register</h2>
        <table className="t">
          <thead><tr><th>Number</th><th>What it means</th><th>Type</th><th>Basis</th></tr></thead>
          <tbody>
            {NUMBERS.map((n) => (
              <tr key={n.value + n.what}>
                <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{n.value}</td>
                <td>{n.what}</td>
                <td><span className={`badge ${KIND_STYLE[n.kind].cls}`}>{KIND_STYLE[n.kind].label}</span></td>
                <td className="small muted">{n.basis}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card mt16">
        <h2 className="h2">References</h2>
        <ol className="small" style={{ paddingLeft: 20, margin: 0 }}>
          {REFS.map((r) => (
            <li key={r.id} style={{ marginBottom: 8 }}>
              <b>{r.publisher}</b> — {r.url ? <a href={r.url} target="_blank" rel="noreferrer">{r.title}</a> : r.title}
              <div className="muted xs">Supports: {r.supports}</div>
            </li>
          ))}
        </ol>
      </div>

      <div className="card mt16">
        <h2 className="h2">What we do not claim</h2>
        <ul className="small muted" style={{ paddingLeft: 18, margin: 0 }}>
          <li>We have <b>not</b> measured time saved per case or a change in settlement rates. Both need a pilot with real MoHRE data.</li>
          <li>Model accuracy figures are measured on <b>synthetic</b> data. They show the pipeline works; they do not predict real-world accuracy.</li>
          <li>MoHRE already settles 98.6% of disputes without court [1]. Our aim is <b>faster, consistent, auditable</b> conciliation within the 14-day window, not replacing an already effective process.</li>
          <li>Legal calculations follow published rules but have not been reviewed by a UAE lawyer or by MoHRE.</li>
        </ul>
      </div>
    </div>
  );
}
