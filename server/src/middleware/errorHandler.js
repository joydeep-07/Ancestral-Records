export function errorHandler(err, _req, res, _next) {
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
    return res.status(502).json({
      error:
        'Email server rejected login (SMTP 535). Verify SMTP_USER and generate a fresh 16-character Gmail App Password for that exact account in server/.env.',
    });
  }

  if (
    err?.code === 'ENOTFOUND' ||
    err?.code === 'EBADNAME' ||
    err?.code === 'ECONNECTION' ||
    err?.code === 'ESOCKET'
  ) {
    return res.status(502).json({
      error:
        'Could not connect to the SMTP server. Check SMTP_HOST (e.g. smtp.gmail.com) and SMTP_PORT (587) in server/.env, then restart the server.',
    });
  }

  console.error('[Server Error]', err);
  return res.status(err?.statusCode || 500).json({
    error: err?.message || 'An unexpected server error occurred.',
  });
}
