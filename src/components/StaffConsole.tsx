import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, Copy, Plus, RefreshCw, RotateCw, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import {
  createCaseReport,
  createStaffUser,
  deleteUser,
  adminResetPassword,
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
  system_admin: "System administrator",
  case_reviewer: "Case reviewer",
  device_registrar: "Device registrar",
  read_only_auditor: "Read-only auditor",
};

function isUserRole(role: string): role is UserRole {
  return STAFF_ROLES.some((candidate) => candidate === role);
}

function isStaffRole(role: string): role is StaffRole {
  return STAFF_ROLES.some((candidate) => candidate === role);
}

type StaffConsoleProps = {
  token: string;
  user: User;
  activeView: string;
};

function StaffConsole({ token, user, activeView }: StaffConsoleProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [reports, setReports] = useState<TheftReport[]>([]);
  const [reportStatus, setReportStatus] = useState("under_review");
  const [email, setEmail] = useState("");
  const [newRole, setNewRole] = useState<StaffRole>("case_reviewer");
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("all");
  const [reportSearch, setReportSearch] = useState("");
  const [createdCredentials, setCreatedCredentials] = useState<{ email: string; password: string } | null>(null);
  const [ownerName, setOwnerName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [deviceLabel, setDeviceLabel] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [caseIdentifier, setCaseIdentifier] = useState("");
  const [caseDetails, setCaseDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const canManageUsers = user.role === "system_admin";
  const canReviewReports = user.role === "system_admin" || user.role === "case_reviewer";
  const canRegisterDevices = user.role === "system_admin" || user.role === "device_registrar";
  const canReadReports = canReviewReports || user.role === "read_only_auditor";
  const canRecordCases = user.role !== "read_only_auditor";
  const visibleUsers = users.filter((target) => {
    const matchesText = target.email.toLowerCase().includes(userSearch.trim().toLowerCase());
    const matchesRole = userRoleFilter === "all" || target.role === userRoleFilter;
    return matchesText && matchesRole;
  });
  const visibleReports = reports.filter((report) =>
    `${report.label} ${report.identifier} ${report.details}`.toLowerCase().includes(reportSearch.trim().toLowerCase()),
  );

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
      await refreshUsers();
      setMessage(`Updated ${target.email} to ${roleLabels[role]}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update this user's role.");
      await refreshUsers();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteUser(target: User) {
    if (!window.confirm(`Delete ${target.email}? This cannot be undone.`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await deleteUser(token, target.id);
      await refreshUsers();
      setMessage(`Deleted ${target.email}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete this account.");
      await refreshUsers();
    } finally {
      setBusy(false);
    }
  }

  async function handleResetPassword(target: User) {
    if (!window.confirm(`Reset password for ${target.email}? A temporary password will be generated and the user will be forced to change it on next login.`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await adminResetPassword(token, target.id);
      setMessage(`Password reset for ${target.email}. Temporary password: ${result.temporary_password}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not reset password.");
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
      await registerDeviceForOwner(token, ownerName, ownerPhone, identifier, deviceLabel);
      setOwnerName("");
      setOwnerPhone("");
      setIdentifier("");
      setDeviceLabel("");
      setMessage("Device registered with its owner's contact details.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not register this device.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCaseIntake(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await createCaseReport(token, caseIdentifier, caseDetails);
      setCaseIdentifier("");
      setCaseDetails("");
      if (canReadReports) await refreshReports();
      setMessage("Case recorded and added to the review queue.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not record this case.");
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
      await refreshReports();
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

  const caseIntakeForm = (
    <form className="case-intake-form" onSubmit={(event) => void handleCaseIntake(event)}>
      <div>
        <h5>Log a case received by phone, text, or at a branch</h5>
        <p>Find the registered device and record the report for review. Register the device first if needed.</p>
      </div>
      <label htmlFor="case-device-identifier">IMEI or serial number</label>
      <input id="case-device-identifier" required minLength={6} maxLength={64} value={caseIdentifier} onChange={(event) => setCaseIdentifier(event.target.value)} />
      <label htmlFor="case-details">Case details</label>
      <textarea id="case-details" required minLength={10} maxLength={2000} value={caseDetails} onChange={(event) => setCaseDetails(event.target.value)} />
      <button type="submit" disabled={busy}><Plus size={15} /> Record case</button>
    </form>
  );

  return (
    <div className="staff-console">
      {activeView === "overview" && (
        <section className="staff-overview">
          <div className="staff-metric-card">
            <span>YOUR ROLE</span><strong>{roleLabels[user.role]}</strong>
            <small>Access is enforced on the API.</small>
          </div>
          {canManageUsers && (
            <>
              <div className="staff-metric-card">
                <span>SYSTEM ACCOUNTS</span><strong>{users.length}</strong>
                <small>System staff accounts.</small>
              </div>
              <div className="staff-metric-card">
                <span>REPORTS TO REVIEW</span><strong>{reports.length}</strong>
                <small>Currently under review.</small>
              </div>
            </>
          )}
          {canReadReports && !canManageUsers && (
            <div className="staff-metric-card">
              <span>REPORTS TO REVIEW</span><strong>{reports.length}</strong>
              <small>{user.role === "read_only_auditor" ? "Read-only view." : "Case queue."}</small>
            </div>
          )}
          <div className="staff-overview-note">
            <ShieldCheck size={18} />
            <p><strong>Role-based workspace</strong><span>Open only the modules your assigned role allows. Workload analytics, alerts, and audit history need backend APIs.</span></p>
          </div>
        </section>
      )}

      {canManageUsers && activeView === "users" && (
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
          <div className="staff-filters">
            <label className="sr-only" htmlFor="user-search">Search accounts</label>
            <input id="user-search" type="search" placeholder="Search by email" value={userSearch} onChange={(event) => setUserSearch(event.target.value)} />
            <label className="sr-only" htmlFor="user-role-filter">Filter users by role</label>
            <select id="user-role-filter" value={userRoleFilter} onChange={(event) => setUserRoleFilter(event.target.value)}>
              <option value="all">All roles</option>
              {STAFF_ROLES.map((role) => <option value={role} key={role}>{roleLabels[role]}</option>)}
            </select>
            <span>{visibleUsers.length} of {users.length} accounts</span>
          </div>
          <div className="staff-user-list">
            {visibleUsers.map((target) => (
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
                  {STAFF_ROLES.map((role) => <option value={role} key={role}>{roleLabels[role]}</option>)}
                </select>
                {target.id !== user.id && (
                  <>
                    <button
                      type="button"
                      className="staff-icon-button"
                      disabled={busy}
                      onClick={() => void handleResetPassword(target)}
                      aria-label={`Reset password for ${target.email}`}
                    >
                      <RotateCw size={15} />
                    </button>
                    <button
                      type="button"
                      className="staff-icon-button danger"
                      disabled={busy || target.role === "system_admin"}
                      onClick={() => void handleDeleteUser(target)}
                      aria-label={`Delete ${target.email}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </>
                )}
              </div>
            ))}
            {visibleUsers.length === 0 && <p className="empty-devices">No accounts match this search.</p>}
          </div>
        </section>
      )}

      {canRegisterDevices && activeView === "devices" && (
        <section className="staff-panel">
          <div className="staff-panel-heading">
            <div>
              <h4><Plus size={16} /> Register a device for its owner</h4>
              <p>Record the owner’s contact details. For older registrations, verify the owner and enter the same device ID to add missing contact details.</p>
            </div>
          </div>
          <form className="staff-form" onSubmit={(event) => void handleDeviceRegistration(event)}>
            <label htmlFor="owner-name">Owner name</label>
            <input id="owner-name" type="text" required minLength={2} maxLength={160} value={ownerName} onChange={(event) => setOwnerName(event.target.value)} />
            <label htmlFor="owner-phone">Owner phone number</label>
            <input id="owner-phone" type="tel" required minLength={7} maxLength={32} placeholder="+250 7xx xxx xxx" value={ownerPhone} onChange={(event) => setOwnerPhone(event.target.value)} />
            <label htmlFor="staff-device-label">Device name</label>
            <input id="staff-device-label" required maxLength={80} value={deviceLabel} onChange={(event) => setDeviceLabel(event.target.value)} />
            <label htmlFor="staff-device-identifier">IMEI or serial number</label>
            <input id="staff-device-identifier" required minLength={6} maxLength={64} value={identifier} onChange={(event) => setIdentifier(event.target.value)} />
            <button type="submit" disabled={busy}><Plus size={15} /> Save device record</button>
          </form>
        </section>
      )}

      {canRecordCases && activeView === "intake" && (
        <section className="staff-panel">
          <div className="staff-panel-heading">
            <div>
              <h4><ShieldCheck size={16} /> Case intake</h4>
              <p>Record an owner's report without creating an owner account.</p>
            </div>
          </div>
          {caseIntakeForm}
        </section>
      )}

      {canReadReports && activeView === "reports" && (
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
          {canReviewReports && caseIntakeForm}
          <label className="report-filter-label" htmlFor="report-status">Report status</label>
          <select id="report-status" className="report-filter" value={reportStatus} onChange={(event) => setReportStatus(event.target.value)}>
            <option value="under_review">Under review</option>
            <option value="confirmed">Confirmed</option>
            <option value="rejected">Rejected</option>
            <option value="recovered">Recovered</option>
          </select>
          <div className="staff-filters report-search">
            <label className="sr-only" htmlFor="report-search">Search reports</label>
            <input id="report-search" type="search" placeholder="Search device or report details" value={reportSearch} onChange={(event) => setReportSearch(event.target.value)} />
            <span>{visibleReports.length} reports</span>
          </div>
          <div className="staff-report-list">
            {visibleReports.map((report) => (
              <article className="staff-report" key={report.id}>
                <div className="registered-device-head">
                  <div><strong>{report.label}</strong><span>{report.identifier}</span></div>
                  <span className={`device-status status-${report.status}`}>{report.status.replaceAll("_", " ")}</span>
                </div>
                {canReviewReports && report.owner_name && (
                  <div className="report-owner-contact">
                    <strong>Registered owner: {report.owner_name}</strong>
                    {report.owner_phone && <a href={`tel:${report.owner_phone}`}>{report.owner_phone}</a>}
                  </div>
                )}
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
            {visibleReports.length === 0 && <p className="empty-devices">No reports match this filter.</p>}
          </div>
        </section>
      )}

      {message && <p className="account-feedback account-success" role="status"><Check size={14} /> {message}</p>}
      {error && <p className="account-feedback account-error" role="alert">{error}</p>}
    </div>
  );
}

export default StaffConsole;
