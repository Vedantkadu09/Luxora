const { env, isAiConfigured } = require('../../config/env');
const { requireSupabase, supabaseAdmin, supabasePublic } = require('../../config/supabase');
const { listActiveProperties, getPropertyById } = require('../properties/propertyService');
const { getPropertiesForComparison } = require('../favourites/favouriteService');

const SETUP_GUIDANCE =
  'AI service is not configured yet. Add AI_API_KEY=<your-gemini-api-key> to your local .env file and restart the server.';

function aiError(message, statusCode = 400, name = 'ValidationError') {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.name = name;
  return err;
}

function getSetupStatus() {
  return {
    aiConfigured: isAiConfigured(),
    aiProvider: env.aiProvider,
    aiModel: env.aiModel,
    setupGuidance: isAiConfigured() ? null : SETUP_GUIDANCE,
  };
}

/**
 * Calls the configured Gemini REST API strictly from the backend.
 */
async function callGemini(prompt, { jsonMode = false } = {}) {
  if (!isAiConfigured()) {
    throw aiError(SETUP_GUIDANCE, 503, 'AIConfigRequired');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.aiModel
  )}:generateContent?key=${encodeURIComponent(env.aiApiKey)}`;

  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.35,
      ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
    },
  };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const apiMsg = payload?.error?.message || `AI provider returned HTTP ${response.status}.`;
    throw aiError(`AI service error: ${apiMsg}`, 502, 'AIProviderError');
  }

  const text =
    payload?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim() || '';
  if (!text) {
    throw aiError('AI provider returned an empty response.', 502, 'AIProviderError');
  }

  return text;
}

/**
 * Deterministic natural-language query parser for Indian real-estate phrasing.
 * Example: "Find a 2 BHK apartment in Nagpur under 50 lakh."
 */
function parseNaturalLanguageQuery(rawQuery) {
  const query = String(rawQuery || '').trim();
  if (query.length < 3) {
    throw aiError('Please enter a natural-language search query (at least 3 characters).');
  }

  const lower = query.toLowerCase();
  const filters = {};

  // Listing type
  if (/\b(rent|rental|lease|monthly|tenant)\b/i.test(lower)) {
    filters.type = 'rent';
  } else if (/\b(buy|sale|purchase|invest)\b/i.test(lower)) {
    filters.type = 'sale';
  }

  // Category
  if (/\b(commercial|office|shop|retail|showroom|warehouse)\b/i.test(lower)) {
    filters.category = 'commercial';
  } else if (/\b(plot|land|acre|hectare|parcel)\b/i.test(lower)) {
    filters.category = 'plot_land';
  } else if (/\b(apartment|flat|villa|penthouse|house|home|bhk|residential)\b/i.test(lower)) {
    filters.category = 'residential';
  }

  // BHK
  const bhkMatch = lower.match(/\b(\d)\s*\+?\s*bhk\b/i);
  if (bhkMatch) {
    const num = Number(bhkMatch[1]);
    filters.bhk = num >= 4 ? '4+' : String(num);
  }

  // Furnishing
  if (/\bfully[\s-]*furnished\b/i.test(lower)) {
    filters.furnishing = 'fully_furnished';
  } else if (/\bsemi[\s-]*furnished\b/i.test(lower)) {
    filters.furnishing = 'semi_furnished';
  } else if (/\bunfurnished\b/i.test(lower)) {
    filters.furnishing = 'unfurnished';
  }

  // Budget (under/below/max vs above/min, supporting lakh/lac/cr/crore/k)
  const parseAmount = (numStr, unit) => {
    const val = Number(numStr);
    if (!Number.isFinite(val) || val <= 0) return null;
    const u = (unit || '').toLowerCase();
    if (u.startsWith('cr')) return Math.round(val * 10000000);
    if (u.startsWith('l')) return Math.round(val * 100000);
    if (u === 'k') return Math.round(val * 1000);
    return Math.round(val);
  };

  const maxMatch = lower.match(
    /\b(?:under|below|within|upto|up to|max|budget(?:\s+of)?)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|l|k)?\b/i
  );
  if (maxMatch) {
    const amount = parseAmount(maxMatch[1], maxMatch[2]);
    if (amount) filters.maxBudget = String(amount);
  }

  const minMatch = lower.match(
    /\b(?:above|over|min|minimum|starting(?:\s+at)?)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|l|k)?\b/i
  );
  if (minMatch) {
    const amount = parseAmount(minMatch[1], minMatch[2]);
    if (amount) filters.minBudget = String(amount);
  }

  // City ("in <City>")
  const cityMatch = query.match(
    /\bin\s+([A-Za-z][A-Za-z\s]{1,35}?)(?=\s+(?:under|below|above|over|within|upto|up to|for|with|near|around)\b|[,.!?]|$)/i
  );
  if (cityMatch) {
    filters.city = cityMatch[1].trim();
  }

  return filters;
}

/**
 * 1. Smart Property Search (Gemini extraction when configured + structured fallback).
 */
async function smartSearch(rawQuery) {
  const query = String(rawQuery || '').trim();
  const fallbackFilters = parseNaturalLanguageQuery(query);
  let extractedFilters = { ...fallbackFilters };
  let mode = 'structured-parser';
  let note = SETUP_GUIDANCE;

  if (isAiConfigured()) {
    try {
      const prompt = `Extract structured real-estate search filters as strict JSON from this user query.
