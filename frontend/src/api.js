/**
 * ScamTrace Secure API Client (React)
 * - Uses HttpOnly + SameSite=Strict session cookies (no bearer token stored in localStorage/sessionStorage,
 *   preventing XSS token exfiltration).
 * - Attaches X-Requested-With header on every request to defeat Cross-Site Request Forgery (CSRF).
 */
let memoryToken = null;
let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export function setMemoryToken(tok) {
  memoryToken = tok || null;
}

export async function api(path, { method = 'GET', json, file, anonymous = false, extraHeaders = {} } = {}) {
  const headers = {
    'X-Requested-With': 'ScamTrace-React',
    ...extraHeaders
  };
  if (memoryToken && !anonymous) {
    headers.Authorization = 'Bearer ' + memoryToken;
  }
  if (json) headers['Content-Type'] = 'application/json';
  if (file) headers['Content-Type'] = 'text/csv; charset=utf-8';

  const response = await fetch('/api/' + path, {
    method,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
    body: file ?? (json ? JSON.stringify(json) : undefined)
  });

  const body = await response.json().catch(() => ({}));
  if (response.status === 401 && !anonymous) {
    memoryToken = null;
    unauthorizedHandler?.();
    throw new Error('Session expirée, reconnectez-vous');
  }
  if (!response.ok) {
    const detail = Array.isArray(body.detail) ? body.detail.map(e => e.msg).join(' · ') : body.detail;
    const err = new Error(detail || `API indisponible (${response.status})`);
    err.status = response.status;
    throw err;
  }
  return body;
}
