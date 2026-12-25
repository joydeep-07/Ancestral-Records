import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  createChecklist,
  deleteChecklist,
  listChecklists,
  updateChecklist,
} from '../controllers/checklistController.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', listChecklists);
router.post('/', createChecklist);
router.patch('/:id', updateChecklist);
router.delete('/:id', deleteChecklist);

export default router;
