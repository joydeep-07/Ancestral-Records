import { User } from '../models/User.js';
import { VALID_ROLES } from '../constants/index.js';
import { serializeUserRoleUpdate, serializeUserSummary } from '../services/userService.js';
import { emitUserUpdated } from '../socket/index.js';

export async function listUsers(_req, res, next) {
  try {
    const users = await User.find()
      .sort({ createdAt: 1 })
      .populate('personId', 'fullName')
      .lean();
    return res.json({ users: users.map(serializeUserSummary) });
  } catch (err) {
    return next(err);
  }
}

export async function updateUserRole(req, res, next) {
  try {
    const role = req.body?.role;
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({ error: 'Role must be "admin" or "member".' });
    }

    const target = await User.findById(req.params.id).populate('personId', 'fullName');
    if (!target) {
      return res.status(404).json({ error: 'User not found.' });
    }

    if (target.role === 'admin' && role === 'member') {
      const adminCount = await User.countDocuments({ role: 'admin' });
      if (adminCount <= 1) {
        return res.status(409).json({
          error: 'Cannot demote the only remaining admin.',
        });
      }
    }

    target.role = role;
    await target.save();

    emitUserUpdated(serializeUserSummary(target), { role });

    return res.json({
      ok: true,
      user: serializeUserRoleUpdate(target),
    });
  } catch (err) {
    return next(err);
  }
}
