import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  completeOnboarding,
  getMe,
  logout,
  requestOtp,
  verifyOtp,
} from '../controllers/authController.js';

const router = express.Router();

router.post('/request-otp', requestOtp);
router.post('/verify-otp', verifyOtp);
router.post('/onboarding', requireAuth, completeOnboarding);
router.get('/me', requireAuth, getMe);
router.post('/logout', logout);

export default router;
