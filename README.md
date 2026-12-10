# LUXORA — AI-Powered Real Estate Marketplace & Property Management Platform

LUXORA is a full-stack PropTech web application built with **Plain HTML, Custom CSS, Vanilla JavaScript**, **Node.js + Express.js**, and **Supabase** (Authentication, PostgreSQL, and Storage).

## Technology Stack

- **Frontend:** HTML5, Custom CSS3, Vanilla JavaScript
- **Backend:** Node.js, Express.js
- **Database & Auth:** Supabase (PostgreSQL + RLS + Supabase Auth + Supabase Storage)
- **AI Integration:** Server-side AI API (configured via `.env`)

## Project Structure

See [docs/architecture.md](docs/architecture.md) for the complete system design and [docs/database-schema.sql](docs/database-schema.sql) for the PostgreSQL schema and RLS policies.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create your environment file from `.env.example`:
   ```bash
   cp .env.example .env
   ```
3. Fill in your Supabase credentials in `.env` (never commit `.env` to GitHub).
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Verify the server is running:
   - App: `http://localhost:3000`
   - Health check: `http://localhost:3000/api/health`

## Development Milestones

- **Milestone 0:** Repository inspection & GitHub remote connection (Completed)
- **Milestone 1:** Architecture finalization, folder structure, Express skeleton & DB schema plan (Completed)
- **Milestone 2:** LUXORA branding, custom CSS design system, shared navigation/footer, homepage, About & Contact pages (Completed)
- **Milestone 3:** Blurred login screen overlay around Supabase Authentication, `/api/auth/me`, and password reset flow (Completed)
- **Milestone 4:** User profiles, Buyer/Seller onboarding, avatar upload, account settings & RBAC middleware (Completed)
- **Milestone 5:** Buyer Dashboard, multi-criteria property exploration & search activity (Completed)
- **Milestone 6:** Seller Dashboard, Add/Edit/Delete property listings & My Listings status management (Completed)
- **Milestone 7:** Property Details page, interactive image gallery & Supabase Storage multi-image upload (Completed)
- **Milestone 8:** Favourites shortlist, side-by-side Property Comparison & active search filter pills (Completed)
- **Milestone 9:** Buyer/Seller Enquiries & In-App Notifications center (Completed)
- **Milestone 10:** Admin Dashboard for users, listings moderation, reported listings & platform statistics (Completed)
- **Milestone 11:** PropTech AI integration — Smart Search, Recommendations, Description Generator, Price Insights & Smart Compare (Completed)
- **Milestone 12:** Comprehensive testing suite (10 test files, RBAC/E2E/error-handling) & bug fixes (Current)
- **Milestone 13:** Docker, CI/CD, deployment & final documentation.

See [docs/ai-integration.md](docs/ai-integration.md) for AI configuration details and [docs/testing.md](docs/testing.md) for the test suite guide.
