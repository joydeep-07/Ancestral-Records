import express from 'express';
import { User } from '../models/User.js';
import { Otp } from '../models/Otp.js';
import { Person } from '../models/Person.js';
import {
  OTP_COOLDOWN_MS,
  OTP_HOURLY_LIMIT,
  OTP_MAX_ATTEMPTS,
  OTP_TTL_MS,
  clearAuthCookie,
  generateOtpCode,
  hashOtp,
  isValidEmail,
  normalizeEmail,
  setAuthCookie,
  signSessionToken,
  verifyOtpHash,
} from '../lib/auth.js';
import { sendOtpEmail } from '../lib/mailer.js';
import { serializePersonForUser } from '../lib/privacy.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// Lightweight per-email sliding window for hourly OTP rate limiting (max 5/hour)
const otpRequestHistory = new Map();

function pruneAndCheckHourlyLimit(email, now) {
  const oneHourAgo = now - 60 * 60 * 1000;
  const timestamps = (otpRequestHistory.get(email) || []).filter((ts) => ts > oneHourAgo);
  otpRequestHistory.set(email, timestamps);
  if (timestamps.length >= OTP_HOURLY_LIMIT) {
    const oldest = timestamps[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + 60 * 60 * 1000 - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }
  return { allowed: true, timestamps };
}

function recordOtpRequest(email, now) {
  const oneHourAgo = now - 60 * 60 * 1000;
  const timestamps = (otpRequestHistory.get(email) || []).filter((ts) => ts > oneHourAgo);
  timestamps.push(now);
  otpRequestHistory.set(email, timestamps);
}

async function autoLinkUserToPerson(user) {
  if (user.personId) {
    const existing = await Person.findById(user.personId);
    if (existing) {
      if (existing.inviteStatus !== 'joined') {
        existing.inviteStatus = 'joined';
        await existing.save();
      }
      return existing;
    }
    user.personId = null;
  }

  const matched = await Person.findOne({ linkedEmail: user.email });
  if (matched) {
    user.personId = matched._id;
    await user.save();
    if (matched.inviteStatus !== 'joined') {
      matched.inviteStatus = 'joined';
      await matched.save();
    }
    return matched;
  }

  return null;
}

function formatUserPayload(user, personDoc = null) {
  return {
    id: String(user._id),
    email: user.email,
    role: user.role,
    personId: user.personId ? String(user.personId) : null,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    needsOnboarding: !user.personId,
    person: personDoc ? serializePersonForUser(personDoc, user) : null,
  };
}

// POST /api/auth/request-otp
router.post('/request-otp', async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const now = Date.now();

    // Check cooldown against latest active OTP record in MongoDB
    const latestOtp = await Otp.findOne({ email }).sort({ createdAt: -1 });
    if (latestOtp) {
      const elapsed = now - new Date(latestOtp.createdAt).getTime();
      if (elapsed < OTP_COOLDOWN_MS) {
        const retryAfterSeconds = Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000);
        return res.status(429).json({
          error: `Please wait ${retryAfterSeconds}s before requesting another code.`,
          retryAfterSeconds,
        });
      }
    }

    // Check hourly rate limit (max 5/hour per email)
    const hourly = pruneAndCheckHourlyLimit(email, now);
    if (!hourly.allowed) {
      return res.status(429).json({
        error: 'Too many OTP requests for this email. Please try again later.',
        retryAfterSeconds: hourly.retryAfterSeconds,
      });
    }

    // Generate & hash 6-digit OTP; invalidate previous active OTPs
    const code = generateOtpCode();
    const otpHash = hashOtp(email, code);
    const expiresAt = new Date(now + OTP_TTL_MS);

    await Otp.deleteMany({ email });
    const createdOtp = await Otp.create({
      email,
      otpHash,
      attempts: 0,
      expiresAt,
      createdAt: new Date(now),
    });

    // Send OTP via Nodemailer (never expose OTP in API response)
    let delivery;
    try {
      delivery = await sendOtpEmail({
        to: email,
        code,
        expiresInMinutes: 10,
      });
    } catch (mailErr) {
      // Roll back OTP record so failed delivery doesn't trigger a 429 cooldown
      await Otp.deleteOne({ _id: createdOtp._id });
      throw mailErr;
    }

    recordOtpRequest(email, now);

    return res.json({
      ok: true,
      message: delivery.delivered
        ? 'A 6-digit verification code has been sent to your email.'
        : 'Verification code generated, but SMTP is not configured in this development environment. Check server logs.',
      emailDelivered: delivery.delivered,
      cooldownSeconds: Math.ceil(OTP_COOLDOWN_MS / 1000),
      expiresInSeconds: Math.ceil(OTP_TTL_MS / 1000),
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/verify-otp
router.post('/verify-otp', async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const code = String(req.body?.code || '').trim();

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: 'Please enter the 6-digit verification code.' });
    }

    const record = await Otp.findOne({
      email,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });

    if (!record) {
      return res.status(400).json({
        error: 'Code has expired or was not found. Please request a new code.',
      });
    }

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      await Otp.deleteOne({ _id: record._id });
      return res.status(429).json({
        error: 'Too many failed attempts. Please request a new verification code.',
      });
    }

    const isMatch = verifyOtpHash(email, code, record.otpHash);
    if (!isMatch) {
      const nextAttempts = record.attempts + 1;
      if (nextAttempts >= OTP_MAX_ATTEMPTS) {
        await Otp.deleteOne({ _id: record._id });
        return res.status(429).json({
          error: 'Maximum verification attempts exceeded. Please request a new code.',
        });
      }
      record.attempts = nextAttempts;
      await record.save();
      const remaining = OTP_MAX_ATTEMPTS - nextAttempts;
      return res.status(400).json({
        error: `Invalid code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      });
    }

    // Success: delete OTP record immediately
    await Otp.deleteMany({ email });

    let user = await User.findOne({ email });
    if (!user) {
      const userCount = await User.countDocuments();
      user = await User.create({
        email,
        role: userCount === 0 ? 'admin' : 'member',
        lastLoginAt: new Date(),
      });
    } else {
      user.lastLoginAt = new Date();
      await user.save();
    }

    // Auto-link if a family member record matches this email
    const linkedPerson = await autoLinkUserToPerson(user);

    const token = signSessionToken(user);
    setAuthCookie(res, token);

    return res.json({
      ok: true,
      user: formatUserPayload(user, linkedPerson),
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/onboarding
router.post('/onboarding', requireAuth, async (req, res, next) => {
  try {
    const user = req.user;

    // First verify if a profile already exists or matches email
    const existingLink = await autoLinkUserToPerson(user);
    if (existingLink) {
      return res.json({
        ok: true,
        alreadyLinked: true,
        user: formatUserPayload(user, existingLink),
      });
    }

    const fullName = String(req.body?.fullName || '').trim();
    if (!fullName) {
      return res.status(400).json({ error: 'Full name is required to create your profile.' });
    }

    const allowedGenders = ['M', 'F', 'Other', 'Unknown'];
    const gender = allowedGenders.includes(req.body?.gender) ? req.body.gender : 'Unknown';

    const person = await Person.create({
      fullName,
      gender,
      status: 'verified',
      generationHint: 0,
      linkedEmail: user.email,
      inviteStatus: 'joined',
      birthDate: String(req.body?.birthDate || '').trim(),
      birthPlace: String(req.body?.birthPlace || '').trim(),
      ancestralVillage: String(req.body?.ancestralVillage || '').trim(),
      occupation: String(req.body?.occupation || '').trim(),
      gotra: String(req.body?.gotra || '').trim(),
      maidenName: String(req.body?.maidenName || '').trim(),
      notes: String(req.body?.notes || '').trim(),
      createdBy: user._id,
    });

    const fatherName = String(req.body?.fatherName || '').trim();
    const motherName = String(req.body?.motherName || '').trim();
    const newParentIds = [];
    let fatherDoc = null;
    let motherDoc = null;

    if (fatherName) {
      fatherDoc = await Person.create({
        fullName: fatherName,
        gender: 'M',
        status: 'pending',
        generationHint: -1,
        ancestralVillage: person.ancestralVillage,
        gotra: person.gotra,
        createdBy: user._id,
      });
      newParentIds.push(fatherDoc._id);
    }

    if (motherName) {
      motherDoc = await Person.create({
        fullName: motherName,
        gender: 'F',
        status: 'pending',
        generationHint: -1,
        ancestralVillage: person.ancestralVillage,
        createdBy: user._id,
      });
      newParentIds.push(motherDoc._id);
    }

    if (fatherDoc && motherDoc) {
      fatherDoc.spouseIds = [motherDoc._id];
      motherDoc.spouseIds = [fatherDoc._id];
      await Promise.all([fatherDoc.save(), motherDoc.save()]);
    }

    if (newParentIds.length > 0) {
      person.parentIds = newParentIds;
      await person.save();
    }

    user.personId = person._id;
    await user.save();

    return res.status(201).json({
      ok: true,
      user: formatUserPayload(user, person),
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const linkedPerson = await autoLinkUserToPerson(req.user);
    return res.json({
      ok: true,
      user: formatUserPayload(req.user, linkedPerson),
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  return res.json({ ok: true });
});

export default router;
