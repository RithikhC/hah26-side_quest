import React, { useState } from 'react';
import type { CaseState } from '../state';
import type { DemoCase } from '../data/cases';
import type { analyse } from '../engine/options';
import { aed } from './ui';

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function words(n: number): string {
  n = Math.round(n);
  if (n === 0) return 'zero';
  const chunk = (x: number): string => {
    const h = Math.floor(x / 100), r = x % 100;
    const t = r < 20 ? ONES[r] : TENS[Math.floor(r / 10)] + (r % 10 ? '-' + ONES[r % 10] : '');
    return [h ? ONES[h] + ' hundred' : '', t].filter(Boolean).join(' and ');
  };
  const parts: string[] = [];
  const m = Math.floor(n / 1e6), k = Math.floor((n % 1e6) / 1000), r = n % 1000;
  if (m) parts.push(chunk(m) + ' million');
  if (k) parts.push(chunk(k) + ' thousand');
  if (r) parts.push(chunk(r));
  return parts.join(' ');
}
const arNum = (n: number) => Math.round(n).toLocaleString('ar-AE');

export default function Draft({ c, st, a, back }: { c: DemoCase; st: CaseState; a: ReturnType<typeof analyse>; back: () => void }) {
  const d = st.decision;
  const [copied, setCopied] = useState('');
  if (!d) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 40 }}>
        <div style={{ fontSize: 36 }}>✍</div>
        <h2 className="h2">No approved decision yet</h2>
        <p className="muted">The settlement draft is only generated after a human mediator approves an option. The AI cannot issue it on its own.</p>
        <button className="btn primary" onClick={back}>← Go to decision</button>
      </div>
    );
  }
  const lines = d.lines.filter((l) => l.offered !== 0);
  const msgEn = `Dear ${c.worker.name}, your labour complaint ${c.id} has a proposed amicable settlement: ${aed(d.payout)}${d.installments > 1 ? ` in ${d.installments} monthly installments` : ' paid within 7 days'} via WPS. Your unpaid wages are included in full. You may accept or refuse; if you refuse, your case continues to ${a.escalation.venue}.`;
  const msgAr = `عزيزي ${c.worker.nameAr}، بخصوص شكواك العمالية رقم ${c.id} هناك تسوية ودية مقترحة بمبلغ ${arNum(d.payout)} درهم${d.installments > 1 ? ` على ${d.installments} أقساط شهرية` : ' تُدفع خلال 7 أيام'} عبر نظام حماية الأجور. الأجور غير المدفوعة مشمولة بالكامل. يحق لك القبول أو الرفض، وفي حال الرفض تستمر شكواك وفق الإجراءات القانونية.`;
  const copy = (t: string, k: string) => { navigator.clipboard?.writeText(t); setCopied(k); setTimeout(() => setCopied(''), 1500); };
  const download = () => {
    const blob = new Blob([JSON.stringify({ case: c.id, worker: c.worker, employer: c.employer, facts: c.facts, entitlements: a.ent, decision: d, audit: st.audit }, null, 2)], { type: 'application/json' });
    const u = URL.createObjectURL(blob);
    const el = document.createElement('a');
    el.href = u; el.download = `${c.id}-settlement-record.json`; el.click();
    URL.revokeObjectURL(u);
  };

  return (
    <div className="grid g-7-5">
      <div>
        <div className="row mb12 no-print">
          <button className="btn primary" onClick={() => window.print()}>⎙ Print / save as PDF</button>
          <button className="btn" onClick={download}>⇩ Download audit record (JSON)</button>
          <button className="btn ghost" onClick={back}>← Change decision</button>
        </div>
        <div className="doc">
          <div className="wm">DRAFT · PROTOTYPE</div>
          <div className="cols">
            <div>
              <div style={{ fontSize: 11, letterSpacing: 2, color: '#7a6f55' }}>DRAFT FOR SIGNATURE</div>
              <h2>Amicable Settlement Agreement</h2>
              <div style={{ fontSize: 12, color: '#555', marginTop: 4 }}>Case {c.id} · {d.approvedAt}</div>
              <p style={{ fontSize: 13.5 }}>
                This agreement is made between <b>{c.employer.name}</b> (“the Employer”) and <b>{c.worker.name}</b>, {c.worker.role} (“the Worker”), to settle the labour complaint
                filed on {c.filed} amicably, in accordance with Article 54 of Federal Decree-Law No. 33 of 2021 on the Regulation of Labour Relations.
              </p>
              <p style={{ fontSize: 13.5 }}>1. The Employer shall pay the Worker <b>{aed(d.payout)}</b> ({words(d.payout)} dirhams) in full and final settlement of:</p>
              <table>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.label}><td>{l.label}{l.protected ? ' *' : ''}</td><td style={{ textAlign: 'right' }}>{Math.round(l.offered).toLocaleString()}</td></tr>
                  ))}
                  <tr><td><b>Total</b></td><td style={{ textAlign: 'right' }}><b>{Math.round(d.payout).toLocaleString()}</b></td></tr>
                </tbody>
              </table>
              <div style={{ fontSize: 11, color: '#666' }}>* earned wages, paid in full</div>
              {d.terms.map((t, i) => <p key={t} style={{ fontSize: 13.5, margin: '6px 0' }}>{i + 2}. {t}.</p>)}
              <p style={{ fontSize: 13.5, margin: '6px 0' }}>{d.terms.length + 2}. On full payment, the Worker confirms receipt of the entitlements listed above.</p>
            </div>
            <div className="ar" style={{ direction: 'rtl', textAlign: 'right' }}>
              <div style={{ fontSize: 11, color: '#7a6f55' }}>مسودة للتوقيع</div>
              <h2>اتفاقية تسوية ودية</h2>
              <div style={{ fontSize: 12, color: '#555', marginTop: 4 }}>رقم الحالة {c.id}</div>
              <p style={{ fontSize: 14 }}>
                أُبرمت هذه الاتفاقية بين <b>{c.employer.nameAr}</b> («صاحب العمل») و<b>{c.worker.nameAr}</b> («العامل») لتسوية الشكوى العمالية المقدمة بتاريخ {c.filed} تسويةً وديةً،
                وفقاً للمادة (54) من المرسوم بقانون اتحادي رقم (33) لسنة 2021 بشأن تنظيم علاقات العمل.
              </p>
              <p style={{ fontSize: 14 }}>1. يلتزم صاحب العمل بأن يدفع للعامل مبلغاً وقدره <b>{arNum(d.payout)} درهم إماراتي</b> تسويةً نهائيةً وشاملةً للمستحقات التالية:</p>
              <table>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.labelAr}><td>{l.labelAr}{l.protected ? ' *' : ''}</td><td style={{ textAlign: 'left' }}>{arNum(l.offered)}</td></tr>
                  ))}
                  <tr><td><b>الإجمالي</b></td><td style={{ textAlign: 'left' }}><b>{arNum(d.payout)}</b></td></tr>
                </tbody>
              </table>
              <div style={{ fontSize: 11, color: '#666' }}>* أجور مستحقة تُدفع كاملة</div>
              {d.termsAr.map((t, i) => <p key={t} style={{ fontSize: 14, margin: '6px 0' }}>{i + 2}. {t}.</p>)}
              <p style={{ fontSize: 14, margin: '6px 0' }}>{d.termsAr.length + 2}. يقر العامل عند السداد الكامل باستلام المستحقات المذكورة أعلاه.</p>
            </div>
          </div>
          <div className="sig">
            <div>Worker / العامل<br /><br /></div>
            <div>Employer / صاحب العمل<br /><br /></div>
            <div>Mediator / الوسيط<br /><b>{d.mediator}</b></div>
          </div>
          <div className="foot">
            Approved by {d.mediator} · {d.approvedAt} · option {d.optionId} (AI recommended {d.aiRecommended}) · predicted acceptance {Math.round(d.pAccept * 100)}%<br />
            SHA-256 {d.hash}<br />
            Prototype output on synthetic data — not an official MoHRE document. Figures computed by the deterministic engine (Decree-Law 33/2021); AI used for triage, prediction and ranking only.
          </div>
        </div>
      </div>

      <div className="no-print">
        <div className="card">
          <h2 className="h2">Plain-language notice to worker</h2>
          <div className="xs muted mb8">Sent only after both parties are contacted by the mediator.</div>
          <div className="complaint small" style={{ fontSize: 13 }}>{msgEn}</div>
          <button className="btn sm mt8" onClick={() => copy(msgEn, 'en')}>{copied === 'en' ? '✓ Copied' : 'Copy English'}</button>
          <div className="complaint rtl small mt12" style={{ fontSize: 15 }}>{msgAr}</div>
          <button className="btn sm mt8" onClick={() => copy(msgAr, 'ar')}>{copied === 'ar' ? '✓ Copied' : 'Copy Arabic'}</button>
        </div>
        <div className="card mt16">
          <h2 className="h2">Audit trail</h2>
          <div className="audit">
            {st.audit.map((e, i) => (
              <div className="e" key={i}>
                <span className="dim">{e.t}</span>
                <span>{e.actor === 'AI' ? <span className="ai-tag">AI</span> : e.actor === 'MEDIATOR' ? <span className="human-tag">HUMAN</span> : <span className="badge b-gray" style={{ fontSize: 10 }}>SYSTEM</span>}</span>
                <span style={{ fontFamily: 'var(--sans)', fontSize: 12.5 }}>{e.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
