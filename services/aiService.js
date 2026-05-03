'use strict';

const axios = require('axios');

// ─────────────────────────────────────────────────────────────────────────────
// Prompt builder
// ─────────────────────────────────────────────────────────────────────────────
function buildPrompt(data) {
  const {
    age, gender, height, weight, bmi,
    bloodPressure, glucose, smoking, alcohol, exercise,
  } = data;

  return `You are a professional health risk analysis AI assistant with deep knowledge of preventive medicine and clinical health indicators.

Analyze the following patient health profile and return a structured risk assessment.

--- PATIENT HEALTH DATA ---
Age          : ${age} years
Gender       : ${gender}
Height       : ${height} cm
Weight       : ${weight} kg
BMI          : ${bmi} (${bmiCategory(bmi)})
Blood Pressure : ${bloodPressure}
Fasting Glucose: ${glucose} mg/dL
Smoking      : ${smoking ? 'Yes' : 'No'}
Alcohol Use  : ${alcohol ? 'Yes' : 'No'}
Exercise Level : ${exercise}
----------------------------

Based on this data, produce a comprehensive health risk assessment.

IMPORTANT — Return ONLY a single valid JSON object with EXACTLY this structure (no markdown, no code fences, no extra text):
{
  "riskLevel": "Low" | "Medium" | "High",
  "riskPercentage": <integer 0-100>,
  "possibleIssues": ["<issue 1>", "<issue 2>", ...],
  "explanation": "<2-3 sentence plain-English explanation of the overall risk and main drivers>",
  "recommendations": ["<actionable tip 1>", "<actionable tip 2>", ...]
}

Guidelines:
- riskPercentage must reflect clinical severity realistically (not just a round number).
- possibleIssues: list 2-6 specific, medically grounded concerns based on the data.
- recommendations: list 3-6 concrete, prioritised lifestyle or medical steps.
- explanation: concise, empathetic, jargon-light.
- Do NOT add any text outside the JSON object.`;
}

function bmiCategory(bmi) {
  if (bmi < 18.5) return 'Underweight';
  if (bmi < 25)   return 'Normal weight';
  if (bmi < 30)   return 'Overweight';
  return 'Obese';
}

// ─────────────────────────────────────────────────────────────────────────────
// JSON extractor — handles models that wrap JSON in markdown fences
// ─────────────────────────────────────────────────────────────────────────────
function extractJSON(raw) {
  // Strip markdown code fences if present
  let cleaned = raw.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();

  // Find the outermost { … } block
  const start = cleaned.indexOf('{');
  const end   = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('No JSON object found in AI response');
  cleaned = cleaned.slice(start, end + 1);

  return JSON.parse(cleaned);
}

// ─────────────────────────────────────────────────────────────────────────────
// Validate & normalise the parsed AI payload
// ─────────────────────────────────────────────────────────────────────────────
function normalise(parsed) {
  const validLevels = ['Low', 'Medium', 'High'];

  let riskLevel = parsed.riskLevel;
  if (!validLevels.includes(riskLevel)) {
    // Attempt case-insensitive fix
    const found = validLevels.find(l => l.toLowerCase() === String(riskLevel).toLowerCase());
    riskLevel = found || 'Medium';
  }

  let riskPercentage = parseInt(parsed.riskPercentage, 10);
  if (isNaN(riskPercentage)) riskPercentage = 50;
  riskPercentage = Math.min(100, Math.max(0, riskPercentage));

  const possibleIssues = Array.isArray(parsed.possibleIssues)
    ? parsed.possibleIssues.filter(Boolean)
    : ['Unable to determine specific issues. Please consult a physician.'];

  const recommendations = Array.isArray(parsed.recommendations)
    ? parsed.recommendations.filter(Boolean)
    : ['Schedule a comprehensive health check-up with your doctor.'];

  const explanation = typeof parsed.explanation === 'string' && parsed.explanation.trim()
    ? parsed.explanation.trim()
    : 'Analysis complete. Please review the findings above and consult a healthcare professional.';

  return { riskLevel, riskPercentage, possibleIssues, explanation, recommendations };
}

