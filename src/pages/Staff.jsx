import { useEffect, useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useNavigate,
  useOutletContext,
  useParams,
} from "react-router-dom";
import { MEMBER_STATUS, Passbook } from "../components/Passbook.jsx";
import { Details, Field, Messages, StoredFile } from "../components/ui.jsx";
import { api, getToken, post, setToken } from "../lib/api.js";
import { gm, inr, niceDate } from "../lib/format.js";
import { useAction, useLoad } from "../lib/hooks.js";

const REFRESH = 30000;

function StaffLogin({ onDone }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const action = useAction();
  const submit = () =>
    action.run("Checking…", async () => {
      setToken(
        "staff",
        (await post("/staff/login", { username, password })).token,
      );
      onDone();
    });
  return (
    <>
      <Messages {...action} />
      <form
        className="card narrow"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h2>Staff login</h2>
        <div className="grid">
          <Field
            label="Username"
            autoComplete="username"
            autoCapitalize="none"
            value={username}
            onChange={setUsername}
          />
          <Field
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
          />
        </div>
        <div className="row gap">
          <button className="btn" disabled={!!action.busy}>
            Enter
          </button>
        </div>
      </form>
    </>
  );
}

export function StaffArea() {
  const [signedIn, setSignedIn] = useState(!!getToken("staff"));
  const signOut = () => {
    setToken("staff", null);
    setSignedIn(false);
  };
  return signedIn ? (
    <StaffHome signOut={signOut} />
  ) : (
    <StaffLogin onDone={() => setSignedIn(true)} />
  );
}

function StaffHome({ signOut }) {
  const { data, error, reload } = useLoad("/staff/summary", {
    token: "staff",
    every: REFRESH,
  });
  const signedOut = error?.status === 401;
  useEffect(() => {
    if (signedOut) signOut();
  }, [signedOut]);
  if (!data)
    return error ? (
      <Messages err={error.message} />
    ) : (
      <p className="mute loading">Loading…</p>
    );
  const { settings } = data;
  return (
    <>
      <nav className="tabs">
        <NavLink to="/staff" end>
          Approvals ({data.approvals})
        </NavLink>
        <NavLink to="/staff/members">Members ({data.members})</NavLink>
        <NavLink to="/staff/settings">Rate & UPI</NavLink>
        {data.staff.role === "admin" && (
          <NavLink to="/staff/team">Staff</NavLink>
        )}
      </nav>
      <div className="row between small mute">
        {settings.rate ? (
          <span>
            Board rate: <b>{inr(settings.rate)}/g</b> · set{" "}
            {niceDate(settings.rateDate)}
          </span>
        ) : (
          <span>No board rate yet</span>
        )}
        <span>
          {data.staff.name} ·{" "}
          <button className="link" onClick={signOut}>
            Log out
          </button>
        </span>
      </div>
      {settings.rateDate !== data.today && (
        <p className="msg info">
          Set today’s board rate under Rate & UPI before approving payments.
        </p>
      )}
      {error && !signedOut && (
        <p className="msg info">
          The scheme data can’t be reached. What you see may be out of date.
        </p>
      )}
      <Outlet context={{ ...data, reloadSummary: reload }} />
    </>
  );
}

function MemberFacts({ m }) {
  const { nominee: n, guardian: g } = m;
  return (
    <>
      <Details
        rows={[
          ["Mobile", m.mobile],
          ["DOB", `${niceDate(m.dob)} (age ${m.age})`],
          ["Monthly", inr(m.monthly)],
          ["Email", m.email || "—"],
          ["PAN", m.pan || "—"],
          ["Phone", [m.phone, m.altPhone].filter(Boolean).join(", ") || "—"],
          ["Permanent address", `${m.addr}, ${m.state} ${m.pin}`],
          [
            "Correspondence",
            m.corrSame ? "Same" : `${m.corrAddr}, ${m.corrState} ${m.corrPin}`,
          ],
          ["Photo ID", m.idType === "Other" ? m.idOther : m.idType],
          [
            "Nominee",
            n
              ? `${n.name} (${n.rel})${n.mobile ? ` · ${n.mobile}` : ""}`
              : "None",
          ],
          ["Guardian", g ? `${g.name} (${g.rel}) · ${g.mobile}` : "—"],
          ["WhatsApp/SMS consent", m.consent ? "Yes" : "No"],
          ["Form submitted", niceDate(m.created)],
          ...(m.rejectReason ? [["Reason rejected", m.rejectReason]] : []),
        ]}
      />
      <div className="row">
        <StoredFile id={m.photoUpload} label="subscriber photo" />
        <StoredFile id={m.idUpload} label="ID proof" />
      </div>
    </>
  );
}

