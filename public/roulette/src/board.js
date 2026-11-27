// ==========================================================================
// Roulette Board Geometry & DOM Renderer
// Authentic Casino Felt with Crisp White Lines and Real Chip Placement
// Real-time table coverage metrics & covered number highlight overlays
// ==========================================================================

import { colorOf, keyFor, COMBO_NAMES, calculateBoardCoverage, getCoveredNumbersForBet } from "./engine.js";

export const CHIP_DENOMS = [1, 2, 5, 10, 25, 100];

export function numberAt(r, c) {
  return r === 0 ? 3 * c + 3 : r === 1 ? 3 * c + 2 : 3 * c + 1;
}

export function buildBoardSpots(wheelType) {
  const colW = 42, rowH = 46, cols = 12, rows = 3;
  const leftOffset = 42, rightColW = 56;
  const numbersW = colW * cols, numbersH = rowH * rows;

  const numberCells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const num = numberAt(r, c);
      numberCells.push({ n: num, x: leftOffset + c * colW, y: r * rowH, w: colW, h: rowH });
    }
  }

  const hSplits = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols - 1; c++) {
      hSplits.push({
        numbers: [numberAt(r, c), numberAt(r, c + 1)],
        x: leftOffset + (c + 1) * colW,
        y: r * rowH + rowH / 2,
      });
    }
  }

  const vSplits = [];
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows - 1; r++) {
      vSplits.push({
        numbers: [numberAt(r, c), numberAt(r + 1, c)],
        x: leftOffset + c * colW + colW / 2,
        y: (r + 1) * rowH,
      });
    }
  }

  const corners = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      corners.push({
        numbers: [numberAt(r, c), numberAt(r, c + 1), numberAt(r + 1, c), numberAt(r + 1, c + 1)],
        x: leftOffset + (c + 1) * colW,
        y: (r + 1) * rowH,
      });
    }
  }

  const streets = [];
  for (let c = 0; c < cols; c++) {
    streets.push({
      numbers: [numberAt(0, c), numberAt(1, c), numberAt(2, c)],
      x: leftOffset + c * colW + colW / 2,
      y: numbersH,
    });
  }

  const sixlines = [];
  for (let c = 0; c < cols - 1; c++) {
    sixlines.push({
      numbers: [...streets[c].numbers, ...streets[c + 1].numbers],
      x: leftOffset + (c + 1) * colW,
      y: numbersH,
    });
  }

  let zeroCells = [], zeroSplits = [], zeroTrios = [], zeroZeroSplit = null, fiveBet = null;
  if (wheelType === "american") {
    zeroCells = [
      { n: 0, x: 0, y: 0, w: leftOffset, h: numbersH / 2 },
      { n: "00", x: 0, y: numbersH / 2, w: leftOffset, h: numbersH / 2 },
    ];
    zeroSplits = [
      { numbers: [0, 3], x: leftOffset, y: rowH * 0.5 },
      { numbers: [0, 2], x: leftOffset, y: rowH * 1.17 },
      { numbers: ["00", 2], x: leftOffset, y: rowH * 1.64 },
      { numbers: ["00", 1], x: leftOffset, y: rowH * 2.5 },
    ];
    zeroZeroSplit = { numbers: [0, "00"], x: leftOffset * 0.5, y: numbersH / 2 };
    fiveBet = { numbers: [0, "00", 1, 2, 3], x: leftOffset, y: numbersH / 2 };
  } else {
    zeroCells = [{ n: 0, x: 0, y: 0, w: leftOffset, h: numbersH }];
    zeroSplits = [
      { numbers: [0, 3], x: leftOffset, y: rowH * 0.5 },
      { numbers: [0, 2], x: leftOffset, y: rowH * 1.5 },
      { numbers: [0, 1], x: leftOffset, y: rowH * 2.5 },
    ];
    zeroTrios = [
      { numbers: [0, 2, 3], x: leftOffset, y: rowH },
      { numbers: [0, 1, 2], x: leftOffset, y: rowH * 2 },
    ];
  }

  return {
    colW, rowH, cols, rows, leftOffset, rightColW, numbersW, numbersH,
    boardW: leftOffset + numbersW + rightColW,
    numberCells, hSplits, vSplits, corners, streets, sixlines,
    zeroCells, zeroSplits, zeroTrios, zeroZeroSplit, fiveBet,
  };
}

