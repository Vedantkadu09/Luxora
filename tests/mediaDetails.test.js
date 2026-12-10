const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../server/app');
const mediaService = require('../server/modules/media/mediaService');

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('Milestone 7 Media Upload Validation & Property Details tests', async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => server.close());

  await t.test('validateImageFiles accepts valid JPEG/PNG/WebP images', () => {
    assert.doesNotThrow(() =>
      mediaService.validateImageFiles(
        [
          { originalname: 'living.jpg', mimetype: 'image/jpeg', size: 1024 * 500 },
          { originalname: 'facade.png', mimetype: 'image/png', size: 1024 * 800 },
          { originalname: 'pool.webp', mimetype: 'image/webp', size: 1024 * 300 },
        ],
        2
      )
    );
  });

  await t.test('validateImageFiles rejects empty, unsupported MIME, oversized, and >10 images', () => {
    assert.throws(
      () => mediaService.validateImageFiles([], 0),
      (err) => err.statusCode === 400
    );

    assert.throws(
      () =>
        mediaService.validateImageFiles(
          [{ originalname: 'brochure.pdf', mimetype: 'application/pdf', size: 1000 }],
          0
        ),
      (err) => err.statusCode === 400
    );

    assert.throws(
      () =>
        mediaService.validateImageFiles(
          [{ originalname: 'huge.jpg', mimetype: 'image/jpeg', size: 6 * 1024 * 1024 }],
          0
        ),
      (err) => err.statusCode === 400
    );

    assert.throws(
      () =>
        mediaService.validateImageFiles(
          [
            { originalname: 'extra1.jpg', mimetype: 'image/jpeg', size: 1024 },
            { originalname: 'extra2.jpg', mimetype: 'image/jpeg', size: 1024 },
          ],
          9
        ),
      (err) => err.statusCode === 400
    );
  });

  await t.test('Seller image endpoints reject unauthenticated requests with 401', async () => {
    const uploadRes = await fetch(`${baseUrl}/api/seller/listings/abc/images`, {
      method: 'POST',
    });
    assert.equal(uploadRes.status, 401);

    const primaryRes = await fetch(`${baseUrl}/api/seller/listings/abc/images/img1/primary`, {
      method: 'PATCH',
    });
    assert.equal(primaryRes.status, 401);

    const deleteRes = await fetch(`${baseUrl}/api/seller/listings/abc/images/img1`, {
      method: 'DELETE',
    });
    assert.equal(deleteRes.status, 401);
  });

  await t.test('GET /property-details serves 200 OK HTML with gallery shell', async () => {
    const res = await fetch(`${baseUrl}/property-details`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('gallery-main-img'));
    assert.ok(html.includes('Similar Properties'));
  });
});
