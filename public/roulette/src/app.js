import { defaultPhaseRules, PHASE_OUTCOMES, initialPhaseTableLimits } from "./phase-rules.js";
// ==========================================================================
// Roulette Strategy Backtester - Main Vanilla JS Application
// ==========================================================================

import {
  wheelOrder, spinWheel, checkWin, getPayout, betLabel, keyFor,
  ADJUSTMENT_MODES, DEFAULT_ADJ, parseFormula, describeFormula,
  adjustmentSymbol, runEngine, runMonteCarlo, buildEngineConfig,
  BUILTIN_STRATEGIES, instantiateStrategy, COMBO_NAMES, generateAlgorithmicStrategy,
  computeStrategyScore
} from "./engine.js";

import { renderBoard, CHIP_DENOMS } from "./board.js";
import { createWheelElement } from "./wheel.js";
import { renderTrajectoryChart, renderDistributionChart, renderMultiTrajectoryChart, STRATEGY_COLORS } from "./charts.js";
import {
  getSavedStrategyIndex, saveStrategyToIndex, loadStrategyFromStorage,
  deleteStrategyFromStorage,
  getSavedTestingProfiles, saveTestingProfile, deleteTestingProfile
} from "./storage.js";

// Global Application State
const state = {
  phase: "record", // "record" | "edit" | "results" | "library"
  wheelType: "european",
  chipValue: 10,
  activeBets: [],
  lastBets: [],
  insufficientFlash: false,
  spinning: false,
  rotation: 0,
  prevRotation: 0,
  winningColor: null,
  targetResult: null,
  resultLabel: "—",
  practiceBankroll: 1000,
  recordedSpins: [],
  idCounter: 0,

  startingBankroll: 1000,
  tableMinBet: 10,
  maxBet: 500,
  stopLossOn: true,
  stopLoss: 200,
  takeProfitOn: true,
  takeProfit: 2000,
  numSimulations: 300,
  spinCount: 500,
  backtestWheelMode: "european", // "european" | "american" | "both"
  backtestTargetMode: "single", // "single" | "multi"
  selectedStrategyIds: ["current", "builtin-0", "builtin-1", "builtin-2"],
  comparisonTab: "leaderboard", // "leaderboard" | "chart" | "table" | "breakdown"
  leaderboardSort: "score", // "score" | "roi" | "winRate" | "drawdown" | "bust" | "final"
  selectedBreakdownIdx: 0,
  simProgress: { current: 0, total: 0, name: "" },
  results: null,
  running: false,

  previewLen: 20,
  previewResult: null,
  previewWheelType: "european",
  previewStepIndex: 0,
  previewPlaying: false,
  previewRotation: 0,
  previewPrevRotation: 0,
  previewSpinning: false,
  previewWinningColor: null,
  previewResultLabel: "—",

  savedStrategies: [],
  saveName: "",
  importText: "",
  exportText: "",
  libraryMsg: "",
  librarySelectedIds: new Set(["builtin-0", "builtin-1", "builtin-2", "builtin-3"]),
  librarySearchQuery: "",
  libraryCategoryFilter: "all",

  savedTestingProfiles: [],
  showSaveProfileForm: false,
  profileSaveName: "",
  profileFeedbackMsg: "",
  trajectoryLegendExpanded: false,
  trajectoryLegendFilter: "",
  trajectoryLegendSort: "roi",
  librarySortFilter: "default",
};

export const STAT_INFO_DEFINITIONS = {
  "Avg final bankroll": "The average ending bankroll across all simulated Monte Carlo sessions. Reflects the mathematical expected dollar return over the given spin duration.",
  "Median final": "The 50th percentile outcome: exactly half of all simulated sessions finished above this amount and half below. Highly robust against rare outlier jackpots.",
  "Best case": "The single highest peak final bankroll recorded across all simulated trials in the backtest.",
  "Worst case": "The single lowest ending bankroll observed across all simulated trials.",
  "ROI (avg)": "Return on Investment: the average percentage net gain or loss relative to the starting bankroll ((Avg Final - Starting Bankroll) / Starting Bankroll × 100%).",
  "Std deviation": "Standard Deviation: measures the spread and volatility of ending bankrolls. Higher values indicate wider dispersion, unpredictability, and session risk.",
  "10th percentile": "P10 downside threshold: 90% of all simulated sessions finished with AT LEAST this bankroll. Represents realistic worst-case scenario planning.",
  "25th percentile": "P25 lower quartile: 75% of simulated sessions finished with a bankroll above this amount.",
  "75th percentile": "P75 upper quartile: 25% of simulated sessions reached or exceeded this bankroll.",
  "90th percentile": "P90 upside potential: only the top 10% best simulated sessions achieved a higher final bankroll.",
  "Avg max drawdown": "The average largest peak-to-trough dollar decline experienced within a session. Measures how deeply into the red you fell before recovering or exiting.",
  "Worst drawdown": "The maximum peak-to-trough bankroll plunge observed across any single session in the entire simulation.",
  "% Profitable": "The percentage of simulated sessions that ended with more money than the initial starting bankroll.",
  "% Break-even": "The percentage of sessions that ended with an exact break-even bankroll (equal to starting capital).",
  "% Busted": "The percentage of sessions where your bankroll dropped to $0 or below the minimum required bet to continue playing.",
  "% Hit table limit": "Sessions stopped before placing a phase-based wager because an exact required bet exceeded the maximum or was below the minimum. No wager was placed on that spin.",
  "% Hit stop-loss": "The percentage of sessions that reached or breached your designated loss limit and automatically stopped.",
  "% Hit take-profit": "The percentage of sessions that reached your profit target goal and locked in gains.",
  "% Ran full length": "The percentage of sessions that survived all planned spins without hitting stop-loss, take-profit, or busting.",
  "Avg spins played": "The average number of spins actually completed before session termination."
};

export function showStatInfoModal(title, description) {
  const existing = document.querySelector(".stat-info-modal-backdrop");
  if (existing) existing.remove();

  const backdrop = document.createElement("div");
  backdrop.className = "stat-info-modal-backdrop";

  backdrop.innerHTML = `
    <div class="stat-info-modal">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;border-bottom:1px solid rgba(212,175,55,0.3);padding-bottom:6px;">
        <div style="font-size:14px;font-weight:700;color:var(--felt-gold);display:flex;align-items:center;gap:6px;">
          <span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:rgba(212,175,55,0.2);color:var(--felt-gold);font-size:11px;">?</span>
          <span>${title}</span>
        </div>
        <button class="btn-small close-modal-btn" style="padding:2px 8px;font-size:12px;cursor:pointer;">✕</button>
      </div>
      <div style="font-size:12px;color:#f0ead6;line-height:1.6;margin-bottom:14px;">
        ${description}
      </div>
      <div style="text-align:right;">
        <button class="btn-primary close-modal-btn-confirm" style="font-size:11.5px;padding:4px 14px;cursor:pointer;">Got it</button>
      </div>
    </div>
  `;

  const close = () => backdrop.remove();
  backdrop.querySelector(".close-modal-btn").onclick = close;
  backdrop.querySelector(".close-modal-btn-confirm").onclick = close;
  backdrop.onclick = (e) => {
    if (e.target === backdrop) close();
  };

  document.body.appendChild(backdrop);
}


function colorOf(val) {
  if (val === 0 || val === "0" || val === "00") return "green";
  const REDS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
  return REDS.includes(Number(val)) ? "red" : "black";
}

// Preview stats cache for quick at-a-glance metrics
const previewStatsCache = new Map();

function getStrategyPreviewStats(strategy) {
  if (!strategy || !strategy.recordedSpins || !strategy.recordedSpins.length) return null;
  const cacheKey = JSON.stringify({
    name: strategy.name || "custom",
    wheelType: strategy.wheelType || "european",
    spins: strategy.recordedSpins
  });
  if (previewStatsCache.has(cacheKey)) {
    return previewStatsCache.get(cacheKey);
  }
  try {
    const config = buildEngineConfig(strategy.recordedSpins, {
      startingBankroll: 1000,
      minBet: strategy.recordedSpins.some(s => s.phaseRules) ? 1 : 5,
      maxBet: 500,
      stopLossOn: true,
      stopLoss: 200,
      takeProfitOn: true,
      takeProfit: 2000,
      maxSpins: 100,
      numSimulations: 100,
      wheelType: strategy.wheelType || "european"
    });
    const res = runMonteCarlo(config);
    const totalBets = strategy.recordedSpins.reduce((s, sp) => s + sp.bets.length, 0);
    const stats = {
      winRate: ((res.profitable / res.total) * 100).toFixed(1),
      roi: res.roiPct.toFixed(1),
      avgFinal: Math.round(res.avg),
      maxDrawdown: Math.round(res.avgMaxDrawdown),
      bustRate: ((res.busted / res.total) * 100).toFixed(1),
      spinsCount: strategy.recordedSpins.length,
      totalBets,
      wheelType: strategy.wheelType || "european"
    };
    previewStatsCache.set(cacheKey, stats);
    return stats;
  } catch (e) {
    return null;
  }
}

function nextId() {
  return ++state.idCounter;
}

function newBetDefaults() {
  return { onWin: { ...DEFAULT_ADJ }, onLoss: { ...DEFAULT_ADJ }, linkedRules: [] };
}

function allBetOptions() {
  return state.recordedSpins.flatMap((sp, spIdx) =>
    sp.bets.map(bet => ({
      uid: bet.uid,
      label: `Spin ${spIdx + 1}: ${betLabel(bet)} ($${bet.amount})`
    }))
  );
}

// ---------- UI Rendering Controller ----------
const appRoot = document.getElementById("root");

export function renderApp() {
  if (!appRoot) return;
  appRoot.innerHTML = "";

  const container = document.createElement("div");
  container.className = "app-container";

  // App Header
  const header = document.createElement("div");
  header.className = "app-header";
  header.innerHTML = `
    <div class="app-title">◆ Roulette Strategy Backtester ◆</div>
    <div class="app-subtitle">Play your strategy, record it, then replay it across hundreds of simulated spins.</div>
  `;
  container.appendChild(header);

  // Phase Step Indicator
  const nav = document.createElement("div");
  nav.className = "phase-nav";

  const steps = [
    { key: "record", label: "1. Play & Record" },
    { key: "edit", label: "2. Edit Strategy" },
    { key: "results", label: "3. Backtest Results" },
  ];

  steps.forEach(s => {
    const btn = document.createElement("div");
    btn.className = `phase-step ${state.phase === s.key ? "active" : ""}`;
    btn.innerText = s.label;
    btn.onclick = () => {
      if (s.key === "results" && !state.results) return;
      if (s.key === "edit") {
        if (state.recordedSpins.length === 0) {
          if (state.activeBets && state.activeBets.length > 0) {
            state.recordedSpins = [{
              id: nextId(),
              bets: state.activeBets.map(b => ({
                uid: nextId(),
                betType: b.betType,
                straightNumber: b.straightNumber,
                numbers: b.numbers,
                amount: b.amount,
                key: b.key,
                onWin: b.onWin || { ...DEFAULT_ADJ },
                onLoss: b.onLoss || { ...DEFAULT_ADJ },
                linkedRules: b.linkedRules || [],
              }))
            }];
          } else {
            state.recordedSpins = [{
              id: nextId(),
              bets: [{
                uid: nextId(),
                betType: "red",
                straightNumber: null,
                numbers: null,
                amount: 10,
                key: "red",
                onWin: { ...DEFAULT_ADJ },
                onLoss: { ...DEFAULT_ADJ },
                linkedRules: []
              }]
            }];
          }
        }
      }
      state.phase = s.key;
      renderApp();
    };
    nav.appendChild(btn);
  });
  container.appendChild(nav);

  // Library Toggle Button
  const libWrapper = document.createElement("div");
  libWrapper.className = "library-btn-wrapper";
  const libBtn = document.createElement("button");
  libBtn.className = "btn-small";
  libBtn.style.background = state.phase === "library" ? "#d4af37" : "transparent";
  libBtn.style.color = state.phase === "library" ? "#0d2b21" : "#f0ead6";
  libBtn.style.borderColor = state.phase === "library" ? "#d4af37" : "#2a5c47";
  libBtn.innerText = state.phase === "library" ? "← Back to Table" : "📁 Strategy Library";
  libBtn.onclick = () => {
    state.phase = state.phase === "library" ? "record" : "library";
    renderApp();
  };
  libWrapper.appendChild(libBtn);
  container.appendChild(libWrapper);

  // Active View Renderer
  if (state.phase === "library") {
    renderLibraryView(container);
  } else if (state.phase === "record") {
    renderRecordView(container);
  } else if (state.phase === "edit") {
    renderEditView(container);
  } else if (state.phase === "results" && state.results) {
    renderResultsView(container);
  }

  appRoot.appendChild(container);
}

// ---------- 1. Record Mode View ----------
function renderRecordView(container) {
  const totalStaked = state.activeBets.reduce((s, b) => s + b.amount, 0);
  const remaining = state.practiceBankroll - totalStaked;

  const wrap = document.createElement("div");

  // Top Controls Bar (Wheel selector & Bankroll)
  const topBar = document.createElement("div");
  topBar.style.display = "flex";
  topBar.style.justifyContent = "space-between";
  topBar.style.alignItems = "center";
  topBar.style.marginBottom = "10px";

  const wheelSelect = document.createElement("select");
  wheelSelect.style.width = "auto";
  wheelSelect.innerHTML = `
    <option value="european" ${state.wheelType === "european" ? "selected" : ""}>European (0)</option>
    <option value="american" ${state.wheelType === "american" ? "selected" : ""}>American (0, 00)</option>
  `;
  wheelSelect.onchange = (e) => {
    state.wheelType = e.target.value;
    state.activeBets = [];
    renderApp();
  };
  topBar.appendChild(wheelSelect);

  const bankrollDisplay = document.createElement("div");
  bankrollDisplay.style.fontFamily = "ui-monospace, monospace";
  bankrollDisplay.style.fontSize = "14px";
  const bColor = state.practiceBankroll >= state.startingBankroll ? "#d4af37" : "#b3432b";
  bankrollDisplay.innerHTML = `Bankroll: <span style="color:${bColor};font-weight:700;">$${state.practiceBankroll.toFixed(0)}</span>`;
  topBar.appendChild(bankrollDisplay);
  wrap.appendChild(topBar);

  // Animated Wheel
  const wheelObj = createWheelElement(
    state.wheelType,
    state.rotation,
    state.spinning,
    state.resultLabel,
    state.winningColor,
    state.prevRotation,
    3200,
    state.targetResult
  );
  wrap.appendChild(wheelObj.wrapper);

  // Staked status & Action Buttons
  const statusBlock = document.createElement("div");
  statusBlock.style.textAlign = "center";
  statusBlock.style.margin = "10px 0";
  statusBlock.innerHTML = `
    <div style="font-size:12px;color:#9fc2ae;margin-bottom:2px;">
      Staked this spin: <span style="color:#d4af37;font-family:ui-monospace, monospace;font-weight:700;">$${totalStaked}</span>
      &nbsp;·&nbsp; Available: <span style="font-family:ui-monospace, monospace;">$${remaining}</span>
    </div>
    ${state.insufficientFlash ? `<div style="font-size:11px;color:#b3432b;font-weight:600;">Not enough bankroll for that chip</div>` : ""}
  `;

  const btnRow = document.createElement("div");
  btnRow.style.display = "flex";
  btnRow.style.gap = "8px";
  btnRow.style.justifyContent = "center";
  btnRow.style.marginTop = "6px";
  btnRow.style.flexWrap = "wrap";

  // Spin Button
  const spinBtn = document.createElement("button");
  spinBtn.className = "btn-primary";
  spinBtn.disabled = state.activeBets.length === 0 || state.spinning;
  spinBtn.innerText = state.spinning ? "Spinning…" : "Spin";
  spinBtn.onclick = handleLiveSpin;
  btnRow.appendChild(spinBtn);

  // Rebet Button
  const rebetBtn = document.createElement("button");
  rebetBtn.className = "btn-secondary";
  rebetBtn.style.color = (state.lastBets.length === 0 || state.activeBets.length > 0) ? "#9fc2ae" : "#d4af37";
  rebetBtn.style.borderColor = "#d4af37";
  rebetBtn.disabled = state.lastBets.length === 0 || state.spinning || state.activeBets.length > 0;
  rebetBtn.innerText = "↻ Rebet";
  rebetBtn.onclick = () => {
    if (state.lastBets.length === 0 || state.spinning) return;
    const total = state.lastBets.reduce((s, b) => s + b.amount, 0);
    if (total > state.practiceBankroll) {
      flashInsufficient();
      return;
    }
    state.activeBets = state.lastBets.map(b => ({ ...b, uid: nextId() }));
    renderApp();
  };
  btnRow.appendChild(rebetBtn);

  // Clear Bets Button
  if (state.activeBets.length > 0 && !state.spinning) {
    const clearBtn = document.createElement("button");
    clearBtn.className = "btn-secondary";
    clearBtn.innerText = "Clear Bets";
    clearBtn.onclick = () => {
      state.activeBets = [];
      renderApp();
    };
    btnRow.appendChild(clearBtn);
  }

  statusBlock.appendChild(btnRow);
  wrap.appendChild(statusBlock);

  // Chip Denomination Selector
  const chipsRow = document.createElement("div");
  chipsRow.className = "chips-row";
  CHIP_DENOMS.forEach(denom => {
    const chip = document.createElement("button");
    chip.className = `chip-btn chip-${denom} ${state.chipValue === denom ? "selected" : ""}`;
    chip.innerText = `$${denom}`;
    chip.onclick = () => {
      state.chipValue = denom;
      renderApp();
    };
    chipsRow.appendChild(chip);
  });
  wrap.appendChild(chipsRow);

  // Roulette Board
  const boardHost = document.createElement("div");
  renderBoard(boardHost, state.wheelType, state.activeBets, handlePlaceBet);
  wrap.appendChild(boardHost);

  // Active Bets Badges
  if (state.activeBets.length > 0) {
    const badgesWrap = document.createElement("div");
    badgesWrap.style.display = "flex";
    badgesWrap.style.flexWrap = "wrap";
    badgesWrap.style.gap = "5px";
    badgesWrap.style.marginTop = "10px";

    state.activeBets.forEach(b => {
      const pill = document.createElement("span");
      pill.className = "bet-pill";
      pill.innerHTML = `
        ${betLabel(b)} · $${b.amount}
        <button class="bet-pill-remove" title="Remove bet">✕</button>
      `;
      pill.querySelector(".bet-pill-remove").onclick = () => {
        state.activeBets = state.activeBets.filter(x => x.key !== b.key);
        renderApp();
      };
      badgesWrap.appendChild(pill);
    });
    wrap.appendChild(badgesWrap);
  }

  // Footer Navigation
  const footerRow = document.createElement("div");
  footerRow.style.display = "flex";
  footerRow.style.justifyContent = "space-between";
  footerRow.style.alignItems = "center";
  footerRow.style.marginTop = "14px";

  const spinCountMsg = document.createElement("div");
  spinCountMsg.style.fontSize = "12px";
  spinCountMsg.style.color = "#9fc2ae";
  spinCountMsg.innerText = `${state.recordedSpins.length} spin${state.recordedSpins.length !== 1 ? "s" : ""} recorded`;
  footerRow.appendChild(spinCountMsg);

  const stopRecordBtn = document.createElement("button");
  stopRecordBtn.className = "btn-primary";
  stopRecordBtn.innerText = state.recordedSpins.length > 0 ? "Edit Strategy (2) →" : "Configure Strategy (2) →";
  stopRecordBtn.onclick = () => {
    if (state.recordedSpins.length === 0) {
      if (state.activeBets && state.activeBets.length > 0) {
        state.recordedSpins = [{
          id: nextId(),
          bets: state.activeBets.map(b => ({
            uid: nextId(),
            betType: b.betType,
            straightNumber: b.straightNumber,
            numbers: b.numbers,
            amount: b.amount,
            key: b.key,
            onWin: b.onWin || { ...DEFAULT_ADJ },
            onLoss: b.onLoss || { ...DEFAULT_ADJ },
            linkedRules: b.linkedRules || [],
          }))
        }];
      } else {
        state.recordedSpins = [{
          id: nextId(),
          bets: [{
            uid: nextId(),
            betType: "red",
            straightNumber: null,
            numbers: null,
            amount: 10,
            key: "red",
            onWin: { ...DEFAULT_ADJ },
            onLoss: { ...DEFAULT_ADJ },
            linkedRules: []
          }]
        }];
      }
    }
    state.phase = "edit";
    renderApp();
  };
  footerRow.appendChild(stopRecordBtn);
  wrap.appendChild(footerRow);

  // Recorded History List (if any)
  if (state.recordedSpins.length > 0) {
    const histWrap = document.createElement("div");
    histWrap.className = "history-list";
    histWrap.style.marginTop = "10px";
    state.recordedSpins.slice(-6).reverse().forEach(s => {
      const item = document.createElement("div");
      item.className = "history-item";
      const resCol = s.netChange >= 0 ? "#d4af37" : "#b3432b";
      item.innerHTML = `
        <span>${s.bets.map(betLabel).join(", ")}</span>
        <span style="color:${resCol};font-weight:600;">${s.result} — ${s.netChange >= 0 ? "+" : ""}${s.netChange}</span>
      `;
      histWrap.appendChild(item);
    });
    wrap.appendChild(histWrap);
  }

  container.appendChild(wrap);
}

