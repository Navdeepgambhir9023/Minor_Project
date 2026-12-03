import axios from 'axios';

// Default to a same-origin path: in dev, Vite proxies /api to the backend (see vite.config.js),
// so sign-in works from localhost, a phone on the LAN, or a tunnel URL alike.
// Set VITE_API_URL for deployments where the API lives on another origin.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// Attach access token from localStorage on every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Requests where a 401 means "wrong credentials", not "session expired".
const AUTH_ENDPOINTS = ['/auth/login', '/auth/register'];

// Handle 401 on an authenticated request → clear auth and redirect to login.
// Login/register 401s are left to the caller so the error message can be shown.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthEndpoint = AUTH_ENDPOINTS.some((p) => error.config?.url?.endsWith(p));
    if (error.response?.status === 401 && !isAuthEndpoint) {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

/**
 * User-facing message for a failed request. The backend always replies with { error }, so a
 * missing response, or a 5xx without that body (e.g. the dev proxy when the API is down),
 * means the server could not be reached.
 */
export const getErrorMessage = (err, fallback) => {
  const apiError = err?.response?.data?.error;
  if (apiError) return apiError;
  if (!err?.response || err.response.status >= 500) {
    return 'Can’t reach the server. Check that the backend is running.';
  }
  return fallback;
};

export default api;
