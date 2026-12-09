# LUXORA — System Architecture

## 1. Technology Stack

- **Frontend:** Plain HTML5, Custom CSS3 (no CSS frameworks), and Vanilla JavaScript (ES6+).
- **Backend:** Node.js + Express.js (`server/`) serving both REST APIs (`/api/*`) and static frontend pages (`public/`).
- **Database, Auth & Storage:** Supabase (PostgreSQL with Row-Level Security, Supabase Auth, and Supabase Storage).
- **AI Integration:** Server-side AI service (`server/modules/ai/`) keeping API keys strictly in `.env`.

## 2. Directory Responsibilities

- `server/config/` — Environment loading (`env.js`) and Supabase client setup (`supabase.js`).
- `server/middleware/` — JWT verification, role-based access control (Buyer, Seller, Admin), input validation, and error handling.
- `server/modules/` — Modular business logic services (`auth`, `profiles`, `properties`, `media`, `favourites`, `enquiries`, `admin`, `ai`).
- `server/routes/` — Express REST API route handlers mapped to `/api/*`.
- `public/css/` — Custom CSS design tokens, shared components, and responsive page layouts.
- `public/js/` — Core browser helpers (`supabaseClient`, `apiClient`, `authGuard`, `ui`) and page controllers.
- `docs/` — Architecture, Supabase SQL schema, and API documentation.
- `tests/` — Automated unit and API integration tests.

## 3. Security Model

1. **No Secret Exposure:** `SUPABASE_SERVICE_ROLE_KEY` and `AI_API_KEY` exist only on the Express server. `/api/config` returns only `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
2. **Database-Verified Roles:** API middleware verifies the Supabase JWT and reads the user's `role` (`buyer`, `seller`, or `admin`) from the PostgreSQL `profiles` table.
3. **Protected Admin Role:** Public onboarding/profile endpoints accept only `buyer` or `seller`. The `admin` role cannot be self-assigned from the frontend or public APIs.
