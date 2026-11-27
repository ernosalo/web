/**
 * Bot logic — autoplay simulation and betting-system presets. Each preset
 * bundles a side-picking rule with a staking (bet-sizing) rule, since real
 * "systems" like Martingale are defined by both together. Wager amounts are
 * expressed in "units" (a multiplier on whatever chip/base value the caller
 * uses) so the same presets work for both live autoplay and bulk simulation.
 *
 * progression is a small state object the caller maintains per run:
 *   { lastResult: 'win'|'lose'|'push'|null, lastUnits: number, winStreak: number, fibIndex: number }
 * Call resetProgression() whenever autoplay/sim (re)starts or the preset changes.
 */
function resetProgression() {
  return { lastResult: null, lastUnits: 1, winStreak: 0, fibIndex: 0 };
}

const FIB_SEQUENCE = [1, 1, 2, 3, 5, 8, 13, 21, 34, 55];

const AutoStrategies = {
  alwaysBanker: {
    label: 'Always Banker (flat)',
    pickSide: () => 'banker',
    nextUnits: () => 1
  },
  alwaysPlayer: {
    label: 'Always Player (flat)',
    pickSide: () => 'player',
    nextUnits: () => 1
  },
  followShoe: {
    label: 'Follow the Shoe (flat)',
    pickSide: (history) => {
      const last = history[history.length - 1];
      if (!last || last.outcome === 'tie') return 'banker';
      return last.outcome;
    },
    nextUnits: () => 1
  },
  chopChase: {
    label: 'Chop Chase (flat)',
    pickSide: (history) => {
      if (history.length < 2) return 'banker';
      const last = history[history.length - 1].outcome;
      const prev = history[history.length - 2].outcome;
      if (last === prev && last !== 'tie') return last === 'banker' ? 'player' : 'banker';
      return last === 'tie' ? 'banker' : last;
    },
    nextUnits: () => 1
  },
  martingaleBanker: {
    label: 'Martingale on Banker',
    pickSide: () => 'banker',
    nextUnits: (p) => (p.lastResult === 'lose' ? p.lastUnits * 2 : 1)
  },
  paroliBanker: {
    label: 'Paroli on Banker (3-win cap)',
    pickSide: () => 'banker',
    nextUnits: (p) => (p.lastResult === 'win' && p.winStreak < 3 ? p.lastUnits * 2 : 1)
  },
  fibonacciBanker: {
    label: 'Fibonacci on Banker',
    pickSide: () => 'banker',
    nextUnits: (p) => FIB_SEQUENCE[Math.max(0, Math.min(p.fibIndex, FIB_SEQUENCE.length - 1))]
  }
};

/**
 * Advances a progression state object in place after a round settles for
 * the given strategy key. Call this once, right after settling the round
 * that the strategy's suggested wager was placed on.
 */
function advanceProgression(progression, strategyKey, roundResultForBet) {
  const isFib = strategyKey === 'fibonacciBanker';
  if (roundResultForBet === 'win') {
    progression.winStreak++;
    if (isFib) progression.fibIndex = Math.max(0, progression.fibIndex - 2);
  } else if (roundResultForBet === 'lose') {
    progression.winStreak = 0;
    if (isFib) progression.fibIndex = Math.min(FIB_SEQUENCE.length - 1, progression.fibIndex + 1);
  }
  // 'push' (a Tie under a Player/Banker bet) leaves progression unchanged.
  progression.lastResult = roundResultForBet;
}

/**
 * Runs rounds automatically on a timer, useful for training pattern
 * recognition (bead/big road reading) without manually placing chips each
 * time. onTick is called with no arguments each tick and is responsible
 * for placing a bet and dealing.
 */
class AutoPlayBot {
  constructor(onTick) {
    this.onTick = onTick;
    this.running = false;
    this.speedMs = 900;
    this.timer = null;
  }

  start(speedMs) {
    if (this.running) return;
    if (speedMs) this.speedMs = speedMs;
    this.running = true;
    ErrorLogger.info('AutoPlay started', { speedMs: this.speedMs });
    this.tick();
  }

  tick() {
    if (!this.running) return;
    try {
      this.onTick();
    } catch (err) {
      ErrorLogger.error('AutoPlay tick failed, stopping', { message: err.message });
      this.stop();
      return;
    }
    this.timer = setTimeout(() => this.tick(), this.speedMs);
  }

  stop() {
    this.running = false;
    clearTimeout(this.timer);
    ErrorLogger.info('AutoPlay stopped');
  }

  setSpeed(ms) { this.speedMs = ms; }
}
