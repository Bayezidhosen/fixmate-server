import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const ALGORITHM = 'HS256';

export interface TokenPayload {
  sub: string; // user id
}

/** Signs the API JWT. Only the user id is embedded - role/email are always re-read from MongoDB. */
export function signToken(userId: string): string {
  return jwt.sign({}, env.JWT_SECRET, {
    subject: userId,
    algorithm: ALGORITHM,
    expiresIn: TOKEN_TTL_SECONDS,
    issuer: 'fixmate-api',
    audience: 'fixmate-client',
  });
}

/** Verifies the API JWT and returns the user id, or null when invalid/expired. */
export function verifyToken(token: string): string | null {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: [ALGORITHM],
      issuer: 'fixmate-api',
      audience: 'fixmate-client',
    });
    if (typeof payload === 'object' && typeof payload.sub === 'string' && payload.sub) {
      return payload.sub;
    }
    return null;
  } catch {
    return null;
  }
}
