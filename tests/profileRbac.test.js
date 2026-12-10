const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../server/app');
const profileService = require('../server/modules/profiles/profileService');
const { requireRole, requireCompletedProfile } = require('../server/middleware/roleMiddleware');

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

test('Milestone 4 Profile Validation & RBAC tests', async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => server.close());

  await t.test('validatePublicRole rejects admin escalation with 403', () => {
    assert.throws(
      () => profileService.validatePublicRole('admin'),
      (err) => err.statusCode === 403 && err.name === 'ForbiddenError'
    );
  });

  await t.test('validatePublicRole accepts buyer/seller and rejects unknown roles', () => {
    assert.equal(profileService.validatePublicRole('buyer'), 'buyer');
    assert.equal(profileService.validatePublicRole('seller'), 'seller');
    assert.throws(
      () => profileService.validatePublicRole('moderator'),
      (err) => err.statusCode === 400
    );
  });

  await t.test('validateProfileFields rejects invalid name, phone, or city', () => {
    assert.throws(
      () => profileService.validateProfileFields({ fullName: 'A', phone: '', city: 'Pune' }),
      (err) => err.statusCode === 400
    );
    assert.throws(
      () => profileService.validateProfileFields({ fullName: 'Vedant', phone: 'bad@@phone', city: 'Pune' }),
      (err) => err.statusCode === 400
    );
    assert.throws(
      () => profileService.validateProfileFields({ fullName: 'Vedant', phone: '+91 9876543210', city: 'X' }),
      (err) => err.statusCode === 400
    );
  });

  await t.test('requireRole blocks non-admin roles and incomplete profiles', () => {
    const adminOnly = requireRole('admin');

    const buyerRes = createMockRes();
    let nextCalled = false;
    adminOnly(
      { user: { id: 'u1' }, profile: { role: 'buyer', profile_completed: true } },
      buyerRes,
      () => { nextCalled = true; }
    );
    assert.equal(nextCalled, false);
    assert.equal(buyerRes.statusCode, 403);
    assert.equal(buyerRes.body.error, 'ForbiddenError');

    const incompleteRes = createMockRes();
    requireCompletedProfile(
      { user: { id: 'u1' }, profile: { role: 'buyer', profile_completed: false } },
      incompleteRes,
      () => { nextCalled = true; }
    );
    assert.equal(incompleteRes.statusCode, 403);
    assert.equal(incompleteRes.body.error, 'ProfileIncompleteError');

    const adminRes = createMockRes();
    let adminPassed = false;
    adminOnly(
      { user: { id: 'a1' }, profile: { role: 'admin', profile_completed: true } },
      adminRes,
      () => { adminPassed = true; }
    );
    assert.equal(adminPassed, true);
  });

  await t.test('Profile & Admin endpoints reject unauthenticated requests with 401', async () => {
    const onboardingRes = await fetch(`${baseUrl}/api/profile/onboarding`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'admin', fullName: 'Test', city: 'Pune' }),
    });
    assert.equal(onboardingRes.status, 401);

    const adminCheckRes = await fetch(`${baseUrl}/api/profile/role-check/admin`);
    assert.equal(adminCheckRes.status, 401);
  });

  await t.test('Onboarding, Profile, and Settings HTML pages serve 200 OK', async () => {
    for (const route of ['/onboarding', '/profile', '/settings']) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 200, `Expected 200 for ${route}`);
    }
  });

  await t.test('mapDatabaseError converts PGRST205 missing table error to 503 guidance', () => {
    const mapped = profileService.mapDatabaseError({
      code: 'PGRST205',
      message: "Could not find the table 'public.profiles' in the schema cache",
    });
    assert.equal(mapped.statusCode, 503);
    assert.equal(mapped.name, 'DatabaseSchemaError');
    assert.ok(mapped.message.includes('database-schema.sql'));
  });
});
