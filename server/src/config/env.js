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

function resolveAiConfig() {
  const explicitProvider = String(process.env.AI_PROVIDER || '').trim().toLowerCase();
  const explicitBaseUrl = String(process.env.AI_BASE_URL || '').trim();
  const explicitModel = String(process.env.AI_MODEL || '').trim();

  const xaiKey = String(process.env.XAI_API_KEY || '').trim();
  const grokKey = String(process.env.GROK_API_KEY || '').trim();
  const groqKey = String(process.env.GROQ_API_KEY || process.env.GROQ_APY_KEY || '').trim();

  let provider = null;
  let apiKey = '';
  let defaultBaseUrl = '';
  let defaultModel = '';

  const pickXai = (key) => {
    provider = 'xai';
    apiKey = key;
    defaultBaseUrl = 'https://api.x.ai/v1/chat/completions';
    defaultModel = 'grok-3-mini';
  };

  const pickGroq = (key) => {
    provider = 'groq';
    apiKey = key;
    defaultBaseUrl = 'https://api.groq.com/openai/v1/chat/completions';
    defaultModel = 'openai/gpt-oss-120b';
  };

  if (explicitProvider === 'xai' || explicitProvider === 'grok') {
    pickXai(xaiKey || grokKey || groqKey);
  } else if (explicitProvider === 'groq') {
    pickGroq(groqKey || grokKey || xaiKey);
  } else if (xaiKey) {
    pickXai(xaiKey);
  } else if (grokKey) {
    // Auto-route if a Groq (gsk_) key was placed in GROK_API_KEY
    if (grokKey.startsWith('gsk_')) {
      pickGroq(grokKey);
    } else {
      pickXai(grokKey);
    }
  } else if (groqKey) {
    // Auto-route if an xAI (xai-) key was placed in GROQ_API_KEY
    if (groqKey.startsWith('xai-')) {
      pickXai(groqKey);
    } else {
      pickGroq(groqKey);
    }
  }

  return {
    provider,
    apiKey,
    baseUrl: explicitBaseUrl || defaultBaseUrl,
    model: explicitModel || defaultModel,
  };
}

const ai = resolveAiConfig();

export const env = {
  nodeEnv,
  isProd: nodeEnv === 'production',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/family_tree',
  jwtSecret: process.env.JWT_SECRET || (nodeEnv === 'production' ? '' : 'dev_only_change_this_secret'),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  ai,
  smtp: {
    host: (process.env.SMTP_HOST || '').trim(),
    port: Number(process.env.SMTP_PORT) || 587,
    secure: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
    user: (process.env.SMTP_USER || '').trim(),
    pass: (process.env.SMTP_PASS || '').replace(/\s+/g, ''),
    from: (process.env.EMAIL_FROM || 'Family Tree <no-reply@example.com>').trim(),
  },
};

export function hasAiConfig() {
  return Boolean(
    env.ai.apiKey &&
      env.ai.baseUrl &&
      !env.ai.apiKey.includes('your_') &&
      !env.ai.apiKey.includes('change_this')
  );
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
