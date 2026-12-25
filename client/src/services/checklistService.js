import { apiRequest } from './apiClient.js';

export const checklistService = {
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
};
