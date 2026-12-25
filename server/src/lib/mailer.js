import nodemailer from 'nodemailer';
import { env, hasSmtpConfig } from '../config/env.js';

let transporter = null;

function getTransporter() {
  if (!hasSmtpConfig()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    });
  }
  return transporter;
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendOtpEmail({ to, code, expiresInMinutes = 10 }) {
  const client = getTransporter();

  const subject = `${code} is your Family Tree verification code`;
  const text = [
    'Family Tree & Ancestry Explorer',
    '',
    `Your one-time verification code is: ${code}`,
    '',
    `This code expires in ${expiresInMinutes} minutes. Do not share it with anyone.`,
    '',
    'If you did not request this code, you can safely ignore this email.',
  ].join('\n');

  const html = `
<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background-color:#faf7f2;font-family:Inter,Arial,sans-serif;color:#1f2933;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e6ddd0;border-radius:12px;overflow:hidden;">
      <tr>
        <td style="background:#1f4037;padding:24px 28px;text-align:center;">
          <div style="font-family:Georgia,serif;font-size:22px;color:#faf7f2;letter-spacing:0.02em;">Family Tree &amp; Ancestry</div>
          <div style="font-size:12px;color:#d6c7a9;text-transform:uppercase;letter-spacing:0.14em;margin-top:4px;">Archival Verification</div>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <p style="margin:0 0 14px;font-size:15px;line-height:1.5;color:#334155;">Use the 6-digit code below to sign in to your family archive:</p>
          <div style="margin:20px 0;padding:18px;background:#faf7f2;border:1px dashed #9a6b2f;border-radius:8px;text-align:center;">
            <span style="font-family:monospace;font-size:32px;font-weight:700;letter-spacing:0.28em;color:#1f4037;">${escapeHtml(code)}</span>
          </div>
          <p style="margin:0 0 8px;font-size:13px;color:#64748b;">This code expires in <strong>${expiresInMinutes} minutes</strong> and can only be used once.</p>
          <p style="margin:0;font-size:13px;color:#64748b;">If you did not request this sign-in code, you may safely ignore this message.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();

  if (!client) {
    if (!env.isProd) {
      console.warn(
        `[Mailer] SMTP is not configured in NODE_ENV=${env.nodeEnv}. Verification email to ${to} was NOT sent. Configure SMTP_HOST, SMTP_USER, and SMTP_PASS in .env to deliver OTP emails.`
      );
      return { delivered: false, reason: 'smtp_not_configured' };
    }
    throw new Error('Email service is not configured.');
  }

  await client.sendMail({
    from: env.smtp.from,
    to,
    subject,
    text,
    html,
  });

  return { delivered: true };
}

export async function sendInviteEmail({ to, personName, invitedByEmail }) {
  const client = getTransporter();
  const appUrl = env.clientUrl.replace(/\/$/, '');
  const safeName = escapeHtml(personName || 'Relative');
  const safeInviter = escapeHtml(invitedByEmail || 'A family member');

  const subject = `You're invited to join the Family Tree archive`;
  const text = [
    `Hello ${personName || 'there'},`,
    '',
    `${invitedByEmail || 'A family member'} has linked your email to a profile in the Family Tree & Ancestry Explorer.`,
    '',
    `Sign in using this exact email address (${to}) with a 6-digit email verification code — no password required:`,
    appUrl,
    '',
    'Once signed in, the tree will automatically center around your profile.',
  ].join('\n');

  const html = `
<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background-color:#faf7f2;font-family:Inter,Arial,sans-serif;color:#1f2933;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:500px;margin:0 auto;background:#ffffff;border:1px solid #e6ddd0;border-radius:12px;overflow:hidden;">
      <tr>
        <td style="background:#1f4037;padding:24px 28px;text-align:center;">
          <div style="font-family:Georgia,serif;font-size:22px;color:#faf7f2;">Family Tree &amp; Ancestry</div>
          <div style="font-size:12px;color:#d6c7a9;text-transform:uppercase;letter-spacing:0.14em;margin-top:4px;">Family Invitation</div>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <p style="margin:0 0 12px;font-size:16px;color:#1f2933;">Hello <strong>${safeName}</strong>,</p>
          <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#475569;">
            <strong>${safeInviter}</strong> has linked your email to your profile in our Family Tree &amp; Ancestry Explorer.
          </p>
          <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#475569;">
            Sign in with this exact email address using a one-time 6-digit code (no password needed) and the entire tree will recalculate from your perspective.
          </p>
          <div style="text-align:center;margin:24px 0;">
            <a href="${escapeHtml(appUrl)}" style="display:inline-block;padding:12px 28px;background:#1f4037;color:#faf7f2;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">Open Family Archive</a>
          </div>
          <p style="margin:0;font-size:12px;color:#64748b;text-align:center;">Or visit: ${escapeHtml(appUrl)}</p>
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();

  if (!client) {
    if (!env.isProd) {
      console.warn(
        `[Mailer] SMTP is not configured in NODE_ENV=${env.nodeEnv}. Invitation email to ${to} was NOT sent.`
      );
      return { delivered: false, reason: 'smtp_not_configured' };
    }
    throw new Error('Email service is not configured.');
  }

  await client.sendMail({
    from: env.smtp.from,
    to,
    subject,
    text,
    html,
  });

  return { delivered: true };
}
