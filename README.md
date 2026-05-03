# HealthAI Backend

Node.js / Express backend that powers the **AI Health Risk Predictor** frontend.  
Supports **Google Gemini** (default) and **OpenAI** as AI providers.

---

## Project Structure

```
healthai-backend/
├── server.js                    # Express app entry point
├── package.json
├── .env.example                 # Template — copy to .env
├── frontend-integration-patch.js  # Exact changes needed in your HTML
├── routes/
│   └── analyze.js               # POST /api/analyze route
├── controllers/
│   └── analyzeController.js     # Input validation & request handling
└── services/
    └── aiService.js             # Gemini / OpenAI integration + fallback
```

---

## Quick Start

### 1. Install dependencies
```bash
cd healthai-backend
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
```
Edit `.env` and add your AI API key:

```env
PORT=3000
AI_PROVIDER=gemini          # or: openai

# Gemini (https://aistudio.google.com/app/apikey)
GEMINI_API_KEY=AIza...

# OpenAI alternative (https://platform.openai.com/api-keys)
OPENAI_API_KEY=sk-...

ALLOWED_ORIGINS=*           # restrict in production, e.g. https://yourdomain.com
```

### 3. Start the server
```bash
# Production
npm start

# Development (auto-restart on file changes)
npm run dev
```

Server starts at **http://localhost:3000**

---

## API Reference

### `POST /api/analyze`

**Request body (JSON):**
```json
{
  "age": 45,
  "gender": "male",
  "height": 175,
  "weight": 85,
  "bmi": 27.8,
  "bloodPressure": "high",
  "glucose": 115,
  "smoking": false,
  "alcohol": true,
  "exercise": "low"
}
```

| Field | Type | Values |
|---|---|---|
| age | number | 1 – 120 |
| gender | string | `male` / `female` / `other` |
| height | number | 50 – 250 cm |
| weight | number | 10 – 300 kg |
| bmi | number | auto-calculated on server |
| bloodPressure | string | `low` / `normal` / `high` |
| glucose | number | 30 – 600 mg/dL |
| smoking | boolean | true / false |
| alcohol | boolean | true / false |
| exercise | string | `low` / `moderate` / `high` |

**Success response:**
```json
{
  "success": true,
  "data": {
    "riskLevel": "Medium",
    "riskPercentage": 54,
    "possibleIssues": [
      "Hypertension — elevated cardiovascular risk",
      "Pre-diabetic glucose range — monitor regularly"
    ],
    "explanation": "Your profile shows moderate cardiovascular risk driven primarily by elevated blood pressure and borderline glucose. Lifestyle adjustments can meaningfully reduce these risks.",
    "recommendations": [
      "Increase physical activity to 150 min/week of moderate aerobic exercise.",
      "Reduce sodium intake to under 2.3g per day.",
      "Monitor blood glucose quarterly and discuss results with your physician."
    ]
  }
}
```

**Error response (400):**
```json
{
  "success": false,
  "message": "Invalid input data",
  "errors": ["age must be a number between 1 and 120"]
}
```

**Other endpoints:**
- `GET /`             — service info
- `GET /health`       — uptime check
- `GET /api/analyze/ping` — route check

---

## Connecting to the Frontend

Open `frontend-integration-patch.js` — it shows the **exact code block to replace** in your HTML file. In summary:

1. Find the `// Simulate API latency` comment in your `<script>` section.
2. Replace that block with the `fetch('http://localhost:3000/api/analyze', ...)` call shown in the patch file.
3. Map `aiData.riskPercentage`, `aiData.riskLevel`, etc. to the variables the rest of the render code already uses.

The frontend keeps its local `computeRisk()` / `genIssues()` / `genRecs()` functions as an automatic fallback — if the API is unreachable the app still works offline.

---

## Switching AI Providers

In `.env`:
```env
AI_PROVIDER=openai     # switch to OpenAI
OPENAI_API_KEY=sk-...
```
Restart the server. No code changes needed.

---

## Production Checklist

- [ ] Set `ALLOWED_ORIGINS` to your frontend's exact domain
- [ ] Use a process manager: `pm2 start server.js --name healthai`
- [ ] Put behind HTTPS (nginx / Caddy reverse proxy)
- [ ] Add rate limiting: `npm install express-rate-limit`
- [ ] Rotate API keys periodically
