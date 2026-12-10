-- ============================================================
-- LUXORA — Supabase PostgreSQL Database Schema & RLS Policies
-- Safe to run / re-run in Supabase SQL Editor.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------
-- 1. PROFILES (Linked 1-to-1 with auth.users)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL UNIQUE,
  phone TEXT DEFAULT '',
  avatar_url TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'buyer' CHECK (role IN ('buyer', 'seller', 'admin')),
  city TEXT DEFAULT '',
  profile_completed BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------
-- 2. PROPERTIES
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  listing_type TEXT NOT NULL CHECK (listing_type IN ('sale', 'rent')),
  category TEXT NOT NULL CHECK (category IN ('residential', 'commercial', 'plot_land')),
  asking_price NUMERIC(14, 2),
  monthly_rent NUMERIC(12, 2),
  security_deposit NUMERIC(12, 2),
  city TEXT NOT NULL,
  locality TEXT NOT NULL,
  pincode TEXT NOT NULL,
  full_address TEXT NOT NULL,
  area_sqft INTEGER NOT NULL CHECK (area_sqft > 0),
  bhk INTEGER NOT NULL DEFAULT 0 CHECK (bhk >= 0),
  bathrooms INTEGER NOT NULL DEFAULT 0 CHECK (bathrooms >= 0),
  furnishing_status TEXT NOT NULL CHECK (furnishing_status IN ('unfurnished', 'semi_furnished', 'fully_furnished')),
  description TEXT NOT NULL,
  amenities JSONB NOT NULL DEFAULT '[]'::jsonb,
  contact_info TEXT NOT NULL,
  rera_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'inactive', 'sold_rented', 'rejected')),
  is_reported BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_properties_city_locality ON public.properties (city, locality);
CREATE INDEX IF NOT EXISTS idx_properties_status_type_cat ON public.properties (status, listing_type, category);
CREATE INDEX IF NOT EXISTS idx_properties_seller_id ON public.properties (seller_id);

-- ------------------------------------------------------------
-- 3. PROPERTY IMAGES
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.property_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  image_url TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_property_images_property_id ON public.property_images (property_id);

-- ------------------------------------------------------------
-- 4. FAVOURITES
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.favourites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (buyer_id, property_id)
);

-- ------------------------------------------------------------
-- 5. RECENTLY VIEWED
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.recently_viewed (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, property_id)
);

-- ------------------------------------------------------------
-- 6. ENQUIRIES
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  buyer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  contact_phone TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'in_progress', 'closed')),
  seller_reply TEXT DEFAULT '',
  replied_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ensure seller_reply columns exist if enquiries table was created earlier
ALTER TABLE public.enquiries ADD COLUMN IF NOT EXISTS seller_reply TEXT DEFAULT '';
ALTER TABLE public.enquiries ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_enquiries_buyer_id ON public.enquiries (buyer_id);
CREATE INDEX IF NOT EXISTS idx_enquiries_seller_id ON public.enquiries (seller_id);
CREATE INDEX IF NOT EXISTS idx_enquiries_property_id ON public.enquiries (property_id);

-- ------------------------------------------------------------
-- 7. NOTIFICATIONS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link TEXT DEFAULT '',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications (user_id, is_read);

-- ------------------------------------------------------------
-- 8. PROPERTY REPORTS (Admin Moderation)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.property_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------
-- UPDATED_AT TRIGGER HELPER
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_properties_updated_at ON public.properties;
CREATE TRIGGER trg_properties_updated_at
  BEFORE UPDATE ON public.properties
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_enquiries_updated_at ON public.enquiries;
CREATE TRIGGER trg_enquiries_updated_at
  BEFORE UPDATE ON public.enquiries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------
-- ROW LEVEL SECURITY (RLS)
-- ------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favourites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recently_viewed ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_reports ENABLE ROW LEVEL SECURITY;

-- Profiles: users view/edit own profile; public cannot escalate to admin
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Active property sellers are viewable" ON public.profiles;
CREATE POLICY "Active property sellers are viewable"
  ON public.profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.seller_id = id AND p.status = 'active'
    )
  );

DROP POLICY IF EXISTS "Users can insert own buyer/seller profile" ON public.profiles;
CREATE POLICY "Users can insert own buyer/seller profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id AND role IN ('buyer', 'seller'));

DROP POLICY IF EXISTS "Users can update own non-admin profile" ON public.profiles;
CREATE POLICY "Users can update own non-admin profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND role IN ('buyer', 'seller'));

-- Properties: public can read active properties; sellers manage own properties
DROP POLICY IF EXISTS "Active properties are viewable" ON public.properties;
CREATE POLICY "Active properties are viewable"
  ON public.properties FOR SELECT
  USING (status = 'active' OR seller_id = auth.uid());

DROP POLICY IF EXISTS "Sellers can create own properties" ON public.properties;
CREATE POLICY "Sellers can create own properties"
  ON public.properties FOR INSERT
  WITH CHECK (seller_id = auth.uid());

