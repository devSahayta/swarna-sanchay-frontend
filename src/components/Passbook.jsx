import { gm, inr, monthName, niceDate } from '../lib/format.js';
import { StoredFile } from './ui.jsx';

export const MEMBER_STATUS = {
  active: ['Active', 'c-ok'],
  pending: ['Under verification', 'c-warn'],
  rejected: ['Not approved', 'c-bad'],
};

const HEADS = ['Date', 'Entry', 'Amount', 'Rate', 'Gold', 'Total gold', 'Status'];

function LedgerRow({ p, staff }) {
  const credited = p.status === 'approved';
  const what = p.kind === 'inst' ? `Instalment ${p.month} of 10` : `Extra payment${credited ? (p.bucket === 'x90' ? ' (day 1–90)' : ' (day 91+)') : ''}`;
  const [label, colour] = credited ? [p.late ? 'Late' : 'Credited', 'c-ok'] : p.status === 'pending' ? ['Verifying', 'c-warn'] : ['Rejected', 'c-bad'];
  const more = [p.method, p.utr && `UTR ${p.utr}`, p.ref, p.reason].filter(Boolean).join(' · ');
  return (
    <tr className={credited ? '' : 'pend'}>
      <td data-l="Date">{niceDate(p.date)}</td>
      <td data-l="Entry">{what}<div className="small mute">{more}</div></td>
      <td data-l="Amount" className="n">{inr(p.amount)}</td>
      <td data-l="Rate" className="n">{credited ? inr(p.rate) : '—'}</td>
      <td data-l="Gold" className="n">{credited ? gm(p.grams) : '—'}</td>
      <td data-l="Total gold" className="n">{credited ? gm(p.total) : '—'}</td>
      <td data-l="Status"><span className={`chip ${colour}`}>{label}</span>{staff && p.shot && <StoredFile id={p.shot} label="screenshot" />}</td>
    </tr>
  );
}

/** The passbook as the member sees it. children go between the summary and the cards. */
export function Passbook({ member, book, staff, children }) {
  return (
    <>
      <section className="pb" aria-label="Passbook summary">
        <div className="top">
          <div>
            <div className="nm">{member.name}</div>
            <div className="sub">A/C {member.acNo || 'pending'} · {inr(member.monthly)} a month · opened {niceDate(member.openDate)}</div>
          </div>
          <span className="chip">{MEMBER_STATUS[member.status][0]}</span>
        </div>
        <div className="gold">{gm(book.grams)}</div>
        <div className="sub">gold saved</div>
        <div className="kv">
          <div>Total paid<b>{inr(book.amount)}</b></div>
          <div>Average rate<b>{book.avgRate ? `${inr(book.avgRate)}/g` : '—'}</b></div>
          <div>Instalments<b>{book.count} of 10</b></div>
        </div>
        <ol className="dots" aria-label="Instalments">
          {book.instalments.map((i) => (
            <li key={i.n} className={i.state} title={`Instalment ${i.n}: ${i.state === 'up' ? 'upcoming' : i.state}`}>
              <b>{i.n}</b>{i.opens && monthName(i.opens)}
              <span className="visually-hidden">{i.state === 'up' ? 'upcoming' : i.state}</span>
            </li>
          ))}
        </ol>
      </section>

      {children}

      <div className="trio">
        <div className="card">
          <span className="small mute">Making-charge benefit so far</span>
          <b>{book.benefit}</b>
          <span className="small mute">{book.count < 10 ? 'Pay all 10 for 0% making up to 15% VA.' : 'On plain gold jewellery, by VA slab.'}</span>
        </div>
        <div className="card">
          <span className="small mute">Gold by type</span>
          <div className="small">
            Instalments <b>{gm(book.gramsInst)}</b><br />
            Extra, day 1–90 <b>{gm(book.grams90)}</b><br />
            Extra, day 91+ <b>{gm(book.grams91)}</b>
          </div>
        </div>
        <div className="card">
          <span className="small mute">Key dates</span>
          <div className="small">
            {book.window ? `Instalment ${book.window.n} window: ${niceDate(book.window.from)} – ${niceDate(book.window.to)}`
              : member.openDate ? 'Instalment period over' : 'Starts when your membership is approved'}<br />
            Take jewellery: {book.redeemFrom ? `${niceDate(book.redeemFrom)} – ${niceDate(book.lastDay)}` : 'day 330–355'}<br />
            Last day to pay: {book.lastDay ? niceDate(book.lastDay) : 'day 355'}
          </div>
        </div>
      </div>

      <section className="card">
        <h3>Ledger</h3>
        {book.ledger.length ? (
          <div className="scroll">
            <table className="lg">
              <thead><tr>{HEADS.map((h, i) => <th key={h} className={i > 1 && i < 6 ? 'n' : ''}>{h}</th>)}</tr></thead>
              <tbody>{book.ledger.map((p) => <LedgerRow key={p.id} p={p} staff={staff} />)}</tbody>
            </table>
          </div>
        ) : <p className="mute">No payments yet.</p>}
        <p className="small mute">Gold is credited at the board rate on the date each payment is realised. Pending payments are not counted until staff verify them.</p>
      </section>
    </>
  );
}
