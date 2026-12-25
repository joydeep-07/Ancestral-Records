import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import authRoutes from './routes/auth.js';
import peopleRoutes from './routes/people.js';
import checklistRoutes from './routes/checklists.js';
import dataRoutes from './routes/data.js';
import userRoutes from './routes/users.js';
import assistantRoutes from './routes/assistant.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (origin === env.clientUrl) return callback(null, true);
        if (!env.isProd && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));
  app.use(cookieParser());

  // Global gentle API limiter
  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      max: 180,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many requests. Please slow down.' },
    })
  );

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'family-tree-api' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/people', peopleRoutes);
  app.use('/api/checklists', checklistRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/assistant', assistantRoutes);
  app.use('/api', dataRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  app.use(errorHandler);
  return app;
}
