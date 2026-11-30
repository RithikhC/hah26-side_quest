import React from 'react';

export const aed = (n: number) => 'AED ' + Math.round(n).toLocaleString('en-US');
export const pct = (x: number, d = 0) => (x * 100).toFixed(d) + '%';

export function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0d9488" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#ffffff" stroke="#e4e8f0" />
      <path d="M32 13v38M20 51h24M14 22h36M14 22l-6 13h12zM50 22l-6 13h12z" stroke="url(#lg)" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="32" cy="13" r="3.2" fill="#b7791f" />
    </svg>
  );
}

export function Kpi({ label, value, note, color }: { label: string; value: React.ReactNode; note?: React.ReactNode; color?: string }) {
  return (
    <div className="card kpi">
      <div className="lbl">{label}</div>
      <div className="val" style={{ color }}>{value}</div>
      {note && <div className="note">{note}</div>}
    </div>
  );
}

export function Gauge({ value, label, size = 150, color = '#0d9488' }: { value: number; label?: string; size?: number; color?: string }) {
  const r = size / 2 - 12;
  const c = Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <svg width={size} height={size / 2 + 26} viewBox={`0 0 ${size} ${size / 2 + 26}`}>
      <path d={`M 12 ${size / 2} A ${r} ${r} 0 0 1 ${size - 12} ${size / 2}`} stroke="#e4e8f0" strokeWidth="12" fill="none" strokeLinecap="round" />
      <path d={`M 12 ${size / 2} A ${r} ${r} 0 0 1 ${size - 12} ${size / 2}`} stroke={color} strokeWidth="12" fill="none" strokeLinecap="round" strokeDasharray={`${c * v} ${c}`} style={{ transition: 'stroke-dasharray .6s' }} />
      <text x={size / 2} y={size / 2 - 4} textAnchor="middle" fill="#0f172a" fontSize="26" fontWeight="700" fontFamily="Space Grotesk, Inter">{Math.round(v * 100)}%</text>
      {label && <text x={size / 2} y={size / 2 + 18} textAnchor="middle" fill="#5b6478" fontSize="11">{label}</text>}
    </svg>
  );
}

/** Horizontal bar list */
export function Bars({ data, color = '#0d9488', fmt = (v: number) => String(v), max }: { data: { label: string; value: number; color?: string }[]; color?: string; fmt?: (v: number) => string; max?: number }) {
  const m = max ?? Math.max(...data.map((d) => d.value), 1e-9);
  return (
    <div>
      {data.map((d) => (
        <div key={d.label} style={{ marginBottom: 9 }}>
          <div className="between small"><span className="muted">{d.label}</span><span className="tnum">{fmt(d.value)}</span></div>
          <div className="bar" style={{ marginTop: 4 }}><i style={{ width: `${(d.value / m) * 100}%`, background: d.color ?? color }} /></div>
        </div>
      ))}
    </div>
  );
}

/** Diverging contribution bars (explainability) */
export function Diverging({ rows, max }: { rows: { label: string; value: number }[]; max?: number }) {
  const m = max ?? Math.max(...rows.map((r) => Math.abs(r.value)), 0.01);
  return (
    <div>
      {rows.map((r) => (
        <div key={r.label} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', alignItems: 'center', gap: 0, marginBottom: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 6 }}>
            {r.value < 0 && <span className="xs dim tnum">{r.value.toFixed(2)}</span>}
            <div style={{ width: `${r.value < 0 ? (Math.abs(r.value) / m) * 100 : 0}%`, height: 10, background: '#e11d48', borderRadius: '4px 0 0 4px' }} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, borderLeft: '1px solid #d3d9e4' }}>
            <div style={{ width: `${r.value > 0 ? (r.value / m) * 100 : 0}%`, height: 10, background: '#16a34a', borderRadius: '0 4px 4px 0' }} />
            {r.value > 0 && <span className="xs dim tnum">+{r.value.toFixed(2)}</span>}
          </div>
          <div className="xs muted" style={{ gridColumn: '1 / span 2', textAlign: 'center', marginTop: 1 }}>{r.label}</div>
        </div>
      ))}
    </div>
  );
}

export function Flag({ level, children }: { level: 'info' | 'warn' | 'risk' | 'ok'; children: React.ReactNode }) {
  const icon = { info: 'ℹ', warn: '⚠', risk: '⛔', ok: '✓' }[level];
  return <div className={`flag ${level}`}><span>{icon}</span><span>{children}</span></div>;
}

export function Thinking({ text }: { text: string }) {
  return (
    <div className="row muted small"><span className="thinking"><i /><i /><i /></span>{text}</div>
  );
}
