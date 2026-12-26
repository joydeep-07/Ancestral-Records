import { Person } from '../models/Person.js';
import { buildExportPayload, importArchiveData } from '../services/dataService.js';
import { emitWorkspaceSync } from '../socket/index.js';

export async function exportJson(req, res, next) {
  try {
    const payload = await buildExportPayload(req.user);
    res.setHeader('Content-Disposition', 'attachment; filename="family-tree-backup.json"');
    return res.json(payload);
  } catch (err) {
    return next(err);
  }
}

export async function importJson(req, res, next) {
  try {
    const replaceExisting = Boolean(req.body?.replaceExisting);
    if (replaceExisting && req.user.role !== 'admin') {
      return res.status(403).json({
        error: 'Only admins can replace existing family archive data.',
      });
    }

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
    if (rawPeople.length > 5000 || rawChecklists.length > 5000) {
      return res.status(400).json({ error: 'Backup file exceeds maximum supported record limit (5,000).' });
    }

    const result = await importArchiveData({
      rawPeople,
      rawChecklists,
      replaceExisting,
      user: req.user,
    });

    emitWorkspaceSync('import');

    return res.status(201).json({
      ok: true,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}
