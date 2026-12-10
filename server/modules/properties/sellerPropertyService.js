const { env } = require('../../config/env');
const { requireSupabase } = require('../../config/supabase');
const {
  VALID_LISTING_TYPES,
  VALID_CATEGORIES,
  VALID_FURNISHING,
  normalizePropertyRecord,
} = require('./propertyService');

const SELLER_ALLOWED_STATUSES = ['active', 'inactive', 'sold_rented'];

function validationError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.name = statusCode === 403 ? 'ForbiddenError' : statusCode === 404 ? 'NotFoundError' : 'ValidationError';
  return err;
}

function toPositiveNumber(value, fieldLabel, { required = false, allowZero = false } = {}) {
  if (value === undefined || value === null || String(value).trim() === '') {
    if (required) {
      throw validationError(`${fieldLabel} is required.`);
    }
    return null;
  }

  const num = Number(value);
  if (!Number.isFinite(num) || (allowZero ? num < 0 : num <= 0)) {
    throw validationError(`${fieldLabel} must be a valid ${allowZero ? 'non-negative' : 'positive'} number.`);
  }
  return num;
}

function normalizeAmenities(raw) {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean).slice(0, 30);
  }
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 30);
  }
  return [];
}

/**
 * Validates all Seller property listing form inputs cleanly.
 */
function validatePropertyPayload(payload = {}) {
  const title = String(payload.title || '').trim();
  const listingType = String(payload.listingType ?? payload.listing_type ?? '').trim();
  const category = String(payload.category || '').trim();
  const city = String(payload.city || '').trim();
  const locality = String(payload.locality || '').trim();
  const pincode = String(payload.pincode || '').trim();
  const fullAddress = String(payload.fullAddress ?? payload.full_address ?? '').trim();
  const furnishingStatus = String(payload.furnishingStatus ?? payload.furnishing_status ?? '').trim();
  const description = String(payload.description || '').trim();
  const contactInfo = String(payload.contactInfo ?? payload.contact_info ?? '').trim();
  const reraId = String(payload.reraId ?? payload.rera_id ?? '').trim();

  if (title.length < 5 || title.length > 140) {
    throw validationError('Listing title must be between 5 and 140 characters.');
  }
  if (!VALID_LISTING_TYPES.includes(listingType)) {
    throw validationError('Listing type must be "sale" or "rent".');
  }
  if (!VALID_CATEGORIES.includes(category)) {
    throw validationError('Property category must be "residential", "commercial", or "plot_land".');
  }

  let askingPrice = null;
  let monthlyRent = null;
  let securityDeposit = null;

  if (listingType === 'sale') {
    askingPrice = toPositiveNumber(payload.askingPrice ?? payload.asking_price, 'Asking price', {
      required: true,
    });
  } else {
    monthlyRent = toPositiveNumber(payload.monthlyRent ?? payload.monthly_rent, 'Monthly rent', {
      required: true,
    });
    securityDeposit = toPositiveNumber(
      payload.securityDeposit ?? payload.security_deposit,
      'Security deposit',
      { required: false, allowZero: true }
    );
  }

  if (city.length < 2 || city.length > 80) {
    throw validationError('City must be between 2 and 80 characters.');
  }
  if (locality.length < 2 || locality.length > 100) {
    throw validationError('Locality must be between 2 and 100 characters.');
  }
  if (!/^[A-Za-z0-9\s-]{4,10}$/.test(pincode)) {
    throw validationError('Please enter a valid pincode.');
  }
  if (fullAddress.length < 5 || fullAddress.length > 300) {
    throw validationError('Full address must be between 5 and 300 characters.');
  }

  const areaSqft = Math.round(
    toPositiveNumber(payload.areaSqft ?? payload.area_sqft, 'Area (sq. ft.)', { required: true })
  );

  let bhk = 0;
  if (category === 'residential') {
    bhk = Math.round(
      toPositiveNumber(payload.bhk ?? 0, 'BHK', { required: true, allowZero: true })
    );
  }

  const bathrooms = Math.round(
    toPositiveNumber(payload.bathrooms ?? 0, 'Bathrooms', { required: false, allowZero: true }) ?? 0
  );

  if (!VALID_FURNISHING.includes(furnishingStatus)) {
    throw validationError('Please select a valid furnishing status.');
  }
  if (description.length < 20 || description.length > 4000) {
    throw validationError('Property description must be between 20 and 4000 characters.');
  }
  if (contactInfo.length < 5 || contactInfo.length > 150) {
    throw validationError('Available contact information is required.');
  }

  return {
    title,
    listing_type: listingType,
    category,
    asking_price: askingPrice,
    monthly_rent: monthlyRent,
    security_deposit: securityDeposit,
    city,
    locality,
    pincode,
    full_address: fullAddress,
    area_sqft: areaSqft,
    bhk,
    bathrooms,
    furnishing_status: furnishingStatus,
    description,
    amenities: normalizeAmenities(payload.amenities),
    contact_info: contactInfo,
    rera_id: reraId || null,
  };
}

