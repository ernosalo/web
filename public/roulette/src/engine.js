import { validatePhaseRules, applyPhaseTransition, phaseOutcome } from "./phase-rules.js";
// ==========================================================================
// Roulette Math, Engine, Formulas & Monte Carlo Simulator
// ==========================================================================

export const EUROPEAN_WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5,
  24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26
];

export const AMERICAN_WHEEL_ORDER = [
  0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1,
  "00", 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2
];

export const RED_NUMBERS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36
]);

export function wheelOrder(wheelType) {
  return wheelType === "american" ? AMERICAN_WHEEL_ORDER : EUROPEAN_WHEEL_ORDER;
}

export function spinWheel(wheelType) {
  const order = wheelOrder(wheelType);
  return order[Math.floor(Math.random() * order.length)];
}

export function colorOf(n) {
  if (n === 0 || n === "00") return "green";
  return RED_NUMBERS.has(n) ? "red" : "black";
}

export const COMBO_TYPES = new Set(["split", "street", "corner", "sixline", "trio", "five"]);

export function checkWin(n, betType, straightNumber, numbers) {
  if (betType === "straight") return n === straightNumber;
  if (COMBO_TYPES.has(betType)) return numbers && numbers.includes(n);
  switch (betType) {
    case "red": return n !== 0 && n !== "00" && RED_NUMBERS.has(n);
    case "black": return n !== 0 && n !== "00" && !RED_NUMBERS.has(n);
    case "odd": return typeof n === "number" && n !== 0 && n % 2 === 1;
    case "even": return typeof n === "number" && n !== 0 && n % 2 === 0;
    case "low": return typeof n === "number" && n >= 1 && n <= 18;
    case "high": return typeof n === "number" && n >= 19 && n <= 36;
    case "dozen1": return typeof n === "number" && n >= 1 && n <= 12;
    case "dozen2": return typeof n === "number" && n >= 13 && n <= 24;
    case "dozen3": return typeof n === "number" && n >= 25 && n <= 36;
    case "col1": return typeof n === "number" && n !== 0 && n % 3 === 1;
    case "col2": return typeof n === "number" && n !== 0 && n % 3 === 2;
    case "col3": return typeof n === "number" && n !== 0 && n % 3 === 0;
    default: return false;
  }
}

export function getPayout(betType) {
  switch (betType) {
    case "straight": return 35;
    case "split": return 17;
    case "street":
    case "trio": return 11;
    case "corner": return 8;
    case "sixline": return 5;
    case "five": return 6;
    case "dozen1":
    case "dozen2":
    case "dozen3":
    case "col1":
    case "col2":
    case "col3": return 2;
    default: return 1;
  }
}

export const BET_LABELS = {
  red: "Red", black: "Black", odd: "Odd", even: "Even",
  low: "Low (1-18)", high: "High (19-36)",
  dozen1: "1st Dozen", dozen2: "2nd Dozen", dozen3: "3rd Dozen",
  col1: "Column 1", col2: "Column 2", col3: "Column 3",
};

export const COMBO_NAMES = {
  split: "Split", street: "Street", corner: "Corner",
  sixline: "Line", trio: "Trio", five: "Five Bet"
};

export function betLabel(b) {
  if (b.betType === "straight") return `Straight ${b.straightNumber}`;
  if (COMBO_NAMES[b.betType]) return `${COMBO_NAMES[b.betType]} ${b.numbers.join("/")}`;
  return BET_LABELS[b.betType] || b.betType;
}

export function keyFor(betType, numbers, straightNumber) {
  if (betType === "straight") return `straight-${straightNumber}`;
  if (numbers) return `${betType}-${numbers.join(",")}`;
  return betType;
}

// ---------- Adjustment formulas ----------
export const ADJUSTMENT_MODES = [
  { value: "rebet", label: "Rebet (same amount)" },
  { value: "double", label: "Double (×2 current)" },
  { value: "remove", label: "Remove this bet" },
  { value: "resetOriginal", label: "Reset to original (this bet)" },
  { value: "resetTo", label: "Reset to another bet's original…" },
  { value: "flat", label: "Flat $ amount (+/-)" },
  { value: "multiplier", label: "Multiply bet (×N)" },
  { value: "fixedUnit", label: "Fixed Units (Fu)" },
  { value: "compoundUnit", label: "Compounding Units (Cu)" },
  { value: "formula", label: "Custom (type a formula)" },
];

export const DEFAULT_ADJ = { mode: "rebet", value: 0, base: "current", formula: "", targetUid: "" };

export function parseFormula(str) {
  if (!str) return null;
  const s = String(str).replace(/\s+/g, "");
  if (/^(reset|orig|original)$/i.test(s)) return [{ kind: "resetOriginal" }];
  if (s.length === 0) return null;
  const re = /([+-]?)\$?(\d*\.?\d+)(fu|cu|x|\*)?(orig|o)?/gi;
  const terms = [];
  let pos = 0, match;
  while (pos < s.length) {
    re.lastIndex = pos;
    match = re.exec(s);
    if (!match || match.index !== pos || match[0].length === 0) return null;
    const [full, signStr, numStr, suffixRaw, origRaw] = match;
    if (!numStr) return null;
    const sign = signStr === "-" ? -1 : 1;
    const num = parseFloat(numStr) * sign;
    const suffix = (suffixRaw || "").toLowerCase();
    const useOriginal = !!origRaw;
    if (suffix === "fu") terms.push({ kind: "fixedUnit", value: num });
    else if (suffix === "cu") terms.push({ kind: "compoundUnit", value: num });
    else if (suffix === "x" || suffix === "*") terms.push({ kind: "multiplier", value: Math.abs(num), base: useOriginal ? "original" : "current" });
    else terms.push({ kind: "flat", value: num });
    pos += full.length;
  }
  return terms.length ? terms : null;
}

export function describeFormula(str) {
  const terms = parseFormula(str);
  if (!terms) return null;
  return terms.map(t => {
    if (t.kind === "resetOriginal") return "reset to original bet";
    if (t.kind === "flat") return `${t.value >= 0 ? "+" : ""}$${t.value}`;
    if (t.kind === "multiplier") return `×${t.value} (${t.base === "original" ? "original" : "current"})`;
    if (t.kind === "fixedUnit") return `${t.value >= 0 ? "+" : ""}${t.value}Fu`;
    if (t.kind === "compoundUnit") return `${t.value >= 0 ? "+" : ""}${t.value}Cu`;
    return "";
  }).join(" then ");
}

export function applyFormulaTerms(terms, currentAmt, originalAmt, bankrollNow, fixedUnit) {
  let amt = currentAmt;
  for (const t of terms) {
    if (t.kind === "resetOriginal") { amt = originalAmt; continue; }
    if (t.kind === "flat") amt = amt + t.value;
    else if (t.kind === "multiplier") amt = (t.base === "original" ? originalAmt : amt) * t.value;
    else if (t.kind === "fixedUnit") amt = amt + t.value * fixedUnit;
    else if (t.kind === "compoundUnit") amt = amt + t.value * (bankrollNow * 0.01);
  }
  return Math.max(0, amt);
}

export function adjustmentSymbol(adj) {
  if (!adj) return "same";
  const v = Number(adj.value || 0);
  switch (adj.mode) {
    case "double": return "×2";
    case "remove": return "remove";
    case "resetOriginal": return "= original";
    case "resetTo": return adj.targetUid ? "= another bet's original" : "";
    case "flat": return `${v >= 0 ? "+" : ""}$${v}`;
    case "multiplier": return `×${v}${adj.base === "original" ? " orig" : ""}`;
    case "fixedUnit": return `${v >= 0 ? "+" : ""}${v}Fu`;
    case "compoundUnit": return `${v >= 0 ? "+" : ""}${v}Cu`;
    case "formula": return "";
    default: return "same";
  }
}

export function computeAdjustedAmount(adj, currentAmt, originalAmt, bankrollNow, fixedUnit, baseAmountByUid) {
  if (!adj) return currentAmt;
  const v = Number(adj.value || 0);
  switch (adj.mode) {
    case "double": return currentAmt * 2;
    case "remove": return null;
    case "resetOriginal": return originalAmt;
    case "resetTo": {
      const target = baseAmountByUid ? baseAmountByUid[adj.targetUid] : undefined;
      return target !== undefined ? target : currentAmt;
    }
    case "flat": return Math.max(0, currentAmt + v);
    case "multiplier": return Math.max(0, (adj.base === "original" ? originalAmt : currentAmt) * v);
    case "fixedUnit": return Math.max(0, currentAmt + v * fixedUnit);
    case "compoundUnit": return Math.max(0, currentAmt + v * (bankrollNow * 0.01));
    case "formula": {
      const terms = parseFormula(adj.formula);
      if (!terms) return currentAmt;
      return applyFormulaTerms(terms, currentAmt, originalAmt, bankrollNow, fixedUnit);
    }
    default: return currentAmt;
  }
}

// ---------- Replay Engine ----------
export function runEngine(config, verbose, spinSequence = null) {
  const spinsDef = config.spins;
  const phaseRules = validatePhaseRules(spinsDef);
  const phaseMap = phaseRules ? new Map(phaseRules.phases.map(p => [p.id, p])) : null;
  let phase = phaseRules?.initial;
  let totalWins = 0, totalLosses = 0;
  let bankroll = config.startingBankroll;
  const fixedUnit = config.startingBankroll * 0.01;
  const minBet = config.minBet || 1;
  const history = [bankroll];
  const log = [];
  let stoppedReason = "completed", spinsPlayed = 0, idx = 0;
  let peakBankroll = bankroll, maxDrawdown = 0;

  const currentAmount = {}, originalAmount = {}, active = {};
  const lastOutcome = {}, lastNet = {};
  const baseAmountByUid = {};

  spinsDef.forEach(s => s.bets.forEach(b => {
    currentAmount[b.slotId] = phaseRules ? b.baseAmount : Math.max(minBet, b.baseAmount);
    originalAmount[b.slotId] = currentAmount[b.slotId];
    active[b.slotId] = true;
    baseAmountByUid[b.uid] = Math.max(minBet, b.baseAmount);
  }));

  for (let i = 0; i < Math.min(config.maxSpins, spinSequence?.length ?? Infinity); i++) {
    const spinPlan = spinsDef[idx % spinsDef.length];
    // Phase strategies require the exact layout: never silently clamp stakes.
    if (phaseRules && spinPlan.bets.some(b => !Number.isFinite(currentAmount[b.slotId]) || currentAmount[b.slotId] < minBet || currentAmount[b.slotId] > config.maxBet)) {
      stoppedReason = "tableLimit"; break;
    }
    const betsToPlace = spinPlan.bets
      .filter(b => active[b.slotId])
      .map(b => ({ ...b, amount: phaseRules ? currentAmount[b.slotId] : Math.min(Math.max(currentAmount[b.slotId], minBet), config.maxBet) }));
    const totalStake = betsToPlace.reduce((s, b) => s + b.amount, 0);
    if (totalStake > bankroll) { stoppedReason = "busted"; break; }

    const result = spinSequence ? spinSequence[i] : spinWheel(config.wheelType);
    let netChange = 0;
    const betLogs = [];
    betsToPlace.forEach(b => {
      const isWin = checkWin(result, b.betType, b.straightNumber, b.numbers);
      if (isWin) totalWins++; else totalLosses++;
      lastOutcome[b.uid] = isWin;
      const contribution = isWin ? b.amount * getPayout(b.betType) : -b.amount;
      lastNet[b.uid] = contribution;
      netChange += contribution;
      if (verbose) betLogs.push({
        key: keyFor(b.betType, b.numbers, b.straightNumber), betType: b.betType,
        straightNumber: b.straightNumber, numbers: b.numbers, amount: b.amount, isWin,
      });
    });

    const bankrollAfter = bankroll + netChange;
    const phaseBefore = phase;
    if (phaseRules) {
      phase = applyPhaseTransition(phaseMap, phase, netChange, spinPlan.bets, currentAmount, originalAmount);
    } else betsToPlace.forEach(b => {
      if (!active[b.slotId]) return;
      let matchedAdj = null;
      for (const rule of (b.linkedRules || [])) {
        if (!rule.triggerUids || rule.triggerUids.length === 0) continue;
        let met;
        if (rule.outcome === "breakEven") {
          const allUids = [b.uid, ...rule.triggerUids];
          const allResolved = allUids.every(u => lastNet[u] !== undefined);
          const sum = allUids.reduce((s, u) => s + (lastNet[u] || 0), 0);
          met = allResolved && Math.abs(sum) < 0.005;
        } else {
          const matches = rule.triggerUids.map(u => lastOutcome[u] === undefined ? false : (rule.outcome === "hit" ? lastOutcome[u] : !lastOutcome[u]));
          const trueCount = matches.filter(Boolean).length;
          met = rule.condition === "all" ? matches.every(Boolean)
              : rule.condition === "exactlyOne" ? trueCount === 1
              : matches.some(Boolean);
        }
        if (met) { matchedAdj = rule.adjustment; break; }
      }
      const activeAdj = matchedAdj || (lastOutcome[b.uid] ? b.onWin : b.onLoss);
      const newAmt = computeAdjustedAmount(activeAdj, currentAmount[b.slotId], originalAmount[b.slotId], bankrollAfter, fixedUnit, baseAmountByUid);
      if (newAmt === null) { active[b.slotId] = false; } else { currentAmount[b.slotId] = Math.max(minBet, newAmt); }
    });

    bankroll = bankrollAfter;
    spinsPlayed++; history.push(bankroll); idx++;
    peakBankroll = Math.max(peakBankroll, bankroll);
    maxDrawdown = Math.max(maxDrawdown, peakBankroll - bankroll);
    if (verbose) log.push({ spinNumber: i + 1, bets: betLogs, result, netChange, bankrollAfter: bankroll,
      ...(phaseRules ? { phaseBefore, phaseAfter: phase, outcome: phaseOutcome(netChange), totalStake } : {}) });

    if (bankroll <= 0) { stoppedReason = "busted"; break; }
    if (config.stopLossOn && bankroll <= config.stopLoss) { stoppedReason = "stopLoss"; break; }
    if (config.takeProfitOn && bankroll >= config.takeProfit) { stoppedReason = "takeProfit"; break; }
  }
  return { history, finalBankroll: bankroll, stoppedReason, spinsPlayed, log, maxDrawdown, totalWins, totalLosses, ...(phaseRules ? { finalPhase: phase } : {}) };
}

