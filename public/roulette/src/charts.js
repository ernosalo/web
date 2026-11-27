// ==========================================================================
// Advanced Trajectory & Distribution Charting Engine
// Percentile Corridors (P10-P90 & P25-P75), Multi-Strategy Overlay,
// Interactive Layer Controls, and Rich Crosshair HUD
// ==========================================================================

export const STRATEGY_COLORS = [
  "#d4af37", // Gold
  "#4fa3e3", // Sky Blue
  "#e3644f", // Coral Red
  "#2ecc71", // Emerald Green
  "#9b59b6", // Amethyst Purple
  "#f39c12", // Amber Orange
  "#1abc9c", // Teal
  "#e84393", // Bright Pink
  "#f1c40f", // Lemon Yellow
  "#38bdf8", // Light Cyan
  "#fb7185", // Rose
  "#a78bfa", // Violet
  "#34d399", // Mint Green
  "#fb923c", // Light Orange
  "#2dd4bf", // Bright Turquoise
  "#818cf8", // Indigo
  "#f43f5e", // Crimson
  "#c084fc", // Lavender
  "#6ee7b7", // Spring Green
  "#fcd34d", // Soft Amber
  "#60a5fa", // Cornflower
  "#f472b6", // Magenta
  "#4ade80", // Neon Green
  "#e2e8f0"  // Platinum
];