/**
 * Ensures the property exists and is owned by sellerId.
 */
async function assertPropertyOwnership(db, propertyId, sellerId) {
  const { data, error } = await db
    .from('properties')
    .select(
      `
      *,
      property_images (id, storage_path, image_url, display_order, is_primary)
    `
    )
    .eq('id', propertyId)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw validationError('Property listing not found.', 404);
  }
  if (data.seller_id !== sellerId) {
    throw validationError('You are only allowed to manage your own property listings.', 403);
  }

  return data;
}

async function listSellerProperties(sellerId, statusFilter = 'all') {
  const db = requireSupabase({ admin: true });

  let query = db
    .from('properties')
    .select(
      `
      *,
      property_images (id, storage_path, image_url, display_order, is_primary)
    `
    )
    .eq('seller_id', sellerId)
    .order('created_at', { ascending: false });

  if (statusFilter && statusFilter !== 'all') {
    query = query.eq('status', statusFilter);
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data || []).map(normalizePropertyRecord);
}

async function getSellerProperty(sellerId, propertyId) {
  const db = requireSupabase({ admin: true });
  const owned = await assertPropertyOwnership(db, propertyId, sellerId);
  return normalizePropertyRecord(owned);
}

async function createSellerProperty(sellerId, payload) {
  const validated = validatePropertyPayload(payload);
  const db = requireSupabase({ admin: true });

  const { data, error } = await db
    .from('properties')
    .insert({
      ...validated,
      seller_id: sellerId,
      status: 'active',
    })
    .select('*')
    .single();

  if (error) throw error;

  return normalizePropertyRecord({ ...data, property_images: [] });
}

async function updateSellerProperty(sellerId, propertyId, payload) {
  const db = requireSupabase({ admin: true });
  await assertPropertyOwnership(db, propertyId, sellerId);

  const validated = validatePropertyPayload(payload);
  const { data, error } = await db
    .from('properties')
    .update(validated)
    .eq('id', propertyId)
    .eq('seller_id', sellerId)
    .select(
      `
      *,
      property_images (id, storage_path, image_url, display_order, is_primary)
    `
    )
    .single();

  if (error) throw error;
  return normalizePropertyRecord(data);
}

async function updateSellerPropertyStatus(sellerId, propertyId, nextStatus) {
  if (!SELLER_ALLOWED_STATUSES.includes(nextStatus)) {
    throw validationError(
      `Invalid status. Sellers can set status to: ${SELLER_ALLOWED_STATUSES.join(', ')}.`
    );
  }

  const db = requireSupabase({ admin: true });
  await assertPropertyOwnership(db, propertyId, sellerId);

  const { data, error } = await db
    .from('properties')
    .update({ status: nextStatus })
    .eq('id', propertyId)
    .eq('seller_id', sellerId)
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

async function deleteSellerProperty(sellerId, propertyId) {
  const db = requireSupabase({ admin: true });
  const existing = await assertPropertyOwnership(db, propertyId, sellerId);

  const storagePaths = (existing.property_images || [])
    .map((img) => img.storage_path)
    .filter(Boolean);
  if (storagePaths.length > 0) {
    await db.storage.from(env.propertyBucket).remove(storagePaths);
  }

  const { error } = await db
    .from('properties')
    .delete()
    .eq('id', propertyId)
    .eq('seller_id', sellerId);

  if (error) throw error;
  return { deleted: true, id: propertyId };
}

async function getSellerDashboard(sellerProfile) {
  const db = requireSupabase({ admin: true });
  const sellerId = sellerProfile.id;

  const [listingsRes, enquiriesRes] = await Promise.all([
    listSellerProperties(sellerId, 'all'),
    db
      .from('enquiries')
      .select(
        `
        id, message, contact_phone, status, created_at,
        property:properties (id, title, city, locality),
        buyer:profiles!enquiries_buyer_id_fkey (id, full_name, email, phone)
      `
      )
      .eq('seller_id', sellerId)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  const listings = listingsRes || [];
  const enquiries = enquiriesRes.data || [];

  const stats = {
    totalListings: listings.length,
    activeListings: listings.filter((l) => l.status === 'active').length,
    pendingListings: listings.filter((l) => l.status === 'pending').length,
    soldRentedListings: listings.filter((l) => l.status === 'sold_rented').length,
    inactiveListings: listings.filter((l) => l.status === 'inactive').length,
    totalEnquiries: enquiries.length,
  };

  return {
    profile: sellerProfile,
    stats,
    recentListings: listings.slice(0, 6),
    recentEnquiries: enquiries.slice(0, 6),
  };
}

module.exports = {
  SELLER_ALLOWED_STATUSES,
  validatePropertyPayload,
  assertPropertyOwnership,
  listSellerProperties,
  getSellerProperty,
  createSellerProperty,
  updateSellerProperty,
  updateSellerPropertyStatus,
  deleteSellerProperty,
  getSellerDashboard,
};
