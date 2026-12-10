const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../server/app');
const sellerPropertyService = require('../server/modules/properties/sellerPropertyService');

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('Milestone 6 Seller Listing Validation & Security tests', async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => server.close());

  await t.test('validatePropertyPayload validates sale residential listing cleanly', () => {
    const clean = sellerPropertyService.validatePropertyPayload({
      title: 'Luxury 3 BHK Corner Apartment',
      listingType: 'sale',
      category: 'residential',
      askingPrice: 8500000,
      city: 'Nagpur',
      locality: 'Civil Lines',
      pincode: '440001',
      fullAddress: 'Plot 14, Residency Road, Civil Lines',
      areaSqft: 1650,
      bhk: 3,
      bathrooms: 3,
      furnishingStatus: 'semi_furnished',
      description: 'Spacious corner residence with natural cross ventilation and covered parking.',
      amenities: ['Parking', '24x7 Security'],
      contactInfo: '+91 98765 43210',
    });

    assert.equal(clean.listing_type, 'sale');
    assert.equal(clean.asking_price, 8500000);
    assert.equal(clean.monthly_rent, null);
    assert.equal(clean.bhk, 3);
    assert.equal(clean.rera_id, null);
  });

  await t.test('validatePropertyPayload forces bhk=0 for commercial/plot_land and validates rent', () => {
    const clean = sellerPropertyService.validatePropertyPayload({
      title: 'Prime Executive Commercial Office',
      listingType: 'rent',
      category: 'commercial',
      monthlyRent: 95000,
      securityDeposit: 300000,
      city: 'Pune',
      locality: 'Baner',
      pincode: '411045',
      fullAddress: 'Level 4, Business Crest, Baner Road',
      areaSqft: 2400,
      bhk: 5, // should be forced to 0 for commercial
      bathrooms: 2,
      furnishingStatus: 'fully_furnished',
      description: 'Modern plug-and-play commercial office floor with high-speed elevators.',
      amenities: 'Elevator, Power Backup',
      contactInfo: 'seller@example.com',
    });

    assert.equal(clean.listing_type, 'rent');
    assert.equal(clean.monthly_rent, 95000);
    assert.equal(clean.security_deposit, 300000);
    assert.equal(clean.bhk, 0);
    assert.deepEqual(clean.amenities, ['Elevator', 'Power Backup']);
  });

  await t.test('validatePropertyPayload rejects invalid inputs (missing price, short description, bad area)', () => {
    assert.throws(
      () =>
        sellerPropertyService.validatePropertyPayload({
          title: 'Valid Listing Title Here',
          listingType: 'sale',
          category: 'residential',
          city: 'Pune',
          locality: 'Baner',
          pincode: '411045',
          fullAddress: 'Some Full Address Here',
          areaSqft: 1200,
          bhk: 2,
          furnishingStatus: 'unfurnished',
          description: 'A long enough description for this test listing.',
          contactInfo: '9999999999',
        }),
      (err) => err.statusCode === 400 && /Asking price/i.test(err.message)
    );

    assert.throws(
      () =>
        sellerPropertyService.validatePropertyPayload({
          title: 'Valid Listing Title Here',
          listingType: 'rent',
          category: 'residential',
          monthlyRent: 25000,
          city: 'Pune',
          locality: 'Baner',
          pincode: '411045',
          fullAddress: 'Some Full Address Here',
          areaSqft: -10,
          bhk: 2,
          furnishingStatus: 'unfurnished',
          description: 'A long enough description for this test listing.',
          contactInfo: '9999999999',
        }),
      (err) => err.statusCode === 400
    );
  });

  await t.test('assertPropertyOwnership rejects access by a different seller with 403', async () => {
    const mockDb = {
      from() {
        return {
          select() {
            return this;
          },
          eq() {
            return this;
          },
          async maybeSingle() {
            return {
              data: { id: 'prop-1', seller_id: 'seller-owner-1' },
              error: null,
            };
          },
        };
      },
    };

    await assert.rejects(
      () => sellerPropertyService.assertPropertyOwnership(mockDb, 'prop-1', 'other-seller-2'),
      (err) => err.statusCode === 403 && err.name === 'ForbiddenError'
    );
  });

  await t.test('Seller API routes reject unauthenticated requests with 401', async () => {
    const endpoints = [
      ['GET', '/api/seller/dashboard'],
      ['GET', '/api/seller/listings'],
      ['POST', '/api/seller/listings'],
      ['PUT', '/api/seller/listings/abc'],
      ['PATCH', '/api/seller/listings/abc/status'],
      ['DELETE', '/api/seller/listings/abc'],
    ];

    for (const [method, path] of endpoints) {
      const res = await fetch(`${baseUrl}${path}`, { method });
      assert.equal(res.status, 401, `Expected 401 for ${method} ${path}`);
    }
  });

  await t.test('Seller HTML pages serve 200 OK', async () => {
    for (const route of ['/seller-dashboard', '/add-property', '/edit-property', '/my-listings']) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 200, `Expected 200 for ${route}`);
    }
  });
});
