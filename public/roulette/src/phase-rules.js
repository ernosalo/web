// Optional phase-based rule system. One layout, named groups, explicit transitions.
export const PHASE_OUTCOMES = ["profit", "breakEven", "loss"];
const validId = id => typeof id === "string" && /^[A-Za-z][A-Za-z0-9_-]{0,39}$/.test(id);
const fail = msg => { throw new Error(`Phase rules: ${msg}`); };

export function defaultPhaseRules() {
  return {
    version: 1, initial: "base", groups: ["A", "B"],
    phases: [{ id: "base", transitions: Object.fromEntries(PHASE_OUTCOMES.map(outcome => [outcome, { next: "base", action: "keep" }])) }]
  };
}

export function validatePhaseRules(spins) {
  const configured = spins.filter(s => s.phaseRules != null);
  if (!configured.length) return null;
  if (spins.length !== 1) fail("use exactly one spin layout in phase mode.");
  const { phaseRules: rules, bets } = configured[0];
  if (rules.version !== 1) fail("unsupported version.");
  if (!Array.isArray(rules.groups) || !rules.groups.length || !rules.groups.every(validId) || new Set(rules.groups).size !== rules.groups.length) fail("provide unique, valid group IDs.");
  if (!Array.isArray(rules.phases) || !rules.phases.length || !rules.phases.every(p => p && validId(p.id))) fail("provide at least one valid phase ID.");
  const ids = new Set(rules.phases.map(p => p.id));
  if (ids.size !== rules.phases.length || !ids.has(rules.initial)) fail("phase IDs must be unique and initial must name a phase.");
  if (!Array.isArray(bets) || !bets.length) fail("at least one bet is required.");
  for (const b of bets) {
    if (!rules.groups.includes(b.phaseGroup)) fail("each bet must belong to a declared group.");
    const amount = Number(b.baseAmount ?? b.amount);
    if (!Number.isFinite(amount) || amount <= 0) fail("base amounts must be finite and positive.");
  }
  for (const p of rules.phases) for (const outcome of PHASE_OUTCOMES) {
    const t = p.transitions?.[outcome];
    if (!t || !ids.has(t.next)) fail(`${p.id}/${outcome}: invalid next phase.`);
    if (!["keep", "reset", "multiply"].includes(t.action)) fail(`${p.id}/${outcome}: invalid action.`);
    if (t.action === "multiply" && (!rules.groups.includes(t.group) || typeof t.multiplier !== "number" || !Number.isFinite(t.multiplier) || t.multiplier <= 0)) fail(`${p.id}/${outcome}: select a valid group and positive finite multiplier.`);
  }
  return rules;
}

export function phaseOutcome(net) {
  return Math.abs(net) < 0.005 ? "breakEven" : net > 0 ? "profit" : "loss";
}

export function applyPhaseTransition(phaseMap, phase, net, bets, amounts, originals) {
  const transition = phaseMap.get(phase).transitions[phaseOutcome(net)];
  if (transition.action === "reset") {
    for (const bet of bets) amounts[bet.slotId] = originals[bet.slotId];
  } else if (transition.action === "multiply") {
    for (const bet of bets) if (bet.phaseGroup === transition.group) amounts[bet.slotId] *= transition.multiplier;
  }
  return transition.next;
}

// Describe the initial phase layout's per-bet limits without changing its stakes.
export function initialPhaseTableLimits(spins, minBet, maxBet) {
  if (spins.length !== 1 || !spins[0].phaseRules || !spins[0].bets.length) return null;
  const amounts = spins[0].bets.map(b => Number(b.baseAmount ?? b.amount));
  if (amounts.some(a => !Number.isFinite(a) || a <= 0)) return null;
  const requiredMin = Math.min(...amounts), requiredMax = Math.max(...amounts);
  return { requiredMin, requiredMax,
    incompatible: minBet > requiredMin || maxBet < requiredMax,
    suggestedMin: Math.min(minBet, requiredMin),
    suggestedMax: Math.max(maxBet, requiredMax) };
}