Allowed JSON keys (omit unknown keys):
- city (string)
- locality (string)
- type ("sale" or "rent")
- category ("residential", "commercial", or "plot_land")
- bhk ("0", "1", "2", "3", or "4+")
- minBudget (number in INR)
- maxBudget (number in INR)
- minArea (number in sq ft)
- furnishing ("unfurnished", "semi_furnished", or "fully_furnished")
- q (short keyword string if specific amenity or landmark was mentioned)

User query: "${query.replace(/"/g, '\\"')}"`;

      const rawJson = await callGemini(prompt, { jsonMode: true });
      const parsed = JSON.parse(rawJson);
      const cleanAiFilters = {};
      for (const key of [
        'city',
        'locality',
        'type',
        'category',
        'bhk',
        'minBudget',
        'maxBudget',
        'minArea',
        'furnishing',
        'q',
      ]) {
        if (parsed[key] !== undefined && parsed[key] !== null && String(parsed[key]).trim() !== '') {
          cleanAiFilters[key] = String(parsed[key]).trim();
        }
      }
      extractedFilters = { ...fallbackFilters, ...cleanAiFilters };
      mode = 'gemini';
      note = `Parsed using ${env.aiModel} and executed against live LUXORA active listings.`;
    } catch (err) {
      note = `AI extraction fell back to structured parser (${err.message}).`;
    }
  }

  const results = await listActiveProperties(extractedFilters);
  return {
    query,
    mode,
    aiConfigured: isAiConfigured(),
    note,
    extractedFilters,
    ...results,
  };
}

/**
 * 2. AI Property Description Generator (Seller-only, requires live AI API key).
 */
async function generatePropertyDescription(payload = {}) {
  if (!isAiConfigured()) {
    throw aiError(SETUP_GUIDANCE, 503, 'AIConfigRequired');
  }

  const title = String(payload.title || '').trim();
  const city = String(payload.city || '').trim();
  const locality = String(payload.locality || '').trim();
  const category = String(payload.category || 'residential').trim();
  const listingType = String(payload.listingType || 'sale').trim();

  if (!title || !city || !locality) {
    throw aiError('Please provide at least Title, City, and Locality before generating a description.');
  }

  const amenities = Array.isArray(payload.amenities) ? payload.amenities.join(', ') : '';
  const priceLine =
    listingType === 'rent'
      ? `Monthly Rent: INR ${payload.monthlyRent || 'Not specified'}`
      : `Asking Price: INR ${payload.askingPrice || 'Not specified'}`;

  const prompt = `Write a refined, factual, professional real-estate listing description (2 concise paragraphs, 90-140 words total) for LUXORA.
STRICT RULES:
- Use ONLY the facts provided below. Do NOT invent prices, RERA numbers, schools, or unmentioned amenities.
- Do not use hype emojis or ALL CAPS.

Facts:
- Title: ${title}
- Listing Type: ${listingType === 'rent' ? 'For Rent' : 'For Sale'}
- Category: ${category}
- Location: ${locality}, ${city}
- ${priceLine}
- Area: ${payload.areaSqft || 'Not specified'} sq. ft.
- BHK: ${payload.bhk ?? 'N/A'}
- Bathrooms: ${payload.bathrooms ?? 'N/A'}
- Furnishing: ${payload.furnishingStatus || 'Not specified'}
- Amenities: ${amenities || 'None specified'}`;

  const description = await callGemini(prompt);
  return {
    description,
    model: env.aiModel,
    basedOnFields: ['title', 'listingType', 'category', 'city', 'locality', 'areaSqft', 'bhk', 'furnishingStatus', 'amenities'],
  };
}

/**
 * Computes statistical price insights strictly from real comparable listings.
 */
