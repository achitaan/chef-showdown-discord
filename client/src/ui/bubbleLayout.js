// Pure screen-space layout solver for customer order speech bubbles.
// Guarantees zero post-clamp overlaps across narrow portrait and short landscape viewports
// while preserving every dish icon through progressive compaction ('normal' -> 'tight' -> 'grid2')
// before ever falling back to compact '+N' chips, and prioritizing targeted/queued customers.

function boxOf(cx, cy, w, bodyH, ringH) {
  const bottom = cy - 8;
  return {
    left: cx - w / 2,
    right: cx + w / 2,
    top: bottom - bodyH - ringH,
    bottom,
  };
}

function findCollision(cx, cy, w, bodyH, ringH, placed, obstacles, padX, padY) {
  const left = cx - w / 2;
  const right = cx + w / 2;
  const bottom = cy - 8;
  const top = bottom - bodyH - ringH;
  for (let i = 0; i < placed.length; i++) {
    const o = placed[i];
    if (left - padX < o.right && right + padX > o.left && top - padY < o.bottom && bottom + padY > o.top) {
      return o;
    }
  }
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (left - 2 < o.right && right + 2 > o.left && top - 2 < o.bottom && bottom + 2 > o.top) {
      return o;
    }
  }
  return null;
}

function defaultHudObstacles(vw, vh) {
  if (vw <= 560) {
    // Portrait HUD: centered score/hearts/round pill at top + Quit button top-right
    return [
      { left: vw / 2 - 66, right: vw / 2 + 66, top: 0, bottom: 94 },
      { left: vw - 82, right: vw, top: 0, bottom: 52 },
    ];
  }
  // Landscape HUD: top-left score/hearts/round card + top-right Quit button + L/R hand slots
  const compact = vh <= 480;
  return [
    { left: 0, right: compact ? 124 : 134, top: 0, bottom: compact ? 92 : 102 },
    { left: vw - (compact ? 84 : 96), right: vw, top: 0, bottom: compact ? 50 : 58 },
    { left: vw - (compact ? 58 : 66), right: vw, top: compact ? 50 : 58, bottom: compact ? 164 : 184 },
  ];
}

function clamp(v, lo, hi) {
  return lo > hi ? (lo + hi) / 2 : (v < lo ? lo : v > hi ? hi : v);
}

function dimsForMode(it, mode, scale, baseIconPx, baseRingPx, basePadH, basePadV) {
  const count = Math.max(1, it.iconCount || 1);
  let cols = count;
  let rows = 1;
  let iconPx = baseIconPx;
  let gap = 3;
  let padH = basePadH;
  let padV = basePadV;
  let extraW = 0;

  if (mode === 'chip' && count > 1) {
    cols = 1;
    rows = 1;
    gap = 2;
    extraW = 22;
  } else if (mode === 'grid2') {
    if (it.delivery || count >= 4) {
      cols = Math.min(3, count);
      rows = Math.ceil(count / 3);
    } else if (count === 3) {
      cols = 2;
      rows = 2;
    } else {
      cols = count;
      rows = 1;
    }
    iconPx = 21;
    gap = 1.5;
    padH = 8;
    padV = 15;
  } else if (mode === 'tight') {
    cols = it.delivery ? Math.min(3, count) : count;
    rows = it.delivery ? Math.max(1, Math.ceil(count / 3)) : 1;
    iconPx = 22;
    gap = 1.5;
    padH = 8;
    padV = 15;
  } else {
    // 'normal'
    cols = it.delivery ? Math.min(3, count) : count;
    rows = it.delivery ? Math.max(1, Math.ceil(count / 3)) : 1;
  }

  const rawW = Math.max(40, cols * iconPx + Math.max(0, cols - 1) * gap + padH + 5 + extraW + 3);
  const rawBodyH = rows * iconPx + Math.max(0, rows - 1) * gap + padV + 5;
  return {
    cols,
    rows,
    w: rawW * scale,
    bodyH: rawBodyH * scale,
    ringH: baseRingPx * scale,
  };
}

