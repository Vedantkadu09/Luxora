# LUXORA — AI-Powered Real Estate Marketplace & Property Management Platform

**LUXORA** is a full-stack PropTech web application where property owners can list residential, commercial, and land properties for sale or rent, and buyers can discover, compare, shortlist, and enquire about listings through an intelligent marketplace.

---

## Key Features

- **Authentication & Onboarding:** Manual Sign In modal with **Supabase Google OAuth** and Email/Password auth, password recovery, and first-time **Buyer / Seller** role onboarding.
- **Role-Based Access Control (RBAC):** Database-verified roles (`buyer`, `seller`, `admin`) enforced by Express middleware and PostgreSQL Row-Level Security (RLS). Public registration never grants `admin`.
- **Buyer Experience:** Buyer Dashboard (recommendations, recently viewed, saved properties, enquiries, search activity), multi-criteria Explore filtering, Favourites shortlist, and side-by-side Property Comparison (up to 4 properties).
- **Seller Experience:** Seller Dashboard KPIs, Add/Edit Property forms (Sale & Rent pricing, specifications, amenities, optional RERA ID), My Listings status management, and multi-photo **Supabase Storage** uploads.
- **Enquiries & Notifications:** Buyers send enquiries directly to property owners; Sellers view enquiries, update statuses (`new`, `contacted`, `in_progress`, `closed`), and write replies (`seller_reply`), triggering in-app notifications.
- **Admin Dashboard:** Platform statistics, user activation/deactivation, listing status moderation, reported listing reviews, and enquiry monitoring.
- **PropTech AI Integration:** Server-side Gemini integration for Natural-Language Smart Search, Property Recommendations, Property Description Generator, Price Insights, and Smart Property Comparison.

---

## Technology Stack

- **Frontend:** Plain HTML5, Custom CSS3 (no CSS frameworks), Vanilla JavaScript
- **Backend:** Node.js 24, Express.js, Multer
- **Database, Auth & Storage:** Supabase (PostgreSQL + RLS + Supabase Auth / Google OAuth + Supabase Storage)
- **AI:** Google Gemini API (server-side only)
- **Testing & DevOps:** Node Test Runner (`node:test`), Docker, Docker Compose, GitHub Actions CI

---

## Local Installation & Setup

1. **Clone & install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your Supabase (and optional Gemini AI) credentials:
   ```bash
   cp .env.example .env
   ```
3. **Initialize Supabase database & storage:**
   Run [docs/database-schema.sql](docs/database-schema.sql) inside your Supabase **SQL Editor**.
4. **Start the development server:**
   ```bash
   npm run dev
   ```
   - App: `http://localhost:3000`
   - Health check: `http://localhost:3000/api/health`

---

## Environment Variables

See [.env.example](.env.example) for the full template:
- `PORT`, `NODE_ENV`
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_PROPERTY_BUCKET`, `SUPABASE_AVATAR_BUCKET`
- `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`

*(Never commit `.env` or secret keys to GitHub.)*

---

## Documentation Index

- **System Architecture:** [docs/architecture.md](docs/architecture.md)
- **Database Schema & RLS:** [docs/database-schema.sql](docs/database-schema.sql)
- **REST API Reference:** [docs/api-docs.md](docs/api-docs.md)
- **AI Integration Guide:** [docs/ai-integration.md](docs/ai-integration.md)
- **Testing Guide:** [docs/testing.md](docs/testing.md)
- **Deployment & Docker Guide:** [docs/deployment.md](docs/deployment.md)

---

## Automated Testing

```bash
npm test
```

---

## Completed Roadmap (Milestones 0–13)

- **Milestone 0:** Workspace inspection & GitHub repository connection
- **Milestone 1:** Architecture finalization, Express skeleton & Supabase schema
- **Milestone 2:** LUXORA branding, custom CSS design system, navbar, footer & homepage
- **Milestone 3:** Supabase Auth modal, password reset & Google OAuth integration
- **Milestone 4:** User profiles, Buyer/Seller onboarding, avatar upload & RBAC middleware
- **Milestone 5:** Buyer Dashboard & multi-criteria property exploration
- **Milestone 6:** Seller Dashboard, Add/Edit/Delete listings & My Listings management
- **Milestone 7:** Property Details page, interactive gallery & Supabase Storage uploads
- **Milestone 8:** Favourites shortlist, side-by-side comparison & search filter pills
- **Milestone 9:** Buyer/Seller enquiries, Seller replies & in-app notifications
- **Milestone 10:** Role-protected Admin Dashboard & moderation workflows
- **Milestone 11:** PropTech AI features (Smart Search, Recommendations, Descriptions, Price Insights, Smart Compare)
- **Milestone 12:** Comprehensive automated test suite & bug fixes
- **Milestone 13:** Docker, Docker Compose, GitHub Actions CI & final documentation
