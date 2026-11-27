/**
 * main.js — app bootstrap: owns state, wires up event listeners, and
 * settles bets. Delegates rules to Engine, payouts to Paytable, chip
 * state to BetSlate, boards to Boards, strategies/staking to Bot,
 * bulk stats runs to Simulate, rendering to UI, and persistence to
 * StatsStore.
 */
(function () {
  const state = {
    shoe: new Shoe(8),
    history: [],
    bankroll: 1000,
    slate: new BetSlate(),
    selectedDenom: CHIP_DENOMINATIONS[0].value,
    stats: { rounds: 0, wins: 0, streak: 0 },
    activeBoard: 'bead',
    progression: resetProgression(),
    autoPlacedSide: null
  };

  const statsPanel = document.getElementById('statsPanel');
  const logsPanel = document.getElementById('logsPanel');
  const guidePanel = document.getElementById('guidePanel');
  ErrorLogger.attachPanel(document.getElementById('logsContent'));
  ErrorLogger.info('App initialized');

  document.getElementById('guideToggle').addEventListener('click', () => {
    guidePanel.classList.remove('hidden');
    UI.renderGuidePanel(tallyShoe(state.shoe));
  });
  document.getElementById('closeGuide').addEventListener('click', () => guidePanel.classList.add('hidden'));

  // --- Panels ---
  document.getElementById('logsToggle').addEventListener('click', () => {
    logsPanel.classList.remove('hidden');
    ErrorLogger.render();
  });
  document.getElementById('closeLogs').addEventListener('click', () => logsPanel.classList.add('hidden'));
  document.getElementById('clearLogs').addEventListener('click', () => ErrorLogger.clear());

  document.getElementById('statsToggle').addEventListener('click', () => {
    statsPanel.classList.remove('hidden');
    UI.renderStatsPanel(StatsStore.summary(), StatsStore.storageStatus());
  });
  document.getElementById('closeStats').addEventListener('click', () => statsPanel.classList.add('hidden'));
  document.getElementById('resetStats').addEventListener('click', () => {
    StatsStore.resetOverall();
    UI.renderStatsPanel(StatsStore.summary(), StatsStore.storageStatus());
  });
  document.getElementById('exportStats').addEventListener('click', () => {
    const blob = new Blob([StatsStore.exportJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `baccarat-stats-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });
  const importInput = document.getElementById('importStatsFile');
  document.getElementById('importStatsBtn').addEventListener('click', () => importInput.click());
  importInput.addEventListener('change', () => {
    const file = importInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = StatsStore.importJSON(reader.result);
      if (ok) UI.renderStatsPanel(StatsStore.summary(), StatsStore.storageStatus());
      else ErrorLogger.warn('Stats import did not apply — check the file is a valid export');
    };
    reader.readAsText(file);
    importInput.value = '';
  });

  // --- Bulk simulation (adds to StatsStore only, doesn't touch live game) ---
  document.getElementById('runSimBtn').addEventListener('click', () => {
    const strategyKey = document.getElementById('simStrategy').value;
    const numRounds = parseInt(document.getElementById('simRounds').value, 10);
    UI.renderSimResult('Running…');
    // Deferred so the "Running…" label paints before the (synchronous) loop runs.
    setTimeout(() => {
      const res = runSimulation(numRounds, strategyKey);
      UI.renderSimResult(res.errored
        ? `Stopped early after ${res.numRounds} rounds — check the debug log.`
        : `Ran ${res.numRounds.toLocaleString()} rounds in ${Math.round(res.elapsedMs)}ms.`);
      UI.renderStatsPanel(StatsStore.summary(), StatsStore.storageStatus());
    }, 30);
  });

  // --- Pattern boards ---
  document.querySelectorAll('.board-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      state.activeBoard = tab.dataset.board;
      UI.setBoardTabSelected(state.activeBoard);
      UI.renderBoard(state.activeBoard, state.history);
    });
  });

  // --- Chip tray + felt spots ---
  UI.buildChipTray((value) => { state.selectedDenom = value; });

  document.querySelectorAll('.bet-spot').forEach(spotEl => {
    spotEl.addEventListener('click', () => {
      const key = spotEl.dataset.spot;
      const projectedTotal = state.slate.total() + state.selectedDenom;
      if (projectedTotal > state.bankroll) {
        ErrorLogger.warn('Chip placement exceeds bankroll', { projectedTotal, bankroll: state.bankroll });
        return;
      }
      state.slate.place(key, state.selectedDenom);
      UI.renderSlate(state.slate);
      UI.renderBankroll(state.bankroll, state.slate.total());
    });
  });

  document.getElementById('undoChip').addEventListener('click', () => {
    state.slate.undoLast();
    UI.renderSlate(state.slate);
    UI.renderBankroll(state.bankroll, state.slate.total());
  });
  document.getElementById('clearChips').addEventListener('click', () => {
    state.slate.clear();
    UI.renderSlate(state.slate);
    UI.renderBankroll(state.bankroll, state.slate.total());
  });

  // --- Autoplay speed ---
  const speedRange = document.getElementById('speedRange');
  const strategySelect = document.getElementById('autoStrategy');
  UI.renderSpeedLabel(speedRange.value);
  speedRange.addEventListener('input', () => {
    bot.setSpeed(parseInt(speedRange.value, 10));
    UI.renderSpeedLabel(speedRange.value);
  });
  document.getElementById('turboBtn').addEventListener('click', () => {
    speedRange.value = speedRange.min;
    bot.setSpeed(parseInt(speedRange.min, 10));
    UI.renderSpeedLabel(speedRange.value);
  });
  strategySelect.addEventListener('change', () => { state.progression = resetProgression(); });

  function updateStats(settledSpots) {
    state.stats.rounds++;
    const mainWin = settledSpots.some(s => MAIN_BET_KEYS.includes(s.key) && s.result === 'win');
    const mainLoss = settledSpots.some(s => MAIN_BET_KEYS.includes(s.key) && s.result === 'lose');
    if (mainWin) {
      state.stats.wins++;
      state.stats.streak = state.stats.streak >= 0 ? state.stats.streak + 1 : 1;
    } else if (mainLoss) {
      state.stats.streak = state.stats.streak <= 0 ? state.stats.streak - 1 : -1;
    }
  }

  function playOneRound() {
    try {
      state.autoPlacedSide = null;
      if (state.slate.isEmpty()) {
        // Autoplay with nothing placed: let the chosen preset place a chip
        // (with its own staking size) so training reps keep flowing.
        const strategy = AutoStrategies[strategySelect.value] || AutoStrategies.alwaysBanker;
        const side = strategy.pickSide(state.history);
        const units = strategy.nextUnits(state.progression);
        let wager = units * state.selectedDenom;
        if (wager > state.bankroll) {
          ErrorLogger.warn('Staking plan wager exceeds bankroll, capping to bankroll', { wager, bankroll: state.bankroll });
          wager = state.bankroll;
        }
        if (wager > 0) {
          state.slate.place(side, wager);
          state.autoPlacedSide = side;
          state.progression.lastUnits = units;
        }
        UI.renderSlate(state.slate);
      }

      const result = playRound(state.shoe);
      const settledSpots = settleSlate(state.slate, result);
      settledSpots.forEach(s => { state.bankroll += s.delta; });

      if (state.autoPlacedSide) {
        const autoBetResult = settledSpots.find(s => s.key === state.autoPlacedSide);
        if (autoBetResult) advanceProgression(state.progression, strategySelect.value, autoBetResult.result);
      }

      state.history.push(result);
      updateStats(settledSpots);
      StatsStore.recordRound(result, settledSpots);

      UI.renderHands(result);
      UI.renderOutcome(result, settledSpots);
      UI.renderBoard(state.activeBoard, state.history);
      UI.renderStats(state.stats);
      UI.renderTip(generateTip(state.history, state.shoe));
      if (!guidePanel.classList.contains('hidden')) {
        UI.renderGuidePanel(tallyShoe(state.shoe));
      }

      state.slate.clear();
      UI.renderSlate(state.slate);
      UI.renderBankroll(state.bankroll, state.slate.total());

      if (state.bankroll <= 0) {
        ErrorLogger.warn('Bankroll depleted, stopping autoplay');
        bot.stop();
        autoBtn.textContent = 'Auto ▶';
      }
    } catch (err) {
      ErrorLogger.error('playOneRound failed', { message: err.message, stack: err.stack });
    }
  }

  document.getElementById('dealBtn').addEventListener('click', playOneRound);

  const bot = new AutoPlayBot(playOneRound);
  const autoBtn = document.getElementById('autoBtn');
  autoBtn.addEventListener('click', () => {
    if (bot.running) {
      bot.stop();
      autoBtn.textContent = 'Auto ▶';
    } else {
      state.progression = resetProgression();
      bot.start(parseInt(speedRange.value, 10));
      autoBtn.textContent = 'Auto ⏸';
    }
  });

  UI.setBoardTabSelected(state.activeBoard);
  UI.renderBoard(state.activeBoard, state.history);
  UI.renderSlate(state.slate);
  UI.renderBankroll(state.bankroll, state.slate.total());
})();
