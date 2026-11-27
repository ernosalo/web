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

/** Six-row road with collision-aware horizontal tails. */
function buildBigRoad(history) {
  const grid = []; let col = 0, row = 0, start = -1, last = null, tail = false, pending = 0;
  const at = (x,y) => grid[x]?.[y];
  const put = (x,y,v) => { if (!grid[x]) grid[x] = []; grid[x][y] = v; };
  for (const r of history) {
    if (r.outcome === 'tie') { if (last) at(col,row).ties++; else pending++; continue; }
    if (r.outcome !== last) { start++; while(at(start,0)) start++; col=start; row=0; tail=false; }
    else if (!tail && row < BOARD_ROWS-1 && !at(col,row+1)) row++;
    else { tail=true; do { col++; } while(at(col,row)); }
    put(col,row,{outcome:r.outcome,ties:pending}); pending=0; last=r.outcome;
  }
  if (!last && pending) put(0,0,{outcome:'tie',standalone:true,ties:pending});
  return Array.from(grid, c => Array.from({length:BOARD_ROWS},(_,i)=>c?.[i]||null));
}
