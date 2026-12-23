import { Link, useNavigate } from 'react-router-dom';
import { OtpForm } from '../components/OtpForm.jsx';
import { setToken } from '../lib/api.js';

export function Login() {
  const navigate = useNavigate();
  return (
    <div className="card">
      <h2>Open my passbook</h2>
      <p className="mute">Your registered mobile number is your membership ID.</p>
      <OtpForm purpose="login" button="Open passbook" onVerified={(token) => { setToken('customer', token); navigate('/passbook', { replace: true }); }} />
      <p className="small mute gap">Not a member yet? <Link to="/join">Join Swarna Sanchay</Link></p>
    </div>
  );
}
