const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../server/app');
const adminService = require('../server/modules/admin/adminService');

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('Milestone 10 Admin Dashboard & Moderation tests', async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => server.close());

  await t.test('Admin status and report status validators reject invalid values', () => {
    assert.equal(adminService.validateAdminPropertyStatus('rejected'), 'rejected');
    assert.throws(
      () => adminService.validateAdminPropertyStatus('deleted_forever'),
      (err) => err.statusCode === 400
    );

    assert.equal(adminService.validateReportStatus('reviewed'), 'reviewed');
    assert.throws(
      () => adminService.validateReportStatus('ignored'),
      (err) => err.statusCode === 400
    );
  });

  await t.test('validateUserActiveFlag blocks admin self-deactivation and non-booleans', () => {
    assert.equal(adminService.validateUserActiveFlag('admin-1', 'user-2', false), false);
    assert.throws(
      () => adminService.validateUserActiveFlag('admin-1', 'admin-1', false),
      (err) => err.statusCode === 400
    );
    assert.throws(
      () => adminService.validateUserActiveFlag('admin-1', 'user-2', 'false'),
      (err) => err.statusCode === 400
    );
  });

  await t.test('validateReportReason rejects short or empty reasons', () => {
    assert.equal(adminService.validateReportReason('Duplicate fake listing'), 'Duplicate fake listing');
    assert.throws(
      () => adminService.validateReportReason('bad'),
      (err) => err.statusCode === 400
    );
  });

  await t.test('All Admin endpoints and report endpoint reject unauthenticated requests with 401', async () => {
    const endpoints = [
      ['GET', '/api/admin/stats'],
      ['GET', '/api/admin/users'],
      ['PATCH', '/api/admin/users/u1/status'],
      ['GET', '/api/admin/listings'],
      ['PATCH', '/api/admin/listings/p1/status'],
      ['GET', '/api/admin/reports'],
      ['PATCH', '/api/admin/reports/r1/status'],
      ['GET', '/api/admin/enquiries'],
      ['POST', '/api/properties/p1/report'],
    ];

    for (const [method, path] of endpoints) {
      const res = await fetch(`${baseUrl}${path}`, { method });
      assert.equal(res.status, 401, `Expected 401 for ${method} ${path}`);
    }
  });

  await t.test('GET /admin serves 200 OK HTML', async () => {
    const res = await fetch(`${baseUrl}/admin`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('Admin Dashboard'));
  });
});
