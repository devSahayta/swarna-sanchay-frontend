import { Link, Navigate } from 'react-router-dom';
import { getToken } from '../lib/api.js';

export function Home() {
  if (getToken('customer')) return <Navigate to="/passbook" replace />;
  return (
    <>
      <section className="hero">
        <div>
          <h1>Swarna Sanchay</h1>
          <p className="lead">Har mahine thoda sona. Pay monthly for 10 months, every rupee is saved as grams of gold, then take your jewellery at 0% making.</p>
          <div className="row">
            <Link className="btn" to="/join">Join the scheme</Link>
            <Link className="btn ghost" to="/login">Open my passbook</Link>
          </div>
        </div>
        <div className="jar" aria-hidden="true">
          <div className="small mute">Sample passbook · 7 of 10 instalments</div>
          <div className="saved">4.865 g saved</div>
          <ol>{Array.from({ length: 10 }, (_, i) => <li key={i}>{i + 1}</li>)}</ol>
        </div>
      </section>
      <div className="facts">
        <div><b>From ₹3,000</b>a month, in steps of ₹1,000</div>
        <div><b>Saved in grams</b>at the board rate on the day you pay</div>
        <div><b>0% making</b>on jewellery up to 15% VA after 10 instalments</div>
      </div>
    </>
  );
}
