import express from 'express';
import mongoose from 'mongoose';
import { Person } from '../models/Person.js';
import { Checklist } from '../models/Checklist.js';
import { User } from '../models/User.js';
import { serializePersonForUser } from '../lib/privacy.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

// GET /api/export/json
router.get('/export/json', async (req, res, next) => {
  try {
    const [peopleDocs, checklistDocs] = await Promise.all([
      Person.find().sort({ generationHint: 1, fullName: 1 }),
      Checklist.find().sort({ createdAt: 1 }),
    ]);

    const people =
      req.user.role === 'admin'
        ? peopleDocs.map((doc) => ({
            _id: String(doc._id),
            fullName: doc.fullName,
            gender: doc.gender,
            status: doc.status,
            generationHint: doc.generationHint,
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
          }))
        : peopleDocs.map((doc) => serializePersonForUser(doc, req.user));

    const checklists = checklistDocs.map((c) => ({
      title: c.title,
      category: c.category,
      completed: c.completed,
    }));

    res.setHeader('Content-Disposition', 'attachment; filename="family-tree-backup.json"');
    return res.json({
      version: 1,
      exportedAt: new Date().toISOString(),
      people,
      checklists,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/import/json
router.post('/import/json', async (req, res, next) => {
  try {
    const existingCount = await Person.countDocuments();
    if (req.user.role !== 'admin' && existingCount > 0) {
      return res.status(403).json({
        error: 'Only admins can import data into an existing family tree.',
      });
    }

    const rawPeople = Array.isArray(req.body?.people) ? req.body.people : null;
    const rawChecklists = Array.isArray(req.body?.checklists) ? req.body.checklists : [];

    if (!rawPeople) {
      return res.status(400).json({ error: 'Invalid backup format: "people" array is required.' });
    }

    const replaceExisting = Boolean(req.body?.replaceExisting);
    if (replaceExisting && req.user.role === 'admin') {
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

      const safeGender = ['M', 'F', 'Other', 'Unknown'].includes(raw.gender) ? raw.gender : 'Unknown';
      const safeStatus = ['verified', 'pending'].includes(raw.status) ? raw.status : 'pending';
      const email =
        typeof raw.linkedEmail === 'string' && raw.linkedEmail.includes('@') && !raw.linkedEmail.includes('***')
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
          parentIds: [],
          spouseIds: [],
          linkedEmail: email,
          inviteStatus: email
            ? ['pending', 'joined'].includes(raw.inviteStatus)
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
          createdBy: req.user._id,
        },
      });
    }

    if (createdPeople.length > 0) {
      await Person.insertMany(createdPeople.map((p) => p.doc), { ordered: false });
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
    for (const user of users) {
      const match = await Person.findOne({ linkedEmail: user.email });
      if (match) {
        user.personId = match._id;
        await user.save();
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
        category: ['family_oral_history', 'archive_research', 'other'].includes(c.category)
          ? c.category
          : 'other',
        completed: Boolean(c.completed),
        createdBy: req.user._id,
        updatedBy: req.user._id,
      }));
    if (checklistDocs.length > 0) {
      await Checklist.insertMany(checklistDocs);
      importedChecklists = checklistDocs.length;
    }

    return res.status(201).json({
      ok: true,
      importedPeople: createdPeople.length,
      importedChecklists,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
