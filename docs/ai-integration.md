# LUXORA — PropTech AI Integration Documentation

## Overview

All AI capabilities in LUXORA are implemented strictly on the Express backend (`server/modules/ai/aiService.js`) so API keys (`AI_API_KEY`) never reach browser JavaScript.

## Environment Setup

Add the following variables to your local `.env` file (never commit `.env`):

```env
AI_PROVIDER=gemini
AI_API_KEY=<your-google-ai-studio-gemini-key>
AI_MODEL=gemini-2.5-flash
```

When `AI_API_KEY` is not set:
- Endpoints that require generative AI (`POST /api/ai/description`, `POST /api/ai/compare`) return HTTP `503 AIConfigRequired` with exact `.env` setup instructions instead of faking responses.
- `POST /api/ai/search` transparently falls back to deterministic Indian real-estate query parsing (`parseNaturalLanguageQuery`) and clearly reports `mode: "structured-parser"`.
- `GET /api/ai/insights/:propertyId` and `POST /api/ai/recommendations` compute transparent database-backed metrics from active Supabase listings and explicitly report `aiConfigured: false`.

## Features & Endpoints

1. **Smart Property Search (`POST /api/ai/search`)**
   - Converts natural-language queries (e.g., *"Find a 2 BHK apartment in Nagpur under 50 lakh"*) into structured marketplace filters and queries active listings in Supabase.
2. **AI Property Recommendations (`POST /api/ai/recommendations`, Buyer-only)**
   - Scores active listings using preferred city, budget, BHK, and saved favourites history, explaining the exact data used.
3. **AI Property Description Generator (`POST /api/ai/description`, Seller-only)**
   - Drafts factual listing descriptions strictly from the seller's entered fields without inventing prices or RERA IDs.
4. **Property Price Insights (`GET /api/ai/insights/:propertyId`)**
   - Calculates price per sq. ft., city/category averages, and min/max range solely from active LUXORA listings with a non-appraisal disclaimer.
5. **Smart Property Comparison (`POST /api/ai/compare`)**
   - Generates an objective side-by-side comparison across 2–4 active listings.
