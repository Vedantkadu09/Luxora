const { supabasePublic, supabaseAdmin, requireSupabase } = require('../../config/supabase');

const VALID_LISTING_TYPES = ['sale', 'rent'];
const VALID_CATEGORIES = ['residential', 'commercial', 'plot_land'];
const VALID_FURNISHING = ['unfurnished', 'semi_furnished', 'fully_furnished'];
const VALID_SORTS = ['newest', 'price_asc', 'price_desc', 'area_desc'];

function parseOptionalNumber(value, fieldName) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return null;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    const err = new Error(`Invalid numeric filter for ${fieldName}.`);
    err.statusCode = 400;
    err.name = 'ValidationError';
    throw err;
  }
  return num;
}

/**
 * Validates and normalizes search & filter query parameters for property exploration.
 */
function parsePropertyFilters(query = {}) {
  const listingType = String(query.type || query.listingType || '').trim();
  const category = String(query.category || '').trim();
  const furnishing = String(query.furnishing || '').trim();
  const sort = String(query.sort || 'newest').trim();

  if (listingType && !VALID_LISTING_TYPES.includes(listingType)) {
    const err = new Error('Listing type must be "sale" or "rent".');
    err.statusCode = 400;
    err.name = 'ValidationError';
    throw err;
  }

  if (category && !VALID_CATEGORIES.includes(category)) {
    const err = new Error('Category must be "residential", "commercial", or "plot_land".');
    err.statusCode = 400;
    err.name = 'ValidationError';
    throw err;
  }

  if (furnishing && !VALID_FURNISHING.includes(furnishing)) {
    const err = new Error('Invalid furnishing status filter.');
    err.statusCode = 400;
    err.name = 'ValidationError';
    throw err;
  }

  const minBudget = parseOptionalNumber(query.minBudget, 'minBudget');
  const maxBudget = parseOptionalNumber(query.maxBudget, 'maxBudget');
  const minArea = parseOptionalNumber(query.minArea, 'minArea');
  const maxArea = parseOptionalNumber(query.maxArea, 'maxArea');
  const bhkRaw = String(query.bhk || '').trim();

  let bhk = null;
  let bhkMinOnly = false;
  if (bhkRaw) {
    if (bhkRaw === '4+') {
      bhk = 4;
      bhkMinOnly = true;
    } else {
      bhk = parseOptionalNumber(bhkRaw, 'bhk');
    }
  }

  const page = Math.max(1, Math.floor(parseOptionalNumber(query.page, 'page') || 1));
  const limit = Math.min(48, Math.max(1, Math.floor(parseOptionalNumber(query.limit, 'limit') || 12)));

  return {
    q: String(query.q || '').trim(),
    city: String(query.city || '').trim(),
    locality: String(query.locality || '').trim(),
    listingType: listingType || null,
    category: category || null,
    furnishing: furnishing || null,
    minBudget,
    maxBudget,
    minArea,
    maxArea,
    bhk,
    bhkMinOnly,
    sort: VALID_SORTS.includes(sort) ? sort : 'newest',
    page,
    limit,
  };
}

function getEffectivePrice(property) {
  if (!property) return 0;
  return property.listing_type === 'rent'
    ? Number(property.monthly_rent || 0)
    : Number(property.asking_price || 0);
}

function normalizePropertyRecord(row) {
  const images = Array.isArray(row.property_images)
    ? [...row.property_images].sort((a, b) => {
        if (a.is_primary && !b.is_primary) return -1;
        if (!a.is_primary && b.is_primary) return 1;
        return (a.display_order || 0) - (b.display_order || 0);
      })
    : [];

  return {
    ...row,
    images,
    primaryImage: images[0]?.image_url || '/assets/images/property-residential.jpg',
    effectivePrice: getEffectivePrice(row),
  };
}

function getReadClient() {
  return supabaseAdmin || supabasePublic;
}

/**
 * Lists active properties with full Buyer search & filter support.
 */
