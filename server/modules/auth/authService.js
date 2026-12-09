const { requireSupabase, supabaseAdmin, supabasePublic } = require('../../config/supabase');

/**
 * Verifies a Supabase JWT access token against Supabase Auth.
 * @param {string} accessToken
 * @returns {Promise<object>} Verified Supabase auth user
 */
async function verifyAccessToken(accessToken) {
  if (!accessToken || typeof accessToken !== 'string') {
    const err = new Error('Authentication token is required.');
    err.statusCode = 401;
    err.name = 'UnauthorizedError';
    throw err;
  }

  const client = requireSupabase({ admin: false });
  const { data, error } = await client.auth.getUser(accessToken);

  if (error || !data || !data.user) {
    const err = new Error('Invalid or expired authentication session.');
    err.statusCode = 401;
    err.name = 'UnauthorizedError';
    throw err;
  }

  return data.user;
}

/**
 * Fetches the user's profile row from PostgreSQL `profiles` table.
 * Uses server-side admin client when available, falling back safely.
 * @param {string} userId
 */
async function getUserProfile(userId) {
  const dbClient = supabaseAdmin || supabasePublic;
  if (!dbClient) {
    return { profile: null, profileTableReady: false };
  }

  const { data, error } = await dbClient
    .from('profiles')
    .select('id, full_name, email, phone, avatar_url, role, city, profile_completed, is_active, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    // Table may not be migrated yet (42P01 / PGRST205)
    if (error.code === '42P01' || error.code === 'PGRST205') {
      return { profile: null, profileTableReady: false };
    }
    throw error;
  }

  return { profile: data || null, profileTableReady: true };
}

module.exports = {
  verifyAccessToken,
  getUserProfile,
};
