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
  const [view, setView] = useState<'simple' | 'formal'>(() => (new URLSearchParams(window.location.search).get('view') === 'formal' ? 'formal' : 'simple'));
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
    <div className={view === 'simple' ? 'grid' : 'grid g-7-5'}>
      <div>
        <div className="row mb12 no-print wrap">
          <div className="seg">
            <button className={view === 'simple' ? 'on' : ''} onClick={() => setView('simple')}>Simple view · for the worker</button>
            <button className={view === 'formal' ? 'on' : ''} onClick={() => setView('formal')}>Formal agreement · to sign</button>
          </div>
          <button className="btn primary" onClick={() => window.print()}>⎙ Print / save as PDF</button>
          <button className="btn" onClick={download}>⇩ Download audit record (JSON)</button>
          <button className="btn ghost" onClick={back}>← Change decision</button>
        </div>
        {view === 'simple' && <SimpleView c={c} d={d} lines={lines} court={a.ent.jurisdiction === 'COURT'} />}
        {view === 'formal' && (<>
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
              <table className="ids">
                <tbody>
                  <tr><td>Employer</td><td><b>{c.employer.name}</b></td></tr>
                  <tr><td>MoHRE establishment no.</td><td className="blank" /></tr>
                  <tr><td>Worker</td><td><b>{c.worker.name}</b></td></tr>
                  <tr><td>Emirates ID / passport no.</td><td className="blank" /></tr>
                  <tr><td>Work permit no.</td><td className="blank" /></tr>
                </tbody>
              </table>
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
              <p style={{ fontSize: 13.5, margin: '6px 0' }}>{d.terms.length + 3}. This agreement is made in Arabic and English. If the two texts differ, the Arabic text prevails.</p>
            </div>
            <div className="ar" style={{ direction: 'rtl', textAlign: 'right' }}>
              <div style={{ fontSize: 11, color: '#7a6f55' }}>مسودة للتوقيع</div>
              <h2>اتفاقية تسوية ودية</h2>
              <div style={{ fontSize: 12, color: '#555', marginTop: 4 }}>رقم الحالة {c.id}</div>
              <p style={{ fontSize: 14 }}>
                أُبرمت هذه الاتفاقية بين <b>{c.employer.nameAr}</b> («صاحب العمل») و<b>{c.worker.nameAr}</b> («العامل») لتسوية الشكوى العمالية المقدمة بتاريخ {c.filed} تسويةً وديةً،
                وفقاً للمادة (54) من المرسوم بقانون اتحادي رقم (33) لسنة 2021 بشأن تنظيم علاقات العمل.
              </p>
              <table className="ids">
                <tbody>
                  <tr><td>صاحب العمل</td><td><b>{c.employer.nameAr}</b></td></tr>
                  <tr><td>رقم المنشأة لدى الوزارة</td><td className="blank" /></tr>
                  <tr><td>العامل</td><td><b>{c.worker.nameAr}</b></td></tr>
                  <tr><td>رقم الهوية الإماراتية / جواز السفر</td><td className="blank" /></tr>
                  <tr><td>رقم تصريح العمل</td><td className="blank" /></tr>
                </tbody>
              </table>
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
              <p style={{ fontSize: 14, margin: '6px 0' }}>{d.termsAr.length + 3}. حُررت هذه الاتفاقية باللغتين العربية والإنجليزية، وفي حال وجود أي اختلاف بينهما يُعتمد النص العربي.</p>
            </div>
          </div>
          <div className="sig">
            <div>Worker / العامل<br /><span className="sl">Signature · Date / التوقيع · التاريخ</span></div>
            <div>Employer (authorised signatory) / صاحب العمل<br /><span className="sl">Signature · Stamp · Date / التوقيع · الختم · التاريخ</span></div>
            <div>Mediator / الوسيط<br /><b>{d.mediator}</b></div>
          </div>
          <div className="foot">Ref. {c.id} · document fingerprint {d.hash.slice(0, 16)} · Draft generated by a prototype on fictional data — not an official MoHRE document.</div>
        </div>
        <div className="card mt12 no-print">
          <h3 className="h3">Audit record — not part of the signed document</h3>
          <div className="small muted">
            Approved by <b>{d.mediator}</b> on {d.approvedAt} · option {d.optionId} (AI recommended {d.aiRecommended}) · estimated acceptance {Math.round(d.pAccept * 100)}%.<br />
            SHA-256 <span className="mono xs">{d.hash}</span><br />
            Amounts computed by the deterministic engine (Decree-Law 33/2021). AI was used for intake, prediction and ranking only.
          </div>
        </div>
        </>)}
      </div>

      <div className={view === 'simple' ? 'no-print grid g2' : 'no-print'}>
        <div className="card">
          <h2 className="h2">Plain-language notice to worker</h2>
          <div className="xs muted mb8">Sent only after both parties are contacted by the mediator.</div>
          <div className="complaint small" style={{ fontSize: 13 }}>{msgEn}</div>
          <button className="btn sm mt8" onClick={() => copy(msgEn, 'en')}>{copied === 'en' ? '✓ Copied' : 'Copy English'}</button>
          <div className="complaint rtl small mt12" style={{ fontSize: 15 }}>{msgAr}</div>
          <button className="btn sm mt8" onClick={() => copy(msgAr, 'ar')}>{copied === 'ar' ? '✓ Copied' : 'Copy Arabic'}</button>
        </div>
        <div className={view === 'simple' ? 'card' : 'card mt16'}>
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


