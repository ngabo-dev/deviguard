import { useState, useEffect, type FormEvent } from "react";
import {
  Activity,
  ArrowRight,
  BadgeCheck,
  Bell,
  Check,
  CircleHelp,
  ClipboardCheck,
  Globe2,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Smartphone,
  Users,
} from "lucide-react";
import StaffConsole from "./StaffConsole";
import {
  changePassword,
  checkDevice,
  loginUser,
  type AuthResponse,
  type UserRole,
} from "../lib/deviceRegistry";

type ViewId = "overview" | "devices" | "verify" | "reports" | "intake" | "users" | "registry" | "audit" | "transfers" | "settings";

type NavigationItem = {
  id: ViewId;
  label: string;
  icon: typeof LayoutDashboard;
};

const roleLabels: Record<UserRole, string> = {
  system_admin: "System administrator",
  case_reviewer: "Case reviewer",
  device_registrar: "Device registrar",
  read_only_auditor: "Read-only auditor",
};

const navigationByRole: Record<UserRole, NavigationItem[]> = {
  system_admin: [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "users", label: "Users & access", icon: Users },
    { id: "reports", label: "Case review", icon: ClipboardCheck },
    { id: "devices", label: "Device registration", icon: Smartphone },
    { id: "registry", label: "Registry search", icon: Search },
    { id: "audit", label: "Audit trail", icon: Activity },
    { id: "settings", label: "Account & security", icon: Settings },
  ],
  case_reviewer: [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "reports", label: "Case queue", icon: ClipboardCheck },
    { id: "registry", label: "Registry search", icon: Search },
    { id: "audit", label: "My review activity", icon: Activity },
    { id: "settings", label: "Account & security", icon: Settings },
  ],
  device_registrar: [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "devices", label: "Register devices", icon: Smartphone },
    { id: "intake", label: "Case intake", icon: ClipboardCheck },
    { id: "registry", label: "Registry search", icon: Search },
    { id: "audit", label: "My activity", icon: Activity },
    { id: "settings", label: "Account & security", icon: Settings },
  ],
  read_only_auditor: [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "reports", label: "Report records", icon: ClipboardCheck },
    { id: "registry", label: "Registry search", icon: Search },
    { id: "audit", label: "Audit trail", icon: Activity },
    { id: "settings", label: "Account & security", icon: Settings },
  ],
};

