import http from 'node:http';
import { env, hasSmtpConfig } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { closeSocket, initSocket } from './socket/index.js';

async function start() {
  await connectDB();

  if (!hasSmtpConfig()) {
    console.warn(
      '[Startup] Nodemailer SMTP credentials are not configured yet. OTP and invite emails will log a warning until SMTP_HOST, SMTP_USER, and SMTP_PASS are set in .env.'
    );
  }

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocket(httpServer);

  httpServer.listen(env.port, () => {
    console.log(`[Server] Family Tree API & WebSocket running on http://localhost:${env.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`[Shutdown] Received ${signal}. Closing server...`);
    await closeSocket();
    httpServer.close(() => process.exit(0));
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('[Fatal] Failed to start server:', err);
  process.exit(1);
});
