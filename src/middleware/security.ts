import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { SESSION_COOKIE_NAME } from './auth.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * CSRF guard for state-changing requests that are authenticated by cookie
 * (the browser attaches cookies automatically). Requests carrying a Bearer
 * token are not vulnerable to CSRF and are skipped, as is the Stripe webhook
 * (verified cryptographically via its signature header).
 *
 * Requires either a same-origin / FRONTEND_URL Origin header, or the
 * `X-Requested-With` header the frontend always sends.
 */
export function csrfGuard(req: Request, res: Response, next: NextFunction): void {
  if (!MUTATING_METHODS.has(req.method.toUpperCase())) return next();
  if (req.path.startsWith('/payments/webhook')) return next();

  const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
  const hasCookie = Boolean((req.cookies as Record<string, string> | undefined)?.[SESSION_COOKIE_NAME]);
  if (hasBearer || !hasCookie) return next();

  const allowedOrigins = new Set<string>([env.FRONTEND_URL]);
  if (env.NODE_ENV !== 'production') {
    allowedOrigins.add('http://localhost:3000');
    allowedOrigins.add('http://127.0.0.1:3000');
  }

  const origin = req.headers.origin;
  if (origin) {
    if (allowedOrigins.has(origin)) return next();
    res.status(403).json({ error: 'Cross-origin request blocked.' });
    return;
  }

  if (req.headers['x-requested-with']) return next();

  res.status(403).json({ error: 'Missing request verification header.' });
}
