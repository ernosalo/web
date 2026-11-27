/**
 * Guide — real-time tips generated from the live game state, plus static
 * reference content for the Guide panel. Pure logic/data here; ui.js does
 * the actual rendering. Kept deliberately honest: no claim that reading
 * patterns or counting changes the house edge, since it doesn't.
 */
function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

/**
 * Produces one short, contextual line about the hand that just finished —
 * shown automatically, no tapping required.
 */
function generateTip(history, shoe) {
  if (!history.length) {
    return '🎲 Place chips on the felt, then hit Deal to get started.';
  }
  const last = history[history.length - 1];

  if (last.outcome === 'tie') {
    return '🟨 Tie! Player/Banker bets push (stake returned) — only Tie and any live side bets get settled.';
  }
  if (last.playerPair || last.bankerPair) {
    const which = last.playerPair && last.bankerPair ? 'Both hands' : (last.playerPair ? 'Player' : 'Banker');
    return `👯 ${which} paired up this hand — a Pair side bet on that hand would've paid 11:1.`;
  }

  // Streak / chop reads use only non-tie outcomes, since a tie doesn't break
  // a Banker/Player streak the way bead-road readers track it.
  const nonTie = history.filter(r => r.outcome !== 'tie').map(r => r.outcome);
  const recent = nonTie.slice(-6);
  let streak = 1;
  for (let i = recent.length - 1; i > 0; i--) {
    if (recent[i] === recent[i - 1]) streak++; else break;
  }
  if (streak >= 3) {
    return `🐉 ${capitalize(last.outcome)} has won ${streak} in a row — a streak like this is called a "Dragon." History doesn't change next hand's odds, but it's worth noticing.`;
  }
  if (recent.length >= 4) {
    const last4 = recent.slice(-4);
    const isChop = last4.every((v, i) => i === 0 || v !== last4[i - 1]);
    if (isChop) {
      return '🏓 Player and Banker have been alternating — this pattern is called a "chop."';
    }
  }

  const totalCards = shoe.numDecks * 52;
  const penetration = Math.round((1 - shoe.remaining() / totalCards) * 100);
  return `🃏 Shoe is ${penetration}% dealt (${shoe.remaining()} cards left) — check the Guide panel's live tally to practice tracking ranks.`;
}

/** Counts remaining cards in the shoe by rank, for the Guide panel's live tally. */
function tallyShoe(shoe) {
  const tally = {};
  RANKS.forEach(r => { tally[r] = 0; });
  shoe.cards.forEach(c => { tally[c.rank]++; });
  return tally;
}

const GuideContent = {
  disclaimer: 'This is a practice trainer — no real money is involved. Baccarat outcomes are independent each hand: no pattern, streak, or count changes the odds of the next card.',
  boards: [
    {
      title: 'The Bead Road',
      body: 'The strip above the felt is a simplified bead road: one mark per hand, in order — red for Banker, blue for Player, green for Tie. Real casino floors also show a "Big Road" (a grid that groups streaks into columns) and derived boards like Big Eye Boy; those are on the roadmap for a future update.'
    },
    {
      title: 'Streaks ("Dragons")',
      body: 'When one side wins several hands in a row, bead-road readers call it a Dragon. Streaks are real to watch for, but each new hand is dealt from the same shoe independent of what came before — a long streak doesn\u2019t make the next hand more or less likely to continue it.'
    },
    {
      title: 'Choppy Patterns',
      body: 'When Player and Banker alternate hand after hand, that\u2019s called a "chop." Some players bet against the last winner during a chop and switch back once it breaks — it\u2019s a read on recent history, not a change in the actual odds.'
    }
  ],
  strategies: [
    {
      title: 'Flat Betting',
      body: 'The same bet size every hand, regardless of outcome. Simplest way to manage a bankroll, and the baseline most other systems are compared against.'
    },
    {
      title: 'Follow the Shoe',
      body: 'Bet whichever side is currently on a streak, and switch the moment it breaks. Try it against the "Follow Last" autoplay strategy to see how it performs over many hands.'
    },
    {
      title: 'Chop Chasing',
      body: 'Bet against the last winner once you notice alternating results. The "Chop Chaser" autoplay strategy plays this exact idea so you can watch it run.'
    },
    {
      title: 'Progressive Systems (Martingale, etc.)',
      body: 'Doubling (or otherwise increasing) your bet after a loss to try to recover it on the next win. These can look good over a short run, but a long streak against you can wipe out a bankroll fast, and table limits cap how long you can keep doubling. None of these systems change the underlying house edge (about 1.06% on Banker, 1.24% on Player) — they only change how your bankroll swings while you play.'
    }
  ],
  cardCounting: [
    {
      title: 'Why Baccarat Counting Is Weak',
      body: 'Unlike blackjack, neither Player nor Banker ever chooses whether to draw a third card — the rules are completely fixed. So counting can\u2019t change any decision; at best it can nudge you toward slightly better odds on which side to bet, and the effect is tiny.'
    },
    {
      title: 'What Actually Shifts the Edge',
      body: 'As certain ranks run low in the shoe, the small edge between Player and Banker shifts by fractions of a percent — for example, a shoe low on 8s and 9s tends to favor Banker slightly more. These shifts are small and constantly moving, which is why serious baccarat counting needs a large bet spread and near-perfect tracking to matter at all.'
    },
    {
      title: 'Practicing With the Shoe Tally',
      body: 'The live tally below shows exactly how many of each rank remain in the shoe right now. Before worrying about betting implications, the foundational skill is just noticing — glance at it between hands and see how quickly you can spot which ranks are running low.'
    }
  ]
};
