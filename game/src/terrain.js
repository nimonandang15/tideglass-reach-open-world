'use strict';
/* Tideglass Reach — terrain.
   Island shapes, land/water tests, and the deterministic scatter of trees,
   rocks, houses, stalls and shore dressing that makes each biome read at a
   glance. Generation runs once at boot from fixed seeds. */
(function (TR) {

/* Signed shape value for one island: below 1 is inside the coast. The sine
   wobble breaks the ellipse into bays and headlands. */
TR.islandShape = function (isl, x, y) {
  const dx = (x - isl.x) / isl.rx;
  const dy = (y - isl.y) / isl.ry;
  const ang = Math.atan2(dy, dx);
  const wob = 1 + isl.wobble * Math.sin(ang * 3 + isl.seed) +
              isl.wobble * 0.6 * Math.sin(ang * 5 + isl.seed * 2.7) +
              isl.wobble * 0.35 * Math.sin(ang * 8 + isl.seed * 5.1);
  return Math.sqrt(dx * dx + dy * dy) / wob;
};

/* Which island (if any) owns a point, and how deep inland it sits.
   depth 0 is the waterline, 1 is the island heart. */
TR.landAt = function (x, y) {
  let best = null, bestShape = 1;
  for (const isl of TR.ISLANDS) {
    const s = TR.islandShape(isl, x, y);
    if (s < bestShape) { bestShape = s; best = isl; }
  }
  if (!best) return null;
  return { island: best, shape: bestShape, depth: 1 - bestShape };
};
TR.isLand = function (x, y, margin) {
  const m = margin || 0;
  for (const isl of TR.ISLANDS) {
    if (TR.islandShape(isl, x, y) < 1 - m) return true;
  }
  return false;
};
/* Bridges count as land for feet and hooves. */
TR.onBridge = function (x, y) {
  for (const b of TR.BRIDGES) {
    const vx = b.x2 - b.x1, vy = b.y2 - b.y1;
    const len2 = vx * vx + vy * vy;
    let t = ((x - b.x1) * vx + (y - b.y1) * vy) / len2;
    t = TR.clamp(t, 0, 1);
    const px = b.x1 + vx * t, py = b.y1 + vy * t;
    if (TR.dist2(x, y, px, py) < 34 * 34) return b;
  }
  return null;
};
TR.walkable = function (x, y) {
  if (x < 30 || y < 30 || x > TR.WORLD_W - 30 || y > TR.WORLD_H - 30) return false;
  return TR.isLand(x, y, 0.012) || !!TR.onBridge(x, y);
};
TR.sailable = function (x, y) {
  if (x < 40 || y < 40 || x > TR.WORLD_W - 40 || y > TR.WORLD_H - 40) return false;
  return !TR.isLand(x, y, -0.015);
};
TR.nearestShore = function (x, y) {
  let best = null, bestD = 1e12;
  for (let a = 0; a < Math.PI * 2; a += 0.35) {
    for (let r = 40; r < 900; r += 40) {
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (TR.walkable(px, py)) {
        const d = r * r;
        if (d < bestD) { bestD = d; best = { x: px, y: py }; }
        break;
      }
    }
  }
  return best;
};
TR.nearestWater = function (x, y) {
  let best = null, bestD = 1e12;
  for (let a = 0; a < Math.PI * 2; a += 0.3) {
    for (let r = 40; r < 900; r += 40) {
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (TR.sailable(px, py)) {
        const d = r * r;
        if (d < bestD) { bestD = d; best = { x: px, y: py }; }
        break;
      }
    }
  }
  return best;
};

/* Scatter helpers ------------------------------------------------------- */
function scatter(rng, isl, count, minDepth, maxDepth, avoid) {
  const out = [];
  let guard = count * 40;
  while (out.length < count && guard-- > 0) {
    const a = rng() * Math.PI * 2;
    const rr = Math.sqrt(rng());
    const x = isl.x + Math.cos(a) * isl.rx * rr;
    const y = isl.y + Math.sin(a) * isl.ry * rr;
    const s = TR.islandShape(isl, x, y);
    if (s > 1 - minDepth || s < 1 - maxDepth) continue;
    let ok = true;
    for (const p of avoid) {
      if (TR.dist2(x, y, p.x, p.y) < (p.r || 90) * (p.r || 90)) { ok = false; break; }
    }
    if (ok) out.push({ x: x, y: y, s: 0.75 + rng() * 0.6, rot: rng() * Math.PI * 2, v: rng() });
  }
  return out;
}
function nearRoad(x, y, pad) {
  for (const road of TR.ROADS) {
    for (let i = 0; i + 1 < road.length; i++) {
      const ax = road[i][0], ay = road[i][1], bx = road[i + 1][0], by = road[i + 1][1];
      const vx = bx - ax, vy = by - ay;
      const len2 = vx * vx + vy * vy || 1;
      let t = ((x - ax) * vx + (y - ay) * vy) / len2;
      t = TR.clamp(t, 0, 1);
      if (TR.dist2(x, y, ax + vx * t, ay + vy * t) < pad * pad) return true;
    }
  }
  return false;
}

/* Houses are placed by hand around the town and villages so streets read
   clearly; roof colours rotate through a harbour palette. */
const ROOFS = ['#b84a3e', '#8c5a8c', '#3e7a8c', '#c87a2e', '#5e7a3e', '#a83e5e'];
const WALLS = ['#f4e8d2', '#eed9b8', '#e8dcc8', '#f0e2cc', '#e2d4ba'];
function house(x, y, w, h, i, roof) {
  return { x: x, y: y, w: w, h: h, roof: roof || ROOFS[i % ROOFS.length],
           wall: WALLS[i % WALLS.length], chimney: i % 3 !== 1, seed: i * 1.37 };
}
TR.HOUSES = [
  house(760, 2010, 92, 70, 0), house(880, 1990, 104, 76, 1), house(1010, 2020, 88, 68, 2),
  house(730, 2140, 84, 64, 3), house(1050, 2150, 96, 72, 4), house(790, 2280, 90, 66, 5),
  house(950, 2300, 100, 74, 6), house(1080, 2280, 82, 62, 7), house(660, 2240, 78, 60, 8),
  house(1180, 2100, 86, 64, 9), house(900, 1880, 80, 60, 10), house(640, 1900, 76, 58, 11),
  house(960, 820, 84, 64, 12, '#3e6e4e'), house(1150, 780, 78, 60, 13, '#2e5a44'),
  house(1120, 1020, 80, 62, 14, '#3e6e4e'), house(900, 980, 72, 56, 15, '#5a4a7a'),
  house(2280, 2240, 82, 62, 16, '#c87a2e'), house(2460, 2220, 76, 58, 17, '#b86a2e'),
  house(2420, 2520, 80, 60, 18, '#c87a2e'),
  house(2380, 700, 80, 62, 19, '#7a8ca8'), house(2720, 760, 84, 64, 20, '#5e7a9a'),
  house(3520, 2080, 78, 60, 21, '#4e6e3e'), house(4060, 2120, 76, 58, 22, '#3e5e44'),
  house(3720, 1020, 82, 62, 23, '#6e3e2e'), house(4080, 980, 78, 60, 24, '#8c4a2e'),
];
TR.STALLS = [
  { x: 840, y: 2100, c: '#c84a5e' }, { x: 930, y: 2080, c: '#2ea8a0' },
  { x: 870, y: 2220, c: '#e8a83e' }, { x: 980, y: 2210, c: '#7a5aa8' },
  { x: 790, y: 2190, c: '#4e9a5e' }, { x: 2380, y: 2400, c: '#d98a3e' },
];

/* Build every decorative layer once. Counts are generous: a screenshot
   should feel like a lived-in world, not an empty board. */
TR.generateTerrain = function () {
  const rng = TR.makeRng(20261226);
  const avoid = TR.LANDMARKS.map(function (lm) { return { x: lm.x, y: lm.y, r: 120 }; })
    .concat(TR.HOUSES.map(function (h) { return { x: h.x, y: h.y, r: 95 }; }))
    .concat([{ x: 900, y: 2150, r: 190 }, { x: 2350, y: 2320, r: 150 }]);
  const trees = [], rocks = [], flowers = [], tufts = [], reeds = [], cacti = [], palms = [], peaks = [], shells = [];

  for (const isl of TR.ISLANDS) {
    const irng = TR.makeRng(isl.seed * 7919);
    const treeCount = { town: 90, pine: 300, dune: 26, snow: 170, marsh: 190, ember: 60 }[isl.biome];
    for (const t of scatter(irng, isl, treeCount, 0.10, 0.92, avoid)) {
      if (nearRoad(t.x, t.y, 52)) continue;
      t.biome = isl.biome;
      trees.push(t);
    }
    for (const r of scatter(irng, isl, isl.biome === 'ember' ? 110 : 55, 0.06, 0.9, avoid)) {
      r.biome = isl.biome; rocks.push(r);
    }
    for (const f of scatter(irng, isl, isl.biome === 'dune' ? 30 : 150, 0.12, 0.85, avoid)) {
      f.biome = isl.biome;
      f.c = ['#f28bb4', '#ffd166', '#ffffff', '#c39bd3', '#ff8c66'][Math.floor(irng() * 5)];
      flowers.push(f);
    }
    for (const g of scatter(irng, isl, 220, 0.08, 0.9, [])) { g.biome = isl.biome; tufts.push(g); }
    for (const sh of scatter(irng, isl, 46, 0.005, 0.07, [])) shells.push(sh);
    if (isl.biome === 'marsh') {
      for (const rd of scatter(irng, isl, 210, 0.03, 0.55, avoid)) reeds.push(rd);
    }
    if (isl.biome === 'dune') {
      for (const c of scatter(irng, isl, 70, 0.12, 0.85, avoid)) cacti.push(c);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + irng() * 0.3;
        palms.push({ x: 2350 + Math.cos(a) * (120 + irng() * 60), y: 2320 + Math.sin(a) * (95 + irng() * 45),
                     s: 0.9 + irng() * 0.5, rot: a, v: irng() });
      }
    }
    if (isl.biome === 'town' || isl.biome === 'dune') {
      for (const p of scatter(irng, isl, 22, 0.04, 0.4, avoid)) palms.push(p);
    }
    if (isl.biome === 'snow' || isl.biome === 'ember' || isl.biome === 'pine') {
      const peakCount = isl.biome === 'snow' ? 26 : 12;
      for (const p of scatter(irng, isl, peakCount, 0.34, 0.8, avoid)) {
        p.biome = isl.biome; p.s *= 1.45; peaks.push(p);
      }
    }
  }
  /* The Snowpeak summit and Ember caldera get hero peaks by hand. */
  peaks.push({ x: 2520, y: 520, s: 2.5, rot: 0.4, v: 0.5, biome: 'snow' });
  peaks.push({ x: 2360, y: 610, s: 1.9, rot: 1.2, v: 0.3, biome: 'snow' });
  peaks.push({ x: 2760, y: 600, s: 2.0, rot: 2.1, v: 0.7, biome: 'snow' });
  peaks.push({ x: 3980, y: 660, s: 2.1, rot: 0.9, v: 0.4, biome: 'ember' });

  const byY = function (a, b) { return a.y - b.y; };
  trees.sort(byY); rocks.sort(byY); peaks.sort(byY); palms.sort(byY); cacti.sort(byY);
  return { trees: trees, rocks: rocks, flowers: flowers, tufts: tufts, reeds: reeds,
           cacti: cacti, palms: palms, peaks: peaks, shells: shells, rngState: rng() };
};

/* Tideglass shards: a ring of shore pickups plus a few inland treasures. */
TR.shardSpots = function () {
  const rng = TR.makeRng(987654);
  const spots = [];
  for (const isl of TR.ISLANDS) {
    for (let i = 0; i < 5; i++) {
      const a = rng() * Math.PI * 2;
      const x = isl.x + Math.cos(a) * isl.rx * 0.82;
      const y = isl.y + Math.sin(a) * isl.ry * 0.82;
      if (TR.isLand(x, y, 0.02)) spots.push({ x: x, y: y, taken: false, phase: rng() * 6.28 });
    }
  }
  spots.push({ x: 760, y: 2320, taken: false, phase: 1 });
  spots.push({ x: 700, y: 2260, taken: false, phase: 2 });
  spots.push({ x: 820, y: 2380, taken: false, phase: 3 });
  spots.push({ x: 2560, y: 760, taken: false, phase: 4 });
  spots.push({ x: 4180, y: 680, taken: false, phase: 5 });
  return spots;
};

/* Crab and sprite spawn points: beaches first, dark shores second. */
TR.enemySpots = function () {
  const rng = TR.makeRng(13579);
  const spots = [];
  for (const isl of TR.ISLANDS) {
    for (let i = 0; i < 4; i++) {
      const a = rng() * Math.PI * 2;
      const x = isl.x + Math.cos(a) * isl.rx * 0.86;
      const y = isl.y + Math.sin(a) * isl.ry * 0.86;
      if (TR.isLand(x, y, 0.01)) {
        spots.push({ x: x, y: y, kind: isl.biome === 'marsh' || isl.biome === 'ember' ? 'sprite' : 'crab' });
      }
    }
  }
  return spots;
};

})(window.TR);
