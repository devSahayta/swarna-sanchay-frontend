export const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const gm = (n) => Number(n || 0).toFixed(3) + ' g';

const asDate = (s) => new Date(s.length === 10 ? `${s}T00:00:00+05:30` : s);
const inIndia = (options) => (s) => (s ? asDate(s).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', ...options }) : '—');
export const niceDate = inIndia({ day: 'numeric', month: 'short', year: 'numeric' });
export const monthName = inIndia({ month: 'short' });

export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
export const age = (dob) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob || '')) return null;
  const now = today();
  return +now.slice(0, 4) - +dob.slice(0, 4) - (now.slice(5) < dob.slice(5) ? 1 : 0);
};
export const isMinor = (dob) => (age(dob) ?? 99) < 18;
