import express from 'express';
import { User } from '../models/User.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth, requireAdmin);

// GET /api/users
router.get('/', async (_req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: 1 }).populate('personId', 'fullName');
    return res.json({
      users: users.map((u) => ({
        _id: String(u._id),
        email: u.email,
        role: u.role,
        personId: u.personId ? String(u.personId._id) : null,
        personName: u.personId?.fullName || null,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/users/:id/role
router.patch('/:id/role', async (req, res, next) => {
  try {
    const role = req.body?.role;
    if (!['admin', 'member'].includes(role)) {
      return res.status(400).json({ error: 'Role must be "admin" or "member".' });
    }

    const target = await User.findById(req.params.id);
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

    return res.json({
      ok: true,
      user: {
        _id: String(target._id),
        email: target.email,
        role: target.role,
        personId: target.personId ? String(target.personId) : null,
        lastLoginAt: target.lastLoginAt,
      },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
