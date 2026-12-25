import { env, hasSmtpConfig } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

async function start() {
  await connectDB();

  if (!hasSmtpConfig()) {
    console.warn(
      '[Startup] Nodemailer SMTP credentials are not configured yet. OTP and invite emails will log a warning until SMTP_HOST, SMTP_USER, and SMTP_PASS are set in .env.'
    );
  }

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[Server] Family Tree API running on http://localhost:${env.port}`);
  });
}

start().catch((err) => {
  console.error('[Fatal] Failed to start server:', err);
  process.exit(1);
});
