const { requireSupabase, supabaseAdmin, supabasePublic } = require('../../config/supabase');
const { normalizePropertyRecord } = require('../properties/propertyService');

const MAX_COMPARE_PROPERTIES = 4;

function favError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.name = statusCode === 404 ? 'NotFoundError' : 'ValidationError';
  return err;
}

async function listBuyerFavourites(buyerId) {
  const db = requireSupabase({ admin: true });

  const { data, error } = await db
    .from('favourites')
    .select(
      `
      id, property_id, created_at,
      property:properties (
        id, seller_id, title, listing_type, category,
        asking_price, monthly_rent, security_deposit,
        city, locality, pincode, area_sqft, bhk, bathrooms,
        furnishing_status, amenities, status, created_at,
        property_images (id, image_url, display_order, is_primary)
      )
    `
    )
    .eq('buyer_id', buyerId)
    .order('created_at', { ascending: false });

  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205') {
      return { items: [], propertyIds: [] };
    }
    throw error;
  }

  const items = (data || [])
    .filter((row) => row.property && row.property.status === 'active')
    .map((row) => ({
      favouriteId: row.id,
      savedAt: row.created_at,
      ...normalizePropertyRecord(row.property),
    }));

  return {
    items,
    propertyIds: items.map((item) => item.id),
  };
}

async function addBuyerFavourite(buyerId, propertyId) {
  if (!propertyId || typeof propertyId !== 'string') {
    throw favError('Property ID is required.');
  }

  const db = requireSupabase({ admin: true });

  const { data: prop, error: propError } = await db
    .from('properties')
    .select('id, status')
    .eq('id', propertyId)
    .maybeSingle();

  if (propError) throw propError;
  if (!prop || prop.status !== 'active') {
    throw favError('Active property listing not found.', 404);
  }

  const { data, error } = await db
    .from('favourites')
    .upsert(
      {
        buyer_id: buyerId,
        property_id: propertyId,
      },
      { onConflict: 'buyer_id,property_id' }
    )
    .select('id, buyer_id, property_id, created_at')
    .single();

  if (error) throw error;
  return data;
}

async function removeBuyerFavourite(buyerId, propertyId) {
  if (!propertyId || typeof propertyId !== 'string') {
    throw favError('Property ID is required.');
  }

  const db = requireSupabase({ admin: true });
  const { error } = await db
    .from('favourites')
    .delete()
    .eq('buyer_id', buyerId)
    .eq('property_id', propertyId);

  if (error) throw error;
  return { removed: true, propertyId };
}

/**
 * Parses and validates comma-separated property IDs for comparison.
 */
function parseCompareIds(rawIds) {
  const list = Array.isArray(rawIds)
    ? rawIds
    : String(rawIds || '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean);

  const unique = [...new Set(list)];
  if (unique.length === 0) {
    throw favError('Select at least 1 property ID to compare.');
  }
  if (unique.length > MAX_COMPARE_PROPERTIES) {
    throw favError(`You can compare at most ${MAX_COMPARE_PROPERTIES} properties at once.`);
  }
  return unique;
}

/**
 * Enriches properties with price-per-sq.ft and comparison highlights.
 */
function buildComparisonSummary(properties) {
  const enriched = properties.map((prop) => {
    const area = Number(prop.area_sqft || 0);
    const effectivePrice =
      prop.listing_type === 'rent'
        ? Number(prop.monthly_rent || 0)
        : Number(prop.asking_price || 0);
    const pricePerSqft = area > 0 && effectivePrice > 0 ? Math.round(effectivePrice / area) : null;

    return {
      ...prop,
      effectivePrice,
      pricePerSqft,
    };
  });

  let bestValueId = null;
  let largestAreaId = null;

  const withPpsf = enriched.filter((p) => p.pricePerSqft !== null);
  if (withPpsf.length > 0) {
    bestValueId = withPpsf.reduce((best, curr) =>
      curr.pricePerSqft < best.pricePerSqft ? curr : best
    ).id;
  }

  if (enriched.length > 0) {
    largestAreaId = enriched.reduce((max, curr) =>
      (curr.area_sqft || 0) > (max.area_sqft || 0) ? curr : max
    ).id;
  }

  return {
    items: enriched,
    highlights: {
      bestValueId,
      largestAreaId,
    },
  };
}

async function getPropertiesForComparison(rawIds) {
  const ids = parseCompareIds(rawIds);
  const db = supabaseAdmin || supabasePublic;

  if (!db) {
    return buildComparisonSummary([]);
  }

  const { data, error } = await db
    .from('properties')
    .select(
      `
      id, seller_id, title, listing_type, category,
      asking_price, monthly_rent, security_deposit,
      city, locality, pincode, area_sqft, bhk, bathrooms,
      furnishing_status, amenities, rera_id, status,
      property_images (id, image_url, display_order, is_primary)
    `
    )
    .in('id', ids)
    .eq('status', 'active');

  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205') {
      return buildComparisonSummary([]);
    }
    throw error;
  }

  // Preserve requested selection order
  const byId = new Map((data || []).map((row) => [row.id, normalizePropertyRecord(row)]));
  const ordered = ids.map((id) => byId.get(id)).filter(Boolean);

  return buildComparisonSummary(ordered);
}

module.exports = {
  MAX_COMPARE_PROPERTIES,
  listBuyerFavourites,
  addBuyerFavourite,
  removeBuyerFavourite,
  parseCompareIds,
  buildComparisonSummary,
  getPropertiesForComparison,
};
