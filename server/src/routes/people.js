import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  createPerson,
  deletePerson,
  invitePersonEmail,
  listPeople,
  reorderPeople,
  updatePerson,
} from '../controllers/peopleController.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', listPeople);
router.post('/', createPerson);
router.patch('/reorder', reorderPeople);
router.patch('/:id', updatePerson);
router.delete('/:id', deletePerson);
router.post('/:id/invite-email', invitePersonEmail);

export default router;
