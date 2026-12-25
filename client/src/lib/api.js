const JSON_HEADERS = { 'Content-Type': 'application/json' };

export async function apiRequest(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'include',
    headers: {
      ...(options.body ? JSON_HEADERS : {}),
      ...(options.headers || {}),
    },
    ...options,
  });

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) {
    const error = new Error(data?.error || `Request failed (${response.status})`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const api = {
  // Auth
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

  // People
  getPeople: () => apiRequest('/api/people'),
  createPerson: (payload) =>
    apiRequest('/api/people', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePerson: (id, payload) =>
    apiRequest(`/api/people/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deletePerson: (id) =>
    apiRequest(`/api/people/${id}`, {
      method: 'DELETE',
    }),
  inviteEmail: (id, payload) =>
    apiRequest(`/api/people/${id}/invite-email`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Checklists
  getChecklists: () => apiRequest('/api/checklists'),
  createChecklist: (payload) =>
    apiRequest('/api/checklists', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateChecklist: (id, payload) =>
    apiRequest(`/api/checklists/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteChecklist: (id) =>
    apiRequest(`/api/checklists/${id}`, {
      method: 'DELETE',
    }),

  // Backup / Restore
  exportJson: () => apiRequest('/api/export/json'),
  importJson: (payload) =>
    apiRequest('/api/import/json', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Admin Users
  getUsers: () => apiRequest('/api/users'),
  updateUserRole: (id, role) =>
    apiRequest(`/api/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),

  // AI Family Assistant
  getAssistantStatus: () => apiRequest('/api/assistant/status'),
  askAssistant: (message, history = []) =>
    apiRequest('/api/assistant/chat', {
      method: 'POST',
      body: JSON.stringify({ message, history }),
    }),
};
