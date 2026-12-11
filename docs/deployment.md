# LUXORA — Deployment & DevOps Guide

## 1. Architecture Overview for Production

LUXORA runs as a single **Node.js + Express.js** service (`server/server.js`) that serves:
- Static frontend pages and assets (`public/`)
- Backend REST APIs (`/api/*`)
- Integration with managed **Supabase** (Auth + Google OAuth + PostgreSQL + Storage) and optional **Google Gemini API**

Because frontend and backend share one Express server, deployment requires only one Node.js runtime or Docker container.

---

## 2. Production Environment Variables

Configure these environment variables in your hosting provider (or `.env` for Docker Compose — **never commit `.env` to Git**):

```env
PORT=3000
NODE_ENV=production

SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-or-publishable-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

SUPABASE_PROPERTY_BUCKET=property-images
SUPABASE_AVATAR_BUCKET=avatars

AI_PROVIDER=gemini
AI_API_KEY=your-gemini-api-key
AI_MODEL=gemini-2.5-flash

# Optional Production Reverse-Proxy Flags (Enable only behind HTTPS proxy)
TRUST_PROXY=true
ENABLE_HSTS=true
```

---

## 3. Supabase Production Checklist

1. **Database Schema:** Run [docs/database-schema.sql](database-schema.sql) in the Supabase SQL Editor.
2. **Storage Buckets:** Confirm `property-images` and `avatars` buckets exist and are public-read.
3. **Google OAuth Redirect URLs:** In **Supabase Dashboard → Authentication → URL Configuration**, set:
   - **Site URL:** `https://your-production-domain.com`
   - **Redirect URLs:**
     - `https://your-production-domain.com`
     - `https://your-production-domain.com/`
     - `https://your-production-domain.com/onboarding`
     - `https://your-production-domain.com/reset-password`
4. **Admin Account Provisioning:** Promote an authorized admin manually in Supabase SQL Editor:
   ```sql
   UPDATE public.profiles
   SET role = 'admin', profile_completed = TRUE
   WHERE email = 'admin@your-domain.com';
   ```

---

## 4. Docker Deployment

### Build and Run Locally with Docker
```bash
docker build -t luxora:latest .
docker run -d --name luxora-web -p 3000:3000 --env-file .env luxora:latest
```

### Or Use Docker Compose
```bash
docker compose up -d --build
```

Verify health check:
```bash
curl http://localhost:3000/api/health
```

---

## 5. CI/CD Pipeline (GitHub Actions)

The workflow at [.github/workflows/ci.yml](../.github/workflows/ci.yml) runs automatically on every `push` and `pull_request` to `main`:
1. Installs dependencies (`npm ci`)
2. Checks JavaScript syntax across `server/`, `public/js/`, and `tests/`
3. Runs all automated tests (`npm test`)
4. Verifies the production `Dockerfile` builds cleanly

---

## 6. PaaS Hosting (Render / Railway / Fly.io / VPS)

- **Build Command:** `npm ci --omit=dev`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`
- **Port:** Reads `process.env.PORT` (defaults to `3000`)
