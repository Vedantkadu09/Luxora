const path = require('path');
const express = require('express');
const configRoutes = require('./routes/configRoutes');
const { apiNotFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Core middleware
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// API routes
app.use('/api', configRoutes);
app.use('/api', apiNotFoundHandler);

// Static frontend assets (plain HTML, custom CSS, Vanilla JS)
const publicDir = path.resolve(__dirname, '..', 'public');
app.use(express.static(publicDir));

// Clean page routes mapping to static HTML files
const pageRoutes = {
  '/': 'index.html',
  '/explore': 'explore.html',
  '/about': 'about.html',
  '/contact': 'contact.html',
};

Object.entries(pageRoutes).forEach(([routePath, fileName]) => {
  app.get(routePath, (_req, res) => {
    res.sendFile(path.join(publicDir, fileName));
  });
});

// Centralized error handler
app.use(errorHandler);

module.exports = app;
