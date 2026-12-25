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

export const env = {
  nodeEnv,
  isProd: nodeEnv === 'production',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/family_tree',
  jwtSecret: process.env.JWT_SECRET || (nodeEnv === 'production' ? '' : 'dev_only_change_this_secret'),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  smtp: {
    host: (process.env.SMTP_HOST || '').trim(),
    port: Number(process.env.SMTP_PORT) || 587,
    secure: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
    user: (process.env.SMTP_USER || '').trim(),
    pass: (process.env.SMTP_PASS || '').replace(/\s+/g, ''),
    from: (process.env.EMAIL_FROM || 'Family Tree <no-reply@example.com>').trim(),
  },
};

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
