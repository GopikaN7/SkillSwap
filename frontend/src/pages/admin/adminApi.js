export const API_BASE = "http://localhost:5000/api";

export function getAdminToken() {
  return localStorage.getItem("skillswapAdminToken") || "";
}

export function getAdminUser() {
  try {
    return JSON.parse(localStorage.getItem("skillswapAdminUser") || "null");
  } catch {
    return null;
  }
}

export function setAdminSession(token, admin) {
  localStorage.setItem("skillswapAdminToken", token);
  localStorage.setItem("skillswapAdminUser", JSON.stringify(admin));
}

export function clearAdminSession() {
  localStorage.removeItem("skillswapAdminToken");
  localStorage.removeItem("skillswapAdminUser");
}

export async function adminFetch(path, options = {}) {
  const token = getAdminToken();
  const headers = {
    ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const err = new Error(data.message || "Request failed");
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}
