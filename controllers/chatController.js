'use strict';

const axios = require('axios');

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/chat
// ─────────────────────────────────────────────────────────────────────────────
async function chat(req, res) {
  const { message, context } = req.body;

  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ success: false, message: 'message is required' });
  }

  try {
    const reply = await callGeminiChat(message.trim(), context || '');
    return res.json({ success: true, reply });
  } catch (err) {
    console.error('[chatController] AI chat error:', err?.response?.data || err.message);
    // Return a safe fallback so the frontend's local KB takes over
    return res.status(500).json({ success: false, message: 'AI chat temporarily unavailable' });
  }
}

async function callGeminiChat(message, context) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY not set');

  const MODELS = [
    'gemini-flash-latest',
    'gemini-2.0-flash-lite',
    'gemini-2.0-flash',
  ];

  const prompt = `You are HealthAI, a friendly and knowledgeable AI health assistant. You provide clear, empathetic, evidence-based health guidance. You are NOT a substitute for professional medical advice — always remind users to consult a doctor for clinical decisions.

${context ? `CONTEXT — This user's recent health analysis:\n${context}\n` : ''}
USER QUESTION: ${message}

Respond concisely (2-4 sentences). Be warm, helpful, and medically accurate. Do not use markdown formatting — plain text only.`;

  const payload = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.5, maxOutputTokens: 300 },
    safetySettings: [
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_ONLY_HIGH' },
    ],
  };

  let lastErr;
  for (const model of MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const response = await axios.post(url, payload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 20000,
      });
      const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error('Empty response from Gemini');
      return text.trim();
    } catch (err) {
      console.warn(`[chat] Model ${model} failed:`, err?.response?.data?.error?.message || err.message);
      lastErr = err;
    }
  }
  throw lastErr;
}

module.exports = { chat };
