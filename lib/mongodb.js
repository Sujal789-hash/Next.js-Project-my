import mongoose from 'mongoose';
import { IS_PRODUCTION } from './environment';

// Dedicated cache key so this connection is never confused with another helper.
const CACHE_KEY = '__pitchconnect_mongoose__';
const SELECTION_TIMEOUT_DEV_MS = 5000;
const SELECTION_TIMEOUT_PROD_MS = 7000;

function getMongoUri() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI is not configured. Set it in the environment before starting the application.');
  }

  if (IS_PRODUCTION && /^mongodb:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(uri)) {
    throw new Error('MONGODB_URI must not point to localhost in production.');
  }

  return uri;
}

let cached = global[CACHE_KEY];

if (!cached) {
  cached = global[CACHE_KEY] = { conn: null, promise: null };
}

function isConnected(conn) {
  return !!(conn && conn.connection && conn.connection.readyState === 1);
}

function resetCache() {
  cached.conn = null;
  cached.promise = null;
}

/**
 * Cached Mongoose connection suitable for Vercel serverless functions.
 * Connection failures are surfaced to callers instead of returning null, and
 * a dropped connection is replaced with a fresh one instead of being reused.
 */
async function connectDB() {
  if (isConnected(cached.conn)) return cached.conn;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (!cached.promise) {
      const opts = {
        bufferCommands: false,
        serverSelectionTimeoutMS: IS_PRODUCTION ? SELECTION_TIMEOUT_PROD_MS : SELECTION_TIMEOUT_DEV_MS,
        maxPoolSize: 10,
        minPoolSize: 0,
      };

      const connectPromise = mongoose.connect(getMongoUri(), opts)
        .then((m) => {
          cached.conn = m;
          return m;
        })
        .catch((err) => {
          // Do not clear a newer attempt that replaced this one concurrently.
          if (cached.promise === connectPromise) resetCache();
          // Log only error metadata; never log the connection string.
          console.error(
            '[PitchConnect] MongoDB connection failed:',
            err && err.name ? err.name : 'UnknownError',
            err && err.code ? `code=${err.code}` : ''
          );
          throw err;
        });

      cached.promise = connectPromise;
    }

    const pending = cached.promise;
    try {
      cached.conn = await pending;
    } catch (err) {
      if (cached.promise === pending) resetCache();
      throw err;
    }

    if (isConnected(cached.conn)) return cached.conn;
    if (cached.promise === pending) resetCache();
  }

  throw new Error('MongoDB connection is not ready after reconnecting.');
}

export default connectDB;