function PendingMember({ m, nextAc, today, action, done }) {
  const [ac, setAc] = useState(null); // null follows the next free number until staff type their own
  const [open, setOpen] = useState(today);
  const [reason, setReason] = useState("");
  const acNo = ac ?? nextAc;
  const approve = () =>
    action.run("Approving…", async () => {
      await post(
        `/staff/members/${m.id}/approve`,
        { acNo, openDate: open },
        "staff",
      );
      await done();
      return `${m.name} is now member ${acNo.trim().toUpperCase()}.`;
    });
  const reject = () =>
    action.run("Saving…", async () => {
      await post(`/staff/members/${m.id}/reject`, { reason }, "staff");
      await done();
      return "Membership rejected.";
    });
  return (
    <div className="card item">
      <div className="row between">
        <h3>{m.name}</h3>
        <span className="chip c-warn">New membership</span>
      </div>
      <MemberFacts m={m} />
      <div className="grid">
        <Field label="A/C No." value={acNo} onChange={setAc} />
        <Field
          label="Opening date"
          type="date"
          max={today}
          value={open}
          onChange={setOpen}
        />
        <Field
          label="Reason if rejecting"
          value={reason}
          onChange={setReason}
        />
      </div>
      <div className="row">
        <button
          className="btn ok sm"
          onClick={approve}
          disabled={!!action.busy}
        >
          Approve membership
        </button>
        <button className="btn no sm" onClick={reject} disabled={!!action.busy}>
          Reject
        </button>
      </div>
    </div>
  );
}

function PendingPayment({ p, boardRate, action, done }) {
  const [date, setDate] = useState(p.submitted);
  const [typedRate, setRate] = useState(null);
  const [reason, setReason] = useState("");
  const rate = typedRate ?? String(boardRate ?? "");
  const active = p.member.status === "active";
  const approve = () =>
    action.run("Crediting…", async () => {
      const { grams } = await post(
        `/staff/payments/${p.id}/approve`,
        { date, rate: Number(rate) },
        "staff",
      );
      await done();
      return `${gm(grams)} credited to ${p.member.name}.`;
    });
  const reject = () =>
    action.run("Saving…", async () => {
      await post(`/staff/payments/${p.id}/reject`, { reason }, "staff");
      await done();
      return "Payment rejected.";
    });
  return (
    <div className="card item">
      <div className="row between">
        <h3>
          {p.member.name} · {p.member.acNo || "new member"}
        </h3>
        <span className="chip c-warn">
          {p.kind === "inst" ? `Instalment ${p.month} of 10` : "Extra payment"}
        </span>
      </div>
      <Details
        rows={[
          ["Amount", <b>{inr(p.amount)}</b>],
          [
            "UTR",
            <>
              {p.utr || "—"}
              {p.utrRepeated && (
                <>
                  {" "}
                  <span className="chip c-bad">rejected before</span>
                </>
              )}
            </>,
          ],
          ["Submitted", niceDate(p.submitted)],
          ["Mobile", p.member.mobile],
        ]}
      />
      <div>
        {p.shot ? (
          <StoredFile id={p.shot} label="payment screenshot" />
        ) : (
          <span className="small mute">No screenshot</span>
        )}
      </div>
      <div className="grid">
        <Field
          label="Date realised"
          type="date"
          value={date}
          onChange={setDate}
        />
        <Field
          label="Board rate that day (₹/g)"
          type="number"
          inputMode="decimal"
          value={rate}
          onChange={setRate}
        />
        <div className="f">
          <span>Gold to credit</span>
          <b className="big">
            {Number(rate) > 0 ? gm(p.amount / Number(rate)) : "—"}
          </b>
        </div>
        <Field
          label="Reason if rejecting"
          value={reason}
          onChange={setReason}
        />
      </div>
      {!active && <p className="small mute">Approve the membership first.</p>}
      <div className="row">
        <button
          className="btn ok sm"
          onClick={approve}
          disabled={!active || !!action.busy}
        >
          Verified, credit gold
        </button>
        <button className="btn no sm" onClick={reject} disabled={!!action.busy}>
          Reject
        </button>
      </div>
    </div>
  );
}

