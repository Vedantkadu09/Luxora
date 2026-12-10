const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../server/app');

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('Milestone 3 Auth & Config API tests', async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => server.close());

  await t.test('GET /api/health returns ok status', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'LUXORA API');
    assert.equal(typeof body.supabaseConfigured, 'boolean');
  });

  await t.test('GET /api/config never exposes server secrets', async () => {
    const res = await fetch(`${baseUrl}/api/config`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.appName, 'LUXORA');
    assert.equal('supabaseServiceRoleKey' in body, false);
    assert.equal('aiApiKey' in body, false);
  });

  await t.test('GET /api/auth/me rejects missing Bearer token with 401', async () => {
    const res = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.error, 'UnauthorizedError');
  });

  await t.test('GET /api/auth/me rejects malformed Authorization header with 401', async () => {
    const res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: 'Basic abc123' },
    });
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.error, 'UnauthorizedError');
  });

  await t.test('GET /vendor/supabase.js serves local Supabase UMD bundle', async () => {
    const res = await fetch(`${baseUrl}/vendor/supabase.js`);
    assert.equal(res.status, 200);
    const contentType = res.headers.get('content-type') || '';
    assert.ok(contentType.includes('javascript'));
  });

  await t.test('GET /reset-password serves password recovery page', async () => {
    const res = await fetch(`${baseUrl}/reset-password`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('Set New Password'));
  });

  await t.test('Homepage includes Continue with Google button and keeps Sign In modal hidden on load', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('id="auth-google-btn"'));
    assert.ok(html.includes('Continue with Google'));
    assert.ok(html.includes('class="auth-overlay is-hidden"'));
  });
});
