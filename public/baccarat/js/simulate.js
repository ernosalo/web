/**
 * Simulate — runs many rounds instantly against a fresh, throwaway shoe to
 * build up a larger statistical sample than manual play alone could reach
 * in a reasonable time. Feeds results into StatsStore (so overall win-rate
 * percentages converge on the true odds faster) without touching the
 * live game's bankroll, shoe, or felt — nothing on screen changes, only
 * the Stats panel's numbers.
 */
function runSimulation(numRounds, strategyKey) {
  const strategy = AutoStrategies[strategyKey] || AutoStrategies.alwaysBanker;
  const shoe = new Shoe(8, Math.random, true);
  let localHistory = [];
  let completed=0;
  const startedAt = (typeof performance !== 'undefined' ? performance.now() : Date.now());

  try {
    for (let i = 0; i < numRounds; i++) {
      if(shoe.prepareHand()) localHistory=[];
      const side = strategy.pickSide(localHistory);
      const slate = new BetSlate();
      slate.place(side, 1); // nominal 1-unit wager — only used to judge win/lose, not real money
      const result = playRound(shoe);
      const settled = settleSlate(slate, result);
      StatsStore.recordRound(result, settled);
      localHistory.push(result); completed++;
    }
  } catch (err) {
    ErrorLogger.error('Simulation stopped early', { message: err.message, completedRounds: completed });
    return { numRounds: completed, elapsedMs: 0, errored: true };
  }

  const elapsedMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt;
  ErrorLogger.info(`Simulation complete: ${numRounds} rounds`, { strategyKey, elapsedMs: Math.round(elapsedMs) });
  return { numRounds, elapsedMs };
}
