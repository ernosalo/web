/**
 * Stats — session + overall performance tracking, persisted so training
 * progress survives closing the app. localStorage is the automatic
 * save; export/import gives a real save-file for backing up or moving
 * data between browsers/devices (mobile file:// + localStorage can be
 * unreliable depending on how the app was opened).
 */
const StatsStore = (() => {
  const STORAGE_KEY = 'baccaratTrainer.stats.v1';

  function emptyOverall() {
    return {
      totalRounds: 0, bankerWins: 0, playerWins: 0, ties: 0,
      mainBetsPlaced: 0, mainBetsCorrect: 0,
      sessionsPlayed: 0, lastPlayed: null
    };
  }

  function validateOverall(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Invalid stats object');
    const clean=emptyOverall();
    for(const k of Object.keys(clean)) {
      if(!Object.hasOwn(data,k)) continue;
      if(k==='lastPlayed') {if(data[k]!==null&&(typeof data[k]!=='string'||!Number.isFinite(Date.parse(data[k]))))throw Error('Invalid timestamp');}
      else if(!Number.isSafeInteger(data[k])||data[k]<0)throw Error('Invalid numeric statistic: '+k);
      clean[k]=data[k];
    }
    if(clean.bankerWins+clean.playerWins+clean.ties!==clean.totalRounds||clean.mainBetsCorrect>clean.mainBetsPlaced||clean.mainBetsPlaced>clean.totalRounds)throw Error('Inconsistent totals');
    return clean;
  }
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyOverall();
      return validateOverall(JSON.parse(raw));
    } catch (err) {
      ErrorLogger.error('Failed to load stats from localStorage', { message: err.message });
      return emptyOverall();
    }
  }

  let overall = load();
  overall.sessionsPlayed++;

  let session = {
    rounds: 0, bankerWins: 0, playerWins: 0, ties: 0,
    mainBetsPlaced: 0, mainBetsCorrect: 0
  };

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(overall));
    } catch (err) {
      ErrorLogger.warn('Could not save stats to localStorage — use Export to back up manually', { message: err.message });
    }
  }
  persist();

  function storageStatus() {
    try {
      const testKey = STORAGE_KEY + '.selftest';
      localStorage.setItem(testKey, '1');
      const ok = localStorage.getItem(testKey) === '1';
      localStorage.removeItem(testKey);
      return ok
        ? { available: true, message: 'Auto-save is on — this device saves after every hand.' }
        : { available: false, message: 'Auto-save is unavailable here — use Export after each session to keep your stats.' };
    } catch (err) {
      return { available: false, message: 'Auto-save is unavailable in this browser/context — use Export after each session to keep your stats.' };
    }
  }

  // Redundant save on tab close/backgrounding, in case a round's persist()
  // call was somehow missed.
  window.addEventListener('beforeunload', persist);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') persist();
  });

  function recordRound(result, settledSpots) {
    overall.totalRounds++; session.rounds++;
    if (result.outcome === 'banker') { overall.bankerWins++; session.bankerWins++; }
    else if (result.outcome === 'player') { overall.playerWins++; session.playerWins++; }
    else { overall.ties++; session.ties++; }

    const mainBetsThisRound = settledSpots.filter(s => MAIN_BET_KEYS.includes(s.key));
    if (mainBetsThisRound.length > 0) {
      overall.mainBetsPlaced++; session.mainBetsPlaced++;
      const wasCorrect = mainBetsThisRound.some(s => s.result === 'win');
      if (wasCorrect) { overall.mainBetsCorrect++; session.mainBetsCorrect++; }
    }
    overall.lastPlayed = new Date().toISOString();
    persist();
  }

  function pct(n, d) { return d ? Math.round((n / d) * 100) : 0; }

  function summary() {
    return {
      session: {
        rounds: session.rounds,
        bankerWinPct: pct(session.bankerWins, session.rounds),
        playerWinPct: pct(session.playerWins, session.rounds),
        tiePct: pct(session.ties, session.rounds),
        correctBetPct: pct(session.mainBetsCorrect, session.mainBetsPlaced)
      },
      overall: {
        rounds: overall.totalRounds,
        bankerWinPct: pct(overall.bankerWins, overall.totalRounds),
        playerWinPct: pct(overall.playerWins, overall.totalRounds),
        tiePct: pct(overall.ties, overall.totalRounds),
        correctBetPct: pct(overall.mainBetsCorrect, overall.mainBetsPlaced),
        sessionsPlayed: overall.sessionsPlayed,
        lastPlayed: overall.lastPlayed
      }
    };
  }

  function resetSession() { session = {rounds:0,bankerWins:0,playerWins:0,ties:0,mainBetsPlaced:0,mainBetsCorrect:0}; overall.sessionsPlayed++; persist(); }

  function resetOverall() {
    overall = emptyOverall();
    overall.sessionsPlayed = 1;
    persist();
  }

  function exportJSON() {
    return JSON.stringify(overall, null, 2);
  }

  function importJSON(text) {
    try {
      overall = validateOverall(JSON.parse(text));
      persist();
      return true;
    } catch (err) {
      ErrorLogger.error('Failed to import stats file — invalid JSON?', { message: err.message });
      return false;
    }
  }

  return { recordRound, summary, resetSession, resetOverall, exportJSON, importJSON, storageStatus };
})();
