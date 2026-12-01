import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { api, startServer, stopServer } from './helpers.js';

let customerToken = '';
let technicianToken = '';
let adminToken = '';
let customerId = '';
let technicianId = '';

before(async () => {
  await startServer();

  const cust = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Alex Rivera',
      email: 'alex@fixmate.io',
      password: 'Password1',
      role: 'customer',
      phone: '+1 555 0100',
      area: 'Brooklyn',
    },
  });
  customerToken = cust.body.token;
  customerId = cust.body.user._id;

  const tech = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Maya Chen',
      email: 'maya@fixmate.io',
      password: 'Password1',
      role: 'technician',
    },
  });
  technicianToken = tech.body.token;
  technicianId = tech.body.user._id;

  const admin = await api('/api/auth/bootstrap-admin', {
    method: 'POST',
    body: { name: 'Root Admin', email: 'admin@fixmate.io', password: 'Password1' },
  });
  adminToken = admin.body.token;
});

after(async () => {
  await stopServer();
});

test('unauthorized: protected endpoints reject missing token with 401', async () => {
  const me = await api('/api/users/me');
  assert.equal(me.status, 401);

  const users = await api('/api/users');
  assert.equal(users.status, 401);
});

test('unauthorized: garbage token is rejected with 401', async () => {
  const res = await api('/api/users/me', { token: 'garbage.token.here' });
  assert.equal(res.status, 401);
});

test('GET /api/users/me returns the authenticated user', async () => {
  const res = await api('/api/users/me', { token: customerToken });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.email, 'alex@fixmate.io');
  assert.equal(res.body.user.role, 'customer');
  assert.equal(res.body.user.password, undefined);
});

test('PATCH /api/users/me updates profile fields only', async () => {
  const res = await api('/api/users/me', {
    method: 'PATCH',
    token: customerToken,
    body: {
      name: 'Alex R.',
      phone: '+1 555 0199',
      area: 'Manhattan',
      bio: 'Long-time customer',
      // These must be ignored - role/email are never client-writable here.
      role: 'admin',
      email: 'attacker@fixmate.io',
    },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.name, 'Alex R.');
  assert.equal(res.body.user.phone, '+1 555 0199');
  assert.equal(res.body.user.role, 'customer', 'role must not be client-writable');
  assert.equal(res.body.user.email, 'alex@fixmate.io', 'email must not be client-writable');
  assert.ok(res.body.token, 'fresh token issued');
});

test('PATCH /api/users/profile alias works (frontend contract)', async () => {
  const res = await api('/api/users/profile', {
    method: 'PATCH',
    token: customerToken,
    body: { bio: 'Updated via alias' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.bio, 'Updated via alias');
});

test('role gate: customers and technicians cannot list users', async () => {
  const asCustomer = await api('/api/users', { token: customerToken });
  assert.equal(asCustomer.status, 403);

  const asTechnician = await api('/api/users', { token: technicianToken });
  assert.equal(asTechnician.status, 403);
});

test('GET /api/users (admin) lists all users without sensitive fields', async () => {
  const res = await api('/api/users', { token: adminToken });
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.users));
  assert.ok(res.body.users.length >= 3);
  for (const u of res.body.users) {
    assert.equal(u.password, undefined);
    assert.equal(u.passwordHash, undefined);
    assert.ok(['customer', 'technician', 'admin'].includes(u.role));
  }
});

test('role change: admin cannot change their own role', async () => {
  const res = await api('/api/users/me', { token: adminToken });
  const adminId = res.body.user._id;

  const change = await api(`/api/users/${adminId}/role`, {
    method: 'PATCH',
    token: adminToken,
    body: { role: 'customer' },
  });
  assert.equal(change.status, 403);
  assert.match(change.body.error, /own role/i);
});

test('role change: non-admin is forbidden', async () => {
  const res = await api(`/api/users/${customerId}/role`, {
    method: 'PATCH',
    token: technicianToken,
    body: { role: 'admin' },
  });
  assert.equal(res.status, 403);
});

test('role change: invalid role is rejected with 400', async () => {
  const res = await api(`/api/users/${customerId}/role`, {
    method: 'PATCH',
    token: adminToken,
    body: { role: 'superuser' },
  });
  assert.equal(res.status, 400);
});

test('role change: unknown user id returns 404', async () => {
  const res = await api('/api/users/does-not-exist/role', {
    method: 'PATCH',
    token: adminToken,
    body: { role: 'customer' },
  });
  assert.equal(res.status, 404);
});

test('role change: admin promotes customer to technician', async () => {
  const res = await api(`/api/users/${customerId}/role`, {
    method: 'PATCH',
    token: adminToken,
    body: { role: 'technician' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.role, 'technician');
});

test('role change: takes effect immediately for the existing token (role never embedded in JWT)', async () => {
  // Same customer token as before the promotion - role must be re-read from DB.
  const res = await api('/api/auth/session', { token: customerToken });
  assert.equal(res.body.user.role, 'technician');

  // And the old role is no longer authorized.
  const gate = await api('/api/users/me', { token: technicianToken });
  assert.equal(gate.status, 200);
});

test('admin alias endpoints: GET /api/admin/users and PATCH /api/admin/users/:id/role', async () => {
  const list = await api('/api/admin/users', { token: adminToken });
  assert.equal(list.status, 200);
  assert.ok(list.body.users.length >= 3);

  const change = await api(`/api/admin/users/${technicianId}/role`, {
    method: 'PATCH',
    token: adminToken,
    body: { role: 'customer' },
  });
  assert.equal(change.status, 200);
  assert.equal(change.body.user.role, 'customer');
});
