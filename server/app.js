const path = require('path');
const express = require('express');
const compression = require('compression');
const configRoutes = require('./routes/configRoutes');
const authRoutes = require('./routes/authRoutes');
const profileRoutes = require('./routes/profileRoutes');
const propertyRoutes = require('./routes/propertyRoutes');
const buyerRoutes = require('./routes/buyerRoutes');
const sellerRoutes = require('./routes/sellerRoutes');
const favouriteRoutes = require('./routes/favouriteRoutes');
const enquiryRoutes = require('./routes/enquiryRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const adminRoutes = require('./routes/adminRoutes');
const aiRoutes = require('./routes/aiRoutes');
const { apiNotFoundHandler, errorHandler } = require('./middleware/errorHandler');
const {
  helmetMiddleware,
  apiLimiter,
  aiLimiter,
  writeLimiter,
} = require('./middleware/securityMiddleware');

const app = express();

// Security & compression hardening
app.disable('x-powered-by');
if (process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}
app.use(helmetMiddleware);
app.use(compression());

// Core parsers
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// API rate limiting & routes
app.use('/api', apiLimiter);
app.use('/api/ai', aiLimiter);
app.post('/api/enquiries', writeLimiter);
app.post('/api/properties/:id/report', writeLimiter);
app.post('/api/profile/onboarding', writeLimiter);

app.use('/api', configRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/buyer', buyerRoutes);
app.use('/api/seller', sellerRoutes);
app.use('/api/favourites', favouriteRoutes);
app.use('/api/enquiries', enquiryRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api', apiNotFoundHandler);

// Serve Supabase browser UMD bundle locally so plain HTML/JS works without a bundler
const supabaseUmdPath = path.resolve(
  __dirname,
  '..',
  'node_modules',
  '@supabase',
  'supabase-js',
  'dist',
  'umd',
  'supabase.js'
);
app.get('/vendor/supabase.js', (_req, res) => {
  res.sendFile(supabaseUmdPath);
});

// Static frontend assets (plain HTML, custom CSS, Vanilla JS)
const publicDir = path.resolve(__dirname, '..', 'public');
app.use(express.static(publicDir));

// Clean page routes mapping to static HTML files
const pageRoutes = {
  '/': 'index.html',
  '/explore': 'explore.html',
  '/about': 'about.html',
  '/contact': 'contact.html',
  '/reset-password': 'reset-password.html',
  '/onboarding': 'onboarding.html',
  '/profile': 'profile.html',
  '/settings': 'settings.html',
  '/buyer-dashboard': 'buyer-dashboard.html',
  '/seller-dashboard': 'seller-dashboard.html',
  '/add-property': 'add-property.html',
  '/edit-property': 'edit-property.html',
  '/my-listings': 'my-listings.html',
  '/property-details': 'property-details.html',
  '/favourites': 'favourites.html',
  '/compare': 'compare.html',
  '/enquiries': 'enquiries.html',
  '/notifications': 'notifications.html',
  '/admin': 'admin.html',
};

Object.entries(pageRoutes).forEach(([routePath, fileName]) => {
  app.get(routePath, (_req, res) => {
    res.sendFile(path.join(publicDir, fileName));
  });
});

// Branded 404 page for unmatched non-API routes
app.use((_req, res) => {
  res.status(404).sendFile(path.join(publicDir, '404.html'));
});

// Centralized error handler
app.use(errorHandler);

module.exports = app;
