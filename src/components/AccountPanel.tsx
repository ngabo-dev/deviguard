import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, LockKeyhole, Plus, ShieldAlert, X } from "lucide-react";
import {
  listDevices,
  loginUser,
  registerDevice,
  registerUser,
  submitTheftReport,
  type AuthResponse,
  type Device,
} from "../lib/deviceRegistry";

function AccountPanel() {
  const [auth, setAuth] = useState<AuthResponse | null>(null);
  const [mode, setMode] = useState<"login" | "register">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [devices, setDevices] = useState<Device[]>([]);
  const [label, setLabel] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [reportDetails, setReportDetails] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (auth === null) {
      setDevices([]);
      return () => {
        active = false;
      };
    }

    listDevices(auth.access_token)
      .then((result) => {
        if (active) setDevices(result);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load your devices.");
      });

    return () => {
      active = false;
    };
  }, [auth]);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result =
        mode === "register"
          ? await registerUser(email, password)
          : await loginUser(email, password);
      setAuth(result);
      setPassword("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRegisterDevice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (auth === null) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await registerDevice(auth.access_token, identifier, label);
      setIdentifier("");
      setLabel("");
      setDevices(await listDevices(auth.access_token));
      setMessage("Device registered to your account.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not register this device.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReport(event: FormEvent<HTMLFormElement>, device: Device) {
    event.preventDefault();
    if (auth === null) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await submitTheftReport(auth.access_token, device.id, reportDetails[device.id] ?? "");
      setReportDetails((current) => ({ ...current, [device.id]: "" }));
      setDevices(await listDevices(auth.access_token));
      setMessage("Report submitted for review. It will not appear as confirmed until reviewed.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not submit the report.");
    } finally {
      setBusy(false);
    }
  }

  function signOut() {
    setAuth(null);
    setMessage("");
    setError("");
  }

  return (
    <section className="account-section section-wrap" id="account">
      <div className="account-intro">
        <div className="eyebrow eyebrow-dark"><span className="eyebrow-dot" /> YOUR PRIVATE DEVICE RECORD</div>
        <h2>Make your account<br /><span>part of the protection.</span></h2>
        <p>Register devices you own and submit a theft report for review. A report is not public until it is verified.</p>
        <div className="account-privacy"><LockKeyhole size={15} /> Device and owner details are never shown in public checks.</div>
      </div>

      <div className="account-card">
        {auth === null ? (
          <>
            <div className="account-card-head">
              <div>
                <h3>{mode === "register" ? "Create your account" : "Welcome back"}</h3>
                <p>{mode === "register" ? "Secure your personal device records." : "Sign in to manage your devices."}</p>
              </div>
              <span className="account-icon"><LockKeyhole size={19} /></span>
            </div>
            <form className="account-form" onSubmit={handleAuth}>
              <label htmlFor="account-email">Email address</label>
              <input id="account-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
              <label htmlFor="account-password">Password</label>
              <input
                id="account-password"
                type="password"
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                minLength={mode === "register" ? 12 : 1}
                maxLength={128}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              {mode === "register" && <small>Use at least 12 characters.</small>}
              <button type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "register" ? "Create account" : "Sign in"} <ArrowRight size={16} /></button>
            </form>
            <p className="account-switch">
              {mode === "register" ? "Already registered?" : "New to Deviguard?"}{" "}
              <button type="button" onClick={() => setMode(mode === "register" ? "login" : "register")}>
                {mode === "register" ? "Sign in" : "Create an account"}
              </button>
            </p>
          </>
        ) : (
          <>
            <div className="account-card-head">
              <div>
                <h3>Your devices</h3>
                <p>Signed in as {auth.user.email}</p>
              </div>
              <button className="signout-button" type="button" onClick={signOut}><X size={15} /> Sign out</button>
            </div>
            <form className="account-form device-form" onSubmit={handleRegisterDevice}>
              <label htmlFor="device-label">Device name</label>
              <input id="device-label" required maxLength={80} placeholder="e.g. My phone" value={label} onChange={(event) => setLabel(event.target.value)} />
              <label htmlFor="device-identifier">IMEI or serial number</label>
              <input id="device-identifier" required minLength={6} maxLength={64} pattern="[A-Za-z0-9._\x2F\x2D]+" value={identifier} onChange={(event) => setIdentifier(event.target.value)} />
              <button type="submit" disabled={busy}><Plus size={16} /> Register device</button>
            </form>
            <div className="device-list">
              {devices.length === 0 ? (
                <p className="empty-devices">No devices registered yet.</p>
              ) : devices.map((device) => (
                <article className="registered-device" key={device.id}>
                  <div className="registered-device-head">
                    <div><strong>{device.label}</strong><span>{device.identifier}</span></div>
                    <span className={`device-status status-${device.status}`}>{device.status.replaceAll("_", " ")}</span>
                  </div>
                  {device.status === "clear" && (
                    <details className="report-details">
                      <summary><ShieldAlert size={14} /> Report this device stolen</summary>
                      <form onSubmit={(event) => void handleReport(event, device)}>
                        <label className="sr-only" htmlFor={`report-${device.id}`}>Report details</label>
                        <textarea
                          id={`report-${device.id}`}
                          required
                          minLength={10}
                          maxLength={2000}
                          placeholder="Describe when and where the loss occurred. Do not include passwords or banking details."
                          value={reportDetails[device.id] ?? ""}
                          onChange={(event) => setReportDetails((current) => ({ ...current, [device.id]: event.target.value }))}
                        />
                        <button type="submit" disabled={busy}>Submit for review</button>
                      </form>
                    </details>
                  )}
                </article>
              ))}
            </div>
          </>
        )}
        {error && <p className="account-feedback account-error" role="alert">{error}</p>}
        {message && <p className="account-feedback account-success" role="status">{message}</p>}
      </div>
    </section>
  );
}

export default AccountPanel;
