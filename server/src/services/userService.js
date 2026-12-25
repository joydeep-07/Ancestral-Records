export function serializeUserSummary(user) {
  return {
    _id: String(user._id),
    email: user.email,
    role: user.role,
    personId: user.personId ? String(user.personId._id) : null,
    personName: user.personId?.fullName || null,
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
