const { env } = require('../../config/env');
const { requireSupabase } = require('../../config/supabase');

const PUBLIC_SELECTABLE_ROLES = ['buyer', 'seller'];
const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

function createValidationError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.name = statusCode === 403 ? 'ForbiddenError' : 'ValidationError';
  return err;
}

function validatePublicRole(role) {
  if (role === 'admin') {
    throw createValidationError(
      'Admin role cannot be selected or assigned through public registration.',
      403
    );
  }
  if (!PUBLIC_SELECTABLE_ROLES.includes(role)) {
    throw createValidationError('Please select a valid account role: buyer or seller.');
  }
  return role;
}

function validateProfileFields({ fullName, phone, city }) {
  const cleanName = String(fullName || '').trim();
  const cleanPhone = String(phone || '').trim();
  const cleanCity = String(city || '').trim();

  if (cleanName.length < 2 || cleanName.length > 100) {
    throw createValidationError('Full name must be between 2 and 100 characters.');
  }

  if (cleanPhone && !/^[+\d\s()-]{7,20}$/.test(cleanPhone)) {
    throw createValidationError('Please enter a valid phone number.');
  }

  if (cleanCity.length < 2 || cleanCity.length > 80) {
    throw createValidationError('City must be between 2 and 80 characters.');
  }

  return {
    fullName: cleanName,
    phone: cleanPhone,
    city: cleanCity,
  };
}

function mapDatabaseError(error) {
  if (error && (error.code === '42P01' || error.code === 'PGRST205')) {
    const err = new Error(
      'Database table "public.profiles" does not exist yet. Run docs/database-schema.sql in your Supabase SQL Editor and refresh the schema cache.'
    );
    err.statusCode = 503;
    err.name = 'DatabaseSchemaError';
    return err;
  }
  return error;
}

/**
 * Completes initial onboarding for a newly signed-up user.
 * Never allows self-assignment of admin role.
 */
async function completeOnboarding({ user, existingProfile, payload }) {
  const { fullName, phone, city } = validateProfileFields({
    fullName: payload.fullName ?? payload.full_name,
    phone: payload.phone,
    city: payload.city,
  });

  // Preserve admin if pre-provisioned in DB; otherwise strictly allow buyer or seller
  let resolvedRole;
  if (existingProfile && existingProfile.role === 'admin') {
    resolvedRole = 'admin';
  } else {
    resolvedRole = validatePublicRole(payload.role);
  }

  const db = requireSupabase({ admin: true });
  const record = {
    id: user.id,
    email: user.email || user.user_metadata?.email || '',
    full_name: fullName,
    phone,
    city,
    role: resolvedRole,
    profile_completed: true,
    is_active: existingProfile ? existingProfile.is_active : true,
  };

  if (payload.avatarUrl || payload.avatar_url) {
    record.avatar_url = String(payload.avatarUrl || payload.avatar_url).trim();
  }

  const { data, error } = await db
    .from('profiles')
    .upsert(record, { onConflict: 'id' })
    .select('id, full_name, email, phone, avatar_url, role, city, profile_completed, is_active, created_at, updated_at')
    .single();

  if (error) {
    throw mapDatabaseError(error);
  }

  return data;
}

/**
 * Updates an authenticated user's profile & account preferences.
 */
async function updateProfile({ user, existingProfile, payload }) {
  const { fullName, phone, city } = validateProfileFields({
    fullName: payload.fullName ?? payload.full_name ?? existingProfile?.full_name,
    phone: payload.phone ?? existingProfile?.phone ?? '',
    city: payload.city ?? existingProfile?.city,
  });

  const updates = {
    full_name: fullName,
    phone,
    city,
    profile_completed: true,
  };

  if (payload.role !== undefined) {
    if (existingProfile && existingProfile.role === 'admin') {
      if (payload.role !== 'admin') {
        throw createValidationError('Admin accounts cannot change role from public settings.', 403);
      }
    } else {
      updates.role = validatePublicRole(payload.role);
    }
  }

  const db = requireSupabase({ admin: true });
  const { data, error } = await db
    .from('profiles')
    .update(updates)
    .eq('id', user.id)
    .select('id, full_name, email, phone, avatar_url, role, city, profile_completed, is_active, created_at, updated_at')
    .single();

  if (error) {
    throw mapDatabaseError(error);
  }

  return data;
}

/**
 * Validates and uploads a user's avatar to Supabase Storage.
 */
async function uploadAvatar({ user, file }) {
  if (!file) {
    throw createValidationError('Please choose an image file to upload.');
  }

  if (!ALLOWED_AVATAR_TYPES.includes(file.mimetype)) {
    throw createValidationError('Only JPEG, PNG, or WebP images are supported for profile photos.');
  }

  if (file.size > MAX_AVATAR_BYTES) {
    throw createValidationError('Profile photo must be 2 MB or smaller.');
  }

  const db = requireSupabase({ admin: true });
  const ext = file.mimetype === 'image/png' ? 'png' : file.mimetype === 'image/webp' ? 'webp' : 'jpg';
  const storagePath = `${user.id}/avatar-${Date.now()}.${ext}`;

  const { error: uploadError } = await db.storage
    .from(env.avatarBucket)
    .upload(storagePath, file.buffer, {
      contentType: file.mimetype,
      upsert: true,
    });

  if (uploadError) {
    const err = new Error(
      `Avatar upload failed: ${uploadError.message}. Ensure the "${env.avatarBucket}" bucket exists in Supabase Storage.`
    );
    err.statusCode = 502;
    throw err;
  }

  const { data: urlData } = db.storage.from(env.avatarBucket).getPublicUrl(storagePath);
  const avatarUrl = urlData?.publicUrl || '';

  const { data: updated, error: dbError } = await db
    .from('profiles')
    .update({ avatar_url: avatarUrl })
    .eq('id', user.id)
    .select('id, full_name, email, phone, avatar_url, role, city, profile_completed, is_active, created_at, updated_at')
    .single();

  if (dbError) {
    throw dbError;
  }

  return updated;
}

module.exports = {
  PUBLIC_SELECTABLE_ROLES,
  ALLOWED_AVATAR_TYPES,
  MAX_AVATAR_BYTES,
  mapDatabaseError,
  validatePublicRole,
  validateProfileFields,
  completeOnboarding,
  updateProfile,
  uploadAvatar,
};