function AccountPanel() {
  const [auth, setAuth] = useState<AuthResponse | null>(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("deviguard_auth");
      if (stored) {
        try {
          return JSON.parse(stored) as AuthResponse;
        } catch {
          localStorage.removeItem("deviguard_auth");
        }
      }
    }
    return null;
  });
  const [activeView, setActiveView] = useState<ViewId>("overview");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [checkIdentifier, setCheckIdentifier] = useState("");
  const [checkMessage, setCheckMessage] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (auth) {
      localStorage.setItem("deviguard_auth", JSON.stringify(auth));
    } else {
      localStorage.removeItem("deviguard_auth");
    }
  }, [auth]);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await loginUser(email, password);
      setAuth(result);
      setPassword("");
      setActiveView("overview");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCheck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setCheckMessage("");
    try {
      const result = await checkDevice(checkIdentifier.trim());
      if (result.status === "reported_stolen") {
        setCheckMessage("A confirmed theft report is recorded. Do not complete the purchase; contact appropriate authorities.");
      } else if (result.status === "recovered") {
        setCheckMessage("This device has a recovered status in the registry. This check is not proof of ownership.");
      } else {
        setCheckMessage("No confirmed theft report was found. This is not proof of ownership or legitimacy.");
      }
    } catch (cause) {
      setCheckMessage(cause instanceof Error ? cause.message : "The registry could not be reached. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (auth === null) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const user = await changePassword(auth.access_token, currentPassword, newPassword);
      setAuth({ ...auth, user });
      setCurrentPassword("");
      setNewPassword("");
      setMessage("Password updated successfully.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update your password.");
    } finally {
      setBusy(false);
    }
  }

  function signOut() {
    setAuth(null);
    setActiveView("overview");
    setMessage("");
    setError("");
  }

  if (auth === null) {
    return (
      <main className="auth-page">
        <aside className="auth-brand-panel">
          <a className="dashboard-brand" href="/" aria-label="Deviguard home">
            <span className="dashboard-brand-mark"><Shield size={22} /></span>
            <span>devi<strong>guard</strong></span>
          </a>
          <div className="auth-brand-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> DEVIGUARD DEVICE TRUST SYSTEM</div>
            <h1>One place to<br />protect every<br /><span>device story.</span></h1>
            <p>A secure workspace for staff to register devices and manage cases.</p>
            <div className="auth-brand-foot"><LockKeyhole size={15} /> Staff access only. Role-based permissions.</div>
          </div>
          <div className="auth-brand-footer">KIGALI, RWANDA <span>·</span> BUILT TO SCALE</div>
        </aside>
        <section className="auth-content">
          <div className="auth-mobile-brand dashboard-brand">
            <span className="dashboard-brand-mark"><Shield size={22} /></span>
            <span>devi<strong>guard</strong></span>
          </div>
          <div className="auth-card">
            <div className="auth-kicker"><span className="eyebrow-dot" /> STAFF WORKSPACE</div>
            <h2>Welcome back.</h2>
            <p>Sign in with the staff account provided by your system administrator.</p>
            <form className="dashboard-form" onSubmit={handleAuth}>
              <label htmlFor="account-email">Email address</label>
              <input id="account-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
              <label htmlFor="account-password">Password</label>
              <input
                id="account-password"
                type="password"
                autoComplete="current-password"
                maxLength={128}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button type="submit" className="dashboard-primary-button" disabled={busy}>
                {busy ? "Please wait…" : "Staff sign in"} <ArrowRight size={16} />
              </button>
            </form>
            {error && <p className="dashboard-alert dashboard-alert-error" role="alert">{error}</p>}
            <div className="auth-help"><CircleHelp size={15} /> Device owners do not sign in. Contact your nearest branch by phone or text, or visit in person to register a device or report a case.</div>
          </div>
          <span className="auth-legal">DEVIGUARD TECHNOLOGIES LTD · RWANDA</span>
        </section>
      </main>
    );
  }

  const user = auth.user;
  const navigation = user.must_change_password
    ? navigationByRole[user.role].filter((item) => item.id === "settings")
    : navigationByRole[user.role];
  const activeItem = navigation.find((item) => item.id === activeView) ?? navigation[0];
  const pageDescriptions: Record<ViewId, string> = {
    overview: "A clear view of your Deviguard workspace and next actions.",
    devices: "Create and maintain verified device records with owner contact details.",
    verify: "Check a device identifier against confirmed registry reports.",
    reports: "Record incoming cases and review reported device incidents.",
    intake: "Record reports received by phone, text, or at a branch.",
    users: "Manage staff accounts and grant access using predefined roles.",
    registry: "Search the registry using a device IMEI or serial number.",
    audit: "Review account actions, case decisions, and registry changes.",
    transfers: "Manage device ownership changes and transfer history.",
    settings: "Manage your sign-in security and account details.",
  };

  return (
    <main className="dashboard-shell">
      <aside className="dashboard-sidebar">
        <a className="dashboard-brand" href="/" aria-label="Deviguard dashboard">
          <span className="dashboard-brand-mark"><Shield size={22} /></span>
          <span>devi<strong>guard</strong></span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace-badge"><span className="workspace-badge-icon"><Globe2 size={15} /></span><span>Operations</span><span className="workspace-chevron">⌄</span></div>
        <div className="sidebar-section-label">SYSTEM</div>
        <nav className="dashboard-nav" aria-label="Workspace navigation">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button type="button" key={id} className={activeView === id ? "dashboard-nav-item active" : "dashboard-nav-item"} onClick={() => { setActiveView(id); setMessage(""); setError(""); }}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-help"><CircleHelp size={16} /><span><strong>Need help?</strong><small>Support center <ArrowRight size={11} /></small></span></div>
        <div className="sidebar-user">
          <span className="user-avatar">{user.email.slice(0, 1).toUpperCase()}</span>
          <span className="sidebar-user-copy"><strong>{user.email}</strong><small>{roleLabels[user.role]}</small></span>
          <button type="button" aria-label="Sign out" title="Sign out" onClick={signOut}><LogOut size={16} /></button>
        </div>
      </aside>

      <section className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="breadcrumbs"><span>Workspace</span><span>/</span><strong>{activeItem.label}</strong></div>
          <div className="topbar-actions">
            <span className="role-status"><span /> {roleLabels[user.role]}</span>
            <button type="button" className="topbar-icon-button" aria-label="Notifications" title="Notifications are not connected yet"><Bell size={17} /><i /></button>
            <button type="button" className="topbar-avatar" aria-label="Account settings" onClick={() => setActiveView("settings")}>{user.email.slice(0, 1).toUpperCase()}</button>
          </div>
        </header>

        <div className="dashboard-content">
          <div className="dashboard-page-heading">
            <div>
              <div className="dashboard-date">DEVIGUARD · {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div>
              <h1>{activeView === "overview" ? `Good day, ${user.email.split("@")[0]}.` : activeItem.label}</h1>
              <p>{pageDescriptions[activeView]}</p>
            </div>
          </div>

          {user.must_change_password ? (
            <section className="dashboard-card password-required">
              <div className="card-icon-warm"><LockKeyhole size={20} /></div>
              <div><h2>Secure your account first</h2><p>Your administrator created a temporary password. Set a personal password before using your role permissions.</p></div>
              <PasswordForm onSubmit={handleChangePassword} busy={busy} currentPassword={currentPassword} newPassword={newPassword} setCurrentPassword={setCurrentPassword} setNewPassword={setNewPassword} />
            </section>
          ) : activeView === "overview" ? (
            <OverviewDashboard user={user} setActiveView={setActiveView} />
          ) : activeView === "settings" ? (
            <section className="settings-grid">
              <div className="dashboard-card settings-profile">
                <div className="dashboard-card-heading"><div><span className="card-eyebrow">PROFILE</span><h2>Account details</h2></div><BadgeCheck size={19} /></div>
                <dl><div><dt>Email address</dt><dd>{user.email}</dd></div><div><dt>Access role</dt><dd>{roleLabels[user.role]}</dd></div><div><dt>Account ID</dt><dd className="monospace">{user.id}</dd></div></dl>
                <p className="settings-note">Email changes and multi-factor authentication need additional account APIs.</p>
              </div>
              <div className="dashboard-card settings-password">
                <div className="dashboard-card-heading"><div><span className="card-eyebrow">SIGN-IN SECURITY</span><h2>Change password</h2></div><LockKeyhole size={19} /></div>
                <p>Use a unique password with at least 12 characters.</p>
                <PasswordForm onSubmit={handleChangePassword} busy={busy} currentPassword={currentPassword} newPassword={newPassword} setCurrentPassword={setCurrentPassword} setNewPassword={setNewPassword} />
              </div>
              <BackendGap title="More account controls" description="Password recovery, email verification, MFA, active sessions, account suspension, and notification preferences need additional backend APIs." />
            </section>
          ) : activeView === "verify" || activeView === "registry" ? (
            <DeviceCheckPanel identifier={checkIdentifier} setIdentifier={setCheckIdentifier} message={checkMessage} busy={busy} onSubmit={handleCheck} />
          ) : ["overview", "users", "devices", "reports", "intake"].includes(activeView) ? (
            <StaffConsole token={auth.access_token} user={user} activeView={activeView} />
          ) : (
            <BackendGap title={activeItem.label} description={gapDescription(activeView, user.role)} />
          )}

          {message && <p className="dashboard-alert dashboard-alert-success" role="status"><Check size={15} /> {message}</p>}
          {error && <p className="dashboard-alert dashboard-alert-error" role="alert">{error}</p>}
          <footer className="dashboard-footer"><span>Deviguard Technologies Ltd</span><span>Private by design <LockKeyhole size={12} /></span><button type="button" onClick={() => setActiveView("settings")}>Privacy & security</button></footer>
        </div>
      </section>
    </main>
  );
}

