/**
 * Boards — turns round history into the grid data real baccarat "pattern
 * boards" use. Pure data transforms, no DOM; ui.js renders whatever these
 * return. Two boards are implemented faithfully: Bead Road (simple
 * sequential fill) and Big Road (streaks grouped into columns, ties as a
 * mark on the last cell). Derived boards (Big Eye Boy, Small Road,
 * Cockroach Road) are NOT implemented yet — their column-comparison rules
 * are intricate enough that a subtly wrong implementation would actively
 * mis-teach board reading, so they're deferred rather than shipped guessed.
 */
const BOARD_ROWS = 6;

/** Bead Road: one mark per hand in dealing order, top-to-bottom then next column. */
function buildBeadRoad(history) {
  const columns = [];
  history.forEach((r, idx) => {
    const colIdx = Math.floor(idx / BOARD_ROWS);
    if (!columns[colIdx]) columns[colIdx] = [];
    columns[colIdx].push({ outcome: r.outcome });
  });
  return columns;
}

/**
 * Big Road: a new column starts only when the Banker/Player outcome changes;
 * repeats of the same side stack downward in the same column. A Tie doesn't
 * start or break a column — it's marked on whichever cell was most recently
 * placed (with a count, in the rare case of consecutive ties). Note: real
 * casino boards shift overflowing columns sideways ("dragon tail") past 6
 * rows; this version simply lets a column grow taller instead, since getting
 * the tail-shift rule wrong would misgroup streaks.
 */
function buildBigRoad(history) {
  const columns = [];
  let currentCol = null;
  let lastSide = null;

  history.forEach(r => {
    if (r.outcome === 'tie') {
      if (currentCol && currentCol.length) {
        const cell = currentCol[currentCol.length - 1];
        cell.ties = (cell.ties || 0) + 1;
      } else {
        columns.push([{ outcome: 'tie', standalone: true, ties: 1 }]);
      }
      return;
    }
    if (!currentCol || lastSide !== r.outcome) {
      currentCol = [];
      columns.push(currentCol);
    }
    currentCol.push({ outcome: r.outcome, ties: 0 });
    lastSide = r.outcome;
  });
  return columns;
}
