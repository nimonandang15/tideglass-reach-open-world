'use strict';
/* Tideglass Reach — world rendering.
   A storybook top-down archipelago: animated water, layered island shores,
   roads and bridges, hundreds of trees, houses with lit windows, fourteen
   landmark painters, weather, and the day/night light that ties it together.
   Everything is culled to the camera view. */
(function (TR) {

function islandPath(ctx, isl, scale) {
  ctx.beginPath();
  const steps = 72;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wob = 1 + isl.wobble * Math.sin(a * 3 + isl.seed) +
                isl.wobble * 0.6 * Math.sin(a * 5 + isl.seed * 2.7) +
                isl.wobble * 0.35 * Math.sin(a * 8 + isl.seed * 5.1);
    const x = isl.x + Math.cos(a) * isl.rx * wob * scale;
    const y = isl.y + Math.sin(a) * isl.ry * wob * scale;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}
function inView(G, x, y, pad) {
  const hw = 640 / G.cam.zoom + (pad || 90);
  const hh = 400 / G.cam.zoom + (pad || 90);
  return x > G.cam.x - hw && x < G.cam.x + hw && y > G.cam.y - hh && y < G.cam.y + hh;
}
TR.inView = inView;

/* Water: deep base, drifting current bands, foam flecks and wave arcs.
   The pattern is a function of position and time, so it never tiles visibly. */
function drawWater(ctx, G) {
  const t = G.time;
  const grad = ctx.createLinearGradient(0, G.cam.y - 700, 0, G.cam.y + 700);
  const night = G.nightFactor;
  grad.addColorStop(0, night > 0.5 ? '#14405e' : '#3593bd');
  grad.addColorStop(0.55, night > 0.5 ? '#0f3350' : '#2a7fae');
  grad.addColorStop(1, night > 0.5 ? '#0a2842' : '#1f6a96');
  ctx.fillStyle = grad;
  const hw = 700 / G.cam.zoom, hh = 460 / G.cam.zoom;
  ctx.fillRect(G.cam.x - hw, G.cam.y - hh, hw * 2, hh * 2);
  /* current bands */
  ctx.save();
  ctx.globalAlpha = 0.10;
  ctx.fillStyle = '#bfeaf2';
  for (let i = 0; i < 7; i++) {
    const y = G.cam.y - hh + ((i * 173 + t * 14) % (hh * 2));
    ctx.beginPath();
    ctx.ellipse(G.cam.x + Math.sin(i * 2.4 + t * 0.11) * hw * 0.4, y, hw * 0.75, 26 + i * 5, 0.04, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  /* wave arcs on a jittered grid */
  ctx.strokeStyle = 'rgba(220,245,250,0.5)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  const cell = 118;
  const x0 = Math.floor((G.cam.x - hw) / cell) * cell;
  const y0 = Math.floor((G.cam.y - hh) / cell) * cell;
  for (let gx = x0; gx < G.cam.x + hw; gx += cell) {
    for (let gy = y0; gy < G.cam.y + hh; gy += cell) {
      const h = Math.sin(gx * 0.013 + gy * 0.017) * 43758.5;
      const jx = (h - Math.floor(h)) * 60 - 30;
      const jy = (Math.sin(gx * 0.021 - gy * 0.011) * 0.5 + 0.5) * 54 - 27;
      const x = gx + jx + Math.sin(t * 0.9 + gx * 0.01 + gy * 0.008) * 7;
      const y = gy + jy + Math.cos(t * 0.7 + gx * 0.006) * 4;
      if (TR.isLand(x, y, -0.01)) continue;
      const w = 17 + ((h * 7) % 13);
      ctx.globalAlpha = 0.28 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.6 + gx * 0.02 + gy * 0.013));
      ctx.beginPath();
      ctx.arc(x, y, w, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + w * 0.9, y + 9, w * 0.55, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawIsland(ctx, G, isl) {
  if (!inView(G, isl.x, isl.y, Math.max(isl.rx, isl.ry))) return;
  const t = G.time;
  /* shallows and animated foam edge */
  islandPath(ctx, isl, 1.085 + Math.sin(t * 1.1 + isl.seed) * 0.006);
  ctx.fillStyle = 'rgba(140,220,225,0.4)';
  ctx.fill();
  islandPath(ctx, isl, 1.035);
  ctx.fillStyle = 'rgba(240,252,248,0.75)';
  ctx.fill();
  islandPath(ctx, isl, 1.0);
  ctx.fillStyle = isl.sand;
  ctx.fill();
  /* wet-sand band */
  islandPath(ctx, isl, 0.965);
  ctx.fillStyle = 'rgba(190,160,105,0.35)';
  ctx.fill();
  /* grass heart with a darker inner meadow */
  islandPath(ctx, isl, 0.925);
  ctx.fillStyle = isl.grass;
  ctx.fill();
  islandPath(ctx, isl, 0.76);
  ctx.fillStyle = isl.grass2;
  ctx.globalAlpha = 0.55;
  ctx.fill();
  ctx.globalAlpha = 1;
  islandPath(ctx, isl, 0.5);
  ctx.fillStyle = isl.dark;
  ctx.globalAlpha = 0.20;
  ctx.fill();
  ctx.globalAlpha = 1;
  if (isl.biome === 'ember') {
    /* lava cracks glow through the black rock */
    ctx.save();
    islandPath(ctx, isl, 0.9); ctx.clip();
    ctx.strokeStyle = 'rgba(255,120,40,0.75)';
    ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    const rng = TR.makeRng(isl.seed * 31);
    for (let i = 0; i < 14; i++) {
      let x = isl.x + (rng() - 0.5) * isl.rx * 1.3;
      let y = isl.y + (rng() - 0.5) * isl.ry * 1.3;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (rng() - 0.5) * 130; y += (rng() - 0.5) * 90;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  if (isl.biome === 'marsh') {
    /* still ponds among the reeds */
    ctx.fillStyle = 'rgba(90,160,170,0.65)';
    const rng = TR.makeRng(isl.seed * 47);
    for (let i = 0; i < 9; i++) {
      const x = isl.x + (rng() - 0.5) * isl.rx * 1.25;
      const y = isl.y + (rng() - 0.5) * isl.ry * 1.25;
      if (!TR.isLand(x, y, 0.12)) continue;
      ctx.beginPath();
      ctx.ellipse(x, y, 46 + rng() * 60, 24 + rng() * 30, rng() * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(230,250,245,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, 30 + rng() * 34, 13 + rng() * 14, 0, Math.PI * 1.1, Math.PI * 1.8);
      ctx.stroke();
    }
  }
  if (isl.biome === 'dune') {
    /* dune ridges */
    ctx.strokeStyle = 'rgba(196,154,74,0.55)';
    ctx.lineWidth = 5; ctx.lineCap = 'round';
    const rng = TR.makeRng(isl.seed * 59);
    for (let i = 0; i < 12; i++) {
      const x = isl.x + (rng() - 0.5) * isl.rx * 1.35;
      const y = isl.y + (rng() - 0.5) * isl.ry * 1.35;
      if (!TR.isLand(x, y, 0.1)) continue;
      ctx.beginPath();
      ctx.arc(x, y, 60 + rng() * 90, Math.PI * 1.05, Math.PI * 1.75);
      ctx.stroke();
    }
  }
}

function drawRoads(ctx, G) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const road of TR.ROADS) {
    ctx.strokeStyle = 'rgba(150,116,72,0.85)';
    ctx.lineWidth = 30;
    ctx.beginPath();
    road.forEach(function (p, i) { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
    ctx.stroke();
    ctx.strokeStyle = '#d9bd8a';
    ctx.lineWidth = 22;
    ctx.beginPath();
    road.forEach(function (p, i) { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150,116,72,0.5)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([4, 26]);
    ctx.beginPath();
    road.forEach(function (p, i) { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  /* bridges: planks, rails and posts over the channels */
  for (const b of TR.BRIDGES) {
    const ang = Math.atan2(b.y2 - b.y1, b.x2 - b.x1);
    const len = TR.dist(b.x1, b.y1, b.x2, b.y2);
    ctx.save();
    ctx.translate(b.x1, b.y1); ctx.rotate(ang);
    ctx.fillStyle = 'rgba(18,52,72,0.35)';
    ctx.fillRect(0, -16, len, 44);
    ctx.fillStyle = '#9a6c40';
    ctx.fillRect(0, -22, len, 44);
    ctx.fillStyle = '#b8844e';
    for (let x = 4; x < len; x += 26) ctx.fillRect(x, -21, 20, 42);
    ctx.strokeStyle = '#6e4a28'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(len, -22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 22); ctx.lineTo(len, 22); ctx.stroke();
    ctx.fillStyle = '#5a3a20';
    for (let x = 10; x < len; x += 64) {
      ctx.fillRect(x, -28, 7, 12); ctx.fillRect(x, 17, 7, 12);
    }
    ctx.restore();
    if (inView(G, (b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, 60)) {
      drawLabel(ctx, (b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2 - 44, b.name, '#d9f2f2', G);
    }
  }
}

function drawLabel(ctx, x, y, text, color, G) {
  ctx.save();
  const fs = TR.clamp(16 / (G ? G.cam.zoom : 1), 15, 24);
  ctx.font = '700 ' + fs + 'px Georgia, serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 20;
  ctx.fillStyle = 'rgba(24,38,48,0.66)';
  TR.roundRect(ctx, x - w / 2, y - fs * 0.85, w, fs * 1.45, fs * 0.7);
  ctx.fill();
  ctx.fillStyle = color || '#ffe9bd';
  ctx.fillText(text, x, y + fs * 0.28);
  ctx.restore();
}
TR.drawWorldLabel = drawLabel;

/* Vegetation and scatter painters --------------------------------------- */
function drawTree(ctx, t, time) {
  const s = t.s;
  const sway = Math.sin(time * 1.3 + t.x * 0.01 + t.y * 0.013) * 2.2;
  TR.drawShadow(ctx, t.x + 8 * s, t.y + 4, 24 * s, 7 * s, 0.22);
  ctx.save(); ctx.translate(t.x, t.y);
  if (t.biome === 'pine' || t.biome === 'snow') {
    ctx.fillStyle = '#5a3a24';
    ctx.fillRect(-3.4 * s, -16 * s, 6.8 * s, 16 * s);
    const greens = t.biome === 'snow' ? ['#2e5a4a', '#38684f', '#44805c'] : ['#27603c', '#2f7347', '#3c8a54'];
    for (let i = 0; i < 3; i++) {
      const w = (30 - i * 7) * s, yBase = (-14 - i * 20) * s, yTop = yBase - 34 * s;
      ctx.fillStyle = greens[i];
      ctx.beginPath();
      ctx.moveTo(-w, yBase);
      ctx.quadraticCurveTo(-w * 0.4 + sway, (yBase + yTop) / 2, sway * 1.4, yTop);
      ctx.quadraticCurveTo(w * 0.4 + sway, (yBase + yTop) / 2, w, yBase);
      ctx.quadraticCurveTo(0, yBase + 7 * s, -w, yBase);
      ctx.fill();
      if (t.biome === 'snow') {
        ctx.fillStyle = 'rgba(245,250,252,0.9)';
        ctx.beginPath();
        ctx.moveTo(-w * 0.55, yBase - 12 * s);
        ctx.quadraticCurveTo(sway * 1.4, yTop, w * 0.55, yBase - 12 * s);
        ctx.quadraticCurveTo(0, yBase - 4 * s, -w * 0.55, yBase - 12 * s);
        ctx.fill();
      }
    }
  } else if (t.biome === 'ember') {
    ctx.strokeStyle = '#33261e'; ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(4 * s, -26 * s, -8 * s + sway, -44 * s); ctx.stroke();
    ctx.lineWidth = 3.4 * s;
    ctx.beginPath(); ctx.moveTo(2 * s, -22 * s); ctx.lineTo(20 * s + sway, -40 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-2 * s, -30 * s); ctx.lineTo(-22 * s + sway, -46 * s); ctx.stroke();
    ctx.fillStyle = 'rgba(255,120,40,0.85)';
    ctx.beginPath(); ctx.arc(-8 * s + sway, -46 * s, 3.4 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(20 * s + sway, -42 * s, 2.8 * s, 0, Math.PI * 2); ctx.fill();
  } else {
    const greens = t.biome === 'marsh' ? ['#3d6e3a', '#4d8448', '#5f9c54'] :
                   t.biome === 'dune' ? ['#7a9a4e', '#8fae58', '#a4c068'] :
                   ['#3e7d3a', '#4c9446', '#62ad52'];
    ctx.fillStyle = '#6e4a2a';
    ctx.beginPath();
    ctx.moveTo(-4.4 * s, 0); ctx.lineTo(-2.6 * s, -26 * s);
    ctx.lineTo(2.6 * s, -26 * s); ctx.lineTo(4.4 * s, 0);
    ctx.closePath(); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + t.rot;
      const cx = Math.cos(a) * 15 * s + sway, cy = -44 * s + Math.sin(a) * 10 * s;
      ctx.fillStyle = greens[i % 3];
      ctx.beginPath(); ctx.arc(cx, cy, (17 - (i % 2) * 3) * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = greens[2];
    ctx.beginPath(); ctx.arc(sway, -52 * s, 18 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,220,0.35)';
    ctx.beginPath(); ctx.arc(-6 * s + sway, -60 * s, 8 * s, 0, Math.PI * 2); ctx.fill();
    if (t.v > 0.82) {
      ctx.fillStyle = '#e84a5e';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc((Math.sin(i * 2.4 + t.rot) * 17) * s + sway, (-44 + Math.cos(i * 1.9) * 13) * s, 2.8 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}
function drawPalm(ctx, p, time) {
  const s = p.s;
  const sway = Math.sin(time * 1.5 + p.x * 0.02) * 3;
  TR.drawShadow(ctx, p.x + 10, p.y + 4, 22 * s, 6 * s, 0.2);
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(s, s);
  ctx.strokeStyle = '#8a6534'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(7, -30, 15 + sway * 0.4, -56); ctx.stroke();
  ctx.strokeStyle = '#3e8a4e'; ctx.lineWidth = 4.4;
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI * 0.92 + (i / 6) * Math.PI * 0.95;
    const ex = 15 + sway * 0.4 + Math.cos(a) * 34;
    const ey = -56 + Math.sin(a) * 22 + 13;
    ctx.beginPath();
    ctx.moveTo(15 + sway * 0.4, -56);
    ctx.quadraticCurveTo(15 + Math.cos(a) * 22, -64 + Math.sin(a) * 14, ex, ey);
    ctx.stroke();
  }
  ctx.fillStyle = '#6e4a2a';
  ctx.beginPath(); ctx.arc(12 + sway * 0.4, -52, 4.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(19 + sway * 0.4, -51, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function drawPeak(ctx, p) {
  const s = p.s;
  TR.drawShadow(ctx, p.x + 16 * s, p.y + 6, 44 * s, 10 * s, 0.2);
  ctx.save(); ctx.translate(p.x, p.y);
  const rock = p.biome === 'ember' ? '#4a3a34' : p.biome === 'snow' ? '#8aa4b8' : '#6e7a72';
  const rockDark = p.biome === 'ember' ? '#382a26' : p.biome === 'snow' ? '#6e8aa2' : '#556259';
  ctx.fillStyle = rock;
  ctx.beginPath();
  ctx.moveTo(-46 * s, 0); ctx.lineTo(-14 * s, -62 * s); ctx.lineTo(2 * s, -86 * s);
  ctx.lineTo(20 * s, -58 * s); ctx.lineTo(46 * s, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = rockDark;
  ctx.beginPath();
  ctx.moveTo(2 * s, -86 * s); ctx.lineTo(20 * s, -58 * s); ctx.lineTo(46 * s, 0); ctx.lineTo(6 * s, 0);
  ctx.closePath(); ctx.fill();
  if (p.biome === 'snow') {
    ctx.fillStyle = '#f6fafc';
    ctx.beginPath();
    ctx.moveTo(-15 * s, -60 * s); ctx.lineTo(2 * s, -86 * s); ctx.lineTo(19 * s, -58 * s);
    ctx.lineTo(10 * s, -50 * s); ctx.lineTo(2 * s, -58 * s); ctx.lineTo(-6 * s, -49 * s);
    ctx.closePath(); ctx.fill();
  }
  if (p.biome === 'ember') {
    ctx.fillStyle = 'rgba(255,120,40,0.9)';
    ctx.beginPath(); ctx.ellipse(2 * s, -80 * s, 9 * s, 4.4 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,140,50,0.8)'; ctx.lineWidth = 2.6 * s;
    ctx.beginPath(); ctx.moveTo(2 * s, -78 * s); ctx.lineTo(-4 * s, -40 * s); ctx.lineTo(4 * s, -8 * s); ctx.stroke();
  }
  ctx.restore();
}
function drawRock(ctx, r) {
  const s = r.s;
  ctx.save(); ctx.translate(r.x, r.y);
  ctx.fillStyle = r.biome === 'ember' ? '#4e4038' : r.biome === 'snow' ? '#aebfcc' : '#8a948c';
  ctx.beginPath();
  ctx.moveTo(-14 * s, 2 * s); ctx.lineTo(-8 * s, -10 * s); ctx.lineTo(3 * s, -14 * s);
  ctx.lineTo(13 * s, -6 * s); ctx.lineTo(15 * s, 2 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.beginPath();
  ctx.moveTo(-8 * s, -10 * s); ctx.lineTo(3 * s, -14 * s); ctx.lineTo(6 * s, -6 * s); ctx.lineTo(-4 * s, -4 * s);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawCactus(ctx, c) {
  const s = c.s;
  TR.drawShadow(ctx, c.x + 6, c.y + 3, 13 * s, 4.4 * s, 0.2);
  ctx.save(); ctx.translate(c.x, c.y); ctx.scale(s, s);
  ctx.fillStyle = '#3e8a5a';
  TR.roundRect(ctx, -6, -44, 12, 44, 6); ctx.fill();
  TR.roundRect(ctx, -19, -32, 8, 20, 4); ctx.fill();
  ctx.fillRect(-19, -18, 13, 7);
  TR.roundRect(ctx, 11, -38, 8, 24, 4); ctx.fill();
  ctx.fillRect(6, -20, 13, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(-3.4, -42, 3, 40);
  ctx.fillStyle = '#f28bb4';
  ctx.beginPath(); ctx.arc(0, -47, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/* Buildings -------------------------------------------------------------- */
function drawHouse(ctx, h, G) {
  const x = h.x, y = h.y, w = h.w, hh = h.h;
  TR.drawShadow(ctx, x + 10, y + hh * 0.42, w * 0.58, 13, 0.24);
  ctx.save(); ctx.translate(x, y);
  /* walls */
  ctx.fillStyle = h.wall;
  ctx.fillRect(-w / 2, -hh * 0.32, w, hh * 0.74);
  ctx.fillStyle = 'rgba(120,90,60,0.18)';
  ctx.fillRect(-w / 2, hh * 0.3, w, hh * 0.12);
  /* timber framing */
  ctx.strokeStyle = 'rgba(110,74,42,0.65)'; ctx.lineWidth = 3;
  ctx.strokeRect(-w / 2, -hh * 0.32, w, hh * 0.74);
  ctx.beginPath(); ctx.moveTo(-w / 6, -hh * 0.32); ctx.lineTo(-w / 6, hh * 0.42); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w / 6, -hh * 0.32); ctx.lineTo(w / 6, hh * 0.42); ctx.stroke();
  /* roof with shingle rows */
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(-w * 0.62, -hh * 0.3);
  ctx.lineTo(0, -hh * 0.98);
  ctx.lineTo(w * 0.62, -hh * 0.3);
  ctx.quadraticCurveTo(0, -hh * 0.16, -w * 0.62, -hh * 0.3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2.2;
  for (let i = 1; i <= 3; i++) {
    const t = i / 4;
    ctx.beginPath();
    ctx.moveTo(-w * 0.62 * (1 - t), -hh * (0.3 + 0.68 * t));
    ctx.quadraticCurveTo(0, -hh * (0.2 + 0.68 * t), w * 0.62 * (1 - t), -hh * (0.3 + 0.68 * t));
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(-w * 0.62, -hh * 0.3); ctx.lineTo(0, -hh * 0.98); ctx.lineTo(-w * 0.1, -hh * 0.3);
  ctx.closePath(); ctx.fill();
  if (h.chimney) {
    ctx.fillStyle = '#9a6a58';
    ctx.fillRect(w * 0.24, -hh * 0.92, 11, 24);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    const puff = (G.time * 0.35 + h.seed) % 1;
    ctx.beginPath();
    ctx.arc(w * 0.24 + 5 + puff * 12, -hh * 0.92 - 8 - puff * 26, 5 + puff * 7, 0, Math.PI * 2);
    ctx.fill();
  }
  /* door and glowing windows */
  ctx.fillStyle = '#6e4a2a';
  TR.roundRect(ctx, -9, hh * 0.02, 18, hh * 0.4, 8); ctx.fill();
  ctx.fillStyle = '#e8a83e';
  ctx.beginPath(); ctx.arc(5, hh * 0.22, 2.2, 0, Math.PI * 2); ctx.fill();
  const lit = G.nightFactor > 0.25 || G.hour > 17 || G.hour < 7;
  for (const wx of [-w * 0.34, w * 0.34]) {
    ctx.fillStyle = lit ? '#ffd98c' : '#9fc8d8';
    ctx.fillRect(wx - 8, -hh * 0.14, 16, 18);
    ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 2.4;
    ctx.strokeRect(wx - 8, -hh * 0.14, 16, 18);
    ctx.beginPath(); ctx.moveTo(wx, -hh * 0.14); ctx.lineTo(wx, -hh * 0.14 + 18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(wx - 8, -hh * 0.14 + 9); ctx.lineTo(wx + 8, -hh * 0.14 + 9); ctx.stroke();
    /* flower box */
    ctx.fillStyle = '#7a4a2a'; ctx.fillRect(wx - 10, -hh * 0.14 + 18, 20, 5);
    ctx.fillStyle = '#e84a7a';
    for (let f = 0; f < 4; f++) {
      ctx.beginPath(); ctx.arc(wx - 7 + f * 4.6, -hh * 0.14 + 17, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}
function drawStall(ctx, st, time) {
  TR.drawShadow(ctx, st.x + 6, st.y + 16, 42, 9, 0.24);
  ctx.save(); ctx.translate(st.x, st.y);
  ctx.fillStyle = '#8a6534';
  ctx.fillRect(-34, -6, 68, 22);
  ctx.fillStyle = '#a87c48';
  ctx.fillRect(-34, -6, 68, 6);
  /* goods: fruit piles and jars */
  const goods = ['#e84a5e', '#e8a83e', '#7ab84e', '#a85e8c'];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = goods[i];
    for (let j = 0; j < 4; j++) {
      ctx.beginPath();
      ctx.arc(-24 + i * 16 + (j % 2) * 6, -10 - Math.floor(j / 2) * 6, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-36, 14); ctx.lineTo(-36, -44); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(36, 14); ctx.lineTo(36, -44); ctx.stroke();
  /* striped awning, fluttering */
  const fl = Math.sin(time * 3 + st.x) * 2;
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#f7ead0' : st.c;
    ctx.beginPath();
    const x0 = -44 + i * 14.7;
    ctx.moveTo(x0, -42 + fl * (i % 2));
    ctx.lineTo(x0 + 14.7, -42 + fl * ((i + 1) % 2));
    ctx.lineTo(x0 + 11, -62);
    ctx.lineTo(x0 + 3, -62);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

/* Landmarks -------------------------------------------------------------- */
function drawLanternPost(ctx, x, y, lit, time, big) {
  const s = big ? 1.5 : 1;
  TR.drawShadow(ctx, x + 4, y + 3, 15 * s, 5 * s, 0.24);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = '#4a3a2e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -52); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -52); ctx.quadraticCurveTo(12, -56, 14, -46); ctx.stroke();
  ctx.fillStyle = '#6e5a44';
  ctx.beginPath(); ctx.ellipse(0, 1, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  if (lit) {
    const flicker = 0.9 + Math.sin(time * 9 + x) * 0.1;
    const glow = ctx.createRadialGradient(14, -36, 3, 14, -36, 74 * flicker);
    glow.addColorStop(0, 'rgba(255,210,120,0.65)');
    glow.addColorStop(0.5, 'rgba(255,180,80,0.22)');
    glow.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(14, -36, 74 * flicker, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#33333c';
  ctx.fillRect(6, -48, 16, 22);
  ctx.beginPath(); ctx.moveTo(4, -48); ctx.lineTo(14, -56); ctx.lineTo(24, -48); ctx.closePath(); ctx.fill();
  ctx.fillStyle = lit ? '#ffd98c' : '#5a6a72';
  ctx.fillRect(9, -44.5, 10, 15);
  if (lit) {
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath(); ctx.ellipse(14, -37, 3.2, 5, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function drawLandmark(ctx, lm, G) {
  const t = G.time;
  ctx.save(); ctx.translate(lm.x, lm.y);
  switch (lm.kind) {
    case 'lighthouse': {
      TR.drawShadow(ctx, 14, 8, 46, 12, 0.26);
      ctx.fillStyle = '#8a948c';
      ctx.beginPath(); ctx.ellipse(0, 4, 52, 18, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#c84a4a' : '#f6f1e4';
        const y0 = -i * 34, w0 = 30 - i * 2.4, w1 = 30 - (i + 1) * 2.4;
        ctx.beginPath();
        ctx.moveTo(-w0, y0); ctx.lineTo(w0, y0); ctx.lineTo(w1, y0 - 34); ctx.lineTo(-w1, y0 - 34);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#33333c';
      ctx.fillRect(-22, -186, 44, 10);
      const beamOn = G.nightFactor > 0.15 || G.hour > 16.5 || G.hour < 7.5;
      if (beamOn) {
        const a = t * 0.45;
        for (const dir of [0, Math.PI]) {
          const grad = ctx.createLinearGradient(0, -196, Math.cos(a + dir) * 430, -196 + Math.sin(a + dir) * 120);
          grad.addColorStop(0, 'rgba(255,230,160,0.5)');
          grad.addColorStop(1, 'rgba(255,230,160,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, -196);
          ctx.lineTo(Math.cos(a + dir - 0.09) * 430, -196 + Math.sin(a + dir - 0.09) * 430 * 0.32);
          ctx.lineTo(Math.cos(a + dir + 0.09) * 430, -196 + Math.sin(a + dir + 0.09) * 430 * 0.32);
          ctx.closePath(); ctx.fill();
        }
      }
      ctx.fillStyle = '#ffd98c';
      ctx.fillRect(-13, -204, 26, 20);
      ctx.strokeStyle = '#33333c'; ctx.lineWidth = 3;
      ctx.strokeRect(-13, -204, 26, 20);
      ctx.beginPath(); ctx.moveTo(0, -204); ctx.lineTo(0, -184); ctx.stroke();
      ctx.fillStyle = '#c84a4a';
      ctx.beginPath(); ctx.moveTo(-19, -204); ctx.lineTo(0, -228); ctx.lineTo(19, -204); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6e4a2a';
      TR.roundRect(ctx, -9, -30, 18, 30, 8); ctx.fill();
      ctx.fillStyle = '#ffd98c';
      ctx.fillRect(-5, -96, 10, 13); ctx.fillRect(-5, -142, 10, 13);
      break;
    }
    case 'windmill': {
      TR.drawShadow(ctx, 12, 8, 44, 12, 0.25);
      ctx.fillStyle = '#e8dcc0';
      ctx.beginPath();
      ctx.moveTo(-34, 0); ctx.lineTo(-20, -118); ctx.lineTo(20, -118); ctx.lineTo(34, 0);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(110,74,42,0.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-28, -40); ctx.lineTo(28, -40); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-24, -80); ctx.lineTo(24, -80); ctx.stroke();
      ctx.fillStyle = '#8c5a3e';
      ctx.beginPath(); ctx.moveTo(-27, -118); ctx.lineTo(0, -146); ctx.lineTo(27, -118); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6e4a2a';
      TR.roundRect(ctx, -10, -34, 20, 34, 9); ctx.fill();
      ctx.fillStyle = '#ffd98c';
      ctx.fillRect(-7, -96, 14, 16);
      ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 2.4; ctx.strokeRect(-7, -96, 14, 16);
      /* rotating sails */
      ctx.save(); ctx.translate(0, -128); ctx.rotate(t * 0.55);
      for (let i = 0; i < 4; i++) {
        ctx.save(); ctx.rotate((i / 4) * Math.PI * 2);
        ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -86); ctx.stroke();
        ctx.fillStyle = 'rgba(247,234,208,0.95)';
        ctx.beginPath();
        ctx.moveTo(2, -84); ctx.lineTo(30, -78); ctx.lineTo(28, -34); ctx.lineTo(2, -38);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(110,74,42,0.6)'; ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#c84a4a';
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    }
    case 'market': {
      ctx.fillStyle = 'rgba(190,160,110,0.5)';
      ctx.beginPath(); ctx.ellipse(0, 10, 120, 52, 0, 0, Math.PI * 2); ctx.fill();
      /* fountain */
      TR.drawShadow(ctx, 6, 16, 46, 12, 0.22);
      ctx.fillStyle = '#9ab4bc';
      ctx.beginPath(); ctx.ellipse(0, 6, 48, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5ab8d4';
      ctx.beginPath(); ctx.ellipse(0, 3, 40, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8aa4ac';
      ctx.fillRect(-5, -34, 10, 36);
      ctx.beginPath(); ctx.ellipse(0, -34, 17, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(200,240,250,0.9)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(0, -44);
        ctx.quadraticCurveTo(i * 13, -52 - Math.abs(i) * -2, i * 17, -8 + Math.abs(i) * 3);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd98c';
      ctx.beginPath(); ctx.arc(0, -48, 5.4, 0, Math.PI * 2); ctx.fill();
      /* bunting between poles */
      for (const px of [-105, 105]) {
        ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(px, 14); ctx.lineTo(px, -64); ctx.stroke();
      }
      const cols = ['#c84a5e', '#e8a83e', '#2ea8a0', '#7a5aa8', '#4e9a5e'];
      ctx.strokeStyle = 'rgba(90,64,40,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-105, -64); ctx.quadraticCurveTo(0, -34, 105, -64); ctx.stroke();
      for (let i = 0; i < 11; i++) {
        const u = i / 10;
        const bx = -105 + u * 210;
        const by = -64 + Math.sin(u * Math.PI) * 27;
        ctx.fillStyle = cols[i % 5];
        ctx.beginPath();
        ctx.moveTo(bx - 8, by); ctx.lineTo(bx + 8, by); ctx.lineTo(bx, by + 17 + Math.sin(t * 4 + i) * 2);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'dock': {
      ctx.fillStyle = '#9a6c40';
      ctx.fillRect(-16, -10, 34, 150);
      ctx.fillStyle = '#b8844e';
      for (let y = -6; y < 140; y += 22) ctx.fillRect(-15, y, 32, 17);
      ctx.fillStyle = '#5a3a20';
      for (const py of [6, 56, 106, 138]) {
        ctx.beginPath(); ctx.arc(-20, py, 6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(22, py, 6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#c89a5e';
      ctx.fillRect(-44, -30, 24, 22); ctx.fillRect(-40, -50, 20, 19);
      ctx.strokeStyle = '#8a6534'; ctx.lineWidth = 2;
      ctx.strokeRect(-44, -30, 24, 22); ctx.strokeRect(-40, -50, 20, 19);
      ctx.fillStyle = '#8a5a34';
      ctx.beginPath(); ctx.ellipse(38, -22, 11, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5a3a20';
      ctx.beginPath(); ctx.ellipse(38, -27, 11, 4, 0, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case 'chapel': case 'shrine': case 'storm': {
      const storm = lm.kind === 'storm';
      const snow = lm.kind === 'shrine';
      TR.drawShadow(ctx, 10, 10, 62, 14, 0.26);
      ctx.fillStyle = storm ? '#5a5a6e' : snow ? '#c8d8e2' : '#d8cbb2';
      ctx.beginPath(); ctx.ellipse(0, 8, 78, 26, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = storm ? 'rgba(255,233,140,0.75)' : 'rgba(232,168,62,0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 8, 64, 20, 0, 0, Math.PI * 2); ctx.stroke();
      /* pillars */
      for (const px of [-46, -16, 16, 46]) {
        const ph = px === -16 || px === 16 ? 86 : 64;
        ctx.fillStyle = storm ? '#6e6e84' : snow ? '#e2edf4' : '#efe4cc';
        ctx.fillRect(px - 8, -ph, 16, ph + 6);
        ctx.fillStyle = storm ? '#4a4a5e' : '#b8a888';
        ctx.fillRect(px - 11, -ph - 8, 22, 9);
        ctx.fillRect(px - 11, 0, 22, 8);
        if (storm && px === 46) {
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.beginPath(); ctx.moveTo(px - 8, -ph); ctx.lineTo(px + 8, -ph + 26); ctx.lineTo(px + 8, -ph); ctx.fill();
        }
      }
      /* pediment */
      ctx.fillStyle = storm ? '#4a4a5e' : snow ? '#8aa4b8' : '#8c5a3e';
      ctx.beginPath();
      ctx.moveTo(-62, -88); ctx.lineTo(0, -122); ctx.lineTo(62, -88);
      ctx.lineTo(52, -80); ctx.lineTo(-52, -80);
      ctx.closePath(); ctx.fill();
      if (snow) {
        ctx.fillStyle = '#f6fafc';
        ctx.beginPath(); ctx.moveTo(-62, -88); ctx.lineTo(0, -122); ctx.lineTo(62, -88);
        ctx.lineTo(40, -92); ctx.lineTo(0, -112); ctx.lineTo(-40, -92);
        ctx.closePath(); ctx.fill();
      }
      /* altar flame / storm crystal */
      ctx.fillStyle = storm ? '#3a3a4e' : '#9a8a72';
      ctx.fillRect(-16, -26, 32, 28);
      const flame = storm ? '#9ac4ff' : '#ffb84e';
      const glow = ctx.createRadialGradient(0, -40, 3, 0, -40, 66);
      glow.addColorStop(0, storm ? 'rgba(140,190,255,0.65)' : 'rgba(255,190,90,0.65)');
      glow.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, -40, 66, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = flame;
      const fh = 20 + Math.sin(t * 7 + lm.x) * 4;
      ctx.beginPath();
      ctx.moveTo(-8, -26);
      ctx.quadraticCurveTo(-9, -40, 0, -26 - fh);
      ctx.quadraticCurveTo(9, -40, 8, -26);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff3cf';
      ctx.beginPath(); ctx.ellipse(0, -32, 3.4, 6, 0, 0, Math.PI * 2); ctx.fill();
      if (lm.kind === 'chapel') {
        ctx.strokeStyle = '#e8a83e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, -140); ctx.lineTo(0, -118); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-9, -132); ctx.lineTo(9, -132); ctx.stroke();
      }
      if (storm) {
        ctx.fillStyle = '#ffe98c';
        ctx.beginPath();
        ctx.moveTo(4, -148); ctx.lineTo(-8, -122); ctx.lineTo(-1, -122); ctx.lineTo(-5, -104);
        ctx.lineTo(9, -128); ctx.lineTo(1, -128); ctx.lineTo(9, -148);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'tower': {
      TR.drawShadow(ctx, 10, 8, 40, 11, 0.25);
      ctx.fillStyle = '#a89a84';
      ctx.beginPath();
      ctx.moveTo(-28, 0); ctx.lineTo(-20, -132); ctx.lineTo(20, -132); ctx.lineTo(28, 0);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(90,74,56,0.55)'; ctx.lineWidth = 2.4;
      for (let i = 1; i < 5; i++) {
        const y = -i * 27, w = 28 - i * 1.7;
        ctx.beginPath(); ctx.moveTo(-w, y); ctx.lineTo(w, y); ctx.stroke();
      }
      ctx.fillStyle = '#8a7a64';
      ctx.fillRect(-30, -148, 60, 18);
      for (let i = 0; i < 5; i++) ctx.fillRect(-30 + i * 13, -160, 8, 13);
      ctx.fillStyle = '#c84a4a';
      ctx.beginPath(); ctx.moveTo(-24, -160); ctx.lineTo(0, -196); ctx.lineTo(24, -160); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(0, -196); ctx.lineTo(0, -220); ctx.stroke();
      ctx.fillStyle = '#2ea8a0';
      ctx.beginPath();
      ctx.moveTo(0, -220);
      ctx.quadraticCurveTo(18, -224 + Math.sin(t * 5) * 2, 30, -216 + Math.sin(t * 5 + 1) * 3);
      ctx.quadraticCurveTo(16, -210, 0, -208);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd98c';
      ctx.fillRect(-7, -118, 14, 18); ctx.fillRect(-7, -70, 14, 18);
      ctx.fillStyle = '#6e4a2a';
      TR.roundRect(ctx, -10, -36, 20, 36, 9); ctx.fill();
      break;
    }
    case 'oasis': {
      ctx.fillStyle = 'rgba(90,190,210,0.9)';
      ctx.beginPath(); ctx.ellipse(0, 6, 104, 44, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(160,230,240,0.85)';
      ctx.beginPath(); ctx.ellipse(-14, -2, 66, 26, -0.08, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.6;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(0, 4, 34 + i * 24 + Math.sin(t * 1.6 + i) * 4, 13 + i * 10, 0, Math.PI * 1.08, Math.PI * 1.72);
        ctx.stroke();
      }
      ctx.fillStyle = '#8a948c';
      for (const rp of [[-96, 22], [92, 26], [-70, -30], [76, -34]]) {
        ctx.beginPath(); ctx.ellipse(rp[0], rp[1], 17, 10, 0.4, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'ruins': {
      TR.drawShadow(ctx, 10, 12, 74, 15, 0.22);
      ctx.fillStyle = 'rgba(214,188,140,0.8)';
      ctx.beginPath(); ctx.ellipse(0, 10, 96, 32, 0, 0, Math.PI * 2); ctx.fill();
      const cols = [[-64, 58, 0], [-34, 92, 0], [0, 40, 0.06], [34, 104, 0], [64, 66, -0.05]];
      for (const c of cols) {
        ctx.save(); ctx.translate(c[0], 6); ctx.rotate(c[2]);
        ctx.fillStyle = '#d8c8a4';
        ctx.fillRect(-10, -c[1], 20, c[1]);
        ctx.fillStyle = '#b8a67e';
        ctx.fillRect(-13, -c[1] - 9, 26, 10);
        ctx.fillRect(-13, -6, 26, 9);
        ctx.strokeStyle = 'rgba(120,100,70,0.6)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-4, -c[1]); ctx.lineTo(-4, 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(4, -c[1]); ctx.lineTo(4, 0); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#cbb98f';
      ctx.save(); ctx.translate(-6, -96); ctx.rotate(-0.03);
      ctx.fillRect(-56, -10, 112, 15);
      ctx.restore();
      ctx.fillStyle = '#d8c8a4';
      ctx.beginPath(); ctx.ellipse(52, 22, 26, 11, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-58, 26, 20, 9, -0.4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'falls': {
      ctx.fillStyle = '#7a96ac';
      ctx.beginPath();
      ctx.moveTo(-66, 26); ctx.lineTo(-40, -108); ctx.lineTo(6, -138); ctx.lineTo(48, -96); ctx.lineTo(66, 26);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f6fafc';
      ctx.beginPath();
      ctx.moveTo(-40, -108); ctx.lineTo(6, -138); ctx.lineTo(48, -96);
      ctx.lineTo(28, -92); ctx.lineTo(4, -112); ctx.lineTo(-20, -94);
      ctx.closePath(); ctx.fill();
      const grad = ctx.createLinearGradient(0, -96, 0, 30);
      grad.addColorStop(0, 'rgba(220,245,252,0.95)');
      grad.addColorStop(1, 'rgba(120,200,230,0.9)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-13, -96); ctx.lineTo(15, -96); ctx.lineTo(20, 28); ctx.lineTo(-18, 28);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const fx = -9 + i * 7;
        const off = (t * 130 + i * 37) % 118;
        ctx.beginPath(); ctx.moveTo(fx, -92 + off); ctx.lineTo(fx + 1, -74 + off); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(180,230,245,0.9)';
      ctx.beginPath(); ctx.ellipse(0, 34, 58, 17, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 6; i++) {
        const a = i * 1.1 + t * 0.8;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 34, 28 + Math.sin(a) * 7, 6 + Math.sin(t * 3 + i) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'boardwalk': {
      ctx.save(); ctx.rotate(-0.32);
      ctx.fillStyle = 'rgba(40,80,70,0.35)';
      ctx.fillRect(-150, -12, 300, 46);
      ctx.fillStyle = '#9a6c40';
      ctx.fillRect(-150, -24, 300, 46);
      ctx.fillStyle = '#b8844e';
      for (let x = -146; x < 150; x += 24) ctx.fillRect(x, -23, 19, 44);
      ctx.strokeStyle = '#6e4a28'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-150, -24); ctx.lineTo(150, -24); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-150, 22); ctx.lineTo(150, 22); ctx.stroke();
      ctx.fillStyle = '#5a3a20';
      for (let x = -140; x < 150; x += 56) { ctx.fillRect(x, -31, 7, 12); ctx.fillRect(x, 20, 7, 12); }
      ctx.restore();
      break;
    }
    case 'hut': {
      TR.drawShadow(ctx, 10, 12, 52, 13, 0.25);
      ctx.fillStyle = '#a87c48';
      ctx.beginPath(); ctx.ellipse(0, 6, 56, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8d9b8';
      ctx.beginPath(); ctx.ellipse(0, -26, 44, 40, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillRect(-44, -26, 88, 30);
      ctx.fillStyle = '#7a9a4e';
      ctx.beginPath();
      ctx.moveTo(-56, -30); ctx.quadraticCurveTo(0, -96, 56, -30);
      ctx.quadraticCurveTo(0, -44, -56, -30);
      ctx.fill();
      ctx.strokeStyle = 'rgba(70,100,50,0.7)'; ctx.lineWidth = 2.4;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 13, -38 - (3 - Math.abs(i)) * 8);
        ctx.quadraticCurveTo(i * 15, -58, i * 6, -76 + Math.abs(i) * 5);
        ctx.stroke();
      }
      ctx.fillStyle = '#5a4028';
      TR.roundRect(ctx, -11, -28, 22, 32, 10); ctx.fill();
      ctx.fillStyle = '#ffd98c';
      ctx.beginPath(); ctx.arc(26, -24, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(26, -24, 8, 0, Math.PI * 2); ctx.stroke();
      /* herb bundles */
      for (const hx of [-34, 38]) {
        ctx.strokeStyle = '#4d8448'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath(); ctx.moveTo(hx, -34); ctx.lineTo(hx + i * 6, -14); ctx.stroke();
        }
        ctx.fillStyle = '#c84a7a';
        ctx.beginPath(); ctx.arc(hx, -36, 4, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'forge': {
      TR.drawShadow(ctx, 10, 10, 58, 14, 0.28);
      ctx.fillStyle = '#5e4a42';
      ctx.beginPath(); ctx.ellipse(0, 8, 70, 24, 0, 0, Math.PI * 2); ctx.fill();
      /* stone chimney-furnace */
      ctx.fillStyle = '#7a6a62';
      ctx.beginPath();
      ctx.moveTo(-30, 4); ctx.lineTo(-22, -78); ctx.lineTo(22, -78); ctx.lineTo(30, 4);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(50,40,36,0.6)'; ctx.lineWidth = 2.4;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(-28 + i, -i * 20); ctx.lineTo(28 - i, -i * 20); ctx.stroke();
      }
      ctx.fillStyle = '#4a3a34';
      ctx.fillRect(-14, -104, 28, 28);
      const smoke = (t * 0.3) % 1;
      ctx.fillStyle = 'rgba(220,220,225,0.5)';
      ctx.beginPath(); ctx.arc(smoke * 18, -112 - smoke * 44, 8 + smoke * 11, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(8 + ((t * 0.3 + 0.5) % 1) * 18, -112 - ((t * 0.3 + 0.5) % 1) * 44, 7 + ((t * 0.3 + 0.5) % 1) * 10, 0, Math.PI * 2); ctx.fill();
      /* furnace mouth */
      const glow = ctx.createRadialGradient(0, -22, 3, 0, -22, 58);
      glow.addColorStop(0, 'rgba(255,150,50,0.75)');
      glow.addColorStop(1, 'rgba(255,150,50,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, -22, 58, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2c1c14';
      ctx.beginPath(); ctx.ellipse(0, -20, 17, 21, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillRect(-17, -20, 34, 24);
      ctx.fillStyle = '#ff8c2e';
      const fh = 16 + Math.sin(t * 8) * 4;
      ctx.beginPath();
      ctx.moveTo(-10, 2); ctx.quadraticCurveTo(-8, -12, 0, 2 - fh - 8);
      ctx.quadraticCurveTo(8, -12, 10, 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe98c';
      ctx.beginPath(); ctx.ellipse(0, -4, 4.4, 8, 0, 0, Math.PI * 2); ctx.fill();
      /* anvil and barrels */
      ctx.fillStyle = '#3a3f4a';
      ctx.beginPath();
      ctx.moveTo(38, -16); ctx.lineTo(72, -20); ctx.lineTo(76, -13); ctx.lineTo(58, -8);
      ctx.lineTo(58, 2); ctx.lineTo(44, 2); ctx.lineTo(44, -8); ctx.lineTo(38, -10);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8a5a34';
      ctx.beginPath(); ctx.ellipse(-48, -8, 12, 16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(-48, -14, 12, 4, 0, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

/* Shards, flares, particles, birds --------------------------------------- */
function drawShard(ctx, sh, time) {
  const bob = Math.sin(time * 2.4 + sh.phase) * 5;
  const pulse = 0.8 + Math.sin(time * 3.4 + sh.phase) * 0.2;
  const glow = ctx.createRadialGradient(sh.x, sh.y - 22 + bob, 2, sh.x, sh.y - 22 + bob, 44 * pulse);
  glow.addColorStop(0, 'rgba(110,240,225,0.65)');
  glow.addColorStop(1, 'rgba(110,240,225,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sh.x, sh.y - 22 + bob, 44 * pulse, 0, Math.PI * 2); ctx.fill();
  TR.drawShadow(ctx, sh.x, sh.y + 3, 13, 4.4, 0.22);
  ctx.save(); ctx.translate(sh.x, sh.y - 22 + bob); ctx.rotate(Math.sin(time * 1.8 + sh.phase) * 0.16);
  ctx.fillStyle = '#3fd8c8';
  ctx.beginPath();
  ctx.moveTo(0, -19); ctx.lineTo(10, -4); ctx.lineTo(6, 15); ctx.lineTo(-6, 15); ctx.lineTo(-10, -4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a8f4ea';
  ctx.beginPath();
  ctx.moveTo(0, -19); ctx.lineTo(5, -4); ctx.lineTo(0, 12); ctx.lineTo(-5, -4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-3, -9, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function drawParticles(ctx, G) {
  for (const pt of G.particles) {
    const a = TR.clamp(pt.life / pt.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = pt.kind === 'dust' ? a * 0.7 : a;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (pt.kind === 'dust' ? (1.6 - a * 0.6) : 1), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
function drawBirds(ctx, G) {
  ctx.save();
  ctx.strokeStyle = G.nightFactor > 0.5 ? 'rgba(200,220,240,0.8)' : 'rgba(40,70,90,0.85)';
  ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  for (const b of G.birds) {
    if (!inView(G, b.x, b.y, 60)) continue;
    const flap = Math.sin(G.time * 9 + b.phase) * 6;
    ctx.beginPath();
    ctx.moveTo(b.x - 13, b.y - flap);
    ctx.quadraticCurveTo(b.x - 4, b.y + 3, b.x, b.y);
    ctx.quadraticCurveTo(b.x + 4, b.y + 3, b.x + 13, b.y - flap);
    ctx.stroke();
    ctx.fillStyle = 'rgba(250,250,248,0.95)';
    ctx.beginPath(); ctx.ellipse(b.x, b.y + 1, 6.4, 3.6, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/* The waypoint beacon: a pillar of light and a bouncing marker so the
   route is readable from anywhere in the world. */
function drawBeacon(ctx, G, x, y, color, label) {
  const t = G.time;
  const grad = ctx.createLinearGradient(x, y - 340, x, y);
  grad.addColorStop(0, 'rgba(255,217,140,0)');
  grad.addColorStop(1, 'rgba(255,217,140,0.4)');
  ctx.fillStyle = grad;
  ctx.fillRect(x - 13, y - 340, 26, 340);
  ctx.strokeStyle = color; ctx.lineWidth = 3.4;
  const ring = 30 + Math.sin(t * 3) * 6;
  ctx.beginPath(); ctx.ellipse(x, y, ring, ring * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x, y, ring * 0.6, ring * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
  const bounce = Math.abs(Math.sin(t * 2.6)) * 14;
  ctx.save(); ctx.translate(x, y - 118 - bounce);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 26); ctx.lineTo(-15, -6); ctx.lineTo(15, -6);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -16, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff7e0';
  ctx.font = '700 17px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('✦', 0, -10);
  ctx.restore();
  if (label) drawLabel(ctx, x, y - 168 - bounce, label, '#ffe9bd', G);
}

/* Main world draw --------------------------------------------------------- */
TR.drawWorld = function (ctx, G) {
  const W = 1280, H = 800;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  const shakeX = G.shake > 0 ? (Math.random() - 0.5) * G.shake * 22 : 0;
  const shakeY = G.shake > 0 ? (Math.random() - 0.5) * G.shake * 16 : 0;
  ctx.translate(W / 2 + shakeX, H / 2 + shakeY);
  ctx.scale(G.cam.zoom, G.cam.zoom);
  ctx.translate(-G.cam.x, -G.cam.y);

  drawWater(ctx, G);
  for (const isl of TR.ISLANDS) drawIsland(ctx, G, isl);
  drawRoads(ctx, G);

  const T = G.terrain;
  /* ground texture */
  for (const g of T.tufts) {
    if (!inView(G, g.x, g.y, 30)) continue;
    ctx.strokeStyle = g.biome === 'snow' ? 'rgba(160,190,205,0.8)' :
                      g.biome === 'dune' ? 'rgba(190,150,80,0.8)' :
                      g.biome === 'ember' ? 'rgba(120,90,70,0.8)' : 'rgba(46,110,52,0.75)';
    ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    const sway = Math.sin(G.time * 2 + g.x * 0.02) * 2;
    ctx.beginPath();
    ctx.moveTo(g.x - 5, g.y); ctx.quadraticCurveTo(g.x - 6, g.y - 9, g.x - 8 + sway, g.y - 14);
    ctx.moveTo(g.x, g.y); ctx.quadraticCurveTo(g.x, g.y - 10, g.x + sway, g.y - 16);
    ctx.moveTo(g.x + 5, g.y); ctx.quadraticCurveTo(g.x + 6, g.y - 9, g.x + 8 + sway, g.y - 13);
    ctx.stroke();
  }
  for (const f of T.flowers) {
    if (!inView(G, f.x, f.y, 24)) continue;
    ctx.fillStyle = f.c;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(i * 1.57 + f.rot) * 3.6, f.y - 3 + Math.sin(i * 1.57) * 3, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(f.x, f.y - 3, 2.1, 0, Math.PI * 2); ctx.fill();
  }
  for (const sh of T.shells) {
    if (!inView(G, sh.x, sh.y, 20)) continue;
    ctx.fillStyle = sh.v > 0.5 ? '#f6d9c8' : '#ffffff';
    ctx.beginPath(); ctx.ellipse(sh.x, sh.y, 4.6, 3.2, sh.rot, 0, Math.PI * 2); ctx.fill();
  }
  for (const rd of T.reeds) {
    if (!inView(G, rd.x, rd.y, 30)) continue;
    ctx.strokeStyle = '#4d7a44'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    const sway = Math.sin(G.time * 1.8 + rd.x * 0.03) * 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(rd.x + i * 5, rd.y);
      ctx.quadraticCurveTo(rd.x + i * 6, rd.y - 20, rd.x + i * 7 + sway, rd.y - 34 - Math.abs(i) * -5);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a6534';
    ctx.beginPath(); ctx.ellipse(rd.x + sway, rd.y - 36, 3, 7, 0.2, 0, Math.PI * 2); ctx.fill();
  }

  /* depth-sorted solid layer */
  const solids = [];
  for (const p of T.peaks) if (inView(G, p.x, p.y, 190)) solids.push({ y: p.y, fn: function () { drawPeak(ctx, p); } });
  for (const r of T.rocks) if (inView(G, r.x, r.y, 40)) solids.push({ y: r.y, fn: function () { drawRock(ctx, r); } });
  for (const c of T.cacti) if (inView(G, c.x, c.y, 60)) solids.push({ y: c.y, fn: function () { drawCactus(ctx, c); } });
  for (const tr of T.trees) if (inView(G, tr.x, tr.y, 90)) solids.push({ y: tr.y, fn: (function (tt) { return function () { drawTree(ctx, tt, G.time); }; })(tr) });
  for (const pm of T.palms) if (inView(G, pm.x, pm.y, 90)) solids.push({ y: pm.y, fn: (function (pp) { return function () { drawPalm(ctx, pp, G.time); }; })(pm) });
  for (const h of TR.HOUSES) if (inView(G, h.x, h.y, 130)) solids.push({ y: h.y + 26, fn: (function (hh) { return function () { drawHouse(ctx, hh, G); }; })(h) });
  for (const st of TR.STALLS) if (inView(G, st.x, st.y, 90)) solids.push({ y: st.y + 14, fn: (function (ss) { return function () { drawStall(ctx, ss, G.time); }; })(st) });
  for (const lm of TR.LANDMARKS) if (inView(G, lm.x, lm.y, 300)) solids.push({ y: lm.y + 10, fn: (function (ll) { return function () { drawLandmark(ctx, ll, G); }; })(lm) });
  for (const lan of TR.LANTERNS) {
    if (!inView(G, lan.x, lan.y, 120)) continue;
    solids.push({ y: lan.y, fn: (function (ll) {
      return function () { drawLanternPost(ctx, ll.x, ll.y, !!G.quest.lit[ll.id], G.time, true); };
    })(lan) });
  }
  for (const an of G.animals) {
    if (!inView(G, an.x, an.y, 90)) continue;
    solids.push({ y: an.y, fn: (function (aa) {
      return function () {
        if (aa.kind === 'sheep') TR.drawSheep(ctx, aa);
        else TR.drawHorse(ctx, { x: aa.x, y: aa.y, face: aa.flip > 0 ? 0 : Math.PI, phase: aa.phase, moving: aa.moving, coat: aa.coat, mane: '#3a2a1e' }, { saddle: false });
      };
    })(an) });
  }
  for (const npc of G.npcs) {
    if (!inView(G, npc.x, npc.y, 110)) continue;
    solids.push({ y: npc.y, fn: (function (nn) {
      return function () {
        const step = TR.currentStep(G.quest);
        const isTarget = step && step.kind === 'talk' && step.npc === nn.def.id;
        TR.drawPerson(ctx, nn.x, nn.y, {
          coat: nn.def.coat, hat: nn.def.hat, skin: nn.def.skin,
          phase: nn.phase, moving: nn.moving, lantern: nn.def.id === 'mara',
          label: nn.def.name, labelColor: isTarget ? '#ffd98c' : '#ffe9bd',
        });
        if (isTarget) {
          const bounce = Math.abs(Math.sin(G.time * 3.2)) * 8;
          ctx.fillStyle = '#ffd98c';
          ctx.font = '700 30px Georgia, serif'; ctx.textAlign = 'center';
          ctx.fillText('!', nn.x, nn.y - 102 - bounce);
        }
      };
    })(npc) });
  }
  for (const e of G.enemies) {
    if (e.dead || !inView(G, e.x, e.y, 90)) continue;
    solids.push({ y: e.y, fn: (function (ee) {
      return function () {
        if (ee.kind === 'crab') TR.drawCrab(ctx, ee); else TR.drawSprite(ctx, ee, G.time);
        if (ee.hp < (ee.kind === 'sprite' ? 2 : 1)) {
          ctx.fillStyle = 'rgba(20,34,44,0.7)';
          TR.roundRect(ctx, ee.x - 20, ee.y - 58, 40, 7, 3.5); ctx.fill();
          ctx.fillStyle = '#e84a5e';
          TR.roundRect(ctx, ee.x - 19, ee.y - 57, 38 * (ee.hp / 2), 5, 2.5); ctx.fill();
        }
      };
    })(e) });
  }
  if (G.boss && !G.boss.defeated && inView(G, G.boss.x, G.boss.y, 340)) {
    solids.push({ y: G.boss.y + 30, fn: function () { TR.drawBoss(ctx, G.boss, G.time); } });
  }
  /* vehicles and player, in depth order with the world */
  const p = G.player;
  if (p.mode !== 'horse' && inView(G, G.horse.x, G.horse.y, 130)) {
    solids.push({ y: G.horse.y, fn: function () {
      TR.drawHorse(ctx, G.horse, { label: 'Bramble · E to ride' });
    } });
  }
  if (p.mode !== 'skiff' && inView(G, G.skiff.x, G.skiff.y, 180)) {
    solids.push({ y: G.skiff.y, fn: function () {
      TR.drawSkiff(ctx, G.skiff, G.time);
      drawLabel(ctx, G.skiff.x, G.skiff.y - 150, "Mara's Skiff · E to sail", '#d9f2f2', G);
    } });
  }
  solids.push({ y: p.y + (p.mode === 'glide' ? 400 : 0), fn: function () { drawPlayerEntity(ctx, G); } });
  solids.sort(function (a, b) { return a.y - b.y; });
  for (const s of solids) s.fn();

  for (const sh of G.shards) {
    if (!sh.taken && inView(G, sh.x, sh.y, 80)) drawShard(ctx, sh, G.time);
  }
  /* flares */
  for (const f of G.flares) {
    const glow = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, 34);
    glow.addColorStop(0, 'rgba(255,230,160,0.95)');
    glow.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(f.x, f.y, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff7e0';
    ctx.beginPath(); ctx.arc(f.x, f.y, 6, 0, Math.PI * 2); ctx.fill();
  }
  drawParticles(ctx, G);
  drawBirds(ctx, G);

  /* landmark labels above the solids */
  for (const lm of TR.LANDMARKS) {
    if (!inView(G, lm.x, lm.y, 120)) continue;
    const labelY = lm.kind === 'lighthouse' ? lm.y - 252 :
                   lm.kind === 'windmill' ? lm.y - 238 :
                   lm.kind === 'tower' ? lm.y - 248 :
                   lm.kind === 'storm' ? lm.y - 176 : lm.y - 148;
    drawLabel(ctx, lm.x, labelY, lm.icon + ' ' + lm.name, '#ffe9bd', G);
  }
  /* quest beacon and click waypoint */
  const step = TR.currentStep(G.quest);
  if (step && !G.mapOpen) {
    const d = TR.dist(p.x, p.y, step.x, step.y);
    if (d > 130) drawBeacon(ctx, G, step.x, step.y, '#e8a83e', step.title);
  }
  if (G.waypoint) drawBeacon(ctx, G, G.waypoint.x, G.waypoint.y, '#2ea8a0', 'Waypoint');

  ctx.restore();
  drawSkyLight(ctx, G);
};

function drawPlayerEntity(ctx, G) {
  const p = G.player;
  const blink = p.invuln > 0 && Math.floor(G.time * 14) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;
  if (p.mode === 'horse') {
    const seat = TR.drawHorse(ctx, G.horse, {});
    TR.drawPerson(ctx, seat.riderX, seat.riderY + 30, {
      coat: '#2e7a8c', hat: '#f2d492', scarf: '#e8a83e', skin: '#e8b48c',
      phase: G.horse.phase, moving: false, lantern: true, sitting: true,
      label: 'You · Lantern Keeper',
    });
  } else if (p.mode === 'skiff') {
    /* wake first, under the hull */
    ctx.strokeStyle = 'rgba(230,250,252,0.65)';
    ctx.lineCap = 'round';
    for (let i = 0; i < G.skiff.wake.length; i++) {
      const w = G.skiff.wake[i];
      ctx.globalAlpha = w.life * 0.55;
      ctx.lineWidth = 3 + (1 - w.life) * 7;
      ctx.beginPath();
      ctx.ellipse(w.x, w.y, 16 + (1 - w.life) * 44, 6 + (1 - w.life) * 15, w.ang, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = blink ? 0.45 : 1;
    TR.drawSkiff(ctx, G.skiff, G.time);
    TR.drawPerson(ctx, G.skiff.x - 6, G.skiff.y - 6, {
      coat: '#2e7a8c', hat: '#f2d492', scarf: '#e8a83e', skin: '#e8b48c',
      phase: G.time * 2, moving: false, lantern: true, sitting: true,
      label: 'You · Lantern Keeper',
    });
  } else if (p.mode === 'glide') {
    TR.drawGlider(ctx, p, G.time);
    drawLabel(ctx, p.x, p.y - p.altitude - 66, 'You · gliding · ' + Math.round(p.altitude / 6) + ' m', '#ffe9bd', G);
  } else {
    TR.drawPerson(ctx, p.x, p.y, {
      coat: '#2e7a8c', hat: '#f2d492', scarf: '#e8a83e', skin: '#e8b48c',
      phase: p.walkPhase, moving: p.speedNow > 12, lantern: true, z: p.jumpZ,
      label: 'You · Lantern Keeper',
    });
  }
  ctx.restore();
}

/* Sky light: golden hour wash, night tint with stars, rain. Drawn in
   screen space over the world but under the HUD. */
function drawSkyLight(ctx, G) {
  const W = 1280, H = 800;
  const hour = G.hour;
  /* warm wash near sunrise and sunset */
  const golden = Math.max(0, 1 - Math.abs(hour - 17.9) / 1.7) + Math.max(0, 1 - Math.abs(hour - 6.4) / 1.4);
  if (golden > 0.02) {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, 'rgba(255,170,80,' + (0.20 * golden) + ')');
    grad.addColorStop(0.6, 'rgba(255,130,90,' + (0.12 * golden) + ')');
    grad.addColorStop(1, 'rgba(150,90,160,' + (0.10 * golden) + ')');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    /* low sun glow */
    const sunX = hour > 12 ? W * 0.86 : W * 0.14;
    const sun = ctx.createRadialGradient(sunX, H * 0.16, 8, sunX, H * 0.16, 330);
    sun.addColorStop(0, 'rgba(255,220,150,' + (0.55 * golden) + ')');
    sun.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, W, H);
  }
  const night = G.nightFactor;
  if (night > 0.02) {
    ctx.fillStyle = 'rgba(10,22,52,' + (0.42 * night) + ')';
    ctx.fillRect(0, 0, W, H);
    /* stars */
    const rng = TR.makeRng(4242);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 150; i++) {
      const sx = rng() * W, sy = rng() * H * 0.75;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(G.time * 1.7 + i * 1.3));
      ctx.globalAlpha = night * tw * 0.9;
      const r = rng() > 0.9 ? 2.2 : 1.3;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    /* moon */
    const mx = W * 0.88, my = 92;
    const moonGlow = ctx.createRadialGradient(mx, my, 10, mx, my, 90);
    moonGlow.addColorStop(0, 'rgba(240,246,255,' + (0.5 * night) + ')');
    moonGlow.addColorStop(1, 'rgba(240,246,255,0)');
    ctx.fillStyle = moonGlow;
    ctx.fillRect(mx - 100, my - 100, 200, 200);
    ctx.fillStyle = 'rgba(246,248,240,' + night + ')';
    ctx.beginPath(); ctx.arc(mx, my, 27, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(200,210,220,' + night + ')';
    ctx.beginPath(); ctx.arc(mx - 8, my - 5, 5.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + 9, my + 8, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + 3, my - 13, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  /* fireflies drift where it is dark */
  if (night > 0.25) {
    for (const f of G.fireflies) {
      const sx = (f.x - G.cam.x) * G.cam.zoom + W / 2;
      const sy = (f.y - G.cam.y) * G.cam.zoom + H / 2;
      if (sx < -30 || sx > W + 30 || sy < -30 || sy > H + 30) continue;
      const pulse = 0.35 + 0.65 * Math.abs(Math.sin(G.time * 2.2 + f.phase));
      const glow = ctx.createRadialGradient(sx, sy, 1, sx, sy, 17);
      glow.addColorStop(0, 'rgba(220,255,150,' + (0.85 * pulse * night) + ')');
      glow.addColorStop(1, 'rgba(220,255,150,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(sx, sy, 17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,210,' + pulse + ')';
      ctx.beginPath(); ctx.arc(sx, sy, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  /* rain */
  if (G.rain > 0.02) {
    ctx.fillStyle = 'rgba(70,90,120,' + (0.16 * G.rain) + ')';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(200,228,248,' + (0.55 * G.rain) + ')';
    ctx.lineWidth = 1.7; ctx.lineCap = 'round';
    const rng = TR.makeRng(Math.floor(G.time * 24) * 977 + 13);
    ctx.beginPath();
    const drops = Math.floor(240 * G.rain);
    for (let i = 0; i < drops; i++) {
      const rx = rng() * (W + 120) - 60;
      const ry = rng() * H;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 24);
    }
    ctx.stroke();
  }
  /* soft vignette */
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.86);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(8,24,36,0.30)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  if (G.player.hurtTimer > 0) {
    ctx.fillStyle = 'rgba(210,50,60,' + (G.player.hurtTimer * 0.4) + ')';
    ctx.fillRect(0, 0, W, H);
  }
}

})(window.TR);
