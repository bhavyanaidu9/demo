// ─── JWT Authentication Client State & Interceptors ──────────────────

let inMemoryToken = null;
const API_BASE = 'http://localhost:8000/api';

/**
 * Retrieve current JWT token (from memory first, falling back to localStorage)
 */
export function getToken() {
  if (inMemoryToken) return inMemoryToken;
  const localToken = localStorage.getItem('buildconnect_token');
  if (localToken) {
    inMemoryToken = localToken;
  }
  return inMemoryToken;
}

/**
 * Set current JWT token
 */
export function setToken(token) {
  inMemoryToken = token;
  if (token) {
    localStorage.setItem('buildconnect_token', token);
  } else {
    localStorage.removeItem('buildconnect_token');
  }
}

/**
 * Clear authentication credentials
 */
export function clearToken() {
  inMemoryToken = null;
  localStorage.removeItem('buildconnect_token');
}

/**
 * Decode JWT token client-side to extract payload
 */
export function decodeToken(token) {
  if (!token) return null;
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      window
        .atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch (err) {
    console.error('Failed to parse JWT token:', err);
    return null;
  }
}

/**
 * Check if the user is currently authenticated (token is not expired)
 */
export function isAuthenticated() {
  const token = getToken();
  if (!token) return false;
  const decoded = decodeToken(token);
  if (!decoded || !decoded.exp) return false;
  // exp is in seconds, Date.now() is in milliseconds
  return decoded.exp * 1000 > Date.now();
}

/**
 * Intercepted fetch API wrapper that injects Authorization headers
 */
export async function apiRequest(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers,
  };

  const response = await fetch(`${API_BASE}${endpoint}`, config);

  // If unauthorized (401), clean credentials
  if (response.status === 401) {
    clearToken();
    // Dispatch custom event to let the app components react (e.g. redirect to login)
    window.dispatchEvent(new Event('auth_session_expired'));
  }

  return response;
}
