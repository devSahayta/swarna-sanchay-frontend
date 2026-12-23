import { useEffect, useState } from 'react';
import { post } from '../lib/api.js';
import { useAction, useLoad } from '../lib/hooks.js';
import { Field, Messages } from './ui.jsx';

const RESEND_SECONDS = 30;

/** Mobile number, then the OTP sent to it on WhatsApp. purpose is login or join. */
export function OtpForm({ purpose, button, onVerified }) {
  const [mobile, setMobile] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);
  const { data: config } = useLoad('/config');
  const action = useAction();
  const length = config?.otpLength ?? 6;
  const sent = sentTo && sentTo === mobile;

  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = () => action.run('Sending OTP…', async () => {
    if (!/^[6-9]\d{9}$/.test(mobile)) throw new Error('Enter a valid 10-digit mobile number.');
    await post('/auth/otp', { mobile, purpose });
    setSentTo(mobile);
    setCode('');
    setWait(RESEND_SECONDS);
  });
  const verify = () => action.run('Checking…', async () => {
    if (!code) throw new Error('Enter the OTP.');
    onVerified((await post('/auth/verify', { mobile, purpose, code })).token, mobile);
  });

  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); sent ? verify() : send(); }}>
      <Messages {...action} />
      <div className="grid">
        <Field label="Mobile number" req type="tel" inputMode="numeric" maxLength={10} autoComplete="tel-national" placeholder="10-digit mobile" value={mobile} onChange={(v) => setMobile(v.replace(/\D/g, ''))} />
        {sent && <Field key={sentTo} autoFocus label="OTP" inputMode="numeric" maxLength={length} autoComplete="one-time-code" placeholder={`${length} digits`} value={code} onChange={(v) => setCode(v.replace(/\D/g, ''))} />}
      </div>
      {sent && <p className="small mute">We’ve sent an OTP on WhatsApp to {sentTo}. It works for 5 minutes.</p>}
      <div className="row gap">
        <button className="btn" disabled={!!action.busy}>{sent ? button : 'Send OTP'}</button>
        {sent && <button type="button" className="btn ghost sm" onClick={send} disabled={!!action.busy || wait > 0}>{wait ? `Resend in ${wait}s` : 'Resend'}</button>}
      </div>
    </form>
  );
}