export function Approvals() {
  const { settings, today, reloadSummary } = useOutletContext();
  const { data, error, reload } = useLoad("/staff/approvals", {
    token: "staff",
    every: REFRESH,
  });
  const action = useAction();
  const done = () => Promise.all([reload(), reloadSummary()]);
  if (!data)
    return error ? (
      <Messages err={error.message} />
    ) : (
      <p className="mute loading">Loading…</p>
    );
  return (
    <>
      <Messages {...action} />
      <h2 className="gap-lg">New memberships</h2>
      {data.members.map((m) => (
        <PendingMember
          key={m.id}
          m={m}
          nextAc={data.nextAc}
          today={today}
          action={action}
          done={done}
        />
      ))}
      {!data.members.length && <p className="mute">None waiting.</p>}
      <h2 className="gap-lg">Payments to verify</h2>
      <p className="small mute">
        Match each UTR with the bank or UPI statement before crediting gold.
      </p>
      {data.payments.map((p) => (
        <PendingPayment
          key={p.id}
          p={p}
          boardRate={settings.rate}
          action={action}
          done={done}
        />
      ))}
      {!data.payments.length && <p className="mute">None waiting.</p>}
    </>
  );
}

export function Members() {
  const { data, error } = useLoad("/staff/members", {
    token: "staff",
    every: REFRESH,
  });
  const [search, setSearch] = useState("");
  if (!data)
    return error ? (
      <Messages err={error.message} />
    ) : (
      <p className="mute loading">Loading…</p>
    );
  const q = search.trim().toLowerCase();
  const shown = data.filter((m) =>
    `${m.name} ${m.mobile} ${m.acNo || ""}`.toLowerCase().includes(q),
  );
  return (
    <>
      <div className="row between">
        <h2 style={{ margin: 0 }}>Members</h2>
        <Link className="btn sm" to="/staff/members/new">
          + Add member
        </Link>
      </div>
      <div className="grid gap">
        <Field
          label="Search by name, mobile or A/C"
          type="search"
          value={search}
          onChange={setSearch}
        />
      </div>
      <div className="card list">
        {shown.map((m) => (
          <div className="mrow" key={m.id}>
            <Link to={`/staff/members/${m.id}`}>
              <b>{m.name}</b>
              <br />
              <span className="small mute">
                {m.acNo || "—"} · {m.mobile}
              </span>
            </Link>
            <span className="small">
              {m.instalments}/10 · {gm(m.grams)}
            </span>
            <span className={`chip ${MEMBER_STATUS[m.status][1]}`}>
              {m.status}
            </span>
          </div>
        ))}
        {!shown.length && (
          <p className="mute">
            {data.length ? "No member matches that search." : "No members yet."}
          </p>
        )}
      </div>
    </>
  );
}

const TYPES = ["Instalment", "Extra payment"];
const METHODS = [
  "Cash",
  "UPI at counter",
  "Local cheque",
  "DD",
  "Electronic transfer",
];
const MONTHS = Array.from({ length: 10 }, (_, i) => String(i + 1));

function CounterPayment({ member, book, settings, today, action, done }) {
  const blank = () => ({
    type: TYPES[0],
    month: String(Math.min(book.month, 10)),
    amount: String(member.monthly),
    method: METHODS[0],
    ref: "",
    date: today,
    rate: String(settings.rate ?? ""),
  });
  const [c, setC] = useState(blank);
  const f = (key) => ({
    value: c[key],
    onChange: (v) => setC({ ...c, [key]: v }),
  });
  const inst = c.type === TYPES[0];
  const submit = () =>
    action.run("Crediting…", async () => {
      const { grams } = await post(
        `/staff/members/${member.id}/payments`,
        {
          kind: inst ? "inst" : "extra",
          month: inst ? Number(c.month) : null,
          amount: Number(c.amount),
          method: c.method,
          ref: c.ref,
          date: c.date,
          rate: Number(c.rate),
        },
        "staff",
      );
      setC(blank());
      await done();
      return `${gm(grams)} credited.`;
    });
  return (
    <form
      className="card"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <h3>Record a counter payment</h3>
      <p className="small mute">
        For cash, cheque, DD or UPI taken at the showroom. It is credited
        straight away.
      </p>
      <div className="grid">
        <Field label="Type" type="select" options={TYPES} {...f("type")} />
        {inst && (
          <Field
            label="Instalment no."
            type="select"
            options={MONTHS}
            {...f("month")}
          />
        )}
        <Field
          label="Amount (₹)"
          type="number"
          inputMode="numeric"
          {...f("amount")}
        />
        <Field
          label="Method"
          type="select"
          options={METHODS}
          {...f("method")}
        />
        <Field label="Receipt / cheque no." {...f("ref")} />
        <Field label="Date realised" type="date" max={today} {...f("date")} />
        <Field
          label="Board rate that day (₹/g)"
          type="number"
          inputMode="decimal"
          {...f("rate")}
        />
      </div>
      <div className="row gap">
        <button className="btn sm" disabled={!!action.busy}>
          Credit payment
        </button>
      </div>
    </form>
  );
}

