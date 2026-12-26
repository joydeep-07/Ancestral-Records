import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load server/.env first if present, then root .env as fallback
dotenv.config({
  path: path.resolve(__dirname, '../../.env'),
  override: (process.env.NODE_ENV || 'development') !== 'production',
});
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

function normalizeOrigin(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

const rawClientUrls = process.env.CLIENT_URL || (isProd ? '' : 'http://localhost:5173');
const allowedOrigins = rawClientUrls
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

const mongoUri = (process.env.MONGODB_URI || '').trim() || (isProd ? '' : 'mongodb://127.0.0.1:27017/family_tree');
const jwtSecret = (process.env.JWT_SECRET || '').trim() || (isProd ? '' : 'dev_only_change_this_secret');

function stripSurroundingQuotes(value) {
  return String(value || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .trim();
}

const smtpHost = stripSurroundingQuotes(process.env.SMTP_HOST);
const smtpPort = Number(stripSurroundingQuotes(process.env.SMTP_PORT)) || 587;
const rawSmtpSecure = stripSurroundingQuotes(process.env.SMTP_SECURE).toLowerCase();
const smtpSecure = smtpPort === 465 ? true : rawSmtpSecure === 'true';
const smtpRequireTls = !smtpSecure && smtpPort === 587;
const smtpUser = stripSurroundingQuotes(process.env.SMTP_USER);
const smtpPass = stripSurroundingQuotes(process.env.SMTP_PASS).replace(/\s+/g, '');
const rawEmailFrom = stripSurroundingQuotes(process.env.EMAIL_FROM);
const smtpFrom =
  rawEmailFrom && !/example\.com/i.test(rawEmailFrom)
    ? rawEmailFrom
    : smtpUser
      ? `Ancestral Records <${smtpUser}>`
      : 'Ancestral Records <no-reply@example.com>';

const googleClientId = stripSurroundingQuotes(process.env.GOOGLE_CLIENT_ID);
const googleClientSecret = stripSurroundingQuotes(process.env.GOOGLE_CLIENT_SECRET);

export const env = {
  nodeEnv,
  isProd,
  port: Number(process.env.PORT) || 5000,
  mongoUri,
  jwtSecret,
  clientUrl: allowedOrigins[0] || (isProd ? '' : 'http://localhost:5173'),
  allowedOrigins,
  googleClientId,
  googleClientSecret,
  smtp: {
    host: smtpHost,
    port: smtpPort,
    secure: smtpSecure,
    requireTLS: smtpRequireTls,
    user: smtpUser,
    pass: smtpPass,
    from: smtpFrom,
  },
};

export function hasGoogleAuthConfig() {
  return Boolean(
    env.googleClientId &&
      !env.googleClientId.includes('your_google_client_id') &&
      env.googleClientId.endsWith('.apps.googleusercontent.com')
  );
}

export function isOriginAllowed(origin) {
  if (!origin) return true;
  const normalized = normalizeOrigin(origin);
  if (env.allowedOrigins.includes(normalized)) return true;
  if (!env.isProd && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized)) {
    return true;
  }
  return false;
}

export function hasSmtpConfig() {
  return Boolean(
    env.smtp.host &&
      env.smtp.user &&
      env.smtp.pass &&
      !env.smtp.user.includes('your_email') &&
      !env.smtp.pass.includes('your_app_password')
  );
}

if (env.isProd && !env.jwtSecret) {
  throw new Error('JWT_SECRET environment variable must be set in production.');
}
if (env.isProd && !env.mongoUri) {
  throw new Error('MONGODB_URI environment variable must be set in production.');
}
if (env.isProd && env.allowedOrigins.length === 0) {
  throw new Error('CLIENT_URL environment variable must be set in production.');
}
