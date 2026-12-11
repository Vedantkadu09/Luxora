const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const { env } = require('../config/env');

function buildConnectSources() {
  const sources = ["'self'", 'https://*.supabase.co', 'wss://*.supabase.co'];
  if (env.supabaseUrl && env.supabaseUrl.startsWith('http')) {
    sources.push(env.supabaseUrl);
    sources.push(env.supabaseUrl.replace(/^http/, 'ws'));
  }
  return [...new Set(sources)];
}

const helmetMiddleware = helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: [
        "'self'",
        'data:',
        'blob:',
        'https://*.supabase.co',
        'https://*.googleusercontent.com',
      ],
      connectSrc: buildConnectSources(),
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      // Keep null so local Docker HTTP at http://localhost:3000 does not upgrade assets to HTTPS
      upgradeInsecureRequests: null,
    },
  },
  // Enable HSTS only behind HTTPS production reverse proxies when explicitly opted in
  strictTransportSecurity: process.env.ENABLE_HSTS === 'true',
  crossOriginEmbedderPolicy: false,
});

function createRateLimiter({ windowMs, limit, message }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: 'RateLimitError',
        message,
      });
    },
  });
}

const apiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  message: 'Too many API requests from this client. Please try again in a few minutes.',
});

const aiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 35,
  message: 'AI request rate limit reached. Please wait a few minutes before trying again.',
});

const writeLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  message: 'Too many submissions from this client. Please wait a few minutes and try again.',
});

module.exports = {
  helmetMiddleware,
  apiLimiter,
  aiLimiter,
  writeLimiter,
};
