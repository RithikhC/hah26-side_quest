import React from 'react';
import { go } from '../App';

const Box = ({ x, y, w, h, title, sub, color, tag }: { x: number; y: number; w: number; h: number; title: string; sub: string; color: string; tag?: string }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={12} fill="#ffffff" stroke={color} strokeWidth={1.5} />
    {tag && <text x={x + 12} y={y + 18} fill={color} fontSize="9.5" fontWeight="700" letterSpacing="1">{tag}</text>}
    <text x={x + 12} y={y + (tag ? 36 : 26)} fill="#0f172a" fontSize="13" fontWeight="600">{title}</text>
    {sub.split('\n').map((s, i) => <text key={i} x={x + 12} y={y + (tag ? 53 : 43) + i * 14} fill="#5b6478" fontSize="10.5">{s}</text>)}
  </g>
);
const Arrow = ({ d }: { d: string }) => <path d={d} stroke="#d3d9e4" strokeWidth={2} fill="none" markerEnd="url(#ah)" />;

export default function HowItWorks() {
  return (
    <div className="fade">
      <div className="topbar">
        <div>
          <h1 className="h1">How MizanAI works</h1>
          <p className="sub">AI does the reading, the arithmetic checks and the forecasting. A human makes every decision.</p>
        </div>
        <button className="btn primary" onClick={() => go('#/case/MZ-2026-04172')}>Try the demo case →</button>
      </div>

      <div className="card">
        <svg viewBox="0 0 1080 380" style={{ width: '100%' }}>
          <defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#d3d9e4" /></marker></defs>
          <text x={20} y={22} fill="#8a93a6" fontSize="11" letterSpacing="1.5">INPUTS</text>
          <Box x={20} y={34} w={190} h={70} title="Complaint text" sub={'English / Arabic\nfree text'} color="#d3d9e4" />
          <Box x={20} y={120} w={190} h={70} title="Contract record" sub={'basic, allowances,\nnotice, dates'} color="#d3d9e4" />
          <Box x={20} y={206} w={190} h={70} title="WPS payroll" sub={'12 months of\nsalary transfers'} color="#d3d9e4" />
          <Box x={20} y={292} w={190} h={70} title="Case history" sub={'past conciliation\noutcomes'} color="#d3d9e4" />

          <text x={270} y={22} fill="#7c3aed" fontSize="11" letterSpacing="1.5">AI BRAIN (in-browser)</text>
          <Box x={270} y={34} w={230} h={86} tag="NLP" title="Claim classifier + NER" sub={'TF-IDF → logistic regression\n7 claim types, word evidence'} color="#7c3aed" />
          <Box x={270} y={138} w={230} h={86} tag="ANOMALY" title="WPS analyser" sub={'robust z-score on pay ratio\nmissed / partial / late'} color="#7c3aed" />
          <Box x={270} y={242} w={230} h={120} tag="PREDICT" title="Dual-party acceptance model" sub={'P(worker) × P(employer)\n+ k-NN precedent search\n+ escalation forecast\n(days, recovery %)'} color="#7c3aed" />

          <text x={560} y={22} fill="#0d9488" fontSize="11" letterSpacing="1.5">DETERMINISTIC CORE</text>
          <Box x={560} y={34} w={220} h={140} tag="NO AI MATH" title="UAE Labour Law engine" sub={'Art. 22 wages · Art. 51 gratuity\nArt. 43 notice · Art. 29 leave\nArt. 19 overtime · Art. 13 ticket\nArt. 54 jurisdiction gate\n(≤ AED 50k MoHRE / > 50k Court)'} color="#0d9488" />
          <Box x={560} y={196} w={220} h={166} tag="DECISION ENGINE" title="3 ranked options" sub={'A · Full statutory payout\nB · Balanced fast-track\n   (optimised %, wages 100%)\nC · WPS installments +\n   court-ready packet\nranked by worker value'} color="#0d9488" />

          <text x={840} y={22} fill="#b7791f" fontSize="11" letterSpacing="1.5">HUMAN IN THE LOOP</text>
          <Box x={840} y={34} w={220} h={120} tag="MEDIATOR" title="Review · adjust · approve" sub={'confirm claims & evidence\nedit facts, tune options\nwritten reason on override'} color="#b7791f" />
          <Box x={840} y={176} w={220} h={86} tag="OUTPUT" title="Bilingual settlement" sub={'English + Arabic draft\nplain-language worker notice'} color="#b7791f" />
          <Box x={840} y={282} w={220} h={80} tag="TRUST" title="Audit trail + SHA-256" sub={'every AI & human action\nlogged and sealed'} color="#b7791f" />

          <Arrow d="M210,69 L268,77" /><Arrow d="M210,155 L558,104" /><Arrow d="M210,241 L268,181" /><Arrow d="M210,327 L268,302" />
          <Arrow d="M500,77 L558,90" /><Arrow d="M500,181 L558,140" /><Arrow d="M500,302 L558,279" /><Arrow d="M670,174 L670,194" />
          <Arrow d="M780,279 L838,94" /><Arrow d="M950,154 L950,174" /><Arrow d="M950,262 L950,280" />
        </svg>
      </div>

      <div className="grid g3 mt16">
        <div className="card">
          <h3 className="h3">Why not just ask an LLM?</h3>
          <div className="small muted">Labour entitlements are law, not language. A model that “usually” gets gratuity right is unacceptable when a worker’s family depends on it. MizanAI uses learned models only where uncertainty is real — reading complaints, predicting behaviour, finding precedents — and a tested deterministic engine for every dirham.</div>
        </div>
        <div className="card">
          <h3 className="h3">Why human-in-the-loop?</h3>
          <div className="small muted">MoHRE’s own consultation asks whether AI should propose settlements <i>reviewed by human specialists</i>. MizanAI is built exactly for that: it cannot issue a settlement without a named mediator’s approval, and every override is explained and logged.</div>
        </div>
        <div className="card">
          <h3 className="h3">Roadmap to production</h3>
          <div className="small muted">① Pilot with one MoHRE service centre on anonymised historical files → retrain & re-validate. ② Live WPS & contract API integration. ③ Arabic transformer for intake. ④ Worker-facing self-check in Urdu, Hindi, Malayalam, Tagalog & Bengali. ⑤ Employer early-warning from WPS anomalies before disputes are filed.</div>
        </div>
      </div>
    </div>
  );
}
