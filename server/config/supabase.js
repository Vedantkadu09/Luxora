const { createClient } = require('@supabase/supabase-js');
const { env, isSupabaseConfigured, isSupabaseAdminConfigured } = require('./env');

let supabasePublic = null;
let supabaseAdmin = null;

if (isSupabaseConfigured()) {
  supabasePublic = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

if (isSupabaseAdminConfigured()) {
  supabaseAdmin = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Ensures Supabase clients are initialized before database/auth operations.
 */
function requireSupabase({ admin = false } = {}) {
  if (admin) {
    if (!supabaseAdmin) {
      const err = new Error(
        'Supabase admin client is not configured. Please set SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in .env.'
      );
      err.statusCode = 503;
      throw err;
    }
    return supabaseAdmin;
  }

  if (!supabasePublic) {
    const err = new Error(
      'Supabase client is not configured. Please set SUPABASE_URL and SUPABASE_ANON_KEY in .env.'
    );
    err.statusCode = 503;
    throw err;
  }

  return supabasePublic;
}

module.exports = {
  supabasePublic,
  supabaseAdmin,
  requireSupabase,
};
