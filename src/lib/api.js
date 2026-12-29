const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '') + '/api';

// Customers stay signed in on their phone; staff are signed out when the browser tab closes.
const store = { customer: localStorage, staff: sessionStorage };
const key = (who) => `ss_${who}`;
export const getToken = (who) => store[who].getItem(key(who));
export const setToken = (who, token) => (token ? store[who].setItem(key(who), token) : store[who].removeItem(key(who)));

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

/** token is a string, or who is asking: 'customer' or 'staff'. */
export async function api(path, { method = 'GET', body, token } = {}) {
  const bearer = token in store ? getToken(token) : token;
  const form = body instanceof FormData;
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { ...(body && !form && { 'Content-Type': 'application/json' }), ...(bearer && { Authorization: `Bearer ${bearer}` }) },
      body: form ? body : body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Can’t reach Swarna Sanchay. Check your internet and try again.', 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) throw new ApiError(data?.error || 'Something went wrong. Please try again.', res.status);
  return data;
}

export const post = (path, body, token) => api(path, { method: 'POST', body, token });

export function upload(file, kind, token, { path = '/uploads', extra } = {}) {
  if (file.size > 10 * 1024 * 1024) throw new ApiError('Files must be under 10 MB.', 400);
  const form = new FormData();
  if (extra) for (const [k, val] of Object.entries(extra)) form.set(k, val);
  form.set('kind', kind); // before the file, so the server has it when the file arrives
  form.set('file', file);
  return api(path, { method: 'POST', body: form, token });
}
