import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { api, sessionCookie, startServer, stopServer } from './helpers.js';

before(async () => {
  await startServer();
});

after(async () => {
  await stopServer();
});

const customer = {
  name: 'Alex Rivera',
  email: 'alex.rivera@fixmate.io',
  password: 'Password1',
  role: 'customer',
  phone: '+1 555 0100',
  area: 'Brooklyn',
};

test('register: creates a customer and returns user + token', async () => {
  const res = await api('/api/auth/register', { method: 'POST', body: customer });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.role, 'customer');
  assert.equal(res.body.user.email, customer.email);
  assert.ok(res.body.token, 'token must be returned');
  assert.equal(res.body.user.password, undefined, 'password must never be exposed');
  assert.ok(sessionCookie(res.headers), 'HTTPOnly session cookie must be set');
});

test('register: creates a technician', async () => {
  const res = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Maya Chen',
      email: 'maya.chen@fixmate.io',
      password: 'Password1',
      role: 'technician',
    },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.role, 'technician');
});

test('register: rejects admin role with 403', async () => {
  const res = await api('/api/auth/register', {
    method: 'POST',
    body: { ...customer, email: 'evil@fixmate.io', role: 'admin' },
  });
  assert.equal(res.status, 403);
  assert.match(res.body.error, /admin/i);
});

test('register: rejects unknown role with 400', async () => {
  const res = await api('/api/auth/register', {
    method: 'POST',
    body: { ...customer, email: 'evil2@fixmate.io', role: 'superadmin' },
  });
  assert.equal(res.status, 400);
  assert.ok(typeof res.body.error === 'string');
});

test('register: rejects duplicate email with 409', async () => {
  const res = await api('/api/auth/register', { method: 'POST', body: customer });
  assert.equal(res.status, 409);
});

test('register: rejects weak password with 400', async () => {
  const res = await api('/api/auth/register', {
    method: 'POST',
    body: { ...customer, email: 'weak@fixmate.io', password: 'abc' },
  });
  assert.equal(res.status, 400);
});

test('login: succeeds with correct credentials, fails with wrong ones', async () => {
  const ok = await api('/api/auth/login', {
    method: 'POST',
    body: { email: customer.email, password: customer.password },
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.user.email, customer.email);
  assert.ok(ok.body.token);

  const bad = await api('/api/auth/login', {
    method: 'POST',
    body: { email: customer.email, password: 'WrongPass1' },
  });
  assert.equal(bad.status, 401);
  assert.ok(typeof bad.body.error === 'string');
});

test('session: anonymous call reports adminClaimRequired', async () => {
  const res = await api('/api/auth/session');
  assert.equal(res.status, 200);
  assert.equal(res.body.user, null);
  assert.equal(res.body.adminClaimRequired, true);
});

test('session: valid token returns the user', async () => {
  const login = await api('/api/auth/login', {
    method: 'POST',
    body: { email: customer.email, password: customer.password },
  });
  const res = await api('/api/auth/session', { token: login.body.token });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.email, customer.email);
  assert.equal(res.body.adminClaimRequired, true);
});

test('session: valid cookie (no Authorization header) returns the user', async () => {
  const login = await api('/api/auth/login', {
    method: 'POST',
    body: { email: customer.email, password: customer.password },
  });
  const res = await api('/api/auth/session', { cookie: sessionCookie(login.headers) });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.email, customer.email);
});

test('session: garbage token is treated as anonymous (never trusted)', async () => {
  const res = await api('/api/auth/session', { token: 'not.a.jwt' });
  assert.equal(res.status, 200);
  assert.equal(res.body.user, null);
});

test('bootstrap-admin: first claim succeeds, second claim is forbidden', async () => {
  const first = await api('/api/auth/bootstrap-admin', {
    method: 'POST',
    body: { name: 'Root Admin', email: 'admin@fixmate.io', password: 'Password1' },
  });
  assert.equal(first.status, 201);
  assert.equal(first.body.user.role, 'admin');

  const second = await api('/api/auth/bootstrap-admin', {
    method: 'POST',
    body: { name: 'Other Admin', email: 'admin2@fixmate.io', password: 'Password1' },
  });
  assert.equal(second.status, 403);
});

test('session: after bootstrap, adminClaimRequired is false', async () => {
  const res = await api('/api/auth/session');
  assert.equal(res.body.adminClaimRequired, false);
});

test('register: cannot bootstrap a second admin via register either', async () => {
  const res = await api('/api/auth/register', {
    method: 'POST',
    body: { ...customer, email: 'sneaky@fixmate.io', role: 'admin' },
  });
  assert.equal(res.status, 403);
});

test('security: cookie-authenticated mutation without Origin/XRW header is rejected', async () => {
  const login = await api('/api/auth/login', {
    method: 'POST',
    body: { email: customer.email, password: customer.password },
  });
  const res = await api('/api/users/me', {
    method: 'PATCH',
    body: { name: 'Hacked' },
    cookie: sessionCookie(login.headers),
  });
  assert.equal(res.status, 403);
});

test('security: cookie mutation with X-Requested-With header is allowed', async () => {
  const login = await api('/api/auth/login', {
    method: 'POST',
    body: { email: customer.email, password: customer.password },
  });
  const res = await api('/api/users/me', {
    method: 'PATCH',
    body: { name: 'Alex R. Updated' },
    cookie: sessionCookie(login.headers),
    headers: { 'X-Requested-With': 'FixMate' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.name, 'Alex R. Updated');
});

test('logout: clears the session cookie', async () => {
  const res = await api('/api/auth/logout', { method: 'POST' });
  assert.equal(res.status, 200);
  const raw = res.headers.getSetCookie?.() ?? [];
  assert.ok(raw.some((c) => c.startsWith('fixmate_token=;')), 'cookie must be cleared');
});
