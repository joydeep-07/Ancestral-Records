import { OAuth2Client } from 'google-auth-library';
import { env, hasGoogleAuthConfig } from '../config/env.js';
import { isValidEmail, normalizeEmail } from '../utils/auth.js';

let cachedClient = null;
let cachedClientId = '';

function getOAuthClient() {
  if (!cachedClient || cachedClientId !== env.googleClientId) {
    cachedClient = new OAuth2Client(env.googleClientId);
    cachedClientId = env.googleClientId;
  }
  return cachedClient;
}

function createAuthError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Verify a Google Identity Services ID token against GOOGLE_CLIENT_ID.
 * Ensures token signature, expiry, issuer, audience, and email_verified are valid.
 */
export async function verifyGoogleIdToken(idToken) {
  if (!hasGoogleAuthConfig()) {
    throw createAuthError('Google Sign-In is not configured on this server yet.', 503);
  }

  const trimmed = String(idToken || '').trim();
  if (!trimmed || trimmed.length > 4096) {
    throw createAuthError('Invalid Google sign-in token.', 400);
  }

  let ticket;
  try {
    const client = getOAuthClient();
    ticket = await client.verifyIdToken({
      idToken: trimmed,
      audience: env.googleClientId,
    });
  } catch {
    throw createAuthError('Google token verification failed. Please try signing in again.', 401);
  }

  const payload = ticket?.getPayload();
  if (!payload || payload.aud !== env.googleClientId) {
    throw createAuthError('Google token audience mismatch.', 401);
  }

  if (payload.email_verified !== true) {
    throw createAuthError('Your Google account email must be verified to sign in.', 403);
  }

  const email = normalizeEmail(payload.email);
  if (!isValidEmail(email)) {
    throw createAuthError('Unable to read a valid verified email from your Google account.', 401);
  }

  return {
    email,
    name: String(payload.name || '').trim(),
    picture: String(payload.picture || '').trim(),
    sub: String(payload.sub || '').trim(),
  };
}