// ─────────────────────────────────────────────────────────────────────────────
// Fallback response when AI is unavailable
// ─────────────────────────────────────────────────────────────────────────────
function fallbackResponse(data) {
  // Simple deterministic heuristic — mirrors the frontend's own logic
  let score = 0;
  if (data.age > 60) score += 25; else if (data.age > 45) score += 15; else if (data.age > 35) score += 8;
  const bmi = parseFloat(data.bmi);
  if (bmi >= 35) score += 20; else if (bmi >= 30) score += 14; else if (bmi >= 25) score += 7; else if (bmi < 18.5) score += 8;
  if (data.bloodPressure === 'high') score += 20; else if (data.bloodPressure === 'low') score += 8;
  if (data.glucose > 200) score += 22; else if (data.glucose > 126) score += 14; else if (data.glucose > 100) score += 6;
  if (data.smoking)  score += 15;
  if (data.alcohol)  score += 8;
  if (data.exercise === 'low') score += 10; else if (data.exercise === 'high') score -= 5;
  const pct = Math.min(100, Math.max(0, Math.round(score)));
  const lv  = pct < 33 ? 'Low' : pct < 66 ? 'Medium' : 'High';

  return {
    riskLevel: lv,
    riskPercentage: pct,
    possibleIssues: ['AI service temporarily unavailable — results are heuristic estimates.'],
    explanation: `Estimated risk score: ${pct}% (${lv}). This is a simplified offline estimate. For a full AI-powered analysis please try again shortly.`,
    recommendations: [
      'Consult a licensed healthcare professional for personalised advice.',
      'Maintain a balanced diet and regular physical activity.',
      'Schedule routine health screenings appropriate for your age and gender.',
    ],
    _fallback: true,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Google Gemini integration
// ─────────────────────────────────────────────────────────────────────────────
async function analyzeWithGemini(data) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set in environment');

  const MODELS = [
    'gemini-flash-latest',
    'gemini-2.0-flash-lite',
    'gemini-2.0-flash',
  ];

  let lastErr;
  for (const model of MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const payload = {
        contents: [{ parts: [{ text: buildPrompt(data) }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 1024,
          responseMimeType: 'application/json',
        },
        safetySettings: [
          { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
        ],
      };
      const response = await axios.post(url, payload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 25000,
      });
      const raw = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!raw) throw new Error('Empty response from Gemini');
      console.log(`[aiService] Success with model: ${model}`);
      const parsed = extractJSON(raw);
      return normalise(parsed);
    } catch (err) {
      console.warn(`[aiService] Model ${model} failed:`, err?.response?.data?.error?.message || err.message);
      lastErr = err;
    }
  }
  throw lastErr;
}

// ─────────────────────────────────────────────────────────────────────────────
// OpenAI integration
// ─────────────────────────────────────────────────────────────────────────────
async function analyzeWithOpenAI(data) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY is not set in environment');

  const url = 'https://api.openai.com/v1/chat/completions';

  const payload = {
    model: 'gpt-4o-mini',
    response_format: { type: 'json_object' },
    temperature: 0.3,
    max_tokens: 1024,
    messages: [
      {
        role: 'system',
        content: 'You are a professional health risk analysis AI. Always respond with valid JSON only.',
      },
      {
        role: 'user',
        content: buildPrompt(data),
      },
    ],
  };

  const response = await axios.post(url, payload, {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    timeout: 25000,
  });

  const raw = response.data?.choices?.[0]?.message?.content;
  if (!raw) throw new Error('Empty response from OpenAI API');

  const parsed = extractJSON(raw);
  return normalise(parsed);
}

// ─────────────────────────────────────────────────────────────────────────────
// Public entry point — dispatches to the configured provider
// ─────────────────────────────────────────────────────────────────────────────
async function analyzeHealth(data) {
  const provider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();

  try {
    if (provider === 'openai') return await analyzeWithOpenAI(data);
    return await analyzeWithGemini(data);
  } catch (err) {
    console.error(`[aiService] AI call failed (${provider}):`, err?.response?.data || err.message);
    // Throw error so frontend gracefully falls back to its local heuristic generator
    throw err;
  }
}

module.exports = { analyzeHealth };