function tryPlaceAtScale(items, vw, vh, scale, baseIconPx, baseRingPx, basePadH, basePadV, modes, obstacles, priorityIdx, priorityScaleFloor) {
  const padEdge = 4;
  const padX = 4;
  const padY = 4;

  const specs = new Array(items.length);
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const mode = modes[i] || 'normal';
    const isPriority = i === priorityIdx;
    const itemScale = isPriority && priorityScaleFloor > scale ? priorityScaleFloor : scale;
    const { cols, rows, w, bodyH, ringH } = dimsForMode(it, mode, itemScale, baseIconPx, baseRingPx, basePadH, basePadV);
    const minX = padEdge + w / 2;
    const maxX = vw - padEdge - w / 2;
    const minY = padEdge + bodyH + ringH + 8;
    // Keep bubbles above the customer's counter line so they never drop onto the kitchen floor
    const maxY = Math.max(minY, Math.min(vh - padEdge, it.anchorY + 6));
    specs[i] = {
      idx: i,
      anchorX: it.anchorX,
      anchorY: it.anchorY,
      bx: clamp(it.anchorX, minX, maxX),
      by: clamp(it.anchorY, minY, maxY),
      w,
      bodyH,
      ringH,
      cols,
      rows,
      minX,
      maxX,
      minY,
      maxY,
      scale: itemScale,
      layoutMode: mode,
      compactChip: mode === 'chip' && (it.iconCount || 1) > 1,
      expanded: isPriority,
    };
  }

  // Gentle outward nudge for immediately adjacent overlapping pairs on the same row
  for (let i = 0; i < specs.length - 1; i++) {
    const a = specs[i];
    const b = specs[i + 1];
    if (Math.abs(a.anchorY - b.anchorY) > 40) continue;
    const needed = (a.w + b.w) / 2 + padX + 2;
    const gap = b.bx - a.bx;
    if (gap < needed) {
      const push = Math.min(18, (needed - gap) / 2);
      if (!a.expanded) a.bx = clamp(a.bx - push, a.minX, a.maxX);
      if (!b.expanded) b.bx = clamp(b.bx + push, b.minX, b.maxX);
    }
  }

  // Place prioritized (targeted/queued/focused) bubble FIRST so others compact around it
  const order = new Array(specs.length);
  let k = 0;
  if (priorityIdx >= 0 && priorityIdx < specs.length) {
    order[k++] = priorityIdx;
  }
  for (let i = 0; i < specs.length; i++) {
    if (i !== priorityIdx) order[k++] = i;
  }

  const placed = [];
  for (let oi = 0; oi < order.length; oi++) {
    const s = specs[order[oi]];
    let chosenX = s.bx;
    let chosenY = s.by;
    let clear = findCollision(chosenX, chosenY, s.w, s.bodyH, s.ringH, placed, obstacles, padX, padY) === null;

    if (!clear) {
      // Collect deterministic candidate (cx, cy) positions, clamp every candidate FIRST,
      // then verify collision-free via findCollision (post-clamp!).
      let bestDist = Infinity;
      const testCandidate = (rx, ry) => {
        const cx = clamp(rx, s.minX, s.maxX);
        const cy = clamp(ry, s.minY, s.maxY);
        if (findCollision(cx, cy, s.w, s.bodyH, s.ringH, placed, obstacles, padX, padY) !== null) return;
        const dx = cx - s.anchorX;
        const dy = cy - s.anchorY;
        const belowPenalty = cy > s.anchorY + 2 ? 220 : 0;
        const score = Math.abs(dx) * 1.45 + Math.abs(dy) + belowPenalty;
        if (score < bestDist) {
          bestDist = score;
          chosenX = cx;
          chosenY = cy;
          clear = true;
        }
      };

      const yTiers = [s.by];
      let highestAbove = s.by;
      for (let j = 0; j < placed.length; j++) {
        const o = placed[j];
        yTiers.push(o.top - padY + 8);
        yTiers.push(o.by);
        if (s.bx - s.w / 2 - padX < o.right && s.bx + s.w / 2 + padX > o.left) {
          const aboveY = o.top - padY + 8;
          if (aboveY < highestAbove) highestAbove = aboveY;
        }
      }
      yTiers.push(highestAbove);
      yTiers.push(s.minY);

      const xSlots = [s.bx, s.anchorX, s.minX, s.maxX];
      for (let j = 0; j < placed.length; j++) {
        const o = placed[j];
        xSlots.push(o.right + s.w / 2 + padX + 1);
        xSlots.push(o.left - s.w / 2 - padX - 1);
      }
      for (let j = 0; j < obstacles.length; j++) {
        const o = obstacles[j];
        xSlots.push(o.right + s.w / 2 + 4);
        xSlots.push(o.left - s.w / 2 - 4);
      }

      for (let yi = 0; yi < yTiers.length; yi++) {
        const ry = yTiers[yi];
        for (let xi = 0; xi < xSlots.length; xi++) {
          testCandidate(xSlots[xi], ry);
        }
      }
    }

    if (!clear) return null;

    // Final post-clamp safety assertion
    chosenX = clamp(chosenX, s.minX, s.maxX);
    chosenY = clamp(chosenY, s.minY, s.maxY);
    if (findCollision(chosenX, chosenY, s.w, s.bodyH, s.ringH, placed, obstacles, padX, padY) !== null) {
      return null;
    }

    s.bx = chosenX;
    s.by = chosenY;
    const box = boxOf(chosenX, chosenY, s.w, s.bodyH, s.ringH);
    placed.push({ ...box, by: chosenY });
  }

  return specs;
}

