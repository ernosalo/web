/**
 * UI — all DOM rendering lives here. Nothing in this file should know
 * about betting math, shoe mechanics, or persistence; it just draws
 * whatever state it's handed by main.js.
 */
const UI = (() => {
  const el = (id) => document.getElementById(id);
  const bankerCardsEl = el('bankerCards');
  const playerCardsEl = el('playerCards');
  const bankerTotalEl = el('bankerTotal');
  const playerTotalEl = el('playerTotal');
  const outcomeBanner = el('outcomeBanner');
  const statRounds = el('statRounds');
  const statWins = el('statWins');
  const statWinRate = el('statWinRate');
  const statStreak = el('statStreak');
  const bankrollEl = el('bankroll');
  const tableTotalEl = el('tableTotal');
  const chipTrayEl = el('chipTray');

  function cardEl(card) {
    const div = document.createElement('div');
    const isRed = card.suit === '♥' || card.suit === '♦';
    div.className = 'card' + (isRed ? ' red' : '');
    div.textContent = `${card.rank}${card.suit}`;
    return div;
  }

  function renderHands(result) {
    bankerCardsEl.innerHTML = '';
    playerCardsEl.innerHTML = '';
    result.banker.forEach(c => bankerCardsEl.appendChild(cardEl(c)));
    result.player.forEach(c => playerCardsEl.appendChild(cardEl(c)));
    bankerTotalEl.textContent = result.bTotal;
    playerTotalEl.textContent = result.pTotal;
  }

  function renderOutcome(result, settledSpots) {
    outcomeBanner.classList.remove('hidden');
    let text = `${result.outcome.toUpperCase()} wins`;
    if (settledSpots && settledSpots.length) {
      const parts = settledSpots.map(s => {
        if (s.result === 'push') return `${s.label}: push`;
        return `${s.label}: ${s.delta >= 0 ? '+' : ''}$${s.delta}`;
      });
      text += ` — ${parts.join(' · ')}`;
    }
    outcomeBanner.textContent = text;
  }

  // --- Pattern boards (Bead Road / Big Road) ---
  function renderBoard(boardType, history) {
    const viewport = el('boardViewport');
    const columns = boardType === 'big' ? buildBigRoad(history) : buildBeadRoad(history);
    const dotClass = (outcome) => outcome === 'banker' ? 'banker' : outcome === 'player' ? 'player' : 'tie';

    viewport.innerHTML = '';
    const grid = document.createElement('div');
    grid.className = 'board-grid';
    columns.forEach(col => {
      const colEl = document.createElement('div');
      colEl.className = 'board-col';
      col.forEach(cell => {
        if (!cell) { const empty = document.createElement("div"); empty.className="board-cell empty"; colEl.appendChild(empty); return; }
        const cellEl = document.createElement('div');
        cellEl.className = `board-cell ${dotClass(cell.outcome)}` + (cell.standalone ? ' standalone' : '');
        if (boardType === 'big' && !cell.standalone) {
          cellEl.classList.add('ring');
        }
        if (cell.ties) {
          const tieMark = document.createElement('span');
          tieMark.className = 'tie-mark';
          tieMark.textContent = cell.ties > 1 ? cell.ties : '';
          cellEl.appendChild(tieMark);
        }
        colEl.appendChild(cellEl);
      });
      grid.appendChild(colEl);
    });
    viewport.appendChild(grid);
    viewport.scrollLeft = viewport.scrollWidth;
  }

  function renderStats(stats) {
    statRounds.textContent = stats.rounds;
    statWins.textContent = stats.wins;
    statWinRate.textContent = stats.rounds ? Math.round((stats.wins / stats.rounds) * 100) + '%' : '0%';
    statStreak.textContent = stats.streak;
  }

  function renderBankroll(bankroll, tableTotal) {
    bankrollEl.textContent = bankroll.toFixed(2);
    tableTotalEl.textContent = tableTotal.toFixed(2);
  }

  // --- Chip tray ---
  function buildChipTray(onSelect) {
    chipTrayEl.innerHTML = '';
    CHIP_DENOMINATIONS.forEach((denom, idx) => {
      const btn = document.createElement('button');
      btn.className = 'chip-btn' + (idx === 0 ? ' selected' : '');
      btn.style.background = denom.color;
      btn.textContent = denom.label;
      btn.dataset.value = denom.value;
      btn.addEventListener('click', () => {
        document.querySelectorAll('.chip-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        onSelect(denom.value);
      });
      chipTrayEl.appendChild(btn);
    });
  }

  // --- Felt betting spots ---
  function renderSlate(slate) {
    BET_SPOT_KEYS.forEach(key => {
      const spotEl = document.querySelector(`.bet-spot[data-spot="${key}"]`);
      if (!spotEl) return;
      const amt = slate.amountAt(key);
      spotEl.querySelector('.spot-amt').textContent = amt > 0 ? `$${amt.toFixed(2)}` : '';
      spotEl.classList.toggle('has-chips', amt > 0);

      let stack = spotEl.querySelector('.chip-stack');
      if (!stack) {
        stack = document.createElement('div');
        stack.className = 'chip-stack';
        spotEl.appendChild(stack);
      }
      const chips = slate.spots[key] || [];
      stack.innerHTML = '';
      chips.slice(-6).forEach(value => {
        const denom = CHIP_DENOMINATIONS.find(d => d.value === value) || CHIP_DENOMINATIONS[0];
        const chip = document.createElement('div');
        chip.className = 'chip';
        chip.style.background = denom.color;
        stack.appendChild(chip);
      });
    });
  }

  // --- Stats panel ---
  function renderStatsPanel(summary, autosave) {
    const content = el('statsContent');
    const block = (title, s) => `
      <div class="stats-group">
        <h3>${title}</h3>
        <div class="stats-grid">
          <div class="stat-card"><b>${s.rounds}</b><small>Rounds</small></div>
          <div class="stat-card"><b>${s.bankerWinPct}%</b><small>Banker win rate</small></div>
          <div class="stat-card"><b>${s.playerWinPct}%</b><small>Player win rate</small></div>
          <div class="stat-card"><b>${s.tiePct}%</b><small>Tie rate</small></div>
          <div class="stat-card"><b>${s.correctBetPct}%</b><small>Correct main-bet %</small></div>
        </div>
      </div>`;
    const autosaveLine = autosave
      ? `<p class="autosave-status ${autosave.available ? 'ok' : 'warn'}">${autosave.available ? '✓' : '⚠'} ${autosave.message}</p>`
      : '';
    content.innerHTML = autosaveLine + block('This session', summary.session) + block('Overall (all sessions)', summary.overall) +
      `<p style="opacity:.6;font-size:12px;">Sessions played: ${summary.overall.sessionsPlayed} · Last played: ${summary.overall.lastPlayed ? new Date(summary.overall.lastPlayed).toLocaleString() : '—'}</p>`;
  }

  // --- Real-time tip ---
  function renderTip(text) {
    el('tipBanner').textContent = text;
  }

  // --- Guide panel (static reference content + live shoe tally) ---
  function renderGuidePanel(shoeTally) {
    const content = el('guideContent');
    const section = (title, items) => `
      <div class="stats-group">
        <h3>${title}</h3>
        ${items.map(i => `<div class="guide-card"><h4>${i.title}</h4><p>${i.body}</p></div>`).join('')}
      </div>`;
    const tallyGrid = `
      <div class="stats-group">
        <h3>Live Shoe Tally</h3>
        <div class="tally-grid">
          ${RANKS.map(r => `<div class="tally-cell"><b>${shoeTally[r]}</b>${r}</div>`).join('')}
        </div>
      </div>`;
    content.innerHTML =
      `<p class="guide-disclaimer">${GuideContent.disclaimer}</p>` +
      section('Reading the Boards', GuideContent.boards) +
      section('Betting Strategies', GuideContent.strategies) +
      section('Card Counting', GuideContent.cardCounting) +
      tallyGrid;
  }

  function setBoardTabSelected(boardType) {
    document.querySelectorAll('.board-tab').forEach(t => {
      t.classList.toggle('selected', t.dataset.board === boardType);
    });
  }

  function renderSpeedLabel(ms) {
    el('speedLabel').textContent = `${ms}ms`;
  }

  function renderSimResult(text) {
    el('simResult').textContent = text;
  }

  return {
    renderHands, renderOutcome, renderBoard, setBoardTabSelected, renderStats, renderBankroll,
    buildChipTray, renderSlate, renderStatsPanel, renderTip, renderGuidePanel,
    renderSpeedLabel, renderSimResult
  };
})();
