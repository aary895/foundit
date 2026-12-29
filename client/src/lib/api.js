// When hosted on the same origin (PC app, localhost dev proxy, or single-port cloud deploy),
// VITE_API_URL is empty and requests stay relative ('/api', '/uploads/...').
// When packaged inside an Android APK via Capacitor, set VITE_API_URL to your deployed HTTPS backend.
export const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const API_BASE = API_ORIGIN ? `${API_ORIGIN}/api` : '/api';

export function resolveMediaUrl(url) {
  if (!url) return '';
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  return API_ORIGIN ? `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}` : url;
}

export function getStoredToken() {
  return localStorage.getItem('foundit_token') || '';
}

export function setStoredToken(token) {
  if (token) localStorage.setItem('foundit_token', token);
  else localStorage.removeItem('foundit_token');
}

export async function apiFetch(endpoint, options = {}) {
  const token = getStoredToken();
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
