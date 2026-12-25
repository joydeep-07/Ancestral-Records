import { Person } from '../models/Person.js';
import { User } from '../models/User.js';
import { VALID_STATUSES } from '../constants/index.js';
import { isValidEmail, normalizeEmail } from '../utils/auth.js';
import { createHttpError } from '../utils/errors.js';
import { sendInviteEmail } from './mailService.js';

export function canUnlinkEmail(user, person) {
  return (
    user.role === 'admin' ||
    (Boolean(person.createdBy) && String(person.createdBy) === String(user._id)) ||
    (Boolean(user.personId) && String(user.personId) === String(person._id))
  );
}

export async function isImmediateRelative(userPersonId, targetDoc) {
  if (!userPersonId) return false;
  const uid = String(userPersonId);
  if (String(targetDoc._id) === uid) return true;
  if ((targetDoc.parentIds || []).map(String).includes(uid)) return true;
  if ((targetDoc.spouseIds || []).map(String).includes(uid)) return true;
  const userPerson = await Person.findById(userPersonId).select('parentIds spouseIds');
  if (!userPerson) return false;
  if ((userPerson.parentIds || []).map(String).includes(String(targetDoc._id))) return true;
  if ((userPerson.spouseIds || []).map(String).includes(String(targetDoc._id))) return true;
  return false;
}

export async function canEditPerson(user, targetDoc) {
  if (user.role === 'admin') return true;
  if (user.personId && String(user.personId) === String(targetDoc._id)) return true;
  if (targetDoc.createdBy && String(targetDoc.createdBy) === String(user._id)) return true;
  return isImmediateRelative(user.personId, targetDoc);
}

export async function resolveNamedParents({
  fatherName,
  motherName,
  existingParentIds,
  generationHint,
  ancestralVillage,
  gotra,
  status = 'pending',
  userId,
}) {
  const parentIds = [...existingParentIds];
  const existingDocs =
    parentIds.length > 0 ? await Person.find({ _id: { $in: parentIds } }) : [];

  let fatherDoc = existingDocs.find((p) => p.gender === 'M') || null;
  let motherDoc = existingDocs.find((p) => p.gender === 'F') || null;
  let createdFather = null;
  let createdMother = null;

  const cleanFather = typeof fatherName === 'string' ? fatherName.trim() : '';
  const cleanMother = typeof motherName === 'string' ? motherName.trim() : '';

  if (cleanFather && (!fatherDoc || fatherDoc.fullName.toLowerCase() !== cleanFather.toLowerCase())) {
    if (fatherDoc) {
      // Remove previous father link only if user explicitly swapped via fatherName field
      const idx = parentIds.findIndex((id) => String(id) === String(fatherDoc._id));
      if (idx >= 0) parentIds.splice(idx, 1);
    }
    createdFather = await Person.create({
      fullName: cleanFather,
      gender: 'M',
      status: VALID_STATUSES.includes(status) ? status : 'pending',
      generationHint: (Number(generationHint) || 0) - 1,
      ancestralVillage: ancestralVillage || '',
      gotra: gotra || '',
      createdBy: userId,
    });
    fatherDoc = createdFather;
    parentIds.push(createdFather._id);
  }

  if (cleanMother && (!motherDoc || motherDoc.fullName.toLowerCase() !== cleanMother.toLowerCase())) {
    if (motherDoc) {
      const idx = parentIds.findIndex((id) => String(id) === String(motherDoc._id));
      if (idx >= 0) parentIds.splice(idx, 1);
    }
    createdMother = await Person.create({
      fullName: cleanMother,
      gender: 'F',
      status: VALID_STATUSES.includes(status) ? status : 'pending',
      generationHint: (Number(generationHint) || 0) - 1,
      ancestralVillage: ancestralVillage || '',
      createdBy: userId,
    });
    motherDoc = createdMother;
    parentIds.push(createdMother._id);
  }

  // Link newly created father and mother as spouses symmetrically
  if (createdFather && createdMother) {
    createdFather.spouseIds = [createdMother._id];
    createdMother.spouseIds = [createdFather._id];
    await Promise.all([createdFather.save(), createdMother.save()]);
  } else if (
    createdFather &&
    motherDoc &&
    !(motherDoc.spouseIds || []).map(String).includes(String(createdFather._id))
  ) {
    createdFather.spouseIds = [motherDoc._id];
    await createdFather.save();
    await Person.updateOne({ _id: motherDoc._id }, { $addToSet: { spouseIds: createdFather._id } });
  } else if (
    createdMother &&
    fatherDoc &&
    !(fatherDoc.spouseIds || []).map(String).includes(String(createdMother._id))
  ) {
    createdMother.spouseIds = [fatherDoc._id];
    await createdMother.save();
    await Person.updateOne({ _id: fatherDoc._id }, { $addToSet: { spouseIds: createdMother._id } });
  }

  return parentIds;
}