function DangerZone({ member, action }) {
  const navigate = useNavigate();
  const { reloadSummary } = useOutletContext();
  const [confirming, setConfirming] = useState(false);
  const remove = () =>
    action.run("Removing…", async () => {
      await api(`/staff/members/${member.id}`, {
        method: "DELETE",
        token: "staff",
      });
      await reloadSummary();
      navigate("/staff/members");
      return "";
    });
  return (
    <section className="card item">
      <h3>Danger zone</h3>
      <p className="small mute">
        Permanently delete {member.name}
        {member.acNo ? ` (${member.acNo})` : ""}, all their payments and
        uploaded files. This cannot be undone.
      </p>
      {confirming ? (
        <div className="row">
          <button
            className="btn no sm"
            onClick={remove}
            disabled={!!action.busy}
          >
            Yes, permanently delete
          </button>
          <button
            className="btn ghost sm"
            onClick={() => setConfirming(false)}
            disabled={!!action.busy}
          >
            Cancel
          </button>
        </div>
      ) : (
        <div className="row">
          <button
            className="btn no sm"
            onClick={() => setConfirming(true)}
            disabled={!!action.busy}
          >
            Remove member
          </button>
        </div>
      )}
    </section>
  );
}

export function MemberDetail() {
  const { id } = useParams();
  const { settings, today, staff } = useOutletContext();
  const { data, error, reload } = useLoad(`/staff/members/${id}`, {
    token: "staff",
    every: REFRESH,
  });
  const action = useAction();
  return (
    <>
      <div className="gap">
        <Link className="btn ghost sm" to="/staff/members">
          ← All members
        </Link>
      </div>
      <Messages {...action} err={action.err || (!data && error?.message)} />
      {!data && !error && <p className="mute loading">Loading…</p>}
      {data && (
        <>
          <Passbook member={data.member} book={data.book} staff />
          <section className="card item">
            <h3>Member details</h3>
            <MemberFacts m={data.member} />
          </section>
          {data.member.status === "active" && (
            <CounterPayment
              member={data.member}
              book={data.book}
              settings={settings}
              today={today}
              action={action}
              done={reload}
            />
          )}
          {staff.role === "admin" && (
            <DangerZone member={data.member} action={action} />
          )}
        </>
      )}
    </>
  );
}

export function Settings() {
  const { settings, staff, reloadSummary } = useOutletContext();
  const [rate, setRate] = useState(String(settings.rate ?? ""));
  const [upi, setUpi] = useState(settings.upi);
  const [payee, setPayee] = useState(settings.payee);
  const action = useAction();
  const admin = staff.role === "admin";
  const save = () =>
    action.run("Saving…", async () => {
      await api("/staff/settings", {
        method: "PUT",
        token: "staff",
        body: { rate: Number(rate), upi, payee },
      });
      await reloadSummary();
      return "Saved.";
    });
  return (
    <>
      <Messages {...action} />
      <form
        className="card"
        style={{ maxWidth: 560 }}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <h2>Rate & UPI</h2>
        <div className="grid">
          <Field
            label="Today's board rate (₹ per gram)"
            req
            type="number"
            inputMode="decimal"
            value={rate}
            onChange={setRate}
          />
          <Field
            label="Store UPI ID"
            placeholder="name@bank"
            value={upi}
            onChange={setUpi}
            disabled={!admin}
          />
          <Field
            label="Payee name shown in UPI apps"
            value={payee}
            onChange={setPayee}
            disabled={!admin}
          />
        </div>
        {!admin && (
          <p className="small mute">
            Only an admin can change the UPI ID and payee name.
          </p>
        )}
        <p className="small mute">
          The rate pre-fills each approval and counter payment; staff can still
          change it to the rate on the date the money was realised.
        </p>
        <div className="row gap">
          <button className="btn" disabled={!!action.busy}>
            Save
          </button>
        </div>
      </form>
      <AdminAlerts />
    </>
  );
}

