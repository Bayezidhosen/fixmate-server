import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { env } from './env.js';
import { getNativeClient, getNativeDb } from './db.js';
let authInstance = null;
export function initAuth() {
    if (authInstance)
        return authInstance;
    // Casts are needed because mongoose bundles its own `mongodb` driver copy,
    // which is structurally compatible at runtime but not across type identities.
    authInstance = betterAuth({
        secret: env.BETTER_AUTH_SECRET,
        baseURL: env.BETTER_AUTH_URL,
        database: mongodbAdapter(getNativeDb(), { client: getNativeClient() }),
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
    });
    return authInstance;
}
export function getAuth() {
    if (!authInstance) {
        throw new Error('Better Auth has not been initialised. Call initAuth() first.');
    }
    return authInstance;
}
