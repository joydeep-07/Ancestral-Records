import { Checklist } from '../models/Checklist.js';
import { serializeChecklist } from '../services/checklistService.js';
import { emitChecklistEvent } from '../socket/index.js';
import { SOCKET_EVENTS } from '../socket/events.js';

export async function listChecklists(_req, res, next) {
  try {
    const items = await Checklist.find().sort({ completed: 1, updatedAt: -1 }).lean();
    return res.json({ checklists: items.map(serializeChecklist) });
  } catch (err) {
    return next(err);
  }
}

export async function createChecklist(req, res, next) {
  try {
    const title = String(req.body?.title || '').trim();
    if (!title) {
      return res.status(400).json({ error: 'Task title is required.' });
    }
    const item = await Checklist.create({
      title,
      completed: Boolean(req.body?.completed),
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    const serialized = serializeChecklist(item);
    emitChecklistEvent(SOCKET_EVENTS.CHECKLIST_CREATED, { checklist: serialized });

    return res.status(201).json({ checklist: serialized });
  } catch (err) {
    return next(err);
  }
}

export async function updateChecklist(req, res, next) {
  try {
    const item = await Checklist.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Checklist item not found.' });
    }

    if (req.body?.title !== undefined) {
      const title = String(req.body.title).trim();
      if (!title) {
        return res.status(400).json({ error: 'Task title cannot be empty.' });
      }
      item.title = title;
    }

    if (req.body?.completed !== undefined) {
      item.completed = Boolean(req.body.completed);
    }

    item.updatedBy = req.user._id;
    await item.save();

    const serialized = serializeChecklist(item);
    emitChecklistEvent(SOCKET_EVENTS.CHECKLIST_UPDATED, { checklist: serialized });

    return res.json({ checklist: serialized });
  } catch (err) {
    return next(err);
  }
}

export async function deleteChecklist(req, res, next) {
  try {
    const item = await Checklist.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Checklist item not found.' });
    }

    const deletedId = String(item._id);
    await Checklist.deleteOne({ _id: item._id });
    emitChecklistEvent(SOCKET_EVENTS.CHECKLIST_DELETED, { deletedId });

    return res.json({ ok: true, deletedId });
  } catch (err) {
    return next(err);
  }
}
