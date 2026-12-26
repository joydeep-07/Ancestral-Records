import mongoose from 'mongoose';
import { Person } from '../models/Person.js';
import { Checklist } from '../models/Checklist.js';
import { User } from '../models/User.js';
import {
  VALID_GENDERS,
  VALID_INVITE_STATUSES,
  VALID_STATUSES,
} from '../constants/index.js';
import { serializePersonForUser } from '../utils/privacy.js';

function serializePersonForAdminExport(doc) {
  return {
    _id: String(doc._id),
    fullName: doc.fullName,
    gender: doc.gender,
    status: doc.status,
    generationHint: doc.generationHint,
    sort_order: Number.isFinite(Number(doc.sort_order)) ? Number(doc.sort_order) : 0,
    parentIds: (doc.parentIds || []).map(String),
    spouseIds: (doc.spouseIds || []).map(String),
    linkedEmail: doc.linkedEmail || null,
    inviteStatus: doc.inviteStatus || 'none',
    birthDate: doc.birthDate || '',
    deathDate: doc.deathDate || '',
    birthPlace: doc.birthPlace || '',
    ancestralVillage: doc.ancestralVillage || '',
    occupation: doc.occupation || '',
    gotra: doc.gotra || '',
    maidenName: doc.maidenName || '',
    notes: doc.notes || '',
    sources: doc.sources || [],
  };
}

export async function buildExportPayload(user) {
  const [peopleDocs, checklistDocs] = await Promise.all([
    Person.find().sort({ generationHint: 1, sort_order: 1, fullName: 1 }).lean(),
    Checklist.find().sort({ createdAt: 1 }).lean(),
  ]);

  const people =
    user.role === 'admin'
      ? peopleDocs.map(serializePersonForAdminExport)
      : peopleDocs.map((doc) => serializePersonForUser(doc, user));

  const checklists = checklistDocs.map((c) => ({
    title: c.title,
    completed: c.completed,
  }));

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    people,
    checklists,
  };
}

export async function importArchiveData({ rawPeople, rawChecklists, replaceExisting, user }) {
  if (replaceExisting && user.role === 'admin') {
    await Person.deleteMany({});
    await Checklist.deleteMany({});
    await User.updateMany({}, { $set: { personId: null } });
  }

  const idMap = new Map();
  const createdPeople = [];

  // Pass 1: Create person documents without graph edges, mapping old IDs -> new ObjectIds
  for (const raw of rawPeople) {
    if (!raw || !String(raw.fullName || '').trim()) continue;
    const newId = new mongoose.Types.ObjectId();
    if (raw._id) {
      idMap.set(String(raw._id), newId);
    }

    const safeGender = VALID_GENDERS.includes(raw.gender) ? raw.gender : 'Unknown';
    const safeStatus = VALID_STATUSES.includes(raw.status) ? raw.status : 'pending';
    const email =
      typeof raw.linkedEmail === 'string' &&
      raw.linkedEmail.includes('@') &&
      !raw.linkedEmail.includes('***')
        ? raw.linkedEmail.trim().toLowerCase()
        : undefined;

    createdPeople.push({
      raw,
      doc: {
        _id: newId,
        fullName: String(raw.fullName).trim(),
        gender: safeGender,
        status: safeStatus,
        generationHint: Number.isFinite(Number(raw.generationHint)) ? Number(raw.generationHint) : 0,
        sort_order: Number.isFinite(Number(raw.sort_order)) ? Math.trunc(Number(raw.sort_order)) : 0,
        parentIds: [],
        spouseIds: [],
        linkedEmail: email,
        inviteStatus: email
          ? VALID_INVITE_STATUSES.includes(raw.inviteStatus)
            ? raw.inviteStatus
            : 'pending'
          : 'none',
        birthDate: String(raw.birthDate || '').trim(),
        deathDate: String(raw.deathDate || '').trim(),
        birthPlace: String(raw.birthPlace || '').trim(),
        ancestralVillage: String(raw.ancestralVillage || '').trim(),
        occupation: String(raw.occupation || '').trim(),
        gotra: String(raw.gotra || '').trim(),
        maidenName: String(raw.maidenName || '').trim(),
        notes: String(raw.notes || '').trim(),
        sources: Array.isArray(raw.sources) ? raw.sources.map(String).filter(Boolean) : [],
        createdBy: user._id,
      },
    });
  }

  if (createdPeople.length > 0) {
    await Person.insertMany(
      createdPeople.map((p) => p.doc),
      { ordered: false }
    );
  }

  // Pass 2: Remap parentIds and spouseIds
  const bulkOps = [];
  for (const entry of createdPeople) {
    const parentIds = (entry.raw.parentIds || [])
      .map((id) => idMap.get(String(id)))
      .filter(Boolean);
    const spouseIds = (entry.raw.spouseIds || [])
      .map((id) => idMap.get(String(id)))
      .filter(Boolean);

    if (parentIds.length > 0 || spouseIds.length > 0) {
      bulkOps.push({
        updateOne: {
          filter: { _id: entry.doc._id },
          update: { $set: { parentIds, spouseIds } },
        },
      });
    }
  }
  if (bulkOps.length > 0) {
    await Person.bulkWrite(bulkOps);
  }

  // Re-link current user & any existing users whose email matches an imported node
  const users = await User.find({ personId: null });
  for (const existingUser of users) {
    const match = await Person.findOne({ linkedEmail: existingUser.email });
    if (match) {
      existingUser.personId = match._id;
      await existingUser.save();
      match.inviteStatus = 'joined';
      await match.save();
    }
  }

  // Import checklist items
  let importedChecklists = 0;
  const checklistDocs = rawChecklists
    .filter((c) => c && String(c.title || '').trim())
    .map((c) => ({
      title: String(c.title).trim(),
      completed: Boolean(c.completed),
      createdBy: user._id,
      updatedBy: user._id,
    }));
  if (checklistDocs.length > 0) {
    await Checklist.insertMany(checklistDocs);
    importedChecklists = checklistDocs.length;
  }

  return {
    importedPeople: createdPeople.length,
    importedChecklists,
  };
}
