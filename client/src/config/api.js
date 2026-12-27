const API_BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const WS_BASE_URL = (import.meta.env.VITE_WS_URL || "").replace(/\/$/, "");

export function apiUrl(path) {
  return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function websocketUrl(path) {
  if (WS_BASE_URL) {
    return `${WS_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  }

  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}${path.startsWith("/") ? path : `/${path}`}`;
}
