import { apiRequest, clearAuthToken, setAuthToken } from './apiClient.js';

export const authService = {
  getConfig: () => apiRequest('/api/auth/config'),
  signInWithGoogle: async (credential) => {
    const data = await apiRequest('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ credential }),
    });
    if (data?.token) {
      setAuthToken(data.token);
    }
    return data;
  },
  requestOtp: (email) =>
    apiRequest('/api/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  verifyOtp: async (email, code) => {
    const data = await apiRequest('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    });
    if (data?.token) {
      setAuthToken(data.token);
    }
    return data;
  },
  logout: async () => {
    try {
      return await apiRequest('/api/auth/logout', { method: 'POST' });
    } finally {
      clearAuthToken();
    }
  },
  getMe: () => apiRequest('/api/auth/me'),
  completeOnboarding: (payload) =>
    apiRequest('/api/auth/onboarding', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
