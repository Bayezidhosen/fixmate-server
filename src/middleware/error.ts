import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { ApiError } from '../utils/errors.js';

/** 404 for unknown API endpoints. */
export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: 'API endpoint not found.' });
}

/** Centralized error handler - always answers with `{ error: string }`. */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof ApiError) {
    res.status(err.status).json({ error: err.message });
    return;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const first = Object.values(err.errors)[0];
    res.status(400).json({ error: first?.message ?? 'Validation failed.' });
    return;
  }

  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({ error: `Invalid value for "${err.path}".` });
    return;
  }

  const anyErr = err as { code?: number; status?: number; message?: string } | undefined;
  if (anyErr?.code === 11000) {
    res.status(409).json({ error: 'A record with that value already exists.' });
    return;
  }

  console.error('[fixmate-server] Unhandled error:', err);
  const status = typeof anyErr?.status === 'number' && anyErr.status < 500 ? anyErr.status : 500;
  const message =
    status < 500 && anyErr?.message ? anyErr.message : 'An unexpected server error occurred.';
  res.status(status).json({ error: message });
}
