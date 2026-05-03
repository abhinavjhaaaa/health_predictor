'use strict';

const { analyzeHealth } = require('../services/aiService');

// ─────────────────────────────────────────────────────────────────────────────
// Input validation helpers
// ─────────────────────────────────────────────────────────────────────────────
const VALID_GENDERS    = ['male', 'female', 'other'];
const VALID_BP         = ['low', 'normal', 'high'];
const VALID_EXERCISE   = ['low', 'moderate', 'high'];

function validateInput(body) {
  const errors = [];

  const { age, gender, height, weight, bmi, bloodPressure, glucose, smoking, alcohol, exercise } = body;

  // Age
  const ageNum = Number(age);
  if (!age || isNaN(ageNum) || ageNum < 1 || ageNum > 120)
    errors.push('age must be a number between 1 and 120');

  // Gender
  if (!gender || !VALID_GENDERS.includes(String(gender).toLowerCase()))
    errors.push(`gender must be one of: ${VALID_GENDERS.join(', ')}`);

  // Height
  const hNum = Number(height);
  if (!height || isNaN(hNum) || hNum < 50 || hNum > 250)
    errors.push('height must be a number between 50 and 250 cm');

  // Weight
  const wNum = Number(weight);
  if (!weight || isNaN(wNum) || wNum < 10 || wNum > 300)
    errors.push('weight must be a number between 10 and 300 kg');

  // BMI (optional — we recalculate anyway, but validate if provided)
  if (bmi !== undefined && bmi !== null) {
    const bmiNum = Number(bmi);
    if (isNaN(bmiNum) || bmiNum < 5 || bmiNum > 100)
      errors.push('bmi must be a realistic number between 5 and 100');
  }

  // Blood pressure
  if (!bloodPressure || !VALID_BP.includes(String(bloodPressure).toLowerCase()))
    errors.push(`bloodPressure must be one of: ${VALID_BP.join(', ')}`);

  // Glucose
  const gNum = Number(glucose);
  if (!glucose || isNaN(gNum) || gNum < 30 || gNum > 600)
    errors.push('glucose must be a number between 30 and 600 mg/dL');

  // Booleans
  if (typeof smoking !== 'boolean')
    errors.push('smoking must be a boolean (true/false)');
  if (typeof alcohol !== 'boolean')
    errors.push('alcohol must be a boolean (true/false)');

  // Exercise
  if (!exercise || !VALID_EXERCISE.includes(String(exercise).toLowerCase()))
    errors.push(`exercise must be one of: ${VALID_EXERCISE.join(', ')}`);

  return errors;
}

function sanitize(body) {
  const h = Number(body.height);
  const w = Number(body.weight);
  const computedBMI = parseFloat((w / (h / 100) ** 2).toFixed(1));

  return {
    age          : Number(body.age),
    gender       : String(body.gender).toLowerCase(),
    height       : h,
    weight       : w,
    bmi          : isNaN(computedBMI) ? Number(body.bmi) : computedBMI,
    bloodPressure: String(body.bloodPressure).toLowerCase(),
    glucose      : Number(body.glucose),
    smoking      : Boolean(body.smoking),
    alcohol      : Boolean(body.alcohol),
    exercise     : String(body.exercise).toLowerCase(),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/analyze
// ─────────────────────────────────────────────────────────────────────────────
async function analyze(req, res) {
  try {
    // 1. Validate
    const errors = validateInput(req.body);
    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid input data',
        errors,
      });
    }

    // 2. Sanitize & normalise
    const data = sanitize(req.body);

    console.log(`[analyze] Request — age:${data.age} gender:${data.gender} bmi:${data.bmi} bp:${data.bloodPressure} glucose:${data.glucose}`);

    // 3. Call AI service
    const result = await analyzeHealth(data);

    // 4. Surface fallback warning if AI was unavailable
    const response = {
      success: true,
      data: {
        riskLevel       : result.riskLevel,
        riskPercentage  : result.riskPercentage,
        possibleIssues  : result.possibleIssues,
        explanation     : result.explanation,
        recommendations : result.recommendations,
      },
    };

    if (result._fallback) {
      response.warning = 'AI service temporarily unavailable. Results are offline estimates.';
    }

    console.log(`[analyze] Response — level:${result.riskLevel} score:${result.riskPercentage}% fallback:${!!result._fallback}`);

    return res.status(200).json(response);

  } catch (err) {
    console.error('[analyze] Unexpected error:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error. Please try again later.',
    });
  }
}

module.exports = { analyze };
