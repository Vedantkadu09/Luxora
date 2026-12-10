const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../server/app');
const aiService = require('../server/modules/ai/aiService');

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('Milestone 11 PropTech AI Integration tests', async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => server.close());

  await t.test('parseNaturalLanguageQuery parses Indian real-estate queries accurately', () => {
    const q1 = aiService.parseNaturalLanguageQuery(
      'Find a 2 BHK apartment in Nagpur under 50 lakh.'
    );
    assert.equal(q1.bhk, '2');
    assert.equal(q1.category, 'residential');
    assert.equal(q1.city, 'Nagpur');
    assert.equal(q1.maxBudget, '5000000');

    const q2 = aiService.parseNaturalLanguageQuery(
      'Commercial office in Pune for rent under 1.5 lakh'
    );
    assert.equal(q2.category, 'commercial');
    assert.equal(q2.type, 'rent');
    assert.equal(q2.city, 'Pune');
    assert.equal(q2.maxBudget, '150000');

    const q3 = aiService.parseNaturalLanguageQuery('3 bhk villa in Mumbai above 2 cr');
    assert.equal(q3.bhk, '3');
    assert.equal(q3.city, 'Mumbai');
    assert.equal(q3.minBudget, '20000000');
  });

  await t.test('computePriceInsights computes factual comparable stats and disclaimer', () => {
    const subject = {
      id: 'p-subj',
      listing_type: 'sale',
      category: 'residential',
      city: 'Nagpur',
      asking_price: 5000000,
      area_sqft: 1000, // 5000 / sqft
    };

    const comparables = [
      { id: 'c1', listing_type: 'sale', asking_price: 4000000, area_sqft: 1000 }, // 4000
      { id: 'c2', listing_type: 'sale', asking_price: 6000000, area_sqft: 1000 }, // 6000
    ];

    const insights = aiService.computePriceInsights(subject, comparables);
    assert.equal(insights.subjectPricePerSqft, 5000);
    assert.equal(insights.comparableCount, 2);
    assert.equal(insights.avgPricePerSqft, 5000);
    assert.equal(insights.minPricePerSqft, 4000);
    assert.equal(insights.maxPricePerSqft, 6000);
    assert.equal(insights.percentDiffFromAvg, 0);
    assert.ok(insights.disclaimer.includes('not a certified market valuation'));
  });

  await t.test('GET /api/ai/status reports readiness without exposing API keys', async () => {
    const res = await fetch(`${baseUrl}/api/ai/status`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(typeof body.aiConfigured, 'boolean');
    assert.equal('aiApiKey' in body, false);
  });

  await t.test('POST /api/ai/search parses query and rejects empty input', async () => {
    const badRes = await fetch(`${baseUrl}/api/ai/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'hi' }),
    });
    assert.equal(badRes.status, 400);

    const okRes = await fetch(`${baseUrl}/api/ai/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '2 BHK apartment in Nagpur under 50 lakh' }),
    });
    assert.equal(okRes.status, 200);
    const body = await okRes.json();
    assert.equal(body.extractedFilters.city, 'Nagpur');
    assert.equal(body.extractedFilters.bhk, '2');
    assert.equal(body.extractedFilters.maxBudget, '5000000');
  });

  await t.test('Protected AI endpoints enforce 401 authentication', async () => {
    const recRes = await fetch(`${baseUrl}/api/ai/recommendations`, { method: 'POST' });
    assert.equal(recRes.status, 401);

    const descRes = await fetch(`${baseUrl}/api/ai/description`, { method: 'POST' });
    assert.equal(descRes.status, 401);
  });

  await t.test('POST /api/ai/compare honestly returns 503 when AI_API_KEY is unset', async () => {
    if (!aiService.getSetupStatus().aiConfigured) {
      const res = await fetch(`${baseUrl}/api/ai/compare`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: ['p1', 'p2'] }),
      });
      assert.equal(res.status, 503);
      const body = await res.json();
      assert.equal(body.error, 'AIConfigRequired');
    }
  });
});