function OverviewDashboard({
  user,
  setActiveView,
}: {
  user: AuthResponse["user"];
  setActiveView: (view: ViewId) => void;
}) {
  const cards = [
    { label: "Your role", value: roleLabels[user.role], note: "Permissions are enforced by the service", icon: ShieldCheck, target: "settings" as ViewId },
    { label: "Workspace modules", value: String(navigationByRole[user.role].length - 1), note: "Available to your account", icon: LayoutDashboard, target: navigationByRole[user.role][1]?.id ?? "overview" },
    { label: "Security", value: "Role-checked", note: "Permissions enforced by the API", icon: Activity, target: "overview" as ViewId },
  ];

  const actions: Record<UserRole, { title: string; description: string; target: ViewId; icon: typeof Search }[]> = {
    system_admin: [
      { title: "Manage system users", description: "Create staff accounts and assign least-privilege roles.", target: "users", icon: Users },
      { title: "Review incoming cases", description: "Review reports received by phone, text, or at a branch.", target: "reports", icon: ClipboardCheck },
      { title: "Register a device", description: "Record a device and its owner's contact details.", target: "devices", icon: Smartphone },
    ],
    case_reviewer: [
      { title: "Log or review a case", description: "Record a report received through a branch or phone, then review cases.", target: "reports", icon: ClipboardCheck },
      { title: "Check a device", description: "Search the public device status registry.", target: "registry", icon: Search },
      { title: "Review activity", description: "A complete decision history will be available when audit APIs ship.", target: "audit", icon: Activity },
    ],
    device_registrar: [
      { title: "Register a device", description: "Record the device owner’s name and phone number.", target: "devices", icon: Smartphone },
      { title: "Record a case", description: "Add an incident reported by phone, text, or at a branch.", target: "intake", icon: ClipboardCheck },
      { title: "Check a device", description: "Search public status before adding a device record.", target: "registry", icon: Search },
    ],
    read_only_auditor: [
      { title: "Read report records", description: "Inspect report status without changing case outcomes.", target: "reports", icon: ClipboardCheck },
      { title: "Check public status", description: "Run a privacy-safe identifier lookup.", target: "registry", icon: Search },
      { title: "Audit history", description: "Immutable audit events and export APIs are on the backend roadmap.", target: "audit", icon: Activity },
    ],
  };

  return (
    <div className="dashboard-overview">
      <div className="dashboard-stats">
        {cards.map(({ label, value, note, icon: Icon, target }) => (
          <button type="button" className="stat-card" key={label} onClick={() => setActiveView(target)}>
            <span className="stat-icon"><Icon size={18} /></span><span className="stat-label">{label}</span><strong>{value}</strong><small>{note}</small>
          </button>
        ))}
      </div>
      <div className="overview-section-heading"><div><span className="card-eyebrow">YOUR WORKSPACE</span><h2>What would you like to do?</h2></div></div>
      <div className="quick-action-grid">
        {actions[user.role].map(({ title, description, target, icon: Icon }) => (
          <button type="button" className="quick-action-card" key={title} onClick={() => setActiveView(target)}>
            <span className="quick-action-icon"><Icon size={19} /></span><strong>{title}</strong><p>{description}</p><span className="quick-action-link">Open <ArrowRight size={14} /></span>
          </button>
        ))}
      </div>
      <div className="dashboard-callout"><LockKeyhole size={17} /><p><strong>Privacy-first checks</strong><span>Public checks return only status and time. A clear result does not prove ownership or legitimacy.</span></p><button type="button" onClick={() => setActiveView("registry")}>Open device check <ArrowRight size={14} /></button></div>
    </div>
  );
}

