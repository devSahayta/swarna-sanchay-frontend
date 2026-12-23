import { useEffect } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { Passbook } from '../components/Passbook.jsx';
import { Messages } from '../components/ui.jsx';
import { getToken, setToken } from '../lib/api.js';
import { inr } from '../lib/format.js';
import { useLoad } from '../lib/hooks.js';

/** Loads the signed-in member for the passbook and payment screens. */
export function CustomerArea() {
  const token = getToken('customer');
  const { data, error, reload } = useLoad('/me', { token: 'customer', every: 30000 });
  const signedOut = !token || error?.status === 401;
  useEffect(() => {
    if (signedOut) setToken('customer', null);
  }, [signedOut]);
  if (signedOut) return <Navigate to="/login" replace />;
  if (!data) return error ? <Messages err={error.message} /> : <p className="mute loading">Opening your passbook…</p>;
  return (
    <>
      {error && <div className="msg info">The scheme data can’t be reached. What you see may be out of date.</div>}
      <Outlet context={{ ...data, reload }} />
    </>
  );
}

export function MyPassbook() {
  const { member, book } = useOutletContext();
  const navigate = useNavigate();
  const { inst, extra, note } = book.canPay;
  return (
    <Passbook member={member} book={book}>
      <div className="card">
        {note && <p style={{ margin: '0 0 12px' }}>{note}</p>}
        <div className="row">
          {inst && <Link className="btn" to="/pay/instalment">Pay instalment {inst.month} · {inr(inst.amount)}</Link>}
          {extra && <Link className="btn ghost" to="/pay/extra">Add extra gold</Link>}
          <button className="btn ghost sm" onClick={() => { setToken('customer', null); navigate('/'); }}>Log out</button>
        </div>
      </div>
    </Passbook>
  );
}

export function PaymentSent() {
  const { state } = useLocation();
  if (!state?.sent) return <Navigate to="/passbook" replace />;
  return (
    <div className="card">
      <h2>Payment submitted</h2>
      <p>We’ve received your UTR. Our staff will match it with the bank and credit the gold to your passbook at the board rate of the payment date.</p>
      <Link className="btn" to="/passbook">Back to passbook</Link>
    </div>
  );
}
