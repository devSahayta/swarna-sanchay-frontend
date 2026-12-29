import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import './index.css';
import { CustomerArea, MyPassbook, PaymentSent } from './pages/Customer.jsx';
import { Home } from './pages/Home.jsx';
import { Join } from './pages/Join.jsx';
import { Login } from './pages/Login.jsx';
import { Pay } from './pages/Pay.jsx';
import { Approvals, MemberDetail, Members, Settings, StaffArea, StaffTeam } from './pages/Staff.jsx';

function Logo() {
  const [missing, setMissing] = useState(false);
  return missing
    ? <span className="logo logo-text">Navratna<br />Jewellers</span>
    : <img className="logo" src="/logo.png" alt="Navratna Jewellers, since 1983" onError={() => setMissing(true)} />;
}

function App() {
  const { pathname } = useLocation();
  const staff = pathname.startsWith('/staff');
  useEffect(() => { scrollTo(0, 0); }, [pathname]);
  return (
    <>
      <header>
        <div className="wrap">
          <Logo />
          <div className="t">Swarna Sanchay</div>
          <nav className="seg" aria-label="Who is using this">
            <Link to="/" className={staff ? '' : 'active'}>Customer</Link>
            <Link to="/staff" className={staff ? 'active' : ''}>Staff</Link>
          </nav>
        </div>
      </header>
      <main className={staff ? 'wrap wide' : 'wrap'}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/join" element={<Join />} />
          <Route path="/login" element={<Login />} />
          <Route element={<CustomerArea />}>
            <Route path="/passbook" element={<MyPassbook />} />
            <Route path="/pay/sent" element={<PaymentSent />} />
            <Route path="/pay/:kind" element={<Pay />} />
          </Route>
          <Route path="/staff" element={<StaffArea />}>
            <Route index element={<Approvals />} />
            <Route path="members" element={<Members />} />
            <Route path="members/new" element={<Join staff />} />
            <Route path="members/:id" element={<MemberDetail />} />
            <Route path="settings" element={<Settings />} />
            <Route path="team" element={<StaffTeam />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>);
