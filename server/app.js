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

// Centralized error handler
app.use(errorHandler);

module.exports = app;