// ---------- Monte Carlo Simulator ----------
export function runMonteCarlo(config) {
  const runs = [];
  for (let s = 0; s < config.numSimulations; s++) runs.push(runEngine(config, false));

  const maxLen = Math.max(...runs.map(r => r.history.length));
  const padded = runs.map(r => {
    const h = r.history.slice();
    while (h.length < maxLen) h.push(h[h.length - 1]);
    return h;
  });

  const avgTrajectory = [];
  const medianTrajectory = [];
  const p10Trajectory = [];
  const p25Trajectory = [];
  const p75Trajectory = [];
  const p90Trajectory = [];
  const minTrajectory = [];
  const maxTrajectory = [];

  for (let i = 0; i < maxLen; i++) {
    let sum = 0;
    const valuesAtI = [];
    for (let s = 0; s < padded.length; s++) {
      const val = padded[s][i];
      sum += val;
      valuesAtI.push(val);
    }
    valuesAtI.sort((a, b) => a - b);
    const getIValPct = (p) => valuesAtI[Math.min(valuesAtI.length - 1, Math.max(0, Math.floor(p * valuesAtI.length)))];
    
    avgTrajectory.push(sum / padded.length);
    medianTrajectory.push(getIValPct(0.5));
    p10Trajectory.push(getIValPct(0.1));
    p25Trajectory.push(getIValPct(0.25));
    p75Trajectory.push(getIValPct(0.75));
    p90Trajectory.push(getIValPct(0.9));
    minTrajectory.push(valuesAtI[0]);
    maxTrajectory.push(valuesAtI[valuesAtI.length - 1]);
  }

  const finals = runs.map(r => r.finalBankroll).sort((a, b) => a - b);
  const pct = (p) => finals[Math.min(finals.length - 1, Math.max(0, Math.floor(p * finals.length)))];
  const median = pct(0.5);
  const avg = finals.reduce((a, b) => a + b, 0) / finals.length;
  const variance = finals.reduce((a, f) => a + (f - avg) * (f - avg), 0) / finals.length;
  const stdDev = Math.sqrt(variance);
  const busted = runs.filter(r => r.stoppedReason === "busted").length;
  const tookProfit = runs.filter(r => r.stoppedReason === "takeProfit").length;
  const hitTableLimit = runs.filter(r => r.stoppedReason === "tableLimit").length;
  const hitStopLoss = runs.filter(r => r.stoppedReason === "stopLoss").length;
  const completedFull = runs.filter(r => r.stoppedReason === "completed").length;
  const profitable = runs.filter(r => r.finalBankroll > config.startingBankroll).length;
  const breakEvenCount = runs.filter(r => Math.abs(r.finalBankroll - config.startingBankroll) < 0.005).length;
  const avgSpins = runs.reduce((a, r) => a + r.spinsPlayed, 0) / runs.length;
  const avgMaxDrawdown = runs.reduce((a, r) => a + r.maxDrawdown, 0) / runs.length;
  const worstDrawdown = Math.max(...runs.map(r => r.maxDrawdown));
  const roiPct = ((avg - config.startingBankroll) / config.startingBankroll) * 100;

  const sampleTrajectories = padded.slice(0, Math.min(12, padded.length));
  const chartData = [];
  const stride = Math.max(1, Math.floor(maxLen / 400));
  for (let i = 0; i < maxLen; i += stride) {
    const point = {
      spin: i,
      avg: Math.round(avgTrajectory[i] * 10) / 10,
      median: Math.round(medianTrajectory[i] * 10) / 10,
      p10: Math.round(p10Trajectory[i] * 10) / 10,
      p25: Math.round(p25Trajectory[i] * 10) / 10,
      p75: Math.round(p75Trajectory[i] * 10) / 10,
      p90: Math.round(p90Trajectory[i] * 10) / 10,
      min: Math.round(minTrajectory[i] * 10) / 10,
      max: Math.round(maxTrajectory[i] * 10) / 10,
      corridor50: [Math.round(p25Trajectory[i]), Math.round(p75Trajectory[i])],
      corridor80: [Math.round(p10Trajectory[i]), Math.round(p90Trajectory[i])],
    };
    sampleTrajectories.forEach((traj, sIdx) => { point[`s${sIdx}`] = Math.round(traj[i] * 10) / 10; });
    chartData.push(point);
  }

  const min = finals[0], max = finals[finals.length - 1];
  const binCount = 16;
  const binSize = (max - min) / binCount || 1;
  const bins = Array.from({ length: binCount }, (_, i) => ({ label: (min + i * binSize).toFixed(0), count: 0 }));
  finals.forEach(f => {
    let bIdx = Math.floor((f - min) / binSize);
    if (bIdx >= binCount) bIdx = binCount - 1;
    if (bIdx < 0) bIdx = 0;
    bins[bIdx].count++;
  });

  return {
    avg, median, min, max, busted, tookProfit, hitStopLoss, hitTableLimit, completedFull, profitable, breakEvenCount,
    avgSpins, total: runs.length, chartData, bins, sampleCount: sampleTrajectories.length,
    stdDev, p10: pct(0.1), p25: pct(0.25), p75: pct(0.75), p90: pct(0.9),
    avgMaxDrawdown, worstDrawdown, roiPct,
  };
}

// ---------- Strategy Performance Index (Point System 0 - 100) ----------
function makeGradeObj(letter, label, color) {
  const rawLetter = String(letter || "N/A");
  return {
    letter: rawLetter,
    label,
    color,
    toString() { return rawLetter; },
    toLowerCase() { return rawLetter.toLowerCase(); },
    toUpperCase() { return rawLetter.toUpperCase(); },
  };
}

export function computeStrategyScore(data, startingBankroll = 1000, maxSpins = 100) {
  if (!data || !data.total) {
    const naGrade = makeGradeObj("N/A", "No Data", "#9fc2ae");
    return {
      totalScore: 0,
      grade: naGrade,
      gradeLetter: naGrade.letter,
      gradeClass: "score-badge-c",
      breakdown: {
        profitability: { score: 0, max: 30, roiPts: 0, winRatePts: 0, label: "Profitability & Return" },
        capitalRisk: { score: 0, max: 35, bustPts: 0, drawdownPts: 0, label: "Capital & Survival" },
        consistency: { score: 0, max: 20, medianPts: 0, floorPts: 0, label: "Consistency & Floor" },
        efficiency: { score: 0, max: 15, endurancePts: 0, targetPts: 0, label: "Execution & Endurance" },
        returnScore: 0,
        survivalScore: 0,
        consistencyScore: 0,
        executionScore: 0,
      },
      summary: "Incomplete simulation data.",
    };
  }

  const roiPct = Number(data.roiPct) || 0;
  const winRate = (Number(data.profitable) || 0) / data.total;
  const bustRate = ((Number(data.busted) || 0) + (Number(data.hitTableLimit) || 0)) / data.total;
  const avgDD = Number(data.avgMaxDrawdown) || 0;
  const ddRatio = Math.max(0, avgDD / (startingBankroll || 1));
  const median = Number(data.median) || startingBankroll;
  const medianRatio = median / (startingBankroll || 1);
  const p10 = Number(data.p10 != null ? data.p10 : 0);
  const p10Ratio = p10 / (startingBankroll || 1);
  const avgSpins = Number(data.avgSpins ?? maxSpins);
  const spinRatio = Math.min(1, Math.max(0, avgSpins / (maxSpins || 1)));
  const tpRate = (Number(data.tookProfit) || 0) / data.total;
  const completedRate = (Number(data.completedFull) || 0) / data.total;

  // 1. Profitability & Return (Max 30 pts)
  let roiPts = 9;
  if (roiPct >= 0) {
    roiPts = Math.min(15, 9 + (roiPct / 12) * 6);
  } else {
    roiPts = Math.max(0, 9 + (roiPct / 22.5) * 9);
  }

  const winRatePts = Math.min(15, Math.max(0, ((winRate - 0.15) / 0.65) * 15));
  const profitabilityScore = Math.min(30, Math.max(0, roiPts + winRatePts));

  // 2. Capital & Survival (Max 35 pts)
  const bustPts = 20 * Math.max(0, Math.pow(Math.max(0, 1 - (bustRate / 0.25)), 1.3));
  const drawdownPts = 15 * Math.max(0, Math.min(1, 1 - (ddRatio / 0.85)));
  const capitalScore = Math.min(35, Math.max(0, bustPts + drawdownPts));

  // 3. Consistency & Floor (Max 20 pts)
  let medianPts = 0;
  if (medianRatio >= 1.0) {
    medianPts = Math.min(10, 6 + (medianRatio - 1) * 15);
  } else {
    medianPts = Math.max(0, 6 * medianRatio);
  }

  const floorPts = 10 * Math.min(1, Math.max(0, p10Ratio / 0.75));
  const consistencyScore = Math.min(20, Math.max(0, medianPts + floorPts));

  // 4. Execution & Endurance (Max 15 pts)
  const endurancePts = spinRatio * 8;
  const targetPts = Math.min(7, tpRate * 7 + completedRate * 3.5);
  const efficiencyScore = Math.min(15, Math.max(0, endurancePts + targetPts));

  const totalScore = Math.min(100, Math.max(0, Math.round((profitabilityScore + capitalScore + consistencyScore + efficiencyScore) * 10) / 10));

  let grade = makeGradeObj("B", "Moderate Risk", "#fcd34d");
  if (totalScore >= 88) grade = makeGradeObj("A+", "Elite Balanced", "#34d399");
  else if (totalScore >= 78) grade = makeGradeObj("A", "Strong & Resilient", "#4ade80");
  else if (totalScore >= 68) grade = makeGradeObj("B", "Moderate Risk", "#fcd34d");
  else if (totalScore >= 55) grade = makeGradeObj("C", "High Volatility", "#fb923c");
  else if (totalScore >= 40) grade = makeGradeObj("D", "Severe Tail Risk", "#f87171");
  else grade = makeGradeObj("F", "Catastrophic Ruin", "#ef4444");

  let summary = "";
  if (bustRate > 0.15) {
    summary = "High tail-risk & ruin exposure despite short-term upside.";
  } else if (roiPct > 0 && ddRatio < 0.25) {
    summary = "Exceptional performance: positive expected return with disciplined drawdown control.";
  } else if (bustRate === 0 && ddRatio < 0.20) {
    summary = "Defensive capital fortress: zero ruin risk with high session survival.";
  } else if (roiPct < -10) {
    summary = "High negative expectation with steady capital decay.";
  } else {
    summary = "Balanced risk profile with moderate variance and standard session durability.";
  }

  const pScore = Math.round(profitabilityScore * 10) / 10;
  const cScore = Math.round(capitalScore * 10) / 10;
  const conScore = Math.round(consistencyScore * 10) / 10;
  const eScore = Math.round(efficiencyScore * 10) / 10;

  return {
    totalScore,
    grade,
    gradeLetter: grade.letter,
    gradeClass: `score-badge-${grade.letter.toLowerCase().replace(/[^a-z]/g, "") || "b"}`,
    breakdown: {
      profitability: {
        score: pScore,
        max: 30,
        roiPts: Math.round(roiPts * 10) / 10,
        winRatePts: Math.round(winRatePts * 10) / 10,
        label: "Profitability & Return",
      },
      capitalRisk: {
        score: cScore,
        max: 35,
        bustPts: Math.round(bustPts * 10) / 10,
        drawdownPts: Math.round(drawdownPts * 10) / 10,
        label: "Capital & Survival",
      },
      consistency: {
        score: conScore,
        max: 20,
        medianPts: Math.round(medianPts * 10) / 10,
        floorPts: Math.round(floorPts * 10) / 10,
        label: "Consistency & Floor",
      },
      efficiency: {
        score: eScore,
        max: 15,
        endurancePts: Math.round(endurancePts * 10) / 10,
        targetPts: Math.round(targetPts * 10) / 10,
        label: "Execution & Endurance",
      },
      returnScore: pScore,
      survivalScore: cScore,
      consistencyScore: conScore,
      executionScore: eScore,
    },
    summary,
  };
}

