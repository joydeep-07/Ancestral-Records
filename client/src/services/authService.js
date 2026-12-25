import { apiRequest } from './apiClient.js';

export const authService = {
  requestOtp: (email) =>
    apiRequest('/api/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  verifyOtp: (email, code) =>
    apiRequest('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }),
  logout: () => apiRequest('/api/auth/logout', { method: 'POST' }),
  getMe: () => apiRequest('/api/auth/me'),
  completeOnboarding: (payload) =>
    apiRequest('/api/auth/onboarding', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