// --------------------------------------------------------------------------
// Advanced Single-Strategy Trajectory Chart with Percentile Corridors & Zoom
// --------------------------------------------------------------------------
export function renderTrajectoryChart(container, chartData, sampleCount, startingBankroll) {
  container.innerHTML = "";
  if (!chartData || chartData.length === 0) return;

  const width = 640;
  const height = 270;
  const padLeft = 62;
  const padRight = 20;
  const padTop = 24;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const totalMaxSpin = chartData[chartData.length - 1].spin || 1;
  const minAllowedSpan = Math.max(3, Math.floor(totalMaxSpin * 0.05));

  // Zoom Window State
  let zoomMinSpin = 0;
  let zoomMaxSpin = totalMaxSpin;

  // Chart layer toggle states
  const chartLayers = {
    bands80: true,   // P10 - P90
    bands50: true,   // P25 - P75
    avgLine: true,   // Mean
    medianLine: true,// Median
    samples: true,   // Individual paths
    baseline: true   // Starting bankroll
  };

  const wrap = document.createElement("div");
  wrap.className = "chart-container advanced-trajectory-wrap";

  // Top Controls Toolbar (Layer Toggles & Zoom/Pan Tools)
  const controlsBar = document.createElement("div");
  controlsBar.className = "chart-layer-controls";
  controlsBar.style.display = "flex";
  controlsBar.style.flexDirection = "column";
  controlsBar.style.gap = "6px";
  controlsBar.style.marginBottom = "8px";
  controlsBar.style.background = "rgba(13, 43, 33, 0.9)";
  controlsBar.style.padding = "6px 8px";
  controlsBar.style.borderRadius = "6px";
  controlsBar.style.border = "1px solid var(--felt-border)";

  const topRow = document.createElement("div");
  topRow.style.display = "flex";
  topRow.style.justifyContent = "space-between";
  topRow.style.alignItems = "center";
  topRow.style.flexWrap = "wrap";
  topRow.style.gap = "6px";

  const togglesRow = document.createElement("div");
  togglesRow.style.display = "flex";
  togglesRow.style.flexWrap = "wrap";
  togglesRow.style.gap = "4px";

  const btnDefs = [
    { key: "bands80", label: "80% Corridor (P10-P90)", color: "rgba(212,175,55,0.3)" },
    { key: "bands50", label: "50% Corridor (P25-P75)", color: "rgba(212,175,55,0.5)" },
    { key: "avgLine", label: "Mean (Avg)", color: "#d4af37" },
    { key: "medianLine", label: "Median (P50)", color: "#34d399" },
    { key: "samples", label: "Sample Runs", color: "#9fc2ae" },
    { key: "baseline", label: "Start Line", color: "#64748b" }
  ];

  function updateToggleButtons() {
    togglesRow.innerHTML = "";
    btnDefs.forEach(b => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `btn-small chart-layer-btn ${chartLayers[b.key] ? "active" : ""}`;
      btn.style.fontSize = "10px";
      btn.style.padding = "2px 7px";
      btn.style.borderRadius = "12px";
      btn.style.display = "inline-flex";
      btn.style.alignItems = "center";
      btn.style.gap = "4px";
      btn.style.background = chartLayers[b.key] ? "rgba(212,175,55,0.18)" : "rgba(13,43,33,0.6)";
      btn.style.border = `1px solid ${chartLayers[b.key] ? "var(--felt-gold)" : "#2a5c47"}`;
      btn.style.color = chartLayers[b.key] ? "var(--felt-gold)" : "#9fc2ae";
      btn.style.cursor = "pointer";

      btn.innerHTML = `
        <span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:${b.color};"></span>
        <span>${b.label}</span>
      `;
      btn.onclick = () => {
        chartLayers[b.key] = !chartLayers[b.key];
        reDrawSVG();
        updateToggleButtons();
      };
      togglesRow.appendChild(btn);
    });
  }

  // Zoom Controls Bar
  const zoomControlsRow = document.createElement("div");
  zoomControlsRow.className = "chart-zoom-toolbar";
  zoomControlsRow.style.display = "flex";
  zoomControlsRow.style.justifyContent = "space-between";
  zoomControlsRow.style.alignItems = "center";
  zoomControlsRow.style.flexWrap = "wrap";
  zoomControlsRow.style.gap = "6px";
  zoomControlsRow.style.borderTop = "1px solid rgba(42,92,71,0.4)";
  zoomControlsRow.style.paddingTop = "5px";

  function renderZoomToolbar() {
    const isZoomed = zoomMinSpin > 0 || zoomMaxSpin < totalMaxSpin;
    const currentSpan = zoomMaxSpin - zoomMinSpin;
    const zoomRatio = (totalMaxSpin / currentSpan).toFixed(1);

    zoomControlsRow.innerHTML = `
      <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
        <span style="font-size:10px;font-weight:700;color:var(--felt-gold);text-transform:uppercase;">Zoom:</span>
        <button class="chart-zoom-btn" id="single-zoom-in" title="Zoom In (+)">🔍+ Zoom In</button>
        <button class="chart-zoom-btn" id="single-zoom-out" title="Zoom Out (-)">🔍- Zoom Out</button>
        <button class="chart-zoom-btn ${isZoomed ? "active" : ""}" id="single-zoom-reset" title="Reset Zoom to 100%">↺ 100%</button>
        ${isZoomed ? `
          <button class="chart-zoom-btn" id="single-pan-left" title="Pan Left (◀)">◀</button>
          <button class="chart-zoom-btn" id="single-pan-right" title="Pan Right (▶)">▶</button>
        ` : ""}
        <span class="chart-zoom-badge ${isZoomed ? "zoomed" : ""}">
          Spins ${Math.round(zoomMinSpin)}–${Math.round(zoomMaxSpin)} (${zoomRatio}x)
        </span>
      </div>

      <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
        <span style="font-size:9.5px;color:#9fc2ae;">Preset:</span>
        <button class="chart-zoom-btn" data-preset="all">All</button>
        <button class="chart-zoom-btn" data-preset="first-half">0–50%</button>
        <button class="chart-zoom-btn" data-preset="second-half">50–100%</button>
        <button class="chart-zoom-btn" data-preset="last-quarter">Last 25%</button>
        <span class="chart-zoom-hint" style="margin-left:4px;">💡 Scroll wheel or drag box to zoom</span>
      </div>
    `;

    zoomControlsRow.querySelector("#single-zoom-in").onclick = () => zoomStep(1 / 1.5);
    zoomControlsRow.querySelector("#single-zoom-out").onclick = () => zoomStep(1.5);
    zoomControlsRow.querySelector("#single-zoom-reset").onclick = () => resetZoom();

    const panLeftBtn = zoomControlsRow.querySelector("#single-pan-left");
    if (panLeftBtn) panLeftBtn.onclick = () => panStep(-1);
    const panRightBtn = zoomControlsRow.querySelector("#single-pan-right");
    if (panRightBtn) panRightBtn.onclick = () => panStep(1);

    zoomControlsRow.querySelectorAll("[data-preset]").forEach(btn => {
      btn.onclick = () => {
        const p = btn.getAttribute("data-preset");
        if (p === "all") resetZoom();
        else if (p === "first-half") setZoomWindow(0, Math.round(totalMaxSpin * 0.5));
        else if (p === "second-half") setZoomWindow(Math.round(totalMaxSpin * 0.5), totalMaxSpin);
        else if (p === "last-quarter") setZoomWindow(Math.round(totalMaxSpin * 0.75), totalMaxSpin);
      };
    });
  }

  function setZoomWindow(minS, maxS) {
    let newMin = Math.max(0, Math.min(minS, totalMaxSpin - minAllowedSpan));
    let newMax = Math.min(totalMaxSpin, Math.max(maxS, newMin + minAllowedSpan));
    if (newMax - newMin < minAllowedSpan) {
      newMax = Math.min(totalMaxSpin, newMin + minAllowedSpan);
      newMin = Math.max(0, newMax - minAllowedSpan);
    }
    zoomMinSpin = newMin;
    zoomMaxSpin = newMax;
    renderZoomToolbar();
    reDrawSVG();
  }

  function zoomStep(factor, centerSpin = (zoomMinSpin + zoomMaxSpin) / 2) {
    const curSpan = zoomMaxSpin - zoomMinSpin;
    const newSpan = Math.min(totalMaxSpin, Math.max(minAllowedSpan, curSpan * factor));
    const ratio = curSpan > 0 ? (centerSpin - zoomMinSpin) / curSpan : 0.5;
    let newMin = centerSpin - newSpan * ratio;
    let newMax = newMin + newSpan;
    if (newMin < 0) {
      newMin = 0;
      newMax = Math.min(totalMaxSpin, newSpan);
    } else if (newMax > totalMaxSpin) {
      newMax = totalMaxSpin;
      newMin = Math.max(0, totalMaxSpin - newSpan);
    }
    zoomMinSpin = newMin;
    zoomMaxSpin = newMax;
    renderZoomToolbar();
    reDrawSVG();
  }

  function panStep(dir) {
    const curSpan = zoomMaxSpin - zoomMinSpin;
    let step = curSpan * 0.25 * dir;
    if (zoomMinSpin + step < 0) step = -zoomMinSpin;
    if (zoomMaxSpin + step > totalMaxSpin) step = totalMaxSpin - zoomMaxSpin;
    zoomMinSpin += step;
    zoomMaxSpin += step;
    renderZoomToolbar();
    reDrawSVG();
  }

  function resetZoom() {
    zoomMinSpin = 0;
    zoomMaxSpin = totalMaxSpin;
    renderZoomToolbar();
    reDrawSVG();
  }

  updateToggleButtons();
  topRow.appendChild(togglesRow);
  controlsBar.appendChild(topRow);
  controlsBar.appendChild(zoomControlsRow);
  wrap.appendChild(controlsBar);
  renderZoomToolbar();

  const svgWrap = document.createElement("div");
  svgWrap.style.position = "relative";
  svgWrap.style.userSelect = "none";
  wrap.appendChild(svgWrap);

  // Tooltip HUD
  const tooltip = document.createElement("div");
  tooltip.className = "chart-tooltip advanced-chart-tooltip";
  tooltip.style.display = "none";
  tooltip.style.position = "absolute";
  tooltip.style.zIndex = "40";
  tooltip.style.pointerEvents = "none";
  svgWrap.appendChild(tooltip);

  function reDrawSVG() {
    const existingSvg = svgWrap.querySelector("svg");
    if (existingSvg) existingSvg.remove();

    // Dynamically calculate visible Y range within the current zoom window
    const visiblePoints = chartData.filter(d => d.spin >= Math.floor(zoomMinSpin) && d.spin <= Math.ceil(zoomMaxSpin));
    const activeData = visiblePoints.length > 0 ? visiblePoints : chartData;

    let minY = startingBankroll;
    let maxY = startingBankroll;
    activeData.forEach(d => {
      ["avg", "median", "p10", "p25", "p75", "p90", "min", "max"].forEach(k => {
        if (d[k] != null) {
          if (d[k] < minY) minY = d[k];
          if (d[k] > maxY) maxY = d[k];
        }
      });
      for (let s = 0; s < sampleCount; s++) {
        const val = d[`s${s}`];
        if (val != null) {
          if (val < minY) minY = val;
          if (val > maxY) maxY = val;
        }
      }
    });

    const ySpan = Math.max(1, maxY - minY);
    minY = Math.max(0, Math.floor(minY - ySpan * 0.06));
    maxY = Math.ceil(maxY + ySpan * 0.06);

    const activeSpan = Math.max(1, zoomMaxSpin - zoomMinSpin);
    const scaleX = (spin) => padLeft + ((spin - zoomMinSpin) / activeSpan) * plotW;
    const scaleY = (val) => padTop + plotH - ((val - minY) / (maxY - minY)) * plotH;

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.style.width = "100%";
    svg.style.height = "auto";
    svg.style.display = "block";
    svg.style.cursor = "crosshair";

    // SVG Defs (Gradients & Plot Area ClipPath)
    const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
    defs.innerHTML = `
      <clipPath id="singleChartClip">
        <rect x="${padLeft}" y="${padTop}" width="${plotW}" height="${plotH}" />
      </clipPath>
      <linearGradient id="corridor80Grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#d4af37" stop-opacity="0.18" />
        <stop offset="50%" stop-color="#d4af37" stop-opacity="0.08" />
        <stop offset="100%" stop-color="#d4af37" stop-opacity="0.18" />
      </linearGradient>
      <linearGradient id="corridor50Grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#d4af37" stop-opacity="0.32" />
        <stop offset="50%" stop-color="#d4af37" stop-opacity="0.18" />
        <stop offset="100%" stop-color="#d4af37" stop-opacity="0.32" />
      </linearGradient>
    `;
    svg.appendChild(defs);

    // Grid lines & Y Axis ticks
    const yTicksCount = 5;
    for (let i = 0; i <= yTicksCount; i++) {
      const val = minY + (i / yTicksCount) * (maxY - minY);
      const y = scaleY(val);

      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", padLeft);
      line.setAttribute("y1", y);
      line.setAttribute("x2", width - padRight);
      line.setAttribute("y2", y);
      line.setAttribute("stroke", "#2a5c47");
      line.setAttribute("stroke-dasharray", "3 3");
      svg.appendChild(line);

      const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
      text.setAttribute("x", padLeft - 6);
      text.setAttribute("y", y + 3);
      text.setAttribute("fill", "#9fc2ae");
      text.setAttribute("font-size", "10");
      text.setAttribute("font-family", "ui-monospace, monospace");
      text.setAttribute("text-anchor", "end");
      text.textContent = `$${Math.round(val)}`;
      svg.appendChild(text);
    }

    // X Axis ticks
    const xTicksCount = 5;
    for (let i = 0; i <= xTicksCount; i++) {
      const spinVal = Math.round(zoomMinSpin + (i / xTicksCount) * activeSpan);
      const x = scaleX(spinVal);

      const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
      text.setAttribute("x", x);
      text.setAttribute("y", height - 8);
      text.setAttribute("fill", "#9fc2ae");
      text.setAttribute("font-size", "10");
      text.setAttribute("font-family", "ui-monospace, monospace");
      text.setAttribute("text-anchor", "middle");
      text.textContent = `Spin ${spinVal}`;
      svg.appendChild(text);
    }

    // Plot Content Group with ClipPath
    const plotGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
    plotGroup.setAttribute("clip-path", "url(#singleChartClip)");

    // Reference Baseline (Starting Bankroll)
    if (chartLayers.baseline) {
      const refY = scaleY(startingBankroll);
      const refLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
      refLine.setAttribute("x1", padLeft);
      refLine.setAttribute("y1", refY);
      refLine.setAttribute("x2", width - padRight);
      refLine.setAttribute("y2", refY);
      refLine.setAttribute("stroke", "#94a3b8");
      refLine.setAttribute("stroke-dasharray", "4 4");
      refLine.setAttribute("stroke-width", "1.2");
      refLine.setAttribute("opacity", "0.7");
      plotGroup.appendChild(refLine);
    }

    // Outer Corridor: P10 to P90 Area Band (80% Confidence Interval)
    if (chartLayers.bands80 && chartData[0].p10 != null) {
      let areaD = "";
      chartData.forEach((pt, idx) => {
        const x = scaleX(pt.spin);
        const y = scaleY(pt.p90 != null ? pt.p90 : pt.avg);
        areaD += (idx === 0 ? `M${x.toFixed(1)},${y.toFixed(1)}` : ` L${x.toFixed(1)},${y.toFixed(1)}`);
      });
      for (let i = chartData.length - 1; i >= 0; i--) {
        const pt = chartData[i];
        const x = scaleX(pt.spin);
        const y = scaleY(pt.p10 != null ? pt.p10 : pt.avg);
        areaD += ` L${x.toFixed(1)},${y.toFixed(1)}`;
      }
      areaD += " Z";

      const band80Path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      band80Path.setAttribute("d", areaD);
      band80Path.setAttribute("fill", "url(#corridor80Grad)");
      band80Path.setAttribute("stroke", "rgba(212,175,55,0.25)");
      band80Path.setAttribute("stroke-width", "0.8");
      band80Path.setAttribute("stroke-dasharray", "2 2");
      plotGroup.appendChild(band80Path);
    }

    // Inner Corridor: P25 to P75 Area Band (50% Interquartile Range)
    if (chartLayers.bands50 && chartData[0].p25 != null) {
      let areaD50 = "";
      chartData.forEach((pt, idx) => {
        const x = scaleX(pt.spin);
        const y = scaleY(pt.p75 != null ? pt.p75 : pt.avg);
        areaD50 += (idx === 0 ? `M${x.toFixed(1)},${y.toFixed(1)}` : ` L${x.toFixed(1)},${y.toFixed(1)}`);
      });
      for (let i = chartData.length - 1; i >= 0; i--) {
        const pt = chartData[i];
        const x = scaleX(pt.spin);
        const y = scaleY(pt.p25 != null ? pt.p25 : pt.avg);
        areaD50 += ` L${x.toFixed(1)},${y.toFixed(1)}`;
      }
      areaD50 += " Z";

      const band50Path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      band50Path.setAttribute("d", areaD50);
      band50Path.setAttribute("fill", "url(#corridor50Grad)");
      band50Path.setAttribute("stroke", "rgba(212,175,55,0.45)");
      band50Path.setAttribute("stroke-width", "1");
      plotGroup.appendChild(band50Path);
    }

    // Sample trajectories (Individual simulation runs)
    if (chartLayers.samples) {
      for (let s = 0; s < sampleCount; s++) {
        let dStr = "";
        chartData.forEach((pt, idx) => {
          const val = pt[`s${s}`];
          if (val != null) {
            const x = scaleX(pt.spin);
            const y = scaleY(val);
            dStr += (idx === 0 ? `M${x.toFixed(1)},${y.toFixed(1)}` : ` L${x.toFixed(1)},${y.toFixed(1)}`);
          }
        });
        if (dStr) {
          const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
          path.setAttribute("d", dStr);
          path.setAttribute("fill", "none");
          path.setAttribute("stroke", "#9fc2ae");
          path.setAttribute("stroke-width", "0.9");
          path.setAttribute("opacity", "0.3");
          plotGroup.appendChild(path);
        }
      }
    }

    // Median trajectory (Emerald green dashed)
    if (chartLayers.medianLine && chartData[0].median != null) {
      let medDStr = "";
      chartData.forEach((pt, idx) => {
        if (pt.median != null) {
          const x = scaleX(pt.spin);
          const y = scaleY(pt.median);
          medDStr += (idx === 0 ? `M${x.toFixed(1)},${y.toFixed(1)}` : ` L${x.toFixed(1)},${y.toFixed(1)}`);
        }
      });
      if (medDStr) {
        const medPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
        medPath.setAttribute("d", medDStr);
        medPath.setAttribute("fill", "none");
        medPath.setAttribute("stroke", "#34d399");
        medPath.setAttribute("stroke-width", "2");
        medPath.setAttribute("stroke-dasharray", "5 3");
        plotGroup.appendChild(medPath);
      }
    }

    // Average trajectory (Bold gold line)
    if (chartLayers.avgLine) {
      let avgDStr = "";
      chartData.forEach((pt, idx) => {
        if (pt.avg != null) {
          const x = scaleX(pt.spin);
          const y = scaleY(pt.avg);
          avgDStr += (idx === 0 ? `M${x.toFixed(1)},${y.toFixed(1)}` : ` L${x.toFixed(1)},${y.toFixed(1)}`);
        }
      });

      if (avgDStr) {
        const avgPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
        avgPath.setAttribute("d", avgDStr);
        avgPath.setAttribute("fill", "none");
        avgPath.setAttribute("stroke", "#d4af37");
        avgPath.setAttribute("stroke-width", "2.6");
        avgPath.style.filter = "drop-shadow(0 1px 3px rgba(0,0,0,0.5))";
        plotGroup.appendChild(avgPath);
      }
    }

    svg.appendChild(plotGroup);

    // Interactive Crosshair & Cursor Marker Elements
    const crosshair = document.createElementNS("http://www.w3.org/2000/svg", "line");
    crosshair.setAttribute("y1", String(padTop));
    crosshair.setAttribute("y2", String(height - padBottom));
    crosshair.setAttribute("stroke", "#d4af37");
    crosshair.setAttribute("stroke-width", "1.5");
    crosshair.setAttribute("stroke-dasharray", "3 2");
    crosshair.style.display = "none";
    crosshair.style.pointerEvents = "none";
    svg.appendChild(crosshair);

    const avgDot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    avgDot.setAttribute("r", "4.5");
    avgDot.setAttribute("fill", "#d4af37");
    avgDot.setAttribute("stroke", "#ffffff");
    avgDot.setAttribute("stroke-width", "1.5");
    avgDot.style.display = "none";
    avgDot.style.pointerEvents = "none";
    svg.appendChild(avgDot);

    const medDot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    medDot.setAttribute("r", "4");
    medDot.setAttribute("fill", "#34d399");
    medDot.setAttribute("stroke", "#ffffff");
    medDot.setAttribute("stroke-width", "1.5");
    medDot.style.display = "none";
    medDot.style.pointerEvents = "none";
    svg.appendChild(medDot);

    // Brush Selection Highlight Box for Drag-to-Zoom
    const selectionRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    selectionRect.setAttribute("y", String(padTop));
    selectionRect.setAttribute("height", String(plotH));
    selectionRect.setAttribute("fill", "rgba(212, 175, 55, 0.22)");
    selectionRect.setAttribute("stroke", "var(--felt-gold)");
    selectionRect.setAttribute("stroke-width", "1.2");
    selectionRect.setAttribute("stroke-dasharray", "3 2");
    selectionRect.style.display = "none";
    selectionRect.style.pointerEvents = "none";
    svg.appendChild(selectionRect);

    // Mouse Drag State for Box Zoom / Pan
    let isDragging = false;
    let dragStartX = 0;
    let dragStartSpin = 0;

    svg.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return; // only left click
      const rect = svg.getBoundingClientRect();
      const clientX = e.clientX - rect.left;
      const relX = (clientX / rect.width) * width;
      if (relX < padLeft || relX > width - padRight) return;

      isDragging = true;
      dragStartX = relX;
      const spinFrac = (relX - padLeft) / plotW;
      dragStartSpin = zoomMinSpin + spinFrac * activeSpan;
    });

    svg.addEventListener("mousemove", (e) => {
      const rect = svg.getBoundingClientRect();
      const clientX = e.clientX - rect.left;
      const relX = (clientX / rect.width) * width;

      if (isDragging) {
        tooltip.style.display = "none";
        crosshair.style.display = "none";
        avgDot.style.display = "none";
        medDot.style.display = "none";

        const clampedX = Math.max(padLeft, Math.min(width - padRight, relX));
        const boxX = Math.min(dragStartX, clampedX);
        const boxW = Math.abs(clampedX - dragStartX);

        selectionRect.setAttribute("x", String(boxX));
        selectionRect.setAttribute("width", String(boxW));
        selectionRect.style.display = "block";
        return;
      }

      if (relX < padLeft || relX > width - padRight) {
        tooltip.style.display = "none";
        crosshair.style.display = "none";
        avgDot.style.display = "none";
        medDot.style.display = "none";
        return;
      }

      const spinFrac = (relX - padLeft) / plotW;
      const targetSpin = zoomMinSpin + spinFrac * activeSpan;

      let nearest = chartData[0];
      let minDiff = Infinity;
      chartData.forEach(d => {
        const diff = Math.abs(d.spin - targetSpin);
        if (diff < minDiff) { minDiff = diff; nearest = d; }
      });

      if (nearest) {
        const curX = scaleX(nearest.spin);
        crosshair.setAttribute("x1", String(curX));
        crosshair.setAttribute("x2", String(curX));
        crosshair.style.display = "block";

        if (nearest.avg != null) {
          avgDot.setAttribute("cx", String(curX));
          avgDot.setAttribute("cy", String(scaleY(nearest.avg)));
          avgDot.style.display = "block";
        }
        if (nearest.median != null) {
          medDot.setAttribute("cx", String(curX));
          medDot.setAttribute("cy", String(scaleY(nearest.median)));
          medDot.style.display = "block";
        }

        const netAvg = nearest.avg - startingBankroll;
        const netSign = netAvg >= 0 ? `+$${Math.round(netAvg)}` : `-$${Math.round(Math.abs(netAvg))}`;
        const netColor = netAvg >= 0 ? "#4ade80" : "#f87171";

        tooltip.style.display = "block";
        const cursorPct = (curX / width) * 100;
        if (cursorPct < 55) {
          tooltip.style.left = `${cursorPct + 3}%`;
          tooltip.style.transform = "translate(0, -50%)";
        } else {
          tooltip.style.left = `${cursorPct - 3}%`;
          tooltip.style.transform = "translate(-100%, -50%)";
        }
        tooltip.style.top = "50%";

        tooltip.innerHTML = `
          <div style="font-weight:700;color:var(--felt-gold);font-size:11.5px;border-bottom:1px solid rgba(212,175,55,0.3);padding-bottom:3px;margin-bottom:4px;display:flex;justify-content:space-between;align-items:center;">
            <span>Spin #${nearest.spin}</span>
            <span style="color:${netColor};font-size:10.5px;">${netSign}</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 8px;font-size:10px;font-family:ui-monospace, monospace;">
            <div><span style="color:#d4af37;font-weight:700;">● Mean:</span> $${Math.round(nearest.avg)}</div>
            <div><span style="color:#34d399;font-weight:700;">● Median:</span> $${Math.round(nearest.median ?? nearest.avg)}</div>
            ${nearest.p90 != null ? `<div><span style="color:#9fc2ae;">P90 (Top 10%):</span> $${Math.round(nearest.p90)}</div>` : ""}
            ${nearest.p75 != null ? `<div><span style="color:#9fc2ae;">P75 (Upper):</span> $${Math.round(nearest.p75)}</div>` : ""}
            ${nearest.p25 != null ? `<div><span style="color:#9fc2ae;">P25 (Lower):</span> $${Math.round(nearest.p25)}</div>` : ""}
            ${nearest.p10 != null ? `<div><span style="color:#f87171;">P10 (Bottom 10%):</span> $${Math.round(nearest.p10)}</div>` : ""}
          </div>
        `;
      }
    });

    const endDrag = (e) => {
      if (!isDragging) return;
      isDragging = false;
      selectionRect.style.display = "none";

      const rect = svg.getBoundingClientRect();
      const clientX = e.clientX - rect.left;
      const relX = (clientX / rect.width) * width;
      const clampedX = Math.max(padLeft, Math.min(width - padRight, relX));
      const dragEndSpin = zoomMinSpin + ((clampedX - padLeft) / plotW) * activeSpan;

      const dist = Math.abs(clampedX - dragStartX);
      if (dist >= 10) {
        const sMin = Math.min(dragStartSpin, dragEndSpin);
        const sMax = Math.max(dragStartSpin, dragEndSpin);
        setZoomWindow(sMin, sMax);
      }
    };

    svg.addEventListener("mouseup", endDrag);
    window.addEventListener("mouseup", () => {
      if (isDragging) {
        isDragging = false;
        selectionRect.style.display = "none";
      }
    }, { once: true });

    // Wheel Zoom Centered on Mouse Position
    svg.addEventListener("wheel", (e) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      const clientX = e.clientX - rect.left;
      const relX = (clientX / rect.width) * width;
      const spinFrac = Math.max(0, Math.min(1, (relX - padLeft) / plotW));
      const centerSpin = zoomMinSpin + spinFrac * activeSpan;

      const factor = e.deltaY < 0 ? 0.75 : 1.35;
      zoomStep(factor, centerSpin);
    }, { passive: false });

    // Double Click to Reset Zoom
    svg.addEventListener("dblclick", () => {
      resetZoom();
    });

    svg.addEventListener("mouseleave", () => {
      if (!isDragging) {
        tooltip.style.display = "none";
        crosshair.style.display = "none";
        avgDot.style.display = "none";
        medDot.style.display = "none";
      }
    });

    svgWrap.appendChild(svg);
  }

  reDrawSVG();
  container.appendChild(wrap);
}