function flashInsufficient() {
  state.insufficientFlash = true;
  renderApp();
  setTimeout(() => {
    state.insufficientFlash = false;
    renderApp();
  }, 1200);
}

function handlePlaceBet(spotDescriptor) {
  if (state.spinning) return;
  const totalStaked = state.activeBets.reduce((s, b) => s + b.amount, 0);
  const remaining = state.practiceBankroll - totalStaked;
  if (state.chipValue > remaining) {
    flashInsufficient();
    return;
  }
  const idx = state.activeBets.findIndex(b => b.key === spotDescriptor.key);
  if (idx >= 0) {
    state.activeBets[idx].amount += state.chipValue;
  } else {
    state.activeBets.push({
      ...spotDescriptor,
      amount: state.chipValue,
      uid: nextId(),
      ...newBetDefaults()
    });
  }
  renderApp();
}

function handleLiveSpin() {
  if (state.activeBets.length === 0 || state.spinning) return;
  if (state.recordedSpins.some(s => s.phaseRules)) {
    if (!window.confirm("Recording a new spin will replace the active phase strategy. Save it to the library first if needed. Continue?")) return;
    state.recordedSpins = [];
    state.previewResult = null;
    state.results = null;
  }

  const result = spinWheel(state.wheelType);
  const order = wheelOrder(state.wheelType);
  const seg = 360 / order.length;
  const targetIdx = order.indexOf(result);
  const targetAngle = targetIdx * seg + seg / 2;

  const currentMod = state.rotation % 360;
  const desiredMod = (360 - targetAngle) % 360;
  let delta = desiredMod - currentMod;
  if (delta < 0) delta += 360;

  state.prevRotation = state.rotation;
  state.rotation = state.rotation + 360 * 2 + delta;
  state.spinning = true;
  state.resultLabel = "…";
  state.winningColor = null;
  state.targetResult = result;
  renderApp();

  setTimeout(() => {
    let netChange = 0;
    const resolvedBets = state.activeBets.map(b => {
      const isWin = checkWin(result, b.betType, b.straightNumber, b.numbers);
      netChange += isWin ? b.amount * getPayout(b.betType) : -b.amount;
      return { ...b, isWin };
    });

    state.practiceBankroll += netChange;
    state.lastBets = state.activeBets.map(b => ({
      betType: b.betType, straightNumber: b.straightNumber, numbers: b.numbers,
      amount: b.amount, key: b.key, onWin: b.onWin, onLoss: b.onLoss, linkedRules: b.linkedRules
    }));
    state.recordedSpins.push({
      id: nextId(),
      bets: resolvedBets,
      result,
      netChange
    });
    state.resultLabel = String(result);
    state.winningColor = colorOf(result);
    state.prevRotation = state.rotation;
    state.spinning = false;
    state.activeBets = [];
    renderApp();
  }, 3200);
}

