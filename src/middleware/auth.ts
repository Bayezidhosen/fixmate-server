import type { NextFunction, Request, Response } from 'express';
import { User } from '../models/User.js';
import type { PublicUser, UserRole } from '../types/index.js';
import { verifyToken } from '../utils/jwt.js';

export const SESSION_COOKIE_NAME = 'fixmate_token';

/** Strips anything sensitive from a stored user document for API responses. */
export function toPublicUser(doc: any): PublicUser {
  return {
    _id: String(doc._id),
    name: doc.name ?? '',
    email: doc.email ?? '',
    image: doc.image ?? '',
    role: doc.role ?? 'customer',
    phone: doc.phone ?? '',
    area: doc.area ?? '',
    bio: doc.bio ?? '',
    emailVerified: Boolean(doc.emailVerified),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    if (token) return token;
  }
  const cookie = (req.cookies as Record<string, string> | undefined)?.[SESSION_COOKIE_NAME];
  if (cookie) return cookie;
  return null;
}

/**
 * Loads the current user when a valid JWT is present; never rejects.
 * Role is always read fresh from MongoDB (never from the token or client).
 */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const userId = verifyToken(token);
    if (!userId) return next();

    const user = await User.findById(userId).lean();
    if (user) (req as any).user = toPublicUser(user);
    next();
  } catch (err) {
    next(err);
  }
}

/** Requires a valid JWT + existing user, otherwise 401. */
export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    const userId = verifyToken(token);
    if (!userId) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }
    const user = await User.findById(userId).lean();
    if (!user) {
      res.status(401).json({ error: 'Account no longer exists.' });
      return;
    }
    (req as any).user = toPublicUser(user);
    next();
  } catch (err) {
    next(err);
  }
}

/** Role guard - must be combined with requireAuth. */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = (req as any).user as PublicUser | undefined;
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(user.role)) {
      res.status(403).json({
        error: `Access denied. Required role: ${roles.join(' or ')}.`,
      });
      return;
    }
    next();
  };
}
