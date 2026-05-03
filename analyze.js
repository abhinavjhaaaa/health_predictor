'use strict';

const express  = require('express');
const router   = express.Router();
const { analyze } = require('../controllers/analyzeController');

// POST /api/analyze
router.post('/', analyze);

// Health-check for this route
router.get('/ping', (_req, res) => res.json({ ok: true, route: '/api/analyze' }));

module.exports = router;
