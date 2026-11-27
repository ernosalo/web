// ==========================================================================
// Advanced Physics SVG Roulette Wheel Component & Realistic 2-Body Simulation
// ==========================================================================

import { wheelOrder, colorOf } from "./engine.js";

export function polar(cx, cy, r, angleDeg) {
  const a = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

// Cubic / Quartic easing curves for realistic casino deceleration
function easeOutQuart(t) {
  return 1 - Math.pow(1 - t, 4);
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutQuad(t) {
  return 1 - (1 - t) * (1 - t);
}

export function createWheelElement(
  wheelType,
  rotation = 0,
  spinning = false,
  resultLabel = "—",
  winningColor = null,
  startRotation = null,
  duration = 3200,
  targetResult = null
) {
  const order = wheelOrder(wheelType);
  const n = order.length;
  const seg = 360 / n;

  // Geometry dimensions in 400x400 SVG space
  const CX = 200;
  const CY = 200;
  const outerRimRadius = 196;
  const ballTrackRadius = 184;
  const deflectorRadius = 176;
  const pocketOuterRadius = 172;
  const pocketInnerRadius = 138;
  const pocketCenterRadius = 155;
  const bevelConeRadius = 78;
  const centerHubRadius = 50;

  const wrapper = document.createElement("div");
  wrapper.className = "wheel-wrapper";

  // Top Pointer / Clapper
  const pointer = document.createElement("div");
  pointer.className = "wheel-pointer";
  wrapper.appendChild(pointer);

  const initialRot = startRotation !== null ? startRotation : rotation;

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 400 400");
  svg.setAttribute("class", "wheel-svg");
  svg.style.shapeRendering = "geometricPrecision";
  svg.style.textRendering = "geometricPrecision";

  // Gradient & Filter Definitions
  const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");

  // 1. Brass Bezel Metallic Gradient
  const rimGrad = document.createElementNS("http://www.w3.org/2000/svg", "linearGradient");
  rimGrad.setAttribute("id", "brassRimGrad");
  rimGrad.setAttribute("x1", "0%");
  rimGrad.setAttribute("y1", "0%");
  rimGrad.setAttribute("x2", "100%");
  rimGrad.setAttribute("y2", "100%");
  rimGrad.innerHTML = `
    <stop offset="0%" stop-color="#fff8cc" />
    <stop offset="20%" stop-color="#d4af37" />
    <stop offset="45%" stop-color="#735213" />
    <stop offset="70%" stop-color="#f7e597" />
    <stop offset="90%" stop-color="#a67c1e" />
    <stop offset="100%" stop-color="#593e09" />
  `;
  defs.appendChild(rimGrad);

  // 2. Bowl Wooden Shadow Radial Gradient
  const bowlGrad = document.createElementNS("http://www.w3.org/2000/svg", "radialGradient");
  bowlGrad.setAttribute("id", "bowlWoodGrad");
  bowlGrad.setAttribute("cx", "50%");
  bowlGrad.setAttribute("cy", "50%");
  bowlGrad.setAttribute("r", "50%");
  bowlGrad.innerHTML = `
    <stop offset="65%" stop-color="#071912" />
    <stop offset="85%" stop-color="#123a2b" />
    <stop offset="96%" stop-color="#0a2119" />
    <stop offset="100%" stop-color="#020806" />
  `;
  defs.appendChild(bowlGrad);

  // 3. Central Brass Turret Cone Gradient
  const turretGrad = document.createElementNS("http://www.w3.org/2000/svg", "radialGradient");
  turretGrad.setAttribute("id", "turretConeGrad");
  turretGrad.setAttribute("cx", "40%");
  turretGrad.setAttribute("cy", "36%");
  turretGrad.setAttribute("r", "60%");
  turretGrad.innerHTML = `
    <stop offset="0%" stop-color="#fffce6" />
    <stop offset="25%" stop-color="#e8ca6b" />
    <stop offset="60%" stop-color="#946e1c" />
    <stop offset="88%" stop-color="#4d3708" />
    <stop offset="100%" stop-color="#241903" />
  `;
  defs.appendChild(turretGrad);

  // 4. Realistic 3D Ivory Ball Radial Shader
  const ballGrad = document.createElementNS("http://www.w3.org/2000/svg", "radialGradient");
  ballGrad.setAttribute("id", "ivoryBallGrad");
  ballGrad.setAttribute("cx", "32%");
  ballGrad.setAttribute("cy", "28%");
  ballGrad.setAttribute("r", "68%");
  ballGrad.innerHTML = `
    <stop offset="0%" stop-color="#ffffff" />
    <stop offset="40%" stop-color="#f8f8f2" />
    <stop offset="75%" stop-color="#dcdcd2" />
    <stop offset="100%" stop-color="#808076" />
  `;
  defs.appendChild(ballGrad);

  svg.appendChild(defs);

  // STATIC BACKGROUND LAYERS (Bowl, Track, Deflectors)
  const staticGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");

  // Outer Brass Rim
  const outerRim = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  outerRim.setAttribute("cx", String(CX));
  outerRim.setAttribute("cy", String(CY));
  outerRim.setAttribute("r", String(outerRimRadius));
  outerRim.setAttribute("fill", "url(#brassRimGrad)");
  outerRim.setAttribute("stroke", "#362606");
  outerRim.setAttribute("stroke-width", "3.5");
  staticGroup.appendChild(outerRim);

  // Outer Ball Track (Mahogany Bowl)
  const trackCircle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  trackCircle.setAttribute("cx", String(CX));
  trackCircle.setAttribute("cy", String(CY));
  trackCircle.setAttribute("r", String(ballTrackRadius));
  trackCircle.setAttribute("fill", "url(#bowlWoodGrad)");
  trackCircle.setAttribute("stroke", "#e8ca6b");
  trackCircle.setAttribute("stroke-width", "1.5");
  staticGroup.appendChild(trackCircle);

  // 8 Diamond Brass Deflectors (Authentic Casino Wheel Hardware)
  for (let d = 0; d < 8; d++) {
    const defAngle = d * 45 + 22.5;
    const dp = polar(CX, CY, deflectorRadius, defAngle);
    const deflector = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    const s = 4.2;
    const pts = `
      ${dp.x.toFixed(1)},${(dp.y - s).toFixed(1)}
      ${(dp.x + s * 0.7).toFixed(1)},${dp.y.toFixed(1)}
      ${dp.x.toFixed(1)},${(dp.y + s).toFixed(1)}
      ${(dp.x - s * 0.7).toFixed(1)},${dp.y.toFixed(1)}
    `;
    deflector.setAttribute("points", pts.trim());
    deflector.setAttribute("fill", "#ffd966");
    deflector.setAttribute("stroke", "#5e450b");
    deflector.setAttribute("stroke-width", "0.8");
    deflector.setAttribute("opacity", "0.9");
    staticGroup.appendChild(deflector);
  }

  svg.appendChild(staticGroup);

  // ROTATING WHEEL ROTOR GROUP
  const rotorGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  rotorGroup.setAttribute("class", "wheel-rotor-group");
  rotorGroup.setAttribute("transform", `rotate(${initialRot}, ${CX}, ${CY})`);

  // Outer pocket boundary ring
  const pocketOuterRing = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  pocketOuterRing.setAttribute("cx", String(CX));
  pocketOuterRing.setAttribute("cy", String(CY));
  pocketOuterRing.setAttribute("r", String(pocketOuterRadius));
  pocketOuterRing.setAttribute("fill", "none");
  pocketOuterRing.setAttribute("stroke", "#ffd700");
  pocketOuterRing.setAttribute("stroke-width", "2");
  rotorGroup.appendChild(pocketOuterRing);

  // Pockets & Monospace High-Contrast Numbers
  order.forEach((num, i) => {
    const startAngle = i * seg;
    const endAngle = (i + 1) * seg;

    const pOuter1 = polar(CX, CY, pocketOuterRadius, startAngle);
    const pOuter2 = polar(CX, CY, pocketOuterRadius, endAngle);
    const pInner2 = polar(CX, CY, pocketInnerRadius, endAngle);
    const pInner1 = polar(CX, CY, pocketInnerRadius, startAngle);

    const col = colorOf(num);
    const fillColor = col === "green" ? "#168a4d" : col === "red" ? "#c83228" : "#111417";

    // Sector pocket shape
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const d = `M ${pOuter1.x.toFixed(2)} ${pOuter1.y.toFixed(2)} ` +
              `A ${pocketOuterRadius} ${pocketOuterRadius} 0 0 1 ${pOuter2.x.toFixed(2)} ${pOuter2.y.toFixed(2)} ` +
              `L ${pInner2.x.toFixed(2)} ${pInner2.y.toFixed(2)} ` +
              `A ${pocketInnerRadius} ${pocketInnerRadius} 0 0 0 ${pInner1.x.toFixed(2)} ${pInner1.y.toFixed(2)} Z`;
    path.setAttribute("d", d);
    path.setAttribute("fill", fillColor);
    path.setAttribute("stroke", "#f5d47a");
    path.setAttribute("stroke-width", "0.8");
    rotorGroup.appendChild(path);

    // Brass pocket fret separator
    const fret = document.createElementNS("http://www.w3.org/2000/svg", "line");
    fret.setAttribute("x1", pOuter1.x.toFixed(2));
    fret.setAttribute("y1", pOuter1.y.toFixed(2));
    fret.setAttribute("x2", pInner1.x.toFixed(2));
    fret.setAttribute("y2", pInner1.y.toFixed(2));
    fret.setAttribute("stroke", "#ffd966");
    fret.setAttribute("stroke-width", "1.6");
    rotorGroup.appendChild(fret);

    // Number text
    const mid = startAngle + seg / 2;
    const tp = polar(CX, CY, pocketCenterRadius, mid);
    const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
    text.setAttribute("x", tp.x.toFixed(2));
    text.setAttribute("y", tp.y.toFixed(2));
    text.setAttribute("fill", "#ffffff");
    text.setAttribute("font-size", num === "00" ? "14.5" : "16.5");
    text.setAttribute("font-family", "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace");
    text.setAttribute("font-weight", "900");
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("dominant-baseline", "central");
    text.setAttribute("stroke", "#000000");
    text.setAttribute("stroke-width", "0.7");
    text.setAttribute("paint-order", "stroke fill");
    text.setAttribute("transform", `rotate(${mid + 90}, ${tp.x.toFixed(2)}, ${tp.y.toFixed(2)})`);
    text.textContent = String(num);
    rotorGroup.appendChild(text);
  });

  // Inner pocket boundary ring
  const pocketInnerRing = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  pocketInnerRing.setAttribute("cx", String(CX));
  pocketInnerRing.setAttribute("cy", String(CY));
  pocketInnerRing.setAttribute("r", String(pocketInnerRadius));
  pocketInnerRing.setAttribute("fill", "none");
  pocketInnerRing.setAttribute("stroke", "#ffd700");
  pocketInnerRing.setAttribute("stroke-width", "2");
  rotorGroup.appendChild(pocketInnerRing);

  // Sloping green felt cone bevel
  const cone = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  cone.setAttribute("cx", String(CX));
  cone.setAttribute("cy", String(CY));
  cone.setAttribute("r", String(pocketInnerRadius));
  cone.setAttribute("fill", "#0b251b");
  cone.setAttribute("stroke", "#7a5d1a");
  cone.setAttribute("stroke-width", "2");
  rotorGroup.appendChild(cone);

  // Brass inner turret cone
  const turretBase = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  turretBase.setAttribute("cx", String(CX));
  turretBase.setAttribute("cy", String(CY));
  turretBase.setAttribute("r", String(bevelConeRadius));
  turretBase.setAttribute("fill", "url(#turretConeGrad)");
  turretBase.setAttribute("stroke", "#382504");
  turretBase.setAttribute("stroke-width", "2.5");
  rotorGroup.appendChild(turretBase);

  // Central decorative spinner cross handles
  for (let s = 0; s < 4; s++) {
    const spokeAngle = s * 45;
    const pA = polar(CX, CY, bevelConeRadius - 6, spokeAngle);
    const pB = polar(CX, CY, bevelConeRadius - 6, spokeAngle + 180);

    const spoke = document.createElementNS("http://www.w3.org/2000/svg", "line");
    spoke.setAttribute("x1", pA.x.toFixed(1));
    spoke.setAttribute("y1", pA.y.toFixed(1));
    spoke.setAttribute("x2", pB.x.toFixed(1));
    spoke.setAttribute("y2", pB.y.toFixed(1));
    spoke.setAttribute("stroke", "#ffea80");
    spoke.setAttribute("stroke-width", "3.2");
    spoke.setAttribute("stroke-linecap", "round");
    spoke.setAttribute("opacity", "0.8");
    rotorGroup.appendChild(spoke);

    // Acorn finial handles
    const pin = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    pin.setAttribute("cx", pA.x.toFixed(1));
    pin.setAttribute("cy", pA.y.toFixed(1));
    pin.setAttribute("r", "4");
    pin.setAttribute("fill", "#ffd700");
    pin.setAttribute("stroke", "#5e450b");
    pin.setAttribute("stroke-width", "1");
    rotorGroup.appendChild(pin);
  }

  // Central Turret Core Hub
  const centerCore = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  centerCore.setAttribute("cx", String(CX));
  centerCore.setAttribute("cy", String(CY));
  centerCore.setAttribute("r", String(centerHubRadius));
  centerCore.setAttribute("fill", "#0a1e16");
  centerCore.setAttribute("stroke", "url(#brassRimGrad)");
  centerCore.setAttribute("stroke-width", "3.5");
  rotorGroup.appendChild(centerCore);

  svg.appendChild(rotorGroup);

  // DYNAMIC 3D BALL LAYER
  const ballGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  ballGroup.setAttribute("class", "wheel-ball-group");

  // Dynamic projected soft drop-shadow
  const ballShadow = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
  ballShadow.setAttribute("rx", "6.5");
  ballShadow.setAttribute("ry", "4.5");
  ballShadow.setAttribute("fill", "rgba(0, 0, 0, 0.65)");
  ballShadow.setAttribute("filter", "blur(1.5px)");
  ballGroup.appendChild(ballShadow);

  // 3D Ivory Ball Body
  const ballBody = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  ballBody.setAttribute("r", "7.0");
  ballBody.setAttribute("fill", "url(#ivoryBallGrad)");
  ballBody.setAttribute("stroke", "rgba(0, 0, 0, 0.35)");
  ballBody.setAttribute("stroke-width", "0.6");
  ballGroup.appendChild(ballBody);

  // Specular Highlight
  const ballShine = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  ballShine.setAttribute("r", "2.2");
  ballShine.setAttribute("fill", "rgba(255, 255, 255, 0.9)");
  ballGroup.appendChild(ballShine);

  svg.appendChild(ballGroup);
  wrapper.appendChild(svg);

  // CENTER RESULT BADGE
  const badge = document.createElement("div");
  badge.className = `wheel-center-badge ${spinning ? "spinning" : ""}`;

  if (spinning) {
    badge.innerHTML = `<span class="badge-spinner"></span>`;
  } else if (resultLabel && resultLabel !== "—") {
    let col = winningColor;
    if (!col) {
      const numVal = resultLabel === "00" ? "00" : Number(resultLabel);
      col = colorOf(numVal);
    }
    const bgCol = col === "green" ? "#168a4d" : col === "red" ? "#c83228" : col === "black" ? "#111417" : "var(--felt-panel)";
    badge.style.background = bgCol;
    badge.style.borderColor = "#d4af37";
    badge.style.boxShadow = "0 0 16px rgba(212, 175, 55, 0.85)";
    badge.textContent = String(resultLabel);
  } else {
    badge.textContent = "—";
  }
  wrapper.appendChild(badge);

  // Position ball with dynamic 3D elevation and shadow
  function setBallPosition(x, y, radius = 7.0, hopElevation = 0) {
    ballGroup.style.display = "block";
    ballBody.setAttribute("cx", x.toFixed(2));
    ballBody.setAttribute("cy", y.toFixed(2));
    ballBody.setAttribute("r", radius.toFixed(2));

    // When the ball hops off the wheel, its shadow pulls away down-right and blurs
    const sOffX = 2.5 + hopElevation * 0.45;
    const sOffY = 3.5 + hopElevation * 0.65;
    const sRx = radius * 0.9 + hopElevation * 0.3;
    const sRy = radius * 0.65 + hopElevation * 0.2;
    const blur = 1.2 + hopElevation * 0.3;
    const opacity = Math.max(0.35, 0.68 - hopElevation * 0.025);

    ballShadow.setAttribute("cx", (x + sOffX).toFixed(2));
    ballShadow.setAttribute("cy", (y + sOffY).toFixed(2));
    ballShadow.setAttribute("rx", sRx.toFixed(2));
    ballShadow.setAttribute("ry", sRy.toFixed(2));
    ballShadow.setAttribute("filter", `blur(${blur.toFixed(1)}px)`);
    ballShadow.setAttribute("fill", `rgba(0, 0, 0, ${opacity.toFixed(2)})`);

    ballShine.setAttribute("cx", (x - radius * 0.32).toFixed(2));
    ballShine.setAttribute("cy", (y - radius * 0.32).toFixed(2));
    ballShine.setAttribute("r", (radius * 0.28).toFixed(2));
  }

  // Find target pocket index from result or rotation
  let targetIdx = 0;
  const lookupVal = targetResult !== null ? targetResult : resultLabel;
  if (lookupVal && lookupVal !== "—" && lookupVal !== "…") {
    const numVal = lookupVal === "00" ? "00" : Number(lookupVal);
    const foundIdx = order.indexOf(numVal);
    if (foundIdx !== -1) targetIdx = foundIdx;
  } else {
    // Deduce targetIdx from target rotation angle:
    // (360 - targetAngle) % 360 = rotation % 360
    const desiredTargetAngle = (360 - (rotation % 360) + 360) % 360;
    const approxIdx = Math.round((desiredTargetAngle - seg / 2) / seg);
    targetIdx = (approxIdx + n) % n;
  }

  const targetPocketAngle = targetIdx * seg + seg / 2;

  // If idle, place ball in the winning pocket or top center
  if (!spinning) {
    const finalScreenAngle = (targetPocketAngle + rotation) % 360;
    const p = polar(CX, CY, pocketCenterRadius, finalScreenAngle);
    setBallPosition(p.x, p.y, 6.8, 0);
  }

  // ADVANCED REAL-TIME 2-BODY PHYSICS SIMULATION LOOP WITH CASINO BOUNCES
  if (spinning) {
    const totalDuration = duration;
    const startTime = performance.now();

    const startWheel = initialRot;
    const targetWheel = rotation;
    const wheelDelta = targetWheel - startWheel;

    // Trackable ball speed: ~3.2 gentle counter-clockwise revolutions over duration
    const ballTotalRevs = -3.25;
    const initialBallAngle = 0; // Starts from 12 o'clock

    let animFrameId = null;

    function frame(now) {
      const elapsed = now - startTime;
      const progress = Math.min(1, Math.max(0, elapsed / totalDuration));

      // 1. Dynamic Wheel Rotor Deceleration
      const wheelEase = easeOutCubic(progress);
      const currentWheelRot = startWheel + wheelDelta * wheelEase;
      rotorGroup.setAttribute("transform", `rotate(${currentWheelRot.toFixed(2)}, ${CX}, ${CY})`);

      // Current screen angle of target pocket at this instant
      const currentPocketScreenAngle = (currentWheelRot + targetPocketAngle) % 360;

      // 2. Dynamic Pointer Oscillation (Ticking Frequency tied to angular velocity)
      const wheelSpeed = (1 - progress) * 20;
      const pointerTick = Math.sin(now * 0.07) * Math.min(8, wheelSpeed * 0.6);
      pointer.style.transform = `translateX(-50%) rotate(${pointerTick.toFixed(1)}deg)`;

      // 3. Multi-Stage Realistic Casino Ball Trajectory with Authentic Bounces
      let ballR = ballTrackRadius;
      let ballAngle = 0;
      let hopElevation = 0;

      // Monotonically decelerating base angular curve for the entire orbital phase
      // Strictly decreasing derivative gives authentic physical friction with zero speed spikes
      function baseBallAngle(p) {
        return initialBallAngle + ballTotalRevs * 360 * (1 - Math.pow(1 - p, 1.8));
      }

      if (progress < 0.45) {
        // -------------------------------------------------------------
        // STAGE 1: Smooth Outer Rim Track Glide (Trackable human speed)
        // -------------------------------------------------------------
        ballR = ballTrackRadius;
        ballAngle = baseBallAngle(progress);
        hopElevation = 0;
      } else if (progress < 0.70) {
        // -------------------------------------------------------------
        // STAGE 2: Centrifugal Decay & Deflector Diamond Obstacle Cross
        // Smoothly slips down the bowl cone with continuous natural deceleration
        // -------------------------------------------------------------
        const t2 = (progress - 0.45) / (0.70 - 0.45);
        // Smoothstep interpolation (zero radial jerk at boundaries)
        const rEase = t2 * t2 * (3 - 2 * t2);
        ballR = ballTrackRadius - (ballTrackRadius - pocketCenterRadius) * rEase;

        // Subtle radial vibration as ball grazes brass diamond deflectors
        const deflectorVibe = Math.sin(t2 * Math.PI * 4) * (1 - t2) * t2 * 2.6;
        ballR += deflectorVibe;

        // Base angle strictly shares the continuous smooth deceleration curve
        ballAngle = baseBallAngle(progress);
        // Gentle micro-elevation when crossing deflector pins
        hopElevation = Math.max(0, Math.sin(t2 * Math.PI * 2) * (1 - t2) * 1.2);
      } else {
        // -------------------------------------------------------------
        // STAGE 3: Pocket Strike, Multi-Fret Bouncing & Final Lock-In
        // -------------------------------------------------------------
        const t3 = (progress - 0.70) / (1 - 0.70); // 0 to 1 over bounce phase

        // 3 Consecutive Physical Casino Bounces:
        // Bounce 1: Initial energetic hop over brass frets (t3: 0 -> 0.42)
        // Bounce 2: Rebound off adjacent pocket wall (t3: 0.42 -> 0.75)
        // Bounce 3: Micro-chatter settling into pocket (t3: 0.75 -> 1.0)

        let angularSkip = 0;
        let radialBounce = 0;

        if (t3 < 0.42) {
          const u = t3 / 0.42;
          hopElevation = Math.sin(u * Math.PI) * 13.0; // 13px 3D hop height
          radialBounce = Math.sin(u * Math.PI) * 7.0;
          // Skips ahead +1.8 pockets
          angularSkip = Math.sin(u * Math.PI * 0.9) * (seg * 1.8);
        } else if (t3 < 0.75) {
          const u = (t3 - 0.42) / 0.33;
          hopElevation = Math.sin(u * Math.PI) * 6.5; // 6.5px secondary hop
          radialBounce = -Math.sin(u * Math.PI) * 4.0;
          // Rebounds back -0.85 pockets
          angularSkip = -Math.sin(u * Math.PI) * (seg * 0.85);
        } else {
          const u = (t3 - 0.75) / 0.25;
          hopElevation = Math.sin(u * Math.PI) * 2.2; // 2.2px micro rattle
          radialBounce = Math.sin(u * Math.PI * 2) * 1.5;
          angularSkip = Math.sin(u * Math.PI) * (seg * 0.25);
        }

        ballR = pocketCenterRadius + radialBounce;

        // Smoothly blend into the moving wheel target pocket position
        const stage3EntryAngle = baseBallAngle(0.70);
        const settleConvergence = easeOutCubic(t3);

        // Normalize angular delta to target pocket angle
        let deltaToTarget = (currentPocketScreenAngle - (stage3EntryAngle % 360));
        while (deltaToTarget > 180) deltaToTarget -= 360;
        while (deltaToTarget < -180) deltaToTarget += 360;

        ballAngle = stage3EntryAngle + deltaToTarget * settleConvergence + angularSkip;
      }

      // Compute Cartesian Coordinates & 3D Ball Size
      const bp = polar(CX, CY, ballR, ballAngle);
      const ballScale = 6.8 + hopElevation * 0.12;

      setBallPosition(bp.x, bp.y, ballScale, hopElevation);

      if (progress < 1) {
        animFrameId = requestAnimationFrame(frame);
      } else {
        // Spin Complete: Lock ball strictly in center of winning pocket
        pointer.style.transform = "translateX(-50%) rotate(0deg)";
        const finalScreenAngle = (targetPocketAngle + targetWheel) % 360;
        const finalP = polar(CX, CY, pocketCenterRadius, finalScreenAngle);
        setBallPosition(finalP.x, finalP.y, 6.8, 0);
      }
    }

    animFrameId = requestAnimationFrame(frame);
  }

  return { wrapper, svg, badge };
}

