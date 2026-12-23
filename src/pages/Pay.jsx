import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { Field, Messages, UploadField } from '../components/ui.jsx';
import { post } from '../lib/api.js';
import { inr } from '../lib/format.js';
import { useAction, useLoad } from '../lib/hooks.js';

const upiLink = (config, member, label, amount) => {
  const q = { pa: config.upiId, pn: config.payee, am: amount.toFixed(2), cu: 'INR', tn: `Swarna Sanchay ${member.acNo || 'NEW'} ${label}` };
  return 'upi://pay?' + Object.entries(q).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
};

export function Pay() {
  const { kind } = useParams();
  const { member, book, reload } = useOutletContext();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { data: config, error: configError } = useLoad('/config');
  const [extraAmount, setExtraAmount] = useState('');
  const [utr, setUtr] = useState('');
  const [shot, setShot] = useState(null);
  const [copied, setCopied] = useState('');
  const action = useAction();

  const extra = kind === 'extra';
  // Kept from the first render: a refresh in the background must not change what is being paid.
  const [inst] = useState(book.canPay.inst);
  if (extra ? !book.canPay.extra : !inst || kind !== 'instalment') return <Navigate to="/passbook" replace />;
  const amount = extra ? Number(extraAmount) || 0 : inst.amount;

  const submit = () => action.run('Submitting…', async () => {
    if (!(amount >= 100)) throw new Error('Enter an amount of at least ₹100.');
    if (!/^\d{12}$/.test(utr)) throw new Error('The UTR / UPI reference number has 12 digits.');
    await post('/payments', { kind: extra ? 'extra' : 'inst', month: extra ? null : inst.month, amount: extra ? amount : null, utr, shot: shot?.id ?? null }, 'customer');
    navigate('/pay/sent', { replace: true, state: { sent: true } });
    reload();
  });
  const copy = () => navigator.clipboard.writeText(config.upiId).then(
    () => setCopied('UPI ID copied.'), () => setCopied('Copy isn’t allowed here; select the UPI ID instead.'));

  return (
    <>
      <Messages err={action.err || configError?.message} busy={action.busy} msg={state?.enrolled && !action.err && 'Form submitted. Now pay your first instalment.'} />
      <form className="card" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Link className="btn ghost sm" to="/passbook">← Passbook</Link>
        <h2 className="gap">{extra ? 'Add extra gold' : `Pay instalment ${inst.month} of 10`}</h2>
        {extra ? (
          <>
            <div className="grid"><Field label="Amount (₹)" req type="number" min="100" step="100" inputMode="numeric" value={extraAmount} onChange={setExtraAmount} /></div>
            <p className="small mute">Extra payments are added as grams. Paid in the first 90 days they get the same making benefit as instalments; after that, 30% off making on that gold.</p>
          </>
        ) : <div className="amt">{inr(amount)}</div>}

        {config?.upiId && (
          <div className="qrbox">
            <div className="qr">
              {amount > 0
                ? <QRCodeSVG value={upiLink(config, member, extra ? 'EXTRA' : `INST${inst.month}`, amount)} size={220} level="M" title="UPI QR code" />
                : 'Enter an amount to see the QR'}
            </div>
            <div>
              <ol className="small">
                <li>Scan the QR with any UPI app (GPay, PhonePe, Paytm, BHIM), or pay to the UPI ID below.</li>
                <li>Pay exactly {amount > 0 ? inr(amount) : 'the amount above'}.</li>
                <li>Copy the 12-digit UTR / UPI reference number from your app and enter it below.</li>
              </ol>
              <div className="f">
                <span>UPI ID</span>
                <div className="row"><b className="vpa">{config.upiId}</b><button type="button" className="btn ghost sm" onClick={copy}>Copy</button></div>
                <span role="status">{copied}</span>
              </div>
              {amount > 0 && <p><a className="btn sm" href={upiLink(config, member, extra ? 'EXTRA' : `INST${inst.month}`, amount)}>Open UPI app</a></p>}
            </div>
          </div>
        )}
        {config && !config.upiId && <p className="msg info">Online payment isn’t ready yet. Please pay at the showroom or call +91 70042 20367.</p>}

        <h3 className="gap-lg">After paying</h3>
        <div className="grid">
          <Field label="UTR / UPI reference number" req inputMode="numeric" maxLength={12} placeholder="12 digits" value={utr} onChange={(v) => setUtr(v.replace(/\D/g, ''))} />
          <UploadField label="Payment screenshot (optional)" kind="shot" token="customer" value={shot} onChange={setShot} action={action} />
        </div>
        <div className="row gap"><button className="btn" disabled={!!action.busy || !config?.upiId}>Submit for verification</button></div>
        <p className="small mute">Pay only through this official QR / UPI ID or at the showroom counter. Money sent to any other account is treated as unpaid.</p>
      </form>
    </>
  );
}
