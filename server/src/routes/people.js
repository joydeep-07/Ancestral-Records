import express from 'express';
import mongoose from 'mongoose';
import { Person } from '../models/Person.js';
import { User } from '../models/User.js';
import { isValidEmail, normalizeEmail } from '../lib/auth.js';
import { sendInviteEmail } from '../lib/mailer.js';
import { serializePersonForUser } from '../lib/privacy.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

const VALID_GENDERS = ['M', 'F', 'Other', 'Unknown'];
const VALID_STATUSES = ['verified', 'pending'];

function sanitizeIdArray(arr, excludeId = null) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of arr) {
    const str = String(raw || '').trim();
    if (!mongoose.Types.ObjectId.isValid(str)) continue;
    if (excludeId && str === String(excludeId)) continue;
    if (seen.has(str)) continue;
    seen.add(str);
    out.push(new mongoose.Types.ObjectId(str));
  }
  return out;
}

function sanitizeSources(sources) {
  if (Array.isArray(sources)) {
    return sources.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 50);
  }
  if (typeof sources === 'string') {
    return sources
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 50);
  }
  return [];
}

async function isImmediateRelative(userPersonId, targetDoc) {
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

async function canEditPerson(user, targetDoc) {
  if (user.role === 'admin') return true;
  if (user.personId && String(user.personId) === String(targetDoc._id)) return true;
  if (targetDoc.createdBy && String(targetDoc.createdBy) === String(user._id)) return true;
  return isImmediateRelative(user.personId, targetDoc);
}

// GET /api/people
router.get('/', async (req, res, next) => {
  try {
    const docs = await Person.find().sort({ generationHint: 1, fullName: 1 });
    const people = docs.map((doc) => serializePersonForUser(doc, req.user));
    return res.json({ people });
  } catch (err) {
    return next(err);
  }
});

async function resolveNamedParents({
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
    parentIds.length > 0
      ? await Person.find({ _id: { $in: parentIds } })
      : [];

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
  } else if (createdFather && motherDoc && !(motherDoc.spouseIds || []).map(String).includes(String(createdFather._id))) {
    createdFather.spouseIds = [motherDoc._id];
    await createdFather.save();
    await Person.updateOne({ _id: motherDoc._id }, { $addToSet: { spouseIds: createdFather._id } });
  } else if (createdMother && fatherDoc && !(fatherDoc.spouseIds || []).map(String).includes(String(createdMother._id))) {
    createdMother.spouseIds = [fatherDoc._id];
    await createdMother.save();
    await Person.updateOne({ _id: fatherDoc._id }, { $addToSet: { spouseIds: createdMother._id } });
  }

  return parentIds;
}

// POST /api/people
router.post('/', async (req, res, next) => {
  try {
    const fullName = String(req.body?.fullName || '').trim();
    if (!fullName) {
      return res.status(400).json({ error: 'Full name is required.' });
    }

    const gender = VALID_GENDERS.includes(req.body?.gender) ? req.body.gender : 'Unknown';
    const status = VALID_STATUSES.includes(req.body?.status) ? req.body.status : 'pending';
    const generationHint = Number.isFinite(Number(req.body?.generationHint))
      ? Number(req.body.generationHint)
      : 0;

    let parentIds = sanitizeIdArray(req.body?.parentIds);
    const spouseIds = sanitizeIdArray(req.body?.spouseIds);

    const ancestralVillage = String(req.body?.ancestralVillage || '').trim();
    const gotra = String(req.body?.gotra || '').trim();

    if (req.body?.fatherName || req.body?.motherName) {
      parentIds = await resolveNamedParents({
        fatherName: req.body?.fatherName,
        motherName: req.body?.motherName,
        existingParentIds: parentIds,
        generationHint,
        ancestralVillage,
        gotra,
        userId: req.user._id,
      });
    }

    let linkedEmail;
    let inviteStatus = 'none';
    if (req.body?.linkedEmail) {
      const normalized = normalizeEmail(req.body.linkedEmail);
      if (!isValidEmail(normalized)) {
        return res.status(400).json({ error: 'Invalid linked email address.' });
      }
      linkedEmail = normalized;
      const existingUser = await User.findOne({ email: normalized });
      inviteStatus = existingUser ? 'joined' : 'pending';
    }

    const person = await Person.create({
      fullName,
      gender,
      status,
      generationHint,
      parentIds,
      spouseIds,
      linkedEmail,
      inviteStatus,
      birthDate: String(req.body?.birthDate || '').trim(),
      deathDate: String(req.body?.deathDate || '').trim(),
      birthPlace: String(req.body?.birthPlace || '').trim(),
      ancestralVillage,
      occupation: String(req.body?.occupation || '').trim(),
      gotra,
      maidenName: String(req.body?.maidenName || '').trim(),
      notes: String(req.body?.notes || '').trim(),
      sources: sanitizeSources(req.body?.sources),
      createdBy: req.user._id,
    });

    // Keep spouse edges symmetric
    if (spouseIds.length > 0) {
      await Person.updateMany(
        { _id: { $in: spouseIds } },
        { $addToSet: { spouseIds: person._id } }
      );
    }

    // Optional convenience: attach this newly created person as a parent of an existing child node
    if (req.body?.attachAsParentTo && mongoose.Types.ObjectId.isValid(req.body.attachAsParentTo)) {
      const childDoc = await Person.findById(req.body.attachAsParentTo);
      if (childDoc && (await canEditPerson(req.user, childDoc))) {
        await Person.updateOne(
          { _id: childDoc._id },
          { $addToSet: { parentIds: person._id } }
        );
      }
    }

    // If the user created a person linked to an existing user without a personId, bind them
    if (linkedEmail) {
      const existingUser = await User.findOne({ email: linkedEmail, personId: null });
      if (existingUser) {
        existingUser.personId = person._id;
        await existingUser.save();
      }
    }

    let emailDelivered = false;
    let inviteWarning = null;
    if (linkedEmail && req.body?.sendInvite) {
      try {
        const delivery = await sendInviteEmail({
          to: linkedEmail,
          personName: person.fullName,
          invitedByEmail: req.user.email,
        });
        emailDelivered = Boolean(delivery?.delivered);
        if (!emailDelivered) {
          inviteWarning = 'Email linked, but SMTP is not configured in development. They can still log in with this email once SMTP is enabled.';
        }
      } catch (mailErr) {
        console.warn('[Invite] Failed to send invite email on person create:', mailErr.message);
        inviteWarning = 'Member created and email linked, but the invitation email could not be sent right now. They can still sign in using this email.';
      }
    }

    return res.status(201).json({
      person: serializePersonForUser(person, req.user),
      emailDelivered,
      inviteWarning,
    });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/people/:id
router.patch('/:id', async (req, res, next) => {
  try {
    const person = await Person.findById(req.params.id);
    if (!person) {
      return res.status(404).json({ error: 'Person record not found.' });
    }

    if (!(await canEditPerson(req.user, person))) {
      return res.status(403).json({
        error: 'You only have permission to edit your own profile, immediate relatives, or records you created.',
      });
    }

    const stringFields = [
      'fullName',
      'birthDate',
      'deathDate',
      'birthPlace',
      'ancestralVillage',
      'occupation',
      'gotra',
      'maidenName',
      'notes',
    ];
    for (const field of stringFields) {
      if (req.body?.[field] !== undefined) {
        const val = String(req.body[field] ?? '').trim();
        if (field === 'fullName' && !val) {
          return res.status(400).json({ error: 'Full name cannot be empty.' });
        }
        person[field] = val;
      }
    }

    if (req.body?.gender !== undefined && VALID_GENDERS.includes(req.body.gender)) {
      person.gender = req.body.gender;
    }

    if (req.body?.status !== undefined && VALID_STATUSES.includes(req.body.status)) {
      person.status = req.body.status;
    }

    if (req.body?.generationHint !== undefined && Number.isFinite(Number(req.body.generationHint))) {
      person.generationHint = Number(req.body.generationHint);
    }

    if (req.body?.sources !== undefined) {
      person.sources = sanitizeSources(req.body.sources);
    }

    if (req.body?.parentIds !== undefined) {
      person.parentIds = sanitizeIdArray(req.body.parentIds, person._id);
    }

    let emailDelivered = false;
    let inviteWarning = null;
    if (req.body?.linkedEmail !== undefined) {
      const normalized = normalizeEmail(req.body.linkedEmail);
      const isSameAsCurrent = normalized && person.linkedEmail && normalized === person.linkedEmail;

      if (!normalized) {
        // Explicitly clearing linkedEmail: allow admin, creator, or self
        if (
          person.linkedEmail &&
          req.user.role !== 'admin' &&
          (!person.createdBy || String(person.createdBy) !== String(req.user._id)) &&
          (!req.user.personId || String(req.user.personId) !== String(person._id))
        ) {
          return res.status(403).json({ error: 'Not authorized to unlink this email.' });
        }
        person.linkedEmail = undefined;
        person.inviteStatus = 'none';
      } else if (!isValidEmail(normalized)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      } else if (!isSameAsCurrent) {
        const conflict = await Person.findOne({
          linkedEmail: normalized,
          _id: { $ne: person._id },
        });
        if (conflict) {
          return res.status(409).json({
            error: `That email is already linked to ${conflict.fullName}.`,
          });
        }
        const existingUser = await User.findOne({ email: normalized });
        person.linkedEmail = normalized;
        person.inviteStatus = existingUser ? 'joined' : 'pending';

        if (existingUser && !existingUser.personId) {
          existingUser.personId = person._id;
          await existingUser.save();
        }
      }

      if (normalized && req.body?.sendInvite) {
        try {
          const delivery = await sendInviteEmail({
            to: normalized,
            personName: person.fullName,
            invitedByEmail: req.user.email,
          });
          emailDelivered = Boolean(delivery?.delivered);
          if (!emailDelivered) {
            inviteWarning =
              'Email linked, but SMTP is not configured in development. They can still sign in once SMTP is ready.';
          }
        } catch (mailErr) {
          console.warn('[Invite] Failed to send invite email on person update:', mailErr.message);
          inviteWarning =
            'Details saved and email linked, but the invitation email could not be sent right now. They can still sign in directly with this email.';
        }
      }
    }

    if (req.body?.fatherName || req.body?.motherName) {
      person.parentIds = await resolveNamedParents({
        fatherName: req.body?.fatherName,
        motherName: req.body?.motherName,
        existingParentIds: person.parentIds,
        generationHint: person.generationHint,
        ancestralVillage: req.body?.parentAncestralVillage ?? person.ancestralVillage,
        gotra: req.body?.parentGotra ?? person.gotra,
        status: req.body?.parentStatus || 'pending',
        userId: req.user._id,
      });
    }

    if (req.body?.spouseIds !== undefined) {
      const oldSpouses = new Set((person.spouseIds || []).map(String));
      const newSpouseIds = sanitizeIdArray(req.body.spouseIds, person._id);
      const newSpouses = new Set(newSpouseIds.map(String));
      person.spouseIds = newSpouseIds;

      const added = [...newSpouses].filter((id) => !oldSpouses.has(id));
      const removed = [...oldSpouses].filter((id) => !newSpouses.has(id));

      if (added.length > 0) {
        await Person.updateMany(
          { _id: { $in: added } },
          { $addToSet: { spouseIds: person._id } }
        );
      }
      if (removed.length > 0) {
        await Person.updateMany(
          { _id: { $in: removed } },
          { $pull: { spouseIds: person._id } }
        );
      }
    }

    await person.save();

    return res.json({
      person: serializePersonForUser(person, req.user),
      emailDelivered,
      inviteWarning,
    });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/people/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const person = await Person.findById(req.params.id);
    if (!person) {
      return res.status(404).json({ error: 'Person record not found.' });
    }

    const isAdmin = req.user.role === 'admin';
    const isCreator = person.createdBy && String(person.createdBy) === String(req.user._id);

    const referencingCount = await Person.countDocuments({
      _id: { $ne: person._id },
      $or: [{ parentIds: person._id }, { spouseIds: person._id }],
    });

    if (!isAdmin) {
      if (!isCreator) {
        return res.status(403).json({
          error: 'Only admins or the record creator can delete this person.',
        });
      }
      if (referencingCount > 0) {
        return res.status(409).json({
          error: 'This person is linked to other family members. Ask an admin to remove them.',
        });
      }
    }

    // Clean up all incoming graph edges
    await Person.updateMany(
      { parentIds: person._id },
      { $pull: { parentIds: person._id } }
    );
    await Person.updateMany(
      { spouseIds: person._id },
      { $pull: { spouseIds: person._id } }
    );
    await User.updateMany({ personId: person._id }, { $set: { personId: null } });

    await Person.deleteOne({ _id: person._id });

    return res.json({ ok: true, deletedId: String(person._id) });
  } catch (err) {
    return next(err);
  }
});

// POST /api/people/:id/invite-email
router.post('/:id/invite-email', async (req, res, next) => {
  try {
    const person = await Person.findById(req.params.id);
    if (!person) {
      return res.status(404).json({ error: 'Person record not found.' });
    }

    const email = normalizeEmail(req.body?.email);
    const sendInvite = Boolean(req.body?.sendInvite);

    if (!email) {
      // Allow unlinking email for admin or self/creator
      if (
        req.user.role !== 'admin' &&
        (!person.createdBy || String(person.createdBy) !== String(req.user._id)) &&
        (!req.user.personId || String(req.user.personId) !== String(person._id))
      ) {
        return res.status(403).json({ error: 'Not authorized to unlink this email.' });
      }
      person.linkedEmail = undefined;
      person.inviteStatus = 'none';
      await person.save();
      return res.json({
        ok: true,
        person: serializePersonForUser(person, req.user),
        emailDelivered: false,
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    // Ensure no other person uses this email
    const conflict = await Person.findOne({
      linkedEmail: email,
      _id: { $ne: person._id },
    });
    if (conflict) {
      return res.status(409).json({
        error: `That email is already linked to ${conflict.fullName}.`,
      });
    }

    const existingUser = await User.findOne({ email });
    person.linkedEmail = email;
    person.inviteStatus = existingUser ? 'joined' : 'pending';
    await person.save();

    if (existingUser && !existingUser.personId) {
      existingUser.personId = person._id;
      await existingUser.save();
    }

    let delivery = { delivered: false, reason: 'not_requested' };
    let message = `Email linked to ${person.fullName}. They can now sign in with ${email} to view the family tree.`;

    if (sendInvite) {
      try {
        delivery = await sendInviteEmail({
          to: email,
          personName: person.fullName,
          invitedByEmail: req.user.email,
        });
        message = delivery.delivered
          ? `Email linked and invitation sent to ${email}.`
          : `Email linked to ${person.fullName}, but SMTP is not configured in development. They can still sign in directly once SMTP is ready.`;
      } catch (mailErr) {
        console.warn('[Invite] Failed to send invite email:', mailErr.message);
        delivery = { delivered: false, reason: 'smtp_error' };
        message = `Email linked to ${person.fullName} (invitation email could not be sent right now). They can still sign in directly with ${email}.`;
      }
    }

    return res.json({
      ok: true,
      person: serializePersonForUser(person, req.user),
      emailDelivered: delivery.delivered,
      message,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
