import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { exportJson, importJson } from '../controllers/dataController.js';

const router = express.Router();
router.use(requireAuth);

router.get('/export/json', exportJson);
router.post('/import/json', importJson);

export default router;