// --------------------------------------------------------------------------
// Advanced Multi-Strategy Trajectory Overlay Chart
// Interactive Layer Controls, Focus Mode, Shaded Corridors, Zoom/Pan & HUD
// --------------------------------------------------------------------------
export function renderMultiTrajectoryChart(container, strategyResults, startingBankroll) {
  container.innerHTML = "";
  if (!strategyResults || strategyResults.length === 0) return;

  // Compute total maximum spin across all visible datasets
  let totalMaxSpin = 1;
  strategyResults.forEach(strat => {
    (strat.data?.chartData || []).forEach(d => {
      if (d.spin != null && d.spin > totalMaxSpin) totalMaxSpin = d.spin;
    });
  });

  // Chart configuration & layer state
  let metricMode = "avg"; // "avg" ($), "roi" (%), "median" ($)
  let showCorridor = true; // Shaded corridor for focused / top strategy
  let showBaseline = true;
  let focusedStratIndex = null; // When set, isolates that strategy & shows corridor
  let hoveredStratIndex = null;
  let visibleIndices = new Set(strategyResults.map((_, i) => i));

  // Legend sorting, filtering & expansion state
  let legendSort = "roi"; // "roi", "final", "name"
  let legendFilter = "";
  let legendExpanded = strategyResults.length <= 4;

  // Zoom & Pan state
  let zoomMinSpin = 0;
  let zoomMaxSpin = totalMaxSpin;

  const wrap = document.createElement("div");
  wrap.className = "chart-container";
  wrap.style.display = "flex";
  wrap.style.flexDirection = "column";
  wrap.style.gap = "8px";

  // Top Controls Toolbar (Metrics, Corridors, Filters)
  const controlsBar = document.createElement("div");
  controlsBar.className = "chart-layer-controls";
  controlsBar.style.display = "flex";
  controlsBar.style.flexWrap = "wrap";
  controlsBar.style.justifyContent = "space-between";
  controlsBar.style.alignItems = "center";
  controlsBar.style.gap = "6px";
  controlsBar.style.padding = "4px 8px";
  controlsBar.style.background = "rgba(13, 43, 33, 0.9)";
  controlsBar.style.borderRadius = "6px";
  controlsBar.style.border = "1px solid var(--felt-border)";
  wrap.appendChild(controlsBar);

  // Zoom & Navigation Controls Toolbar
  const zoomBar = document.createElement("div");
  zoomBar.className = "chart-zoom-toolbar";
  zoomBar.style.display = "flex";
  zoomBar.style.alignItems = "center";
  zoomBar.style.justifyContent = "space-between";
  zoomBar.style.flexWrap = "wrap";
  zoomBar.style.gap = "6px";
  zoomBar.style.padding = "3px 8px";
  zoomBar.style.background = "rgba(13, 43, 33, 0.75)";
  zoomBar.style.borderRadius = "6px";
  zoomBar.style.border = "1px solid var(--felt-border)";
  wrap.appendChild(zoomBar);

  // Focus Strategy Banner
  const focusBanner = document.createElement("div");
  focusBanner.style.display = "none";
  focusBanner.style.alignItems = "center";
  focusBanner.style.justifyContent = "space-between";
  focusBanner.style.padding = "4px 10px";
  focusBanner.style.borderRadius = "6px";
  focusBanner.style.background = "rgba(212, 175, 55, 0.12)";
  focusBanner.style.border = "1px solid rgba(212, 175, 55, 0.35)";
  focusBanner.style.fontSize = "11px";
  wrap.appendChild(focusBanner);

  // SVG Chart wrapper
  const svgWrap = document.createElement("div");
  svgWrap.style.position = "relative";
  svgWrap.style.width = "100%";
  wrap.appendChild(svgWrap);

  // Strategy Chips Legend Container
  const legendWrap = document.createElement("div");
  legendWrap.style.display = "flex";
  legendWrap.style.flexDirection = "column";
  legendWrap.style.gap = "6px";
  legendWrap.style.padding = "4px 0";
  wrap.appendChild(legendWrap);

  const width = 640;
  const height = 270;
  const padLeft = 62;
  const padRight = 20;
  const padTop = 24;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  function setZoomWindow(minSpin, maxSpin) {
    const minAllowedSpan = Math.max(5, Math.round(totalMaxSpin * 0.02));
    let sMin = Math.max(0, Math.min(totalMaxSpin - minAllowedSpan, minSpin));
    let sMax = Math.min(totalMaxSpin, Math.max(minAllowedSpan, maxSpin));
    if (sMax - sMin < minAllowedSpan) {
      if (sMin + minAllowedSpan <= totalMaxSpin) {
        sMax = sMin + minAllowedSpan;
      } else {
        sMin = Math.max(0, sMax - minAllowedSpan);
      }
    }
    zoomMinSpin = Math.round(sMin);
    zoomMaxSpin = Math.round(sMax);
    renderZoomToolbar();
    reDrawChart();
  }

  function zoomStep(factor, centerSpin = (zoomMinSpin + zoomMaxSpin) / 2) {
    const currentSpan = zoomMaxSpin - zoomMinSpin;
    const newSpan = currentSpan * factor;
    const centerFrac = (centerSpin - zoomMinSpin) / currentSpan;
    const newMin = centerSpin - centerFrac * newSpan;
    const newMax = newMin + newSpan;
    setZoomWindow(newMin, newMax);
  }

  function panStep(direction) {
    const currentSpan = zoomMaxSpin - zoomMinSpin;
    const shift = Math.round(currentSpan * 0.25) * direction;
    let newMin = zoomMinSpin + shift;
    let newMax = zoomMaxSpin + shift;
    if (newMin < 0) {
      newMax += (0 - newMin);
      newMin = 0;
    }
    if (newMax > totalMaxSpin) {
      newMin -= (newMax - totalMaxSpin);
      newMax = totalMaxSpin;
      if (newMin < 0) newMin = 0;
    }
    setZoomWindow(newMin, newMax);
  }

  function resetZoom() {
    setZoomWindow(0, totalMaxSpin);
  }

  function renderZoomToolbar() {
    const isZoomed = zoomMinSpin > 0 || zoomMaxSpin < totalMaxSpin;
    const zoomLevel = ((totalMaxSpin / (zoomMaxSpin - zoomMinSpin || 1))).toFixed(1);

    zoomBar.innerHTML = `
      <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
        <span style="font-size:10px;font-weight:700;color:var(--felt-gold);text-transform:uppercase;">Zoom:</span>
        <button class="chart-zoom-btn" id="multi-zoom-in" title="Zoom In (+)">🔍 + In</button>
        <button class="chart-zoom-btn" id="multi-zoom-out" title="Zoom Out (-)">🔍 - Out</button>
        <button class="chart-zoom-btn ${isZoomed ? "active" : ""}" id="multi-zoom-reset" title="Reset Zoom to 100%">↺ 100%</button>
        <span style="display:inline-block;width:1px;height:12px;background:rgba(212,175,55,0.3);margin:0 2px;"></span>
        <button class="chart-zoom-btn" id="multi-pan-left" title="Pan Left" ${zoomMinSpin <= 0 ? "disabled style='opacity:0.4;cursor:default;'" : ""}>◀ Pan</button>
        <button class="chart-zoom-btn" id="multi-pan-right" title="Pan Right" ${zoomMaxSpin >= totalMaxSpin ? "disabled style='opacity:0.4;cursor:default;'" : ""}>Pan ▶</button>
        <span style="display:inline-block;width:1px;height:12px;background:rgba(212,175,55,0.3);margin:0 2px;"></span>
        <button class="chart-zoom-btn ${!isZoomed ? "active" : ""}" id="multi-zoom-preset-all">All</button>
        <button class="chart-zoom-btn ${zoomMinSpin === 0 && zoomMaxSpin === Math.round(totalMaxSpin * 0.5) ? "active" : ""}" id="multi-zoom-preset-first50">0–50%</button>
        <button class="chart-zoom-btn ${zoomMinSpin === Math.round(totalMaxSpin * 0.5) && zoomMaxSpin === totalMaxSpin ? "active" : ""}" id="multi-zoom-preset-last50">50–100%</button>
        <button class="chart-zoom-btn ${zoomMinSpin === Math.round(totalMaxSpin * 0.75) && zoomMaxSpin === totalMaxSpin ? "active" : ""}" id="multi-zoom-preset-last25">Last 25%</button>
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        <span class="chart-zoom-badge ${isZoomed ? "zoomed" : ""}">
          ${zoomLevel}x · Spins ${zoomMinSpin}–${zoomMaxSpin}
        </span>
        <span class="chart-zoom-hint" style="display:inline-block;">Drag box or wheel to zoom</span>
      </div>
    `;

    zoomBar.querySelector("#multi-zoom-in").onclick = () => zoomStep(0.65);
    zoomBar.querySelector("#multi-zoom-out").onclick = () => zoomStep(1.5);
    zoomBar.querySelector("#multi-zoom-reset").onclick = () => resetZoom();

    const panL = zoomBar.querySelector("#multi-pan-left");
    if (panL && zoomMinSpin > 0) panL.onclick = () => panStep(-1);

    const panR = zoomBar.querySelector("#multi-pan-right");
    if (panR && zoomMaxSpin < totalMaxSpin) panR.onclick = () => panStep(1);

    zoomBar.querySelector("#multi-zoom-preset-all").onclick = () => resetZoom();
    zoomBar.querySelector("#multi-zoom-preset-first50").onclick = () => setZoomWindow(0, Math.round(totalMaxSpin * 0.5));
    zoomBar.querySelector("#multi-zoom-preset-last50").onclick = () => setZoomWindow(Math.round(totalMaxSpin * 0.5), totalMaxSpin);
    zoomBar.querySelector("#multi-zoom-preset-last25").onclick = () => setZoomWindow(Math.round(totalMaxSpin * 0.75), totalMaxSpin);
  }

  function renderControls() {
    controlsBar.innerHTML = `
      <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
        <span style="font-size:10px;font-weight:700;color:var(--felt-gold);text-transform:uppercase;">View:</span>
        <button class="layer-btn ${metricMode === "avg" ? "active" : ""}" data-metric="avg" style="padding:2px 7px;font-size:10px;">Avg Bankroll ($)</button>
        <button class="layer-btn ${metricMode === "roi" ? "active" : ""}" data-metric="roi" style="padding:2px 7px;font-size:10px;">ROI (%)</button>
        <button class="layer-btn ${metricMode === "median" ? "active" : ""}" data-metric="median" style="padding:2px 7px;font-size:10px;">Median (P50)</button>
      </div>

      <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
        <button class="layer-btn ${showCorridor ? "active" : ""}" id="multi-toggle-corridor" style="padding:2px 7px;font-size:10px;">
          ${showCorridor ? "✓ Corridor Shading" : "+ Corridor Shading"}
        </button>
        <button class="layer-btn ${showBaseline ? "active" : ""}" id="multi-toggle-baseline" style="padding:2px 7px;font-size:10px;">
          ${showBaseline ? "✓ Baseline" : "+ Baseline"}
        </button>
        <span style="font-size:10px;color:#9fc2ae;margin-left:4px;">Filter:</span>
        <button class="layer-btn" id="multi-filter-top3" style="padding:2px 6px;font-size:9.5px;">Top 3</button>
        <button class="layer-btn" id="multi-filter-top5" style="padding:2px 6px;font-size:9.5px;">Top 5</button>
        <button class="layer-btn" id="multi-filter-all" style="padding:2px 6px;font-size:9.5px;">All (${strategyResults.length})</button>
      </div>
    `;

    controlsBar.querySelectorAll("[data-metric]").forEach(btn => {
      btn.onclick = () => {
        metricMode = btn.getAttribute("data-metric");
        renderControls();
        reDrawChart();
      };
    });

    const corrBtn = controlsBar.querySelector("#multi-toggle-corridor");
    if (corrBtn) {
      corrBtn.onclick = () => {
        showCorridor = !showCorridor;
        renderControls();
        reDrawChart();
      };
    }

    const baseBtn = controlsBar.querySelector("#multi-toggle-baseline");
    if (baseBtn) {
      baseBtn.onclick = () => {
        showBaseline = !showBaseline;
        renderControls();
        reDrawChart();
      };
    }

    const top3Btn = controlsBar.querySelector("#multi-filter-top3");
    if (top3Btn) {
      top3Btn.onclick = () => {
        const sortedByRoi = [...strategyResults].map((s, i) => ({ ...s, origIdx: i })).sort((a, b) => b.data.roiPct - a.data.roiPct);
        visibleIndices = new Set(sortedByRoi.slice(0, 3).map(s => s.origIdx));
        renderLegend();
        reDrawChart();
      };
    }

    const top5Btn = controlsBar.querySelector("#multi-filter-top5");
    if (top5Btn) {
      top5Btn.onclick = () => {
        const sortedByRoi = [...strategyResults].map((s, i) => ({ ...s, origIdx: i })).sort((a, b) => b.data.roiPct - a.data.roiPct);
        visibleIndices = new Set(sortedByRoi.slice(0, 5).map(s => s.origIdx));
        renderLegend();
        reDrawChart();
      };
    }

    const allBtn = controlsBar.querySelector("#multi-filter-all");
    if (allBtn) {
      allBtn.onclick = () => {
        visibleIndices = new Set(strategyResults.map((_, i) => i));
        renderLegend();
        reDrawChart();
      };
    }
  }

  function renderFocusBanner() {
    if (focusedStratIndex === null || !strategyResults[focusedStratIndex]) {
      focusBanner.style.display = "none";
      return;
    }

    const focused = strategyResults[focusedStratIndex];
    const color = focused.color || STRATEGY_COLORS[focusedStratIndex % STRATEGY_COLORS.length];
    const roiSign = focused.data.roiPct >= 0 ? "+" : "";

    focusBanner.style.display = "flex";
    focusBanner.innerHTML = `
      <div style="display:flex;align-items:center;gap:7px;min-width:0;">
        <span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${color};flex-shrink:0;"></span>
        <span style="font-weight:700;color:var(--felt-gold);">${focused.name}</span>
        <span style="color:#9fc2ae;font-size:10px;font-family:ui-monospace, monospace;">
          (ROI: <strong style="color:${focused.data.roiPct >= 0 ? "#4ade80" : "#f87171"};">${roiSign}${focused.data.roiPct.toFixed(1)}%</strong> · Win: ${(focused.data.profitable / focused.data.total * 100).toFixed(0)}% · DD: $${focused.data.avgMaxDrawdown.toFixed(0)})
        </span>
        <span style="font-size:9.5px;background:rgba(46,204,113,0.15);border:1px solid #2ecc71;color:#2ecc71;padding:1px 5px;border-radius:4px;">
          Corridor Active (P10–P90 & P25–P75)
        </span>
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
        <button class="btn-small btn-unfocus" style="padding:2px 8px;font-size:10px;background:var(--felt-card);color:var(--felt-gold);border-color:var(--felt-gold);">
          ✕ Show All Strategies
        </button>
      </div>
    `;

    focusBanner.querySelector(".btn-unfocus").onclick = () => {
      focusedStratIndex = null;
      renderFocusBanner();
      renderLegend();
      reDrawChart();
    };
  }

  function renderLegend() {
    legendWrap.innerHTML = "";
    const hasMany = strategyResults.length > 4;

    // Build mapped list with original indices
    let items = strategyResults.map((strat, origIdx) => ({
      strat,
      origIdx,
      color: strat.color || STRATEGY_COLORS[origIdx % STRATEGY_COLORS.length],
      roi: strat.data?.roiPct ?? 0,
      avg: strat.data?.avg ?? startingBankroll,
      name: strat.name || `Strategy #${origIdx + 1}`
    }));

    // Sort items
    if (legendSort === "name") {
      items.sort((a, b) => a.name.localeCompare(b.name));
    } else if (legendSort === "final") {
      items.sort((a, b) => b.avg - a.avg);
    } else {
      items.sort((a, b) => b.roi - a.roi);
    }

    // Filter items
    if (legendFilter) {
      const q = legendFilter.toLowerCase();
      items = items.filter(it => it.name.toLowerCase().includes(q));
    }

    if (hasMany) {
      // Legend control header bar
      const legHeader = document.createElement("div");
      legHeader.style.display = "flex";
      legHeader.style.flexDirection = "column";
      legHeader.style.gap = "4px";
      legHeader.style.padding = "4px 8px";
      legHeader.style.background = "rgba(13, 43, 33, 0.75)";
      legHeader.style.borderRadius = "6px";
      legHeader.style.border = "1px solid rgba(42, 92, 71, 0.5)";

      const topPerformer = [...strategyResults].sort((a, b) => b.data.roiPct - a.data.roiPct)[0];

      // Top row: Title/Leader on Left, Batch actions & Expand/Collapse on Right
      const topRow = document.createElement("div");
      topRow.style.display = "flex";
      topRow.style.justifyContent = "space-between";
      topRow.style.alignItems = "center";
      topRow.style.flexWrap = "wrap";
      topRow.style.gap = "6px";

      topRow.innerHTML = `
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span style="font-size:10.5px;font-weight:700;color:var(--felt-gold);">Strategies (${visibleIndices.size}/${strategyResults.length} active)</span>
          ${topPerformer ? `
            <span style="font-size:9.5px;color:#fcd34d;background:rgba(212,175,55,0.15);padding:1px 6px;border-radius:4px;border:1px solid rgba(212,175,55,0.3);font-family:ui-monospace, monospace;">
              👑 Leader: ${topPerformer.name} (${topPerformer.data.roiPct >= 0 ? "+" : ""}${topPerformer.data.roiPct.toFixed(1)}%)
            </span>
          ` : ""}
        </div>
        <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
          <span style="font-size:9.5px;color:#9fc2ae;">Show:</span>
          <button class="layer-btn" id="leg-select-all" style="padding:1px 6px;font-size:9px;">All</button>
          <button class="layer-btn" id="leg-select-top5" style="padding:1px 6px;font-size:9px;">Top 5</button>
          <button class="layer-btn" id="leg-select-none" style="padding:1px 6px;font-size:9px;">None</button>
          <span style="display:inline-block;width:1px;height:12px;background:rgba(212,175,55,0.3);margin:0 2px;"></span>
          <button class="btn-small leg-expand-btn" style="padding:2px 8px;font-size:9.5px;background:var(--felt-card);color:var(--felt-gold);border-color:var(--felt-border-light);">
            ${legendExpanded ? "▲ Top 4" : `📋 View All ${strategyResults.length} (${strategyResults.length - 4} more)`}
          </button>
        </div>
      `;

      topRow.querySelector("#leg-select-all").onclick = () => {
        visibleIndices = new Set(strategyResults.map((_, i) => i));
        focusedStratIndex = null;
        renderFocusBanner();
        renderLegend();
        reDrawChart();
      };

      topRow.querySelector("#leg-select-top5").onclick = () => {
        const sortedIndices = strategyResults
          .map((s, idx) => ({ idx, roi: s.data?.roiPct ?? 0 }))
          .sort((a, b) => b.roi - a.roi)
          .slice(0, 5)
          .map(o => o.idx);
        visibleIndices = new Set(sortedIndices);
        focusedStratIndex = null;
        renderFocusBanner();
        renderLegend();
        reDrawChart();
      };

      topRow.querySelector("#leg-select-none").onclick = () => {
        visibleIndices.clear();
        focusedStratIndex = null;
        renderFocusBanner();
        renderLegend();
        reDrawChart();
      };

      topRow.querySelector(".leg-expand-btn").onclick = () => {
        legendExpanded = !legendExpanded;
        renderLegend();
      };

      legHeader.appendChild(topRow);

      // Expanded row: Search on Left, Sort buttons on Right
      if (legendExpanded) {
        const filterRow = document.createElement("div");
        filterRow.style.display = "flex";
        filterRow.style.justifyContent = "space-between";
        filterRow.style.alignItems = "center";
        filterRow.style.flexWrap = "wrap";
        filterRow.style.gap = "6px";
        filterRow.style.paddingTop = "3px";
        filterRow.style.borderTop = "1px solid rgba(42, 92, 71, 0.35)";

        filterRow.innerHTML = `
          <div style="display:flex;align-items:center;gap:4px;flex:1;min-width:180px;">
            <input type="text" class="small-input leg-search-input" placeholder="🔍 Search strategy names…" style="flex:1;max-width:240px;font-size:9.5px;padding:2px 6px;height:22px;" value="${legendFilter}" />
            ${legendFilter ? `<button class="btn-small leg-search-clear" style="padding:1px 5px;font-size:9px;color:#f87171;">✕</button>` : ""}
          </div>
          <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
            <span style="font-size:9.5px;color:#9fc2ae;">Sort list:</span>
            <button class="layer-btn ${legendSort === "roi" ? "active" : ""}" data-leg-sort="roi" style="padding:1px 6px;font-size:9px;">ROI%</button>
            <button class="layer-btn ${legendSort === "final" ? "active" : ""}" data-leg-sort="final" style="padding:1px 6px;font-size:9px;">Final $</button>
            <button class="layer-btn ${legendSort === "name" ? "active" : ""}" data-leg-sort="name" style="padding:1px 6px;font-size:9px;">Name</button>
          </div>
        `;

        const searchInput = filterRow.querySelector(".leg-search-input");
        if (searchInput) {
          searchInput.oninput = (e) => {
            legendFilter = e.target.value;
            renderLegend();
          };
        }

        const clearBtn = filterRow.querySelector(".leg-search-clear");
        if (clearBtn) {
          clearBtn.onclick = () => {
            legendFilter = "";
            renderLegend();
          };
        }

        filterRow.querySelectorAll("[data-leg-sort]").forEach(btn => {
          btn.onclick = () => {
            legendSort = btn.getAttribute("data-leg-sort");
            renderLegend();
          };
        });

        legHeader.appendChild(filterRow);
      }

      legendWrap.appendChild(legHeader);
    }

    // Chips container
    const chipsContainer = document.createElement("div");
    chipsContainer.className = (hasMany && legendExpanded) ? "multi-legend-scroll" : "";
    if (!hasMany || !legendExpanded) {
      chipsContainer.style.display = "flex";
      chipsContainer.style.flexWrap = "wrap";
      chipsContainer.style.gap = "4px";
      chipsContainer.style.alignItems = "center";
    }

    const displayedItems = (!hasMany || legendExpanded) ? items : items.slice(0, 4);

    displayedItems.forEach(({ strat, origIdx, color, roi }) => {
      const isVisible = visibleIndices.has(origIdx);
      const isFocused = focusedStratIndex === origIdx;

      const chip = document.createElement("button");
      chip.className = `btn-small multi-legend-item ${isVisible ? "active" : "dimmed"}`;
      chip.style.display = "inline-flex";
      chip.style.alignItems = "center";
      chip.style.gap = "5px";
      chip.style.padding = "2px 7px";
      chip.style.fontSize = "10px";
      chip.style.borderRadius = "12px";
      chip.style.border = isFocused ? `2px solid var(--felt-gold)` : isVisible ? `1px solid ${color}` : `1px dashed rgba(255,255,255,0.2)`;
      chip.style.background = isFocused ? "rgba(212, 175, 55, 0.25)" : isVisible ? "rgba(13, 43, 33, 0.85)" : "rgba(0,0,0,0.3)";
      chip.style.opacity = isVisible ? "1" : "0.5";
      chip.style.cursor = "pointer";
      chip.style.transition = "all 0.15s ease";

      const roiStr = strat.data?.roiPct != null ? `${strat.data.roiPct >= 0 ? "+" : ""}${strat.data.roiPct.toFixed(1)}%` : "";

      chip.innerHTML = `
        <span class="multi-legend-dot" style="background:${color};width:7px;height:7px;"></span>
        <span style="font-weight:600;color:${isVisible ? "#f0ead6" : "#9fc2ae"};max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${strat.name}</span>
        <span style="font-size:9px;font-family:ui-monospace, monospace;color:${strat.data?.roiPct >= 0 ? "#4ade80" : "#f87171"};">${roiStr}</span>
        ${isFocused ? `<span style="font-size:9px;color:var(--felt-gold);font-weight:700;">★</span>` : ""}
      `;

      chip.onmouseenter = () => {
        hoveredStratIndex = origIdx;
        reDrawChart();
      };
      chip.onmouseleave = () => {
        hoveredStratIndex = null;
        reDrawChart();
      };

      chip.onclick = (e) => {
        if (e.shiftKey || e.altKey) {
          focusedStratIndex = focusedStratIndex === origIdx ? null : origIdx;
          if (focusedStratIndex !== null) visibleIndices.add(origIdx);
        } else {
          if (focusedStratIndex === origIdx) {
            focusedStratIndex = null;
          } else if (visibleIndices.has(origIdx) && visibleIndices.size === 1) {
            visibleIndices = new Set(strategyResults.map((_, i) => i));
          } else {
            if (visibleIndices.has(origIdx)) {
              visibleIndices.delete(origIdx);
            } else {
              visibleIndices.add(origIdx);
            }
          }
        }
        renderFocusBanner();
        renderLegend();
        reDrawChart();
      };

      chip.ondblclick = (e) => {
        e.preventDefault();
        focusedStratIndex = focusedStratIndex === origIdx ? null : origIdx;
        if (focusedStratIndex !== null) visibleIndices.add(origIdx);
        renderFocusBanner();
        renderLegend();
        reDrawChart();
      };

      chipsContainer.appendChild(chip);
    });

    if (hasMany && !legendExpanded) {
      const moreBtn = document.createElement("button");
      moreBtn.className = "btn-small";
      moreBtn.style.padding = "2px 8px";
      moreBtn.style.fontSize = "10px";
      moreBtn.style.borderRadius = "12px";
      moreBtn.style.background = "rgba(13, 43, 33, 0.8)";
      moreBtn.style.border = "1px dashed var(--felt-gold)";
      moreBtn.style.color = "var(--felt-gold)";
      moreBtn.innerText = `+${strategyResults.length - 4} more strategies…`;
      moreBtn.onclick = () => {
        legendExpanded = true;
        renderLegend();
      };
      chipsContainer.appendChild(moreBtn);
    }

    legendWrap.appendChild(chipsContainer);
  }

  function reDrawChart() {
    svgWrap.innerHTML = "";

    const activeSpan = Math.max(1, zoomMaxSpin - zoomMinSpin);

    // Determine value accessor
    const getVal = (d) => {
      if (!d) return startingBankroll;
      if (metricMode === "roi") {
        return (( (d.avg ?? startingBankroll) - startingBankroll) / startingBankroll) * 100;
      }
      if (metricMode === "median") {
        return d.median ?? d.avg ?? startingBankroll;
      }
      return d.avg ?? startingBankroll;
    };

    let minY = metricMode === "roi" ? 0 : startingBankroll;
    let maxY = metricMode === "roi" ? 0 : startingBankroll;
    let pointsInZoom = 0;

    // Filter points in active zoom window to adaptively scale Y-axis
    strategyResults.forEach((strat, sIdx) => {
      if (!visibleIndices.has(sIdx) && focusedStratIndex !== sIdx) return;
      const data = strat.data?.chartData || [];
      data.forEach(d => {
        if (d.spin == null) return;
        // Include points within zoom window (plus slight margin for edge continuity)
        if (d.spin < zoomMinSpin - (activeSpan * 0.05) || d.spin > zoomMaxSpin + (activeSpan * 0.05)) return;

        pointsInZoom++;
        const v = getVal(d);
        if (v < minY) minY = v;
        if (v > maxY) maxY = v;

        if (showCorridor && (focusedStratIndex === sIdx || (focusedStratIndex === null && sIdx === 0))) {
          if (metricMode === "avg" || metricMode === "median") {
            if (d.p10 != null && d.p10 < minY) minY = d.p10;
            if (d.p90 != null && d.p90 > maxY) maxY = d.p90;
          } else if (metricMode === "roi") {
            if (d.p10 != null) {
              const r10 = ((d.p10 - startingBankroll) / startingBankroll) * 100;
              if (r10 < minY) minY = r10;
            }
            if (d.p90 != null) {
              const r90 = ((d.p90 - startingBankroll) / startingBankroll) * 100;
              if (r90 > maxY) maxY = r90;
            }
          }
        }
      });
    });

    const baselineVal = metricMode === "roi" ? 0 : startingBankroll;
    if (minY > baselineVal) minY = baselineVal;
    if (maxY < baselineVal) maxY = baselineVal;

    const ySpan = Math.max(1, maxY - minY);
    minY = metricMode === "roi" ? Math.floor(minY - ySpan * 0.08) : Math.max(0, Math.floor(minY - ySpan * 0.08));
    maxY = Math.ceil(maxY + ySpan * 0.08);

    const scaleX = (spin) => padLeft + ((spin - zoomMinSpin) / activeSpan) * plotW;
    const scaleY = (val) => padTop + plotH - ((val - minY) / (maxY - minY)) * plotH;

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.style.width = "100%";
    svg.style.height = "auto";
    svg.style.display = "block";
    svg.style.cursor = "crosshair";

    // Defs for gradients, filters & plot clip path
    const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
    defs.innerHTML = `
      <clipPath id="multiChartClip">
        <rect x="${padLeft}" y="${padTop}" width="${plotW}" height="${plotH}" />
      </clipPath>
      <linearGradient id="multiCorridor80Grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#d4af37" stop-opacity="0.22" />
        <stop offset="100%" stop-color="#d4af37" stop-opacity="0.04" />
      </linearGradient>
      <linearGradient id="multiCorridor50Grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#d4af37" stop-opacity="0.35" />
        <stop offset="100%" stop-color="#d4af37" stop-opacity="0.10" />
      </linearGradient>
      <filter id="multiGlow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="2.5" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>
    `;
    svg.appendChild(defs);

    // Grid lines & Y Axis ticks
    const yTicksCount = 5;
    for (let i = 0; i <= yTicksCount; i++) {
      const val = minY + (i / yTicksCount) * (maxY - minY);
      const y = scaleY(val);

      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", padLeft);
      line.setAttribute("y1", y);
      line.setAttribute("x2", width - padRight);
      line.setAttribute("y2", y);
      line.setAttribute("stroke", "#1b4d3a");
      line.setAttribute("stroke-dasharray", "3 3");
      line.setAttribute("stroke-width", "1");
      svg.appendChild(line);

      const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
      text.setAttribute("x", padLeft - 6);
      text.setAttribute("y", y + 3);
      text.setAttribute("fill", "#9fc2ae");
      text.setAttribute("font-size", "10");
      text.setAttribute("font-family", "ui-monospace, monospace");
      text.setAttribute("text-anchor", "end");
      text.textContent = metricMode === "roi" ? `${val >= 0 ? "+" : ""}${Math.round(val)}%` : `$${Math.round(val).toLocaleString()}`;
      svg.appendChild(text);
    }

    // Dynamic X Axis ticks based on Zoom Window
    const xTicksCount = 5;
    for (let i = 0; i <= xTicksCount; i++) {
      const spinVal = Math.round(zoomMinSpin + (i / xTicksCount) * activeSpan);
      const x = scaleX(spinVal);

      const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
      text.setAttribute("x", x);
      text.setAttribute("y", height - 10);
      text.setAttribute("fill", "#9fc2ae");
      text.setAttribute("font-size", "10");
      text.setAttribute("font-family", "ui-monospace, monospace");
      text.setAttribute("text-anchor", "middle");
      text.textContent = `Spin ${spinVal}`;
      svg.appendChild(text);
    }

    // Plot Content Group with Clip Path to prevent line overflows during zoom
    const plotGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
    plotGroup.setAttribute("clip-path", "url(#multiChartClip)");
    svg.appendChild(plotGroup);

    // Baseline Reference Line
    if (showBaseline) {
      const refY = scaleY(baselineVal);
      const refLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
      refLine.setAttribute("x1", padLeft);
      refLine.setAttribute("y1", refY);
      refLine.setAttribute("x2", width - padRight);
      refLine.setAttribute("y2", refY);
      refLine.setAttribute("stroke", "#9fc2ae");
      refLine.setAttribute("stroke-dasharray", "4 4");
      refLine.setAttribute("stroke-width", "1.2");
      refLine.setAttribute("opacity", "0.7");
      plotGroup.appendChild(refLine);

      const baseLabel = document.createElementNS("http://www.w3.org/2000/svg", "text");
      baseLabel.setAttribute("x", width - padRight - 4);
      baseLabel.setAttribute("y", refY - 4);
      baseLabel.setAttribute("fill", "#9fc2ae");
      baseLabel.setAttribute("font-size", "9");
      baseLabel.setAttribute("font-family", "ui-monospace, monospace");
      baseLabel.setAttribute("text-anchor", "end");
      baseLabel.textContent = metricMode === "roi" ? "0% Break-Even" : `Start ($${startingBankroll})`;
      plotGroup.appendChild(baseLabel);
    }

    // Active Strategy for Corridor: Focused strategy, or top performer if corridor enabled
    const corridorStratIndex = focusedStratIndex !== null ? focusedStratIndex : (showCorridor ? 0 : null);

    if (showCorridor && corridorStratIndex !== null && strategyResults[corridorStratIndex]) {
      const cData = strategyResults[corridorStratIndex].data?.chartData || [];
      if (cData.length > 0) {
        // 80% Corridor (P10 - P90)
        let poly80 = "";
        cData.forEach(pt => {
          if (pt.p90 != null) {
            const val = metricMode === "roi" ? ((pt.p90 - startingBankroll) / startingBankroll) * 100 : pt.p90;
            poly80 += `${scaleX(pt.spin).toFixed(1)},${scaleY(val).toFixed(1)} `;
          }
        });
        for (let i = cData.length - 1; i >= 0; i--) {
          const pt = cData[i];
          if (pt.p10 != null) {
            const val = metricMode === "roi" ? ((pt.p10 - startingBankroll) / startingBankroll) * 100 : pt.p10;
            poly80 += `${scaleX(pt.spin).toFixed(1)},${scaleY(val).toFixed(1)} `;
          }
        }
        if (poly80) {
          const path80 = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
          path80.setAttribute("points", poly80.trim());
          path80.setAttribute("fill", "url(#multiCorridor80Grad)");
          plotGroup.appendChild(path80);
        }

        // 50% Corridor (P25 - P75)
        let poly50 = "";
        cData.forEach(pt => {
          if (pt.p75 != null) {
            const val = metricMode === "roi" ? ((pt.p75 - startingBankroll) / startingBankroll) * 100 : pt.p75;
            poly50 += `${scaleX(pt.spin).toFixed(1)},${scaleY(val).toFixed(1)} `;
          }
        });
        for (let i = cData.length - 1; i >= 0; i--) {
          const pt = cData[i];
          if (pt.p25 != null) {
            const val = metricMode === "roi" ? ((pt.p25 - startingBankroll) / startingBankroll) * 100 : pt.p25;
            poly50 += `${scaleX(pt.spin).toFixed(1)},${scaleY(val).toFixed(1)} `;
          }
        }
        if (poly50) {
          const path50 = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
          path50.setAttribute("points", poly50.trim());
          path50.setAttribute("fill", "url(#multiCorridor50Grad)");
          plotGroup.appendChild(path50);
        }

        // Median dashed line for corridor strategy
        let medStr = "";
        cData.forEach((pt, idx) => {
          if (pt.median != null) {
            const val = metricMode === "roi" ? ((pt.median - startingBankroll) / startingBankroll) * 100 : pt.median;
            const x = scaleX(pt.spin);
            const y = scaleY(val);
            medStr += (idx === 0 ? `M${x.toFixed(1)},${y.toFixed(1)}` : ` L${x.toFixed(1)},${y.toFixed(1)}`);
          }
        });
        if (medStr) {
          const medPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
          medPath.setAttribute("d", medStr);
          medPath.setAttribute("fill", "none");
          medPath.setAttribute("stroke", "#34d399");
          medPath.setAttribute("stroke-dasharray", "3 2");
          medPath.setAttribute("stroke-width", "1.5");
          plotGroup.appendChild(medPath);
        }
      }
    }

    // Draw Strategy Trajectory Lines
    strategyResults.forEach((strat, sIdx) => {
      const isVisible = visibleIndices.has(sIdx);
      if (!isVisible && focusedStratIndex !== sIdx) return;

      const isFocused = focusedStratIndex === sIdx;
      const isHovered = hoveredStratIndex === sIdx;
      const isDimmed = (focusedStratIndex !== null && !isFocused) || (hoveredStratIndex !== null && !isHovered);

      const color = strat.color || STRATEGY_COLORS[sIdx % STRATEGY_COLORS.length];
      const data = strat.data?.chartData || [];
      if (data.length === 0) return;

      let dStr = "";
      data.forEach((pt, idx) => {
        const val = getVal(pt);
        const x = scaleX(pt.spin);
        const y = scaleY(val);
        dStr += (idx === 0 ? `M${x.toFixed(1)},${y.toFixed(1)}` : ` L${x.toFixed(1)},${y.toFixed(1)}`);
      });

      if (dStr) {
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", dStr);
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", color);
        path.setAttribute("stroke-width", isFocused || isHovered ? "3.2" : isDimmed ? "1.2" : "2.0");
        path.setAttribute("stroke-linejoin", "round");
        path.setAttribute("stroke-linecap", "round");
        path.setAttribute("opacity", isDimmed ? "0.22" : "1.0");
        path.style.cursor = "pointer";
        path.style.transition = "stroke-width 0.15s ease, opacity 0.15s ease";
        if (isFocused || isHovered) {
          path.style.filter = "drop-shadow(0 0 4px rgba(212,175,55,0.7))";
        }

        path.onclick = (e) => {
          e.stopPropagation();
          focusedStratIndex = focusedStratIndex === sIdx ? null : sIdx;
          renderFocusBanner();
          renderLegend();
          reDrawChart();
        };

        plotGroup.appendChild(path);
      }
    });

    // Selection box for Brush Zooming
    const selectionRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    selectionRect.setAttribute("y", String(padTop));
    selectionRect.setAttribute("height", String(plotH));
    selectionRect.setAttribute("fill", "rgba(212, 175, 55, 0.2)");
    selectionRect.setAttribute("stroke", "var(--felt-gold)");
    selectionRect.setAttribute("stroke-dasharray", "3 2");
    selectionRect.setAttribute("stroke-width", "1.5");
    selectionRect.style.display = "none";
    selectionRect.style.pointerEvents = "none";
    svg.appendChild(selectionRect);

    // Crosshair Guide Line
    const guideLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
    guideLine.setAttribute("y1", String(padTop));
    guideLine.setAttribute("y2", String(height - padBottom));
    guideLine.setAttribute("stroke", "#d4af37");
    guideLine.setAttribute("stroke-width", "1.5");
    guideLine.setAttribute("stroke-dasharray", "3 2");
    guideLine.style.display = "none";
    guideLine.style.pointerEvents = "none";
    svg.appendChild(guideLine);

    // Marker Dots for Crosshair
    const markerDots = strategyResults.map((strat, sIdx) => {
      const color = strat.color || STRATEGY_COLORS[sIdx % STRATEGY_COLORS.length];
      const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      dot.setAttribute("r", "4.5");
      dot.setAttribute("fill", color);
      dot.setAttribute("stroke", "#ffffff");
      dot.setAttribute("stroke-width", "1.5");
      dot.style.display = "none";
      dot.style.pointerEvents = "none";
      dot.style.filter = "drop-shadow(0 1px 3px rgba(0,0,0,0.8))";
      svg.appendChild(dot);
      return dot;
    });

    svgWrap.appendChild(svg);

    // Tooltip HUD Container
    const tooltip = document.createElement("div");
    tooltip.className = "chart-tooltip multi-chart-tooltip";
    tooltip.style.display = "none";
    svgWrap.appendChild(tooltip);

    const headerEl = document.createElement("div");
    headerEl.className = "multi-tooltip-header";
    tooltip.appendChild(headerEl);

    const scrollContainerEl = document.createElement("div");
    scrollContainerEl.className = "multi-rank-scroll-list";
    tooltip.appendChild(scrollContainerEl);

    let autoScrollRaf = null;
    let isUserHoveringTooltip = false;
    let isChartHovered = false;
    let scrollDirection = 1;
    let pauseUntil = 0;
    let lastFrameTime = performance.now();
    let currentScrollY = 0;
    let lastTargetSpin = null;

    function startAutoScroll() {
      if (pauseUntil === 0 && currentScrollY === 0) {
        pauseUntil = performance.now() + 4500;
      }
      if (autoScrollRaf) return;
      function tick(now) {
        if (isChartHovered && !isUserHoveringTooltip && scrollContainerEl) {
          const maxScroll = scrollContainerEl.scrollHeight - scrollContainerEl.clientHeight;
          if (maxScroll > 6) {
            if (now >= pauseUntil) {
              const dt = Math.min(50, now - lastFrameTime);
              const dynamicSpeed = 32 + Math.min(165, (maxScroll / 50) * 19.5);
              const step = (dynamicSpeed * dt) / 1000;

              if (scrollDirection === 1) {
                currentScrollY += step;
                if (currentScrollY >= maxScroll) {
                  currentScrollY = maxScroll;
                  scrollDirection = -1;
                  pauseUntil = now + 1200;
                }
              } else {
                currentScrollY -= step * 6.5;
                if (currentScrollY <= 0) {
                  currentScrollY = 0;
                  scrollDirection = 1;
                  pauseUntil = now + 4500;
                }
              }
              scrollContainerEl.scrollTop = Math.round(currentScrollY);
            }
          }
        }
        lastFrameTime = now;
        if (isChartHovered) {
          autoScrollRaf = requestAnimationFrame(tick);
        } else {
          autoScrollRaf = null;
        }
      }
      lastFrameTime = performance.now();
      autoScrollRaf = requestAnimationFrame(tick);
    }

    function stopAutoScroll() {
      isChartHovered = false;
      if (autoScrollRaf) {
        cancelAnimationFrame(autoScrollRaf);
        autoScrollRaf = null;
      }
    }

    scrollContainerEl.addEventListener("scroll", () => {
      if (isUserHoveringTooltip) {
        currentScrollY = scrollContainerEl.scrollTop;
      }
    }, { passive: true });

    tooltip.addEventListener("mouseenter", () => {
      isUserHoveringTooltip = true;
    });

    tooltip.addEventListener("mouseleave", () => {
      isUserHoveringTooltip = false;
      currentScrollY = scrollContainerEl.scrollTop;
      pauseUntil = performance.now() + (currentScrollY <= 2 ? 4500 : 800);
    });

    // Mouse Drag State for Box Zoom Selection
    let isDragging = false;
    let dragStartX = 0;
    let dragStartSpin = 0;

    svg.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      const rect = svg.getBoundingClientRect();
      const clientX = e.clientX - rect.left;
      const relX = (clientX / rect.width) * width;
      if (relX < padLeft || relX > width - padRight) return;

      isDragging = true;
      dragStartX = relX;
      const spinFrac = (relX - padLeft) / plotW;
      dragStartSpin = zoomMinSpin + spinFrac * activeSpan;
    });

    function updateHoverPosition(clientX) {
      const rect = svg.getBoundingClientRect();
      const clientXRel = clientX - rect.left;
      const relX = (clientXRel / rect.width) * width;

      if (isDragging) {
        hideHover();
        const clampedX = Math.max(padLeft, Math.min(width - padRight, relX));
        const boxX = Math.min(dragStartX, clampedX);
        const boxW = Math.abs(clampedX - dragStartX);

        selectionRect.setAttribute("x", String(boxX));
        selectionRect.setAttribute("width", String(boxW));
        selectionRect.style.display = "block";
        return;
      }

      if (relX < padLeft || relX > width - padRight) {
        hideHover();
        return;
      }

      isChartHovered = true;
      startAutoScroll();

      const spinFrac = Math.max(0, Math.min(1, (relX - padLeft) / plotW));
      const targetSpin = Math.round(zoomMinSpin + spinFrac * activeSpan);
      const cursorSvgX = scaleX(targetSpin);

      guideLine.setAttribute("x1", String(cursorSvgX));
      guideLine.setAttribute("x2", String(cursorSvgX));
      guideLine.style.display = "block";

      const rankedItems = strategyResults.map((strat, sIdx) => {
        const isVisible = visibleIndices.has(sIdx);
        if (!isVisible && focusedStratIndex !== sIdx) return null;

        const color = strat.color || STRATEGY_COLORS[sIdx % STRATEGY_COLORS.length];
        const data = strat.data?.chartData || [];
        if (!data.length) return null;

        let nearest = data[0];
        let minDiff = Infinity;
        for (let i = 0; i < data.length; i++) {
          const d = data[i];
          const diff = Math.abs(d.spin - targetSpin);
          if (diff < minDiff) {
            minDiff = diff;
            nearest = d;
          }
        }

        const rawVal = getVal(nearest);
        const dotSvgY = scaleY(rawVal);

        const dot = markerDots[sIdx];
        if (dot) {
          dot.setAttribute("cx", String(cursorSvgX));
          dot.setAttribute("cy", String(dotSvgY));
          dot.style.display = "block";
        }

        const avgBankroll = nearest && nearest.avg != null ? nearest.avg : startingBankroll;
        const delta = avgBankroll - startingBankroll;
        const roi = ((avgBankroll - startingBankroll) / startingBankroll) * 100;

        return {
          sIdx,
          name: strat.name,
          color,
          rawVal,
          avgBankroll,
          delta,
          roi,
          spin: nearest ? nearest.spin : targetSpin,
        };
      }).filter(Boolean);

      rankedItems.sort((a, b) => b.rawVal - a.rawVal);

      const rankMedals = ["🥇", "🥈", "🥉"];
      const hasMany = rankedItems.length > 5;

      if (targetSpin !== lastTargetSpin) {
        lastTargetSpin = targetSpin;

        headerEl.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">
            <span style="font-weight:700;color:var(--felt-gold);font-size:11px;">Spin #${targetSpin} Rankings (${metricMode.toUpperCase()})</span>
            ${hasMany ? `<span class="auto-scroll-badge">Auto-scrolling (${rankedItems.length})</span>` : `<span style="font-size:9.5px;color:#9fc2ae;">${rankedItems.length} Active</span>`}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:9px;color:#9fc2ae;">
            <span>Click any strategy to isolate & focus</span>
            ${hasMany ? `<span style="font-size:8.5px;color:rgba(212,175,55,0.8);">Hover box to pause</span>` : ""}
          </div>
        `;

        let rowsHTML = "";
        rankedItems.forEach((item, idx) => {
          const rankNum = idx + 1;
          const medal = idx < 3 ? rankMedals[idx] : `#${rankNum}`;
          const deltaSign = item.delta >= 0 ? `+$${Math.round(item.delta)}` : `-$${Math.round(Math.abs(item.delta))}`;
          const deltaColor = item.delta >= 0 ? "#4ade80" : "#f87171";
          const isRowFocused = focusedStratIndex === item.sIdx;

          const displayVal = metricMode === "roi" ? `${item.roi >= 0 ? "+" : ""}${item.roi.toFixed(1)}%` : `$${Math.round(item.avgBankroll).toLocaleString()}`;

          rowsHTML += `
            <div class="multi-rank-row" data-sidx="${item.sIdx}" style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:10.5px;padding:3px 6px;border-radius:4px;background:${isRowFocused ? "rgba(212,175,55,0.22)" : "rgba(13,43,33,0.75)"};border:1px solid ${isRowFocused ? "var(--felt-gold)" : "transparent"};cursor:pointer;flex-shrink:0;">
              <span style="display:flex;align-items:center;gap:5px;min-width:0;">
                <span style="font-size:10px;font-weight:700;width:18px;color:${idx === 0 ? "var(--felt-gold)" : "#9fc2ae"};text-align:center;">${medal}</span>
                <span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${item.color};flex-shrink:0;"></span>
                <span style="color:#f0ead6;font-weight:600;max-width:125px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${item.name}">${item.name}</span>
              </span>
              <span style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                <span style="font-weight:700;color:#f0ead6;font-family:ui-monospace, monospace;">${displayVal}</span>
                <span style="font-size:9.5px;font-weight:600;color:${deltaColor};font-family:ui-monospace, monospace;min-width:44px;text-align:right;">${deltaSign}</span>
              </span>
            </div>
          `;
        });

        scrollContainerEl.innerHTML = rowsHTML;
        scrollContainerEl.scrollTop = Math.round(currentScrollY);

        scrollContainerEl.querySelectorAll(".multi-rank-row").forEach(row => {
          row.onclick = () => {
            const sIdx = Number(row.getAttribute("data-sidx"));
            focusedStratIndex = focusedStratIndex === sIdx ? null : sIdx;
            renderFocusBanner();
            renderLegend();
            reDrawChart();
          };
        });
      }

      tooltip.style.display = "block";

      const cursorPct = (cursorSvgX / width) * 100;
      if (cursorPct < 52) {
        tooltip.style.left = `${cursorPct + 2}%`;
        tooltip.style.transform = "translate(0, -50%)";
      } else {
        tooltip.style.left = `${cursorPct - 2}%`;
        tooltip.style.transform = "translate(-100%, -50%)";
      }
      tooltip.style.top = "48%";
    }

    svg.addEventListener("mousemove", (e) => {
      updateHoverPosition(e.clientX);
    });

    const endDrag = (e) => {
      if (!isDragging) return;
      isDragging = false;
      selectionRect.style.display = "none";

      const rect = svg.getBoundingClientRect();
      const clientX = e.clientX - rect.left;
      const relX = (clientX / rect.width) * width;
      const clampedX = Math.max(padLeft, Math.min(width - padRight, relX));
      const dragEndSpin = zoomMinSpin + ((clampedX - padLeft) / plotW) * activeSpan;

      const dist = Math.abs(clampedX - dragStartX);
      if (dist >= 10) {
        const sMin = Math.min(dragStartSpin, dragEndSpin);
        const sMax = Math.max(dragStartSpin, dragEndSpin);
        setZoomWindow(sMin, sMax);
      }
    };

    svg.addEventListener("mouseup", endDrag);
    window.addEventListener("mouseup", () => {
      if (isDragging) {
        isDragging = false;
        selectionRect.style.display = "none";
      }
    }, { once: true });

    // Wheel Zoom Centered on Cursor
    svg.addEventListener("wheel", (e) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      const clientX = e.clientX - rect.left;
      const relX = (clientX / rect.width) * width;
      const spinFrac = Math.max(0, Math.min(1, (relX - padLeft) / plotW));
      const centerSpin = zoomMinSpin + spinFrac * activeSpan;

      const factor = e.deltaY < 0 ? 0.75 : 1.35;
      zoomStep(factor, centerSpin);
    }, { passive: false });

    // Double Click to Reset Zoom
    svg.addEventListener("dblclick", () => {
      resetZoom();
    });

    svg.addEventListener("touchmove", (e) => {
      if (e.touches && e.touches[0]) {
        updateHoverPosition(e.touches[0].clientX);
      }
    }, { passive: true });

    const hideHover = () => {
      if (isUserHoveringTooltip) return;
      stopAutoScroll();
      tooltip.style.display = "none";
      guideLine.style.display = "none";
      markerDots.forEach(d => { d.style.display = "none"; });
      currentScrollY = 0;
      scrollDirection = 1;
      pauseUntil = 0;
      lastTargetSpin = null;
      if (scrollContainerEl) {
        scrollContainerEl.scrollTop = 0;
      }
    };

    svg.addEventListener("mouseleave", (e) => {
      const toEl = e.relatedTarget;
      if (toEl && tooltip.contains(toEl)) return;
      if (!isDragging) {
        hideHover();
      }
    });
    svg.addEventListener("touchend", hideHover);
  }

  renderControls();
  renderZoomToolbar();
  renderFocusBanner();
  renderLegend();
  reDrawChart();

  container.appendChild(wrap);
}

