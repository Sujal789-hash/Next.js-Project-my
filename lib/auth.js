import jwt from 'jsonwebtoken';
import { IS_PRODUCTION } from './environment';

// Reuse the exact hashing implementation from the local seed script.
const passwordUtils = require('./password');

export const hashPassword = passwordUtils.hashPassword;
export const comparePassword = passwordUtils.comparePassword;

/**
 * JWT secrets are never hardcoded. The app fails safely when one is missing.
 */
function getJwtSecret() {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('JWT_SECRET is not configured. Set it in the environment before starting the application.');
  }

  if (IS_PRODUCTION && secret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production.');
  }

  return secret;
}

export function signJwtToken(payload, expiresIn = '7d') {
  return jwt.sign(payload, getJwtSecret(), { expiresIn });
}

export function verifyJwtToken(token) {
  let secret;
  try {
    secret = getJwtSecret();
  } catch (err) {
    // Configuration errors are server faults, not proof of a bad token.
    // Log them locally but never fall back to an unverified identity.
    console.error('[PitchConnect] JWT configuration error:', err.message);
    return null;
  }

  try {
    return jwt.verify(token, secret);
  } catch {
    // Invalid or expired tokens are treated as "no authenticated user".
    return null;
  }
}

export function getTokenFromRequest(request) {
  // Check cookie first. Malformed cookie values must never throw here because
  // that would turn an unauthenticated request into a 500 response.
  const cookieHeader = request?.headers?.get?.('cookie') || '';
  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    const key = part.slice(0, separator).trim();
    if (key !== 'token') continue;

    let value = part.slice(separator + 1).trim();
    try {
      value = decodeURIComponent(value);
    } catch {
      // Keep the raw value; JWT verification will reject it if invalid.
    }
    // An empty cookie must not hide a valid Bearer token.
    if (value) return value;
  }

  // Check Authorization Bearer header
  const authHeader = request?.headers?.get?.('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }

  return null;
}

export function getUserFromRequest(request) {
  const token = getTokenFromRequest(request);
  if (!token) return null;
  return verifyJwtToken(token);
}