function computePriceInsights(subjectProperty, comparableRows) {
  const subjectPrice =
    subjectProperty.listing_type === 'rent'
      ? Number(subjectProperty.monthly_rent || 0)
      : Number(subjectProperty.asking_price || 0);
  const subjectArea = Number(subjectProperty.area_sqft || 0);
  const subjectPricePerSqft =
    subjectArea > 0 && subjectPrice > 0 ? Math.round(subjectPrice / subjectArea) : null;

  const validComparables = (comparableRows || [])
    .map((row) => {
      const price =
        row.listing_type === 'rent' ? Number(row.monthly_rent || 0) : Number(row.asking_price || 0);
      const area = Number(row.area_sqft || 0);
      if (price <= 0 || area <= 0) return null;
      return {
        id: row.id,
        price,
        area,
        pricePerSqft: Math.round(price / area),
      };
    })
    .filter(Boolean);

  const comparableCount = validComparables.length;
  let avgPricePerSqft = null;
  let minPricePerSqft = null;
  let maxPricePerSqft = null;
  let percentDiffFromAvg = null;

  if (comparableCount > 0) {
    const values = validComparables.map((c) => c.pricePerSqft);
    avgPricePerSqft = Math.round(values.reduce((sum, v) => sum + v, 0) / comparableCount);
    minPricePerSqft = Math.min(...values);
    maxPricePerSqft = Math.max(...values);

    if (subjectPricePerSqft && avgPricePerSqft > 0) {
      percentDiffFromAvg = Math.round(
        ((subjectPricePerSqft - avgPricePerSqft) / avgPricePerSqft) * 100
      );
    }
  }

  return {
    propertyId: subjectProperty.id,
    listingType: subjectProperty.listing_type,
    category: subjectProperty.category,
    city: subjectProperty.city,
    subjectPricePerSqft,
    comparableCount,
    avgPricePerSqft,
    minPricePerSqft,
    maxPricePerSqft,
    percentDiffFromAvg,
    dataBasis:
      comparableCount > 0
        ? `Calculated from ${comparableCount} active ${subjectProperty.listing_type} ${subjectProperty.category} listing(s) in ${subjectProperty.city} on LUXORA.`
        : `No other active ${subjectProperty.listing_type} ${subjectProperty.category} comparables exist in ${subjectProperty.city} yet.`,
    disclaimer:
      'Informational statistical summary based solely on active LUXORA listings — not a certified market valuation or appraisal.',
  };
}

/**
 * 3. Property Price Insights (Database statistics + optional Gemini summary).
 */
async function getPropertyPriceInsights(propertyId) {
  const subject = await getPropertyById(propertyId, null);
  const db = supabaseAdmin || supabasePublic;

  let comparables = [];
  if (db) {
    const { data, error } = await db
      .from('properties')
      .select('id, listing_type, asking_price, monthly_rent, area_sqft')
      .eq('status', 'active')
      .eq('listing_type', subject.listing_type)
      .eq('category', subject.category)
      .ilike('city', subject.city)
      .neq('id', subject.id)
      .limit(50);

    if (!error && Array.isArray(data)) {
      comparables = data;
    }
  }

  const metrics = computePriceInsights(subject, comparables);
  let aiSummary = null;
  let note = SETUP_GUIDANCE;

  if (isAiConfigured()) {
    try {
      const prompt = `Provide a brief 2-sentence factual commentary on these LUXORA property pricing metrics without inventing external market data or claiming this is an official appraisal:
${JSON.stringify(metrics)}`;
      aiSummary = await callGemini(prompt);
      note = `Insight summary generated with ${env.aiModel}.`;
    } catch (err) {
      note = `AI summary unavailable (${err.message}). Showing database metrics only.`;
    }
  }

  return {
    ...metrics,
    aiConfigured: isAiConfigured(),
    aiSummary,
    note,
  };
}

/**
 * 4. AI Property Recommendations for Buyers (grounded in real listings + transparent reasons).
 */
