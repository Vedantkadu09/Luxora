# LUXORA — REST API Documentation

All API routes are mounted under `/api`. Protected endpoints require a valid Supabase Auth JWT in the `Authorization: Bearer <access_token>` header.

---

## 1. Config & Health

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns service status and integration readiness flags (`supabaseConfigured`, `supabaseAdminConfigured`, `aiConfigured`). |
| `GET` | `/api/config` | Public | Returns safe browser config (`supabaseUrl`, `supabaseAnonKey`) — never secret keys. |

## 2. Authentication & Profiles

| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/auth/me` | Authenticated | Returns verified Supabase user, Google metadata (`fullName`, `avatarUrl`), and database profile. |
| `GET` | `/api/profile` | Authenticated | Returns the signed-in user's profile record. |
| `POST` | `/api/profile/onboarding` | Authenticated | Completes onboarding (`fullName`, `phone`, `city`, `role`: strictly `buyer` or `seller`). |
| `PUT` | `/api/profile` | Authenticated | Updates profile details or switches between `buyer` and `seller` (Admin role is protected). |
| `POST` | `/api/profile/avatar` | Authenticated | Uploads profile image (`multipart/form-data`, field `avatar`, max 2 MB) to Supabase Storage. |
| `GET` | `/api/profile/role-check/admin` | `admin` | Verifies Admin RBAC access. |

## 3. Public Property Exploration & Buyer Workspace

| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/properties` | Public | Lists active properties with filters (`q`, `city`, `locality`, `type`, `category`, `minBudget`, `maxBudget`, `minArea`, `maxArea`, `bhk`, `furnishing`, `sort`, `page`, `limit`). |
| `GET` | `/api/properties/compare` | Public | Compares 1–4 active properties (`?ids=id1,id2,...`) with `pricePerSqft` & highlights. |
| `GET` | `/api/properties/:id` | Public / Optional Auth | Returns full property details, ordered images, seller info, and `similarProperties`. |
| `POST` | `/api/properties/:id/view` | Authenticated | Records a property in `recently_viewed`. |
| `POST` | `/api/properties/:id/report` | Authenticated | Submits a property report for Admin moderation (`{ reason }`). |
| `GET` | `/api/buyer/dashboard` | `buyer` | Returns Buyer Dashboard KPIs, recommended, saved, recently viewed, and enquiries. |

## 4. Favourites (Buyer)

| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/favourites` | `buyer` | Lists saved favourite properties and `propertyIds`. |
| `POST` | `/api/favourites` | `buyer` | Saves a property (`{ propertyId }`). |
| `DELETE` | `/api/favourites/:propertyId` | `buyer` | Removes a saved property. |

## 5. Seller Portfolio & Image Uploads

| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/seller/dashboard` | `seller` | Returns Seller KPIs, recent listings, and recent buyer enquiries. |
| `GET` | `/api/seller/listings` | `seller` | Lists properties owned by the signed-in seller (`?status=all\|active\|pending\|inactive\|sold_rented`). |
| `GET` | `/api/seller/listings/:id` | `seller` (Owner) | Fetches a single owned listing for editing. |
| `POST` | `/api/seller/listings` | `seller` | Creates a new property listing. |
| `PUT` | `/api/seller/listings/:id` | `seller` (Owner) | Updates an owned listing. |
| `PATCH` | `/api/seller/listings/:id/status` | `seller` (Owner) | Sets listing status (`active`, `inactive`, `sold_rented`). |
| `DELETE` | `/api/seller/listings/:id` | `seller` (Owner) | Deletes an owned listing and its Storage images. |
| `POST` | `/api/seller/listings/:id/images` | `seller` (Owner) | Uploads up to 10 images (`images` field, max 5 MB each) to Supabase Storage. |
| `PATCH` | `/api/seller/listings/:id/images/:imageId/primary` | `seller` (Owner) | Sets the primary cover photo. |
| `DELETE` | `/api/seller/listings/:id/images/:imageId` | `seller` (Owner) | Deletes an image from Storage and Postgres. |

## 6. Enquiries & Notifications

| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/enquiries` | Completed Profile | Lists enquiries for Buyer or Seller (`?status=all\|new\|contacted\|in_progress\|closed`). |
| `POST` | `/api/enquiries` | `buyer` | Sends an enquiry (`{ propertyId, message, contactPhone }`) and notifies the Seller. |
| `PATCH` | `/api/enquiries/:id/status` | `seller` (Owner) | Updates enquiry status and optional `sellerReply`, notifying the Buyer. |
| `GET` | `/api/notifications` | Authenticated | Lists notifications and `unreadCount`. |
| `PATCH` | `/api/notifications/read-all` | Authenticated | Marks all notifications as read. |
| `PATCH` | `/api/notifications/:id/read` | Authenticated | Marks a single notification as read. |

## 7. Admin Moderation

| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/admin/stats` | `admin` | Returns platform statistics (users, listings, reports, enquiries). |
| `GET` | `/api/admin/users` | `admin` | Lists registered users (`?role=all\|buyer\|seller\|admin`). |
| `PATCH` | `/api/admin/users/:id/status` | `admin` | Activates/deactivates a user (`{ isActive }`). |
| `GET` | `/api/admin/listings` | `admin` | Lists all property listings across statuses. |
| `PATCH` | `/api/admin/listings/:id/status` | `admin` | Moderates listing status (`active`, `pending`, `inactive`, `sold_rented`, `rejected`). |
| `GET` | `/api/admin/reports` | `admin` | Lists reported property listings. |
| `PATCH` | `/api/admin/reports/:id/status` | `admin` | Marks report `open`, `reviewed`, or `dismissed`. |
| `GET` | `/api/admin/enquiries` | `admin` | Monitors platform-wide enquiries. |

## 8. PropTech AI Endpoints

| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/ai/status` | Public | Reports `aiConfigured` boolean and provider/model without exposing `AI_API_KEY`. |
| `POST` | `/api/ai/search` | Public | Natural-language search (`{ query }`) using Gemini or structured query fallback. |
| `POST` | `/api/ai/recommendations` | `buyer` | Preference-scored & AI-summarized recommendations with `dataUsed` explanation. |
| `POST` | `/api/ai/description` | `seller` | Generates a factual property description from entered fields (requires `AI_API_KEY`). |
| `GET` | `/api/ai/insights/:propertyId` | Public | Comparable price-per-sq.ft statistics + disclaimer + optional Gemini commentary. |
| `POST` | `/api/ai/compare` | Public | AI side-by-side comparison across 2–4 property IDs (requires `AI_API_KEY`). |