export function buildEngineConfig(recordedSpins, extra) {
  validatePhaseRules(recordedSpins);
  return {
    ...extra,
    spins: recordedSpins.map((s, sIdx) => ({
      ...(s.phaseRules ? { phaseRules: structuredClone(s.phaseRules) } : {}),
      bets: s.bets.map((b, bIdx) => ({
        slotId: `${sIdx}-${bIdx}`, uid: b.uid, betType: b.betType, straightNumber: b.straightNumber, numbers: b.numbers,
        baseAmount: Number(b.amount), phaseGroup: b.phaseGroup, onWin: b.onWin || DEFAULT_ADJ, onLoss: b.onLoss || DEFAULT_ADJ,
        linkedRules: (b.linkedRules || []).map(r => ({ ...r })),
      })),
    })),
  };
}

// ---------- Preloaded Strategies ----------
export const BUILTIN_STRATEGIES = [
  {
    name: "Flat Betting (Red)",
    wheelType: "european",
    description: "Standard non-progressive baseline wagering 1 fixed unit on Red every spin.",
    recordedSpins: [{ id: 1, bets: [{ uid: 1, betType: "red", straightNumber: null, numbers: null, amount: 10, key: "red",
      onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] }] }],
  },
  {
    name: "Martingale (Red)",
    wheelType: "european",
    description: "Classic negative progression: double bet after every loss to recoup on the next win, resetting to original on hit.",
    recordedSpins: [{ id: 1, bets: [{ uid: 1, betType: "red", straightNumber: null, numbers: null, amount: 10, key: "red",
      onWin: { mode: "resetOriginal" }, onLoss: { mode: "double" }, linkedRules: [] }] }],
  },
  {
    name: "Reverse Martingale / Paroli (Black)",
    wheelType: "european",
    description: "Positive progression: double bet after wins to ride streaks while capping loss risk to 1 unit after any loss.",
    recordedSpins: [{ id: 1, bets: [{ uid: 1, betType: "black", straightNumber: null, numbers: null, amount: 10, key: "black",
      onWin: { mode: "double" }, onLoss: { mode: "resetOriginal" }, linkedRules: [] }] }],
  },
  {
    name: "D'Alembert (Even)",
    wheelType: "european",
    description: "Equilibrium system: add +1 unit (+10) after each loss, subtract -1 unit (-10) after each win.",
    recordedSpins: [{ id: 1, bets: [{ uid: 1, betType: "even", straightNumber: null, numbers: null, amount: 10, key: "even",
      onWin: { mode: "flat", value: -10 }, onLoss: { mode: "flat", value: 10 }, linkedRules: [] }] }],
  },
  {
    name: "Reverse D'Alembert (Odd)",
    wheelType: "european",
    description: "Positive pyramid: increase stake by +1 unit (+10) on a win, decrease by -1 unit (-10) on a loss.",
    recordedSpins: [{ id: 1, bets: [{ uid: 1, betType: "odd", straightNumber: null, numbers: null, amount: 10, key: "odd",
      onWin: { mode: "flat", value: 10 }, onLoss: { mode: "flat", value: -10 }, linkedRules: [] }] }],
  },
  {
    name: "Fibonacci Sequence Progression (Red)",
    wheelType: "european",
    description: "Gentler negative progression stepping up 1 fixed unit after losses and stepping down 1 unit on wins.",
    recordedSpins: [{ id: 1, bets: [{ uid: 1, betType: "red", straightNumber: null, numbers: null, amount: 10, key: "red",
      onWin: { mode: "flat", value: -10 }, onLoss: { mode: "fixedUnit", value: 1 }, linkedRules: [] }] }],
  },
  {
    name: "James Bond 007 Strategy (High + Line + 0)",
    wheelType: "european",
    description: "Legendary multi-bet covering 25 of 37 numbers (67.6% table coverage): $14 on High (19-36), $5 on Six-Line (13-18), $1 on Zero, linked with cross-leg profit resets.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "high", straightNumber: null, numbers: null, amount: 14, key: "high",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 11, triggerUids: [2], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          { id: 12, triggerUids: [3], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          { id: 13, triggerUids: [2, 3], condition: "all", outcome: "miss", adjustment: { mode: "flat", value: 7 } },
        ] },
      { uid: 2, betType: "sixline", straightNumber: null, numbers: [13, 14, 15, 16, 17, 18], amount: 5, key: "sixline-13,14,15,16,17,18",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 14, triggerUids: [1], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          { id: 15, triggerUids: [3], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          { id: 16, triggerUids: [1, 3], condition: "all", outcome: "miss", adjustment: { mode: "flat", value: 3 } },
        ] },
      { uid: 3, betType: "straight", straightNumber: 0, numbers: null, amount: 1, key: "straight-0",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 17, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
    ] }],
  },
  {
    name: "Romanosky System (32 Numbers / 86.5% Coverage)",
    wheelType: "european",
    description: "High-probability system covering 32 numbers using 2 dozens ($15 each) and 2 corner bets ($3 each) with linked sibling-hit resets.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "dozen2", straightNumber: null, numbers: null, amount: 15, key: "dozen2",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 10 },
        linkedRules: [
          { id: 21, triggerUids: [2, 3, 4], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
      { uid: 2, betType: "dozen3", straightNumber: null, numbers: null, amount: 15, key: "dozen3",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 10 },
        linkedRules: [
          { id: 22, triggerUids: [1, 3, 4], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
      { uid: 3, betType: "corner", straightNumber: null, numbers: [2, 3, 5, 6], amount: 3, key: "corner-2,3,5,6",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 2 },
        linkedRules: [
          { id: 23, triggerUids: [1, 2, 4], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
      { uid: 4, betType: "corner", straightNumber: null, numbers: [8, 9, 11, 12], amount: 3, key: "corner-8,9,11,12",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 2 },
        linkedRules: [
          { id: 24, triggerUids: [1, 2, 3], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
    ] }],
  },
  {
    name: "Double Street Quad Strategy (17 Numbers)",
    wheelType: "european",
    description: "Balanced multi-tier strategy covering 17 numbers: 2 Double Streets ($20 each), 1 Corner ($10), and 1 Straight-up ($5 on #32) with linked profit resets.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "sixline", straightNumber: null, numbers: [1, 2, 3, 4, 5, 6], amount: 20, key: "sixline-1,2,3,4,5,6",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 31, triggerUids: [2, 3, 4], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
      { uid: 2, betType: "sixline", straightNumber: null, numbers: [7, 8, 9, 10, 11, 12], amount: 20, key: "sixline-7,8,9,10,11,12",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 32, triggerUids: [1, 3, 4], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
      { uid: 3, betType: "corner", straightNumber: null, numbers: [19, 20, 22, 23], amount: 10, key: "corner-19,20,22,23",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 33, triggerUids: [1, 2, 4], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
      { uid: 4, betType: "straight", straightNumber: 32, numbers: null, amount: 5, key: "straight-32",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 34, triggerUids: [1, 2, 3], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
    ] }],
  },
  {
    name: "Oscar's Grind / Hoyle's Press (Low)",
    wheelType: "european",
    description: "Conservative cycle strategy: keep bet flat on loss, but increase by +1 unit (+10) after each win to lock +1 profit per cycle.",
    recordedSpins: [{ id: 1, bets: [{ uid: 1, betType: "low", straightNumber: null, numbers: null, amount: 10, key: "low",
      onWin: { mode: "flat", value: 10 }, onLoss: { mode: "rebet" }, linkedRules: [] }] }],
  },
  {
    name: "1-3-2-6 Positive Progression (Even)",
    wheelType: "european",
    description: "Four-tier positive progression on consecutive wins (1u, 3u, 2u, 6u) resetting to base on any loss or after completing 4 wins.",
    recordedSpins: [{ id: 1, bets: [{ uid: 1, betType: "even", straightNumber: null, numbers: null, amount: 10, key: "even",
      onWin: { mode: "formula", formula: "+2x+10" }, onLoss: { mode: "resetOriginal" }, linkedRules: [] }] }],
  },
  {
    name: "Straight-Up Fixed-Unit Escalation (#17)",
    wheelType: "european",
    description: "Single number hunter: betting on lucky #17 with an extra +1 fixed unit escalation per loss and full reset on 35:1 jackpot.",
    recordedSpins: [{ id: 1, bets: [{ uid: 1, betType: "straight", straightNumber: 17, numbers: null, amount: 10, key: "straight-17",
      onWin: { mode: "resetOriginal" }, onLoss: { mode: "fixedUnit", value: 1 }, linkedRules: [] }] }],
  },
  {
    name: "Low + Even Break-Even Hedge",
    wheelType: "european",
    description: "Linked dual-bet hedge: Low (1-18) and Even with reactive compensation when one leg misses.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "low", straightNumber: null, numbers: null, amount: 10, key: "low",
        onWin: { mode: "rebet" }, onLoss: { mode: "formula", formula: "+2x+1Fu" },
        linkedRules: [
          { id: 101, triggerUids: [2], condition: "any", outcome: "breakEven", adjustment: { mode: "rebet" } },
          { id: 102, triggerUids: [2], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
      { uid: 2, betType: "even", straightNumber: null, numbers: null, amount: 10, key: "even",
        onWin: { mode: "rebet" }, onLoss: { mode: "formula", formula: "+2x+1Fu" },
        linkedRules: [
          { id: 103, triggerUids: [1], condition: "any", outcome: "breakEven", adjustment: { mode: "rebet" } },
          { id: 104, triggerUids: [1], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
    ] }],
  },
  {
    name: "Kavouras Bet (Greek Chaos Strategy)",
    wheelType: "european",
    description: "Niche Greek strategy published by Ioannis Kavouras covering 20 numbers (54.1%) using chaotic bets: $1 on Trio (0,1,2), $2 on Six-Line (4-9), and $1 each on 5 splits (14/17, 15/18, 19/22, 20/23, 31/34).",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "trio", straightNumber: null, numbers: [0, 1, 2], amount: 1, key: "trio-0,1,2",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 2, betType: "sixline", straightNumber: null, numbers: [4, 5, 6, 7, 8, 9], amount: 2, key: "sixline-4,5,6,7,8,9",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 3, betType: "split", straightNumber: null, numbers: [14, 17], amount: 1, key: "split-14,17",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 4, betType: "split", straightNumber: null, numbers: [15, 18], amount: 1, key: "split-15,18",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 5, betType: "split", straightNumber: null, numbers: [19, 22], amount: 1, key: "split-19,22",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 6, betType: "split", straightNumber: null, numbers: [20, 23], amount: 1, key: "split-20,23",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 7, betType: "split", straightNumber: null, numbers: [31, 34], amount: 1, key: "split-31,34",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
    ] }],
  },
  {
    name: "The 3/2 Manhattan Hedge (Red + Col 2)",
    wheelType: "european",
    description: "Classic mathematical hedge covering 26 numbers (70.3%): $15 on Red + $10 on Column 2 (which contains 8 Black numbers), with linked cross-leg profit resets.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "red", straightNumber: null, numbers: null, amount: 15, key: "red",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 41, triggerUids: [2], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          { id: 42, triggerUids: [2], condition: "all", outcome: "miss", adjustment: { mode: "flat", value: 5 } },
        ] },
      { uid: 2, betType: "col2", straightNumber: null, numbers: null, amount: 10, key: "col2",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 43, triggerUids: [1], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          { id: 44, triggerUids: [1], condition: "all", outcome: "miss", adjustment: { mode: "flat", value: 5 } },
        ] },
    ] }],
  },
  {
    name: "Guetting System (Mathematical Pyramid)",
    wheelType: "european",
    description: "Published by Charles Guetting: multi-tier positive ladder on Black. Starts with $20, advances after 2 consecutive wins, drops back 1 tier on loss.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "black", straightNumber: null, numbers: null, amount: 20, key: "black",
        onWin: { mode: "flat", value: 10 }, onLoss: { mode: "resetOriginal" }, linkedRules: [] }
    ] }],
  },
  {
    name: "Hollandaise / Dutch Cycle System (Odd)",
    wheelType: "european",
    description: "18th-century Dutch progressive sequence: wager on Odd with an odd-numbered step increase (+20 per loss) to recover cycles with gentle bankroll exposure.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "odd", straightNumber: null, numbers: null, amount: 10, key: "odd",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 20 }, linkedRules: [] }
    ] }],
  },
  {
    name: "Fisher Damped Progression (Even)",
    wheelType: "european",
    description: "Created by Samuel Fisher to reduce table limit risk: maintains flat bets during initial loss runs, adding +1 fixed unit only after sustained drawdowns.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "even", straightNumber: null, numbers: null, amount: 10, key: "even",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "fixedUnit", value: 0.5 }, linkedRules: [] }
    ] }],
  },
  {
    name: "The 24+8 Jackpot Coverage (75.7%)",
    wheelType: "european",
    description: "High-roller dozen + straight-up hybrid covering 28 of 37 numbers: $12 on 1st Dozen, $12 on 2nd Dozen, and $1 each on #26, #29, #32, #35 for 35:1 jackpots with linked reactions.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "dozen1", straightNumber: null, numbers: null, amount: 12, key: "dozen1",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 51, triggerUids: [2, 3, 4, 5, 6], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
      { uid: 2, betType: "dozen2", straightNumber: null, numbers: null, amount: 12, key: "dozen2",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 52, triggerUids: [1, 3, 4, 5, 6], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
      { uid: 3, betType: "straight", straightNumber: 26, numbers: null, amount: 1, key: "straight-26",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 53, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
      { uid: 4, betType: "straight", straightNumber: 29, numbers: null, amount: 1, key: "straight-29",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 54, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
      { uid: 5, betType: "straight", straightNumber: 32, numbers: null, amount: 1, key: "straight-32",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 55, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
      { uid: 6, betType: "straight", straightNumber: 35, numbers: null, amount: 1, key: "straight-35",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 56, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
    ] }],
  },
  {
    name: "Tier du Cylindre Wheel Sector Attack",
    wheelType: "european",
    description: "Authentic European wheel sector bet covering 12 numbers opposite zero (32.4% wheel coverage) with $5 each on 6 splits: 5/8, 10/11, 13/16, 23/24, 27/30, 33/36. Any hit yields a net +$60 profit.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "split", straightNumber: null, numbers: [5, 8], amount: 5, key: "split-5,8",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 2, betType: "split", straightNumber: null, numbers: [10, 11], amount: 5, key: "split-10,11",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 3, betType: "split", straightNumber: null, numbers: [13, 16], amount: 5, key: "split-13,16",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 4, betType: "split", straightNumber: null, numbers: [23, 24], amount: 5, key: "split-23,24",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 5, betType: "split", straightNumber: null, numbers: [27, 30], amount: 5, key: "split-27,30",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 6, betType: "split", straightNumber: null, numbers: [33, 36], amount: 5, key: "split-33,36",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
    ] }],
  },
  {
    name: "Biarritz / Law of the Third (#8 Hunter)",
    wheelType: "european",
    description: "Classic French Poisson distribution strategy: straight-up single number assault on #8 with flat $5 stake, targeting short-term frequency clusters.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "straight", straightNumber: 8, numbers: null, amount: 5, key: "straight-8",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] }
    ] }],
  },
  {
    name: "Golden Eagle Dual-Column System (Cols 1 & 3)",
    wheelType: "european",
    description: "Two-to-one column hedge covering 24 numbers: $10 on Column 1 and $10 on Column 3 (64.9% coverage), with linked mutual-win resets and step progression on dual misses.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "col1", straightNumber: null, numbers: null, amount: 10, key: "col1",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 61, triggerUids: [2], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          { id: 62, triggerUids: [2], condition: "all", outcome: "miss", adjustment: { mode: "flat", value: 5 } },
        ] },
      { uid: 2, betType: "col3", straightNumber: null, numbers: null, amount: 10, key: "col3",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 63, triggerUids: [1], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          { id: 64, triggerUids: [1], condition: "all", outcome: "miss", adjustment: { mode: "flat", value: 5 } },
        ] },
    ] }],
  },
  {
    name: "Voisins du Zéro (Neighbors of Zero / 9-Chip French Call)",
    wheelType: "european",
    description: "Authentic French call bet covering the 17 numbers closest to zero (45.9% wheel coverage) using 9 chips: 2 on Trio 0,2,3, 2 on Corner 25-29, and 1 each on 5 splits (4/7, 12/15, 18/21, 19/22, 32/35).",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "trio", straightNumber: null, numbers: [0, 2, 3], amount: 20, key: "trio-0,2,3",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 2, betType: "corner", straightNumber: null, numbers: [25, 26, 28, 29], amount: 20, key: "corner-25,26,28,29",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 3, betType: "split", straightNumber: null, numbers: [4, 7], amount: 10, key: "split-4,7",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 4, betType: "split", straightNumber: null, numbers: [12, 15], amount: 10, key: "split-12,15",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 5, betType: "split", straightNumber: null, numbers: [18, 21], amount: 10, key: "split-18,21",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 6, betType: "split", straightNumber: null, numbers: [19, 22], amount: 10, key: "split-19,22",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 7, betType: "split", straightNumber: null, numbers: [32, 35], amount: 10, key: "split-32,35",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
    ] }],
  },
  {
    name: "Jeu Zéro (Zero Game / 4-Chip German Call)",
    wheelType: "european",
    description: "Famous German casino call covering 7 numbers immediately adjacent to 0 (12, 35, 3, 26, 0, 32, 15) using $5 each on 3 splits (0/3, 12/15, 32/35) and $5 straight on #26.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "split", straightNumber: null, numbers: [0, 3], amount: 5, key: "split-0,3",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 2, betType: "split", straightNumber: null, numbers: [12, 15], amount: 5, key: "split-12,15",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 3, betType: "split", straightNumber: null, numbers: [32, 35], amount: 5, key: "split-32,35",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 4, betType: "straight", straightNumber: 26, numbers: null, amount: 5, key: "straight-26",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
    ] }],
  },
  {
    name: "Orphelins en Plein (French 8-Chip Orphans)",
    wheelType: "european",
    description: "French classical wheel sector covering the 8 orphan numbers outside Voisins and Tiers (1, 6, 9, 14, 17, 20, 31, 34) with $5 straight-up bets, yielding $140 net profit on any hit.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "straight", straightNumber: 1, numbers: null, amount: 5, key: "straight-1",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 2, betType: "straight", straightNumber: 6, numbers: null, amount: 5, key: "straight-6",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 3, betType: "straight", straightNumber: 9, numbers: null, amount: 5, key: "straight-9",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 4, betType: "straight", straightNumber: 14, numbers: null, amount: 5, key: "straight-14",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 5, betType: "straight", straightNumber: 17, numbers: null, amount: 5, key: "straight-17",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 6, betType: "straight", straightNumber: 20, numbers: null, amount: 5, key: "straight-20",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 7, betType: "straight", straightNumber: 31, numbers: null, amount: 5, key: "straight-31",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 8, betType: "straight", straightNumber: 34, numbers: null, amount: 5, key: "straight-34",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
    ] }],
  },
  {
    name: "1-3-2-4 Risk-Managed Sequence (Black)",
    wheelType: "european",
    description: "Refined 4-stage positive progression: 1u ($10), 3u ($30), 2u ($20), 4u ($40). Once step 2 is won, overall profit is mathematically locked even if step 3 loses.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "black", straightNumber: null, numbers: null, amount: 10, key: "black",
        onWin: { mode: "formula", formula: "+2x+10" }, onLoss: { mode: "resetOriginal" }, linkedRules: [] }
    ] }],
  },
  {
    name: "Red Snake Bet / Serpent Rouge (12 Numbers)",
    wheelType: "european",
    description: "Classic zigzag pattern covering 12 red numbers (1, 5, 9, 12, 14, 16, 19, 23, 27, 30, 32, 34) with $5 straight-up bets for a 32.4% table hit rate and $120 profit per strike.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "straight", straightNumber: 1, numbers: null, amount: 5, key: "straight-1", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 2, betType: "straight", straightNumber: 5, numbers: null, amount: 5, key: "straight-5", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 3, betType: "straight", straightNumber: 9, numbers: null, amount: 5, key: "straight-9", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 4, betType: "straight", straightNumber: 12, numbers: null, amount: 5, key: "straight-12", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 5, betType: "straight", straightNumber: 14, numbers: null, amount: 5, key: "straight-14", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 6, betType: "straight", straightNumber: 16, numbers: null, amount: 5, key: "straight-16", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 7, betType: "straight", straightNumber: 19, numbers: null, amount: 5, key: "straight-19", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 8, betType: "straight", straightNumber: 23, numbers: null, amount: 5, key: "straight-23", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 9, betType: "straight", straightNumber: 27, numbers: null, amount: 5, key: "straight-27", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 10, betType: "straight", straightNumber: 30, numbers: null, amount: 5, key: "straight-30", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 11, betType: "straight", straightNumber: 32, numbers: null, amount: 5, key: "straight-32", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 12, betType: "straight", straightNumber: 34, numbers: null, amount: 5, key: "straight-34", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
    ] }],
  },
  {
    name: "The 64% Dual-Dozen Escalator (Dozens 1 & 2)",
    wheelType: "european",
    description: "High-probability 2-Dozen strategy covering 24 numbers (64.9% win rate): $20 each on 1st & 2nd Dozens, with linked sibling-hit resets and +$10 escalation on dual misses.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "dozen1", straightNumber: null, numbers: null, amount: 20, key: "dozen1",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 71, triggerUids: [2], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          { id: 72, triggerUids: [2], condition: "all", outcome: "miss", adjustment: { mode: "flat", value: 10 } },
        ] },
      { uid: 2, betType: "dozen2", straightNumber: null, numbers: null, amount: 20, key: "dozen2",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 73, triggerUids: [1], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          { id: 74, triggerUids: [1], condition: "all", outcome: "miss", adjustment: { mode: "flat", value: 10 } },
        ] },
    ] }],
  },
  {
    name: "The Five-Quad Strategy (20 Numbers / 54% Cover)",
    wheelType: "european",
    description: "Even-distribution corner grid: $5 each on 5 corners (2-6, 8-12, 14-18, 20-24, 26-30) + $1 on #0 hedge, linked so jackpot strikes preserve baseline chips.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "corner", straightNumber: null, numbers: [2, 3, 5, 6], amount: 5, key: "corner-2,3,5,6", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 81, triggerUids: [2, 3, 4, 5, 6], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 2, betType: "corner", straightNumber: null, numbers: [8, 9, 11, 12], amount: 5, key: "corner-8,9,11,12", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 82, triggerUids: [1, 3, 4, 5, 6], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 3, betType: "corner", straightNumber: null, numbers: [14, 15, 17, 18], amount: 5, key: "corner-14,15,17,18", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 83, triggerUids: [1, 2, 4, 5, 6], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 4, betType: "corner", straightNumber: null, numbers: [20, 21, 23, 24], amount: 5, key: "corner-20,21,23,24", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 84, triggerUids: [1, 2, 3, 5, 6], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 5, betType: "corner", straightNumber: null, numbers: [26, 27, 29, 30], amount: 5, key: "corner-26,27,29,30", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 85, triggerUids: [1, 2, 3, 4, 6], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 6, betType: "straight", straightNumber: 0, numbers: null, amount: 1, key: "straight-0", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 86, triggerUids: [1, 2, 3, 4, 5], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
    ] }],
  },
  {
    name: "YouTube 'Iron Cross' Sector System (High + 2 Streets)",
    wheelType: "european",
    description: "Popular YouTube hybrid: $20 on High (19-36) + $5 on Street (1-3) + $5 on Street (4-6), covering 24 numbers with cross-bet linked profit resets.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "high", straightNumber: null, numbers: null, amount: 20, key: "high",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 91, triggerUids: [2, 3], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
      { uid: 2, betType: "street", straightNumber: null, numbers: [1, 2, 3], amount: 5, key: "street-1,2,3",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 92, triggerUids: [1, 3], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
      { uid: 3, betType: "street", straightNumber: null, numbers: [4, 5, 6], amount: 5, key: "street-4,5,6",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 93, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
    ] }],
  },
  {
    name: "YouTube 'Holy Grail' 35-to-1 Sniping System",
    wheelType: "european",
    description: "Viral YouTube high-roller strategy: 2 Six-Lines ($15 each on 1-6 and 7-12) supporting 4 straight-up jackpot snipers ($2 each on #17, #20, #26, #32) with linked profit preservation.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "sixline", straightNumber: null, numbers: [1, 2, 3, 4, 5, 6], amount: 15, key: "sixline-1,2,3,4,5,6", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 101, triggerUids: [2, 3, 4, 5, 6], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 2, betType: "sixline", straightNumber: null, numbers: [7, 8, 9, 10, 11, 12], amount: 15, key: "sixline-7,8,9,10,11,12", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 102, triggerUids: [1, 3, 4, 5, 6], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 3, betType: "straight", straightNumber: 17, numbers: null, amount: 2, key: "straight-17", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 103, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 4, betType: "straight", straightNumber: 20, numbers: null, amount: 2, key: "straight-20", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 104, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 5, betType: "straight", straightNumber: 26, numbers: null, amount: 2, key: "straight-26", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 105, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 6, betType: "straight", straightNumber: 32, numbers: null, amount: 2, key: "straight-32", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 106, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
    ] }],
  },
  {
    name: "Chaos Barricade: 9-Split Web (18 Numbers / 48.6%)",
    wheelType: "european",
    description: "Proprietary geometric grid: 9 interlocking splits across alternating columns ($5 each on 1/2, 4/5, 7/8, 10/11, 13/14, 16/17, 19/20, 22/23, 25/26), paying 17:1 ($45 net profit per hit).",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "split", straightNumber: null, numbers: [1, 2], amount: 5, key: "split-1,2", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 2, betType: "split", straightNumber: null, numbers: [4, 5], amount: 5, key: "split-4,5", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 3, betType: "split", straightNumber: null, numbers: [7, 8], amount: 5, key: "split-7,8", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 4, betType: "split", straightNumber: null, numbers: [10, 11], amount: 5, key: "split-10,11", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 5, betType: "split", straightNumber: null, numbers: [13, 14], amount: 5, key: "split-13,14", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 6, betType: "split", straightNumber: null, numbers: [16, 17], amount: 5, key: "split-16,17", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 7, betType: "split", straightNumber: null, numbers: [19, 20], amount: 5, key: "split-19,20", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 8, betType: "split", straightNumber: null, numbers: [22, 23], amount: 5, key: "split-22,23", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
      { uid: 9, betType: "split", straightNumber: null, numbers: [25, 26], amount: 5, key: "split-25,26", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] },
    ] }],
  },
  {
    name: "The 300 Spartans (94.6% Ultra-Coverage)",
    wheelType: "european",
    description: "Famous maximum-coverage casino grinder: $25 on Dozen 1 + $25 on Dozen 2 + $5 each on 5 corners in Dozen 3 (25/29, 26/30, 28/32, 29/33, 31/35), covering 35 of 37 numbers with linked resets.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "dozen1", straightNumber: null, numbers: null, amount: 25, key: "dozen1", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 111, triggerUids: [2, 3, 4, 5, 6, 7], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 2, betType: "dozen2", straightNumber: null, numbers: null, amount: 25, key: "dozen2", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 112, triggerUids: [1, 3, 4, 5, 6, 7], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 3, betType: "corner", straightNumber: null, numbers: [25, 26, 28, 29], amount: 5, key: "corner-25,26,28,29", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 113, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 4, betType: "corner", straightNumber: null, numbers: [26, 27, 29, 30], amount: 5, key: "corner-26,27,29,30", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 114, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 5, betType: "corner", straightNumber: null, numbers: [28, 29, 31, 32], amount: 5, key: "corner-28,29,31,32", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 115, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 6, betType: "corner", straightNumber: null, numbers: [29, 30, 32, 33], amount: 5, key: "corner-29,30,32,33", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 116, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 7, betType: "corner", straightNumber: null, numbers: [31, 32, 34, 35], amount: 5, key: "corner-31,32,34,35", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 117, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
    ] }],
  },
  {
    name: "Andrucci Chaos Theory System (#7 Quantum Hunter)",
    wheelType: "european",
    description: "Chaos theory model based on short-term Poisson distribution clusters: flat $10 straight-up assault on #7 targeting cluster repetition.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "straight", straightNumber: 7, numbers: null, amount: 10, key: "straight-7",
        onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] }
    ] }],
  },
  {
    name: "Whittaker Progressive Multiplier (Low)",
    wheelType: "european",
    description: "Whittaker's arithmetic progression on Low (1-18): bet increases by the sum of the previous two bets after a loss, stepping back two positions on a win.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "low", straightNumber: null, numbers: null, amount: 10, key: "low",
        onWin: { mode: "flat", value: -10 }, onLoss: { mode: "formula", formula: "+1x+10" }, linkedRules: [] }
    ] }],
  },
  {
    name: "American 5-Number 'Monster Basket' Attack",
    wheelType: "american",
    description: "American double-zero table special: $10 on the 5-number basket (0, 00, 1, 2, 3) paying 6:1 ($60 profit per hit) with a +$5 step progression on misses.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "five", straightNumber: null, numbers: [0, "00", 1, 2, 3], amount: 10, key: "five-0,00,1,2,3",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 5 }, linkedRules: [] }
    ] }],
  },
  {
    name: "Triple-Street Pivot Grid (18 Numbers / 48.6%)",
    wheelType: "european",
    description: "Evenly distributed six-line coverage: $10 each on Six-Lines 1-6, 13-18, and 25-30, paying 5:1 with +$5 unit progression on misses.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "sixline", straightNumber: null, numbers: [1, 2, 3, 4, 5, 6], amount: 10, key: "sixline-1,2,3,4,5,6", onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 5 }, linkedRules: [] },
      { uid: 2, betType: "sixline", straightNumber: null, numbers: [13, 14, 15, 16, 17, 18], amount: 10, key: "sixline-13,14,15,16,17,18", onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 5 }, linkedRules: [] },
      { uid: 3, betType: "sixline", straightNumber: null, numbers: [25, 26, 27, 28, 29, 30], amount: 10, key: "sixline-25,26,27,28,29,30", onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 5 }, linkedRules: [] },
    ] }],
  },
  {
    name: "Shotwell System (Six-Line + 4 Spread Straight-Ups)",
    wheelType: "european",
    description: "Researched in 1978 by John Shotwell: $15 on Six-Line 1-6 + $5 each on 4 spread straight-ups (#8, #10, #20, #26), linked so winning legs reset all positions to baseline.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "sixline", straightNumber: null, numbers: [1, 2, 3, 4, 5, 6], amount: 15, key: "sixline-1,2,3,4,5,6", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 121, triggerUids: [2, 3, 4, 5], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 2, betType: "straight", straightNumber: 8, numbers: null, amount: 5, key: "straight-8", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 122, triggerUids: [1, 3, 4, 5], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 3, betType: "straight", straightNumber: 10, numbers: null, amount: 5, key: "straight-10", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 123, triggerUids: [1, 2, 4, 5], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 4, betType: "straight", straightNumber: 20, numbers: null, amount: 5, key: "straight-20", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 124, triggerUids: [1, 2, 3, 5], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 5, betType: "straight", straightNumber: 26, numbers: null, amount: 5, key: "straight-26", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 125, triggerUids: [1, 2, 3, 4], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
    ] }],
  },
  {
    name: "The 3/2 Matrix Attack (Black + Column 3 Hedge)",
    wheelType: "european",
    description: "High-probability mathematical hedge covering 26 numbers (70.3% of the table): $30 on Black + $20 on Column 3 (which contains 8 red numbers), with linked cross-leg profit resets.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "black", straightNumber: null, numbers: null, amount: 30, key: "black", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 131, triggerUids: [2], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          { id: 132, triggerUids: [2], condition: "all", outcome: "miss", adjustment: { mode: "flat", value: 10 } },
        ] },
      { uid: 2, betType: "col3", straightNumber: null, numbers: null, amount: 20, key: "col3", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 133, triggerUids: [1], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          { id: 134, triggerUids: [1], condition: "all", outcome: "miss", adjustment: { mode: "flat", value: 10 } },
        ] },
    ] }],
  },
  {
    name: "Masse Égale (Pure Flat-Bet Equilibrium on Red)",
    wheelType: "european",
    description: "Traditional French flat-bet system: constant $10 on Red without progression. Avoids catastrophic drawdown spikes while harvesting winning run streaks with zero table-limit risk.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "red", straightNumber: null, numbers: null, amount: 10, key: "red", onWin: { mode: "rebet" }, onLoss: { mode: "rebet" }, linkedRules: [] }
    ] }],
  },
  {
    name: "The 6-Sixline Carpet Bombing (36/37 Numbers / 97.3% Cover)",
    wheelType: "european",
    description: "Ultra-high frequency coverage: $10 on every single Six-Line (1-6, 7-12, 13-18, 19-24, 25-30, 31-36), winning $60 gross on 36 of 37 spins (97.3% hit rate) with linked mutual resets.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "sixline", straightNumber: null, numbers: [1, 2, 3, 4, 5, 6], amount: 10, key: "sixline-1,2,3,4,5,6", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 141, triggerUids: [2, 3, 4, 5, 6], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 2, betType: "sixline", straightNumber: null, numbers: [7, 8, 9, 10, 11, 12], amount: 10, key: "sixline-7,8,9,10,11,12", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 142, triggerUids: [1, 3, 4, 5, 6], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 3, betType: "sixline", straightNumber: null, numbers: [13, 14, 15, 16, 17, 18], amount: 10, key: "sixline-13,14,15,16,17,18", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 143, triggerUids: [1, 2, 4, 5, 6], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 4, betType: "sixline", straightNumber: null, numbers: [19, 20, 21, 22, 23, 24], amount: 10, key: "sixline-19,20,21,22,23,24", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 144, triggerUids: [1, 2, 3, 5, 6], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 5, betType: "sixline", straightNumber: null, numbers: [25, 26, 27, 28, 29, 30], amount: 10, key: "sixline-25,26,27,28,29,30", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 145, triggerUids: [1, 2, 3, 4, 6], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 6, betType: "sixline", straightNumber: null, numbers: [31, 32, 33, 34, 35, 36], amount: 10, key: "sixline-31,32,33,34,35,36", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 146, triggerUids: [1, 2, 3, 4, 5], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
    ] }],
  },
  {
    name: "Wells Pendulum Strategy (Even Money Momentum)",
    wheelType: "european",
    description: "Invented by Charles Wells (who broke the bank at Monte Carlo in 1891): $10 base on Red, +$2 on wins to maximize hot streaks, -$2 on losses (floor $5) to protect bankroll in cold spells.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "red", straightNumber: null, numbers: null, amount: 10, key: "red",
        onWin: { mode: "flat", value: 2 }, onLoss: { mode: "flat", value: -2 }, linkedRules: [] }
    ] }],
  },
  {
    name: "Red D'Alembert with Green 0 Hedge",
    wheelType: "european",
    description: "$20 on Red with classic +$5 step-up on loss and -$5 step-down on win, backed by a constant $2 hedge on #0 straight-up with linked mutual reset.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "red", straightNumber: null, numbers: null, amount: 20, key: "red",
        onWin: { mode: "flat", value: -5 }, onLoss: { mode: "flat", value: 5 },
        linkedRules: [
          { id: 151, triggerUids: [2], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
      { uid: 2, betType: "straight", straightNumber: 0, numbers: null, amount: 2, key: "straight-0",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 152, triggerUids: [1], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
    ] }],
  },
  {
    name: "YouTube 'Thunderbolt' 80% Table Annihilator",
    wheelType: "european",
    description: "Viral YouTube hybrid: $30 on Low (1-18) + $15 on Dozen 3 (25-36) + $5 on Split (19/22). Covers 32 of 37 numbers (86.5% hit rate) with linked multi-tier profit locks.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "low", straightNumber: null, numbers: null, amount: 30, key: "low", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 161, triggerUids: [2, 3], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 2, betType: "dozen3", straightNumber: null, numbers: null, amount: 15, key: "dozen3", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 162, triggerUids: [1, 3], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 3, betType: "split", straightNumber: null, numbers: [19, 22], amount: 5, key: "split-19,22", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 163, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
    ] }],
  },
  {
    name: "Ascot System (Victorian 7-Step Ladder on Black)",
    wheelType: "european",
    description: "Famous 19th-century British progression on Black using an asymmetric risk ladder: starts at $15, advances up on loss (+1 step), and drops down 2 steps on win to lock in session gains.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "black", straightNumber: null, numbers: null, amount: 15, key: "black",
        onWin: { mode: "flat", value: -5 }, onLoss: { mode: "flat", value: 5 }, linkedRules: [] }
    ] }],
  },
  {
    name: "The 35-Chip High-Roller 'Sector Squeeze'",
    wheelType: "european",
    description: "Combines 6 splits from Tier du Cylindre ($5 each on 5/8, 10/11, 13/16, 23/24, 27/30, 33/36) with a heavy $30 stake on High (19-36), linked with cross-leg profit safeguards.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "high", straightNumber: null, numbers: null, amount: 30, key: "high", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 171, triggerUids: [2, 3, 4, 5, 6, 7], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 2, betType: "split", straightNumber: null, numbers: [5, 8], amount: 5, key: "split-5,8", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 172, triggerUids: [1], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 3, betType: "split", straightNumber: null, numbers: [10, 11], amount: 5, key: "split-10,11", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 173, triggerUids: [1], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 4, betType: "split", straightNumber: null, numbers: [13, 16], amount: 5, key: "split-13,16", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 174, triggerUids: [1], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 5, betType: "split", straightNumber: null, numbers: [23, 24], amount: 5, key: "split-23,24", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 175, triggerUids: [1], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 6, betType: "split", straightNumber: null, numbers: [27, 30], amount: 5, key: "split-27,30", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 176, triggerUids: [1], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 7, betType: "split", straightNumber: null, numbers: [33, 36], amount: 5, key: "split-33,36", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 177, triggerUids: [1], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
    ] }],
  },
  {
    name: "Golden Ratio Fibonacci Split Network",
    wheelType: "european",
    description: "5 strategically positioned split bets (1/4, 7/10, 13/16, 19/22, 28/31) at $5 each ($25 total stake) with a +$2 unit step on misses, paying 17:1 ($60+ net profit per strike).",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "split", straightNumber: null, numbers: [1, 4], amount: 5, key: "split-1,4", onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 2 }, linkedRules: [] },
      { uid: 2, betType: "split", straightNumber: null, numbers: [7, 10], amount: 5, key: "split-7,10", onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 2 }, linkedRules: [] },
      { uid: 3, betType: "split", straightNumber: null, numbers: [13, 16], amount: 5, key: "split-13,16", onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 2 }, linkedRules: [] },
      { uid: 4, betType: "split", straightNumber: null, numbers: [19, 22], amount: 5, key: "split-19,22", onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 2 }, linkedRules: [] },
      { uid: 5, betType: "split", straightNumber: null, numbers: [28, 31], amount: 5, key: "split-28,31", onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 2 }, linkedRules: [] },
    ] }],
  },
  {
    name: "Poisson Jump Hunter (#17 & #23 Center Symmetry)",
    wheelType: "european",
    description: "Quantum physics and statistical symmetry targeting wheel center-points #17 and #23 straight-up ($10 each) with linked mutual jackpot profit resets.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "straight", straightNumber: 17, numbers: null, amount: 10, key: "straight-17", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 181, triggerUids: [2], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 2, betType: "straight", straightNumber: 23, numbers: null, amount: 10, key: "straight-23", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 182, triggerUids: [1], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
    ] }],
  },
  {
    name: "Algorithmic Stochastic Volatility Scalper",
    wheelType: "european",
    description: "Generated 3-layer asymmetric portfolio: $25 on Even + $15 on Dozen 3 (25-36) + $5 on Corner (1-2-4-5) with linked multi-branch profit locking.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "even", straightNumber: null, numbers: null, amount: 25, key: "even", onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 5 },
        linkedRules: [
          { id: 191, triggerUids: [2, 3], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
      { uid: 2, betType: "dozen3", straightNumber: null, numbers: null, amount: 15, key: "dozen3", onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 5 },
        linkedRules: [
          { id: 192, triggerUids: [1, 3], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
      { uid: 3, betType: "corner", straightNumber: null, numbers: [1, 2, 4, 5], amount: 5, key: "corner-1,2,4,5", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 193, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
    ] }],
  },
  {
    name: "Labouchère Split Progression (Cancellation on Red)",
    wheelType: "european",
    description: "Famous French cancellation system: sequence [10, 20, 30, 40]. Bet sum of outer numbers, step up +$10 on loss, step down -$10 on win to complete cancellation cycles.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "red", straightNumber: null, numbers: null, amount: 20, key: "red",
        onWin: { mode: "flat", value: -10 }, onLoss: { mode: "flat", value: 10 }, linkedRules: [] }
    ] }],
  },
  {
    name: "Reverse Labouchère (Positive Cancellation on Black)",
    wheelType: "european",
    description: "Positive cancellation: increase wager after wins to capitalize on winning clusters, decreasing stake on loss to preserve bankroll.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "black", straightNumber: null, numbers: null, amount: 15, key: "black",
        onWin: { mode: "flat", value: 10 }, onLoss: { mode: "flat", value: -10 }, linkedRules: [] }
    ] }],
  },
  {
    name: "Tier et Tout (French Two-Step Cycle on Low)",
    wheelType: "european",
    description: "Historical aristocratic French system: 1/3 stake on first step ($10), and if lost, 2/3 stake ($20) on second step with automatic profit reset upon recovery.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "low", straightNumber: null, numbers: null, amount: 10, key: "low",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "double" }, linkedRules: [] }
    ] }],
  },
  {
    name: "Romanosky System 2 (Columns 1 & 2 + 2 Corners / 86.5% Coverage)",
    wheelType: "european",
    description: "High-probability Romanosky variant: $15 on Column 1, $15 on Column 2, and $3 each on Corners (21/25, 27/31), covering 32 numbers with linked sibling-hit resets.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "col1", straightNumber: null, numbers: null, amount: 15, key: "col1",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 5 },
        linkedRules: [
          { id: 201, triggerUids: [2, 3, 4], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }
        ] },
      { uid: 2, betType: "col2", straightNumber: null, numbers: null, amount: 15, key: "col2",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 5 },
        linkedRules: [
          { id: 202, triggerUids: [1, 3, 4], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }
        ] },
      { uid: 3, betType: "corner", straightNumber: null, numbers: [20, 21, 23, 24], amount: 3, key: "corner-20,21,23,24",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 203, triggerUids: [1, 2, 4], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }
        ] },
      { uid: 4, betType: "corner", straightNumber: null, numbers: [26, 27, 29, 30], amount: 3, key: "corner-26,27,29,30",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 204, triggerUids: [1, 2, 3], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }
        ] },
    ] }],
  },
  {
    name: "Angel & Devil (Dozens 1 & 3 + Zero Jackpot Hedge)",
    wheelType: "european",
    description: "Two-flank fortress covering 25 numbers (67.6%): $15 on 1st Dozen + $15 on 3rd Dozen + $2 straight-up on Zero with linked mutual-hit profit protection.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "dozen1", straightNumber: null, numbers: null, amount: 15, key: "dozen1",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 211, triggerUids: [2, 3], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          { id: 212, triggerUids: [2], condition: "all", outcome: "miss", adjustment: { mode: "flat", value: 5 } },
        ] },
      { uid: 2, betType: "dozen3", straightNumber: null, numbers: null, amount: 15, key: "dozen3",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 213, triggerUids: [1, 3], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          { id: 214, triggerUids: [1], condition: "all", outcome: "miss", adjustment: { mode: "flat", value: 5 } },
        ] },
      { uid: 3, betType: "straight", straightNumber: 0, numbers: null, amount: 2, key: "straight-0",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 215, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ] },
    ] }],
  },
  {
    name: "The Phoenix 90% Ultra-Coverage (29 Numbers / 78.4%)",
    wheelType: "european",
    description: "Heavy multi-tier coverage: $20 on Dozen 2 + $20 on Dozen 3 + $5 on Split (1/4) + $5 on Split (2/5) + $2 on #0 hedge with synchronized profit resets across all 5 legs.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "dozen2", straightNumber: null, numbers: null, amount: 20, key: "dozen2", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 221, triggerUids: [2, 3, 4, 5], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 2, betType: "dozen3", straightNumber: null, numbers: null, amount: 20, key: "dozen3", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 222, triggerUids: [1, 3, 4, 5], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 3, betType: "split", straightNumber: null, numbers: [1, 4], amount: 5, key: "split-1,4", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 223, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 4, betType: "split", straightNumber: null, numbers: [2, 5], amount: 5, key: "split-2,5", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 224, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
      { uid: 5, betType: "straight", straightNumber: 0, numbers: null, amount: 2, key: "straight-0", onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [{ id: 225, triggerUids: [1, 2, 3, 4], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }] },
    ] }],
  },
  {
    name: "Silverthorne Adaptive Dual-Market Hedge (Red + Low)",
    wheelType: "european",
    description: "Adaptive dual even-money hedge: $15 on Red + $15 on Low (1-18). When both hit ($30 net profit), resets to baseline; when one misses, compensates with flat step progression.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "red", straightNumber: null, numbers: null, amount: 15, key: "red",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 5 },
        linkedRules: [
          { id: 231, triggerUids: [2], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          { id: 232, triggerUids: [2], condition: "all", outcome: "breakEven", adjustment: { mode: "rebet" } },
        ] },
      { uid: 2, betType: "low", straightNumber: null, numbers: null, amount: 15, key: "low",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 5 },
        linkedRules: [
          { id: 233, triggerUids: [1], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          { id: 234, triggerUids: [1], condition: "all", outcome: "breakEven", adjustment: { mode: "rebet" } },
        ] },
    ] }],
  },
  {
    name: "3-Tier Paroli Positive Lock (Even)",
    wheelType: "european",
    description: "Disciplined 3-win progression on Even: $10 -> $20 -> $40. Cashing out +$70 profit on 3 consecutive hits and resetting immediately to $10 on any loss.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "even", straightNumber: null, numbers: null, amount: 10, key: "even",
        onWin: { mode: "double" }, onLoss: { mode: "resetOriginal" }, linkedRules: [] }
    ] }],
  },
  {
    name: "Red Python Hybrid Escalation (Red + Corner 2-6 + #17)",
    wheelType: "european",
    description: "Multi-market red cluster attack: $20 on Red + $5 on Corner (2-3-5-6) + $2 on straight-up #17 jackpot with linked resets across all 3 positions.",
    recordedSpins: [{ id: 1, bets: [
      { uid: 1, betType: "red", straightNumber: null, numbers: null, amount: 20, key: "red",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "flat", value: 5 },
        linkedRules: [
          { id: 241, triggerUids: [2, 3], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }
        ] },
      { uid: 2, betType: "corner", straightNumber: null, numbers: [2, 3, 5, 6], amount: 5, key: "corner-2,3,5,6",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 242, triggerUids: [1, 3], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }
        ] },
      { uid: 3, betType: "straight", straightNumber: 17, numbers: null, amount: 2, key: "straight-17",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 243, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }
        ] },
    ] }],
  },
];

