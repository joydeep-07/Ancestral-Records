import mongoose from 'mongoose';
import { Person } from '../models/Person.js';
import {
  PERSON_STRING_FIELDS,
  VALID_GENDERS,
  VALID_STATUSES,
} from '../constants/index.js';
import { normalizeEmail } from '../utils/auth.js';
import { serializePersonForUser } from '../utils/privacy.js';
import { sanitizeIdArray, sanitizeSources } from '../utils/sanitize.js';
import {
  attemptSendInvite,
  bindUserIfUnlinked,
  canEditPerson,
  canUnlinkEmail,
  deletePersonCascade,
  resolveLinkedEmailStatus,
  resolveNamedParents,
  syncSpouseLinks,
} from '../services/personService.js';
import { serializeUserSummary } from '../services/userService.js';
import {
  emitPeopleUpsert,
  emitPersonDeleted,
  emitUserUpdated,
} from '../socket/index.js';

export async function listPeople(req, res, next) {
  try {
    const docs = await Person.find()
      .sort({ generationHint: 1, sort_order: 1, fullName: 1 })
      .lean();
    const people = docs.map((doc) => serializePersonForUser(doc, req.user));
    return res.json({ people });
  } catch (err) {
    return next(err);
  }
}

export async function createPerson(req, res, next) {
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

    const affectedPersonIds = new Set();
    if (req.body?.fatherName || req.body?.motherName) {
      const resolvedParents = await resolveNamedParents({
        fatherName: req.body?.fatherName,
        motherName: req.body?.motherName,
        existingParentIds: parentIds,
        generationHint,
        ancestralVillage,
        gotra,
        userId: req.user._id,
      });
      parentIds = resolvedParents.parentIds;
      resolvedParents.affectedPersonIds.forEach((id) => affectedPersonIds.add(id));
    }

    let linkedEmail;
    let inviteStatus = 'none';
    let existingUserForEmail = null;
    if (req.body?.linkedEmail) {
      const resolved = await resolveLinkedEmailStatus(req.body.linkedEmail, {
        invalidMessage: 'Invalid linked email address.',
      });
      linkedEmail = resolved.normalized;
      existingUserForEmail = resolved.existingUser;
      inviteStatus = resolved.inviteStatus;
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
      spouseIds.forEach((id) => affectedPersonIds.add(String(id)));
    }

    // Optional convenience: attach this newly created person as a parent of an existing child node
    if (req.body?.attachAsParentTo && mongoose.Types.ObjectId.isValid(req.body.attachAsParentTo)) {
      const childDoc = await Person.findById(req.body.attachAsParentTo);
      if (childDoc && (await canEditPerson(req.user, childDoc))) {
        await Person.updateOne(
          { _id: childDoc._id },
          { $addToSet: { parentIds: person._id } }
        );
        affectedPersonIds.add(String(childDoc._id));
      }
    }

    // If the user created a person linked to an existing user without a personId, bind them
    const boundUser = await bindUserIfUnlinked(existingUserForEmail, person._id);

    const affectedDocs =
      affectedPersonIds.size > 0
        ? await Person.find({ _id: { $in: [...affectedPersonIds] } }).lean()
        : [];
    emitPeopleUpsert([person, ...affectedDocs]);

    if (boundUser) {
      emitUserUpdated(
        serializeUserSummary({
          ...boundUser.toObject(),
          personId: { _id: person._id, fullName: person.fullName },
        }),
        { personId: person._id }
      );
    }

    let emailDelivered = false;
    let inviteWarning = null;
    if (linkedEmail && req.body?.sendInvite) {
      const inviteResult = await attemptSendInvite({
        to: linkedEmail,
        personName: person.fullName,
        invitedByEmail: req.user.email,
        logContext: 'Failed to send invite email on person create',
        successMessage: null,
        smtpMissingMessage:
          'Email linked, but SMTP is not configured in development. They can still log in with this email once SMTP is enabled.',
        failureMessage:
          'Member created and email linked, but the invitation email could not be sent right now. They can still sign in using this email.',
      });
      emailDelivered = inviteResult.emailDelivered;
      inviteWarning = inviteResult.message;
    }

    return res.status(201).json({
      person: serializePersonForUser(person, req.user),
      affectedPeople: affectedDocs.map((doc) => serializePersonForUser(doc, req.user)),
      emailDelivered,
      inviteWarning,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updatePerson(req, res, next) {
  try {
    const person = await Person.findById(req.params.id);
    if (!person) {
      return res.status(404).json({ error: 'Person record not found.' });
    }

    if (!(await canEditPerson(req.user, person))) {
      return res.status(403).json({
        error:
          'You only have permission to edit your own profile, immediate relatives, or records you created.',
      });
    }

    for (const field of PERSON_STRING_FIELDS) {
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

    if (req.body?.sort_order !== undefined && Number.isFinite(Number(req.body.sort_order))) {
      person.sort_order = Math.trunc(Number(req.body.sort_order));
    }

    if (req.body?.sources !== undefined) {
      person.sources = sanitizeSources(req.body.sources);
    }

    if (req.body?.parentIds !== undefined) {
      person.parentIds = sanitizeIdArray(req.body.parentIds, person._id);
    }

    let emailDelivered = false;
    let inviteWarning = null;
    let boundUser = null;
    const affectedPersonIds = new Set();
    if (req.body?.linkedEmail !== undefined) {
      const normalized = normalizeEmail(req.body.linkedEmail);
      const isSameAsCurrent = normalized && person.linkedEmail && normalized === person.linkedEmail;

      if (!normalized) {
        if (person.linkedEmail && !canUnlinkEmail(req.user, person)) {
          return res.status(403).json({ error: 'Not authorized to unlink this email.' });
        }
        person.linkedEmail = undefined;
        person.inviteStatus = 'none';
      } else if (!isSameAsCurrent) {
        const resolved = await resolveLinkedEmailStatus(normalized, {
          invalidMessage: 'Please enter a valid email address.',
          excludePersonId: person._id,
        });
        person.linkedEmail = resolved.normalized;
        person.inviteStatus = resolved.inviteStatus;
        boundUser = await bindUserIfUnlinked(resolved.existingUser, person._id);
      }

      if (normalized && req.body?.sendInvite) {
        const inviteResult = await attemptSendInvite({
          to: normalized,
          personName: person.fullName,
          invitedByEmail: req.user.email,
          logContext: 'Failed to send invite email on person update',
          successMessage: null,
          smtpMissingMessage:
            'Email linked, but SMTP is not configured in development. They can still sign in once SMTP is ready.',
          failureMessage:
            'Details saved and email linked, but the invitation email could not be sent right now. They can still sign in directly with this email.',
        });
        emailDelivered = inviteResult.emailDelivered;
        inviteWarning = inviteResult.message;
      }
    }

    if (req.body?.fatherName || req.body?.motherName) {
      const resolvedParents = await resolveNamedParents({
        fatherName: req.body?.fatherName,
        motherName: req.body?.motherName,
        existingParentIds: person.parentIds,
        generationHint: person.generationHint,
        ancestralVillage: req.body?.parentAncestralVillage ?? person.ancestralVillage,
        gotra: req.body?.parentGotra ?? person.gotra,
        status: req.body?.parentStatus || 'pending',
        userId: req.user._id,
      });
      person.parentIds = resolvedParents.parentIds;
      resolvedParents.affectedPersonIds.forEach((id) => affectedPersonIds.add(id));
    }

    if (req.body?.spouseIds !== undefined) {
      const oldSpouseIds = person.spouseIds;
      const newSpouseIds = sanitizeIdArray(req.body.spouseIds, person._id);
      person.spouseIds = newSpouseIds;
      const changedSpouseIds = await syncSpouseLinks(person._id, oldSpouseIds, newSpouseIds);
      changedSpouseIds.forEach((id) => affectedPersonIds.add(id));
    }

    await person.save();

    const affectedDocs =
      affectedPersonIds.size > 0
        ? await Person.find({ _id: { $in: [...affectedPersonIds] } }).lean()
        : [];
    emitPeopleUpsert([person, ...affectedDocs]);

    if (boundUser) {
      emitUserUpdated(
        serializeUserSummary({
          ...boundUser.toObject(),
          personId: { _id: person._id, fullName: person.fullName },
        }),
        { personId: person._id }
      );
    }

    return res.json({
      person: serializePersonForUser(person, req.user),
      affectedPeople: affectedDocs.map((doc) => serializePersonForUser(doc, req.user)),
      emailDelivered,
      inviteWarning,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deletePerson(req, res, next) {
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

    const { updatedPeople, affectedUsers } = await deletePersonCascade(person._id);
    const deletedId = String(person._id);

    emitPersonDeleted(deletedId, updatedPeople);
    for (const affectedUser of affectedUsers) {
      emitUserUpdated(
        serializeUserSummary({ ...affectedUser, personId: null }),
        { personId: null }
      );
    }

    return res.json({
      ok: true,
      deletedId,
      updatedPeople: updatedPeople.map((doc) => serializePersonForUser(doc, req.user)),
    });
  } catch (err) {
    return next(err);
  }
}

export async function invitePersonEmail(req, res, next) {
  try {
    const person = await Person.findById(req.params.id);
    if (!person) {
      return res.status(404).json({ error: 'Person record not found.' });
    }

    const email = normalizeEmail(req.body?.email);
    const sendInvite = Boolean(req.body?.sendInvite);

    if (!email) {
      if (!canUnlinkEmail(req.user, person)) {
        return res.status(403).json({ error: 'Not authorized to unlink this email.' });
      }
      person.linkedEmail = undefined;
      person.inviteStatus = 'none';
      await person.save();
      emitPeopleUpsert([person]);
      return res.json({
        ok: true,
        person: serializePersonForUser(person, req.user),
        emailDelivered: false,
      });
    }

    if (!(await canEditPerson(req.user, person))) {
      return res.status(403).json({
        error: 'You only have permission to link emails on your own profile, immediate relatives, or records you created.',
      });
    }

    const resolved = await resolveLinkedEmailStatus(email, {
      invalidMessage: 'Please enter a valid email address.',
      excludePersonId: person._id,
    });

    person.linkedEmail = resolved.normalized;
    person.inviteStatus = resolved.inviteStatus;
    await person.save();
    const boundUser = await bindUserIfUnlinked(resolved.existingUser, person._id);

    emitPeopleUpsert([person]);
    if (boundUser) {
      emitUserUpdated(
        serializeUserSummary({
          ...boundUser.toObject(),
          personId: { _id: person._id, fullName: person.fullName },
        }),
        { personId: person._id }
      );
    }

    let emailDelivered = false;
    let message = `Email linked to ${person.fullName}. They can now sign in with ${email} to view the family tree.`;

    if (sendInvite) {
      const inviteResult = await attemptSendInvite({
        to: email,
        personName: person.fullName,
        invitedByEmail: req.user.email,
        logContext: 'Failed to send invite email',
        successMessage: `Email linked and invitation sent to ${email}.`,
        smtpMissingMessage: `Email linked to ${person.fullName}, but SMTP is not configured in development. They can still sign in directly once SMTP is ready.`,
        failureMessage: `Email linked to ${person.fullName} (invitation email could not be sent right now). They can still sign in directly with ${email}.`,
      });
      emailDelivered = inviteResult.emailDelivered;
      message = inviteResult.message;
    }

    return res.json({
      ok: true,
      person: serializePersonForUser(person, req.user),
      emailDelivered,
      message,
    });
  } catch (err) {
    return next(err);
  }
}

export async function reorderPeople(req, res, next) {
  try {
    const rawItems = req.body?.items;
    if (!Array.isArray(rawItems) || rawItems.length < 2) {
      return res.status(400).json({ error: 'Provide at least two siblings to reorder.' });
    }

    const seenIds = new Set();
    const normalizedItems = [];
    for (const entry of rawItems) {
      const id = String(entry?.id || '').trim();
      const sortOrder = Number(entry?.sort_order);
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ error: 'Invalid person ID in reorder request.' });
      }
      if (!Number.isInteger(sortOrder)) {
        return res.status(400).json({ error: 'Each sort_order must be an integer.' });
      }
      if (seenIds.has(id)) {
        return res.status(400).json({ error: 'Duplicate person ID in reorder request.' });
      }
      seenIds.add(id);
      normalizedItems.push({ id, sort_order: sortOrder });
    }

    const docs = await Person.find({
      _id: { $in: normalizedItems.map((i) => i.id) },
    });

    if (docs.length !== normalizedItems.length) {
      return res.status(404).json({ error: 'One or more sibling records were not found.' });
    }

    const parentKeyOf = (doc) =>
      (doc.parentIds || [])
        .map(String)
        .filter(Boolean)
        .sort()
        .join('|');

    const expectedParentKey = parentKeyOf(docs[0]);
    if (!expectedParentKey) {
      return res.status(400).json({ error: 'Only siblings sharing parents can be reordered.' });
    }

    for (const doc of docs) {
      if (parentKeyOf(doc) !== expectedParentKey) {
        return res
          .status(400)
          .json({ error: 'Siblings can only be reordered within the same parent group.' });
      }
    }

    for (const doc of docs) {
      if (!(await canEditPerson(req.user, doc))) {
        return res.status(403).json({
          error: 'You do not have permission to reorder this sibling group.',
        });
      }
    }

    const bulkOps = normalizedItems.map(({ id, sort_order }) => ({
      updateOne: {
        filter: { _id: id },
        update: { $set: { sort_order } },
      },
    }));

    await Person.bulkWrite(bulkOps);

    const updatedDocs = await Person.find({
      _id: { $in: normalizedItems.map((i) => i.id) },
    })
      .sort({ sort_order: 1, fullName: 1 })
      .lean();

    emitPeopleUpsert(updatedDocs);

    return res.json({
      ok: true,
      people: updatedDocs.map((doc) => serializePersonForUser(doc, req.user)),
    });
  } catch (err) {
    return next(err);
  }
}
