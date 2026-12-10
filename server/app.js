const path = require('path');
const express = require('express');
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

const app = express();

// Core middleware
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// API routes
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

// Centralized error handler
app.use(errorHandler);

module.exports = app;
