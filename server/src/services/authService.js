import { Person } from '../models/Person.js';
import { OTP_HOURLY_LIMIT } from '../utils/auth.js';
import { serializePersonForUser } from '../utils/privacy.js';
import { emitPeopleUpsert } from '../socket/index.js';

// Lightweight per-email sliding window for hourly OTP rate limiting (max 5/hour)
const otpRequestHistory = new Map();

export function pruneAndCheckHourlyLimit(email, now) {
  const oneHourAgo = now - 60 * 60 * 1000;
  const timestamps = (otpRequestHistory.get(email) || []).filter((ts) => ts > oneHourAgo);
  otpRequestHistory.set(email, timestamps);
  if (timestamps.length >= OTP_HOURLY_LIMIT) {
    const oldest = timestamps[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + 60 * 60 * 1000 - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }
  return { allowed: true, timestamps };
}

export function recordOtpRequest(email, now) {
  const oneHourAgo = now - 60 * 60 * 1000;
  const timestamps = (otpRequestHistory.get(email) || []).filter((ts) => ts > oneHourAgo);
  timestamps.push(now);
  otpRequestHistory.set(email, timestamps);
}

export async function autoLinkUserToPerson(user) {
  if (user.personId) {
    const existing = await Person.findById(user.personId);
    if (existing) {
      if (existing.inviteStatus !== 'joined') {
        existing.inviteStatus = 'joined';
        await existing.save();
        emitPeopleUpsert([existing]);
      }
      return existing;
    }
    user.personId = null;
  }

  const matched = await Person.findOne({ linkedEmail: user.email });
  if (matched) {
    user.personId = matched._id;
    await user.save();
    if (matched.inviteStatus !== 'joined') {
      matched.inviteStatus = 'joined';
      await matched.save();
    }
    emitPeopleUpsert([matched]);
    return matched;
  }

  if (user.isModified('personId')) {
    await user.save();
  }

  return null;
}

export function formatUserPayload(user, personDoc = null) {
  return {
    id: String(user._id),
    email: user.email,
    role: user.role,
    personId: user.personId ? String(user.personId) : null,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    needsOnboarding: !user.personId,
    person: personDoc ? serializePersonForUser(personDoc, user) : null,
  };
}

export async function createOnboardingParents({ person, fatherName, motherName, userId }) {
  const newParentIds = [];
  let fatherDoc = null;
  let motherDoc = null;

  if (fatherName) {
    fatherDoc = await Person.create({
      fullName: fatherName,
      gender: 'M',
      status: 'pending',
      generationHint: -1,
      ancestralVillage: person.ancestralVillage,
      gotra: person.gotra,
      createdBy: userId,
    });
    newParentIds.push(fatherDoc._id);
  }

  if (motherName) {
    motherDoc = await Person.create({
      fullName: motherName,
      gender: 'F',
      status: 'pending',
      generationHint: -1,
      ancestralVillage: person.ancestralVillage,
      createdBy: userId,
    });
    newParentIds.push(motherDoc._id);
  }

  if (fatherDoc && motherDoc) {
    fatherDoc.spouseIds = [motherDoc._id];
    motherDoc.spouseIds = [fatherDoc._id];
    await Promise.all([fatherDoc.save(), motherDoc.save()]);
  }

  if (newParentIds.length > 0) {
    person.parentIds = newParentIds;
    await person.save();
  }

  return [fatherDoc, motherDoc].filter(Boolean);
}
