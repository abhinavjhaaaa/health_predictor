// ═══════════════════════════════════════════════════════════════════════════
//  FRONTEND INTEGRATION PATCH
//  Copy these two replacements into your existing HTML file.
//  Only the two sections marked below need to change — everything else stays.
// ═══════════════════════════════════════════════════════════════════════════

// ─── 1. Replace the computeRisk() call inside the submit handler ───────────
//
//  FIND this block (around line with "Simulate API latency"):
//
//    // Simulate API latency — replace with real fetch() call
//    await new Promise(r=>setTimeout(r,1800));
//
//    const data={age:+ageEl.value,...};
//    const pct=computeRisk(data),lv=riskLevel(pct);
//    const issues=genIssues(data),recs=genRecs(data,lv),explain=genExplain(data,pct,lv);
//
//  REPLACE IT WITH:

  const formData = {
    age          : +ageEl.value,
    gender       : genderEl.value,
    height       : +heightEl.value,
    weight       : +weightEl.value,
    bmi          : calcBMI(),
    bloodPressure: bpEl.value,          // frontend field is `bp`, backend expects `bloodPressure`
    glucose      : +glucoseEl.value,
    exercise     : exerciseEl.value,
    smoking      : smokingEl.checked,
    alcohol      : alcoholEl.checked,
  };

  let aiData;
  try {
    const res = await fetch('http://localhost:3000/api/analyze', {
      method : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body   : JSON.stringify(formData),
    });

    const json = await res.json();

    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Server error');
    }

    aiData = json.data;
  } catch (err) {
    console.error('API error — falling back to local engine:', err);
    // Graceful degradation: fall back to local heuristic
    const pctFb  = computeRisk({ ...formData, bmi: formData.bmi });
    const lvFb   = riskLevel(pctFb);
    aiData = {
      riskLevel      : lvFb,
      riskPercentage : pctFb,
      possibleIssues : genIssues(formData),
      recommendations: genRecs(formData, lvFb),
      explanation    : genExplain(formData, pctFb, lvFb),
    };
  }

  // Map AI response to the variables the rest of the code expects
  const data    = { ...formData };
  const pct     = aiData.riskPercentage;
  const lv      = aiData.riskLevel;
  const issues  = aiData.possibleIssues;
  const recs    = aiData.recommendations;
  const explain = aiData.explanation;

// ─── 2. Update the explainTxt setter ──────────────────────────────────────
//
//  FIND:    $('explainTxt').textContent=explain;
//  CHANGE TO (already a string, no change needed — just make sure `explain`
//             points to aiData.explanation as mapped above, which it does).
//
//  No other changes required in the frontend.
// ═══════════════════════════════════════════════════════════════════════════
