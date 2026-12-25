import { apiRequest } from './apiClient.js';

export const userService = {
  getUsers: () => apiRequest('/api/users'),
  updateUserRole: (id, role) =>
    apiRequest(`/api/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
};
