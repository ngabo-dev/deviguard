import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, Copy, Plus, RefreshCw, ShieldCheck, UserPlus } from "lucide-react";
import {
  createStaffUser,
  listReports,
  listSystemUsers,
  registerDeviceForOwner,
  reviewReport,
  STAFF_ROLES,
  updateUserRole,
  type StaffRole,
  type TheftReport,
  type User,
  type UserRole,
} from "../lib/deviceRegistry";

const roleLabels: Record<UserRole, string> = {
  owner: "Device owner",
  system_admin: "System administrator",
  case_reviewer: "Case reviewer",
  device_registrar: "Device registrar",
  read_only_auditor: "Read-only auditor",
};

function isUserRole(role: string): role is UserRole {
  return ["owner", ...STAFF_ROLES].includes(role);
}

function isStaffRole(role: string): role is StaffRole {
  return STAFF_ROLES.some((candidate) => candidate === role);
}

type StaffConsoleProps = {
  token: string;
  user: User;
};

function StaffConsole({ token, user }: StaffConsoleProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [reports, setReports] = useState<TheftReport[]>([]);
  const [reportStatus, setReportStatus] = useState("under_review");
  const [email, setEmail] = useState("");
  const [newRole, setNewRole] = useState<StaffRole>("case_reviewer");
  const [createdCredentials, setCreatedCredentials] = useState<{ email: string; password: string } | null>(null);
  const [ownerEmail, setOwnerEmail] = useState("");
  const [deviceLabel, setDeviceLabel] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const canManageUsers = user.role === "system_admin";
  const canReviewReports = user.role === "system_admin" || user.role === "case_reviewer";
  const canRegisterDevices = user.role === "system_admin" || user.role === "device_registrar";
  const canReadReports = canReviewReports || user.role === "read_only_auditor";

  const refreshUsers = useCallback(async () => {
    if (canManageUsers) setUsers(await listSystemUsers(token));
  }, [canManageUsers, token]);

  const refreshReports = useCallback(async () => {
    if (canReadReports) setReports(await listReports(token, reportStatus));
  }, [canReadReports, reportStatus, token]);

  useEffect(() => {
    let active = true;
    if (canManageUsers) {
      listSystemUsers(token)
        .then((result) => {
          if (active) setUsers(result);
        })
        .catch((cause: unknown) => {
          if (active) setError(cause instanceof Error ? cause.message : "Could not load system users.");
        });
    }
    return () => {
      active = false;
    };
  }, [canManageUsers, token]);

  useEffect(() => {
    let active = true;
    if (canReadReports) {
      listReports(token, reportStatus)
        .then((result) => {
          if (active) setReports(result);
        })
        .catch((cause: unknown) => {
          if (active) setError(cause instanceof Error ? cause.message : "Could not load reports.");
        });
    }
    return () => {
      active = false;
    };
  }, [canReadReports, reportStatus, token]);

  async function handleCreateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    setCreatedCredentials(null);
    try {
      const created = await createStaffUser(token, email, newRole);
      setEmail("");
      setCreatedCredentials({ email: created.user.email, password: created.temporary_password });
      setMessage("Staff account created. Share the temporary password securely; it is shown only once.");
      await refreshUsers();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create this account.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRoleChange(target: User, role: UserRole) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await updateUserRole(token, target.id, role);
      setUsers(await listSystemUsers(token));
      setMessage(`Updated ${target.email} to ${roleLabels[role]}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update this user's role.");
      await refreshUsers();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeviceRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await registerDeviceForOwner(token, ownerEmail, identifier, deviceLabel);
      setOwnerEmail("");
      setIdentifier("");
      setDeviceLabel("");
      setMessage("Device registered to the owner's account.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not register this device.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReview(report: TheftReport, status: "confirmed" | "rejected" | "recovered") {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await reviewReport(token, report.id, status);
      setReports(await listReports(token, reportStatus));
      setMessage(`Report updated to ${status.replaceAll("_", " ")}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update this report.");
    } finally {
      setBusy(false);
    }
  }

  async function copyCredentials() {
    if (!createdCredentials) return;
    try {
      await navigator.clipboard.writeText(
        `Email: ${createdCredentials.email}\nTemporary password: ${createdCredentials.password}`,
      );
      setMessage("Temporary sign-in details copied.");
    } catch {
      setError("Clipboard access failed. Select and copy the temporary password manually.");
    }
  }

  return (
    <div className="staff-console">
      {canManageUsers && (
        <section className="staff-panel">
          <div className="staff-panel-heading">
            <div>
              <h4><UserPlus size={16} /> User and role management</h4>
              <p>Create staff accounts and grant access by role.</p>
            </div>
            <button type="button" className="staff-icon-button" onClick={() => void refreshUsers()} aria-label="Refresh users">
              <RefreshCw size={15} />
            </button>
          </div>
          <form className="staff-form" onSubmit={(event) => void handleCreateUser(event)}>
            <label htmlFor="staff-email">New staff email</label>
            <input id="staff-email" type="email" required autoComplete="off" placeholder="staff@example.com" value={email} onChange={(event) => setEmail(event.target.value)} />
            <label htmlFor="staff-role">System role</label>
            <select id="staff-role" value={newRole} onChange={(event) => {
              const role = event.target.value;
              if (isStaffRole(role)) setNewRole(role);
            }}>
              {STAFF_ROLES.map((role) => <option value={role} key={role}>{roleLabels[role]}</option>)}
            </select>
            <button type="submit" disabled={busy}><Plus size={15} /> Create staff account</button>
          </form>
          {createdCredentials && (
            <div className="temporary-credentials">
              <strong>Temporary sign-in details for {createdCredentials.email}</strong>
              <code>{createdCredentials.password}</code>
              <p>Share securely. The user must change this password at first sign-in.</p>
              <button type="button" onClick={() => void copyCredentials()}><Copy size={14} /> Copy details</button>
            </div>
          )}
          <div className="staff-user-list">
            {users.map((target) => (
              <div className="staff-user-row" key={target.id}>
                <span><strong>{target.email}</strong><small>{target.must_change_password ? "Password change required" : "Account active"}</small></span>
                <label className="sr-only" htmlFor={`role-${target.id}`}>Role for {target.email}</label>
                <select
                  id={`role-${target.id}`}
                  value={target.role}
                  disabled={busy || target.id === user.id}
                  onChange={(event) => {
                    if (isUserRole(event.target.value)) void handleRoleChange(target, event.target.value);
                  }}
                >
                  <option value="owner">{roleLabels.owner}</option>
                  {STAFF_ROLES.map((role) => <option value={role} key={role}>{roleLabels[role]}</option>)}
                </select>
              </div>
            ))}
            {users.length === 0 && <p className="empty-devices">No accounts found.</p>}
          </div>
        </section>
      )}

      {canRegisterDevices && (
        <section className="staff-panel">
          <div className="staff-panel-heading">
            <div>
              <h4><Plus size={16} /> Register a device for an owner</h4>
              <p>Attach the device record to an existing owner account.</p>
            </div>
          </div>
          <form className="staff-form" onSubmit={(event) => void handleDeviceRegistration(event)}>
            <label htmlFor="owner-email">Owner email</label>
            <input id="owner-email" type="email" required value={ownerEmail} onChange={(event) => setOwnerEmail(event.target.value)} />
            <label htmlFor="staff-device-label">Device name</label>
            <input id="staff-device-label" required maxLength={80} value={deviceLabel} onChange={(event) => setDeviceLabel(event.target.value)} />
            <label htmlFor="staff-device-identifier">IMEI or serial number</label>
            <input id="staff-device-identifier" required minLength={6} maxLength={64} value={identifier} onChange={(event) => setIdentifier(event.target.value)} />
            <button type="submit" disabled={busy}><Plus size={15} /> Register to owner</button>
          </form>
        </section>
      )}

      {canReadReports && (
        <section className="staff-panel">
          <div className="staff-panel-heading">
            <div>
              <h4><ShieldCheck size={16} /> Theft report queue</h4>
              <p>{canReviewReports ? "Review submitted cases and update verified outcomes." : "Read-only access to report records."}</p>
            </div>
            <button type="button" className="staff-icon-button" onClick={() => void refreshReports()} aria-label="Refresh reports">
              <RefreshCw size={15} />
            </button>
          </div>
          <label className="report-filter-label" htmlFor="report-status">Report status</label>
          <select id="report-status" className="report-filter" value={reportStatus} onChange={(event) => setReportStatus(event.target.value)}>
            <option value="under_review">Under review</option>
            <option value="confirmed">Confirmed</option>
            <option value="rejected">Rejected</option>
            <option value="recovered">Recovered</option>
          </select>
          <div className="staff-report-list">
            {reports.map((report) => (
              <article className="staff-report" key={report.id}>
                <div className="registered-device-head">
                  <div><strong>{report.label}</strong><span>{report.identifier}</span></div>
                  <span className={`device-status status-${report.status}`}>{report.status.replaceAll("_", " ")}</span>
                </div>
                <p>{report.details}</p>
                <small>Submitted {new Date(report.created_at).toLocaleString()}</small>
                {canReviewReports && (
                  <div className="report-actions">
                    {report.status === "under_review" && (
                      <>
                        <button type="button" disabled={busy} onClick={() => void handleReview(report, "confirmed")}>Confirm theft</button>
                        <button type="button" disabled={busy} onClick={() => void handleReview(report, "rejected")}>Reject</button>
                      </>
                    )}
                    {report.status === "confirmed" && (
                      <button type="button" disabled={busy} onClick={() => void handleReview(report, "recovered")}>Mark recovered</button>
                    )}
                  </div>
                )}
              </article>
            ))}
            {reports.length === 0 && <p className="empty-devices">No reports with this status.</p>}
          </div>
        </section>
      )}

      {message && <p className="account-feedback account-success" role="status"><Check size={14} /> {message}</p>}
      {error && <p className="account-feedback account-error" role="alert">{error}</p>}
    </div>
  );
}

export default StaffConsole;