export async function ensureEmailNotConflicting(email, excludePersonId = null) {
  const query = { linkedEmail: email };
  if (excludePersonId) {
    query._id = { $ne: excludePersonId };
  }
  const conflict = await Person.findOne(query);
  if (conflict) {
    throw createHttpError(409, `That email is already linked to ${conflict.fullName}.`);
  }
}

export async function resolveLinkedEmailStatus(rawEmail, { invalidMessage, excludePersonId } = {}) {
  const normalized = normalizeEmail(rawEmail);
  if (!isValidEmail(normalized)) {
    throw createHttpError(400, invalidMessage || 'Please enter a valid email address.');
  }
  if (excludePersonId !== undefined) {
    await ensureEmailNotConflicting(normalized, excludePersonId);
  }
  const existingUser = await User.findOne({ email: normalized });
  return {
    normalized,
    existingUser,
    inviteStatus: existingUser ? 'joined' : 'pending',
  };
}

export async function bindUserIfUnlinked(existingUser, personId) {
  if (existingUser && !existingUser.personId) {
    existingUser.personId = personId;
    await existingUser.save();
  }
}

export async function syncSpouseLinks(personId, oldSpouseIds, newSpouseIds) {
  const oldSpouses = new Set((oldSpouseIds || []).map(String));
  const newSpouses = new Set(newSpouseIds.map(String));

  const added = [...newSpouses].filter((id) => !oldSpouses.has(id));
  const removed = [...oldSpouses].filter((id) => !newSpouses.has(id));

  if (added.length > 0) {
    await Person.updateMany(
      { _id: { $in: added } },
      { $addToSet: { spouseIds: personId } }
    );
  }
  if (removed.length > 0) {
    await Person.updateMany(
      { _id: { $in: removed } },
      { $pull: { spouseIds: personId } }
    );
  }
}

export async function deletePersonCascade(personId) {
  await Person.updateMany(
    { parentIds: personId },
    { $pull: { parentIds: personId } }
  );
  await Person.updateMany(
    { spouseIds: personId },
    { $pull: { spouseIds: personId } }
  );
  await User.updateMany({ personId }, { $set: { personId: null } });
  await Person.deleteOne({ _id: personId });
}

export async function attemptSendInvite({
  to,
  personName,
  invitedByEmail,
  logContext,
  smtpMissingMessage,
  failureMessage,
  successMessage,
}) {
  try {
    const delivery = await sendInviteEmail({ to, personName, invitedByEmail });
    const delivered = Boolean(delivery?.delivered);
    return {
      emailDelivered: delivered,
      reason: delivered ? 'sent' : delivery?.reason || 'smtp_not_configured',
      message: delivered ? successMessage : smtpMissingMessage,
    };
  } catch (mailErr) {
    console.warn(`[Invite] ${logContext}:`, mailErr.message);
    return {
      emailDelivered: false,
      reason: 'smtp_error',
      message: failureMessage,
    };
  }
}
