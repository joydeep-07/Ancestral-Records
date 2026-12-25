export { apiRequest } from './apiClient.js';
export { authService } from './authService.js';
export { peopleService } from './peopleService.js';
export { checklistService } from './checklistService.js';
export { dataService } from './dataService.js';
export { userService } from './userService.js';
export {
  connectSocket,
  disconnectSocket,
  getSocket,
  isSocketConnected,
  markEventSeen,
  clearSeenEvents,
} from './socketClient.js';

import { authService } from './authService.js';
import { peopleService } from './peopleService.js';
import { checklistService } from './checklistService.js';
import { dataService } from './dataService.js';
import { userService } from './userService.js';

export const api = {
  ...authService,
  ...peopleService,
  ...checklistService,
  ...dataService,
  ...userService,
};