async function listActiveProperties(rawQuery = {}) {
  const filters = parsePropertyFilters(rawQuery);
  const db = getReadClient();

  if (!db) {
    return {
      items: [],
      total: 0,
      page: filters.page,
      limit: filters.limit,
      filters,
      supabaseReady: false,
    };
  }

  let query = db
    .from('properties')
    .select(
      `
      id, seller_id, title, listing_type, category,
      asking_price, monthly_rent, security_deposit,
      city, locality, pincode, full_address,
      area_sqft, bhk, bathrooms, furnishing_status,
      description, amenities, contact_info, rera_id,
      status, created_at, updated_at,
      property_images (id, image_url, display_order, is_primary),
      seller:profiles!properties_seller_id_fkey (id, full_name, city)
    `
    )
    .eq('status', 'active');

  if (filters.listingType) {
    query = query.eq('listing_type', filters.listingType);
  }
  if (filters.category) {
    query = query.eq('category', filters.category);
  }
  if (filters.furnishing) {
    query = query.eq('furnishing_status', filters.furnishing);
  }
  if (filters.city) {
    query = query.ilike('city', `%${filters.city}%`);
  }
  if (filters.locality) {
    query = query.ilike('locality', `%${filters.locality}%`);
  }
  if (filters.minArea !== null) {
    query = query.gte('area_sqft', filters.minArea);
  }
  if (filters.maxArea !== null) {
    query = query.lte('area_sqft', filters.maxArea);
  }
  if (filters.bhk !== null) {
    query = filters.bhkMinOnly
      ? query.gte('bhk', filters.bhk)
      : query.eq('bhk', filters.bhk);
  }
  if (filters.q) {
    const term = filters.q.replace(/[%_,]/g, ' ').trim();
    if (term) {
      query = query.or(
        `title.ilike.%${term}%,city.ilike.%${term}%,locality.ilike.%${term}%,description.ilike.%${term}%`
      );
    }
  }

  const { data, error } = await query.order('created_at', { ascending: false });

  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205') {
      return {
        items: [],
        total: 0,
        page: filters.page,
        limit: filters.limit,
        filters,
        supabaseReady: false,
      };
    }
    throw error;
  }

  let normalized = (data || []).map(normalizePropertyRecord);

  // Filter budget cleanly across sale asking_price vs rent monthly_rent
  if (filters.minBudget !== null) {
    normalized = normalized.filter((item) => item.effectivePrice >= filters.minBudget);
  }
  if (filters.maxBudget !== null) {
    normalized = normalized.filter((item) => item.effectivePrice <= filters.maxBudget);
  }

  // Sort
  if (filters.sort === 'price_asc') {
    normalized.sort((a, b) => a.effectivePrice - b.effectivePrice);
  } else if (filters.sort === 'price_desc') {
    normalized.sort((a, b) => b.effectivePrice - a.effectivePrice);
  } else if (filters.sort === 'area_desc') {
    normalized.sort((a, b) => (b.area_sqft || 0) - (a.area_sqft || 0));
  }

  const total = normalized.length;
  const start = (filters.page - 1) * filters.limit;
  const items = normalized.slice(start, start + filters.limit);

  return {
    items,
    total,
    page: filters.page,
    limit: filters.limit,
    filters,
    supabaseReady: true,
  };
}

/**
 * Fetches a single property by ID. Non-active listings are only visible to their owner or admin.
 */
async function getPropertyById(propertyId, viewerProfile = null) {
  const db = requireSupabase({ admin: Boolean(supabaseAdmin) });

  const { data, error } = await db
    .from('properties')
    .select(
      `
      *,
      property_images (id, storage_path, image_url, display_order, is_primary),
      seller:profiles!properties_seller_id_fkey (id, full_name, email, phone, city, avatar_url)
    `
    )
    .eq('id', propertyId)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    const err = new Error('Property listing not found.');
    err.statusCode = 404;
    err.name = 'NotFoundError';
    throw err;
  }

  const canViewInactive =
    viewerProfile &&
    (viewerProfile.role === 'admin' || viewerProfile.id === data.seller_id);

  if (data.status !== 'active' && !canViewInactive) {
    const err = new Error('Property listing is not available.');
    err.statusCode = 404;
    err.name = 'NotFoundError';
    throw err;
  }

  return normalizePropertyRecord(data);
}

/**
 * Finds up to 3 active properties similar in category or city.
 */
