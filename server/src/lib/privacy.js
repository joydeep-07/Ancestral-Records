function maskEmail(email) {
  if (!email || typeof email !== 'string') return null;
  const [local, domain] = email.split('@');
  if (!local || !domain) return null;
  if (local.length <= 2) {
    return `${local[0] || '*'}***@${domain}`;
  }
  return `${local[0]}${local[1]}***@${domain}`;
}

export function isLivingPerson(person) {
  return !person.deathDate || String(person.deathDate).trim() === '';
}

export function serializePersonForUser(personDoc, user) {
  const person = personDoc.toObject ? personDoc.toObject() : { ...personDoc };
  const isAdmin = user?.role === 'admin';
  const isLinkedMember = Boolean(user?.personId);
  const isSelf = user?.personId && String(user.personId) === String(person._id);
  const isCreator = person.createdBy && user?._id && String(person.createdBy) === String(user._id);
  const living = isLivingPerson(person);

  // Linked family members & admins can view all shared family tree data (dates, places, notes).
  // Personal email addresses of other living members remain masked for non-admin/non-owner viewers.
  const canSeeFamilyDetails = isAdmin || isLinkedMember || isSelf || isCreator || !living;
  const canSeeFullEmail = isAdmin || isSelf || isCreator || !living;

  return {
    _id: String(person._id),
    fullName: person.fullName,
    gender: person.gender,
    status: person.status,
    generationHint: person.generationHint ?? 0,
    parentIds: (person.parentIds || []).map(String),
    spouseIds: (person.spouseIds || []).map(String),
    linkedEmail: canSeeFullEmail
      ? person.linkedEmail || null
      : person.linkedEmail
        ? maskEmail(person.linkedEmail)
        : null,
    emailMasked: !canSeeFullEmail && Boolean(person.linkedEmail),
    hasLinkedEmail: Boolean(person.linkedEmail),
    inviteStatus: person.inviteStatus || 'none',
    birthDate: canSeeFamilyDetails ? person.birthDate || '' : extractYearOnly(person.birthDate),
    deathDate: person.deathDate || '',
    birthPlace: canSeeFamilyDetails ? person.birthPlace || '' : '',
    ancestralVillage: person.ancestralVillage || '',
    occupation: person.occupation || '',
    gotra: person.gotra || '',
    maidenName: person.maidenName || '',
    notes: canSeeFamilyDetails ? person.notes || '' : '',
    sources: Array.isArray(person.sources) ? person.sources : [],
    isLiving: living,
    createdBy: person.createdBy ? String(person.createdBy) : null,
    createdAt: person.createdAt,
    updatedAt: person.updatedAt,
  };
}

function extractYearOnly(dateStr) {
  if (!dateStr) return '';
  const match = String(dateStr).match(/\b(1[5-9]\d{2}|20\d{2})\b/);
  return match ? match[1] : '';
}
