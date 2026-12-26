import mongoose from 'mongoose';
import { env } from './env.js';

let listenersRegistered = false;

export function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);

  if (!listenersRegistered) {
    listenersRegistered = true;
    mongoose.connection.on('error', (err) => {
      console.error('[MongoDB] Connection error:', err?.message || err);
    });
    mongoose.connection.on('disconnected', () => {
      if (env.isProd) {
        console.warn('[MongoDB] Disconnected from database.');
      }
    });
  }

  await mongoose.connect(env.mongoUri, {
    autoIndex: true,
    maxPoolSize: 10,
    minPoolSize: 1,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
  });

  console.log(`[MongoDB] Connected to ${mongoose.connection.name}`);
  return mongoose.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