// --------------------------------------------------------------------------
// Final Bankroll Distribution Histogram
// --------------------------------------------------------------------------
export function renderDistributionChart(container, bins) {
  container.innerHTML = "";
  if (!bins || bins.length === 0) return;

  const width = 640;
  const height = 200;
  const padLeft = 45;
  const padRight = 20;
  const padTop = 15;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxCount = Math.max(1, ...bins.map(b => b.count));
  const barWidth = (plotW / bins.length) * 0.82;
  const barSpacing = plotW / bins.length;

  const wrap = document.createElement("div");
  wrap.className = "chart-container";

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.style.width = "100%";
  svg.style.height = "auto";
  svg.style.display = "block";

  // Grid lines
  const yTicks = 4;
  for (let i = 0; i <= yTicks; i++) {
    const val = Math.round((i / yTicks) * maxCount);
    const y = padTop + plotH - (val / maxCount) * plotH;

    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", padLeft);
    line.setAttribute("y1", y);
    line.setAttribute("x2", width - padRight);
    line.setAttribute("y2", y);
    line.setAttribute("stroke", "#2a5c47");
    line.setAttribute("stroke-dasharray", "3 3");
    svg.appendChild(line);

    const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
    text.setAttribute("x", padLeft - 6);
    text.setAttribute("y", y + 3);
    text.setAttribute("fill", "#9fc2ae");
    text.setAttribute("font-size", "10");
    text.setAttribute("font-family", "ui-monospace, monospace");
    text.setAttribute("text-anchor", "end");
    text.textContent = val;
    svg.appendChild(text);
  }

  // Bars & Labels
  bins.forEach((b, i) => {
    const x = padLeft + i * barSpacing + (barSpacing - barWidth) / 2;
    const bHeight = (b.count / maxCount) * plotH;
    const y = padTop + plotH - bHeight;

    const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rect.setAttribute("x", x.toFixed(1));
    rect.setAttribute("y", y.toFixed(1));
    rect.setAttribute("width", barWidth.toFixed(1));
    rect.setAttribute("height", Math.max(0, bHeight).toFixed(1));
    rect.setAttribute("fill", "#d4af37");
    rect.setAttribute("rx", "3");
    rect.setAttribute("ry", "3");
    rect.style.cursor = "pointer";

    const titleEl = document.createElementNS("http://www.w3.org/2000/svg", "title");
    titleEl.textContent = `$${b.label}: ${b.count} runs`;
    rect.appendChild(titleEl);

    svg.appendChild(rect);

    if (i % 2 === 0 || bins.length <= 8) {
      const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
      text.setAttribute("x", (x + barWidth / 2).toFixed(1));
      text.setAttribute("y", height - 8);
      text.setAttribute("fill", "#9fc2ae");
      text.setAttribute("font-size", "9");
      text.setAttribute("font-family", "ui-monospace, monospace");
      text.setAttribute("text-anchor", "middle");
      text.textContent = `$${b.label}`;
      svg.appendChild(text);
    }
  });

  wrap.appendChild(svg);
  container.appendChild(wrap);
}
