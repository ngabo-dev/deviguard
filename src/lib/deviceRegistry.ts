export type DeviceCheckResponse = {
  status: "clear" | "reported_stolen" | "recovered";
  checked_at: string;
};

export type User = {
  id: string;
  email: string;
  role: UserRole;
  must_change_password: boolean;
};

export type UserRole =
  | "owner"
  | "system_admin"
  | "case_reviewer"
  | "device_registrar"
  | "read_only_auditor";

export type StaffRole = Exclude<UserRole, "owner">;

export const STAFF_ROLES: StaffRole[] = [
  "system_admin",
  "case_reviewer",
  "device_registrar",
  "read_only_auditor",
];

export type AuthResponse = {
  access_token: string;
  token_type: "bearer";
  user: User;
};

export type Device = {
  id: string;
  identifier: string;
  label: string;
  created_at: string;
  status: "clear" | "reported_stolen" | "under_review" | "recovered";
};

export type TheftReport = {
  id: string;
  device_id: string;
  identifier: string;
  label: string;
  details: string;
  status: "under_review" | "confirmed" | "rejected" | "recovered";
  created_at: string;
  reviewed_at: string | null;
};

export type CreatedStaffUser = {
  user: User;
  temporary_password: string;
};

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const body: unknown = await response.json();
  if (!response.ok) {
    const detail =
      typeof body === "object" && body !== null && "detail" in body && typeof body.detail === "string"
        ? body.detail
        : `Request failed with HTTP ${response.status}`;
    throw new Error(detail);
  }
  return body as T;
}

export async function checkDevice(identifier: string): Promise<DeviceCheckResponse> {
  return request<DeviceCheckResponse>("/api/v1/devices/check", {
    method: "POST",
    body: JSON.stringify({ identifier }),
  });
}

export function registerUser(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function loginUser(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function listDevices(token: string): Promise<Device[]> {
  return request<Device[]>("/api/v1/devices", {}, token);
}

export function registerDevice(
  token: string,
  identifier: string,
  label: string,
): Promise<Device> {
  return request<Device>(
    "/api/v1/devices",
    { method: "POST", body: JSON.stringify({ identifier, label }) },
    token,
  );
}

export function submitTheftReport(
  token: string,
  deviceId: string,
  details: string,
): Promise<TheftReport> {
  return request<TheftReport>(
    `/api/v1/devices/${encodeURIComponent(deviceId)}/reports`,
    { method: "POST", body: JSON.stringify({ details }) },
    token,
  );
}

export function changePassword(
  token: string,
  currentPassword: string,
  newPassword: string,
): Promise<User> {
  return request<User>(
    "/api/v1/auth/change-password",
    {
      method: "POST",
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    },
    token,
  );
}

export function listSystemUsers(token: string): Promise<User[]> {
  return request<User[]>("/api/v1/admin/users", {}, token);
}

export function createStaffUser(
  token: string,
  email: string,
  role: StaffRole,
): Promise<CreatedStaffUser> {
  return request<CreatedStaffUser>(
    "/api/v1/admin/users",
    { method: "POST", body: JSON.stringify({ email, role }) },
    token,
  );
}

export function updateUserRole(
  token: string,
  userId: string,
  role: UserRole,
): Promise<User> {
  return request<User>(
    `/api/v1/admin/users/${encodeURIComponent(userId)}/role`,
    { method: "PATCH", body: JSON.stringify({ role }) },
    token,
  );
}

export function registerDeviceForOwner(
  token: string,
  ownerEmail: string,
  identifier: string,
  label: string,
): Promise<Device> {
  return request<Device>(
    "/api/v1/admin/devices",
    {
      method: "POST",
      body: JSON.stringify({ owner_email: ownerEmail, identifier, label }),
    },
    token,
  );
}

export function listReports(token: string, reportStatus = "under_review"): Promise<TheftReport[]> {
  const query = new URLSearchParams({ report_status: reportStatus });
  return request<TheftReport[]>(`/api/v1/admin/reports?${query}`, {}, token);
}

export function reviewReport(
  token: string,
  reportId: string,
  status: "confirmed" | "rejected" | "recovered",
): Promise<TheftReport> {
  return request<TheftReport>(
    `/api/v1/admin/reports/${encodeURIComponent(reportId)}`,
    { method: "PATCH", body: JSON.stringify({ status }) },
    token,
  );
}
