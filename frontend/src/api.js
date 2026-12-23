import { errorMessage } from "./errors";

// Empty means "same origin": the Vite dev server proxies /api to the backend.
const API = `${(import.meta.env.VITE_API_URL || "").replace(/\/+$/, "")}/api`;

export async function request(path, { token, body, method = "GET" } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers["Content-Type"] = "application/json";
  const response = await fetch(`${API}${path}`, { method, headers, body: body && JSON.stringify(body) });
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok || (response.status !== 204 && data === null)) {
    const error = new Error(errorMessage(data?.detail, "The server could not complete that request."));
    error.status = response.status;
    throw error;
  }
  return data;
}
