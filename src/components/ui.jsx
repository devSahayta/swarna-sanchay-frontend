import { useEffect, useRef, useState } from 'react';
import { api, upload } from '../lib/api.js';

export function Messages({ err, msg, busy }) {
  const ref = useRef(null);
  useEffect(() => {
    if (err || msg) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [err, msg]);
  return (
    <div ref={ref}>
      {err && <div className="msg err" role="alert">{err}</div>}
      {msg && <div className="msg okm" role="status">{msg}</div>}
      {busy && <div className="msg info" role="status">{busy}</div>}
    </div>
  );
}

export function Field({ label, value, onChange, req, span, type = 'text', options, ...rest }) {
  const props = { value: value ?? '', onChange: (e) => onChange?.(e.target.value), 'aria-required': req || undefined, ...rest };
  return (
    <label className={span ? 'f span' : 'f'}>
      <span>{label}{req && ' *'}</span>
      {type === 'select' ? <select {...props}>{options.map((o) => <option key={o}>{o}</option>)}</select>
        : type === 'textarea' ? <textarea rows="2" {...props} />
        : <input type={type} autoComplete="off" {...props} />}
    </label>
  );
}

export const Check = ({ label, checked, onChange }) => (
  <label className="ck">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span>{label}</span>
  </label>
);

export const Details = ({ rows }) => (
  <dl className="dl">
    {rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
  </dl>
);

const PHOTO = 'image/jpeg,image/png,image/webp';

/** Picks and uploads a file. value and onChange carry { id, url, pdf } from the server. */
export function UploadField({ label, kind, token, value, onChange, action, path, extra }) {
  const [uploading, setUploading] = useState(false);
  const pick = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    action.run('Uploading…', async () => {
      try {
        onChange(await upload(file, kind, token, { path, extra }));
      } finally {
        setUploading(false);
      }
    });
  };
  const busy = uploading || !!action.busy;
  return (
    <div className="f">
      <span>{label}</span>
      <div className="row">
        {uploading ? (
          <span className="uploading"><span className="spinner" aria-hidden="true" /> Uploading…</span>
        ) : value && (value.pdf
          ? <a href={value.url} target="_blank" rel="noopener noreferrer" className="chip c-ok">Uploaded ✓ view</a>
          : <img className="thumb" src={value.url} alt={`Uploaded: ${label}`} />)}
        <label className={`btn ghost sm${busy ? ' is-busy' : ''}`} aria-disabled={busy}>
          {uploading ? (<><span className="spinner" aria-hidden="true" /> Uploading…</>) : value ? 'Replace' : 'Choose file'}
          <input type="file" className="visually-hidden" accept={kind === 'id' ? `${PHOTO},application/pdf` : PHOTO} onChange={pick} disabled={busy} />
        </label>
      </div>
    </div>
  );
}

/** Staff view of a stored file. Links are private and short-lived, so each is fetched when needed. */
export function StoredFile({ id, label }) {
  const [file, setFile] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setFile(null);
    setFailed(false);
    api(`/staff/uploads/${id}`, { token: 'staff' }).then((f) => live && setFile(f), () => live && setFailed(true));
    return () => { live = false; };
  }, [id]);
  if (failed) return <span className="small mute">{label}: couldn’t load</span>;
  if (!file) return <span className="small mute">Loading…</span>;
  return (
    <a href={file.url} target="_blank" rel="noopener noreferrer" className={file.pdf ? 'btn ghost sm' : undefined}>
      {file.pdf ? `View ${label}` : <img className="thumb" src={file.url} alt={label} />}
    </a>
  );
}