async function getSimilarProperties(property, limit = 3) {
  const db = getReadClient();
  if (!db || !property) return [];

  const { data, error } = await db
    .from('properties')
    .select(
      `
      id, seller_id, title, listing_type, category,
      asking_price, monthly_rent, city, locality,
      area_sqft, bhk, bathrooms, furnishing_status, status,
      property_images (id, image_url, display_order, is_primary)
    `
    )
    .eq('status', 'active')
    .eq('category', property.category)
    .neq('id', property.id)
    .order('created_at', { ascending: false })
    .limit(limit * 2);

  if (error || !data) return [];

  const sorted = [...data].sort((a, b) => {
    const aSameCity = a.city?.toLowerCase() === property.city?.toLowerCase() ? 0 : 1;
    const bSameCity = b.city?.toLowerCase() === property.city?.toLowerCase() ? 0 : 1;
    return aSameCity - bSameCity;
  });

  return sorted.slice(0, limit).map(normalizePropertyRecord);
}

/**
 * Records a recently viewed property for an authenticated user.
 */
async function recordRecentlyViewed(userId, propertyId) {
  const db = requireSupabase({ admin: true });
  const { error } = await db.from('recently_viewed').upsert(
    {
      user_id: userId,
      property_id: propertyId,
      viewed_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,property_id' }
  );

  if (error && error.code !== '42P01' && error.code !== 'PGRST205') {
    throw error;
  }
}

/**
 * Aggregates Buyer Dashboard data: recommended, recently viewed, saved properties, and enquiries.
 */
async function getBuyerDashboardData(buyerProfile) {
  const db = requireSupabase({ admin: true });
  const buyerId = buyerProfile.id;

  const [recommendedRes, savedRes, recentRes, enquiriesRes] = await Promise.all([
    listActiveProperties({
      city: buyerProfile.city || '',
      limit: 6,
    }),
    db
      .from('favourites')
      .select(
        `
        id, created_at,
        property:properties (
          id, title, listing_type, category, asking_price, monthly_rent,
          city, locality, area_sqft, bhk, furnishing_status, status,
          property_images (id, image_url, display_order, is_primary)
        )
      `
      )
      .eq('buyer_id', buyerId)
      .order('created_at', { ascending: false })
      .limit(6),
    db
      .from('recently_viewed')
      .select(
        `
        viewed_at,
        property:properties (
          id, title, listing_type, category, asking_price, monthly_rent,
          city, locality, area_sqft, bhk, furnishing_status, status,
          property_images (id, image_url, display_order, is_primary)
        )
      `
      )
      .eq('user_id', buyerId)
      .order('viewed_at', { ascending: false })
      .limit(6),
    db
      .from('enquiries')
      .select(
        `
        id, message, status, seller_reply, replied_at, created_at, updated_at,
        property:properties (id, title, city, locality, listing_type, asking_price, monthly_rent)
      `
      )
      .eq('buyer_id', buyerId)
      .order('created_at', { ascending: false })
      .limit(6),
  ]);

  let recommended = recommendedRes.items;
  if (recommended.length === 0 && buyerProfile.city) {
    const fallback = await listActiveProperties({ limit: 6 });
    recommended = fallback.items;
  }

  const savedProperties = (savedRes.data || [])
    .filter((row) => row.property && row.property.status === 'active')
    .map((row) => normalizePropertyRecord(row.property));

  const recentlyViewed = (recentRes.data || [])
    .filter((row) => row.property && row.property.status === 'active')
    .map((row) => ({
      ...normalizePropertyRecord(row.property),
      viewedAt: row.viewed_at,
    }));

  const enquiries = enquiriesRes.data || [];

  return {
    profile: buyerProfile,
    recommended,
    savedProperties,
    recentlyViewed,
    enquiries,
    stats: {
      savedCount: savedProperties.length,
      recentlyViewedCount: recentlyViewed.length,
      enquiriesCount: enquiries.length,
      recommendedCount: recommended.length,
    },
  };
}

module.exports = {
  VALID_LISTING_TYPES,
  VALID_CATEGORIES,
  VALID_FURNISHING,
  parsePropertyFilters,
  normalizePropertyRecord,
  listActiveProperties,
  getPropertyById,
  getSimilarProperties,
  recordRecentlyViewed,
  getBuyerDashboardData,
};
