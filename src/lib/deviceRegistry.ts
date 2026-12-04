export type DeviceCheckResponse = {
  status: "clear" | "reported_stolen" | "under_review" | "recovered";
  checkedAt: string;
};

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

export async function checkDevice(identifier: string): Promise<DeviceCheckResponse> {
  const response = await fetch(`${apiBaseUrl}/api/v1/devices/check`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier }),
  });

  if (!response.ok) {
    throw new Error(`Device check failed with HTTP ${response.status}`);
  }

  return (await response.json()) as DeviceCheckResponse;
}
