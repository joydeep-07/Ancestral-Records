import nodemailer from 'nodemailer';
import { env, hasSmtpConfig } from '../config/env.js';
import { buildInviteEmailTemplate, buildOtpEmailTemplate } from './emailTemplates.js';

let transporter = null;

function formatSafeSmtpError(err) {
  return {
    code: err?.code || null,
    responseCode: err?.responseCode || null,
    command: err?.command || null,
    syscall: err?.syscall || null,
    host: env.smtp.host || null,
    port: env.smtp.port || null,
    secure: env.smtp.secure,
    requireTLS: env.smtp.requireTLS,
    message: err?.message || 'Unknown SMTP error',
  };
}

function getTransporter() {
  if (!hasSmtpConfig()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      requireTLS: env.smtp.requireTLS,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      tls: {
        minVersion: 'TLSv1.2',
      },
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    });
  }
  return transporter;
}

export async function verifySmtpConnection() {
  const client = getTransporter();
  if (!client) {
    console.warn(
      '[SMTP] Not configured. Set SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, and EMAIL_FROM.'
    );
    return { ok: false, reason: 'smtp_not_configured' };
  }

  try {
    await client.verify();
    console.log(
      `[SMTP] Ready (${env.smtp.host}:${env.smtp.port}, secure=${env.smtp.secure}, requireTLS=${env.smtp.requireTLS})`
    );
    return { ok: true };
  } catch (err) {
    const details = formatSafeSmtpError(err);
    console.error('[SMTP] Verification failed:', details);
    if (
      env.isProd &&
      ['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'ENETUNREACH'].includes(err?.code)
    ) {
      console.error(
        '[SMTP] Hint: Outbound SMTP port may be blocked by the hosting provider (e.g., Render Free Tier blocks ports 25, 465, and 587). Use a paid instance or switch to an HTTP email API (Resend/Brevo).'
      );
    }
    return { ok: false, reason: details.code || 'verify_failed' };
  }
}

async function deliverMail({ to, subject, text, html, devWarning }) {
  const client = getTransporter();

  if (!client) {
    if (!env.isProd) {
      console.warn(devWarning);
      return { delivered: false, reason: 'smtp_not_configured' };
    }
    console.error('[SMTP] Attempted to send email in production without SMTP configuration.');
    throw new Error('Email service is not configured.');
  }

  try {
    await client.sendMail({
      from: env.smtp.from,
      to,
      subject,
      text,
      html,
    });
    return { delivered: true };
  } catch (err) {
    console.error('[SMTP] sendMail failed:', formatSafeSmtpError(err));
    throw err;
  }
}

export async function sendOtpEmail({ to, code, expiresInMinutes = 10 }) {
  const template = buildOtpEmailTemplate({ code, expiresInMinutes });
  return deliverMail({
    to,
    ...template,
    devWarning: `[Mailer] SMTP is not configured in NODE_ENV=${env.nodeEnv}. Verification email to ${to} was NOT sent. Configure SMTP_HOST, SMTP_USER, and SMTP_PASS in .env to deliver OTP emails.`,
  });
}

export async function sendInviteEmail({ to, personName, invitedByEmail }) {
  const appUrl = env.clientUrl.replace(/\/$/, '');
  const template = buildInviteEmailTemplate({ to, personName, invitedByEmail, appUrl });
  return deliverMail({
    to,
    ...template,
    devWarning: `[Mailer] SMTP is not configured in NODE_ENV=${env.nodeEnv}. Invitation email to ${to} was NOT sent.`,
  });
}
