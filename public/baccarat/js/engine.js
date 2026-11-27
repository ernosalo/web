/**
 * Engine — pure baccarat rules and shoe management. No DOM access here;
 * this file should stay portable to any future platform (native app, etc).
 */
const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function cardValue(rank) {
  if (rank === 'A') return 1;
  if (['10', 'J', 'Q', 'K'].includes(rank)) return 0;
  return parseInt(rank, 10);
}

class Shoe {
  constructor(numDecks = 8, rng = Math.random, quiet = false) {
    this.numDecks = numDecks;
    this.rng = rng; this.quiet = quiet; this.serial = 0;
    this.cards = [];
    this.build();
  }

  build() {
    this.serial++;
    this.cards = [];
    for (let d = 0; d < this.numDecks; d++) {
      for (const s of SUITS) {
        for (const r of RANKS) {
          this.cards.push({ suit: s, rank: r });
        }
      }
    }
    this.shuffle();
    // Standard casino practice: burn a number of cards based on the first card's value.
    const burnCount = cardValue(this.cards[0].rank) || 10;
    this.cards.splice(0, burnCount + 1);
    if (!this.quiet) ErrorLogger.info(`Shoe built: ${this.numDecks} decks, burned ${burnCount + 1} cards, ${this.cards.length} remaining`);
  }

  shuffle() {
    for (let i = this.cards.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
    }
  }

  prepareHand() {
    if (this.cards.length < 20) { this.build(); return true; }
    return false;
  }

  draw() {
    return this.cards.pop();
  }

  remaining() { return this.cards.length; }
}

function handTotal(cards) {
  const sum = cards.reduce((t, c) => t + cardValue(c.rank), 0);
  return sum % 10;
}

// Standard Banker third-card draw rule, keyed by Banker's two-card total.
// Value is 'always', 'never', or the set of Player third-card values that trigger a Banker draw.
const BANKER_RULES = {
  0: 'always', 1: 'always', 2: 'always',
  3: [0, 1, 2, 3, 4, 5, 6, 7, 9],
  4: [2, 3, 4, 5, 6, 7],
  5: [4, 5, 6, 7],
  6: [6, 7],
  7: 'never'
};

/**
 * Plays a single round to completion using standard baccarat drawing rules.
 * Returns the full result so the UI/bot layers can react to it.
 */
function playRound(shoe) {
  try {
    const newShoe = shoe.prepareHand ? shoe.prepareHand() : false;
    const player = [shoe.draw()];
    const banker = [shoe.draw()];
    player.push(shoe.draw());
    banker.push(shoe.draw());
    let playerThird = null;

    const playerNatural = handTotal(player) >= 8;
    const bankerNatural = handTotal(banker) >= 8;

    if (!playerNatural && !bankerNatural) {
      if (handTotal(player) <= 5) {
        playerThird = shoe.draw();
        player.push(playerThird);
      }

      const bTotal = handTotal(banker);
      const rule = BANKER_RULES[bTotal];
      let bankerDraws;
      if (playerThird === null) {
        bankerDraws = bTotal <= 5;
      } else if (rule === 'always') {
        bankerDraws = true;
      } else if (rule === 'never') {
        bankerDraws = false;
      } else {
        bankerDraws = rule.includes(cardValue(playerThird.rank));
      }

      if (bankerDraws) {
        banker.push(shoe.draw());
      }
    }

    const pTotal = handTotal(player);
    const bTotal = handTotal(banker);
    let outcome;
    if (pTotal > bTotal) outcome = 'player';
    else if (bTotal > pTotal) outcome = 'banker';
    else outcome = 'tie';

    const playerPair = player[0].rank === player[1].rank;
    const bankerPair = banker[0].rank === banker[1].rank;

    return {
      player, banker, pTotal, bTotal, outcome,
      playerPair,
      bankerPair,
      playerPerfectPair: playerPair && player[0].suit === player[1].suit,
      bankerPerfectPair: bankerPair && banker[0].suit === banker[1].suit,
      totalCards: player.length + banker.length,
      shoeRemaining: shoe.remaining(), newShoe, shoeNumber: shoe.serial
    };
  } catch (err) {
    ErrorLogger.error('playRound failed', { message: err.message, stack: err.stack });
    throw err;
  }
}
