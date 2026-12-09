const express = require('express');
const {
  env,
  isSupabaseConfigured,
  isSupabaseAdminConfigured,
  isAiConfigured,
} = require('../config/env');

const router = express.Router();

/**
 * GET /api/health
 * Basic health check and integration readiness status.
 */
router.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'LUXORA API',
    environment: env.nodeEnv,
    supabaseConfigured: isSupabaseConfigured(),
    supabaseAdminConfigured: isSupabaseAdminConfigured(),
    aiConfigured: isAiConfigured(),
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /api/config
 * Returns strictly public client configuration (never secret keys).
 */
router.get('/config', (_req, res) => {
  const configured = isSupabaseConfigured();

  res.json({
    appName: 'LUXORA',
    supabaseConfigured: configured,
    supabaseUrl: configured ? env.supabaseUrl : null,
    supabaseAnonKey: configured ? env.supabaseAnonKey : null,
  });
});

module.exports = router;
