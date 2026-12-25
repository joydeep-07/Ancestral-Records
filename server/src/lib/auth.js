import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const AUTH_COOKIE_NAME = 'ft_session';
export const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const OTP_COOLDOWN_MS = 45 * 1000; // 45 seconds between requests
export const OTP_HOURLY_LIMIT = 5;
export const OTP_MAX_ATTEMPTS = 5;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(email) {
  if (typeof email !== 'string') return '';
  return email.trim().toLowerCase();
}

export function isValidEmail(email) {
  return EMAIL_REGEX.test(normalizeEmail(email)) && normalizeEmail(email).length <= 254;
}

export function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(email, code) {
  const normalized = normalizeEmail(email);
  return crypto
    .createHash('sha256')
    .update(`${normalized}:${String(code).trim()}:${env.jwtSecret}`)
    .digest('hex');
}

export function verifyOtpHash(email, code, storedHash) {
  if (!storedHash || typeof code !== 'string') return false;
  const candidate = Buffer.from(hashOtp(email, code), 'hex');
  const expected = Buffer.from(storedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function signSessionToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: '7d' }
  );
}

export function verifySessionToken(token) {
  return jwt.verify(token, env.jwtSecret);
}

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'strict' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'strict' : 'lax',
    path: '/',
  });
}