/** Saved on its own, so changing the number doesn't mark the board rate as set today. */
function AdminAlerts() {
  const { settings, staff, reloadSummary } = useOutletContext();
  const [mobile, setMobile] = useState(settings.adminMobile);
  const action = useAction();
  const admin = staff.role === "admin";
  const save = () =>
    action.run("Saving…", async () => {
      await api("/staff/settings/admin-mobile", {
        method: "PUT",
        token: "staff",
        body: { adminMobile: mobile },
      });
      await reloadSummary();
      return mobile
        ? `Saved. New join alerts will go to ${mobile}.`
        : "Saved. Admin alerts are off.";
    });
  return (
    <form
      className="card"
      style={{ maxWidth: 560 }}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <h2>WhatsApp alerts</h2>
      <Messages {...action} />
      <div className="grid">
        <Field
          label="Admin WhatsApp number"
          type="tel"
          inputMode="numeric"
          maxLength={10}
          placeholder="10-digit mobile"
          value={mobile}
          onChange={(v) => setMobile(v.replace(/\D/g, ""))}
          disabled={!admin}
        />
      </div>
      <p className="small mute">
        {admin
          ? "This number gets a WhatsApp message whenever a customer submits the join form. Leave it blank to stop these messages."
          : "Only an admin can change this number."}
      </p>
      {admin && (
        <div className="row gap">
          <button className="btn" disabled={!!action.busy}>
            Save number
          </button>
        </div>
      )}
    </form>
  );
}

const ROLES = ["Staff", "Admin"];

export function StaffTeam() {
  const { staff } = useOutletContext();
  const { data, error, reload } = useLoad("/staff/staff", {
    token: "staff",
    every: REFRESH,
  });
  const action = useAction();
  const [form, setForm] = useState({ username: "", name: "", role: ROLES[0] });
  const [cred, setCred] = useState(null); // one-time { username, password } to show
  const f = (key) => ({
    value: form[key],
    onChange: (v) => setForm({ ...form, [key]: v }),
  });

  if (staff.role !== "admin")
    return <p className="mute">Only an admin can manage staff.</p>;

  const add = () =>
    action.run("Adding…", async () => {
      const res = await post(
        "/staff/staff",
        {
          username: form.username,
          name: form.name,
          role: form.role.toLowerCase(),
        },
        "staff",
      );
      setCred(res);
      setForm({ username: "", name: "", role: ROLES[0] });
      await reload();
      return `${res.username} added.`;
    });

  const toggle = (s) =>
    action.run(s.active ? "Switching off…" : "Switching on…", async () => {
      await post(`/staff/staff/${s.id}/active`, { active: !s.active }, "staff");
      await reload();
      return `${s.username} ${s.active ? "switched off" : "switched on"}.`;
    });

  const resetPw = (s) =>
    action.run("Resetting…", async () => {
      const res = await post(`/staff/staff/${s.id}/password`, {}, "staff");
      setCred(res);
      return `New password set for ${res.username}.`;
    });

  return (
    <>
      <Messages {...action} />
      {cred && (
        <div className="msg okm" role="status">
          <b>Password for {cred.username}</b> — copy it now, it won’t be shown
          again:
          <div className="row gap">
            <code className="big">{cred.password}</code>
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => navigator.clipboard?.writeText(cred.password)}
            >
              Copy
            </button>
            <button
              type="button"
              className="link"
              onClick={() => setCred(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
      <form
        className="card"
        style={{ maxWidth: 560 }}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <h2>Add staff</h2>
        <div className="grid">
          <Field
            label="Username"
            req
            autoCapitalize="none"
            placeholder="e.g. ravi"
            {...f("username")}
          />
          <Field label="Full name" req {...f("name")} />
          <Field label="Role" type="select" options={ROLES} {...f("role")} />
        </div>
        <p className="small mute">
          A one-time password is generated and shown once. Admins can manage
          staff, the UPI ID and alerts; staff cannot.
        </p>
        <div className="row gap">
          <button className="btn" disabled={!!action.busy}>
            Add staff
          </button>
        </div>
      </form>
      <h2 className="gap-lg">Staff accounts</h2>
      {!data ? (
        error ? (
          <Messages err={error.message} />
        ) : (
          <p className="mute loading">Loading…</p>
        )
      ) : (
        <div className="card list">
          {data.map((s) => (
            <div className="mrow" key={s.id}>
              <div>
                <b>{s.name}</b>
                <br />
                <span className="small mute">
                  @{s.username} · {s.role}
                  {s.self ? " · you" : ""}
                </span>
              </div>
              <span className={`chip ${s.active ? "c-ok" : "c-bad"}`}>
                {s.active ? "active" : "off"}
              </span>
              <div className="row gap">
                <button
                  className="btn ghost sm"
                  onClick={() => resetPw(s)}
                  disabled={!!action.busy}
                >
                  Reset password
                </button>
                {!s.self && (
                  <button
                    className={`btn ${s.active ? "no" : "ok"} sm`}
                    onClick={() => toggle(s)}
                    disabled={!!action.busy}
                  >
                    {s.active ? "Switch off" : "Switch on"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
