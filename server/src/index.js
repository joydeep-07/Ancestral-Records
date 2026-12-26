import http from 'node:http';
import { env, hasSmtpConfig } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { closeSocket, initSocket } from './socket/index.js';
import { verifySmtpConnection } from './services/mailService.js';

async function start() {
  await connectDB();

  if (!hasSmtpConfig()) {
    console.warn(
      '[Startup] Nodemailer SMTP credentials are not configured yet. OTP and invite emails will not be delivered until SMTP_HOST, SMTP_USER, and SMTP_PASS are set.'
    );
  }

  const app = createApp();
  const httpServer = http.createServer(app);
  httpServer.keepAliveTimeout = 65000;
  httpServer.headersTimeout = 66000;
  httpServer.requestTimeout = 30000;

  initSocket(httpServer);

  httpServer.listen(env.port, '0.0.0.0', () => {
    console.log(
      `[Server] Ancestral Records API & WebSocket listening on 0.0.0.0:${env.port} (${env.nodeEnv})`
    );
    // Run non-blocking SMTP check so startup/health checks are never delayed
    if (hasSmtpConfig()) {
      verifySmtpConnection().catch(() => {});
    }
  });

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[Shutdown] Received ${signal}. Closing server...`);

    const forceExitTimer = setTimeout(() => {
      console.error('[Shutdown] Forced exit after timeout.');
      process.exit(1);
    }, 10000);
    forceExitTimer.unref();

    try {
      await closeSocket();
      await new Promise((resolve) => httpServer.close(resolve));
      await disconnectDB();
      clearTimeout(forceExitTimer);
      process.exit(0);
    } catch (err) {
      console.error('[Shutdown] Error during shutdown:', err?.message || err);
      process.exit(1);
    }
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => {
    console.error('[UnhandledRejection]', reason instanceof Error ? reason.message : reason);
  });
  process.on('uncaughtException', (err) => {
    console.error('[UncaughtException]', err?.message || err);
    shutdown('uncaughtException');
  });
}

start().catch((err) => {
  console.error('[Fatal] Failed to start server:', err?.message || err);
  process.exit(1);
});
