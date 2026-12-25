import { apiRequest } from './apiClient.js';

export const dataService = {
  exportJson: () => apiRequest('/api/export/json'),
  importJson: (payload) =>
    apiRequest('/api/import/json', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
