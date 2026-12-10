const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../server/app');
const authService = require('../server/modules/auth/authService');
const sellerPropertyService = require('../server/modules/properties/sellerPropertyService');
const enquiryService = require('../server/modules/enquiries/enquiryService');
const adminService = require('../server/modules/admin/adminService');
const { isSupabaseConfigured } = require('../server/config/env');

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('Milestone 12 End-to-End RBAC, Error Handling & 18-Page Route tests', async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => server.close());

  await t.test('All 18+ LUXORA frontend page routes return HTTP 200', async () => {
    const routes = [
      '/',
      '/buyer-dashboard',
      '/seller-dashboard',
      '/admin',
      '/explore',
      '/property-details',
      '/add-property',
      '/edit-property',
      '/my-listings',
      '/favourites',
      '/compare',
      '/enquiries',
      '/notifications',
      '/profile',
      '/settings',
      '/about',
      '/contact',
      '/onboarding',
      '/reset-password',
    ];

    for (const route of routes) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 200, `Expected 200 for ${route}`);
    }
  });

  await t.test('Malformed JSON payload returns 400 ValidationError instead of 500', async () => {
    const res = await fetch(`${baseUrl}/api/ai/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error, 'ValidationError');
  });

  await t.test('Invalid UUID on GET /api/properties/:id returns 400 when Supabase is active', async () => {
    if (!isSupabaseConfigured()) return;
    const res = await fetch(`${baseUrl}/api/properties/not-a-valid-uuid`);
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error, 'ValidationError');
  });

  await t.test('Authenticated RBAC isolates Buyer, Seller, Admin, Deactivated, and Incomplete users', async (st) => {
    const profilesByToken = {
      'buyer-token': {
        user: { id: 'buyer-1', email: 'buyer@example.com' },
        profile: { id: 'buyer-1', email: 'buyer@example.com', role: 'buyer', profile_completed: true, is_active: true },
      },
      'seller-token': {
        user: { id: 'seller-1', email: 'seller@example.com' },
        profile: { id: 'seller-1', email: 'seller@example.com', role: 'seller', profile_completed: true, is_active: true },
      },
      'admin-token': {
        user: { id: 'admin-1', email: 'admin@example.com' },
        profile: { id: 'admin-1', email: 'admin@example.com', role: 'admin', profile_completed: true, is_active: true },
      },
      'incomplete-token': {
        user: { id: 'new-1', email: 'new@example.com' },
        profile: { id: 'new-1', email: 'new@example.com', role: 'buyer', profile_completed: false, is_active: true },
      },
      'disabled-token': {
        user: { id: 'bad-1', email: 'disabled@example.com' },
        profile: { id: 'bad-1', email: 'disabled@example.com', role: 'buyer', profile_completed: true, is_active: false },
      },
    };

    const verifyMock = st.mock.method(authService, 'verifyAccessToken', async (token) => {
      const entry = profilesByToken[token];
      if (!entry) {
        const err = new Error('Invalid token');
        err.statusCode = 401;
        throw err;
      }
      return entry.user;
    });

    const profileMock = st.mock.method(authService, 'getUserProfile', async (userId) => {
      const found = Object.values(profilesByToken).find((p) => p.user.id === userId);
      return { profile: found?.profile || null, profileTableReady: true };
    });

    const adminStatsMock = st.mock.method(adminService, 'getPlatformStats', async () => ({
      totalUsers: 3,
      activeListings: 5,
    }));

    const sellerCreateMock = st.mock.method(
      sellerPropertyService,
      'createSellerProperty',
      async (sellerId, payload) => ({ id: 'prop-new-1', seller_id: sellerId, ...payload })
    );
    const sellerUpdateMock = st.mock.method(
      sellerPropertyService,
      'updateSellerProperty',
      async (sellerId, id, payload) => ({ id, seller_id: sellerId, ...payload })
    );
    const sellerDeleteMock = st.mock.method(
      sellerPropertyService,
      'deleteSellerProperty',
      async (_sellerId, id) => ({ deleted: true, id })
    );
    const createEnquiryMock = st.mock.method(
      enquiryService,
      'createEnquiry',
      async ({ buyerProfile, payload }) => ({
        id: 'enq-1',
        buyer_id: buyerProfile.id,
        property_id: payload.propertyId,
        status: 'new',
      })
    );
    const updateEnquiryMock = st.mock.method(
      enquiryService,
      'updateEnquiryStatus',
      async ({ enquiryId, nextStatus, sellerReply }) => ({
        id: enquiryId,
        status: nextStatus,
        seller_reply: sellerReply,
      })
    );

    st.after(() => {
      verifyMock.mock.restore();
      profileMock.mock.restore();
      adminStatsMock.mock.restore();
      sellerCreateMock.mock.restore();
      sellerUpdateMock.mock.restore();
      sellerDeleteMock.mock.restore();
      createEnquiryMock.mock.restore();
      updateEnquiryMock.mock.restore();
    });

    // Deactivated account blocked with 403
    const disabledRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: 'Bearer disabled-token' },
    });
    assert.equal(disabledRes.status, 403);

    // Incomplete profile blocked with 403 ProfileIncompleteError
    const incRes = await fetch(`${baseUrl}/api/buyer/dashboard`, {
      headers: { Authorization: 'Bearer incomplete-token' },
    });
    assert.equal(incRes.status, 403);
    assert.equal((await incRes.json()).error, 'ProfileIncompleteError');

    // Buyer blocked from Seller & Admin endpoints
    const buyerToSeller = await fetch(`${baseUrl}/api/seller/listings`, {
      headers: { Authorization: 'Bearer buyer-token' },
    });
    assert.equal(buyerToSeller.status, 403);

    const buyerToAdmin = await fetch(`${baseUrl}/api/admin/stats`, {
      headers: { Authorization: 'Bearer buyer-token' },
    });
    assert.equal(buyerToAdmin.status, 403);

    // Seller blocked from Buyer & Admin endpoints
    const sellerToBuyer = await fetch(`${baseUrl}/api/buyer/dashboard`, {
      headers: { Authorization: 'Bearer seller-token' },
    });
    assert.equal(sellerToBuyer.status, 403);

    const sellerToEnquiry = await fetch(`${baseUrl}/api/enquiries`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer seller-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ propertyId: 'p1', message: 'Hello there' }),
    });
    assert.equal(sellerToEnquiry.status, 403);

    const sellerToAdmin = await fetch(`${baseUrl}/api/admin/users`, {
      headers: { Authorization: 'Bearer seller-token' },
    });
    assert.equal(sellerToAdmin.status, 403);

    // Admin allowed on /api/admin/stats
    const adminOk = await fetch(`${baseUrl}/api/admin/stats`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(adminOk.status, 200);
    assert.equal((await adminOk.json()).stats.totalUsers, 3);

    // Seller create, edit, delete flow
    const createRes = await fetch(`${baseUrl}/api/seller/listings`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer seller-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Luxury Penthouse' }),
    });
    assert.equal(createRes.status, 201);

    const editRes = await fetch(`${baseUrl}/api/seller/listings/prop-new-1`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer seller-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Updated Luxury Penthouse' }),
    });
    assert.equal(editRes.status, 200);

    const delRes = await fetch(`${baseUrl}/api/seller/listings/prop-new-1`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer seller-token' },
    });
    assert.equal(delRes.status, 200);

    // Buyer enquiry & Seller reply flow
    const enqRes = await fetch(`${baseUrl}/api/enquiries`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer buyer-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ propertyId: 'prop-1', message: 'Interested in visit' }),
    });
    assert.equal(enqRes.status, 201);

    const replyRes = await fetch(`${baseUrl}/api/enquiries/enq-1/status`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer seller-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: 'contacted', sellerReply: 'Available Sunday morning.' }),
    });
    assert.equal(replyRes.status, 200);
    assert.equal((await replyRes.json()).enquiry.seller_reply, 'Available Sunday morning.');
  });
});
