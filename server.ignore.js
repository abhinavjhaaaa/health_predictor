'use strict';

// ─── Load env vars first ───────────────────────────────────────────────────
require('dotenv').config();

const path         = require('path');
const express      = require('express');
const cors         = require('cors');
const analyzeRoute = require('./routes/analyze');
const chatRoute    = require('./routes/chat');

const app  = express();
const PORT = process.env.PORT || 3000;

// ─────────────────────────────────────────────────────────────────────────────
// CORS
// ─────────────────────────────────────────────────────────────────────────────
const rawOrigins = process.env.ALLOWED_ORIGINS || '*';
const corsOptions = rawOrigins === '*'
  ? { origin: '*' }
  : {
      origin: rawOrigins.split(',').map(o => o.trim()),
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    };

app.use(cors(corsOptions));
app.options('*', cors(corsOptions)); // pre-flight for all routes

// ─────────────────────────────────────────────────────────────────────────────
// Body parsing
// ─────────────────────────────────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// ─────────────────────────────────────────────────────────────────────────────
// Request logger (lightweight, no dependency)
// ─────────────────────────────────────────────────────────────────────────────
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  next();
});

// ─────────────────────────────────────────────────────────────────────────────
// API Routes
// ─────────────────────────────────────────────────────────────────────────────
app.use('/api/analyze', analyzeRoute);
app.use('/api/chat',    chatRoute);

// Root health-check (JSON)
app.get('/health', (_req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

// ─────────────────────────────────────────────────────────────────────────────
// Serve frontend (index.html + static assets from project root)
// ─────────────────────────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname)));

// Catch-all: serve index.html for any non-API route
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ─────────────────────────────────────────────────────────────────────────────
// 404 handler (API routes only — unreachable for static, kept for safety)
// ─────────────────────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// ─────────────────────────────────────────────────────────────────────────────
// Global error handler
// ─────────────────────────────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('[GlobalError]', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error',
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Start
// ─────────────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('╔═══════════════════════════════════════════╗');
  console.log('║       HealthAI Backend — Running          ║');
  console.log(`║  URL      : http://localhost:${PORT}          ║`);
  console.log(`║  Provider : ${(process.env.AI_PROVIDER || 'gemini').padEnd(30)}║`);
  console.log('╚═══════════════════════════════════════════╝');
});

module.exports = app; // exported for testing
