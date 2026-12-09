const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 3000,
  supabaseUrl: (process.env.SUPABASE_URL || '').trim(),
  supabaseAnonKey: (process.env.SUPABASE_ANON_KEY || '').trim(),
  supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
  propertyBucket: process.env.SUPABASE_PROPERTY_BUCKET || 'property-images',
  avatarBucket: process.env.SUPABASE_AVATAR_BUCKET || 'avatars',
  aiProvider: process.env.AI_PROVIDER || 'gemini',
  aiApiKey: (process.env.AI_API_KEY || '').trim(),
  aiModel: process.env.AI_MODEL || 'gemini-2.5-flash',
};

function isPlaceholder(value) {
  return (
    !value ||
    value.includes('your-project-ref') ||
    value.includes('your-supabase-')
  );
}

function isSupabaseConfigured() {
  return !isPlaceholder(env.supabaseUrl) && !isPlaceholder(env.supabaseAnonKey);
}

function isSupabaseAdminConfigured() {
  return isSupabaseConfigured() && !isPlaceholder(env.supabaseServiceRoleKey);
}

function isAiConfigured() {
  return Boolean(env.aiApiKey);
}

module.exports = {
  env,
  isSupabaseConfigured,
  isSupabaseAdminConfigured,
  isAiConfigured,
};
