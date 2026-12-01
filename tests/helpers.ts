import { MongoMemoryReplSet } from 'mongodb-memory-server';
import type { Server } from 'node:http';

/**
 * Test bootstrap. Environment variables are set BEFORE any src module is
 * imported (src/config/env.ts validates process.env at import time), which is
 * why the app modules are loaded via dynamic import inside startServer().
 */

process.env.NODE_ENV = 'test';
process.env.BETTER_AUTH_SECRET ||= 'fixmate-test-better-auth-secret-0123456789';
process.env.BETTER_AUTH_URL ||= 'http://localhost:4000';
process.env.FRONTEND_URL ||= 'http://localhost:3000';
process.env.JWT_SECRET ||= 'fixmate-test-jwt-secret-0123456789abcdef';

let mongod: MongoMemoryReplSet | null = null;
let server: Server | null = null;
let baseUrl = '';

export async function startServer(): Promise<string> {
  // Better Auth issues MongoDB transactions, which require a replica set.
  mongod = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  process.env.MONGODB_URI = mongod.getUri('fixmate_test');

  const { connectDatabase } = await import('../src/config/db.js');
  const { initAuth } = await import('../src/config/auth.js');
  const { createApp } = await import('../src/app.js');

  await connectDatabase();
  initAuth();

  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  const address = server!.address();
  if (address && typeof address === 'object') {
    baseUrl = `http://127.0.0.1:${address.port}`;
  }
  return baseUrl;
}

export async function stopServer(): Promise<void> {
  if (server) {
    await new Promise<void>((resolve) => server!.close(() => resolve()));
    server = null;
  }
  const { disconnectDatabase } = await import('../src/config/db.js');
  await disconnectDatabase();
  if (mongod) {
    await mongod.stop();
    mongod = null;
  }
}

export interface ApiResponse<T = any> {
  status: number;
  body: T;
  headers: Headers;
}

/** Small fetch helper speaking the frontend's `{ error }` / JSON contract. */
export async function api<T = any>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string;
    cookie?: string;
    headers?: Record<string, string>;
  } = {}
): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = { ...options.headers };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
  if (options.cookie) headers['Cookie'] = options.cookie;

  const res = await fetch(baseUrl + path, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  let body: any = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  return { status: res.status, body, headers: res.headers };
}

/** Extracts the session cookie value from a Set-Cookie header. */
export function sessionCookie(headers: Headers): string {
  const raw = headers.getSetCookie?.() ?? [];
  const found = raw.find((c) => c.startsWith('fixmate_token='));
  if (!found) throw new Error('Expected fixmate_token cookie was not set.');
  return found.split(';')[0]!;
}
