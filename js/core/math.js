/**
 * Core mathematical, Bayesian, SM-2 spaced repetition, and Feynman scoring engine for CIVIL CORTEX.
 */

export function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

export function bayesUpdate(prior, pEH, pEnH) {
  const p = clamp(Number(prior) || 0.5, 0.005, 0.995);
  const a = clamp(Number(pEH) || 0.5, 0.005, 0.995);
  const b = clamp(Number(pEnH) || 0.5, 0.005, 0.995);
  const num = p * a;
  const den = num + (1 - p) * b;
  return den <= 0 ? 0.5 : clamp(num / den, 0.005, 0.995);
}

export function computeBayesTrajectory(prior, clues) {
  const exact = [clamp(prior, 0.01, 0.99)];
  let cur = exact[0];
  for (const cl of clues || []) {
    cur = bayesUpdate(cur, cl.pEH, cl.pEnH);
    exact.push(cur);
  }
  return exact;
}

export function computeBrierScore(finalProb, outcomeBool) {
  const p = clamp(Number(finalProb), 0, 1);
  const y = outcomeBool ? 1 : 0;
  return Number(((p - y) ** 2).toFixed(4));
}

export function diagnoseReversalRun(userProbs, item) {
  // userProbs: [p0, p1, p2, p3, p4] in 0..1
  const exact = computeBayesTrajectory(item.prior, item.clues);
  const finalP = userProbs[userProbs.length - 1] ?? 0.5;
  const brier = computeBrierScore(finalP, item.finalOutcome);
  const flags = [];

  (item.clues || []).forEach((cl, idx) => {
    const prevU = userProbs[idx] ?? 0.5;
    const nextU = userProbs[idx + 1] ?? prevU;
    const deltaU = nextU - prevU;
    if (cl.isNoise && Math.abs(deltaU) >= 0.08) {
      flags.push(`단서 ${idx + 1} 노이즈 과잉반응: 법률상 결론과 무관한 사정(LR=1.0)에 확률을 ${Math.round(Math.abs(deltaU) * 100)}%p 흔들었습니다.`);
    } else if (!cl.isNoise) {
      const lr = cl.pEH / cl.pEnH;
      if (lr > 1.35 && deltaU < -0.04) {
        flags.push(`단서 ${idx + 1} 방향 역행: 원고 승소 요건을 강화하는 단서(LR=${lr.toFixed(2)})에서 오히려 확률을 낮췄습니다.`);
      } else if (lr < 0.74 && deltaU > 0.04) {
        flags.push(`단서 ${idx + 1} 방향 역행: 항변·기각 방향 단서(LR=${lr.toFixed(2)})에서 오히려 확률을 높였습니다.`);
      }
    }
  });

  let tier = "정밀 법리 추론 (Superforecaster)";
  if (brier > 0.25) tier = "법리 기준점 재교정 필요";
  else if (brier > 0.12) tier = "양호한 판결 감각 (Calibrated)";

  if (flags.length === 0) {
    flags.push("요건사실 신호(Signal)와 무관한 사정(Noise)을 흔들림 없이 정확히 구별했습니다.");
  }

  return { exact, brier, tier, flags };
}

/**
 * SuperMemo SM-2 spaced repetition scheduler (quality: 0..5)
 */
export function sm2Schedule(prev, quality, nowMs = Date.now()) {
  const q = clamp(Math.round(quality), 0, 5);
  let reps = prev?.reps ?? 0;
  let intervalDays = prev?.intervalDays ?? 0;
  let ef = prev?.ef ?? 2.5;

  if (q < 3) {
    reps = 0;
    intervalDays = 1;
  } else {
    if (reps === 0) intervalDays = 1;
    else if (reps === 1) intervalDays = 3;
    else intervalDays = Math.min(180, Math.round(intervalDays * ef));
    reps += 1;
  }

  ef = Math.max(1.3, Number((ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2)));
  const dueAt = q < 3 ? nowMs : nowMs + intervalDays * 86400 * 1000;

  return {
    reps,
    intervalDays,
    ef,
    lastQuality: q,
    updatedAt: nowMs,
    dueAt,
  };
}

/**
 * Evaluates user's 3-line Feynman legal deconstruction with anti-copy-paste guard.
 */
export function scoreFeynmanAttempt({ premise, criterion, conclusion }, item) {
  const p = String(premise || "").trim();
  const c = String(criterion || "").trim();
  const r = String(conclusion || "").trim();
  const combined = `${p} ${c} ${r}`.trim();
  const notes = [];

  if (p.length < 12 || c.length < 15 || r.length < 12) {
    return {
      ok: false,
      score: 0,
      matchedKeywords: [],
      missingKeywords: item.mustKeywords || [],
      notes: ["전제·핵심 기준·결론 3줄을 각각 한 문장(12~15자 이상)으로 직접 작성해 주세요."],
    };
  }

  // Anti-verbatim-copy guard against doctrineText
  const normDoc = String(item.doctrineText || "").replace(/\s+/g, "");
  const normSub = combined.replace(/\s+/g, "");
  if (normSub.length >= 35 && normDoc.includes(normSub.slice(0, 35))) {
    return {
      ok: false,
      score: 15,
      matchedKeywords: [],
      missingKeywords: item.mustKeywords || [],
      notes: ["원문을 그대로 복사해 붙여넣지 말고 자신의 언어로 압축해 보세요(파인만 인출 효과 보호)."],
    };
  }

  const matched = [];
  const missing = [];
  for (const kw of item.mustKeywords || []) {
    const cleanKw = kw.replace(/\s+/g, "");
    if (normSub.includes(cleanKw) || combined.includes(kw)) matched.push(kw);
    else missing.push(kw);
  }

  const kwRatio = (item.mustKeywords?.length || 0) > 0 ? matched.length / item.mustKeywords.length : 1;
  const lengthBonus = Math.min(25, Math.round((p.length + c.length + r.length) / 6));
  const score = clamp(Math.round(kwRatio * 75 + lengthBonus), 10, 100);

  if (missing.length === 0) {
    notes.push("핵심 법리 메커니즘 키워드를 모두 포착해 완벽한 3줄 논리 뼈대를 완성했습니다.");
  } else {
    notes.push(`보강하면 더 완벽해질 핵심 어구: ${missing.join(", ")}`);
  }

  return {
    ok: true,
    score,
    matchedKeywords: matched,
    missingKeywords: missing,
    notes,
  };
}
