import { useEffect, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { OtpForm } from "../components/OtpForm.jsx";
import {
  Check,
  Details,
  Field,
  Messages,
  UploadField,
} from "../components/ui.jsx";
import { api, post, setToken } from "../lib/api.js";
import { age, inr, isMinor, niceDate, today } from "../lib/format.js";
import { useAction } from "../lib/hooks.js";
import { ID_TYPES, STATES, TERMS, TERMS_VERSION } from "../lib/scheme-text.js";

const blankPerson = {
  name: "",
  rel: "",
  dob: "",
  mobile: "",
  phone: "",
  email: "",
  addr: "",
  state: "Jharkhand",
  pin: "",
  pan: "",
  idType: ID_TYPES[0],
};
const blankForm = {
  mobile: "", // staff mode only; customers get their mobile from the OTP step
  acNo: "", // staff mode only
  openDate: "", // staff mode only
  name: "",
  dob: "",
  phone: "",
  altPhone: "",
  email: "",
  pan: "",
  addr: "",
  state: "Jharkhand",
  pin: "",
  corrSame: true,
  corrAddr: "",
  corrState: "Jharkhand",
  corrPin: "",
  hasNominee: false,
  nominee: blankPerson,
  guardian: blankPerson,
  monthly: "3000",
  idType: ID_TYPES[0],
  idOther: "",
  idFile: null,
  photoFile: null,
  tc: false,
  consent: true,
};

const MOBILE = /^[6-9]\d{9}$/;
const PIN = /^\d{6}$/;
const PAN = /^[A-Z]{5}\d{4}[A-Z]$/;
const EMAIL = /^\S+@\S+\.\S+$/;
// Over ₹2 lakh across the 10-month tenure: PAN and Aadhaar are both mandatory.
const overTwoLakh = (d) => Number(d.monthly) * 10 > 200000;

/** First problem on a step, or ''. The server checks everything again. */
function problem(step, d, staffMode = false) {
  if (step === 1) {
    if (staffMode && !MOBILE.test(d.mobile))
      return "Enter a valid 10-digit mobile number.";
    if (!d.name.trim()) return "Enter the subscriber’s full name.";
    if (age(d.dob) === null || age(d.dob) < 0 || age(d.dob) >= 120)
      return "Enter a valid date of birth.";
    if (!d.addr.trim()) return "Enter the permanent address.";
    if (!PIN.test(d.pin)) return "Pincode must be 6 digits.";
    if (!d.corrSame && (!d.corrAddr.trim() || !PIN.test(d.corrPin)))
      return "Enter the correspondence address and its 6-digit pincode.";
    if (d.email && !EMAIL.test(d.email.trim()))
      return "That email doesn’t look right.";
    if (d.pan && !PAN.test(d.pan)) return "PAN should look like ABCDE1234F.";
  }
  if (step === 2) {
    if (d.hasNominee && (!d.nominee.name.trim() || !d.nominee.rel.trim()))
      return "Enter the nominee’s name and relation, or untick “Add a nominee”.";
    if (
      isMinor(d.dob) &&
      (!d.guardian.name.trim() ||
        !d.guardian.rel.trim() ||
        !MOBILE.test(d.guardian.mobile))
    )
      return "A minor needs a parent/guardian with name, relation and 10-digit mobile.";
    for (const p of [
      d.hasNominee && d.nominee,
      isMinor(d.dob) && d.guardian,
    ].filter(Boolean)) {
      if (p.email && !EMAIL.test(p.email.trim()))
        return `The email for ${p.name} doesn’t look right.`;
      if (p.pan && !PAN.test(p.pan))
        return `The PAN for ${p.name} should look like ABCDE1234F.`;
    }
  }
  if (step === 3) {
    const amount = Number(d.monthly);
    if (!(amount >= 3000) || amount % 1000)
      return "Monthly amount must be at least ₹3,000, in steps of ₹1,000.";
    if (overTwoLakh(d) && !d.pan)
      return "Over ₹2 lakh in 10 months: PAN is mandatory. Add it in the subscriber details.";
    if (overTwoLakh(d) && d.idType !== ID_TYPES[0])
      return "Over ₹2 lakh in 10 months: Aadhaar is mandatory. Choose Aadhaar as the photo ID and upload it.";
    if (d.idType === "Other" && !d.idOther.trim())
      return "Say which photo ID you are using.";
    if (!d.idFile) return "Upload a copy of the photo ID.";
    if (!d.photoFile) return "Upload a passport-size photo.";
  }
  if (step === 4) {
    if (staffMode) {
      if (!d.acNo.trim()) return "Give the member an A/C No.";
      if (!d.openDate) return "Pick the opening date.";
      if (d.openDate > today()) return "The opening date can’t be in the future.";
    }
    if (!d.tc) return "Please accept the terms and conditions to continue.";
  }
  return "";
}

function PersonFields({ who, value, onChange, mobileRequired }) {
  const f = (key, transform = (v) => v) => ({
    value: value[key],
    onChange: (v) => onChange({ ...value, [key]: transform(v) }),
  });
  const digits = (v) => v.replace(/\D/g, "");
  return (
    <div className="grid">
      <Field label={`Name of the ${who}`} req {...f("name")} />
      <Field label="Relation with subscriber" req {...f("rel")} />
      <Field label="Date of birth" type="date" max={today()} {...f("dob")} />
      <Field
        label="Mobile (M)"
        type="tel"
        inputMode="numeric"
        maxLength={10}
        req={mobileRequired}
        {...f("mobile", digits)}
      />
      <Field
        label="Phone (T)"
        type="tel"
        inputMode="numeric"
        maxLength={20}
        {...f("phone")}
      />
      <Field label="Email" type="email" {...f("email")} />
      <Field label="Address" type="textarea" span {...f("addr")} />
      <Field label="State" type="select" options={STATES} {...f("state")} />
      <Field
        label="Pincode"
        inputMode="numeric"
        maxLength={6}
        {...f("pin", digits)}
      />
      <Field
        label="PAN Card No."
        maxLength={10}
        {...f("pan", (v) => v.toUpperCase())}
      />
      <Field
        label="Photo ID proof"
        type="select"
        options={ID_TYPES}
        {...f("idType")}
      />
    </div>
  );
}

export function Join({ staff: staffMode = false }) {
  const ctx = useOutletContext();
  const reloadSummary = ctx?.reloadSummary;
  const [step, setStep] = useState(staffMode ? 1 : 0);
  const [mobile, setMobile] = useState("");
  const [token, setJoinToken] = useState("");
  const [d, setD] = useState(() =>
    staffMode ? { ...blankForm, openDate: today() } : blankForm,
  );
  const action = useAction();
  const navigate = useNavigate();
  const memberMobile = staffMode ? d.mobile : mobile;

  // Pre-fill the A/C No. with the next free number, like the approvals screen.
  useEffect(() => {
    if (!staffMode) return;
    let live = true;
    api("/staff/next-ac", { token: "staff" })
      .then(
        (r) =>
          live &&
          setD((old) =>
            old.acNo ? old : { ...old, acNo: String(r.nextAc ?? "") },
          ),
      )
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [staffMode]);

  const set = (key) => (v) => setD((old) => ({ ...old, [key]: v }));
  const f = (key, transform = (v) => v) => ({
    value: d[key],
    onChange: (v) => set(key)(transform(v)),
  });
  const digits = (v) => v.replace(/\D/g, "");
  const minor = isMinor(d.dob);

  const go = (n) => {
    action.fail("");
    setStep(n);
    scrollTo(0, 0);
  };
  const next = () => {
    const err = problem(step, d, staffMode);
    if (err) action.fail(err);
    else if (step < 4) go(step + 1);
    else submit();
  };
  const submit = () =>
    action.run(staffMode ? "Adding member…" : "Saving your form…", async () => {
      for (const s of [1, 2, 3, 4]) {
        const err = problem(s, d, staffMode);
        if (err) {
          setStep(s);
          throw new Error(err);
        }
      }
      const {
        hasNominee,
        nominee,
        guardian,
        idFile,
        photoFile,
        monthly,
        mobile: _m,
        acNo,
        openDate,
        ...rest
      } = d;
      const payload = {
        ...rest,
        monthly: Number(monthly),
        nominee: hasNominee ? nominee : null,
        guardian: minor ? guardian : null,
        idUpload: idFile.id,
        photoUpload: photoFile.id,
        tcVersion: TERMS_VERSION,
      };
      if (staffMode) {
        const res = await post(
          "/staff/members",
          { ...payload, mobile: memberMobile, acNo, openDate },
          "staff",
        );
        await reloadSummary?.();
        navigate(`/staff/members/${res.id}`, { replace: true });
        return;
      }
      const res = await post("/enrol", payload, token);
      setToken("customer", res.token);
      navigate("/pay/instalment", { replace: true, state: { enrolled: true } });
    });

  const stepList = staffMode ? [1, 2, 3, 4] : [0, 1, 2, 3, 4];
  const progress = (
    <>
      <div className="steps" aria-hidden="true">
        {stepList.map((i) => (
          <i key={i} className={i <= step ? "on" : ""} />
        ))}
      </div>
      <p className="small mute">
        Step {staffMode ? step : step + 1} of {stepList.length}
      </p>
    </>
  );

  if (step === 0) {
    return (
      <div className="card">
        {progress}
        <h2>Verify your mobile</h2>
        <p className="mute">
          This number identifies your membership. Redemption OTPs go to it.
        </p>
        <OtpForm
          purpose="join"
          button="Verify and continue"
          onVerified={(t, m) => {
            setJoinToken(t);
            setMobile(m);
            go(1);
          }}
        />
      </div>
    );
  }

  return (
    <>
      <Messages {...action} />
      <form
        className="card"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
      >
        {progress}

        {step === 1 && (
          <>
            <h2>Subscriber’s information</h2>
            <div className="grid">
              <Field
                label="Full name (as on ID)"
                req
                autoComplete="name"
                {...f("name")}
              />
              <Field
                label="Date of birth"
                req
                type="date"
                max={today()}
                {...f("dob")}
              />
              {staffMode ? (
                <Field
                  label="Mobile (M)"
                  req
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  {...f("mobile", digits)}
                />
              ) : (
                <Field label="Mobile (M), verified" value={mobile} disabled />
              )}
              <Field
                label="Phone (T)"
                type="tel"
                inputMode="numeric"
                maxLength={20}
                {...f("phone")}
              />
              <Field
                label="Phone (T, alternate)"
                type="tel"
                inputMode="numeric"
                maxLength={20}
                {...f("altPhone")}
              />
              <Field
                label="Email"
                type="email"
                autoComplete="email"
                {...f("email")}
              />
              <Field
                label="PAN Card No."
                req={overTwoLakh(d)}
                maxLength={10}
                placeholder="ABCDE1234F"
                {...f("pan", (v) => v.toUpperCase())}
              />
              <Field
                label="Permanent address"
                req
                type="textarea"
                span
                {...f("addr")}
              />
              <Field
                label="State"
                req
                type="select"
                options={STATES}
                {...f("state")}
              />
              <Field
                label="Pincode"
                req
                inputMode="numeric"
                maxLength={6}
                {...f("pin", digits)}
              />
            </div>
            <Check
              label="Correspondence address is the same as permanent address"
              checked={d.corrSame}
              onChange={set("corrSame")}
            />
            {!d.corrSame && (
              <div className="grid">
                <Field
                  label="Correspondence address"
                  req
                  type="textarea"
                  span
                  {...f("corrAddr")}
                />
                <Field
                  label="State"
                  type="select"
                  options={STATES}
                  {...f("corrState")}
                />
                <Field
                  label="Pincode"
                  req
                  inputMode="numeric"
                  maxLength={6}
                  {...f("corrPin", digits)}
                />
              </div>
            )}
            {minor && (
              <p className="msg info">
                The subscriber is under 18, so a parent or guardian is needed on
                the next step.
              </p>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <h2>Nominee {minor && "and guardian"}</h2>
            <Check
              label="Add a nominee (optional)"
              checked={d.hasNominee}
              onChange={set("hasNominee")}
            />
            {d.hasNominee && (
              <PersonFields
                who="nominee"
                value={d.nominee}
                onChange={set("nominee")}
              />
            )}
            {minor && (
              <>
                <h3 className="gap-lg">
                  Parent / guardian (subscriber is a minor)
                </h3>
                <PersonFields
                  who="parent/guardian"
                  mobileRequired
                  value={d.guardian}
                  onChange={set("guardian")}
                />
              </>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <h2>Plan and documents</h2>
            <div className="grid">
              <Field
                label="Monthly amount (₹)"
                req
                type="number"
                min="3000"
                step="1000"
                inputMode="numeric"
                {...f("monthly")}
              />
              <div className="f">
                <span>10-month total</span>
                <b className="big">{inr(Number(d.monthly) * 10)}</b>
              </div>
            </div>
            {overTwoLakh(d) && (
              <div className="msg info">
                This plan totals over ₹2 lakh, so PAN and Aadhaar are both
                mandatory: enter the PAN in the subscriber details, and choose
                and upload Aadhaar as the photo ID below.
                {!d.pan && (
                  <div className="row gap">
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() => go(1)}
                    >
                      Add PAN in subscriber details
                    </button>
                  </div>
                )}
              </div>
            )}
            <div className="grid gap">
              <Field
                label="Photo ID proof"
                req
                type="select"
                options={ID_TYPES}
                {...f("idType")}
              />
              {d.idType === "Other" && (
                <Field label="Which ID?" req {...f("idOther")} />
              )}
            </div>
            <div className="grid gap">
              <UploadField
                label="Copy of photo ID (photo or PDF)"
                kind="id"
                token={staffMode ? "staff" : token}
                path={staffMode ? "/staff/uploads" : undefined}
                extra={staffMode ? { mobile: d.mobile } : undefined}
                value={d.idFile}
                onChange={set("idFile")}
                action={action}
              />
              <UploadField
                label="Passport-size photo"
                kind="photo"
                token={staffMode ? "staff" : token}
                path={staffMode ? "/staff/uploads" : undefined}
                extra={staffMode ? { mobile: d.mobile } : undefined}
                value={d.photoFile}
                onChange={set("photoFile")}
                action={action}
              />
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h2>Review and accept</h2>
            {staffMode && (
              <div className="grid gap">
                <Field
                  label="A/C No."
                  req
                  {...f("acNo", (v) => v.toUpperCase())}
                />
                <Field
                  label="Opening date"
                  req
                  type="date"
                  max={today()}
                  {...f("openDate")}
                />
              </div>
            )}
            <Details
              rows={[
                ["Name", d.name],
                ["Mobile", memberMobile],
                ["Date of birth", niceDate(d.dob)],
                ["Email", d.email || "—"],
                ["PAN", d.pan || "—"],
                ["Permanent address", `${d.addr}, ${d.state} ${d.pin}`],
                [
                  "Correspondence",
                  d.corrSame
                    ? "Same as permanent"
                    : `${d.corrAddr}, ${d.corrState} ${d.corrPin}`,
                ],
                ["Monthly amount", inr(d.monthly)],
                ["Duration", "10 months"],
                ["Photo ID", d.idType === "Other" ? d.idOther : d.idType],
                [
                  "Nominee",
                  d.hasNominee
                    ? `${d.nominee.name} (${d.nominee.rel})`
                    : "None",
                ],
                [
                  "Guardian",
                  minor
                    ? `${d.guardian.name} (${d.guardian.rel})`
                    : "Not needed",
                ],
              ]}
            />
            <details className="tc">
              <summary>Read the Swarna Sanchay terms and conditions</summary>
              <ol>
                {TERMS.map(([title, text]) => (
                  <li key={title}>
                    <b>{title}:</b> {text}
                  </li>
                ))}
              </ol>
            </details>
            <Check
              label={
                staffMode
                  ? "The subscriber has read and accepted all the terms and conditions of the SWARNA SANCHAY SCHEME."
                  : "I have read all the terms and conditions of the SWARNA SANCHAY SCHEME and I agree to abide by the same."
              }
              checked={d.tc}
              onChange={set("tc")}
            />
            <Check
              label={
                staffMode
                  ? "The subscriber consents to receive messages from Navratna Jewellers on WhatsApp, SMS or other social media, and calls about its products and offers."
                  : "I give consent to receive messages from Navratna Jewellers on WhatsApp, SMS or other social media, and calls about its products and offers."
              }
              checked={d.consent}
              onChange={set("consent")}
            />
          </>
        )}

        <div className="row gap-lg">
          {step > 1 && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => go(step - 1)}
              disabled={!!action.busy}
            >
              Back
            </button>
          )}
          <button className="btn" disabled={!!action.busy}>
            {step === 3
              ? "Review"
              : step === 4
                ? staffMode
                  ? "Add member"
                  : "Submit and pay first instalment"
                : "Continue"}
          </button>
        </div>
      </form>
    </>
  );
}
