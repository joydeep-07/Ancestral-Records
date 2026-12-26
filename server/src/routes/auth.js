import express from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middleware/auth.js';
import {
  completeOnboarding,
  getAuthConfig,
  getMe,
  googleSignIn,
  logout,
  requestOtp,
  verifyOtp,
} from '../controllers/authController.js';

const router = express.Router();

const googleAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many Google sign-in attempts. Please try again later.' },
});

const otpRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many verification code requests. Please try again later.' },
});

const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many verification attempts. Please try again later.' },
});

router.get('/config', getAuthConfig);
router.post('/google', googleAuthLimiter, googleSignIn);
router.post('/request-otp', otpRequestLimiter, requestOtp);
router.post('/verify-otp', otpVerifyLimiter, verifyOtp);
router.post('/onboarding', requireAuth, completeOnboarding);
router.get('/me', requireAuth, getMe);
router.post('/logout', logout);

export default router;
