const trimTrailingSlash = (value = "") => String(value).trim().replace(/\/+$/, "");

const requireEnv = (value, name) => {
  const normalized = trimTrailingSlash(value);
  if (!normalized) {
    throw new Error(`Missing ${name}. Set it in your frontend environment variables.`);
  }
  return normalized;
};

export const API_URL = requireEnv(import.meta.env.VITE_API_URL, "VITE_API_URL");
export const SOCKET_URL = requireEnv(import.meta.env.VITE_SOCKET_URL, "VITE_SOCKET_URL");

// Server origin (used for uploaded file URLs like /uploads/...)
export const SERVER_URL = SOCKET_URL || API_URL.replace(/\/api$/i, "");

