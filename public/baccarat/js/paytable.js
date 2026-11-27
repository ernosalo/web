/**
 * Paytable — every bettable spot on the felt (main bets + side bets) and
 * how each pays out, in one place. engine.js knows nothing about money;
 * this file is where "what does this hand's result mean for a wager" lives.
 */
const BetSpotsPaytable = {
  player: {
    label: 'Player', payoutLabel: '1:1',
    evaluate: r => r.outcome === 'player' ? { result: 'win', multiplier: 1 }
      : r.outcome === 'tie' ? { result: 'push' } : { result: 'lose' }
  },
  banker: {
    label: 'Banker', payoutLabel: '0.95:1',
    evaluate: r => r.outcome === 'banker' ? { result: 'win', multiplier: 0.95 }
      : r.outcome === 'tie' ? { result: 'push' } : { result: 'lose' }
  },
  tie: {
    label: 'Tie', payoutLabel: '8:1',
    evaluate: r => r.outcome === 'tie' ? { result: 'win', multiplier: 8 } : { result: 'lose' }
  },
  playerPair: {
    label: 'Player Pair', payoutLabel: '11:1',
    evaluate: r => r.playerPair ? { result: 'win', multiplier: 11 } : { result: 'lose' }
  },
  bankerPair: {
    label: 'Banker Pair', payoutLabel: '11:1',
    evaluate: r => r.bankerPair ? { result: 'win', multiplier: 11 } : { result: 'lose' }
  },
  perfectPair: {
    label: 'Perfect Pair', payoutLabel: 'up to 25:1',
    evaluate: r => {
      if (r.playerPerfectPair || r.bankerPerfectPair) return { result: 'win', multiplier: 25 };
      if (r.playerPair || r.bankerPair) return { result: 'win', multiplier: 5 };
      return { result: 'lose' };
    }
  },
  big: {
    label: 'Big', payoutLabel: '0.54:1',
    evaluate: r => (r.totalCards === 5 || r.totalCards === 6) ? { result: 'win', multiplier: 0.54 } : { result: 'lose' }
  },
  small: {
    label: 'Small', payoutLabel: '1.5:1',
    evaluate: r => r.totalCards === 4 ? { result: 'win', multiplier: 1.5 } : { result: 'lose' }
  }
};

const MAIN_BET_KEYS = ['player', 'banker', 'tie'];

/**
 * Settles every spot on a BetSlate against a finished round's result.
 * Returns one entry per spot that had chips on it.
 */
function settleSlate(slate, result) {
  const settled = [];
  Object.keys(slate.spots).forEach(key => {
    const wager = slate.amountAt(key);
    if (wager <= 0) return;
    const def = BetSpotsPaytable[key];
    if (!def) {
      ErrorLogger.warn(`No paytable entry for spot: ${key}`);
      return;
    }
    const outcome = def.evaluate(result);
    let delta = 0;
    if (outcome.result === 'win') delta = Math.round((wager * outcome.multiplier + Number.EPSILON) * 100) / 100;
    else if (outcome.result === 'lose') delta = -wager;
    settled.push({ key, label: def.label, wager, result: outcome.result, delta });
  });
  return settled;
}
