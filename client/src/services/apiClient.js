const PRODUCTION_BACKEND_URL = 'https://ancestral-records.onrender.com';
const AUTH_TOKEN_STORAGE_KEY = 'ancestral_records_token';
const DEFAULT_TIMEOUT_MS = 30000;
const JSON_HEADERS = { 'Content-Type': 'application/json' };

function stripTrailingSlashes(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

const configuredApiUrl = stripTrailingSlashes(import.meta.env.VITE_API_URL);
const configuredSocketUrl = stripTrailingSlashes(import.meta.env.VITE_SOCKET_URL);

export const API_BASE_URL =
  configuredApiUrl || (import.meta.env.PROD ? PRODUCTION_BACKEND_URL : '');

export const SOCKET_URL = configuredSocketUrl || API_BASE_URL || undefined;

export function getAuthToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, String(token));
    } else {
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors (e.g. restricted private browsing)
  }
}

export function clearAuthToken() {
  setAuthToken('');
}

function buildApiUrl(path) {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export async function apiRequest(path, options = {}) {
  const {
    headers: customHeaders,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal: externalSignal,
    ...restOptions
  } = options;

  const isFormData =
    typeof FormData !== 'undefined' && restOptions.body instanceof FormData;
  const token = getAuthToken();

  const mergedHeaders = {
    ...(restOptions.body && !isFormData ? JSON_HEADERS : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(customHeaders || {}),
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let forwardAbort = null;
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      forwardAbort = () => controller.abort();
      externalSignal.addEventListener('abort', forwardAbort, { once: true });
    }
  }

  let response;
  try {
    response = await fetch(buildApiUrl(path), {
      credentials: 'include',
      ...restOptions,
      headers: mergedHeaders,
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      const timeoutError = new Error(
        'Request timed out. The server may be waking up — please try again.'
      );
      timeoutError.code = 'TIMEOUT';
      throw timeoutError;
    }
    const networkError = new Error(
      'Unable to reach the server. Please check your internet connection and try again.'
    );
    networkError.code = 'NETWORK_ERROR';
    throw networkError;
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal && forwardAbort) {
      externalSignal.removeEventListener('abort', forwardAbort);
    }
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: response.ok ? undefined : `Unexpected server response (${response.status})` };
    }
  }

  if (!response.ok) {
    const error = new Error(data?.error || `Request failed (${response.status})`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data ?? {};
}