function DeviceCheckPanel({
  identifier,
  setIdentifier,
  message,
  busy,
  onSubmit,
}: {
  identifier: string;
  setIdentifier: (value: string) => void;
  message: string;
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="dashboard-columns">
      <section className="dashboard-card device-check-panel">
        <div className="dashboard-card-heading"><div><span className="card-eyebrow">PUBLIC REGISTRY LOOKUP</span><h2>Check a device</h2><p>Enter the identifier before buying or accepting a used device.</p></div><span className="soft-icon"><Search size={19} /></span></div>
        <form className="dashboard-form" onSubmit={onSubmit}>
          <label htmlFor="registry-identifier">IMEI or serial number</label>
          <input id="registry-identifier" required minLength={6} maxLength={64} pattern="[A-Za-z0-9._\x2F\x2D]+" autoComplete="off" spellCheck={false} placeholder="e.g. 356938035643809" value={identifier} onChange={(event) => setIdentifier(event.target.value)} />
          <button className="dashboard-primary-button" type="submit" disabled={busy}>{busy ? "Checking registry…" : "Check status"} <ArrowRight size={15} /></button>
        </form>
        {message && <p className="check-result" role="status"><CircleHelp size={17} />{message}</p>}
        <div className="privacy-note"><LockKeyhole size={14} /> Only status and check time are returned. This is not proof of ownership.</div>
      </section>
      <BackendGap title="Registry intelligence" description="Search history, device provenance, manufacturer/model details, and appeal workflows need dedicated APIs. Public responses intentionally do not reveal an owner's identity." />
    </div>
  );
}

function PasswordForm({
  onSubmit,
  busy,
  currentPassword,
  newPassword,
  setCurrentPassword,
  setNewPassword,
}: {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  busy: boolean;
  currentPassword: string;
  newPassword: string;
  setCurrentPassword: (value: string) => void;
  setNewPassword: (value: string) => void;
}) {
  return (
    <form className="dashboard-form" onSubmit={onSubmit}>
      <label htmlFor="current-password">Current password</label>
      <input id="current-password" type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
      <label htmlFor="new-password">New password</label>
      <input id="new-password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
      <small>At least 12 characters. Choose a password you do not use elsewhere.</small>
      <button className="dashboard-primary-button" type="submit" disabled={busy}>{busy ? "Updating…" : "Update password"} <ArrowRight size={15} /></button>
    </form>
  );
}

function BackendGap({ title, description }: { title: string; description: string }) {
  return (
    <section className="backend-gap-card">
      <span className="gap-icon"><Activity size={18} /></span>
      <div><span className="card-eyebrow">BACKEND WORK REQUIRED</span><h2>{title}</h2><p>{description}</p></div>
      <span className="gap-status">Planned</span>
    </section>
  );
}

function gapDescription(view: ViewId, _role: UserRole): string {
  if (view === "audit") {
    return "An append-only audit log is still needed for account, device, registry, and case actions, including actor, target, time, and before/after details.";
  }
  if (view === "transfers") {
    return "Ownership transfer requests need a state machine, buyer/seller consent, identity checks, dispute handling, and an auditable transfer history.";
  }
  return "This workspace page is designed for the selected role. The API needs a scoped registry search endpoint and pagination before the interface can show protected registry records.";
}

export default AccountPanel;
