export const SOCKET_EVENTS = {
  PEOPLE_UPSERT: 'people:upsert',
  PEOPLE_DELETE: 'people:delete',
  CHECKLIST_CREATED: 'checklist:created',
  CHECKLIST_UPDATED: 'checklist:updated',
  CHECKLIST_DELETED: 'checklist:deleted',
  WORKSPACE_SYNC: 'workspace:sync',
  USER_UPDATED: 'user:updated',
};

export const SOCKET_ROOMS = {
  WORKSPACE: 'workspace',
  ADMINS: 'admins',
  user: (userId) => `user:${String(userId)}`,
};
