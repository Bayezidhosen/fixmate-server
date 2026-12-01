import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { env } from './env.js';
import { getNativeClient, getNativeDb } from './db.js';

/**
 * Better Auth instance.
 *
 * Verified behaviour (better-auth 1.7.x):
 *  - Better Auth stores credentials in its own collections. Its user model is
 *    mapped onto our application `users` collection via `modelName: "users"`,
 *    while `session`, `account` and `verification` remain Better Auth's own
 *    automatically generated authentication collections (not application
 *    collections).
 *  - Better Auth does NOT issue a JWT for API authorization by default; it uses
 *    opaque session tokens in HTTPOnly cookies. API authorization therefore uses
 *    our own HS256 JWT signed with JWT_SECRET (see src/utils/jwt.ts), issued
 *    after Better Auth verifies credentials.
 *  - `role` is declared with `input: false` so it can never be supplied by a
 *    client through Better Auth. Roles are assigned server-side only.
 */
type AuthInstance = ReturnType<typeof betterAuth>;

let authInstance: AuthInstance | null = null;

export function initAuth(): AuthInstance {
  if (authInstance) return authInstance;

  // Casts are needed because mongoose bundles its own `mongodb` driver copy,
  // which is structurally compatible at runtime but not across type identities.
  authInstance = betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    database: mongodbAdapter(getNativeDb() as any, { client: getNativeClient() as any }),
    user: {
      // Share our application `users` collection instead of creating a
      // parallel `user` collection.
      modelName: 'users',
      additionalFields: {
        role: {
          type: 'string',
          required: false,
          defaultValue: 'customer',
          input: false, // server-owned: clients can never set a role here
        },
        phone: { type: 'string', required: false, defaultValue: '', input: false },
        area: { type: 'string', required: false, defaultValue: '', input: false },
        bio: { type: 'string', required: false, defaultValue: '', input: false },
      },
    },
    emailAndPassword: {
      enabled: true,
      // Matches the frontend's password policy (min 6 characters).
      minPasswordLength: 6,
    },
    trustedOrigins: [env.FRONTEND_URL],
  }) as unknown as AuthInstance;

  return authInstance;
}

export function getAuth(): AuthInstance {
  if (!authInstance) {
    throw new Error('Better Auth has not been initialised. Call initAuth() first.');
  }
  return authInstance;
}