// ---------- 2. Edit Strategy View ----------
function renderEditView(container) {
  const wrap = document.createElement("div");

  // Strategy Generator & Controls Top Bar
  const genBar = document.createElement("div");
  genBar.className = "panel";
  genBar.style.padding = "8px 12px";
  genBar.style.marginBottom = "10px";
  genBar.style.display = "flex";
  genBar.style.justifyContent = "space-between";
  genBar.style.alignItems = "center";
  genBar.style.flexWrap = "wrap";
  genBar.style.gap = "8px";

  genBar.innerHTML = `
    <div>
      <div style="font-size:12.5px;font-weight:700;color:var(--felt-gold);display:flex;align-items:center;gap:6px;">
        <span>⚡ Algorithmic Strategy Generator</span>
      </div>
      <div style="font-size:10.5px;color:var(--felt-muted);">Generate new randomized or archetype-based strategies instantly.</div>
    </div>
    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
      <select class="small-select gen-archetype-select" style="width:auto;font-size:11px;">
        <option value="random">⚡ Random Archetype</option>
        <option value="hedges">🛡️ High-Cover Hedge (70-90%)</option>
        <option value="progression">📈 Ladder Progression</option>
        <option value="sectors">🎡 Wheel Sector Calls</option>
        <option value="chaos">🎯 Poisson Cluster Sniper</option>
        <option value="hybrid">🧬 Triple-Tier Hybrid</option>
      </select>
      <select class="small-select gen-risk-select" style="width:auto;font-size:11px;">
        <option value="conservative">🟢 Conservative ($5)</option>
        <option value="balanced" selected>🟡 Balanced ($10)</option>
        <option value="aggressive">🔴 Aggressive ($25)</option>
      </select>
      <button class="btn-primary btn-do-gen" style="font-size:11px;padding:4px 10px;">⚡ Generate & Load</button>
    </div>
  `;

  genBar.querySelector(".btn-do-gen").onclick = () => {
    const arch = genBar.querySelector(".gen-archetype-select").value;
    const risk = genBar.querySelector(".gen-risk-select").value;
    const genStrat = generateAlgorithmicStrategy(arch, risk);
    loadStrategyObject(genStrat);
  };

  wrap.appendChild(genBar);

  // Recorded Strategy Panel
  const stratPanel = document.createElement("div");
  stratPanel.className = "panel";
  stratPanel.innerHTML = `
    <div class="panel-title">Your Strategy Sequence</div>
    <div class="panel-desc">
      Each card represents one spin step. You can configure simultaneous bets, win/loss progression adjustments,
      and linked multi-bet trigger rules.
    </div>
  `;

  // Empty state if no spins recorded
  if (state.recordedSpins.length === 0) {
    const emptyBox = document.createElement("div");
    emptyBox.style.padding = "20px 14px";
    emptyBox.style.textAlign = "center";
    emptyBox.style.background = "rgba(13,43,33,0.6)";
    emptyBox.style.border = "1px dashed #2a5c47";
    emptyBox.style.borderRadius = "8px";
    emptyBox.style.margin = "12px 0";

    emptyBox.innerHTML = `
      <div style="font-size:13.5px;font-weight:700;color:var(--felt-gold);margin-bottom:6px;">No Strategy Bets Loaded Yet</div>
      <div style="font-size:11px;color:#9fc2ae;margin-bottom:14px;max-width:420px;margin-left:auto;margin-right:auto;">
        Start building a custom strategy with a fresh spin, generate an algorithmic strategy, or choose a preloaded strategy from the library.
      </div>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
        <button class="btn-primary btn-empty-add-spin">+ Add Spin ($10 on Red)</button>
        <button class="btn-secondary btn-empty-gen">⚡ Generate Strategy</button>
        <button class="btn-secondary btn-empty-open-lib">📁 Open Strategy Library</button>
      </div>
    `;

    emptyBox.querySelector(".btn-empty-add-spin").onclick = () => {
      state.recordedSpins = [{
        id: nextId(),
        bets: [{
          uid: nextId(),
          betType: "red",
          straightNumber: null,
          numbers: null,
          amount: 10,
          key: "red",
          onWin: { ...DEFAULT_ADJ },
          onLoss: { ...DEFAULT_ADJ },
          linkedRules: []
        }]
      }];
      renderApp();
    };

    emptyBox.querySelector(".btn-empty-gen").onclick = () => {
      const genStrat = generateAlgorithmicStrategy("random", "balanced");
      loadStrategyObject(genStrat);
    };

    emptyBox.querySelector(".btn-empty-open-lib").onclick = () => {
      state.phase = "library";
      renderApp();
    };

    stratPanel.appendChild(emptyBox);
  }

  const phaseSpin = state.recordedSpins.length === 1 ? state.recordedSpins[0] : null;
  if (phaseSpin) stratPanel.appendChild(renderPhaseEditor(phaseSpin));
  // Spin cards
  state.recordedSpins.forEach((s, idx) => {
    const spinCard = document.createElement("div");
    spinCard.className = "sub-card";

    // Card Header with Move Up/Down/Delete
    const cardHead = document.createElement("div");
    cardHead.style.display = "flex";
    cardHead.style.justifyContent = "space-between";
    cardHead.style.alignItems = "center";
    cardHead.style.marginBottom = "6px";
    cardHead.innerHTML = `
      <div style="font-family:ui-monospace, monospace;font-size:11px;color:#d4af37;font-weight:700;">Spin ${idx + 1}</div>
      <div style="display:flex;gap:4px;">
        <button class="btn-arrow" title="Move Up">↑</button>
        <button class="btn-arrow" title="Move Down">↓</button>
        <button class="btn-arrow btn-danger" title="Delete Spin">✕</button>
      </div>
    `;

    const [upBtn, downBtn, delBtn] = cardHead.querySelectorAll("button");
    upBtn.onclick = () => {
      if (idx === 0) return;
      const arr = [...state.recordedSpins];
      [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
      state.recordedSpins = arr;
      renderApp();
    };
    downBtn.onclick = () => {
      if (idx === state.recordedSpins.length - 1) return;
      const arr = [...state.recordedSpins];
      [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
      state.recordedSpins = arr;
      renderApp();
    };
    delBtn.onclick = () => {
      state.recordedSpins = state.recordedSpins.filter(x => x.id !== s.id);
      renderApp();
    };
    spinCard.appendChild(cardHead);

    // Bets in Spin
    s.bets.forEach(b => {
      const betEl = document.createElement("div");
      betEl.className = "inner-bet-card";

      // Bet info & base amount input
      const betHead = document.createElement("div");
      betHead.style.display = "flex";
      betHead.style.gap = "6px";
      betHead.style.alignItems = "center";
      betHead.style.marginBottom = "5px";
      betHead.innerHTML = `
        <div style="flex:1;font-size:12px;font-weight:600;">${betLabel(b)}</div>
        <input type="number" class="small-input" style="width:60px;" value="${b.amount}" />
        <button class="btn-arrow btn-danger" title="Remove Bet">✕</button>
      `;

      const amtInput = betHead.querySelector("input");
      amtInput.onchange = (e) => {
        const amount = Number(e.target.value);
        if (s.phaseRules && (!Number.isFinite(amount) || amount <= 0)) { e.target.value = b.amount; return; }
        b.amount = amount || 0;
        clearTimeout(previewTimer);
        state.previewPlaying = false;
        state.previewResult = null;
        state.results = null;
      };

      const removeBetBtn = betHead.querySelector("button");
      removeBetBtn.onclick = () => {
        s.bets = s.bets.filter(x => x.uid !== b.uid);
        if (s.bets.length === 0) {
          state.recordedSpins = state.recordedSpins.filter(x => x.id !== s.id);
        }
        if (s.phaseRules) phaseChanged(); else renderApp();
      };
      betEl.appendChild(betHead);

      if (s.phaseRules) {
        const groupRow = document.createElement("label");
        groupRow.className = "phase-control";
        groupRow.append("Bet group: ");
        groupRow.appendChild(phaseSelect(s.phaseRules.groups, b.phaseGroup, value => { b.phaseGroup = value; phaseChanged(); }));
        betEl.appendChild(groupRow);
        spinCard.appendChild(betEl);
        return;
      }
      // On Win & On Loss editors
      const rulesRow = document.createElement("div");
      rulesRow.style.display = "flex";
      rulesRow.style.gap = "6px";
      rulesRow.style.marginBottom = "6px";

      const winCol = document.createElement("div");
      winCol.style.flex = "1";
      winCol.innerHTML = `<div style="font-size:9px;color:#9fc2ae;margin-bottom:2px;">On Win</div>`;
      winCol.appendChild(createAdjustmentEditor(b.onWin, (adj) => { b.onWin = adj; renderApp(); }));

      const lossCol = document.createElement("div");
      lossCol.style.flex = "1";
      lossCol.innerHTML = `<div style="font-size:9px;color:#9fc2ae;margin-bottom:2px;">On Loss</div>`;
      lossCol.appendChild(createAdjustmentEditor(b.onLoss, (adj) => { b.onLoss = adj; renderApp(); }));

      rulesRow.appendChild(winCol);
      rulesRow.appendChild(lossCol);
      betEl.appendChild(rulesRow);

      // Linked Rules Section
      const linkedWrap = document.createElement("div");
      const linkedHead = document.createElement("div");
      linkedHead.style.display = "flex";
      linkedHead.style.justifyContent = "space-between";
      linkedHead.style.alignItems = "center";
      linkedHead.innerHTML = `
        <span style="font-size:9px;color:#9fc2ae;">Linked reactions (triggered by other bets)</span>
        <button class="btn-arrow" style="width:auto;padding:2px 6px;font-size:10px;">+ add</button>
      `;
      linkedHead.querySelector("button").onclick = () => {
        b.linkedRules = b.linkedRules || [];
        b.linkedRules.push({
          id: nextId(),
          triggerUids: [],
          condition: "any",
          outcome: "hit",
          adjustment: { ...DEFAULT_ADJ, mode: "flat" }
        });
        renderApp();
      };
      linkedWrap.appendChild(linkedHead);

      (b.linkedRules || []).forEach(rule => {
        const ruleCard = document.createElement("div");
        ruleCard.style.background = "#123a2c";
        ruleCard.style.borderRadius = "5px";
        ruleCard.style.padding = "5px";
        ruleCard.style.marginTop = "4px";

        const rTop = document.createElement("div");
        rTop.style.display = "flex";
        rTop.style.gap = "4px";
        rTop.style.alignItems = "center";
        rTop.style.marginBottom = "4px";
        rTop.style.flexWrap = "wrap";

        rTop.innerHTML = `
          <span style="font-size:10px;">If</span>
          ${rule.outcome !== "breakEven" ? `
            <select class="small-select rule-cond">
              <option value="any" ${rule.condition === "any" ? "selected" : ""}>ANY of</option>
              <option value="all" ${rule.condition === "all" ? "selected" : ""}>ALL of</option>
              <option value="exactlyOne" ${rule.condition === "exactlyOne" ? "selected" : ""}>EXACTLY ONE of</option>
            </select>
          ` : `<span style="font-size:10px;color:#9fc2ae;">the combined result of</span>`}
          <select class="small-select rule-outcome">
            <option value="hit" ${rule.outcome === "hit" ? "selected" : ""}>hits</option>
            <option value="loss" ${rule.outcome === "loss" ? "selected" : ""}>loses</option>
            <option value="breakEven" ${rule.outcome === "breakEven" ? "selected" : ""}>breaks even</option>
          </select>
          <button class="btn-arrow btn-danger" style="margin-left:auto;">✕</button>
        `;

        if (rule.outcome !== "breakEven") {
          rTop.querySelector(".rule-cond").onchange = (e) => {
            rule.condition = e.target.value;
            renderApp();
          };
        }
        rTop.querySelector(".rule-outcome").onchange = (e) => {
          rule.outcome = e.target.value;
          renderApp();
        };
        rTop.querySelector(".btn-danger").onclick = () => {
          b.linkedRules = b.linkedRules.filter(r => r.id !== rule.id);
          renderApp();
        };
        ruleCard.appendChild(rTop);

        // Break-even hint
        if (rule.outcome === "breakEven") {
          const beHint = document.createElement("div");
          beHint.style.fontSize = "9px";
          beHint.style.color = "#9fc2ae";
          beHint.style.marginBottom = "4px";
          beHint.innerText = "Fires when profit & loss across selected bets cancel out to $0.";
          ruleCard.appendChild(beHint);
        }

        // Trigger bets selector
        const trigWrap = document.createElement("div");
        trigWrap.style.marginBottom = "5px";

        state.recordedSpins.forEach((sp, spIdx) => {
          const others = sp.bets.filter(sib => sib.uid !== b.uid);
          if (others.length === 0) return;
          const sRow = document.createElement("div");
          sRow.style.display = "flex";
          sRow.style.alignItems = "center";
          sRow.style.flexWrap = "wrap";
          sRow.style.gap = "4px";
          sRow.style.marginBottom = "3px";

          sRow.innerHTML = `<span style="font-size:8px;color:#9fc2ae;width:42px;">Spin ${spIdx + 1}:</span>`;

          others.forEach(sib => {
            const has = (rule.triggerUids || []).includes(sib.uid);
            const trigBtn = document.createElement("button");
            trigBtn.style.fontSize = "9px";
            trigBtn.style.padding = "2px 6px";
            trigBtn.style.borderRadius = "10px";
            trigBtn.style.cursor = "pointer";
            trigBtn.style.background = has ? "#d4af37" : "transparent";
            trigBtn.style.color = has ? "#0d2b21" : "#9fc2ae";
            trigBtn.style.border = `1px solid ${has ? "#d4af37" : "#2a5c47"}`;
            trigBtn.innerText = betLabel(sib);
            trigBtn.onclick = () => {
              if (has) {
                rule.triggerUids = rule.triggerUids.filter(u => u !== sib.uid);
              } else {
                rule.triggerUids = [...(rule.triggerUids || []), sib.uid];
              }
              renderApp();
            };
            sRow.appendChild(trigBtn);
          });
          trigWrap.appendChild(sRow);
        });

        ruleCard.appendChild(trigWrap);

        // Adjustment for linked rule
        const thenLabel = document.createElement("div");
        thenLabel.style.fontSize = "9px";
        thenLabel.style.color = "#9fc2ae";
        thenLabel.style.marginBottom = "2px";
        thenLabel.innerText = "Then to THIS bet:";
        ruleCard.appendChild(thenLabel);

        ruleCard.appendChild(createAdjustmentEditor(rule.adjustment, (adj) => {
          rule.adjustment = adj;
          renderApp();
        }));

        linkedWrap.appendChild(ruleCard);
      });

      betEl.appendChild(linkedWrap);
      spinCard.appendChild(betEl);
    });

    // Add bet to spin button
    const addBetBtn = document.createElement("button");
    addBetBtn.className = "btn-secondary";
    addBetBtn.style.width = "100%";
    addBetBtn.style.fontSize = "11px";
    addBetBtn.style.padding = "5px";
    addBetBtn.style.borderStyle = "dashed";
    addBetBtn.innerText = "+ add bet to this spin (Red $10 default)";
    addBetBtn.onclick = () => {
      s.bets.push({
        betType: "red", straightNumber: null, numbers: null, amount: 10,
        key: `red-extra-${Date.now()}`, uid: nextId(), ...newBetDefaults(),
        ...(s.phaseRules ? { phaseGroup: s.phaseRules.groups[0] } : {})
      });
      if (s.phaseRules) phaseChanged(); else renderApp();
    };
    spinCard.appendChild(addBetBtn);

    stratPanel.appendChild(spinCard);
  });

  // Add Blank Spin Button
  const addSpinBtn = document.createElement("button");
  addSpinBtn.className = "btn-secondary";
  addSpinBtn.style.width = "100%";
  addSpinBtn.style.marginTop = "6px";
  addSpinBtn.style.padding = "7px";
  addSpinBtn.style.borderStyle = "dashed";
  addSpinBtn.innerText = "+ Add Spin";
  addSpinBtn.onclick = () => {
    state.recordedSpins.push({
      id: nextId(),
      bets: [{
        betType: "red", straightNumber: null, numbers: null, amount: 10,
        key: "red", uid: nextId(), ...newBetDefaults()
      }]
    });
    renderApp();
  };
  if (!phaseSpin?.phaseRules) stratPanel.appendChild(addSpinBtn);
  wrap.appendChild(stratPanel);

  // Preview This Strategy Section
  renderPreviewSection(wrap);

  // Backtest Settings Panel
  renderBacktestSettings(wrap);

  container.appendChild(wrap);
}

// Phase mode editor: transitions use whole-spin net results, not individual bet wins.
function escapePhaseHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"}[c]));
}
function phaseChanged() {
  clearTimeout(previewTimer);
  state.previewResult = null;
  state.previewPlaying = false;
  state.results = null;
  renderApp();
}
function phaseSelect(options, selected, onChange) {
  const sel = document.createElement("select");
  sel.className = "small-select";
  options.forEach(value => {
    const opt = document.createElement("option");
    opt.value = value; opt.textContent = value;
    opt.selected = value === selected;
    sel.appendChild(opt);
  });
  sel.onchange = e => onChange(e.target.value);
  return sel;
}
function phaseButton(label, onClick) {
  const btn = document.createElement("button");
  btn.className = "btn-secondary";
  btn.textContent = label;
  btn.onclick = onClick;
  return btn;
}
function renderPhaseEditor(spin) {
  const panel = document.createElement("div");
  panel.className = "sub-card phase-editor";
  const title = document.createElement("div");
  title.className = "panel-title";
  title.textContent = "Phase-Based Strategy Mode";
  panel.appendChild(title);
  const desc = document.createElement("p");
  desc.className = "phase-summary";
  desc.textContent = "One repeating layout. Classify the entire spin as profit, break-even or loss; then apply a group action and choose the next phase. Phase mode replaces individual win/loss and linked rules. Exact stakes are required: incompatible table limits stop the simulation.";
  panel.appendChild(desc);
  if (!spin.phaseRules) {
    panel.appendChild(phaseButton("Enable phase mode", () => {
      if (spin.bets.some(b => !Number.isFinite(Number(b.amount)) || Number(b.amount) <= 0)) { alert("All base bets must be positive."); return; }
      spin.phaseRules = defaultPhaseRules();
      spin.bets.forEach(b => { b.phaseGroup = "A"; });
      phaseChanged();
    }));
    return panel;
  }
  const rules = spin.phaseRules;
  const ids = rules.phases.map(p => p.id);
  const controls = document.createElement("div");
  controls.className = "phase-control";
  const initial = document.createElement("label");
  initial.append("Starting phase: ", phaseSelect(ids, rules.initial, value => { rules.initial = value; phaseChanged(); }));
  controls.append(initial, phaseButton("Disable phase mode", () => {
    if (!confirm("Disable phase rules and return to the existing individual bet rules?")) return;
    delete spin.phaseRules; phaseChanged();
  }));
  panel.appendChild(controls);
  const groupLine = document.createElement("div");
  groupLine.className = "phase-control";
  groupLine.append(`Groups: ${rules.groups.join(", ")} · Assign each bet below. `, phaseButton("+ Group", () => {
    const id = prompt("Unique group ID (letters, numbers, underscores, hyphens; starts with a letter):");
    if (!id) return;
    if (!/^[A-Za-z][A-Za-z0-9_-]{0,39}$/.test(id) || rules.groups.includes(id)) { alert("Invalid or duplicate group ID."); return; }
    rules.groups.push(id); phaseChanged();
  }));
  panel.appendChild(groupLine);
  for (const phase of rules.phases) {
    const card = document.createElement("div"); card.className = "inner-bet-card phase-state-card";
    const head = document.createElement("div"); head.className = "phase-control";
    const name = document.createElement("strong"); name.textContent = phase.id;
    head.append(name);
    if (phase.id !== rules.initial && !rules.phases.some(p => p !== phase && PHASE_OUTCOMES.some(o => p.transitions[o].next === phase.id))) {
      head.appendChild(phaseButton("Remove phase", () => { rules.phases = rules.phases.filter(p => p !== phase); phaseChanged(); }));
    }
    card.appendChild(head);
    for (const outcome of PHASE_OUTCOMES) {
      const t = phase.transitions[outcome];
      const row = document.createElement("div"); row.className = "phase-transition";
      const outcomeLabel = document.createElement("span"); outcomeLabel.textContent = outcome === "breakEven" ? "Break-even" : outcome === "profit" ? "Profit" : "Loss";
      const nextLabel = document.createElement("label"); nextLabel.append("Next phase: ", phaseSelect(ids, t.next, value => { t.next = value; phaseChanged(); }));
      const actLabel = document.createElement("label"); actLabel.append("Action: ", phaseSelect(["keep", "reset", "multiply"], t.action, value => {
        t.action = value;
        if (value === "multiply") { t.group = rules.groups[0]; t.multiplier = 2; }
        else { delete t.group; delete t.multiplier; }
        phaseChanged();
      }));
      row.append(outcomeLabel, nextLabel, actLabel);
      if (t.action === "multiply") {
        const groupLabel = document.createElement("label"); groupLabel.append("Group: ", phaseSelect(rules.groups, t.group, value => { t.group = value; phaseChanged(); }));
        const mult = document.createElement("input"); mult.type = "number"; mult.min = "0.000001"; mult.step = "any"; mult.value = t.multiplier; mult.className = "small-input";
        mult.onchange = () => { const n = Number(mult.value); if (!Number.isFinite(n) || n <= 0) { mult.value = t.multiplier; return; } t.multiplier = n; phaseChanged(); };
        const multLabel = document.createElement("label"); multLabel.append("Factor: ", mult);
        row.append(groupLabel, multLabel);
      }
      card.appendChild(row);
    }
    panel.appendChild(card);
  }
  panel.appendChild(phaseButton("+ Add phase", () => {
    const id = prompt("Unique phase ID:");
    if (!id) return;
    if (!/^[A-Za-z][A-Za-z0-9_-]{0,39}$/.test(id) || ids.includes(id)) { alert("Invalid or duplicate phase ID."); return; }
    rules.phases.push({ id, transitions: Object.fromEntries(PHASE_OUTCOMES.map(o => [o, { next: id, action: "keep" }])) });
    phaseChanged();
  }));
  return panel;
}

function createAdjustmentEditor(adj, onChange) {
  const host = document.createElement("div");

  const sel = document.createElement("select");
  sel.className = "small-select";
  sel.style.width = "100%";
  ADJUSTMENT_MODES.forEach(m => {
    const opt = document.createElement("option");
    opt.value = m.value;
    opt.innerText = m.label;
    if (adj.mode === m.value) opt.selected = true;
    sel.appendChild(opt);
  });
  sel.onchange = (e) => {
    onChange({ ...adj, mode: e.target.value });
  };
  host.appendChild(sel);

  if (adj.mode === "flat") {
    const numInput = document.createElement("input");
    numInput.type = "number";
    numInput.className = "small-input";
    numInput.style.marginTop = "3px";
    numInput.value = adj.value ?? 0;
    numInput.placeholder = "e.g. 2 or -1";
    numInput.onchange = (e) => onChange({ ...adj, value: e.target.value });
    host.appendChild(numInput);
  } else if (adj.mode === "multiplier") {
    const row = document.createElement("div");
    row.style.display = "flex";
    row.style.gap = "4px";
    row.style.marginTop = "3px";

    const mInput = document.createElement("input");
    mInput.type = "number";
    mInput.className = "small-input";
    mInput.style.width = "60px";
    mInput.value = adj.value ?? 2;
    mInput.onchange = (e) => onChange({ ...adj, value: e.target.value });

    const baseSel = document.createElement("select");
    baseSel.className = "small-select";
    baseSel.style.flex = "1";
    baseSel.innerHTML = `
      <option value="current" ${adj.base !== "original" ? "selected" : ""}>× current bet</option>
      <option value="original" ${adj.base === "original" ? "selected" : ""}>× original bet</option>
    `;
    baseSel.onchange = (e) => onChange({ ...adj, base: e.target.value });

    row.appendChild(mInput);
    row.appendChild(baseSel);
    host.appendChild(row);
  } else if (adj.mode === "fixedUnit" || adj.mode === "compoundUnit") {
    const unitInput = document.createElement("input");
    unitInput.type = "number";
    unitInput.className = "small-input";
    unitInput.style.marginTop = "3px";
    unitInput.value = adj.value ?? 1;
    unitInput.placeholder = "e.g. 2";
    unitInput.onchange = (e) => onChange({ ...adj, value: e.target.value });
    host.appendChild(unitInput);
  } else if (adj.mode === "resetOriginal") {
    const desc = document.createElement("div");
    desc.style.fontSize = "9px";
    desc.style.color = "#9fc2ae";
    desc.style.marginTop = "3px";
    desc.innerText = "Puts this bet back to the amount it started at.";
    host.appendChild(desc);
  } else if (adj.mode === "resetTo") {
    const subWrap = document.createElement("div");
    subWrap.style.marginTop = "3px";
    const targetSel = document.createElement("select");
    targetSel.className = "small-select";
    targetSel.innerHTML = `<option value="">Choose a bet…</option>`;
    allBetOptions().forEach(o => {
      targetSel.innerHTML += `<option value="${o.uid}" ${adj.targetUid === o.uid ? "selected" : ""}>${o.label}</option>`;
    });
    targetSel.onchange = (e) => onChange({ ...adj, targetUid: e.target.value });
    subWrap.appendChild(targetSel);
    host.appendChild(subWrap);
  } else if (adj.mode === "formula") {
    const fWrap = document.createElement("div");
    fWrap.style.marginTop = "3px";

    const fInput = document.createElement("input");
    fInput.type = "text";
    fInput.className = "small-input";
    fInput.value = adj.formula ?? "";
    fInput.placeholder = "+2x+1Fu, +$2, +3xo, -1Cu, reset";
    fInput.oninput = (e) => {
      adj.formula = e.target.value;
      const desc = describeFormula(adj.formula);
      fDesc.style.color = adj.formula ? (desc ? "#9fc2ae" : "#b3432b") : "#9fc2ae";
      fDesc.innerText = adj.formula ? (desc || "invalid formula") : "chain terms: +$2 · +3x · +3xo (×original) · +2Fu · -1Cu · reset";
    };
    fInput.onchange = (e) => onChange({ ...adj, formula: e.target.value });

    const fDesc = document.createElement("div");
    fDesc.style.fontSize = "9px";
    fDesc.style.marginTop = "2px";
    fDesc.style.fontFamily = "ui-monospace, monospace";
    const curDesc = describeFormula(adj.formula);
    fDesc.style.color = adj.formula ? (curDesc ? "#9fc2ae" : "#b3432b") : "#9fc2ae";
    fDesc.innerText = adj.formula ? (curDesc || "invalid formula") : "chain terms: +$2 · +3x · +3xo (×original) · +2Fu · -1Cu · reset";

    fWrap.appendChild(fInput);
    fWrap.appendChild(fDesc);
    host.appendChild(fWrap);
  }

  const sym = adjustmentSymbol(adj);
  if (sym) {
    const symEl = document.createElement("div");
    symEl.style.fontSize = "9px";
    symEl.style.color = "#9fc2ae";
    symEl.style.marginTop = "2px";
    symEl.style.fontFamily = "ui-monospace, monospace";
    symEl.innerText = sym;
    host.appendChild(symEl);
  }

  return host;
}

// ---------- Preview Section ----------
let previewTimer = null;

function renderPreviewSection(wrap) {
  const panel = document.createElement("div");
  panel.className = "panel";
  panel.innerHTML = `
    <div class="panel-title">Preview This Strategy</div>
    <div class="panel-desc">Watch a short example play out on the table so you can check recording and reaction rules.</div>
  `;

  const ctrlRow = document.createElement("div");
  ctrlRow.style.display = "flex";
  ctrlRow.style.gap = "8px";
  ctrlRow.style.alignItems = "flex-end";
  ctrlRow.style.marginBottom = "10px";
  ctrlRow.style.flexWrap = "wrap";

  ctrlRow.innerHTML = `
    <div style="flex:1;min-width:90px;">
      <div style="font-size:11px;color:#9fc2ae;margin-bottom:4px;">Preview wheel</div>
      <select class="preview-wheel-sel">
        <option value="european" ${state.previewWheelType === "european" ? "selected" : ""}>European (0)</option>
        <option value="american" ${state.previewWheelType === "american" ? "selected" : ""}>American (0, 00)</option>
      </select>
    </div>
    <div style="flex:1;min-width:90px;">
      <div style="font-size:11px;color:#9fc2ae;margin-bottom:4px;">Preview length (spins)</div>
      <input type="number" class="preview-len-input" value="${state.previewLen}" />
    </div>
    <button class="btn-primary run-preview-btn">▶ Run Example</button>
  `;

  ctrlRow.querySelector(".preview-wheel-sel").onchange = (e) => { state.previewWheelType = e.target.value; };
  ctrlRow.querySelector(".preview-len-input").onchange = (e) => { state.previewLen = Number(e.target.value) || 20; };
  ctrlRow.querySelector(".run-preview-btn").onclick = () => {
    if (state.recordedSpins.length === 0) return;
    const config = buildEngineConfig(state.recordedSpins, {
      wheelType: state.previewWheelType,
      startingBankroll: Number(state.startingBankroll),
      minBet: Number(state.tableMinBet) || 1,
      maxBet: Number(state.maxBet),
      stopLossOn: state.stopLossOn,
      stopLoss: Number(state.stopLoss),
      takeProfitOn: state.takeProfitOn,
      takeProfit: Number(state.takeProfit),
      maxSpins: Math.max(Number(state.previewLen) || 20, 1)
    });
    clearTimeout(previewTimer);
    state.previewResult = runEngine(config, true);
    state.previewStepIndex = 0;
    state.previewPlaying = false;
    state.previewRotation = 0;
    state.previewSpinning = false;
    state.previewResultLabel = "—";
    renderApp();
  };

  panel.appendChild(ctrlRow);

  const minBet = Number(state.tableMinBet) || 1;
  const maxBet = Number(state.maxBet);
  const limits = initialPhaseTableLimits(state.recordedSpins, minBet, maxBet);
  if (limits) {
    const limitInfo = document.createElement("div");
    limitInfo.style.cssText = "font-size:12px;color:#9fc2ae;margin:0 0 10px;line-height:1.5;";
    limitInfo.textContent = `Shared preview/backtest limits: $${minBet}–$${maxBet} per bet. Initial layout requires wagers of $${limits.requiredMin}–$${limits.requiredMax}.`;
    if (limits.incompatible) {
      const warning = document.createElement("div");
      warning.style.color = "#fbbf24";
      warning.textContent = "These limits reject the initial phase layout. Adjust the testing settings below or apply compatible limits here. Later phases can still reach a table limit.";
      limitInfo.appendChild(warning);
      const fix = document.createElement("button");
      fix.type = "button";
      fix.className = "btn-secondary";
      fix.style.marginTop = "6px";
      fix.textContent = `Use compatible limits ($${limits.suggestedMin}–$${limits.suggestedMax})`;
      fix.onclick = () => {
        state.tableMinBet = limits.suggestedMin;
        state.maxBet = limits.suggestedMax;
        phaseChanged();
      };
      limitInfo.appendChild(fix);
    }
    panel.appendChild(limitInfo);
  }

  if (state.previewResult) {
    // Estimated Final Bankroll feature card
    const estBk = state.previewResult.finalBankroll;
    const startBk = Number(state.startingBankroll);
    const netChange = estBk - startBk;
    const roiPct = ((netChange / startBk) * 100).toFixed(1);
    const netSign = netChange >= 0 ? `+$${Math.round(netChange)}` : `-$${Math.round(Math.abs(netChange))}`;
    const netColor = netChange >= 0 ? "#4ade80" : "#f87171";
    const statusReason = state.previewResult.stoppedReason === "completed" ? "Completed Planned Spins"
      : state.previewResult.stoppedReason === "takeProfit" ? "🎯 Hit Take-Profit Target"
      : state.previewResult.stoppedReason === "stopLoss" ? "🛑 Hit Stop-Loss Limit"
      : state.previewResult.stoppedReason === "tableLimit" ? "Required wager outside table limits"
      : "💥 Bankroll insufficient for next wager (Busted)";

    const estCard = document.createElement("div");
    estCard.className = "preview-est-card";
    estCard.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;flex-wrap:wrap;gap:4px;">
        <div style="font-size:11px;font-weight:700;color:var(--felt-gold);text-transform:uppercase;letter-spacing:0.5px;">
          Estimated Final Bankroll
        </div>
        <div style="font-size:10px;color:#9fc2ae;">
          Status: <span style="font-weight:600;color:#f0ead6;">${statusReason}</span>
        </div>
      </div>
      <div style="display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:8px;">
        <div style="font-size:20px;font-weight:700;font-family:ui-monospace, monospace;color:${estBk >= startBk ? "var(--felt-gold)" : "#f87171"};">
          $${Math.round(estBk).toLocaleString()}
        </div>
        <div style="font-size:12px;font-family:ui-monospace, monospace;">
          Net: <span style="color:${netColor};font-weight:700;">${netSign}</span>
          <span style="color:${netColor};margin-left:4px;">(${netChange >= 0 ? "+" : ""}${roiPct}% ROI)</span>
        </div>
      </div>
      <div style="font-size:10px;color:#9fc2ae;margin-top:4px;">
        Spins executed: ${state.previewResult.spinsPlayed} / ${state.previewLen} · Max Drawdown: $${Math.round(state.previewResult.maxDrawdown)}
      </div>
    `;
    panel.appendChild(estCard);

    if (state.previewResult.log.length > 0) {
      renderPreviewPlayer(panel);
    } else {
      const err = document.createElement("div");
      err.style.fontSize = "12px";
      err.style.color = "#b3432b";
      err.innerText = state.previewResult.stoppedReason === "tableLimit" ? "The initial phase layout was rejected by the table limits in effect when this preview ran. Check the limits above and run the example again." : "Not enough bankroll to place the first spin's bets — lower stakes or raise bankroll.";
      panel.appendChild(err);
    }
  }


  wrap.appendChild(panel);
}

function renderPreviewPlayer(container) {
  const log = state.previewResult.log;
  const step = log[state.previewStepIndex];
  if (!step) return;

  const startingBankroll = Number(state.startingBankroll);
  const bankrollBefore = state.previewStepIndex === 0 ? startingBankroll : log[state.previewStepIndex - 1].bankrollAfter;

  const playerWrap = document.createElement("div");

  // Status header
  const statusRow = document.createElement("div");
  statusRow.style.display = "flex";
  statusRow.style.justifyContent = "space-between";
  statusRow.style.alignItems = "center";
  statusRow.style.marginBottom = "6px";
  const curBk = state.previewSpinning ? bankrollBefore : step.bankrollAfter;
  const bkCol = curBk >= startingBankroll ? "#d4af37" : "#b3432b";

  statusRow.innerHTML = `
    <div style="font-size:11px;color:#9fc2ae;">Spin ${state.previewStepIndex + 1} / ${log.length}</div>
    <div style="font-family:ui-monospace, monospace;font-size:13px;">
      Bankroll: <span style="color:${bkCol};font-weight:700;">$${curBk.toFixed(0)}</span>
    </div>
  `;
  playerWrap.appendChild(statusRow);
  if (step.phaseBefore != null) {
    const phaseLine = document.createElement("div");
    phaseLine.className = "phase-summary";
    phaseLine.textContent = state.previewSpinning ? `Phase: ${step.phaseBefore} · Stake $${step.totalStake}` : `Phase: ${step.phaseBefore} → ${step.phaseAfter} · ${step.outcome} · Stake $${step.totalStake}`;
    playerWrap.appendChild(phaseLine);
  }

  // Animated Wheel
  const wheelObj = createWheelElement(
    state.previewWheelType,
    state.previewRotation,
    state.previewSpinning,
    state.previewResultLabel,
    state.previewWinningColor,
    state.previewPrevRotation,
    2400,
    state.previewTargetResult
  );
  playerWrap.appendChild(wheelObj.wrapper);

  // Result readout
  const resultText = document.createElement("div");
  resultText.style.textAlign = "center";
  resultText.style.margin = "8px 0";
  resultText.style.fontSize = "12px";
  resultText.style.color = "#9fc2ae";
  resultText.innerText = state.previewSpinning
    ? "Spinning…"
    : `Result: ${step.result} — ${step.netChange >= 0 ? "+" : ""}${step.netChange}`;
  playerWrap.appendChild(resultText);

  // Display the actual wagers on this spin, not the next phase's stakes.
  const boardLabel = document.createElement("div");
  boardLabel.className = "phase-summary";
  boardLabel.textContent = `Spin ${step.spinNumber} wagers · Total stake $${step.bets.reduce((sum, b) => sum + b.amount, 0).toLocaleString("en-US", { maximumFractionDigits: 8 })}`;
  playerWrap.appendChild(boardLabel);
  const boardHost = document.createElement("div");
  boardHost.className = "preview-board";
  renderBoard(boardHost, state.previewWheelType, step.bets, null, true);
  playerWrap.appendChild(boardHost);

  // Bet outcome badges
  if (step.bets.length > 0) {
    const badges = document.createElement("div");
    badges.style.display = "flex";
    badges.style.flexWrap = "wrap";
    badges.style.gap = "5px";
    badges.style.marginTop = "8px";
    badges.style.justifyContent = "center";

    step.bets.forEach(b => {
      const pill = document.createElement("span");
      pill.className = `bet-pill ${!state.previewSpinning && b.isWin ? "active" : ""}`;
      pill.innerText = `${betLabel(b)} · $${b.amount} ${!state.previewSpinning ? (b.isWin ? "✓" : "✗") : ""}`;
      badges.appendChild(pill);
    });
    playerWrap.appendChild(badges);
  }

  // Playback Navigation Controls
  const navRow = document.createElement("div");
  navRow.style.display = "flex";
  navRow.style.gap = "6px";
  navRow.style.justifyContent = "center";
  navRow.style.marginTop = "12px";
  navRow.style.flexWrap = "wrap";

  navRow.innerHTML = `
    <button class="btn-nav restart-btn">⟲ Restart</button>
    <button class="btn-nav prev-btn" ${state.previewStepIndex === 0 || state.previewSpinning ? "disabled" : ""}>◀ Prev</button>
    <button class="btn-primary play-btn">${state.previewPlaying ? "⏸ Pause" : "▶ Play"}</button>
    <button class="btn-nav next-btn" ${state.previewStepIndex >= log.length - 1 || state.previewSpinning ? "disabled" : ""}>Next ▶</button>
  `;

  navRow.querySelector(".restart-btn").onclick = () => {
    clearTimeout(previewTimer);
    state.previewStepIndex = 0;
    state.previewPlaying = false;
    advancePreviewStep(0);
  };
  navRow.querySelector(".prev-btn").onclick = () => {
    if (state.previewStepIndex > 0) advancePreviewStep(state.previewStepIndex - 1);
  };
  navRow.querySelector(".play-btn").onclick = () => {
    state.previewPlaying = !state.previewPlaying;
    if (state.previewPlaying) {
      triggerPreviewAutoPlay();
    } else {
      clearTimeout(previewTimer);
      renderApp();
    }
  };
  navRow.querySelector(".next-btn").onclick = () => {
    if (state.previewStepIndex < log.length - 1) advancePreviewStep(state.previewStepIndex + 1);
  };

  playerWrap.appendChild(navRow);

  // History List
  const hist = document.createElement("div");
  hist.style.marginTop = "12px";
  hist.innerHTML = `<div style="font-size:10px;color:#9fc2ae;margin-bottom:4px;font-family:Georgia, serif;">History</div>`;

  const histList = document.createElement("div");
  histList.className = "history-list";
  log.slice(0, state.previewStepIndex + 1).slice().reverse().forEach(entry => {
    const item = document.createElement("div");
    item.className = "history-item";
    item.style.opacity = entry.spinNumber === state.previewStepIndex + 1 ? "1" : "0.6";
    const col = entry.netChange >= 0 ? "#d4af37" : "#b3432b";
    item.innerHTML = `
      <span style="font-size:10px;color:#9fc2ae;">
        #${entry.spinNumber}: ${entry.bets.length ? entry.bets.map(b => `${betLabel(b)} $${b.amount}`).join(", ") : "(no bets)"}
      </span>
      <span style="font-family:ui-monospace, monospace;font-size:10px;color:${col};white-space:nowrap;">
        ${entry.result} ${entry.netChange >= 0 ? "+" : ""}${entry.netChange} → $${entry.bankrollAfter.toFixed(0)}
      </span>
    `;
    histList.appendChild(item);
  });
  hist.appendChild(histList);
  playerWrap.appendChild(hist);

  container.appendChild(playerWrap);
}

function advancePreviewStep(targetIdx) {
  clearTimeout(previewTimer);
  state.previewStepIndex = targetIdx;
  state.previewSpinning = true;

  const entry = state.previewResult.log[targetIdx];
  const order = wheelOrder(state.previewWheelType);
  const seg = 360 / order.length;
  const targetPocketIdx = order.indexOf(entry.result);
  const targetAngle = targetPocketIdx * seg + seg / 2;

  const currentMod = state.previewRotation % 360;
  const desiredMod = (360 - targetAngle) % 360;
  let delta = desiredMod - currentMod;
  if (delta < 0) delta += 360;

  state.previewPrevRotation = state.previewRotation;
  state.previewRotation = state.previewRotation + 360 * 2 + delta;
  state.previewWinningColor = null;
  state.previewResultLabel = "…";
  state.previewTargetResult = entry.result;

  renderApp();

  previewTimer = setTimeout(() => {
    state.previewResultLabel = String(entry.result);
    state.previewWinningColor = colorOf(entry.result);
    state.previewSpinning = false;
    state.previewPrevRotation = state.previewRotation;
    renderApp();

    if (state.previewPlaying) {
      if (state.previewStepIndex < state.previewResult.log.length - 1) {
        previewTimer = setTimeout(() => {
          advancePreviewStep(state.previewStepIndex + 1);
        }, 650);
      } else {
        state.previewPlaying = false;
        renderApp();
      }
    }
  }, 2400);
}

function triggerPreviewAutoPlay() {
  if (state.previewStepIndex >= state.previewResult.log.length - 1) {
    state.previewStepIndex = 0;
  }
  advancePreviewStep(state.previewStepIndex);
}

// Helper to collect all available strategies for comparison
async function getAvailableStrategyList() {
  const list = [];
  
  if (state.recordedSpins.length > 0) {
    list.push({
      id: "current",
      name: "Current Active / Recorded Strategy",
      wheelType: state.wheelType,
      recordedSpins: state.recordedSpins,
      typeTag: "Current"
    });
  }

  BUILTIN_STRATEGIES.forEach((b, idx) => {
    list.push({
      id: `builtin-${idx}`,
      name: b.name,
      wheelType: b.wheelType || "european",
      recordedSpins: b.recordedSpins,
      typeTag: "Preloaded"
    });
  });

  const savedIdx = await getSavedStrategyIndex();
  for (const s of savedIdx) {
    const full = await loadStrategyFromStorage(s.id);
    if (full) {
      list.push({
        id: `saved-${s.id}`,
        storageId: s.id,
        name: s.name,
        wheelType: full.wheelType || "european",
        recordedSpins: full.recordedSpins,
        typeTag: "Saved"
      });
    }
  }

  return list;
}

// ---------- Backtest Settings Panel ----------
async function renderBacktestSettings(wrap) {
  const panel = document.createElement("div");
  panel.className = "panel";

  const allStrats = await getAvailableStrategyList();

  // Mode Toggles (Single Strategy vs Compare Multiple)
  const isMulti = state.backtestTargetMode === "multi";

  let stratSelectHTML = "";
  if (isMulti) {
    let cardsHTML = "";
    allStrats.forEach(s => {
      const isSelected = state.selectedStrategyIds.includes(s.id);
      const preview = getStrategyPreviewStats(s);
      const statsBadge = preview ? `
        <span style="font-size:10px;color:#9fc2ae;margin-left:auto;text-align:right;font-family:ui-monospace, monospace;">
          <span style="color:${Number(preview.roi) >= 0 ? "#d4af37" : "#b3432b"};font-weight:600;">${Number(preview.roi) >= 0 ? "+" : ""}${preview.roi}% ROI</span> · 
          <span>${preview.winRate}% Win</span>
        </span>
      ` : "";

      cardsHTML += `
        <div class="strat-select-card ${isSelected ? "selected" : ""}" data-id="${s.id}">
          <div class="strat-select-left">
            <input type="checkbox" ${isSelected ? "checked" : ""} style="cursor:pointer;" />
            <div>
              <span class="strat-select-name">${s.name}</span>
              <span class="strat-select-tag">${s.typeTag}</span>
            </div>
          </div>
          ${statsBadge}
        </div>
      `;
    });

    stratSelectHTML = `
      <div style="margin-bottom:12px;background:var(--felt-bg);padding:10px;border-radius:8px;border:1px solid var(--felt-border);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <div style="font-size:12px;font-weight:700;color:var(--felt-gold);">Select Strategies to Compare (${state.selectedStrategyIds.length} chosen)</div>
          <div style="display:flex;gap:4px;">
            <button class="btn-small btn-sel-all">All</button>
            <button class="btn-small btn-sel-pre">Preloaded</button>
            <button class="btn-small btn-sel-clr">Clear</button>
          </div>
        </div>
        <div class="strat-select-list">
          ${cardsHTML}
        </div>
        <div class="field-hint">Select 2 or more strategies to simulate under identical market and bankroll conditions.</div>
      </div>
    `;
  }

  // Preset Profiles & Custom User Profiles
  const PRESET_PROFILES = [
    {
      id: "preset-cons",
      name: "🛡️ Conservative",
      desc: "$500 Bk · $5 Min · 30% SL",
      bankroll: 500,
      minBet: 5,
      maxBet: 100,
      stopLossOn: true,
      stopLoss: 150,
      takeProfitOn: true,
      takeProfit: 800,
      spins: 100,
      sims: 300,
      isCustom: false
    },
    {
      id: "preset-std",
      name: "⚖️ Standard Table",
      desc: "$1,000 Bk · $10 Min · 30% SL",
      bankroll: 1000,
      minBet: 10,
      maxBet: 500,
      stopLossOn: true,
      stopLoss: 300,
      takeProfitOn: true,
      takeProfit: 2000,
      spins: 250,
      sims: 500,
      isCustom: false
    },
    {
      id: "preset-high",
      name: "🚀 High Roller",
      desc: "$5,000 Bk · $25 Min · 30% SL",
      bankroll: 5000,
      minBet: 25,
      maxBet: 2500,
      stopLossOn: true,
      stopLoss: 1500,
      takeProfitOn: true,
      takeProfit: 10000,
      spins: 500,
      sims: 500,
      isCustom: false
    },
    {
      id: "preset-grind",
      name: "♾️ Uncapped Grinder",
      desc: "$2,000 Bk · $10 Min · No Limits",
      bankroll: 2000,
      minBet: 10,
      maxBet: 1000,
      stopLossOn: false,
      stopLoss: 0,
      takeProfitOn: false,
      takeProfit: 0,
      spins: 1000,
      sims: 500,
      isCustom: false
    }
  ];

  const customProfiles = await getSavedTestingProfiles();
  const allProfiles = [
    ...PRESET_PROFILES,
    ...customProfiles.map(p => ({ ...p, isCustom: true }))
  ];

  // Inline Save Profile UI
  const saveFormHTML = state.showSaveProfileForm ? `
    <div class="save-profile-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <span style="font-size:11.5px;font-weight:700;color:var(--felt-gold);">💾 Save Current Backtest Configuration</span>
        <button class="btn-small btn-cancel-save-profile" style="padding:2px 6px;font-size:10px;">✕ Close</button>
      </div>
      <div style="font-size:10px;color:#9fc2ae;margin-bottom:8px;">
        Capturing: <b>$${state.startingBankroll}</b> Bankroll · <b>$${state.tableMinBet}</b> Min · <b>$${state.maxBet}</b> Max · 
        <b>${state.stopLossOn ? `$${state.stopLoss} SL` : 'No SL'}</b> · <b>${state.takeProfitOn ? `$${state.takeProfit} TP` : 'No TP'}</b> · 
        <b>${state.spinCount}</b> Spins × <b>${state.numSimulations}</b> Sims (${state.backtestWheelMode === "both" ? "Both Wheels" : state.backtestWheelMode.toUpperCase()})
      </div>
      <div style="display:flex;gap:6px;align-items:center;">
        <input type="text" id="inp-profile-name" class="small-input" style="flex:1;" placeholder="Profile Name (e.g. Aggressive $1K Session)" value="${state.profileSaveName || `Profile $${state.startingBankroll} (${state.spinCount}sp)`}" />
        <button class="btn-primary btn-confirm-save-profile" style="white-space:nowrap;padding:5px 12px;font-size:11px;">Save Profile</button>
      </div>
      ${state.profileFeedbackMsg ? `<div style="font-size:10px;color:var(--felt-gold);margin-top:4px;">${state.profileFeedbackMsg}</div>` : ""}
    </div>
  ` : "";

  const presetsHTML = `
    <div style="margin-bottom:14px;background:var(--felt-bg);padding:10px;border-radius:8px;border:1px solid var(--felt-border);">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;">
        <div style="font-size:11px;font-weight:700;color:var(--felt-gold);">Testing Profiles (1-Click Setup)</div>
        <button class="btn-small btn-toggle-save-profile" style="background:var(--felt-card);color:var(--felt-gold);border-color:var(--felt-gold);font-weight:600;">
          ${state.showSaveProfileForm ? "✕ Close Form" : "💾 Save Current Configuration"}
        </button>
      </div>

      ${saveFormHTML}

      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(130px, 1fr));gap:6px;">
        ${allProfiles.map((p, idx) => `
          <div class="preset-profile-btn ${p.isCustom ? "custom" : ""}" data-idx="${idx}" style="cursor:pointer;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;">
              <div style="font-weight:700;font-size:11px;color:#f0ead6;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-right:${p.isCustom ? "16px" : "0"};" title="${p.name}">
                ${p.name}
              </div>
              ${p.isCustom ? `<button class="preset-profile-delete" data-id="${p.id}" title="Delete this saved profile">✕</button>` : ""}
            </div>
            <div style="font-size:9.5px;color:#9fc2ae;margin-top:2px;">${p.desc}</div>
            ${p.isCustom ? `<div style="font-size:8.5px;color:var(--felt-gold);margin-top:2px;">⭐ Custom Profile</div>` : ""}
          </div>
        `).join("")}
      </div>
    </div>
  `;

  panel.innerHTML = `
    <div class="panel-title">Backtest Configuration</div>

    <div style="display:flex;gap:6px;margin-bottom:12px;">
      <button class="btn-secondary ${!isMulti ? "btn-primary active" : ""}" id="btn-mode-single" style="flex:1;">Current Strategy</button>
      <button class="btn-secondary ${isMulti ? "btn-primary active" : ""}" id="btn-mode-multi" style="flex:1;">⚔️ Compare Multiple Strategies</button>
    </div>

    ${stratSelectHTML}
    ${presetsHTML}

    <label class="field">
      <div class="field-label">Wheel to backtest against</div>
      <div style="display:flex;gap:6px;" id="wheel-mode-toggles">
        <button class="btn-secondary ${state.backtestWheelMode === "european" ? "btn-primary active" : ""}" data-val="european" style="flex:1;">European (2.7% Edge)</button>
        <button class="btn-secondary ${state.backtestWheelMode === "american" ? "btn-primary active" : ""}" data-val="american" style="flex:1;">American (5.3% Edge)</button>
        ${!isMulti ? `<button class="btn-secondary ${state.backtestWheelMode === "both" ? "btn-primary active" : ""}" data-val="both" style="flex:1;">Both (Head to Head)</button>` : ""}
      </div>
    </label>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
      <label class="field">
        <div class="field-label">Starting bankroll ($)</div>
        <input type="number" id="inp-start-bk" value="${state.startingBankroll}" />
        <div class="preset-chips-row" id="bk-chips">
          <span class="preset-chip ${state.startingBankroll === 200 ? "active" : ""}" data-val="200">$200</span>
          <span class="preset-chip ${state.startingBankroll === 500 ? "active" : ""}" data-val="500">$500</span>
          <span class="preset-chip ${state.startingBankroll === 1000 ? "active" : ""}" data-val="1000">$1,000</span>
          <span class="preset-chip ${state.startingBankroll === 2500 ? "active" : ""}" data-val="2500">$2,500</span>
          <span class="preset-chip ${state.startingBankroll === 5000 ? "active" : ""}" data-val="5000">$5,000</span>
        </div>
      </label>

      <label class="field">
        <div class="field-label">Table min bet ($)</div>
        <input type="number" id="inp-min-bet" value="${state.tableMinBet}" />
        <div class="preset-chips-row" id="min-bet-chips">
          <span class="preset-chip ${state.tableMinBet === 1 ? "active" : ""}" data-val="1">$1</span>
          <span class="preset-chip ${state.tableMinBet === 5 ? "active" : ""}" data-val="5">$5</span>
          <span class="preset-chip ${state.tableMinBet === 10 ? "active" : ""}" data-val="10">$10</span>
          <span class="preset-chip ${state.tableMinBet === 25 ? "active" : ""}" data-val="25">$25</span>
          <span class="preset-chip ${state.tableMinBet === 50 ? "active" : ""}" data-val="50">$50</span>
        </div>
      </label>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
      <label class="field">
        <div class="field-label">Table max bet ($)</div>
        <input type="number" id="inp-max-bet" value="${state.maxBet}" />
        <div class="preset-chips-row" id="max-bet-chips">
          <span class="preset-chip ${state.maxBet === 100 ? "active" : ""}" data-val="100">$100</span>
          <span class="preset-chip ${state.maxBet === 500 ? "active" : ""}" data-val="500">$500</span>
          <span class="preset-chip ${state.maxBet === 1000 ? "active" : ""}" data-val="1000">$1,000</span>
          <span class="preset-chip ${state.maxBet === 2500 ? "active" : ""}" data-val="2500">$2,500</span>
          <span class="preset-chip ${state.maxBet === 5000 ? "active" : ""}" data-val="5000">$5,000</span>
        </div>
      </label>

      <div class="field">
        <div class="toggle-wrapper" style="margin-bottom:4px;">
          <input type="checkbox" id="chk-stop-loss" ${state.stopLossOn ? "checked" : ""} />
          <span class="toggle-label">Stop-loss ($)</span>
        </div>
        ${state.stopLossOn ? `<input type="number" id="inp-stop-loss" value="${state.stopLoss}" />` : `<div style="font-size:11px;color:#9fc2ae;padding:6px 0;">Disabled (Play to 0)</div>`}
        <div class="preset-chips-row" id="sl-chips">
          <span class="preset-chip" data-pct="0.25">25% ($${Math.round(state.startingBankroll * 0.25)})</span>
          <span class="preset-chip" data-pct="0.50">50% ($${Math.round(state.startingBankroll * 0.5)})</span>
          <span class="preset-chip" data-pct="0.75">75% ($${Math.round(state.startingBankroll * 0.75)})</span>
          <span class="preset-chip ${!state.stopLossOn ? "active" : ""}" data-off="true">Off</span>
        </div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px;">
      <div class="field">
        <div class="toggle-wrapper" style="margin-bottom:4px;">
          <input type="checkbox" id="chk-take-profit" ${state.takeProfitOn ? "checked" : ""} />
          <span class="toggle-label">Take-profit ($)</span>
        </div>
        ${state.takeProfitOn ? `<input type="number" id="inp-take-profit" value="${state.takeProfit}" />` : `<div style="font-size:11px;color:#9fc2ae;padding:6px 0;">Disabled (Play full spins)</div>`}
        <div class="preset-chips-row" id="tp-chips">
          <span class="preset-chip" data-pct="1.5">+50% ($${Math.round(state.startingBankroll * 1.5)})</span>
          <span class="preset-chip" data-pct="2.0">+100% ($${Math.round(state.startingBankroll * 2.0)})</span>
          <span class="preset-chip" data-pct="3.0">+200% ($${Math.round(state.startingBankroll * 3.0)})</span>
          <span class="preset-chip ${!state.takeProfitOn ? "active" : ""}" data-off="true">Off</span>
        </div>
      </div>

      <label class="field">
        <div class="field-label">Spins per simulated run</div>
        <input type="number" id="inp-spin-count" value="${state.spinCount}" />
        <div class="preset-chips-row" id="spin-chips">
          <span class="preset-chip ${state.spinCount === 50 ? "active" : ""}" data-val="50">50</span>
          <span class="preset-chip ${state.spinCount === 100 ? "active" : ""}" data-val="100">100</span>
          <span class="preset-chip ${state.spinCount === 250 ? "active" : ""}" data-val="250">250</span>
          <span class="preset-chip ${state.spinCount === 500 ? "active" : ""}" data-val="500">500</span>
          <span class="preset-chip ${state.spinCount === 1000 ? "active" : ""}" data-val="1000">1,000</span>
        </div>
      </label>
    </div>

    <div style="margin-top:6px;">
      <label class="field">
        <div class="field-label">Simulations (Trials / Iterations)</div>
        <input type="number" id="inp-num-sims" value="${state.numSimulations}" />
        <div class="preset-chips-row" id="sim-chips">
          <span class="preset-chip ${state.numSimulations === 100 ? "active" : ""}" data-val="100">100 (Quick)</span>
          <span class="preset-chip ${state.numSimulations === 300 ? "active" : ""}" data-val="300">300 (Balanced)</span>
          <span class="preset-chip ${state.numSimulations === 500 ? "active" : ""}" data-val="500">500 (Detailed)</span>
          <span class="preset-chip ${state.numSimulations === 1000 ? "active" : ""}" data-val="1000">1,000 (Deep)</span>
        </div>
      </label>
    </div>

    ${state.running && state.simProgress.total > 0 ? `
      <div style="margin:10px 0;text-align:center;">
        <div style="font-size:11px;color:var(--felt-gold);margin-bottom:4px;">
          Simulating ${state.simProgress.current} of ${state.simProgress.total}: "${state.simProgress.name}"…
        </div>
        <div class="sim-progress-bar-bg">
          <div class="sim-progress-bar-fill" style="width:${(state.simProgress.current / state.simProgress.total) * 100}%;"></div>
        </div>
      </div>
    ` : ""}

    <div style="display:flex;gap:8px;margin-top:12px;">
      <button class="btn-secondary back-to-table-btn" style="flex:1;">← Back to Table</button>
      <button class="btn-primary run-backtest-btn" style="flex:2;" ${state.running || (!isMulti && state.recordedSpins.length === 0) || (isMulti && state.selectedStrategyIds.length === 0) ? "disabled" : ""}>
        ${state.running ? "Simulating…" : (isMulti ? `Compare ${state.selectedStrategyIds.length} Strategies (${state.spinCount} Spins × ${state.numSimulations} Trials)` : `Run ${state.spinCount} Spins × ${state.numSimulations} Trials`)}
      </button>
    </div>
  `;

  // Real-time button text updater
  function updateRunButtonLabel() {
    const isMultiMode = state.backtestTargetMode === "multi";
    const runBtn = panel.querySelector(".run-backtest-btn");
    if (!runBtn) return;
    if (state.running) {
      runBtn.innerText = "Simulating…";
    } else if (isMultiMode) {
      runBtn.innerText = `Compare ${state.selectedStrategyIds.length} Strategies (${state.spinCount} Spins × ${state.numSimulations} Trials)`;
    } else {
      runBtn.innerText = `Run ${state.spinCount} Spins × ${state.numSimulations} Trials`;
    }
  }

  // Profile presets & custom profiles click handler
  panel.querySelectorAll(".preset-profile-btn").forEach(btn => {
    btn.onclick = (e) => {
      // Don't trigger load if clicking delete button
      if (e.target.closest(".preset-profile-delete")) return;
      const idx = Number(btn.dataset.idx);
      const p = allProfiles[idx];
      if (!p) return;
      state.startingBankroll = p.bankroll;
      state.tableMinBet = p.minBet;
      state.maxBet = p.maxBet;
      state.stopLossOn = p.stopLossOn;
      state.stopLoss = p.stopLoss;
      state.takeProfitOn = p.takeProfitOn;
      state.takeProfit = p.takeProfit;
      state.spinCount = p.spins;
      state.numSimulations = p.sims;
      if (p.wheelMode) state.backtestWheelMode = p.wheelMode;
      state.profileFeedbackMsg = `Applied "${p.name}" profile!`;
      renderApp();
    };
  });

  // Custom profile delete button
  panel.querySelectorAll(".preset-profile-delete").forEach(delBtn => {
    delBtn.onclick = async (e) => {
      e.stopPropagation();
      const id = delBtn.dataset.id;
      if (!id) return;
      await deleteTestingProfile(id);
      renderApp();
    };
  });

  // Toggle Save Profile Form
  const toggleSaveBtn = panel.querySelector(".btn-toggle-save-profile");
  if (toggleSaveBtn) {
    toggleSaveBtn.onclick = () => {
      state.showSaveProfileForm = !state.showSaveProfileForm;
      state.profileFeedbackMsg = "";
      renderApp();
    };
  }

  const cancelSaveBtn = panel.querySelector(".btn-cancel-save-profile");
  if (cancelSaveBtn) {
    cancelSaveBtn.onclick = () => {
      state.showSaveProfileForm = false;
      state.profileFeedbackMsg = "";
      renderApp();
    };
  }

  const confirmSaveBtn = panel.querySelector(".btn-confirm-save-profile");
  if (confirmSaveBtn) {
    confirmSaveBtn.onclick = async () => {
      const inpName = panel.querySelector("#inp-profile-name");
      const name = (inpName ? inpName.value.trim() : "") || `Profile $${state.startingBankroll} (${state.spinCount}sp)`;
      const desc = `$${state.startingBankroll} Bk · $${state.tableMinBet} Min · ${state.spinCount} Spins`;
      await saveTestingProfile({
        name,
        desc,
        bankroll: state.startingBankroll,
        minBet: state.tableMinBet,
        maxBet: state.maxBet,
        stopLossOn: state.stopLossOn,
        stopLoss: state.stopLoss,
        takeProfitOn: state.takeProfitOn,
        takeProfit: state.takeProfit,
        spins: state.spinCount,
        sims: state.numSimulations,
        wheelMode: state.backtestWheelMode,
      });
      state.showSaveProfileForm = false;
      state.profileSaveName = "";
      state.profileFeedbackMsg = "Profile saved successfully!";
      renderApp();
    };
  }

  // Attach event listeners
  const btnSingle = panel.querySelector("#btn-mode-single");
  const btnMulti = panel.querySelector("#btn-mode-multi");
  if (btnSingle) {
    btnSingle.onclick = () => {
      state.backtestTargetMode = "single";
      renderApp();
    };
  }
  if (btnMulti) {
    btnMulti.onclick = () => {
      state.backtestTargetMode = "multi";
      if (state.backtestWheelMode === "both") state.backtestWheelMode = "european";
      renderApp();
    };
  }

  if (isMulti) {
    const selAllBtn = panel.querySelector(".btn-sel-all");
    const selPreBtn = panel.querySelector(".btn-sel-pre");
    const selClrBtn = panel.querySelector(".btn-sel-clr");

    if (selAllBtn) {
      selAllBtn.onclick = () => {
        state.selectedStrategyIds = allStrats.map(s => s.id);
        renderApp();
      };
    }
    if (selPreBtn) {
      selPreBtn.onclick = () => {
        state.selectedStrategyIds = allStrats.filter(s => s.typeTag === "Preloaded").map(s => s.id);
        renderApp();
      };
    }
    if (selClrBtn) {
      selClrBtn.onclick = () => {
        state.selectedStrategyIds = [];
        renderApp();
      };
    }

    panel.querySelectorAll(".strat-select-card").forEach(card => {
      card.onclick = () => {
        const id = card.dataset.id;
        if (!id) return;
        if (state.selectedStrategyIds.includes(id)) {
          state.selectedStrategyIds = state.selectedStrategyIds.filter(x => x !== id);
        } else {
          state.selectedStrategyIds.push(id);
        }
        renderApp();
      };
    });
  }

  panel.querySelectorAll("#wheel-mode-toggles button").forEach(b => {
    b.onclick = () => {
      state.backtestWheelMode = b.dataset.val;
      renderApp();
    };
  });

  // Inputs & Chips
  const inpStartBk = panel.querySelector("#inp-start-bk");
  if (inpStartBk) {
    inpStartBk.oninput = (e) => {
      state.startingBankroll = Number(e.target.value) || 1000;
      updateRunButtonLabel();
    };
    inpStartBk.onchange = () => renderApp();
  }

  panel.querySelectorAll("#bk-chips .preset-chip").forEach(c => {
    c.onclick = () => {
      state.startingBankroll = Number(c.dataset.val);
      renderApp();
    };
  });

  const inpMinBet = panel.querySelector("#inp-min-bet");
  if (inpMinBet) {
    inpMinBet.oninput = (e) => {
      state.tableMinBet = Number(e.target.value) || 1;
    };
    inpMinBet.onchange = () => renderApp();
  }

  panel.querySelectorAll("#min-bet-chips .preset-chip").forEach(c => {
    c.onclick = () => {
      state.tableMinBet = Number(c.dataset.val);
      renderApp();
    };
  });

  const inpMaxBet = panel.querySelector("#inp-max-bet");
  if (inpMaxBet) {
    inpMaxBet.oninput = (e) => {
      state.maxBet = Number(e.target.value) || 500;
    };
    inpMaxBet.onchange = () => renderApp();
  }

  panel.querySelectorAll("#max-bet-chips .preset-chip").forEach(c => {
    c.onclick = () => {
      state.maxBet = Number(c.dataset.val);
      renderApp();
    };
  });

  const chkStopLoss = panel.querySelector("#chk-stop-loss");
  if (chkStopLoss) {
    chkStopLoss.onchange = (e) => {
      state.stopLossOn = e.target.checked;
      renderApp();
    };
  }

  const inpStopLoss = panel.querySelector("#inp-stop-loss");
  if (inpStopLoss) {
    inpStopLoss.oninput = (e) => {
      state.stopLoss = Number(e.target.value) || 200;
    };
  }

  panel.querySelectorAll("#sl-chips .preset-chip").forEach(c => {
    c.onclick = () => {
      if (c.dataset.off) {
        state.stopLossOn = false;
      } else {
        state.stopLossOn = true;
        const pct = Number(c.dataset.pct) || 0.5;
        state.stopLoss = Math.round(state.startingBankroll * pct);
      }
      renderApp();
    };
  });

  const chkTakeProfit = panel.querySelector("#chk-take-profit");
  if (chkTakeProfit) {
    chkTakeProfit.onchange = (e) => {
      state.takeProfitOn = e.target.checked;
      renderApp();
    };
  }

  const inpTakeProfit = panel.querySelector("#inp-take-profit");
  if (inpTakeProfit) {
    inpTakeProfit.oninput = (e) => {
      state.takeProfit = Number(e.target.value) || 2000;
    };
  }

  panel.querySelectorAll("#tp-chips .preset-chip").forEach(c => {
    c.onclick = () => {
      if (c.dataset.off) {
        state.takeProfitOn = false;
      } else {
        state.takeProfitOn = true;
        const pct = Number(c.dataset.pct) || 2.0;
        state.takeProfit = Math.round(state.startingBankroll * pct);
      }
      renderApp();
    };
  });

  const inpSpinCount = panel.querySelector("#inp-spin-count");
  if (inpSpinCount) {
    inpSpinCount.oninput = (e) => {
      state.spinCount = Number(e.target.value) || 500;
      updateRunButtonLabel();
    };
    inpSpinCount.onchange = (e) => {
      state.spinCount = Number(e.target.value) || 500;
      updateRunButtonLabel();
    };
  }

  panel.querySelectorAll("#spin-chips .preset-chip").forEach(c => {
    c.onclick = () => {
      state.spinCount = Number(c.dataset.val);
      renderApp();
    };
  });

  const inpNumSims = panel.querySelector("#inp-num-sims");
  if (inpNumSims) {
    inpNumSims.oninput = (e) => {
      state.numSimulations = Number(e.target.value) || 300;
      updateRunButtonLabel();
    };
    inpNumSims.onchange = (e) => {
      state.numSimulations = Number(e.target.value) || 300;
      updateRunButtonLabel();
    };
  }

  panel.querySelectorAll("#sim-chips .preset-chip").forEach(c => {
    c.onclick = () => {
      state.numSimulations = Number(c.dataset.val);
      renderApp();
    };
  });

  panel.querySelector(".back-to-table-btn").onclick = () => {
    state.phase = "record";
    renderApp();
  };

  panel.querySelector(".run-backtest-btn").onclick = executeMonteCarloBacktest;

  wrap.appendChild(panel);
}

async function executeMonteCarloBacktest() {
  state.running = true;
  renderApp();

  const baseExtra = {
    startingBankroll: Number(state.startingBankroll),
    minBet: Number(state.tableMinBet) || 1,
    maxBet: Number(state.maxBet),
    stopLossOn: state.stopLossOn,
    stopLoss: Number(state.stopLoss),
    takeProfitOn: state.takeProfitOn,
    takeProfit: Number(state.takeProfit),
    maxSpins: Math.min(Math.max(Number(state.spinCount), 1), 5000),
    numSimulations: Math.min(Math.max(Number(state.numSimulations), 1), 3000),
  };

  if (state.backtestTargetMode === "multi") {
    const allStrats = await getAvailableStrategyList();
    const chosen = allStrats.filter(s => state.selectedStrategyIds.includes(s.id));
    if (chosen.length === 0) {
      state.running = false;
      renderApp();
      return;
    }

    const multiResults = [];
    state.simProgress = { current: 0, total: chosen.length, name: "" };

    for (let i = 0; i < chosen.length; i++) {
      const s = chosen[i];
      state.simProgress = { current: i + 1, total: chosen.length, name: s.name };
      renderApp();

      // Yield briefly to render progress
      await new Promise(res => setTimeout(res, 25));

      const color = STRATEGY_COLORS[i % STRATEGY_COLORS.length];
      const wheelToUse = state.backtestWheelMode === "american" ? "american" : "european";
      const config = buildEngineConfig(s.recordedSpins, { ...baseExtra, wheelType: wheelToUse });
      const data = runMonteCarlo(config);
      const totalBets = s.recordedSpins.reduce((sum, sp) => sum + sp.bets.length, 0);

      multiResults.push({
        id: s.id,
        name: s.name,
        typeTag: s.typeTag,
        wheelType: wheelToUse,
        color,
        recordedSpins: s.recordedSpins,
        totalBets,
        spinsCount: s.recordedSpins.length,
        data,
      });
    }

    state.results = { mode: "multi", strategies: multiResults, wheelType: state.backtestWheelMode, startingBankroll: baseExtra.startingBankroll };
    state.running = false;
    state.phase = "results";
    renderApp();
  } else {
    // Single strategy or European vs American
    setTimeout(() => {
      if (state.backtestWheelMode === "both") {
        const european = runMonteCarlo(buildEngineConfig(state.recordedSpins, { ...baseExtra, wheelType: "european" }));
        const american = runMonteCarlo(buildEngineConfig(state.recordedSpins, { ...baseExtra, wheelType: "american" }));
        state.results = { mode: "both", european, american };
      } else {
        const single = runMonteCarlo(buildEngineConfig(state.recordedSpins, { ...baseExtra, wheelType: state.backtestWheelMode }));
        state.results = { mode: "single", wheelType: state.backtestWheelMode, data: single };
      }
      state.running = false;
      state.phase = "results";
      renderApp();
    }, 35);
  }
}

// ---------- 3. Results View ----------
function renderResultsView(container) {
  const wrap = document.createElement("div");

  if (state.results.mode === "multi") {
    renderMultiResultsView(wrap, state.results);
  } else if (state.results.mode === "both") {
    renderComparisonTable(wrap, state.results.european, state.results.american, state.startingBankroll);

    const eurTitle = document.createElement("div");
    eurTitle.style.fontFamily = "Georgia, serif";
    eurTitle.style.color = "#d4af37";
    eurTitle.style.margin = "16px 0 8px";
    eurTitle.style.textAlign = "center";
    eurTitle.style.fontSize = "16px";
    eurTitle.innerText = "European Wheel Detail";
    wrap.appendChild(eurTitle);
    renderSingleResults(wrap, state.results.european, "european", state.startingBankroll);

    const amTitle = document.createElement("div");
    amTitle.style.fontFamily = "Georgia, serif";
    amTitle.style.color = "#d4af37";
    amTitle.style.margin = "16px 0 8px";
    amTitle.style.textAlign = "center";
    amTitle.style.fontSize = "16px";
    amTitle.innerText = "American Wheel Detail";
    wrap.appendChild(amTitle);
    renderSingleResults(wrap, state.results.american, "american", state.startingBankroll);
  } else {
    renderSingleResults(wrap, state.results.data, state.results.wheelType, state.startingBankroll);
  }

  // Navigation Footer
  const foot = document.createElement("div");
  foot.style.display = "flex";
  foot.style.gap = "8px";
  foot.style.marginTop = "14px";

  const editBtn = document.createElement("button");
  editBtn.className = "btn-secondary";
  editBtn.style.flex = "1";
  editBtn.innerText = "← Edit / Backtest Settings";
  editBtn.onclick = () => {
    state.phase = "edit";
    renderApp();
  };

  const recordNewBtn = document.createElement("button");
  recordNewBtn.className = "btn-primary";
  recordNewBtn.style.flex = "1";
  recordNewBtn.innerText = "Record New Strategy";
  recordNewBtn.onclick = () => {
    state.recordedSpins = [];
    state.results = null;
    state.previewResult = null;
    state.practiceBankroll = state.startingBankroll;
    state.activeBets = [];
    state.lastBets = [];
    state.phase = "record";
    renderApp();
  };

  foot.appendChild(editBtn);
  foot.appendChild(recordNewBtn);
  wrap.appendChild(foot);

  container.appendChild(wrap);
}

// ---------- Multi-Strategy Comparative Results View ----------
function renderMultiResultsView(container, res) {
  const strats = res.strategies || [];
  if (strats.length === 0) return;

  const panel = document.createElement("div");
  panel.className = "panel";

  panel.innerHTML = `
    <div class="panel-title" style="text-align:center;font-size:18px;">
      Multi-Strategy Comparison
    </div>
    <div style="text-align:center;font-size:11px;color:#9fc2ae;margin-bottom:12px;">
      ${strats.length} strategies simulated simultaneously on ${res.wheelType === "american" ? "American" : "European"} wheel · Starting bankroll $${res.startingBankroll} · ${state.spinCount} Spins × ${state.numSimulations} Trials
    </div>

    <!-- Comparative Navigation Tabs -->
    <div class="comp-tabs">
      <button class="comp-tab-btn ${state.comparisonTab === "leaderboard" ? "active" : ""}" data-tab="leaderboard">🏆 Leaderboard</button>
      <button class="comp-tab-btn ${state.comparisonTab === "chart" ? "active" : ""}" data-tab="chart">📈 Trajectory Overlay</button>
      <button class="comp-tab-btn ${state.comparisonTab === "table" ? "active" : ""}" data-tab="table">📊 Matrix Table</button>
      <button class="comp-tab-btn ${state.comparisonTab === "breakdown" ? "active" : ""}" data-tab="breakdown">🔍 Detail Breakdown</button>
    </div>
  `;

  panel.querySelectorAll(".comp-tab-btn").forEach(btn => {
    btn.onclick = () => {
      state.comparisonTab = btn.dataset.tab;
      renderApp();
    };
  });

  const tabContent = document.createElement("div");

  // 1. Leaderboard View with Point Scoring System (0-100 Scale)
  if (state.comparisonTab === "leaderboard") {
    // Attach computed score data to every strategy
    strats.forEach(s => {
      s.scoreData = computeStrategyScore(s.data, res.startingBankroll);
    });

    // Find category leaders
    const bestScore = [...strats].sort((a, b) => b.scoreData.totalScore - a.scoreData.totalScore)[0];
    const bestWinRate = [...strats].sort((a, b) => (b.data.profitable / b.data.total) - (a.data.profitable / a.data.total))[0];
    const bestRoi = [...strats].sort((a, b) => b.data.roiPct - a.data.roiPct)[0];
    const lowestDrawdown = [...strats].sort((a, b) => a.data.avgMaxDrawdown - b.data.avgMaxDrawdown)[0];
    const lowestBust = [...strats].sort((a, b) => (a.data.busted / a.data.total) - (b.data.busted / b.data.total))[0];

    const leaderGrid = document.createElement("div");
    leaderGrid.className = "leaderboard-grid";

    leaderGrid.innerHTML = `
      <div class="leader-badge-card" style="border-color:var(--felt-gold);background:rgba(212,175,55,0.08);">
        <div class="leader-badge-title" style="color:var(--felt-gold);font-weight:700;">👑 Score Champion</div>
        <div class="leader-badge-strat" title="${bestScore.name}">${bestScore.name}</div>
        <div class="leader-badge-metric" style="color:var(--felt-gold);">${bestScore.scoreData.totalScore.toFixed(1)} Pts <span class="grade-pill" style="background:#d4af37;color:#081c15;font-size:9px;">[${bestScore.scoreData.grade.letter || bestScore.scoreData.grade}]</span></div>
      </div>
      <div class="leader-badge-card">
        <div class="leader-badge-title">Highest Win Rate</div>
        <div class="leader-badge-strat" title="${bestWinRate.name}">${bestWinRate.name}</div>
        <div class="leader-badge-metric">${((bestWinRate.data.profitable / bestWinRate.data.total) * 100).toFixed(1)}% Win</div>
      </div>
      <div class="leader-badge-card">
        <div class="leader-badge-title">Best Avg ROI</div>
        <div class="leader-badge-strat" title="${bestRoi.name}">${bestRoi.name}</div>
        <div class="leader-badge-metric">${bestRoi.data.roiPct >= 0 ? "+" : ""}${bestRoi.data.roiPct.toFixed(1)}% ROI</div>
      </div>
      <div class="leader-badge-card">
        <div class="leader-badge-title">Lowest Avg Drawdown</div>
        <div class="leader-badge-strat" title="${lowestDrawdown.name}">${lowestDrawdown.name}</div>
        <div class="leader-badge-metric">$${lowestDrawdown.data.avgMaxDrawdown.toFixed(0)} DD</div>
      </div>
      <div class="leader-badge-card">
        <div class="leader-badge-title">Safest (Lowest Bust)</div>
        <div class="leader-badge-strat" title="${lowestBust.name}">${lowestBust.name}</div>
        <div class="leader-badge-metric">${((lowestBust.data.busted / lowestBust.data.total) * 100).toFixed(1)}% Bust</div>
      </div>
    `;
    tabContent.appendChild(leaderGrid);

    // Point System Explainer Box
    const infoBox = document.createElement("div");
    infoBox.className = "point-system-info-box";
    infoBox.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <span style="font-size:11px;font-weight:700;color:var(--felt-gold);">⚖️ Objective 100-Point Strategy Evaluation System</span>
        <span style="font-size:9.5px;color:#9fc2ae;">Balances Risk vs Reward</span>
      </div>
      <div style="font-size:10px;color:#9fc2ae;line-height:1.4;margin-bottom:6px;">
        Instead of ranking solely by volatile ROI, strategies are scored out of 100 points across four holistic risk-adjusted dimensions:
      </div>
      <div class="point-system-pillars">
        <div class="point-pillar-card">
          <div class="point-pillar-header"><span>📈 Return & Profit</span><span>30 pts</span></div>
          <div class="point-pillar-desc">Net profit, ROI %, and win probability.</div>
        </div>
        <div class="point-pillar-card">
          <div class="point-pillar-header"><span>🛡️ Capital & Survival</span><span>35 pts</span></div>
          <div class="point-pillar-desc">Heavy penalty for bust rate & shallow max drawdown.</div>
        </div>
        <div class="point-pillar-card">
          <div class="point-pillar-header"><span>⚖️ Consistency & Floor</span><span>20 pts</span></div>
          <div class="point-pillar-desc">High median bankroll & strong 10th percentile safety floor.</div>
        </div>
        <div class="point-pillar-card">
          <div class="point-pillar-header"><span>🎯 Target & Longevity</span><span>15 pts</span></div>
          <div class="point-pillar-desc">Spins survived & take-profit target fulfillment.</div>
        </div>
      </div>
    `;
    tabContent.appendChild(infoBox);

    // Sorting & Filter Controls Toolbar
    const sortBar = document.createElement("div");
    sortBar.style.display = "flex";
    sortBar.style.justifyContent = "space-between";
    sortBar.style.alignItems = "center";
    sortBar.style.flexWrap = "wrap";
    sortBar.style.gap = "6px";
    sortBar.style.padding = "6px 10px";
    sortBar.style.background = "var(--felt-bg)";
    sortBar.style.borderRadius = "8px";
    sortBar.style.border = "1px solid var(--felt-border)";
    sortBar.style.marginBottom = "10px";

    const currentSort = state.leaderboardSort || "score";

    sortBar.innerHTML = `
      <div style="display:flex;align-items:center;gap:6px;">
        <span style="font-size:11px;font-weight:700;color:var(--felt-gold);">Sort Leaderboard:</span>
      </div>
      <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
        <button class="btn-small lead-sort-btn ${currentSort === "score" ? "active" : ""}" data-sort="score" style="padding:3px 8px;font-size:10px;border-radius:12px;">🏆 Point Score</button>
        <button class="btn-small lead-sort-btn ${currentSort === "roi" ? "active" : ""}" data-sort="roi" style="padding:3px 8px;font-size:10px;border-radius:12px;">ROI (%)</button>
        <button class="btn-small lead-sort-btn ${currentSort === "winRate" ? "active" : ""}" data-sort="winRate" style="padding:3px 8px;font-size:10px;border-radius:12px;">Win Rate</button>
        <button class="btn-small lead-sort-btn ${currentSort === "drawdown" ? "active" : ""}" data-sort="drawdown" style="padding:3px 8px;font-size:10px;border-radius:12px;">Lowest DD</button>
        <button class="btn-small lead-sort-btn ${currentSort === "bust" ? "active" : ""}" data-sort="bust" style="padding:3px 8px;font-size:10px;border-radius:12px;">Lowest Bust</button>
        <button class="btn-small lead-sort-btn ${currentSort === "final" ? "active" : ""}" data-sort="final" style="padding:3px 8px;font-size:10px;border-radius:12px;">Final Bankroll</button>
      </div>
    `;

    sortBar.querySelectorAll(".lead-sort-btn").forEach(btn => {
      btn.onclick = () => {
        state.leaderboardSort = btn.getAttribute("data-sort");
        renderApp();
      };
    });

    tabContent.appendChild(sortBar);

    // Sorted Strategy List
    const sorted = [...strats];
    if (currentSort === "score") {
      sorted.sort((a, b) => b.scoreData.totalScore - a.scoreData.totalScore);
    } else if (currentSort === "roi") {
      sorted.sort((a, b) => b.data.roiPct - a.data.roiPct);
    } else if (currentSort === "winRate") {
      sorted.sort((a, b) => (b.data.profitable / b.data.total) - (a.data.profitable / a.data.total));
    } else if (currentSort === "drawdown") {
      sorted.sort((a, b) => a.data.avgMaxDrawdown - b.data.avgMaxDrawdown);
    } else if (currentSort === "bust") {
      sorted.sort((a, b) => (a.data.busted / a.data.total) - (b.data.busted / b.data.total));
    } else if (currentSort === "final") {
      sorted.sort((a, b) => b.data.avg - a.data.avg);
    }

    const listWrap = document.createElement("div");
    listWrap.className = "sub-card";
    listWrap.style.display = "flex";
    listWrap.style.flexDirection = "column";
    listWrap.style.gap = "8px";

    sorted.forEach((s, idx) => {
      const rankBadge = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `#${idx + 1}`;
      const item = document.createElement("div");
      item.className = "inner-bet-card";
      item.style.borderLeft = `4px solid ${s.color}`;
      item.style.padding = "10px 12px";

      const scoreObj = s.scoreData;
      const gradeClass = scoreObj.gradeClass || `score-badge-${(scoreObj.grade.letter || "b").toLowerCase().replace(/[^a-z]/g, "")}`;

      const winRatePct = ((s.data.profitable / s.data.total) * 100).toFixed(1);
      const bustRatePct = ((s.data.busted / s.data.total) * 100).toFixed(1);

      item.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="font-size:16px;font-weight:700;min-width:24px;text-align:center;">${rankBadge}</span>
            <div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span style="font-size:13px;font-weight:700;color:#f0ead6;">${s.name}</span>
                <span class="strat-select-tag">${s.typeTag}</span>
              </div>
              <div style="font-size:10px;color:#9fc2ae;margin-top:2px;">
                Win: <strong style="color:#f0ead6;">${winRatePct}%</strong> · Bust: <strong style="color:${s.data.busted > 0 ? "#f87171" : "#4ade80"};">${bustRatePct}%</strong> · Max DD: <strong style="color:#f0ead6;">$${s.data.avgMaxDrawdown.toFixed(0)}</strong> · Median: <strong style="color:#f0ead6;">$${s.data.median.toFixed(0)}</strong>
              </div>
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:10px;">
            <div style="display:flex;flex-direction:column;align-items:flex-end;">
              <span class="score-badge ${gradeClass}" title="Weighted Score Breakdown: Return ${scoreObj.breakdown.returnScore}/30, Survival ${scoreObj.breakdown.survivalScore}/35, Floor ${scoreObj.breakdown.consistencyScore}/20, Target ${scoreObj.breakdown.executionScore}/15">
                <span>${scoreObj.totalScore.toFixed(1)} / 100</span>
                <span class="grade-pill" style="background:currentColor;color:#081c15;">Grade ${scoreObj.grade.letter || scoreObj.grade}</span>
              </span>
              <span style="font-family:ui-monospace, monospace;font-size:11px;font-weight:700;color:${s.data.roiPct >= 0 ? "#4ade80" : "#f87171"};margin-top:2px;">
                ${s.data.roiPct >= 0 ? "+" : ""}${s.data.roiPct.toFixed(1)}% ROI ($${s.data.avg.toFixed(0)})
              </span>
            </div>

            <div style="display:flex;gap:4px;">
              <button class="btn-small inspect-strat-btn" style="padding:4px 8px;font-size:10px;background:var(--felt-bg);color:var(--felt-gold);border-color:var(--felt-border);">Inspect</button>
              <button class="btn-small load-strat-btn" style="padding:4px 8px;font-size:10px;">Load</button>
            </div>
          </div>
        </div>

        <!-- 4-Pillar Score Breakdown Bar -->
        <div class="score-breakdown-row">
          <div class="score-pill-item">
            <span class="score-pill-label">📈 Return (30)</span>
            <span class="score-pill-val">${scoreObj.breakdown.returnScore} pts</span>
          </div>
          <div class="score-pill-item">
            <span class="score-pill-label">🛡️ Survival (35)</span>
            <span class="score-pill-val">${scoreObj.breakdown.survivalScore} pts</span>
          </div>
          <div class="score-pill-item">
            <span class="score-pill-label">⚖️ Floor (20)</span>
            <span class="score-pill-val">${scoreObj.breakdown.consistencyScore} pts</span>
          </div>
          <div class="score-pill-item">
            <span class="score-pill-label">🎯 Execution (15)</span>
            <span class="score-pill-val">${scoreObj.breakdown.executionScore} pts</span>
          </div>
        </div>
      `;

      item.querySelector(".inspect-strat-btn").onclick = () => {
        const origIdx = strats.findIndex(item => item.name === s.name);
        state.comparisonTab = "breakdown";
        state.selectedBreakdownIdx = origIdx >= 0 ? origIdx : 0;
        renderApp();
      };

      item.querySelector(".load-strat-btn").onclick = () => loadStrategyObject(s);
      listWrap.appendChild(item);
    });

    tabContent.appendChild(listWrap);
  }

  // 2. Trajectory Overlay Chart View
  else if (state.comparisonTab === "chart") {
    const chartWrap = document.createElement("div");
    renderMultiTrajectoryChart(chartWrap, strats, res.startingBankroll);
    tabContent.appendChild(chartWrap);

    const hint = document.createElement("div");
    hint.style.fontSize = "10px";
    hint.style.color = "#9fc2ae";
    hint.style.textAlign = "center";
    hint.style.marginTop = "8px";
    hint.innerText = "💡 Click chips to toggle strategies, double-click or Alt-click to isolate with confidence corridors. Drag a box or wheel-scroll on the chart to zoom.";
    tabContent.appendChild(hint);
  }

  // 3. Matrix Table View
  else if (state.comparisonTab === "table") {
    const tableWrap = document.createElement("div");
    tableWrap.className = "comparison-table-wrap";

    const rows = [
      { label: "Avg Final Bankroll", fn: s => `$${s.data.avg.toFixed(0)}`, best: Math.max(...strats.map(s => s.data.avg)) },
      { label: "Median Final", fn: s => `$${s.data.median.toFixed(0)}`, best: Math.max(...strats.map(s => s.data.median)) },
      { label: "Avg ROI (%)", fn: s => `${s.data.roiPct >= 0 ? "+" : ""}${s.data.roiPct.toFixed(1)}%`, best: Math.max(...strats.map(s => s.data.roiPct)) },
      { label: "Win Rate (% Profitable)", fn: s => `${((s.data.profitable / s.data.total) * 100).toFixed(1)}%`, best: Math.max(...strats.map(s => (s.data.profitable / s.data.total) * 100)) },
      { label: "Bust Rate (%)", fn: s => `${((s.data.busted / s.data.total) * 100).toFixed(1)}%`, best: Math.min(...strats.map(s => (s.data.busted / s.data.total) * 100)) },
      { label: "Table Limit Hit (%)", fn: s => `${((s.data.hitTableLimit / s.data.total) * 100).toFixed(1)}%` },
      { label: "Stop-Loss Hit (%)", fn: s => `${((s.data.hitStopLoss / s.data.total) * 100).toFixed(1)}%` },
      { label: "Take-Profit Hit (%)", fn: s => `${((s.data.tookProfit / s.data.total) * 100).toFixed(1)}%`, best: Math.max(...strats.map(s => (s.data.tookProfit / s.data.total) * 100)) },
      { label: "Avg Max Drawdown", fn: s => `$${s.data.avgMaxDrawdown.toFixed(0)}`, best: Math.min(...strats.map(s => s.data.avgMaxDrawdown)) },
      { label: "Worst Drawdown", fn: s => `$${s.data.worstDrawdown.toFixed(0)}`, best: Math.min(...strats.map(s => s.data.worstDrawdown)) },
      { label: "Best Case Run", fn: s => `$${s.data.max.toFixed(0)}` },
      { label: "Worst Case Run", fn: s => `$${s.data.min.toFixed(0)}` },
      { label: "Standard Deviation", fn: s => `$${s.data.stdDev.toFixed(0)}` },
      { label: "Avg Spins Survived", fn: s => s.data.avgSpins.toFixed(0) },
    ];

    let headerHTML = `<tr><th style="position:sticky;left:0;z-index:3;">Metric</th>`;
    strats.forEach(s => {
      headerHTML += `
        <th>
          <div style="display:flex;align-items:center;justify-content:center;gap:4px;">
            <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${s.color};"></span>
            <span>${s.name}</span>
          </div>
        </th>
      `;
    });
    headerHTML += `</tr>`;

    let tbodyHTML = "";
    rows.forEach(r => {
      tbodyHTML += `<tr><td class="row-label">${r.label}</td>`;
      strats.forEach(s => {
        const valStr = r.fn(s);
        tbodyHTML += `<td class="row-val">${valStr}</td>`;
      });
      tbodyHTML += `</tr>`;
    });

    tableWrap.innerHTML = `
      <table class="comparison-table">
        <thead>${headerHTML}</thead>
        <tbody>${tbodyHTML}</tbody>
      </table>
    `;
    tabContent.appendChild(tableWrap);
  }

  // 4. Detail Breakdown View
  else if (state.comparisonTab === "breakdown") {
    const selRow = document.createElement("div");
    selRow.style.display = "flex";
    selRow.style.alignItems = "center";
    selRow.style.justifyContent = "space-between";
    selRow.style.marginBottom = "10px";
    selRow.style.flexWrap = "wrap";
    selRow.style.gap = "8px";

    let optsHTML = "";
    strats.forEach((s, idx) => {
      optsHTML += `<option value="${idx}" ${state.selectedBreakdownIdx === idx ? "selected" : ""}>${s.name}</option>`;
    });

    selRow.innerHTML = `
      <div style="display:flex;align-items:center;gap:6px;">
        <span style="font-size:12px;color:var(--felt-muted);">Select Strategy:</span>
        <select class="small-select strat-breakdown-select" style="max-width:240px;">${optsHTML}</select>
      </div>
      <button class="btn-small btn-primary load-breakdown-btn">Load Strategy to Table</button>
    `;

    const selectEl = selRow.querySelector(".strat-breakdown-select");
    selectEl.onchange = (e) => {
      state.selectedBreakdownIdx = Number(e.target.value) || 0;
      renderApp();
    };

    const targetStrat = strats[state.selectedBreakdownIdx] || strats[0];
    selRow.querySelector(".load-breakdown-btn").onclick = () => loadStrategyObject(targetStrat);
    tabContent.appendChild(selRow);

    renderSingleResults(tabContent, targetStrat.data, targetStrat.wheelType, res.startingBankroll);
  }

  panel.appendChild(tabContent);
  container.appendChild(panel);
}

function renderSingleResults(container, r, wheelType, startingBankroll) {
  const houseEdge = wheelType === "european" ? "2.70%" : "5.26%";
  const subWrap = document.createElement("div");

  // Compute Strategy Score
  const scoreObj = computeStrategyScore(r, startingBankroll);
  const gradeClass = scoreObj.gradeClass || `score-badge-${(scoreObj.grade.letter || "b").toLowerCase().replace(/[^a-z]/g, "")}`;

  const scoreBanner = document.createElement("div");
  scoreBanner.className = "preview-est-card";
  scoreBanner.style.marginBottom = "12px";
  scoreBanner.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="font-size:16px;">🏆</span>
        <div>
          <div style="font-size:12px;font-weight:700;color:var(--felt-cream);">Overall Strategy Quality Score</div>
          <div style="font-size:10px;color:#9fc2ae;">Objective 100-Point Risk-Adjusted Evaluation</div>
        </div>
      </div>
      <div class="score-badge ${gradeClass}" style="font-size:13px;padding:4px 10px;">
        <span>${scoreObj.totalScore.toFixed(1)} / 100</span>
        <span class="grade-pill" style="background:currentColor;color:#081c15;">Grade ${scoreObj.grade.letter || scoreObj.grade}</span>
      </div>
    </div>
    <div class="score-breakdown-row">
      <div class="score-pill-item">
        <span class="score-pill-label">📈 Return (${scoreObj.breakdown.returnScore}/30)</span>
        <span class="score-pill-val">${scoreObj.breakdown.returnScore} pts</span>
      </div>
      <div class="score-pill-item">
        <span class="score-pill-label">🛡️ Survival (${scoreObj.breakdown.survivalScore}/35)</span>
        <span class="score-pill-val">${scoreObj.breakdown.survivalScore} pts</span>
      </div>
      <div class="score-pill-item">
        <span class="score-pill-label">⚖️ Floor (${scoreObj.breakdown.consistencyScore}/20)</span>
        <span class="score-pill-val">${scoreObj.breakdown.consistencyScore} pts</span>
      </div>
      <div class="score-pill-item">
        <span class="score-pill-label">🎯 Execution (${scoreObj.breakdown.executionScore}/15)</span>
        <span class="score-pill-val">${scoreObj.breakdown.executionScore} pts</span>
      </div>
    </div>
  `;
  subWrap.appendChild(scoreBanner);

  // Grid 1
  const g1 = document.createElement("div");
  g1.className = "stats-grid";
  g1.appendChild(createStatCard("Avg final bankroll", `$${r.avg.toFixed(0)}`));
  g1.appendChild(createStatCard("Median final", `$${r.median.toFixed(0)}`));
  g1.appendChild(createStatCard("Best case", `$${r.max.toFixed(0)}`, "#d4af37"));
  g1.appendChild(createStatCard("Worst case", `$${r.min.toFixed(0)}`, "#b3432b"));
  g1.appendChild(createStatCard("ROI (avg)", `${r.roiPct >= 0 ? "+" : ""}${r.roiPct.toFixed(1)}%`, r.roiPct >= 0 ? "#d4af37" : "#b3432b"));
  g1.appendChild(createStatCard("Std deviation", `$${r.stdDev.toFixed(0)}`));
  subWrap.appendChild(g1);

  // Grid 2
  const g2 = document.createElement("div");
  g2.className = "stats-grid";
  g2.appendChild(createStatCard("10th percentile", `$${r.p10.toFixed(0)}`, "#b3432b"));
  g2.appendChild(createStatCard("25th percentile", `$${r.p25.toFixed(0)}`));
  g2.appendChild(createStatCard("75th percentile", `$${r.p75.toFixed(0)}`));
  g2.appendChild(createStatCard("90th percentile", `$${r.p90.toFixed(0)}`, "#d4af37"));
  g2.appendChild(createStatCard("Avg max drawdown", `$${r.avgMaxDrawdown.toFixed(0)}`, "#b3432b"));
  g2.appendChild(createStatCard("Worst drawdown", `$${r.worstDrawdown.toFixed(0)}`, "#b3432b"));
  subWrap.appendChild(g2);

  // Grid 3
  const g3 = document.createElement("div");
  g3.className = "stats-grid";
  g3.style.marginBottom = "14px";
  g3.appendChild(createStatCard("% Profitable", `${((r.profitable / r.total) * 100).toFixed(1)}%`));
  g3.appendChild(createStatCard("% Break-even", `${((r.breakEvenCount / r.total) * 100).toFixed(1)}%`));
  g3.appendChild(createStatCard("% Busted", `${((r.busted / r.total) * 100).toFixed(1)}%`, "#b3432b"));
  g3.appendChild(createStatCard("% Hit table limit", `${((r.hitTableLimit / r.total) * 100).toFixed(1)}%`, "#b3432b"));
  g3.appendChild(createStatCard("% Hit stop-loss", `${((r.hitStopLoss / r.total) * 100).toFixed(1)}%`, "#b3432b"));
  g3.appendChild(createStatCard("% Hit take-profit", `${((r.tookProfit / r.total) * 100).toFixed(1)}%`, "#d4af37"));
  g3.appendChild(createStatCard("% Ran full length", `${((r.completedFull / r.total) * 100).toFixed(1)}%`));
  g3.appendChild(createStatCard("Avg spins played", r.avgSpins.toFixed(0)));
  subWrap.appendChild(g3);

  // Trajectory Chart Panel
  const trajPanel = document.createElement("div");
  trajPanel.className = "panel";
  trajPanel.innerHTML = `<div class="panel-title">Bankroll over time (${r.sampleCount} sample runs + average)</div>`;
  const trajContainer = document.createElement("div");
  renderTrajectoryChart(trajContainer, r.chartData, r.sampleCount, startingBankroll);
  trajPanel.appendChild(trajContainer);
  subWrap.appendChild(trajPanel);

  // Distribution Chart Panel
  const distPanel = document.createElement("div");
  distPanel.className = "panel";
  distPanel.innerHTML = `<div class="panel-title">Distribution of final bankrolls</div>`;
  const distContainer = document.createElement("div");
  renderDistributionChart(distContainer, r.bins);
  distPanel.appendChild(distContainer);
  subWrap.appendChild(distPanel);

  // Edge info
  const edgeMsg = document.createElement("div");
  edgeMsg.style.fontSize = "11px";
  edgeMsg.style.color = "#9fc2ae";
  edgeMsg.style.marginBottom = "8px";
  edgeMsg.style.lineHeight = "1.5";
  edgeMsg.innerText = `House edge is ${houseEdge} on every bet in this sequence (${wheelType === "european" ? "single zero" : "double zero"}) — the pattern changes how variance is distributed across a session, not the expected value.`;
  subWrap.appendChild(edgeMsg);

  container.appendChild(subWrap);
}

function createStatCard(label, value, color) {
  const el = document.createElement("div");
  el.className = "stat-card";
  const infoText = STAT_INFO_DEFINITIONS[label] || `Statistical definition and context for ${label}.`;

  el.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
      <div class="stat-card-label">${label}</div>
      <button class="stat-info-btn" type="button" title="${infoText}" data-label="${label}">?</button>
    </div>
    <div class="stat-card-value" ${color ? `style="color:${color};"` : ""}>${value}</div>
  `;

  const btn = el.querySelector(".stat-info-btn");
  btn.onclick = (e) => {
    e.stopPropagation();
    showStatInfoModal(label, infoText);
  };
  return el;
}

function renderComparisonTable(container, european, american, startingBankroll) {
  const panel = document.createElement("div");
  panel.className = "panel";

  const rows = [
    ["Avg final bankroll", v => `$${v.avg.toFixed(0)}`],
    ["Median final", v => `$${v.median.toFixed(0)}`],
    ["ROI (avg)", v => `${v.roiPct >= 0 ? "+" : ""}${v.roiPct.toFixed(1)}%`],
    ["% Profitable", v => `${((v.profitable / v.total) * 100).toFixed(1)}%`],
    ["% Busted", v => `${((v.busted / v.total) * 100).toFixed(1)}%`],
    ["% Hit table limit", v => `${((v.hitTableLimit / v.total) * 100).toFixed(1)}%`],
    ["Avg max drawdown", v => `$${v.avgMaxDrawdown.toFixed(0)}`],
    ["Std deviation", v => `$${v.stdDev.toFixed(0)}`],
  ];

  let tbodyHTML = "";
  rows.forEach(([label, fmt]) => {
    const infoText = STAT_INFO_DEFINITIONS[label] || "";
    tbodyHTML += `
      <tr>
        <td class="row-label" style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span>${label}</span>
          <button class="stat-info-btn comp-stat-info-btn" data-label="${label}" style="width:15px;height:15px;font-size:9px;">?</button>
        </td>
        <td class="row-val">${fmt(european)}</td>
        <td class="row-val">${fmt(american)}</td>
      </tr>
    `;
  });

  panel.innerHTML = `
    <div class="panel-title" style="text-align:center;">European vs American — Head to Head</div>
    <table class="comparison-table">
      <thead>
        <tr>
          <th></th>
          <th>European</th>
          <th>American</th>
        </tr>
      </thead>
      <tbody>
        ${tbodyHTML}
      </tbody>
    </table>
    <div style="font-size:10px;color:#9fc2ae;margin-top:8px;line-height:1.4;">
      Same recorded strategy, same starting bankroll ($${startingBankroll}) — the only difference is the wheel's house edge (2.70% European vs 5.26% American).
    </div>
  `;

  panel.querySelectorAll(".comp-stat-info-btn").forEach(btn => {
    const lbl = btn.getAttribute("data-label");
    btn.onclick = (e) => {
      e.stopPropagation();
      showStatInfoModal(lbl, STAT_INFO_DEFINITIONS[lbl] || lbl);
    };
  });

  container.appendChild(panel);
}

// ---------- 4. Strategy Library View with Preview Stats & Sorting ----------
async function renderLibraryView(container) {
  state.savedStrategies = await getSavedStrategyIndex();

  const wrap = document.createElement("div");
  wrap.style.maxWidth = "680px";
  wrap.style.margin = "0 auto";

  // Categorization helper
  function getCategory(strat) {
    const n = (strat.name || "").toLowerCase();
    const d = (strat.description || "").toLowerCase();
    if (n.includes("voisins") || n.includes("jeu zéro") || n.includes("orphelins") || n.includes("tier du cylindre") || n.includes("sector") || d.includes("french") || d.includes("call bet") || d.includes("sector")) {
      return "sectors";
    }
    if (n.includes("hedge") || n.includes("coverage") || n.includes("carpet") || n.includes("romanosky") || n.includes("james bond") || n.includes("spartan") || n.includes("quad") || n.includes("dual-dozen") || n.includes("dual-column") || n.includes("24+8") || n.includes("matrix") || n.includes("thunderbolt") || n.includes("3/2") || n.includes("shotwell") || n.includes("annihilator") || n.includes("python") || n.includes("phoenix") || n.includes("angel")) {
      return "hedges";
    }
    if (n.includes("martingale") || n.includes("d'alembert") || n.includes("fibonacci") || n.includes("oscar") || n.includes("1-3-2") || n.includes("guetting") || n.includes("hollandaise") || n.includes("fisher") || n.includes("whittaker") || n.includes("ascot") || n.includes("ladder") || n.includes("pendulum") || n.includes("silverthorne") || n.includes("masse") || n.includes("wells") || n.includes("escalator") || n.includes("labouchère") || n.includes("labouchere")) {
      return "progression";
    }
    return "chaos";
  }

  const query = (state.librarySearchQuery || "").toLowerCase().trim();
  const cat = state.libraryCategoryFilter || "all";
  const sortMode = state.librarySortFilter || "default";

  let filteredBuiltins = BUILTIN_STRATEGIES.map((s, idx) => ({
    ...s,
    originalIdx: idx,
    stratId: `builtin-${idx}`,
    previewStats: getStrategyPreviewStats(s)
  })).filter(s => {
    const matchCat = cat === "all" || getCategory(s) === cat;
    const matchQuery = !query || s.name.toLowerCase().includes(query) || (s.description && s.description.toLowerCase().includes(query));
    return matchCat && matchQuery;
  });

  // Apply sorting
  filteredBuiltins.sort((a, b) => {
    const sA = a.previewStats;
    const sB = b.previewStats;
    if (sortMode === "winRateDesc") {
      return (Number(sB?.winRate) || 0) - (Number(sA?.winRate) || 0);
    }
    if (sortMode === "winRateAsc") {
      return (Number(sA?.winRate) || 0) - (Number(sB?.winRate) || 0);
    }
    if (sortMode === "roiDesc") {
      return (Number(sB?.roi) || 0) - (Number(sA?.roi) || 0);
    }
    if (sortMode === "roiAsc") {
      return (Number(sA?.roi) || 0) - (Number(sB?.roi) || 0);
    }
    if (sortMode === "drawdownAsc") {
      return (Number(sA?.maxDrawdown) || 0) - (Number(sB?.maxDrawdown) || 0);
    }
    if (sortMode === "bustAsc") {
      return (Number(sA?.bustRate) || 0) - (Number(sB?.bustRate) || 0);
    }
    if (sortMode === "nameAsc") {
      return a.name.localeCompare(b.name);
    }
    return a.originalIdx - b.originalIdx;
  });

  const countSelected = state.librarySelectedIds.size;
  const totalStrategies = BUILTIN_STRATEGIES.length + state.savedStrategies.length;

  // Library Action Bar (Quick compare selected)
  const actionBar = document.createElement("div");
  actionBar.className = "panel";
  actionBar.style.display = "flex";
  actionBar.style.justifyContent = "space-between";
  actionBar.style.alignItems = "center";
  actionBar.style.flexWrap = "wrap";
  actionBar.style.gap = "8px";

  actionBar.innerHTML = `
    <div>
      <div style="display:flex;align-items:center;gap:6px;">
        <span style="font-size:13.5px;font-weight:700;color:var(--felt-gold);">Strategy Library (${totalStrategies})</span>
        <span class="auto-scroll-badge">${countSelected} Selected</span>
      </div>
      <div style="font-size:11px;color:var(--felt-muted);">Browse, sort, search, inspect snapshot stats, and compare side-by-side.</div>
    </div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;">
      <button class="btn-small btn-lib-sel-all">Select All</button>
      <button class="btn-small btn-lib-desel">Deselect All</button>
      <button class="btn-primary btn-lib-compare" ${countSelected < 2 ? "disabled" : ""}>
        ⚔️ Compare Selected (${countSelected})
      </button>
    </div>
  `;

  actionBar.querySelector(".btn-lib-sel-all").onclick = () => {
    filteredBuiltins.forEach(s => state.librarySelectedIds.add(s.stratId));
    state.savedStrategies.forEach(s => state.librarySelectedIds.add(`saved-${s.id}`));
    renderApp();
  };

  actionBar.querySelector(".btn-lib-desel").onclick = () => {
    state.librarySelectedIds.clear();
    renderApp();
  };

  actionBar.querySelector(".btn-lib-compare").onclick = async () => {
    state.backtestTargetMode = "multi";
    state.selectedStrategyIds = Array.from(state.librarySelectedIds);
    await executeMonteCarloBacktest();
  };

  wrap.appendChild(actionBar);

  // Search & Filter & Sort Panel
  const filterPanel = document.createElement("div");
  filterPanel.className = "panel";
  filterPanel.style.padding = "10px 12px";
  filterPanel.style.display = "flex";
  filterPanel.style.flexDirection = "column";
  filterPanel.style.gap = "8px";

  const categories = [
    { id: "all", label: `All (${BUILTIN_STRATEGIES.length})` },
    { id: "progression", label: "Progressions" },
    { id: "hedges", label: "Hedges & High-Cover" },
    { id: "sectors", label: "French Wheel Calls" },
    { id: "chaos", label: "Chaos & Jackpots" },
  ];

  filterPanel.innerHTML = `
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
      <input type="text" class="input-field lib-search-input" placeholder="🔍 Search strategy name, pattern, numbers, or rules..." value="${state.librarySearchQuery || ""}" style="flex:1;min-width:180px;font-size:12px;padding:6px 10px;" />
      ${state.librarySearchQuery ? `<button class="btn-small lib-clear-search" style="padding:4px 8px;">✕</button>` : ""}
      
      <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
        <span style="font-size:11px;color:#9fc2ae;">Sort:</span>
        <select class="small-select lib-sort-select" style="font-size:11px;padding:4px 8px;width:auto;">
          <option value="default" ${sortMode === "default" ? "selected" : ""}>Default Order</option>
          <option value="winRateDesc" ${sortMode === "winRateDesc" ? "selected" : ""}>Win Rate (Highest → Lowest)</option>
          <option value="winRateAsc" ${sortMode === "winRateAsc" ? "selected" : ""}>Win Rate (Lowest → Highest)</option>
          <option value="roiDesc" ${sortMode === "roiDesc" ? "selected" : ""}>Avg ROI (Highest → Lowest)</option>
          <option value="roiAsc" ${sortMode === "roiAsc" ? "selected" : ""}>Avg ROI (Lowest → Highest)</option>
          <option value="drawdownAsc" ${sortMode === "drawdownAsc" ? "selected" : ""}>Lowest Max Drawdown</option>
          <option value="bustAsc" ${sortMode === "bustAsc" ? "selected" : ""}>Lowest Bust Rate</option>
          <option value="nameAsc" ${sortMode === "nameAsc" ? "selected" : ""}>Name (A → Z)</option>
        </select>
      </div>
    </div>
    <div style="display:flex;gap:5px;flex-wrap:wrap;">
      ${categories.map(c => `
        <button class="category-chip" data-cat="${c.id}" style="font-size:10.5px;padding:3px 9px;border-radius:12px;border:1px solid ${state.libraryCategoryFilter === c.id ? "var(--felt-gold)" : "#2a5c47"};background:${state.libraryCategoryFilter === c.id ? "rgba(212,175,55,0.22)" : "rgba(13,43,33,0.7)"};color:${state.libraryCategoryFilter === c.id ? "var(--felt-gold)" : "#f0ead6"};cursor:pointer;">
          ${c.label}
        </button>
      `).join("")}
    </div>
  `;

  const searchInput = filterPanel.querySelector(".lib-search-input");
  searchInput.oninput = (e) => {
    state.librarySearchQuery = e.target.value;
    renderApp();
  };

  const clearBtn = filterPanel.querySelector(".lib-clear-search");
  if (clearBtn) {
    clearBtn.onclick = () => {
      state.librarySearchQuery = "";
      renderApp();
    };
  }

  const sortSelect = filterPanel.querySelector(".lib-sort-select");
  sortSelect.onchange = (e) => {
    state.librarySortFilter = e.target.value;
    renderApp();
  };

  filterPanel.querySelectorAll(".category-chip").forEach(btn => {
    btn.onclick = () => {
      state.libraryCategoryFilter = btn.getAttribute("data-cat");
      renderApp();
    };
  });

  wrap.appendChild(filterPanel);


  // Strategy Generator Tool Panel in Library
  const genPanel = document.createElement("div");
  genPanel.className = "panel";
  genPanel.style.padding = "10px 14px";
  genPanel.style.border = "1px solid #d4af37";
  genPanel.style.background = "linear-gradient(180deg, rgba(212,175,55,0.12) 0%, rgba(13,43,33,0.85) 100%)";

  genPanel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;">
      <div>
        <div style="font-size:13px;font-weight:700;color:var(--felt-gold);">⚡ Strategy Generator</div>
        <div style="font-size:11px;color:#9fc2ae;">Synthesize custom multi-tier roulette strategies mathematically.</div>
      </div>
    </div>
    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
      <select class="small-select lib-gen-archetype" style="width:auto;font-size:11.5px;flex:1;min-width:140px;">
        <option value="random">⚡ Random Archetype</option>
        <option value="hedges">🛡️ High-Coverage Hedges (70-90%)</option>
        <option value="progression">📈 Ladder Progression</option>
        <option value="sectors">🎡 Wheel Sector Calls</option>
        <option value="chaos">🎯 Poisson Cluster Sniper</option>
        <option value="hybrid">🧬 Triple-Tier Hybrid Engine</option>
      </select>
      <select class="small-select lib-gen-risk" style="width:auto;font-size:11.5px;">
        <option value="conservative">🟢 Conservative ($5)</option>
        <option value="balanced" selected>🟡 Balanced ($10)</option>
        <option value="aggressive">🔴 Aggressive ($25)</option>
      </select>
      <button class="btn-primary lib-btn-generate" style="font-size:11.5px;padding:5px 12px;">
        ⚡ Generate & Load
      </button>
    </div>
  `;

  genPanel.querySelector(".lib-btn-generate").onclick = () => {
    const arch = genPanel.querySelector(".lib-gen-archetype").value;
    const risk = genPanel.querySelector(".lib-gen-risk").value;
    const newStrat = generateAlgorithmicStrategy(arch, risk);
    loadStrategyObject(newStrat);
  };

  wrap.appendChild(genPanel);

  // Preloaded Strategies Panel
  const builtinsPanel = document.createElement("div");
  builtinsPanel.className = "panel";
  builtinsPanel.innerHTML = `<div class="panel-title">Preloaded Library (${filteredBuiltins.length})</div>`;

  if (filteredBuiltins.length === 0) {
    const emptyMsg = document.createElement("div");
    emptyMsg.style.fontSize = "12px";
    emptyMsg.style.color = "#9fc2ae";
    emptyMsg.style.padding = "8px 0";
    emptyMsg.innerText = "No preloaded strategies match your search query.";
    builtinsPanel.appendChild(emptyMsg);
  } else {
    filteredBuiltins.forEach((strat) => {
      const stratId = strat.stratId;
      const isSelected = state.librarySelectedIds.has(stratId);
      const stats = getStrategyPreviewStats(strat);

      const card = document.createElement("div");
      card.className = "lib-strat-card";

      let statsHTML = "";
      if (stats) {
        statsHTML = `
          <div class="lib-preview-stats">
            <div class="lib-preview-stat-item">
              <span class="lib-preview-stat-label">Win Rate</span>
              <span class="lib-preview-stat-value">${stats.winRate}%</span>
            </div>
            <div class="lib-preview-stat-item">
              <span class="lib-preview-stat-label">Avg ROI</span>
              <span class="lib-preview-stat-value" style="color:${Number(stats.roi) >= 0 ? "#d4af37" : "#b3432b"};">${Number(stats.roi) >= 0 ? "+" : ""}${stats.roi}%</span>
            </div>
            <div class="lib-preview-stat-item">
              <span class="lib-preview-stat-label">Avg Max DD</span>
              <span class="lib-preview-stat-value">$${stats.maxDrawdown}</span>
            </div>
            <div class="lib-preview-stat-item">
              <span class="lib-preview-stat-label">Bust Rate</span>
              <span class="lib-preview-stat-value" style="color:${Number(stats.bustRate) > 10 ? "#b3432b" : "#f0ead6"};">${stats.bustRate}%</span>
            </div>
          </div>
        `;
      }

      card.innerHTML = `
        <div class="lib-strat-header">
          <div class="lib-strat-title-group">
            <input type="checkbox" class="lib-chk" ${isSelected ? "checked" : ""} style="cursor:pointer;" />
            <div>
              <div style="display:flex;align-items:center;gap:6px;">
                <span style="font-size:13px;font-weight:700;color:#f0ead6;">${strat.name}</span>
                <span class="strat-select-tag">${strat.wheelType || "European"}</span>
              </div>
              ${strat.description ? `<div style="font-size:10.5px;color:#9fc2ae;margin-top:2px;">${strat.description}</div>` : ""}
            </div>
          </div>
          <div style="display:flex;gap:4px;align-self:flex-start;">
            <button class="btn-small load-btn">Load to Table</button>
          </div>
        </div>
        ${statsHTML}
      `;

      card.querySelector(".lib-chk").onclick = (e) => {
        e.stopPropagation();
        if (state.librarySelectedIds.has(stratId)) {
          state.librarySelectedIds.delete(stratId);
        } else {
          state.librarySelectedIds.add(stratId);
        }
        renderApp();
      };

      card.querySelector(".load-btn").onclick = () => loadStrategyObject(strat);
      builtinsPanel.appendChild(card);
    });
  }
  wrap.appendChild(builtinsPanel);

  // Saved Strategies Panel
  const savedPanel = document.createElement("div");
  savedPanel.className = "panel";
  savedPanel.innerHTML = `<div class="panel-title">My Saved Strategies</div>`;

  if (state.savedStrategies.length === 0) {
    const emptyMsg = document.createElement("div");
    emptyMsg.style.fontSize = "12px";
    emptyMsg.style.color = "#9fc2ae";
    emptyMsg.style.marginBottom = "8px";
    emptyMsg.innerText = "No custom strategies saved yet. Record or edit a strategy, then click 'Save Current' below.";
    savedPanel.appendChild(emptyMsg);
  } else {
    for (const s of state.savedStrategies) {
      const stratId = `saved-${s.id}`;
      const isSelected = state.librarySelectedIds.has(stratId);
      const full = await loadStrategyFromStorage(s.id);
      const stats = full ? getStrategyPreviewStats(full) : null;

      const card = document.createElement("div");
      card.className = "lib-strat-card";

      let statsHTML = "";
      if (stats) {
        statsHTML = `
          <div class="lib-preview-stats">
            <div class="lib-preview-stat-item">
              <span class="lib-preview-stat-label">Win Rate</span>
              <span class="lib-preview-stat-value">${stats.winRate}%</span>
            </div>
            <div class="lib-preview-stat-item">
              <span class="lib-preview-stat-label">Avg ROI</span>
              <span class="lib-preview-stat-value" style="color:${Number(stats.roi) >= 0 ? "#d4af37" : "#b3432b"};">${Number(stats.roi) >= 0 ? "+" : ""}${stats.roi}%</span>
            </div>
            <div class="lib-preview-stat-item">
              <span class="lib-preview-stat-label">Avg Max DD</span>
              <span class="lib-preview-stat-value">$${stats.maxDrawdown}</span>
            </div>
            <div class="lib-preview-stat-item">
              <span class="lib-preview-stat-label">Bust Rate</span>
              <span class="lib-preview-stat-value" style="color:${Number(stats.bustRate) > 10 ? "#b3432b" : "#f0ead6"};">${stats.bustRate}%</span>
            </div>
          </div>
        `;
      }

      card.innerHTML = `
        <div class="lib-strat-header">
          <div class="lib-strat-title-group">
            <input type="checkbox" class="lib-chk" ${isSelected ? "checked" : ""} style="cursor:pointer;" />
            <span style="font-size:13px;font-weight:700;color:#f0ead6;">${s.name}</span>
            <span class="strat-select-tag">${full?.wheelType || "European"}</span>
          </div>
          <div style="display:flex;gap:4px;">
            <button class="btn-small load-btn">Load</button>
            <button class="btn-small export-btn">Export</button>
            <button class="btn-small btn-danger del-btn">Delete</button>
          </div>
        </div>
        ${statsHTML}
      `;

      card.querySelector(".lib-chk").onclick = (e) => {
        e.stopPropagation();
        if (state.librarySelectedIds.has(stratId)) {
          state.librarySelectedIds.delete(stratId);
        } else {
          state.librarySelectedIds.add(stratId);
        }
        renderApp();
      };

      card.querySelector(".load-btn").onclick = () => {
        if (full) loadStrategyObject(full);
      };
      card.querySelector(".export-btn").onclick = () => {
        if (full) {
          state.exportText = JSON.stringify(full, null, 2);
          renderApp();
        }
      };
      card.querySelector(".del-btn").onclick = async () => {
        await deleteStrategyFromStorage(s.id);
        state.librarySelectedIds.delete(stratId);
        renderApp();
      };

      savedPanel.appendChild(card);
    }
  }

  // Save current strategy form
  const saveForm = document.createElement("div");
  saveForm.style.display = "flex";
  saveForm.style.gap = "6px";
  saveForm.style.marginTop = "10px";
  saveForm.style.flexWrap = "wrap";

  saveForm.innerHTML = `
    <input type="text" class="save-name-input" placeholder="Name this strategy" value="${escapePhaseHtml(state.saveName)}" style="flex:1;min-width:120px;" />
    <button class="btn-primary save-btn" ${state.recordedSpins.length === 0 ? "disabled" : ""}>💾 Save Current</button>
  `;

  saveForm.querySelector(".save-name-input").oninput = (e) => { state.saveName = e.target.value; };
  saveForm.querySelector(".save-btn").onclick = async () => {
    if (state.recordedSpins.length === 0) return;
    const name = state.saveName.trim() || `Strategy ${new Date().toLocaleString()}`;
    await saveStrategyToIndex(name, state.wheelType, state.recordedSpins);
    state.saveName = "";
    state.libraryMsg = `Saved "${name}".`;
    renderApp();
  };

  savedPanel.appendChild(saveForm);
  if (state.recordedSpins.length === 0) {
    const hint = document.createElement("div");
    hint.style.fontSize = "10px";
    hint.style.color = "#9fc2ae";
    hint.style.marginTop = "4px";
    hint.innerText = "Record or load a strategy first to save it.";
    savedPanel.appendChild(hint);
  }
  wrap.appendChild(savedPanel);

  // Import / Export Panel
  const ioPanel = document.createElement("div");
  ioPanel.className = "panel";
  ioPanel.innerHTML = `
    <div class="panel-title">Import / Export</div>
    <button class="btn-small export-curr-btn" ${state.recordedSpins.length === 0 ? "disabled" : ""} style="margin-bottom:6px;">Export current strategy</button>
    ${state.exportText ? `
      <div style="margin-bottom:8px;">
        <div style="font-size:10px;color:#9fc2ae;margin-bottom:2px;">Copy this text to save or share it:</div>
        <textarea readonly class="export-textarea" style="height:100px;font-size:10px;resize:vertical;">${escapePhaseHtml(state.exportText)}</textarea>
      </div>
    ` : ""}
    <div style="font-size:10px;color:#9fc2ae;margin-bottom:2px;">Paste strategy JSON to import:</div>
    <textarea class="import-textarea" style="height:80px;font-size:10px;resize:vertical;" placeholder='{"name":"...","wheelType":"european","recordedSpins":[...]}'>${escapePhaseHtml(state.importText)}</textarea>
    <button class="btn-primary import-btn" style="margin-top:6px;">Import</button>
  `;

  ioPanel.querySelector(".export-curr-btn").onclick = () => {
    if (state.recordedSpins.length === 0) return;
    state.exportText = JSON.stringify({
      name: state.saveName.trim() || "My Strategy",
      wheelType: state.wheelType,
      recordedSpins: state.recordedSpins,
      savedAt: Date.now()
    }, null, 2);
    renderApp();
  };

  const expArea = ioPanel.querySelector(".export-textarea");
  if (expArea) {
    expArea.onclick = () => expArea.select();
  }

  const impArea = ioPanel.querySelector(".import-textarea");
  impArea.oninput = (e) => { state.importText = e.target.value; };
  ioPanel.querySelector(".import-btn").onclick = () => {
    try {
      const strat = JSON.parse(state.importText);
      if (!strat.recordedSpins || !Array.isArray(strat.recordedSpins)) throw new Error("bad shape");
      loadStrategyObject(strat);
      state.importText = "";
      state.libraryMsg = `Imported "${strat.name || "strategy"}".`;
    } catch (e) {
      state.libraryMsg = e.message.startsWith("Phase rules:") ? e.message : "That doesn't look like valid strategy JSON.";
      renderApp();
    }
  };

  wrap.appendChild(ioPanel);

  if (state.libraryMsg) {
    const msg = document.createElement("div");
    msg.style.fontSize = "11px";
    msg.style.color = "#d4af37";
    msg.style.textAlign = "center";
    msg.style.marginBottom = "10px";
    msg.innerText = state.libraryMsg;
    wrap.appendChild(msg);
  }

  const backBtn = document.createElement("button");
  backBtn.className = "btn-secondary";
  backBtn.style.width = "100%";
  backBtn.innerText = "← Back to Table";
  backBtn.onclick = () => {
    state.phase = "record";
    renderApp();
  };
  wrap.appendChild(backBtn);

  container.appendChild(wrap);
}

function loadStrategyObject(strat) {
  const newSpins = instantiateStrategy(strat, nextId);
  clearTimeout(previewTimer);
  state.previewPlaying = false;
  state.recordedSpins = newSpins;
  state.wheelType = strat.wheelType || "european";
  if (strat.name) state.saveName = String(strat.name);
  state.activeBets = [];
  state.results = null;
  state.previewResult = null;
  state.phase = "edit";
  renderApp();
}

// Initial Boot
document.addEventListener("DOMContentLoaded", () => {
  renderApp();
});
if (document.readyState === "complete" || document.readyState === "interactive") {
  renderApp();
}
