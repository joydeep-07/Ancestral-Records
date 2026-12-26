import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env, isOriginAllowed } from './config/env.js';
import { isDbConnected } from './config/db.js';
import authRoutes from './routes/auth.js';
import peopleRoutes from './routes/people.js';
import checklistRoutes from './routes/checklists.js';
import dataRoutes from './routes/data.js';
import userRoutes from './routes/users.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    })
  );

  const corsOptions = {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) return callback(null, true);
      const err = new Error('Not allowed by CORS.');
      err.statusCode = 403;
      return callback(err);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
  };

  app.use(cors(corsOptions));
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true, limit: '5mb' }));
  app.use(cookieParser());

  // Lightweight health check endpoint for Render (before rate limiter)
  app.get('/api/health', (_req, res) => {
    const dbConnected = isDbConnected();
    res.status(dbConnected ? 200 : 503).json({
      ok: dbConnected,
      status: dbConnected ? 'healthy' : 'degraded',
      service: 'ancestral-records-api',
      database: dbConnected ? 'connected' : 'disconnected',
      environment: env.nodeEnv,
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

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

  app.use('/api/auth', authRoutes);
  app.use('/api/people', peopleRoutes);
  app.use('/api/checklists', checklistRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api', dataRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  app.use(errorHandler);
  return app;
}
