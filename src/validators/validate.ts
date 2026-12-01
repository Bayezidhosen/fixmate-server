import type { z } from 'zod';
import { ApiError } from '../utils/errors.js';

/**
 * Deep-strips MongoDB query operators ($-prefixed keys) and dotted paths from
 * request payloads so they can never reach a query filter. Zod validation is
 * the primary guard; this is defence in depth.
 */
export function stripMongoOperators<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripMongoOperators(item)) as unknown as T;
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (key.startsWith('$') || key.includes('.')) continue;
      out[key] = stripMongoOperators(item);
    }
    return out as unknown as T;
  }
  return value;
}

/**
 * Validates a request body against a Zod schema, throwing a 400 ApiError with
 * the first validation message on failure (the frontend displays `error`).
 */
export function parseBody<S extends z.ZodType>(schema: S, body: unknown): z.infer<S> {
  const parsed = schema.safeParse(stripMongoOperators(body ?? {}));
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Invalid request data.';
    throw new ApiError(400, message);
  }
  return parsed.data;
}
