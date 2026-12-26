import { User } from '../models/User.js';
import { Otp } from '../models/Otp.js';
import { Person } from '../models/Person.js';
import {
  OTP_COOLDOWN_MS,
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
} from '../utils/auth.js';
import { VALID_GENDERS } from '../constants/index.js';
import { sendOtpEmail } from '../services/mailService.js';
import { verifyGoogleIdToken } from '../services/googleAuthService.js';
import { env, hasGoogleAuthConfig } from '../config/env.js';
import {
  autoLinkUserToPerson,
  createOnboardingParents,
  formatUserPayload,
  pruneAndCheckHourlyLimit,
  recordOtpRequest,
} from '../services/authService.js';
import { emitPeopleUpsert } from '../socket/index.js';

export function getAuthConfig(_req, res) {
  const enabled = hasGoogleAuthConfig();
  return res.json({
    googleEnabled: enabled,
    googleClientId: enabled ? env.googleClientId : '',
  });
}

export async function googleSignIn(req, res, next) {
  try {
    const idToken = req.body?.credential || req.body?.idToken;
    const identity = await verifyGoogleIdToken(idToken);
    const { email } = identity;

    let user = await User.findOne({ email });
    const invitedPerson = user ? null : await Person.findOne({ linkedEmail: email });

    if (!user) {
      const userCount = await User.countDocuments();
      if (!invitedPerson && userCount > 0) {
        return res.status(403).json({
          error:
            'This Google account is not authorized to access this family archive. Please ask a family admin to link or invite your email.',
        });
      }

      user = await User.create({
        email,
        personId: invitedPerson ? invitedPerson._id : null,
        role: userCount === 0 ? 'admin' : 'member',
        lastLoginAt: new Date(),
      });
    } else {
      user.lastLoginAt = new Date();
      await user.save();
    }

    // Auto-link if a family member record matches this verified email
    const linkedPerson = await autoLinkUserToPerson(user);

    const token = signSessionToken(user);
    setAuthCookie(res, token);

    return res.json({
      ok: true,
      token,
      user: formatUserPayload(user, linkedPerson),
    });
  } catch (err) {
    return next(err);
  }
}

export async function requestOtp(req, res, next) {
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
}

export async function verifyOtp(req, res, next) {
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
      token,
      user: formatUserPayload(user, linkedPerson),
    });
  } catch (err) {
    return next(err);
  }
}

export async function completeOnboarding(req, res, next) {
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

    const gender = VALID_GENDERS.includes(req.body?.gender) ? req.body.gender : 'Unknown';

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

    const onboardingParents = await createOnboardingParents({
      person,
      fatherName: String(req.body?.fatherName || '').trim(),
      motherName: String(req.body?.motherName || '').trim(),
      userId: user._id,
    });

    user.personId = person._id;
    await user.save();

    emitPeopleUpsert([person, ...onboardingParents]);

    return res.status(201).json({
      ok: true,
      user: formatUserPayload(user, person),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const linkedPerson = await autoLinkUserToPerson(req.user);
    return res.json({
      ok: true,
      user: formatUserPayload(req.user, linkedPerson),
    });
  } catch (err) {
    return next(err);
  }
}

export function logout(_req, res) {
  clearAuthCookie(res);
  return res.json({ ok: true });
}