const FRIENDLY: Record<string, [string, string]> = {
  unpaid_wages: ['Salary you were not paid', 'الراتب الذي لم يُدفع لك'],
  final_month: ['Salary for your last days of work', 'أجر أيامك الأخيرة في العمل'],
  gratuity: ['End-of-service money (gratuity)', 'مكافأة نهاية الخدمة'],
  notice_pay: ['Notice pay (you were not given notice)', 'بدل الإشعار (لم يُمنح لك إشعار)'],
  leave: ['Holiday days you did not use', 'أيام الإجازة التي لم تستخدمها'],
  overtime: ['Extra hours you worked (overtime)', 'الساعات الإضافية التي عملتها'],
  ticket: ['Ticket home', 'تذكرة العودة إلى بلدك'],
  debts: ['Money you owe the company (advances)', 'مبالغ مستحقة عليك للشركة (سلف)'],
  notice_owed_by_worker: ['Notice you did not work', 'مهلة الإشعار التي لم تعملها'],
};
const fname = (l: { key?: string; label: string; labelAr: string }, i: 0 | 1) => (l.key && FRIENDLY[l.key] ? FRIENDLY[l.key][i] : i ? l.labelAr : l.label);

function SimpleView({ c, d, lines, court }: { c: DemoCase; d: NonNullable<CaseState['decision']>; lines: NonNullable<CaseState['decision']>['lines']; court: boolean }) {
  const inst = d.installments > 1;
  const per = Math.round(d.payout / d.installments);
  return (
    <div className="simple">
      <div className="simple-head"><span className="badge b-teal">Plain-language summary</span><span className="xs muted">Explains the agreement in simple words. The formal agreement is the document that is signed.</span></div>
      <div className="simple-cols">
        <div>
          <div className="sv-hello">Hello {c.worker.name.split(' ')[0]},</div>
          <div className="sv-label">You will get</div>
          <div className="sv-amount">{aed(d.payout)}</div>
          <div className="sv-row"><span className="sv-ico">💰</span><div><b>How you get paid</b><br />{inst ? `${d.installments} monthly payments of about ${aed(per)}, into your bank account through WPS.` : 'One payment into your bank account through WPS, within 7 days of signing.'}</div></div>
          <div className="sv-row"><span className="sv-ico">📋</span><div style={{ flex: 1 }}><b>What the money is for</b>
            <table className="sv-t"><tbody>{lines.map((l) => (
              <tr key={l.label}><td>{fname(l, 0)}{l.protected && <span className="badge b-green" style={{ marginLeft: 6, fontSize: 10 }}>paid in full</span>}</td><td className={l.offered < 0 ? 'neg' : ''}>{l.offered < 0 ? '− ' : ''}{aed(Math.abs(l.offered))}</td></tr>
            ))}</tbody></table></div></div>
          <div className="sv-row"><span className="sv-ico">⚖️</span><div><b>It is your choice</b><br />You can say yes or no. If you say no, your case continues to {court ? 'the Labour Court' : 'a binding MoHRE decision'}. That usually takes longer.</div></div>
          <div className="sv-row"><span className="sv-ico">🙋</span><div><b>Questions?</b><br />Ask your mediator, {d.mediator.split(' (')[0]}. Do not sign anything you do not understand.</div></div>
        </div>
        <div className="ar" style={{ direction: 'rtl', textAlign: 'right' }}>
          <div className="sv-hello">مرحباً {c.worker.nameAr.split(' ')[0]}،</div>
          <div className="sv-label">ستحصل على</div>
          <div className="sv-amount">{arNum(d.payout)} درهم</div>
          <div className="sv-row"><span className="sv-ico">💰</span><div><b>طريقة الدفع</b><br />{inst ? `${d.installments} دفعات شهرية، كل دفعة حوالي ${arNum(per)} درهم، تُحوَّل إلى حسابك البنكي عبر نظام حماية الأجور.` : 'دفعة واحدة تُحوَّل إلى حسابك البنكي عبر نظام حماية الأجور خلال 7 أيام من التوقيع.'}</div></div>
          <div className="sv-row"><span className="sv-ico">📋</span><div style={{ flex: 1 }}><b>مقابل ماذا هذا المبلغ</b>
            <table className="sv-t"><tbody>{lines.map((l) => (
              <tr key={l.labelAr}><td>{fname(l, 1)}{l.protected && <span className="badge b-green" style={{ marginRight: 6, fontSize: 10 }}>مدفوع بالكامل</span>}</td><td className={l.offered < 0 ? 'neg' : ''}>{l.offered < 0 ? '− ' : ''}{arNum(Math.abs(l.offered))} درهم</td></tr>
            ))}</tbody></table></div></div>
          <div className="sv-row"><span className="sv-ico">⚖️</span><div><b>القرار لك</b><br />يحق لك القبول أو الرفض. في حال الرفض تستمر شكواك {court ? 'أمام المحكمة العمالية' : 'لإصدار قرار ملزم من الوزارة'}، وعادةً يستغرق ذلك وقتاً أطول.</div></div>
          <div className="sv-row"><span className="sv-ico">🙋</span><div><b>لديك سؤال؟</b><br />اسأل الوسيط المسؤول عن حالتك. لا توقّع على أي شيء لا تفهمه.</div></div>
        </div>
      </div>
      <div className="xs dim" style={{ marginTop: 10 }}>Case {c.id} · Prototype on fictional data · More languages (Hindi, Urdu, Malayalam, Tagalog, Bengali) are on the roadmap.</div>
    </div>
  );
}