/**
 * Pure screen-space layout solver for customer order bubbles.
 * Input items: [{ id, anchorX, anchorY, slotIndex, iconCount, delivery, ... }]
 * Options: { vw, vh, longCounter, obstacles, priorityId }
 * Returns array (same length, sorted left-to-right with original item reference `.item`)
 * where every returned `{ bx, by, w, bodyH, ringH, scale, layoutMode, compactChip, expanded, tailPct, lift }`
 * is guaranteed collision-free after viewport clamping.
 */
export function resolveBubbleLayout(rawItems, opts = {}) {
  if (!rawItems || rawItems.length === 0) return [];
  const vw = Math.max(200, Number(opts.vw) || 910);
  const vh = Math.max(200, Number(opts.vh) || 512);
  const compactW = vw <= 560;
  const compactH = vh <= 540;
  const tinyH = vh <= 480;
  const longCounter = Boolean(opts.longCounter);
  const baseScale = (compactW || tinyH) ? 0.82 : compactH ? 0.84 : 1;
  const baseIconPx = (compactW || tinyH) ? 27 : (longCounter && !compactH ? 37 : 31);
  const baseRingPx = longCounter && !compactW && !compactH ? 14 : 17;
  const basePadH = (compactW || tinyH) ? 10 : 12;
  const basePadV = (compactW || tinyH) ? 17 : 20;
  const obstacles = Array.isArray(opts.obstacles) ? opts.obstacles : defaultHudObstacles(vw, vh);

  // Sort left-to-right deterministically
  const items = rawItems.slice().sort((a, b) => a.anchorX - b.anchorX || (a.slotIndex ?? 0) - (b.slotIndex ?? 0));
  const priorityId = opts.priorityId ?? null;
  const priorityIdx = priorityId != null ? items.findIndex((it) => it.id === priorityId) : -1;

  let solved = null;

  // 1. Standard full-item layout ('normal') across progressive scale steps
  const normalModes = items.map(() => 'normal');
  const scaleSteps = [1, 0.88, 0.76, 0.66, 0.56];
  for (let i = 0; i < scaleSteps.length && !solved; i++) {
    solved = tryPlaceAtScale(items, vw, vh, baseScale * scaleSteps[i], baseIconPx, baseRingPx, basePadH, basePadV, normalModes, obstacles, priorityIdx, 0);
  }

  // 2. Tight full-item layout ('tight'): smaller icons and tighter padding, EVERY item still visible
  if (!solved) {
    const tightModes = items.map(() => 'tight');
    const tightScales = [1, 0.88, 0.78, 0.68, 0.58];
    for (let i = 0; i < tightScales.length && !solved; i++) {
      solved = tryPlaceAtScale(items, vw, vh, baseScale * tightScales[i], baseIconPx, baseRingPx, basePadH, basePadV, tightModes, obstacles, priorityIdx, 0);
    }
  }

  // 3. 2-row compact grid ('grid2'): wraps 3-item orders to 2x2 and 4-6 item orders to 3x2, EVERY item still visible
  if (!solved) {
    const gridModes = items.map((it) => ((it.iconCount || 1) >= 3 ? 'grid2' : 'tight'));
    const gridScales = [1, 0.88, 0.76, 0.66, 0.56];
    for (let i = 0; i < gridScales.length && !solved; i++) {
      solved = tryPlaceAtScale(items, vw, vh, baseScale * gridScales[i], baseIconPx, baseRingPx, basePadH, basePadV, gridModes, obstacles, priorityIdx, 0);
    }
  }

  // 4. Last-resort compact '+N' chip fallback: if a customer is targeted/queued (priorityIdx),
  //    keep THAT bubble fully expanded ('grid2'/'tight') with priority placement and compact others around it.
  if (!solved) {
    const chipModes = items.map((it, idx) => {
      if (idx === priorityIdx) return (it.iconCount || 1) >= 3 ? 'grid2' : 'tight';
      return (it.iconCount || 1) > 1 ? 'chip' : 'tight';
    });
    const chipScales = [0.88, 0.78, 0.68, 0.58, 0.48, 0.40];
    const prioFloor = priorityIdx >= 0 ? baseScale * 0.76 : 0;
    for (let i = 0; i < chipScales.length && !solved; i++) {
      solved = tryPlaceAtScale(items, vw, vh, baseScale * chipScales[i], baseIconPx, baseRingPx, basePadH, basePadV, chipModes, obstacles, priorityIdx, prioFloor);
    }
    // Retry at uniform scale if elevated priority scale couldn't fit
    for (let i = 0; i < chipScales.length && !solved; i++) {
      solved = tryPlaceAtScale(items, vw, vh, baseScale * chipScales[i], baseIconPx, baseRingPx, basePadH, basePadV, chipModes, obstacles, priorityIdx, 0);
    }
    // Retry without HUD obstacles before packed grid fallback
    if (!solved && obstacles.length > 0) {
      for (let i = 0; i < chipScales.length && !solved; i++) {
        solved = tryPlaceAtScale(items, vw, vh, baseScale * chipScales[i], baseIconPx, baseRingPx, basePadH, basePadV, chipModes, [], priorityIdx, 0);
      }
    }
  }

  // 5. Deterministic packed grid fallback (guaranteed zero overlap even at extreme stress;
  //    preserves full expanded ticket on row 0 if priorityIdx is set).
  if (!solved) {
    const s = 0.44;
    const out = new Array(items.length);
    let nextTop = 4;
    if (priorityIdx >= 0) {
      const it = items[priorityIdx];
      const pMode = (it.iconCount || 1) >= 3 ? 'grid2' : 'tight';
      const pScale = 0.68;
      const d = dimsForMode(it, pMode, pScale, baseIconPx, baseRingPx, basePadH, basePadV);
      const bx = clamp(it.anchorX, 4 + d.w / 2, vw - 4 - d.w / 2);
      const by = nextTop + d.bodyH + d.ringH + 8;
      out[priorityIdx] = {
        idx: priorityIdx, anchorX: it.anchorX, anchorY: it.anchorY,
        bx, by, w: d.w, bodyH: d.bodyH, ringH: d.ringH, scale: pScale,
        layoutMode: pMode, compactChip: false, expanded: true,
      };
      nextTop = by - 8 + 6;
    }
    const others = [];
    for (let i = 0; i < items.length; i++) {
      if (i !== priorityIdx) others.push(i);
    }
    const cols = Math.max(1, Math.min(others.length, Math.floor((vw - 12) / 38)));
    const cellW = (vw - 12) / Math.max(1, cols);
    for (let oi = 0; oi < others.length; oi++) {
      const i = others[oi];
      const it = items[i];
      const row = Math.floor(oi / cols);
      const col = oi % cols;
      const w = 34;
      const bodyH = 28;
      const ringH = 8;
      const bx = 6 + col * cellW + cellW / 2;
      const by = nextTop + (row + 1) * (bodyH + ringH + 6) + 8;
      out[i] = {
        idx: i, anchorX: it.anchorX, anchorY: it.anchorY,
        bx, by, w, bodyH, ringH, scale: s,
        layoutMode: (it.iconCount || 1) > 1 ? 'chip' : 'tight',
        compactChip: (it.iconCount || 1) > 1,
        expanded: false,
      };
    }
    solved = out;
  }

  return solved.map((s) => {
    const item = items[s.idx];
    const lift = Math.max(0, Math.round(s.anchorY - s.by));
    const tailPct = clamp(50 + ((s.anchorX - s.bx) / Math.max(1, s.w)) * 100, 16, 84);
    return {
      item,
      bx: s.bx,
      by: s.by,
      w: s.w,
      bodyH: s.bodyH,
      ringH: s.ringH,
      scale: Number(s.scale.toFixed(3)),
      layoutMode: s.layoutMode,
      compactChip: s.compactChip,
      expanded: s.expanded,
      lift,
      tailPct,
    };
  });
}

/**
 * Pure screen-space positioner for the high-z-index full-order popover.
 * Clamps cleanly inside (vw, vh) and prefers above the bubble, flipping below if near top edge.
 */
export function computePopoverPosition(bubble, iconCount, delivery, vw, vh) {
  const count = Math.max(1, iconCount || 1);
  const cols = delivery || count >= 4 ? Math.min(3, count) : Math.min(3, count);
  const rows = Math.max(1, Math.ceil(count / cols));
  const width = Math.min(Math.max(118, vw - 12), Math.max(118, cols * 60 + 22));
  const height = Math.min(Math.max(76, vh - 12), rows * 52 + 38);
  const minTop = vw <= 560 && vh >= 320 ? 98 : 6;
  const bTop = bubble.by - 8 - bubble.bodyH - bubble.ringH;
  const aboveTop = bTop - height - 8;
  const belowTop = bubble.by + 8;
  const preferAbove = aboveTop >= minTop || belowTop + height > vh - 6;
  const top = clamp(preferAbove ? aboveTop : belowTop, minTop, Math.max(minTop, vh - height - 6));
  const left = clamp(bubble.bx - width / 2, 6, vw - width - 6);
  return { left, top, width, height, placement: preferAbove ? 'above' : 'below' };
}
