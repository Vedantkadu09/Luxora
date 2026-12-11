const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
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

test('Priority 2 Production Hardening tests', async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => server.close());

  await t.test('X-Powered-By is disabled and Helmet CSP allows Supabase, Fonts, and blob previews', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');

    const csp = res.headers.get('content-security-policy') || '';
    assert.ok(csp.includes("script-src 'self'"), 'Expected strict script-src self');
    assert.ok(csp.includes('https://*.supabase.co'), 'Expected Supabase in CSP');
    assert.ok(csp.includes('https://fonts.googleapis.com'), 'Expected Google Fonts in CSP');
    assert.ok(csp.includes('blob:'), 'Expected blob: for image upload previews');
    assert.equal(
      csp.includes('upgrade-insecure-requests'),
      false,
      'Must not force HTTPS upgrade on local Docker HTTP'
    );
  });

  await t.test('Rate limit headers protect /api and stricter limits apply to /api/ai', async () => {
    const apiRes = await fetch(`${baseUrl}/api/health`);
    const apiLimit = Number(apiRes.headers.get('ratelimit-limit'));
    assert.ok(apiLimit >= 100, `Expected generous /api limit, got ${apiLimit}`);

    const aiRes = await fetch(`${baseUrl}/api/ai/status`);
    const aiLimit = Number(aiRes.headers.get('ratelimit-limit'));
    assert.ok(aiLimit > 0 && aiLimit < apiLimit, `Expected stricter /api/ai limit, got ${aiLimit}`);
  });

  await t.test('Compression gzips large responses when Accept-Encoding: gzip is sent', async () => {
    const res = await fetch(`${baseUrl}/vendor/supabase.js`, {
      headers: { 'Accept-Encoding': 'gzip' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-encoding'), 'gzip');
  });

  await t.test('Unknown page returns branded 404 HTML while unknown /api returns 404 JSON', async () => {
    const pageRes = await fetch(`${baseUrl}/this-page-does-not-exist`);
    assert.equal(pageRes.status, 404);
    const html = await pageRes.text();
    assert.ok(html.includes('This Residence Could Not Be Found'));

    const apiRes = await fetch(`${baseUrl}/api/this-endpoint-does-not-exist`);
    assert.equal(apiRes.status, 404);
    const json = await apiRes.json();
    assert.equal(json.error, 'NotFound');
  });

  await t.test('Static pages have no inline <script> tags (CSP script-src self compliant)', () => {
    for (const file of ['about.html', 'contact.html', 'reset-password.html', '404.html']) {
      const content = fs.readFileSync(path.resolve(__dirname, '..', 'public', file), 'utf8');
      assert.equal(/<script>\s*/i.test(content), false, `Inline script found in ${file}`);
      assert.ok(content.includes('/js/pages/staticPages.js'), `Missing staticPages.js in ${file}`);
    }
  });
});
