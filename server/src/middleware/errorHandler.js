import { env } from '../config/env.js';

export function errorHandler(err, _req, res, _next) {
  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return res.status(413).json({ error: 'Request payload is too large (max 5MB).' });
  }

  if (err instanceof SyntaxError && err?.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid identifier format.' });
  }

  if (err?.code === 11000) {
    const key = Object.keys(err.keyPattern || {})[0] || 'field';
    if (key === 'linkedEmail') {
      return res.status(409).json({
        error: 'That email address is already linked to another family member.',
      });
    }
    return res.status(409).json({ error: `Duplicate value for ${key}.` });
  }

  if (err?.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({ error: messages[0] || 'Validation failed.' });
  }

  if (err?.code === 'EAUTH' || err?.responseCode === 535) {
    console.error('[SMTP Error]', { code: err?.code, responseCode: err?.responseCode, command: err?.command });
    return res.status(502).json({
      error:
        'Email delivery failed: SMTP authentication was rejected. Please verify the mail server credentials.',
    });
  }

  if (
    err?.code === 'ENOTFOUND' ||
    err?.code === 'EBADNAME' ||
    err?.code === 'ECONNECTION' ||
    err?.code === 'ESOCKET' ||
    err?.code === 'ETIMEDOUT' ||
    err?.code === 'ENETUNREACH'
  ) {
    console.error('[SMTP Error]', {
      code: err?.code,
      responseCode: err?.responseCode,
      command: err?.command,
      syscall: err?.syscall,
    });
    return res.status(502).json({
      error:
        err?.code === 'ETIMEDOUT'
          ? 'Email delivery timed out while connecting to the mail server. Please try again shortly.'
          : 'Email delivery service is temporarily unavailable. Please try again shortly.',
    });
  }

  const statusCode = err?.statusCode || err?.status || 500;
  if (statusCode >= 500) {
    console.error('[Server Error]', env.isProd ? err?.message || err : err);
    return res.status(statusCode).json({
      error: env.isProd
        ? 'An unexpected server error occurred.'
        : err?.message || 'An unexpected server error occurred.',
    });
  }

  return res.status(statusCode).json({
    error: err?.message || 'Request could not be processed.',
  });
}
