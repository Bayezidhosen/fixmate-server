import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { toPublicUser } from '../middleware/auth.js';
import { asyncHandler, ApiError } from '../utils/errors.js';
import { signToken } from '../utils/jwt.js';
import { setSessionCookie } from '../utils/cookies.js';
import { parseBody } from '../validators/validate.js';
import { updateProfileSchema, updateRoleSchema } from '../validators/user.validator.js';

/** GET /api/users/me -> { user } */
export const getMe = asyncHandler(async (req: Request, res: Response) => {
  res.json({ user: (req as any).user });
});

/**
 * PATCH /api/users/me  (alias: PATCH /api/users/profile)
 * Body: { name?, phone?, area?, bio?, image? } - role/email are never accepted.
 * Response: { user, token } (fresh token re-issued for the frontend).
 */
export const updateMe = asyncHandler(async (req: Request, res: Response) => {
  const current = (req as any).user as { _id: string };
  const input = parseBody(updateProfileSchema, req.body);

  const updated = await User.findByIdAndUpdate(
    current._id,
    { $set: input },
    { new: true, runValidators: true }
  ).lean();
  if (!updated) throw new ApiError(404, 'Account no longer exists.');

  const token = signToken(String(updated._id));
  setSessionCookie(req, res, token);
  res.json({ user: toPublicUser(updated), token });
});

/** GET /api/users (admin only) -> { users } */
export const listUsers = asyncHandler(async (_req: Request, res: Response) => {
  const users = await User.find().sort({ createdAt: -1 }).lean();
  res.json({ users: users.map(toPublicUser) });
});

/**
 * PATCH /api/users/:id/role (admin only) -> { user }
 * Admins can never change their own role.
 */
export const updateUserRole = asyncHandler(async (req: Request, res: Response) => {
  const admin = (req as any).user as { _id: string };
  const targetId = req.params.id;
  const input = parseBody(updateRoleSchema, req.body);

  if (String(targetId) === String(admin._id)) {
    throw new ApiError(403, 'Admins cannot change their own role.');
  }

  // A malformed id can never match a document - answer 404 instead of letting
  // mongoose CastError bubble up as a 400.
  if (!mongoose.isValidObjectId(targetId)) {
    throw new ApiError(404, 'User not found.');
  }

  const target = await User.findById(targetId).lean();
  if (!target) throw new ApiError(404, 'User not found.');

  const updated = await User.findByIdAndUpdate(
    targetId,
    { $set: { role: input.role } },
    { new: true, runValidators: true }
  ).lean();
  if (!updated) throw new ApiError(404, 'User not found.');

  res.json({ user: toPublicUser(updated) });
});
