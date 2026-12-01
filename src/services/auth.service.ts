import { getAuth } from '../config/auth.js';
import { User, type UserDocument } from '../models/User.js';
import { toPublicUser } from '../middleware/auth.js';
import type { PublicUser, UserRole } from '../types/index.js';
import { signToken } from '../utils/jwt.js';
import { ApiError } from '../utils/errors.js';

interface Credentials {
  name: string;
  email: string;
  password: string;
}

/** Maps Better Auth API errors to our `{ error }` contract. */
function mapAuthError(err: unknown): ApiError {
  const e = err as {
    statusCode?: number;
    status?: number | string;
    body?: { message?: string; code?: string };
    message?: string;
  };
  // Better Auth APIError exposes the numeric code as `statusCode` and a
  // symbolic string as `status` (e.g. "UNAUTHORIZED").
  const status =
    typeof e?.statusCode === 'number'
      ? e.statusCode
      : typeof e?.status === 'number'
        ? e.status
        : undefined;

  if (status !== undefined && status < 500) {
    return new ApiError(status, e.body?.message ?? e.message ?? 'Authentication request failed.');
  }
  console.error('[fixmate-server] Better Auth error:', err);
  return new ApiError(500, 'Authentication service is unavailable.');
}

/** True when Better Auth refused the sign-up because the email exists. */
function isDuplicateEmailError(err: unknown): boolean {
  const e = err as { statusCode?: number; status?: number | string; body?: { code?: string } };
  return (
    e?.body?.code === 'USER_ALREADY_EXISTS' ||
    e?.statusCode === 403 ||
    e?.status === 403
  );
}

async function findByEmail(email: string): Promise<UserDocument | null> {
  return User.findOne({ email: email.toLowerCase() }).lean();
}

/**
 * Registers a new user through Better Auth (credential storage) and assigns
 * the application role server-side. `role` is whitelisted by the validator to
 * customer|technician only - admin can never be granted here.
 */
export async function registerUser(
  input: Credentials & { role: Exclude<UserRole, 'admin'>; phone: string; area: string }
): Promise<{ user: PublicUser; token: string }> {
  const existing = await findByEmail(input.email);
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  let created: { user: { id: string } };
  try {
    created = await getAuth().api.signUpEmail({
      body: { name: input.name, email: input.email, password: input.password },
    });
  } catch (err) {
    if (isDuplicateEmailError(err)) {
      throw new ApiError(409, 'An account with this email already exists.');
    }
    throw mapAuthError(err);
  }

  // Server-owned fields: role is never taken from Better Auth input
  // (`input: false`), only from our validated, whitelisted request data.
  await User.updateOne(
    { _id: created.user.id },
    { $set: { role: input.role, phone: input.phone, area: input.area, bio: '' } }
  );

  const user = await User.findById(created.user.id).lean();
  if (!user) throw new ApiError(500, 'Account creation failed.');

  return { user: toPublicUser(user), token: signToken(String(user._id)) };
}

/** Verifies credentials via Better Auth and issues an API JWT. */
export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ user: PublicUser; token: string }> {
  try {
    await getAuth().api.signInEmail({
      body: { email: input.email, password: input.password },
    });
  } catch (err) {
    throw mapAuthError(err);
  }

  const user = await findByEmail(input.email);
  if (!user) throw new ApiError(401, 'Invalid email or password.');

  return { user: toPublicUser(user), token: signToken(String(user._id)) };
}

/**
 * First-run manual admin claim: only possible while no admin exists.
 * This is the only path that creates an admin outside an existing admin's
 * `PATCH /api/users/:id/role`.
 */
export async function bootstrapAdmin(
  input: Credentials
): Promise<{ user: PublicUser; token: string }> {
  const adminExists = await User.exists({ role: 'admin' });
  if (adminExists) {
    throw new ApiError(403, 'An administrator account already exists.');
  }

  let created: { user: { id: string } };
  try {
    created = await getAuth().api.signUpEmail({
      body: { name: input.name, email: input.email, password: input.password },
    });
  } catch (err) {
    if (isDuplicateEmailError(err)) {
      throw new ApiError(409, 'An account with this email already exists.');
    }
    throw mapAuthError(err);
  }

  await User.updateOne({ _id: created.user.id }, { $set: { role: 'admin' } });

  const user = await User.findById(created.user.id).lean();
  if (!user) throw new ApiError(500, 'Account creation failed.');

  return { user: toPublicUser(user), token: signToken(String(user._id)) };
}
