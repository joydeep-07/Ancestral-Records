import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { exportJson, importJson } from '../controllers/dataController.js';

const router = express.Router();

router.get('/export/json', requireAuth, exportJson);
router.post('/import/json', requireAuth, importJson);

export default router;
