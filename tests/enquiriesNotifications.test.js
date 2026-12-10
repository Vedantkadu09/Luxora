const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../server/app');
const enquiryService = require('../server/modules/enquiries/enquiryService');

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('Milestone 9 Enquiries & Notifications tests', async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => server.close());

  await t.test('validateEnquiryPayload accepts valid payload and rejects short/missing fields', () => {
    const valid = enquiryService.validateEnquiryPayload({
      propertyId: 'prop-123',
      message: 'Interested in scheduling a visit this weekend.',
      contactPhone: '+91 9876543210',
    });
    assert.equal(valid.propertyId, 'prop-123');

    assert.throws(
      () => enquiryService.validateEnquiryPayload({ propertyId: '', message: 'Hello there' }),
      (err) => err.statusCode === 400
    );

    assert.throws(
      () => enquiryService.validateEnquiryPayload({ propertyId: 'prop-1', message: 'Hi' }),
      (err) => err.statusCode === 400
    );

    assert.throws(
      () =>
        enquiryService.validateEnquiryPayload({
          propertyId: 'prop-1',
          message: 'Valid enquiry message.',
          contactPhone: 'bad@@phone',
        }),
      (err) => err.statusCode === 400
    );
  });

  await t.test('validateEnquiryStatus allows valid statuses and rejects invalid ones', () => {
    for (const s of ['new', 'contacted', 'in_progress', 'closed']) {
      assert.equal(enquiryService.validateEnquiryStatus(s), s);
    }

    assert.throws(
      () => enquiryService.validateEnquiryStatus('archived'),
      (err) => err.statusCode === 400
    );
  });

  await t.test('validateSellerReply accepts valid reply and rejects >1500 chars', () => {
    assert.equal(
      enquiryService.validateSellerReply('  Visit scheduled for Saturday at 4 PM.  '),
      'Visit scheduled for Saturday at 4 PM.'
    );
    assert.throws(
      () => enquiryService.validateSellerReply('x'.repeat(1501)),
      (err) => err.statusCode === 400
    );
  });

  await t.test('Enquiry and Notification APIs reject unauthenticated requests with 401', async () => {
    const endpoints = [
      ['GET', '/api/enquiries'],
      ['POST', '/api/enquiries'],
      ['PATCH', '/api/enquiries/enq-1/status'],
      ['GET', '/api/notifications'],
      ['PATCH', '/api/notifications/read-all'],
      ['PATCH', '/api/notifications/n1/read'],
    ];

    for (const [method, path] of endpoints) {
      const res = await fetch(`${baseUrl}${path}`, { method });
      assert.equal(res.status, 401, `Expected 401 for ${method} ${path}`);
    }
  });

  await t.test('GET /enquiries and GET /notifications serve 200 OK HTML', async () => {
    for (const route of ['/enquiries', '/notifications']) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 200, `Expected 200 for ${route}`);
    }
  });
});
