import { Checklist } from '../models/Checklist.js';
import { VALID_CHECKLIST_CATEGORIES } from '../constants/index.js';
import { serializeChecklist } from '../services/checklistService.js';

export async function listChecklists(_req, res, next) {
  try {
    const items = await Checklist.find().sort({ completed: 1, updatedAt: -1 });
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
    const category = VALID_CHECKLIST_CATEGORIES.includes(req.body?.category)
      ? req.body.category
      : 'family_oral_history';

    const item = await Checklist.create({
      title,
      category,
      completed: Boolean(req.body?.completed),
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    return res.status(201).json({ checklist: serializeChecklist(item) });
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

    if (req.body?.category !== undefined && VALID_CHECKLIST_CATEGORIES.includes(req.body.category)) {
      item.category = req.body.category;
    }

    if (req.body?.completed !== undefined) {
      item.completed = Boolean(req.body.completed);
    }

    item.updatedBy = req.user._id;
    await item.save();

    return res.json({ checklist: serializeChecklist(item) });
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

    await Checklist.deleteOne({ _id: item._id });
    return res.json({ ok: true, deletedId: String(item._id) });
  } catch (err) {
    return next(err);
  }
}
