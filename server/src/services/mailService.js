import nodemailer from 'nodemailer';
import { env, hasSmtpConfig } from '../config/env.js';
import { buildInviteEmailTemplate, buildOtpEmailTemplate } from './emailTemplates.js';

let transporter = null;

function getTransporter() {
  if (!hasSmtpConfig()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    });
  }
  return transporter;
}

async function deliverMail({ to, subject, text, html, devWarning }) {
  const client = getTransporter();

  if (!client) {
    if (!env.isProd) {
      console.warn(devWarning);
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
