export function serializeUserSummary(user) {
  const personRef = user.personId;
  const personId = personRef ? String(personRef._id || personRef) : null;
  return {
    _id: String(user._id),
    email: user.email,
    role: user.role,
    personId,
    personName: personRef?.fullName || null,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

export function serializeUserRoleUpdate(user) {
  return {
    _id: String(user._id),
    email: user.email,
    role: user.role,
    personId: user.personId ? String(user.personId) : null,
    lastLoginAt: user.lastLoginAt,
  };
}
