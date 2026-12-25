import express from 'express';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { listUsers, updateUserRole } from '../controllers/userController.js';

const router = express.Router();
router.use(requireAuth, requireAdmin);

router.get('/', listUsers);
router.patch('/:id/role', updateUserRole);

export default router;
