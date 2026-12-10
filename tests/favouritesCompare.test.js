const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../server/app');
const favouriteService = require('../server/modules/favourites/favouriteService');

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('Milestone 8 Favourites & Property Comparison tests', async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => server.close());

  await t.test('parseCompareIds deduplicates and enforces 1..4 limit', () => {
    const ids = favouriteService.parseCompareIds('id-1, id-2, id-1, id-3');
    assert.deepEqual(ids, ['id-1', 'id-2', 'id-3']);

    assert.throws(
      () => favouriteService.parseCompareIds(''),
      (err) => err.statusCode === 400
    );

    assert.throws(
      () => favouriteService.parseCompareIds('a,b,c,d,e'),
      (err) => err.statusCode === 400
    );
  });

  await t.test('buildComparisonSummary calculates pricePerSqft and highlights', () => {
    const summary = favouriteService.buildComparisonSummary([
      { id: 'p1', listing_type: 'sale', asking_price: 5000000, area_sqft: 1000 }, // 5000/sqft
      { id: 'p2', listing_type: 'sale', asking_price: 8000000, area_sqft: 2000 }, // 4000/sqft (best value + largest)
    ]);

    assert.equal(summary.items[0].pricePerSqft, 5000);
    assert.equal(summary.items[1].pricePerSqft, 4000);
    assert.equal(summary.highlights.bestValueId, 'p2');
    assert.equal(summary.highlights.largestAreaId, 'p2');
  });

  await t.test('GET /api/properties/compare validates query params and responds cleanly', async () => {
    const emptyRes = await fetch(`${baseUrl}/api/properties/compare`);
    assert.equal(emptyRes.status, 400);

    const tooManyRes = await fetch(`${baseUrl}/api/properties/compare?ids=1,2,3,4,5`);
    assert.equal(tooManyRes.status, 400);

    const validRes = await fetch(
      `${baseUrl}/api/properties/compare?ids=00000000-0000-4000-8000-000000000001,00000000-0000-4000-8000-000000000002`
    );
    assert.equal(validRes.status, 200);
    const body = await validRes.json();
    assert.ok(Array.isArray(body.items));
    assert.ok('highlights' in body);
  });

  await t.test('Favourites endpoints reject unauthenticated requests with 401', async () => {
    const getRes = await fetch(`${baseUrl}/api/favourites`);
    assert.equal(getRes.status, 401);

    const postRes = await fetch(`${baseUrl}/api/favourites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ propertyId: 'p1' }),
    });
    assert.equal(postRes.status, 401);

    const delRes = await fetch(`${baseUrl}/api/favourites/p1`, { method: 'DELETE' });
    assert.equal(delRes.status, 401);
  });

  await t.test('GET /favourites and GET /compare serve 200 OK HTML', async () => {
    for (const route of ['/favourites', '/compare']) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 200, `Expected 200 for ${route}`);
    }
  });
});
