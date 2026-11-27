/**
 * Chips — casino-style chip denominations and a BetSlate that tracks
 * which chips are stacked on which felt spot. Pure state/logic, no DOM;
 * ui.js renders whatever a BetSlate currently holds.
 */
const CHIP_DENOMINATIONS = [
  { value: 5, color: '#d64541', label: '5' },
  { value: 25, color: '#1e7d46', label: '25' },
  { value: 100, color: '#181818', label: '100' },
  { value: 500, color: '#6c3483', label: '500' },
  { value: 1000, color: '#d4af37', label: '1K' }
];

const BET_SPOT_KEYS = ['player', 'tie', 'banker', 'playerPair', 'bankerPair', 'perfectPair', 'big', 'small'];

class BetSlate {
  constructor() {
    this.spots = {};
    BET_SPOT_KEYS.forEach(k => { this.spots[k] = []; });
    this.placementLog = [];
  }

  amountAt(spot) {
    return (this.spots[spot] || []).reduce((a, b) => a + b, 0);
  }

  total() {
    return BET_SPOT_KEYS.reduce((sum, k) => sum + this.amountAt(k), 0);
  }

  place(spot, value) {
    if (!this.spots[spot]) {
      ErrorLogger.warn(`Unknown bet spot: ${spot}`);
      return false;
    }
    this.spots[spot].push(value);
    this.placementLog.push({ spot, value });
    return true;
  }

  undoLast() {
    const last = this.placementLog.pop();
    if (!last) return false;
    const arr = this.spots[last.spot];
    const idx = arr.lastIndexOf(last.value);
    if (idx !== -1) arr.splice(idx, 1);
    return true;
  }

  clear() {
    BET_SPOT_KEYS.forEach(k => { this.spots[k] = []; });
    this.placementLog = [];
  }

  isEmpty() { return this.total() === 0; }
}