DROP POLICY IF EXISTS "Sellers can update own properties" ON public.properties;
CREATE POLICY "Sellers can update own properties"
  ON public.properties FOR UPDATE
  USING (seller_id = auth.uid())
  WITH CHECK (seller_id = auth.uid());

DROP POLICY IF EXISTS "Sellers can delete own properties" ON public.properties;
CREATE POLICY "Sellers can delete own properties"
  ON public.properties FOR DELETE
  USING (seller_id = auth.uid());

-- Property Images: readable for viewable properties; managed by owner
DROP POLICY IF EXISTS "Property images follow property visibility" ON public.property_images;
CREATE POLICY "Property images follow property visibility"
  ON public.property_images FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_id AND (p.status = 'active' OR p.seller_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Sellers manage own property images" ON public.property_images;
CREATE POLICY "Sellers manage own property images"
  ON public.property_images FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_id AND p.seller_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_id AND p.seller_id = auth.uid()
    )
  );

-- Favourites: buyers manage their own favourites
DROP POLICY IF EXISTS "Users manage own favourites" ON public.favourites;
CREATE POLICY "Users manage own favourites"
  ON public.favourites FOR ALL
  USING (buyer_id = auth.uid())
  WITH CHECK (buyer_id = auth.uid());

-- Recently Viewed: users manage their own history
DROP POLICY IF EXISTS "Users manage own recently viewed" ON public.recently_viewed;
CREATE POLICY "Users manage own recently viewed"
  ON public.recently_viewed FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Enquiries: buyers and sellers can view enquiries involving them
DROP POLICY IF EXISTS "Buyers and sellers view relevant enquiries" ON public.enquiries;
CREATE POLICY "Buyers and sellers view relevant enquiries"
  ON public.enquiries FOR SELECT
  USING (buyer_id = auth.uid() OR seller_id = auth.uid());

DROP POLICY IF EXISTS "Buyers can create enquiries" ON public.enquiries;
CREATE POLICY "Buyers can create enquiries"
  ON public.enquiries FOR INSERT
  WITH CHECK (buyer_id = auth.uid());

DROP POLICY IF EXISTS "Sellers can update enquiry status" ON public.enquiries;
CREATE POLICY "Sellers can update enquiry status"
  ON public.enquiries FOR UPDATE
  USING (seller_id = auth.uid())
  WITH CHECK (seller_id = auth.uid());

-- Notifications: users manage their own notifications
DROP POLICY IF EXISTS "Users manage own notifications" ON public.notifications;
CREATE POLICY "Users manage own notifications"
  ON public.notifications FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Property Reports: authenticated users can submit and view their own reports
DROP POLICY IF EXISTS "Users can create property reports" ON public.property_reports;
CREATE POLICY "Users can create property reports"
  ON public.property_reports FOR INSERT
  WITH CHECK (reporter_id = auth.uid());

DROP POLICY IF EXISTS "Users view own reports" ON public.property_reports;
CREATE POLICY "Users view own reports"
  ON public.property_reports FOR SELECT
  USING (reporter_id = auth.uid());

-- ------------------------------------------------------------
-- STORAGE BUCKETS (Public Read for Property Photos & Avatars)
-- ------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('property-images', 'property-images', TRUE)
ON CONFLICT (id) DO UPDATE SET public = TRUE;

INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', TRUE)
ON CONFLICT (id) DO UPDATE SET public = TRUE;

DROP POLICY IF EXISTS "Public read property images" ON storage.objects;
CREATE POLICY "Public read property images"
  ON storage.objects FOR SELECT
  USING (bucket_id IN ('property-images', 'avatars'));

DROP POLICY IF EXISTS "Authenticated users upload own storage files" ON storage.objects;
CREATE POLICY "Authenticated users upload own storage files"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('property-images', 'avatars')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Authenticated users delete own storage files" ON storage.objects;
CREATE POLICY "Authenticated users delete own storage files"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('property-images', 'avatars')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- ------------------------------------------------------------
-- AUTO-CREATE PROFILE ON NEW AUTH USER (Google OAuth / Email)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url, role, profile_completed, is_active)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'avatar_url', NEW.raw_user_meta_data ->> 'picture', ''),
    'buyer',
    FALSE,
    TRUE
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- Backfill any existing auth.users (e.g. Google users who signed in before schema setup)
INSERT INTO public.profiles (id, email, full_name, avatar_url, role, profile_completed, is_active)
SELECT
  u.id,
  COALESCE(u.email, ''),
  COALESCE(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', ''),
  COALESCE(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture', ''),
  'buyer',
  FALSE,
  TRUE
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------
-- GRANTS (Required for PostgREST roles; RLS still enforces row access)
-- ------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT SELECT ON public.properties, public.property_images, public.profiles TO anon;

-- Refresh PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';
