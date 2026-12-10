const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../server/app');
const propertyService = require('../server/modules/properties/propertyService');

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('Milestone 5 Property Exploration & Buyer Dashboard tests', async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => server.close());

  await t.test('parsePropertyFilters parses valid multi-criteria filters', () => {
    const parsed = propertyService.parsePropertyFilters({
      city: 'Nagpur',
      locality: 'Dharampeth',
      type: 'sale',
      category: 'residential',
      minBudget: '2500000',
      maxBudget: '5000000',
      minArea: '900',
      maxArea: '1800',
      bhk: '4+',
      furnishing: 'semi_furnished',
      sort: 'price_asc',
    });

    assert.equal(parsed.city, 'Nagpur');
    assert.equal(parsed.locality, 'Dharampeth');
    assert.equal(parsed.listingType, 'sale');
    assert.equal(parsed.category, 'residential');
    assert.equal(parsed.minBudget, 2500000);
    assert.equal(parsed.maxBudget, 5000000);
    assert.equal(parsed.minArea, 900);
    assert.equal(parsed.maxArea, 1800);
    assert.equal(parsed.bhk, 4);
    assert.equal(parsed.bhkMinOnly, true);
    assert.equal(parsed.furnishing, 'semi_furnished');
    assert.equal(parsed.sort, 'price_asc');
  });

  await t.test('parsePropertyFilters rejects invalid types, categories, and negative numbers', () => {
    assert.throws(
      () => propertyService.parsePropertyFilters({ type: 'auction' }),
      (err) => err.statusCode === 400
    );
    assert.throws(
      () => propertyService.parsePropertyFilters({ category: 'farmhouse' }),
      (err) => err.statusCode === 400
    );
    assert.throws(
      () => propertyService.parsePropertyFilters({ minBudget: '-100' }),
      (err) => err.statusCode === 400
    );
  });

  await t.test('GET /api/properties handles valid and invalid queries cleanly', async () => {
    const validRes = await fetch(`${baseUrl}/api/properties?city=Pune&type=sale`);
    assert.equal(validRes.status, 200);
    const validBody = await validRes.json();
    assert.ok(Array.isArray(validBody.items));
    assert.equal(typeof validBody.total, 'number');

    const invalidRes = await fetch(`${baseUrl}/api/properties?category=invalid_cat`);
    assert.equal(invalidRes.status, 400);
    const invalidBody = await invalidRes.json();
    assert.equal(invalidBody.error, 'ValidationError');
  });

  await t.test('Buyer dashboard and recently-viewed endpoints require authentication', async () => {
    const dashRes = await fetch(`${baseUrl}/api/buyer/dashboard`);
    assert.equal(dashRes.status, 401);

    const viewRes = await fetch(`${baseUrl}/api/properties/1234/view`, {
      method: 'POST',
    });
    assert.equal(viewRes.status, 401);
  });

  await t.test('GET /explore and GET /buyer-dashboard serve 200 OK HTML', async () => {
    for (const route of ['/explore', '/buyer-dashboard']) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 200, `Expected 200 for ${route}`);
    }
  });
});