async function getBuyerRecommendations({ buyerProfile, preferences = {} }) {
  const targetCity = String(preferences.city || buyerProfile.city || '').trim();
  const targetType = String(preferences.listingType || '').trim();
  const targetCategory = String(preferences.category || '').trim();
  const maxBudget = preferences.maxBudget ? Number(preferences.maxBudget) : null;
  const targetBhk = preferences.bhk !== undefined && preferences.bhk !== '' ? Number(preferences.bhk) : null;
  const notes = String(preferences.notes || '').trim();

  const db = requireSupabase({ admin: true });
  const [activeRes, favRes] = await Promise.all([
    listActiveProperties({ limit: 30 }),
    db
      .from('favourites')
      .select('property:properties (city, category, listing_type, bhk)')
      .eq('buyer_id', buyerProfile.id)
      .limit(10),
  ]);

  const candidates = activeRes.items || [];
  const favCities = new Set(
    (favRes.data || []).map((f) => f.property?.city?.toLowerCase()).filter(Boolean)
  );

  const scored = candidates.map((prop) => {
    let score = 0;
    const reasons = [];

    if (targetCity && prop.city?.toLowerCase().includes(targetCity.toLowerCase())) {
      score += 40;
      reasons.push(`Matches preferred city (${prop.city})`);
    } else if (favCities.has(prop.city?.toLowerCase())) {
      score += 20;
      reasons.push(`Matches city from your saved favourites (${prop.city})`);
    }

    if (targetType && prop.listing_type === targetType) {
      score += 20;
      reasons.push(`Listing type is ${targetType === 'rent' ? 'For Rent' : 'For Sale'}`);
    }

    if (targetCategory && prop.category === targetCategory) {
      score += 15;
      reasons.push(`Matches category (${prop.category})`);
    }

    if (maxBudget && prop.effectivePrice > 0 && prop.effectivePrice <= maxBudget) {
      score += 25;
      reasons.push(`Within your max budget of INR ${maxBudget.toLocaleString('en-IN')}`);
    }

    if (targetBhk !== null && Number(prop.bhk) === targetBhk) {
      score += 15;
      reasons.push(`Matches ${targetBhk} BHK requirement`);
    }

    if (reasons.length === 0) {
      reasons.push('Active marketplace listing available for immediate viewing');
    }

    return { property: prop, score, reasons };
  });

  scored.sort((a, b) => b.score - a.score);
  const topMatches = scored.slice(0, 6);

  let aiOverview = null;
  let note = SETUP_GUIDANCE;

  if (isAiConfigured() && topMatches.length > 0) {
    try {
      const compact = topMatches.map((m) => ({
        title: m.property.title,
        city: m.property.city,
        locality: m.property.locality,
        price: m.property.effectivePrice,
        bhk: m.property.bhk,
        areaSqft: m.property.area_sqft,
        matchReasons: m.reasons,
      }));
      const prompt = `Summarize in 3 concise bullet points why these real LUXORA listings fit the buyer's preferences (${JSON.stringify(
        { targetCity, targetType, targetCategory, maxBudget, targetBhk, notes }
      )}). Use only the provided listings:\n${JSON.stringify(compact)}`;
      aiOverview = await callGemini(prompt);
      note = `Recommendations summarized with ${env.aiModel} using your profile, saved favourites, and active listings.`;
    } catch (err) {
      note = `AI summary unavailable (${err.message}). Showing transparent preference-scored listings.`;
    }
  }

  return {
    items: topMatches,
    dataUsed: [
      targetCity ? `Preferred city: ${targetCity}` : 'Marketplace-wide active listings',
      favCities.size > 0 ? 'Saved favourites city history' : 'No saved favourites yet',
      maxBudget ? `Max budget: INR ${maxBudget.toLocaleString('en-IN')}` : 'Any budget',
    ],
    aiConfigured: isAiConfigured(),
    aiOverview,
    note,
  };
}

/**
 * 5. Smart Property Comparison (Requires configured AI key + 2..4 real properties).
 */
async function smartCompareProperties(rawIds) {
  if (!isAiConfigured()) {
    throw aiError(SETUP_GUIDANCE, 503, 'AIConfigRequired');
  }

  const comparison = await getPropertiesForComparison(rawIds);
  if (!comparison.items || comparison.items.length < 2) {
    throw aiError('Select at least 2 active properties to run AI Smart Comparison.');
  }

  const compact = comparison.items.map((p) => ({
    title: p.title,
    city: p.city,
    locality: p.locality,
    listingType: p.listing_type,
    category: p.category,
    price: p.effectivePrice,
    pricePerSqft: p.pricePerSqft,
    areaSqft: p.area_sqft,
    bhk: p.bhk,
    bathrooms: p.bathrooms,
    furnishing: p.furnishing_status,
    amenities: p.amenities,
  }));

  const prompt = `Compare these LUXORA properties objectively in 3-4 concise bullet points (value per sq. ft., space/layout, location, and amenities). Use ONLY the provided data and do not invent prices:\n${JSON.stringify(
    compact
  )}`;

  const analysis = await callGemini(prompt);
  return {
    analysis,
    model: env.aiModel,
    highlights: comparison.highlights,
    comparedCount: comparison.items.length,
  };
}

module.exports = {
  SETUP_GUIDANCE,
  getSetupStatus,
  parseNaturalLanguageQuery,
  smartSearch,
  generatePropertyDescription,
  computePriceInsights,
  getPropertyPriceInsights,
  getBuyerRecommendations,
  smartCompareProperties,
};