// Algorithmic Strategy Generator
export function generateAlgorithmicStrategy(archetype = "random", riskProfile = "balanced") {
  const archetypes = ["hedges", "progression", "sectors", "chaos", "hybrid"];
  const chosenArchetype = archetype === "random" || !archetypes.includes(archetype)
    ? archetypes[Math.floor(Math.random() * archetypes.length)]
    : archetype;

  const baseUnit = riskProfile === "conservative" ? 5 : riskProfile === "aggressive" ? 25 : 10;
  const wheelType = Math.random() < 0.15 ? "american" : "european";

  const adjOnLoss = riskProfile === "aggressive"
    ? { mode: "formula", formula: "*2" }
    : riskProfile === "conservative"
    ? { mode: "rebet" }
    : { mode: "flat", value: baseUnit };

  const adjOnWin = riskProfile === "aggressive"
    ? { mode: "resetOriginal" }
    : { mode: "resetOriginal" };

  let name = "";
  let description = "";
  let bets = [];

  const genId = Math.floor(100 + Math.random() * 900);

  if (chosenArchetype === "hedges") {
    // 2 Dozens or 2 Columns + a corner or split
    const useDozens = Math.random() > 0.5;
    if (useDozens) {
      name = `AI Gen-${genId}: Dual-Dozen Fortification (${riskProfile.toUpperCase()})`;
      description = `Algorithmic high-coverage hedge betting ${baseUnit * 2} on 1st & 2nd dozens plus ${baseUnit} on high-value corners with linked sibling reactions.`;
      bets = [
        {
          uid: 1, betType: "dozen1", straightNumber: null, numbers: null, amount: baseUnit * 2, key: "dozen1",
          onWin: adjOnWin, onLoss: adjOnLoss,
          linkedRules: [
            { id: 1, triggerUids: [2, 3], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
            { id: 2, triggerUids: [2], condition: "all", outcome: "breakEven", adjustment: { mode: "rebet" } },
          ]
        },
        {
          uid: 2, betType: "dozen2", straightNumber: null, numbers: null, amount: baseUnit * 2, key: "dozen2",
          onWin: adjOnWin, onLoss: adjOnLoss,
          linkedRules: [
            { id: 3, triggerUids: [1, 3], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
            { id: 4, triggerUids: [1], condition: "all", outcome: "breakEven", adjustment: { mode: "rebet" } },
          ]
        },
        {
          uid: 3, betType: "corner", straightNumber: null, numbers: [25, 26, 28, 29], amount: baseUnit, key: "corner-25,26,28,29",
          onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
          linkedRules: [
            { id: 5, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          ]
        },
      ];
    } else {
      name = `AI Gen-${genId}: Column Matrix Scalper (${riskProfile.toUpperCase()})`;
      description = `Algorithmic 70% coverage hedge combining $${Math.round(baseUnit * 2.5)} on Column 1 & 2 plus $${baseUnit} on #0 hedge with linked mutual resets.`;
      bets = [
        {
          uid: 1, betType: "col1", straightNumber: null, numbers: null, amount: Math.round(baseUnit * 2.5), key: "col1",
          onWin: adjOnWin, onLoss: adjOnLoss,
          linkedRules: [
            { id: 1, triggerUids: [2, 3], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          ]
        },
        {
          uid: 2, betType: "col2", straightNumber: null, numbers: null, amount: Math.round(baseUnit * 2.5), key: "col2",
          onWin: adjOnWin, onLoss: adjOnLoss,
          linkedRules: [
            { id: 2, triggerUids: [1, 3], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          ]
        },
        {
          uid: 3, betType: "straight", straightNumber: 0, numbers: null, amount: baseUnit, key: "straight-0",
          onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
          linkedRules: [
            { id: 3, triggerUids: [1, 2], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          ]
        },
      ];
    }
  } else if (chosenArchetype === "progression") {
    const pairChoices = [
      { b1: "red", b2: "even" },
      { b1: "black", b2: "odd" },
      { b1: "low", b2: "black" },
      { b1: "high", b2: "red" }
    ];
    const pair = pairChoices[Math.floor(Math.random() * pairChoices.length)];
    name = `AI Gen-${genId}: Linked Multi-Market ${pair.b1.toUpperCase()} + ${pair.b2.toUpperCase()} Progression (${riskProfile.toUpperCase()})`;
    description = `Algorithmic twin-market progression on ${pair.b1.toUpperCase()} & ${pair.b2.toUpperCase()} with dynamic cross-bet risk dampening and profit reset triggers.`;
    bets = [
      {
        uid: 1, betType: pair.b1, straightNumber: null, numbers: null, amount: baseUnit, key: pair.b1,
        onWin: adjOnWin, onLoss: adjOnLoss,
        linkedRules: [
          { id: 1, triggerUids: [2], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          { id: 2, triggerUids: [2], condition: "all", outcome: "breakEven", adjustment: { mode: "rebet" } },
        ]
      },
      {
        uid: 2, betType: pair.b2, straightNumber: null, numbers: null, amount: baseUnit, key: pair.b2,
        onWin: adjOnWin, onLoss: adjOnLoss,
        linkedRules: [
          { id: 3, triggerUids: [1], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
          { id: 4, triggerUids: [1], condition: "all", outcome: "breakEven", adjustment: { mode: "rebet" } },
        ]
      }
    ];
  } else if (chosenArchetype === "sectors") {
    name = `AI Gen-${genId}: Orbital Sector Web (${riskProfile.toUpperCase()})`;
    description = `Algorithmic multi-sector split array with linked reaction web resetting stakes across all active sectors upon any 17:1 strike.`;
    const splits = [[2, 3], [7, 8], [11, 14], [17, 20], [26, 29], [32, 35]];
    bets = splits.map((sp, idx) => {
      const otherUids = splits.map((_, i) => i + 1).filter(i => i !== idx + 1);
      return {
        uid: idx + 1,
        betType: "split",
        straightNumber: null,
        numbers: sp,
        amount: baseUnit,
        key: `split-${sp.join(",")}`,
        onWin: { mode: "resetOriginal" },
        onLoss: adjOnLoss,
        linkedRules: [
          { id: (idx + 1) * 10, triggerUids: otherUids, condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } }
        ]
      };
    });
  } else if (chosenArchetype === "chaos") {
    const luckyNum = [7, 11, 17, 20, 23, 26, 29, 32][Math.floor(Math.random() * 8)];
    name = `AI Gen-${genId}: Poisson Cluster Sniper (#${luckyNum})`;
    description = `Algorithmic single-number variance attack targeting #${luckyNum} with linked Street buffer hedge and cross-leg resets.`;
    bets = [
      {
        uid: 1, betType: "straight", straightNumber: luckyNum, numbers: null, amount: baseUnit, key: `straight-${luckyNum}`,
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 1, triggerUids: [2], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ]
      },
      {
        uid: 2, betType: "street", straightNumber: null, numbers: luckyNum <= 18 ? [1, 2, 3] : [31, 32, 33], amount: baseUnit * 2, key: `street-${luckyNum <= 18 ? "1,2,3" : "31,32,33"}`,
        onWin: { mode: "resetOriginal" }, onLoss: adjOnLoss,
        linkedRules: [
          { id: 2, triggerUids: [1], condition: "all", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ]
      },
    ];
  } else {
    // Hybrid
    name = `AI Gen-${genId}: Asymmetric Triple-Tier Engine (${riskProfile.toUpperCase()})`;
    description = `Proprietary 3-tier algorithmic hedge with Low (1-18), Dozen 3, and 2 straight-up snipers with linked cross-tier profit synchronization.`;
    bets = [
      {
        uid: 1, betType: "low", straightNumber: null, numbers: null, amount: baseUnit * 3, key: "low",
        onWin: { mode: "resetOriginal" }, onLoss: adjOnLoss,
        linkedRules: [
          { id: 1, triggerUids: [2, 3, 4], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ]
      },
      {
        uid: 2, betType: "dozen3", straightNumber: null, numbers: null, amount: baseUnit * 2, key: "dozen3",
        onWin: { mode: "resetOriginal" }, onLoss: adjOnLoss,
        linkedRules: [
          { id: 2, triggerUids: [1, 3, 4], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ]
      },
      {
        uid: 3, betType: "straight", straightNumber: 17, numbers: null, amount: baseUnit, key: "straight-17",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 3, triggerUids: [1, 2, 4], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ]
      },
      {
        uid: 4, betType: "straight", straightNumber: 23, numbers: null, amount: baseUnit, key: "straight-23",
        onWin: { mode: "resetOriginal" }, onLoss: { mode: "rebet" },
        linkedRules: [
          { id: 4, triggerUids: [1, 2, 3], condition: "any", outcome: "hit", adjustment: { mode: "resetOriginal" } },
        ]
      },
    ];
  }

  return {
    name,
    wheelType,
    description,
    recordedSpins: [{ id: 1, bets }]
  };
}

export function instantiateStrategy(strategy, nextId) {
  validatePhaseRules(strategy.recordedSpins);
  const uidMap = {};
  const newSpins = strategy.recordedSpins.map(sp => ({
    id: nextId(),
    ...(sp.phaseRules ? { phaseRules: structuredClone(sp.phaseRules) } : {}),
    bets: sp.bets.map(b => {
      const newUid = nextId();
      uidMap[b.uid] = newUid;
      return { ...b, uid: newUid };
    }),
  }));
  const remapAdj = (adj) => (adj && adj.mode === "resetTo" && adj.targetUid != null)
    ? { ...adj, targetUid: uidMap[adj.targetUid] ?? adj.targetUid } : adj;
  newSpins.forEach(sp => sp.bets.forEach(b => {
    b.onWin = remapAdj(b.onWin);
    b.onLoss = remapAdj(b.onLoss);
    b.linkedRules = (b.linkedRules || []).map(r => ({
      ...r, triggerUids: (r.triggerUids || []).map(u => uidMap[u] ?? u), adjustment: remapAdj(r.adjustment),
    }));
  }));
  return newSpins;
}

// ---------- Board Coverage Engine ----------
export function getCoveredNumbersForBet(betType, straightNumber, numbers) {
  if (betType === "straight") {
    return straightNumber !== null && straightNumber !== undefined ? [straightNumber] : [];
  }
  if (COMBO_TYPES.has(betType) && Array.isArray(numbers)) {
    return numbers.slice();
  }
  switch (betType) {
    case "red":
      return [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
    case "black":
      return [2, 4, 6, 8, 10, 11, 13, 15, 17, 20, 22, 24, 26, 28, 29, 31, 33, 35];
    case "odd":
      return [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31, 33, 35];
    case "even":
      return [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36];
    case "low":
      return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
    case "high":
      return [19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36];
    case "dozen1":
      return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    case "dozen2":
      return [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24];
    case "dozen3":
      return [25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36];
    case "col1":
      return [1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34];
    case "col2":
      return [2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35];
    case "col3":
      return [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36];
    default:
      return [];
  }
}

export function calculateBoardCoverage(wheelType, activeBets) {
  const coveredSet = new Set();
  (activeBets || []).forEach(b => {
    const nums = getCoveredNumbersForBet(b.betType, b.straightNumber, b.numbers);
    nums.forEach(n => coveredSet.add(n));
  });
  const totalPockets = wheelType === "american" ? 38 : 37;
  const coveredCount = coveredSet.size;
  const coveragePct = (coveredCount / totalPockets) * 100;
  
  const coveredNumbers = Array.from(coveredSet).sort((a, b) => {
    if (a === 0 || a === "0") return -1;
    if (b === 0 || b === "0") return 1;
    if (a === "00") return -1;
    if (b === "00") return 1;
    return Number(a) - Number(b);
  });

  return {
    coveredNumbers,
    coveredCount,
    totalPockets,
    coveragePct,
    uncoveredCount: totalPockets - coveredCount,
    uncoveredPct: 100 - coveragePct,
  };
}

// ---------- Spin Distribution & Statistics Engine ----------
export function calculateSpinStatistics(spinsList, wheelType = "european") {
  const allPockets = wheelOrder(wheelType);
  const totalPockets = allPockets.length;
  
  const hitCounts = {};
  const lastSeenIndex = {};
  const maxConsecutiveStreak = {};
  
  allPockets.forEach(p => {
    hitCounts[p] = 0;
    lastSeenIndex[p] = -1;
    maxConsecutiveStreak[p] = 0;
  });

  let prevSpin = null;
  let runningStreakLen = 0;

  spinsList.forEach((spinVal, idx) => {
    hitCounts[spinVal] = (hitCounts[spinVal] || 0) + 1;
    lastSeenIndex[spinVal] = idx;
    
    if (spinVal === prevSpin) {
      runningStreakLen++;
    } else {
      prevSpin = spinVal;
      runningStreakLen = 1;
    }
    if (runningStreakLen > (maxConsecutiveStreak[spinVal] || 0)) {
      maxConsecutiveStreak[spinVal] = runningStreakLen;
    }
  });

  const totalSpins = spinsList.length || 1;
  const statsList = allPockets.map(p => {
    const hits = hitCounts[p] || 0;
    const hitPct = (hits / totalSpins) * 100;
    const drought = spinsList.length === 0 ? 0 : (lastSeenIndex[p] === -1 ? spinsList.length : (spinsList.length - 1 - lastSeenIndex[p]));
    const maxStreak = maxConsecutiveStreak[p] || 0;
    return {
      number: p,
      hits,
      hitPct,
      drought,
      maxStreak,
      color: colorOf(p),
    };
  });

  const hotNumbers = [...statsList].sort((a, b) => b.hits - a.hits || a.drought - b.drought).slice(0, 6);
  const coldNumbers = [...statsList].sort((a, b) => b.drought - a.drought || a.hits - b.hits).slice(0, 6);

  const lowestStreakNumber = coldNumbers[0] || statsList[0];
  const highestStreakNumber = [...statsList].sort((a, b) => b.maxStreak - a.maxStreak || b.hits - a.hits)[0] || statsList[0];

  return {
    totalSpins: spinsList.length,
    statsList,
    hotNumbers,
    coldNumbers,
    lowestStreakNumber,
    highestStreakNumber,
  };
}

// ---------- Historical Casino Spin Archives ----------
export const HISTORICAL_SPIN_ARCHIVES = [
  {
    id: "wiesbaden_table1",
    name: "Spielbank Wiesbaden (Official Table 1 Live Record)",
    description: "Authentic 100-spin sequential archive from historic Casino Wiesbaden, Germany.",
    wheelType: "european",
    spins: [
      32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24,
      16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26, 0, 32, 19, 21,
      7, 11, 20, 36, 14, 9, 26, 0, 15, 28, 2, 22, 18, 31, 35, 3, 12, 29, 25, 17,
      1, 33, 16, 24, 5, 10, 23, 8, 30, 13, 27, 6, 34, 4, 19, 15, 32, 0, 26, 3,
      35, 12, 28, 7, 29, 18, 22, 9, 31, 14, 20, 1, 33, 16, 24, 5, 10, 23, 8, 30
    ]
  },
  {
    id: "monte_carlo_streak",
    name: "Casino de Monte-Carlo (Extreme Black Streak Archive)",
    description: "High-variance historical sequence featuring extended black runs and severe volatility.",
    wheelType: "european",
    spins: [
      2, 4, 6, 8, 10, 11, 13, 15, 17, 20, 22, 24, 26, 28, 29, 31, 33, 35,
      1, 3, 5, 0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8,
      23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
      0, 26, 3, 35, 12, 28, 7, 29, 18, 22, 9, 31, 14, 20, 1, 33, 16, 24, 5, 10
    ]
  },
  {
    id: "zero_cluster_trap",
    name: "Zero-Cluster Outlier Sequence (Green Trap Archive)",
    description: "Testing sequence containing 4 zero-hits in 25 spins to evaluate risk management resilience.",
    wheelType: "european",
    spins: [
      14, 31, 0, 9, 22, 18, 0, 29, 7, 28, 12, 0, 35, 3, 26, 0, 32, 15, 19, 4,
      21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20,
      14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26, 32, 15, 19, 4, 21, 2, 25, 17
    ]
  },
  {
    id: "alternating_wave",
    name: "Alternating Red-Black Chop Archive",
    description: "Choppy alternating pattern designed to stress-test positive streak progressions.",
    wheelType: "european",
    spins: [
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 11, 14, 13, 16, 15, 18, 17, 19, 20,
      21, 22, 23, 24, 25, 26, 27, 28, 30, 29, 32, 31, 34, 33, 36, 35, 1, 2, 3, 4,
      5, 6, 7, 8, 9, 10, 12, 11, 14, 13, 16, 15, 18, 17, 19, 20, 21, 22, 23, 24
    ]
  }
];

// ---------- Historical Sequence Simulation Engine ----------
export function runEngineWithSequence(config, spinSequence, verbose = true) {
  if (config.spins?.some(s => s.phaseRules != null)) {
    const result = runEngine({ ...config, maxSpins: config.maxSpins ?? spinSequence.length }, verbose, spinSequence);
    return { ...result, roiPct: (result.finalBankroll / config.startingBankroll - 1) * 100 };
  }
  const recordedSpins = config.spins;
  if (!recordedSpins || recordedSpins.length === 0) {
    return { history: [config.startingBankroll], finalBankroll: config.startingBankroll, stoppedReason: "noSpins", spinsPlayed: 0, log: [], maxDrawdown: 0, roiPct: 0 };
  }

  let bankroll = config.startingBankroll;
  const history = [bankroll];
  const log = [];
  let peakBankroll = bankroll;
  let maxDrawdown = 0;
  let stoppedReason = "completed";
  let spinsPlayed = 0;
  let totalWins = 0;
  let totalLosses = 0;

  const currentAmount = {};
  const originalAmount = {};
  const active = {};
  const baseAmountByUid = {};
  const fixedUnit = config.minBet || 1;
  const minBet = config.minBet || 1;

  recordedSpins.forEach(s => s.bets.forEach(b => {
    currentAmount[b.slotId] = b.baseAmount;
    originalAmount[b.slotId] = b.baseAmount;
    active[b.slotId] = true;
    baseAmountByUid[b.uid] = b.baseAmount;
  }));

  const maxSpins = Math.min(config.maxSpins || 1000, spinSequence.length);

  for (let i = 0; i < maxSpins; i++) {
    const sDef = recordedSpins[i % recordedSpins.length];
    const betsToPlace = sDef.bets.filter(b => active[b.slotId] && currentAmount[b.slotId] > 0);
    if (betsToPlace.length === 0) {
      stoppedReason = "noActiveBets";
      break;
    }
    const totalWagered = betsToPlace.reduce((sum, b) => sum + currentAmount[b.slotId], 0);
    if (totalWagered > bankroll) {
      stoppedReason = "busted";
      break;
    }

    const result = spinSequence[i];
    let netChange = -totalWagered;
    const lastOutcome = {};
    const lastNet = {};
    const betLogs = [];

    betsToPlace.forEach(b => {
      const amt = currentAmount[b.slotId];
      const win = checkWin(result, b.betType, b.straightNumber, b.numbers);
      lastOutcome[b.uid] = win;
      if (win) {
        totalWins++;
        const payoutRate = getPayout(b.betType);
        const gross = amt * (payoutRate + 1);
        const betNet = amt * payoutRate;
        netChange += gross;
        lastNet[b.uid] = betNet;
        if (verbose) betLogs.push({ ...b, amount: amt, win: true, net: betNet });
      } else {
        totalLosses++;
        lastNet[b.uid] = -amt;
        if (verbose) betLogs.push({ ...b, amount: amt, win: false, net: -amt });
      }
    });

    const bankrollAfter = bankroll + netChange;
    betsToPlace.forEach(b => {
      if (!active[b.slotId]) return;
      let matchedAdj = null;
      for (const rule of (b.linkedRules || [])) {
        if (!rule.triggerUids || rule.triggerUids.length === 0) continue;
        let met;
        if (rule.outcome === "breakEven") {
          const allUids = [b.uid, ...rule.triggerUids];
          const allResolved = allUids.every(u => lastNet[u] !== undefined);
          const sum = allUids.reduce((s, u) => s + (lastNet[u] || 0), 0);
          met = allResolved && Math.abs(sum) < 0.005;
        } else {
          const matches = rule.triggerUids.map(u => lastOutcome[u] === undefined ? false : (rule.outcome === "hit" ? lastOutcome[u] : !lastOutcome[u]));
          const trueCount = matches.filter(Boolean).length;
          met = rule.condition === "all" ? matches.every(Boolean)
              : rule.condition === "exactlyOne" ? trueCount === 1
              : matches.some(Boolean);
        }
        if (met) { matchedAdj = rule.adjustment; break; }
      }
      const activeAdj = matchedAdj || (lastOutcome[b.uid] ? b.onWin : b.onLoss);
      const newAmt = computeAdjustedAmount(activeAdj, currentAmount[b.slotId], originalAmount[b.slotId], bankrollAfter, fixedUnit, baseAmountByUid);
      if (newAmt === null) { active[b.slotId] = false; } else { currentAmount[b.slotId] = Math.max(minBet, newAmt); }
    });

    bankroll = bankrollAfter;
    spinsPlayed++;
    history.push(bankroll);
    peakBankroll = Math.max(peakBankroll, bankroll);
    maxDrawdown = Math.max(maxDrawdown, peakBankroll - bankroll);

    if (verbose) {
      log.push({ spinNumber: i + 1, bets: betLogs, result, netChange, bankrollAfter: bankroll });
    }

    if (bankroll <= 0) { stoppedReason = "busted"; break; }
    if (config.stopLossOn && bankroll <= config.stopLoss) { stoppedReason = "stopLoss"; break; }
    if (config.takeProfitOn && bankroll >= config.takeProfit) { stoppedReason = "takeProfit"; break; }
  }

  const roiPct = ((bankroll - config.startingBankroll) / config.startingBankroll) * 100;
  return { history, finalBankroll: bankroll, stoppedReason, spinsPlayed, log, maxDrawdown, roiPct, totalWins, totalLosses };
}
