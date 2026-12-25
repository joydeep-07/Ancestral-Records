import { apiRequest } from './apiClient.js';

export const peopleService = {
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
};