// Helper to render an authentic 3D casino chip with amount
function createBoardChip(amount) {
  const chip = document.createElement("div");
  chip.className = "board-placed-chip";

  let chipClass = "chip-10";
  if (amount < 2) chipClass = "chip-1";
  else if (amount < 5) chipClass = "chip-2";
  else if (amount < 10) chipClass = "chip-5";
  else if (amount < 25) chipClass = "chip-10";
  else if (amount < 100) chipClass = "chip-25";
  else chipClass = "chip-100";

  chip.classList.add(chipClass);
  chip.innerText = `$${amount}`;
  return chip;
}

// Match rendered spots by unordered pocket set without changing stored keys.
function boardSpotKey(betType, numbers, straightNumber) {
  return keyFor(betType, Array.isArray(numbers) ? [...numbers].sort() : numbers, straightNumber);
}

export function renderBoard(container, wheelType, activeBets, onPlace, readOnly = false) {
  const g = buildBoardSpots(wheelType);
  const betMap = new Map();
  (activeBets || []).forEach(b => {
    const spotKey = boardSpotKey(b.betType, b.numbers, b.straightNumber);
    const previous = betMap.get(spotKey);
    // Display the combined stake when independent bets share a spot.
    betMap.set(spotKey, previous ? { ...previous, amount: previous.amount + b.amount } : b);
  });

  // Calculate covered numbers and coverage %
  const coverage = calculateBoardCoverage(wheelType, activeBets);
  const coveredSet = new Set(coverage.coveredNumbers);

  container.innerHTML = "";

  const scrollWrap = document.createElement("div");
  scrollWrap.className = "board-scroll-container";

  // Board Coverage Metric Header Banner
  const coverageBar = document.createElement("div");
  coverageBar.className = "board-coverage-banner";
  coverageBar.style.marginBottom = "8px";
  coverageBar.style.padding = "10px 14px";
  coverageBar.style.background = "linear-gradient(135deg, #123a2c 0%, #154634 100%)";
  coverageBar.style.borderRadius = "8px";
  coverageBar.style.border = "1px solid #2a5c47";
  coverageBar.style.boxShadow = "0 2px 8px rgba(0,0,0,0.3)";

  const topRow = document.createElement("div");
  topRow.style.display = "flex";
  topRow.style.justifyContent = "space-between";
  topRow.style.alignItems = "center";
  topRow.style.marginBottom = "6px";
  topRow.style.flexWrap = "wrap";
  topRow.style.gap = "6px";

  const titleSpan = document.createElement("div");
  titleSpan.style.display = "flex";
  titleSpan.style.alignItems = "center";
  titleSpan.style.gap = "6px";
  titleSpan.innerHTML = `
    <span style="color:#d4af37;font-weight:700;font-size:13px;letter-spacing:0.5px;">⚡ TABLE COVERAGE</span>
    <span style="background:rgba(212,175,55,0.2);color:#f0ead6;border:1px solid #d4af37;padding:2px 8px;border-radius:12px;font-size:12px;font-weight:700;">
      ${coverage.coveredCount} / ${coverage.totalPockets} Numbers (${coverage.coveragePct.toFixed(1)}%)
    </span>
  `;

  const metaSpan = document.createElement("div");
  metaSpan.style.fontSize = "11.5px";
  metaSpan.style.color = "#9fc2ae";
  metaSpan.innerText = `Uncovered: ${coverage.uncoveredCount} (${coverage.uncoveredPct.toFixed(1)}%)`;

  topRow.appendChild(titleSpan);
  topRow.appendChild(metaSpan);
  coverageBar.appendChild(topRow);

  // Visual Progress Meter Bar
  const meterTrack = document.createElement("div");
  meterTrack.style.width = "100%";
  meterTrack.style.height = "6px";
  meterTrack.style.background = "rgba(0,0,0,0.4)";
  meterTrack.style.borderRadius = "3px";
  meterTrack.style.overflow = "hidden";
  meterTrack.style.marginBottom = "8px";

  const meterFill = document.createElement("div");
  meterFill.style.width = `${Math.min(100, Math.max(0, coverage.coveragePct))}%`;
  meterFill.style.height = "100%";
  meterFill.style.background = coverage.coveragePct > 75 ? "linear-gradient(90deg, #1e7a4c, #d4af37)" : "linear-gradient(90deg, #2a5c47, #48bb78)";
  meterFill.style.borderRadius = "3px";
  meterFill.style.transition = "width 0.3s ease";
  meterTrack.appendChild(meterFill);
  coverageBar.appendChild(meterTrack);

  // List of Covered Numbers as Mini Chips
  const chipsRow = document.createElement("div");
  chipsRow.style.display = "flex";
  chipsRow.style.flexWrap = "wrap";
  chipsRow.style.gap = "4px";
  chipsRow.style.alignItems = "center";

  const listLabel = document.createElement("span");
  listLabel.style.fontSize = "11px";
  listLabel.style.color = "#9fc2ae";
  listLabel.style.marginRight = "4px";
  listLabel.style.fontWeight = "600";
  listLabel.innerText = "Covered Numbers:";
  chipsRow.appendChild(listLabel);

  if (coverage.coveredNumbers.length === 0) {
    const emptyNotice = document.createElement("span");
    emptyNotice.style.fontSize = "11px";
    emptyNotice.style.color = "rgba(240, 234, 214, 0.5)";
    emptyNotice.style.fontStyle = "italic";
    emptyNotice.innerText = "No bets active on table (0.0% coverage)";
    chipsRow.appendChild(emptyNotice);
  } else {
    coverage.coveredNumbers.forEach(n => {
      const chipBadge = document.createElement("span");
      const col = colorOf(n);
      const bg = col === "red" ? "#b82a24" : col === "black" ? "#1a1a1a" : "#136e40";
      chipBadge.style.background = bg;
      chipBadge.style.color = "#ffffff";
      chipBadge.style.fontSize = "11px";
      chipBadge.style.fontWeight = "700";
      chipBadge.style.padding = "2px 6px";
      chipBadge.style.borderRadius = "4px";
      chipBadge.style.border = "1px solid rgba(255,255,255,0.4)";
      chipBadge.style.display = "inline-flex";
      chipBadge.style.alignItems = "center";
      chipBadge.style.justifyContent = "center";
      chipBadge.innerText = n;
      chipsRow.appendChild(chipBadge);
    });
  }
  coverageBar.appendChild(chipsRow);
  scrollWrap.appendChild(coverageBar);

  // Table Felt Framing
  const tableFelt = document.createElement("div");
  tableFelt.className = "board-felt-surface";

  const boardEl = document.createElement("div");
  boardEl.className = "board-container";
  boardEl.style.width = `${g.boardW}px`;
  boardEl.style.height = `${g.numbersH}px`;

  // Zero Cells
  g.zeroCells.forEach(z => {
    const key = keyFor("straight", null, z.n);
    const bet = betMap.get(key);
    const isCovered = coveredSet.has(z.n);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `board-cell board-cell-zero ${isCovered ? "cell-covered-active" : ""}`;
    btn.style.position = "absolute";
    btn.style.left = `${z.x}px`;
    btn.style.top = `${z.y}px`;
    btn.style.width = `${z.w}px`;
    btn.style.height = `${z.h}px`;
    btn.style.background = isCovered ? "#1b8550" : "#136e40";
    btn.style.color = "#ffffff";
    btn.style.fontFamily = "ui-sans-serif, system-ui, -apple-system, sans-serif";
    btn.style.fontWeight = "700";
    btn.style.fontSize = "16px";
    btn.style.border = isCovered ? "2px solid #d4af37" : "1.5px solid #ffffff";
    btn.style.boxShadow = isCovered ? "inset 0 0 8px rgba(212, 175, 55, 0.4)" : "none";
    btn.style.cursor = readOnly ? "default" : "pointer";
    btn.style.zIndex = "1";
    btn.style.display = "flex";
    btn.style.alignItems = "center";
    btn.style.justifyContent = "center";
    btn.style.padding = "0";

    const labelSpan = document.createElement("span");
    labelSpan.innerText = z.n;
    btn.appendChild(labelSpan);

    if (isCovered && !bet) {
      const dot = document.createElement("span");
      dot.style.position = "absolute";
      dot.style.top = "3px";
      dot.style.right = "3px";
      dot.style.width = "6px";
      dot.style.height = "6px";
      dot.style.borderRadius = "50%";
      dot.style.background = "#d4af37";
      dot.style.boxShadow = "0 0 4px #d4af37";
      btn.appendChild(dot);
    }

    if (bet) {
      const chip = createBoardChip(bet.amount);
      btn.appendChild(chip);
    }

    if (!readOnly && onPlace) {
      btn.onclick = () => onPlace({ betType: "straight", straightNumber: z.n, numbers: null, key });
    }
    boardEl.appendChild(btn);
  });

  // Number Cells 1..36
  g.numberCells.forEach(cell => {
    const key = keyFor("straight", null, cell.n);
    const bet = betMap.get(key);
    const isRed = colorOf(cell.n) === "red";
    const isCovered = coveredSet.has(cell.n);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `board-cell board-cell-num ${isRed ? "cell-red" : "cell-black"} ${isCovered ? "cell-covered-active" : ""}`;
    btn.style.position = "absolute";
    btn.style.left = `${cell.x}px`;
    btn.style.top = `${cell.y}px`;
    btn.style.width = `${cell.w}px`;
    btn.style.height = `${cell.h}px`;
    btn.style.background = isRed ? (isCovered ? "#cf302a" : "#b82a24") : (isCovered ? "#242927" : "#141716");
    btn.style.color = "#ffffff";
    btn.style.fontFamily = "ui-sans-serif, system-ui, -apple-system, sans-serif";
    btn.style.fontWeight = "700";
    btn.style.fontSize = "15px";
    btn.style.border = isCovered ? "2px solid #d4af37" : "1.5px solid #ffffff";
    btn.style.boxShadow = isCovered ? "inset 0 0 8px rgba(212, 175, 55, 0.45)" : "none";
    btn.style.cursor = readOnly ? "default" : "pointer";
    btn.style.zIndex = "1";
    btn.style.display = "flex";
    btn.style.alignItems = "center";
    btn.style.justifyContent = "center";
    btn.style.padding = "0";

    const numSpan = document.createElement("span");
    numSpan.innerText = cell.n;
    btn.appendChild(numSpan);

    if (isCovered && !bet) {
      const dot = document.createElement("span");
      dot.style.position = "absolute";
      dot.style.top = "3px";
      dot.style.right = "3px";
      dot.style.width = "6px";
      dot.style.height = "6px";
      dot.style.borderRadius = "50%";
      dot.style.background = "#d4af37";
      dot.style.boxShadow = "0 0 4px #d4af37";
      btn.appendChild(dot);
    }

    if (bet) {
      const chip = createBoardChip(bet.amount);
      btn.appendChild(chip);
    }

    if (!readOnly && onPlace) {
      btn.onclick = () => onPlace({ betType: "straight", straightNumber: cell.n, numbers: null, key });
    }
    boardEl.appendChild(btn);
  });

  // Columns on right (2 to 1)
  const rightLabels = [
    { label: "2 to 1", betType: "col3", y: 0 },
    { label: "2 to 1", betType: "col2", y: g.rowH },
    { label: "2 to 1", betType: "col1", y: g.rowH * 2 },
  ];
  rightLabels.forEach(rl => {
    const bet = betMap.get(rl.betType);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "board-cell board-cell-col";
    btn.style.position = "absolute";
    btn.style.left = `${g.leftOffset + g.numbersW}px`;
    btn.style.top = `${rl.y}px`;
    btn.style.width = `${g.rightColW}px`;
    btn.style.height = `${g.rowH}px`;
    btn.style.background = "#0c3b28";
    btn.style.color = "#ffffff";
    btn.style.fontFamily = "ui-sans-serif, system-ui, -apple-system, sans-serif";
    btn.style.fontSize = "12px";
    btn.style.fontWeight = "700";
    btn.style.border = "1.5px solid #ffffff";
    btn.style.cursor = readOnly ? "default" : "pointer";
    btn.style.zIndex = "1";
    btn.style.display = "flex";
    btn.style.alignItems = "center";
    btn.style.justifyContent = "center";
    btn.style.padding = "0";

    const labelSpan = document.createElement("span");
    labelSpan.innerText = rl.label;
    btn.appendChild(labelSpan);

    if (bet) {
      const chip = createBoardChip(bet.amount);
      btn.appendChild(chip);
    }

    if (!readOnly && onPlace) {
      btn.onclick = () => onPlace({ betType: rl.betType, numbers: null, straightNumber: null, key: rl.betType });
    }
    boardEl.appendChild(btn);
  });

  // Transparent Interactive Hotspots for Splits, Corners, Streets, Sixlines, Trios, Five
  function createLineSpot(betType, numbers, x, y, w, h) {
    const key = keyFor(betType, numbers, null);
    const bet = betMap.get(boardSpotKey(betType, numbers, null));

    const spotEl = document.createElement("div");
    spotEl.className = "board-line-spot";
    spotEl.style.position = "absolute";
    spotEl.style.left = `${x}px`;
    spotEl.style.top = `${y}px`;
    spotEl.style.width = `${w}px`;
    spotEl.style.height = `${h}px`;
    spotEl.style.transform = "translate(-50%, -50%)";
    spotEl.style.zIndex = bet ? "25" : "15";
    spotEl.style.cursor = readOnly ? "default" : "pointer";
    spotEl.title = `${COMBO_NAMES[betType]} ${numbers.join("/")}${bet ? ` — $${bet.amount}` : ""}`;

    if (bet) {
      const chip = createBoardChip(bet.amount);
      spotEl.appendChild(chip);
    }

    if (!readOnly && onPlace) {
      spotEl.onclick = () => onPlace({ betType, numbers, straightNumber: null, key });
    }
    boardEl.appendChild(spotEl);
  }

  // Splits, Corners, Streets & Lines Hotspots
  g.hSplits.forEach(s => createLineSpot("split", s.numbers, s.x, s.y, 22, 34));
  g.vSplits.forEach(s => createLineSpot("split", s.numbers, s.x, s.y, 34, 22));
  g.zeroSplits.forEach(s => createLineSpot("split", s.numbers, s.x, s.y, 22, 30));
  if (g.zeroZeroSplit) createLineSpot("split", g.zeroZeroSplit.numbers, g.zeroZeroSplit.x, g.zeroZeroSplit.y, 24, 24);
  g.zeroTrios.forEach(s => createLineSpot("trio", s.numbers, s.x, s.y, 24, 24));
  if (g.fiveBet) createLineSpot("five", g.fiveBet.numbers, g.fiveBet.x, g.fiveBet.y, 26, 26);
  g.corners.forEach(s => createLineSpot("corner", s.numbers, s.x, s.y, 26, 26));
  g.streets.forEach(s => createLineSpot("street", s.numbers, s.x, s.y, 34, 22));
  g.sixlines.forEach(s => createLineSpot("sixline", s.numbers, s.x, s.y, 24, 22));

  tableFelt.appendChild(boardEl);

  // Dozens Row (1st 12, 2nd 12, 3rd 12)
  const dozensRow = document.createElement("div");
  dozensRow.style.display = "grid";
  dozensRow.style.gridTemplateColumns = "repeat(3, 1fr)";
  dozensRow.style.width = `${g.numbersW}px`;
  dozensRow.style.marginLeft = `${g.leftOffset}px`;
  dozensRow.style.marginTop = "0px";

  const dozens = [
    { label: "1st 12", betType: "dozen1" },
    { label: "2nd 12", betType: "dozen2" },
    { label: "3rd 12", betType: "dozen3" },
  ];
  dozens.forEach(d => {
    const bet = betMap.get(d.betType);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "board-cell board-cell-dozen";
    btn.style.height = "38px";
    btn.style.background = "#0c3b28";
    btn.style.color = "#ffffff";
    btn.style.fontFamily = "ui-sans-serif, system-ui, -apple-system, sans-serif";
    btn.style.fontSize = "13px";
    btn.style.fontWeight = "700";
    btn.style.border = "1.5px solid #ffffff";
    btn.style.cursor = readOnly ? "default" : "pointer";
    btn.style.position = "relative";
    btn.style.display = "flex";
    btn.style.alignItems = "center";
    btn.style.justifyContent = "center";
    btn.style.padding = "0";

    const labelSpan = document.createElement("span");
    labelSpan.innerText = d.label;
    btn.appendChild(labelSpan);

    if (bet) {
      const chip = createBoardChip(bet.amount);
      btn.appendChild(chip);
    }

    if (!readOnly && onPlace) {
      btn.onclick = () => onPlace({ betType: d.betType, numbers: null, straightNumber: null, key: d.betType });
    }
    dozensRow.appendChild(btn);
  });
  tableFelt.appendChild(dozensRow);

  // Outside Even-Money Row (1-18, Even, Red, Black, Odd, 19-36)
  const outsideRow = document.createElement("div");
  outsideRow.style.display = "grid";
  outsideRow.style.gridTemplateColumns = "repeat(6, 1fr)";
  outsideRow.style.width = `${g.numbersW}px`;
  outsideRow.style.marginLeft = `${g.leftOffset}px`;
  outsideRow.style.marginTop = "0px";

  const outsideBets = [
    { betType: "low", label: "1 to 18" },
    { betType: "even", label: "EVEN" },
    { betType: "red", label: "RED", isRed: true },
    { betType: "black", label: "BLACK", isBlack: true },
    { betType: "odd", label: "ODD" },
    { betType: "high", label: "19 to 36" }
  ];

  outsideBets.forEach(ob => {
    const bet = betMap.get(ob.betType);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "board-cell board-cell-outside";
    btn.style.height = "38px";
    btn.style.background = ob.isRed ? "#b82a24" : ob.isBlack ? "#141716" : "#0c3b28";
    btn.style.color = "#ffffff";
    btn.style.fontFamily = "ui-sans-serif, system-ui, -apple-system, sans-serif";
    btn.style.fontSize = "12px";
    btn.style.fontWeight = "700";
    btn.style.border = "1.5px solid #ffffff";
    btn.style.cursor = readOnly ? "default" : "pointer";
    btn.style.position = "relative";
    btn.style.display = "flex";
    btn.style.alignItems = "center";
    btn.style.justifyContent = "center";
    btn.style.padding = "0";

    const labelSpan = document.createElement("span");
    if (ob.isRed) {
      labelSpan.innerHTML = `<span style="color:#ffffff;font-size:14px;margin-right:3px;">♦</span>RED`;
    } else if (ob.isBlack) {
      labelSpan.innerHTML = `<span style="color:#ffffff;font-size:14px;margin-right:3px;">♦</span>BLACK`;
    } else {
      labelSpan.innerText = ob.label;
    }
    btn.appendChild(labelSpan);

    if (bet) {
      const chip = createBoardChip(bet.amount);
      btn.appendChild(chip);
    }

    if (!readOnly && onPlace) {
      btn.onclick = () => onPlace({ betType: ob.betType, numbers: null, straightNumber: null, key: ob.betType });
    }
    outsideRow.appendChild(btn);
  });

  tableFelt.appendChild(outsideRow);
  scrollWrap.appendChild(tableFelt);
  container.appendChild(scrollWrap);
}
