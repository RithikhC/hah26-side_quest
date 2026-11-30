import React, { useEffect, useMemo, useState } from 'react';
import { Logo } from './components/ui';
import { loadState, saveState, initialState, sha256, type CaseState } from './state';
import { analyse, buildOptions } from './engine/options';
import { liveCase } from './state';
import Dashboard from './components/Dashboard';
import Workspace from './components/Workspace';
import ModelCard from './components/ModelCard';
import HowItWorks from './components/HowItWorks';
import Insights from './components/Insights';
import Sources from './components/Sources';
import { CASES } from './data/cases';

function useHash() {
  const [h, setH] = useState(window.location.hash || '#/queue');
  useEffect(() => {
    const f = () => setH(window.location.hash || '#/queue');
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return h;
}
export const go = (h: string) => { window.location.hash = h; window.scrollTo({ top: 0 }); };

export default function App() {
  const hash = useHash();
  const [state, setState] = useState<Record<string, CaseState>>(loadState);
  useEffect(() => saveState(state), [state]);
  // ?seed=1 pre-approves the hero case (used for screenshots / judges in a hurry)
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('seed') !== '1') return;
    const c = CASES[0];
    if (state[c.id].decision) return;
    const a = analyse(liveCase(c, state[c.id]));
    const o = buildOptions(a).find((x) => x.rank === 1)!;
    sha256(JSON.stringify({ c: c.id, o: o.id, p: o.payout })).then((hash) =>
      setState((s) => ({
        ...s,
        [c.id]: {
          ...s[c.id], step: 4, claims: ['unpaid_wages', 'gratuity', 'notice_pay', 'leave_encashment', 'overtime'],
          decision: { optionId: o.id, title: o.title, payout: o.payout, ratio: o.ratio, negotiableRatio: o.negotiableRatio, installments: o.installments, aiRecommended: o.id, pAccept: o.pAccept, mediator: 'S. Al Mansoori (Conciliation Specialist)', note: '', approvedAt: new Date().toLocaleString('en-GB'), hash, lines: o.lines, terms: o.terms, termsAr: o.termsAr },
          audit: [
            { t: '10:02:11', actor: 'AI', text: 'Classified complaint: Overtime, Notice pay, Unpaid wages, End-of-service gratuity, Leave encashment; extracted 6 entities.' },
            { t: '10:03:40', actor: 'MEDIATOR', text: 'Confirmed claim types. Evidence score 0.85.' },
            { t: '10:04:02', actor: 'SYSTEM', text: `Entitlements computed: AED ${Math.round(a.ent.total).toLocaleString()} (${a.ent.items.length} lines, ${a.ent.jurisdiction}).` },
            { t: '10:06:15', actor: 'AI', text: `Recommended option ${o.id} (${Math.round(o.pAccept * 100)}% predicted acceptance).` },
            { t: '10:07:30', actor: 'MEDIATOR', text: `Approved option ${o.id} — AED ${Math.round(o.payout).toLocaleString()}.` },
            { t: '10:07:30', actor: 'SYSTEM', text: `Decision sealed with SHA-256 ${hash.slice(0, 16)}…` },
          ],
        },
      })),
    );
  }, []);

  const parts = hash.replace(/^#\//, '').split('/');
  const page = parts[0] || 'queue';
  const caseId = page === 'case' ? parts[1] ?? CASES[0].id : null;
  const step = page === 'case' && parts[2] ? Math.max(0, Math.min(4, +parts[2] - 1)) : undefined;

  const update = (id: string, f: (s: CaseState) => CaseState) => setState((s) => ({ ...s, [id]: f(s[id]) }));
  const approved = useMemo(() => Object.values(state).filter((s) => s.decision).length, [state]);

  const Nav = ({ to, icon, label, active }: { to: string; icon: string; label: string; active: boolean }) => (
    <button className={`nav-btn ${active ? 'active' : ''}`} onClick={() => go(to)}>
      <span className="ico">{icon}</span>{label}
    </button>
  );

  return (
    <div className="app">
      <aside className="side">
        <div className="brand">
          <Logo />
          <div>
            <div className="brand-name">Mizan<span>AI</span> <span style={{ color: '#b7791f', fontSize: 12 }}>UAE</span></div>
            <div className="brand-sub ar" style={{ textAlign: 'left' }}>ميزان · الوساطة العمالية</div>
          </div>
        </div>
        <div className="nav-sec">Mediator</div>
        <Nav to="#/queue" icon="▤" label="Case queue" active={page === 'queue'} />
        <Nav to={`#/case/${caseId ?? CASES[0].id}`} icon="⚖" label="Case workspace" active={page === 'case'} />
        <Nav to="#/insights" icon="◔" label="Insights" active={page === 'insights'} />
        <div className="nav-sec">Trust</div>
        <Nav to="#/model" icon="◎" label="Model card & tests" active={page === 'model'} />
        <Nav to="#/how" icon="⌘" label="How it works" active={page === 'how'} />
        <Nav to="#/sources" icon="§" label="Sources & numbers" active={page === 'sources'} />
        <div className="side-foot">
          <div className="hitl-pill">● Human-in-the-loop</div>
          <div className="mt8">AI proposes · mediator decides. {approved} settlement{approved === 1 ? '' : 's'} approved this session.</div>
          <div className="mt8">Prototype · synthetic data only. Not an official MoHRE system.</div>
          <button className="btn sm ghost mt8" onClick={() => { if (confirm('Reset all demo cases?')) setState(initialState()); }}>Reset demo</button>
        </div>
      </aside>
      <main className="main">
        {page === 'queue' && <Dashboard state={state} />}
        {page === 'case' && caseId && state[caseId] && (
          <Workspace key={caseId} id={caseId} st={state[caseId]} update={(f) => update(caseId, f)} routeStep={step} />
        )}
        {page === 'insights' && <Insights />}
        {page === 'model' && <ModelCard />}
        {page === 'how' && <HowItWorks />}
        {page === 'sources' && <Sources />}
      </main>
    </div>
  );
}
