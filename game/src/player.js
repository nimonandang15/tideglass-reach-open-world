'use strict';
/* Tideglass Reach — the keeper and the villagers.
   Characters are drawn from primitives every frame: cloak, hat, scarf,
   lantern, swinging arms and legs. One painter serves the player and every
   NPC, parameterised by palette, so the town looks like one family. */
(function (TR) {

TR.newPlayer = function () {
  return {
    x: 900, y: 2240, vx: 0, vy: 0, face: -Math.PI / 2, speedNow: 0,
    mode: 'foot',            // foot | horse | skiff | glide
    hearts: 5, maxHearts: 5, stamina: 100, shards: 0,
    walkPhase: 0, stepTimer: 0, hurtTimer: 0, jumpZ: 0, jumpV: 0,
    altitude: 0, glidePitch: 0, flareTimer: 0, invuln: 0,
    name: 'You · Lantern Keeper',
  };
};

/* A soft ellipse shadow grounds every sprite. */
TR.drawShadow = function (ctx, x, y, rx, ry, alpha) {
  ctx.save();
  ctx.fillStyle = 'rgba(20,40,50,' + (alpha == null ? 0.25 : alpha) + ')';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

/* Draw one person at world position. opts: coat, hat, skin, phase (walk
   cycle), moving, lantern (bool), scale, label, labelColor, sitting. */
TR.drawPerson = function (ctx, x, y, opts) {
  const o = opts || {};
  const s = o.scale || 1;
  const phase = o.phase || 0;
  const moving = !!o.moving;
  const bob = moving ? Math.abs(Math.sin(phase)) * 3.2 : Math.sin(phase * 0.4) * 0.8;
  const swing = moving ? Math.sin(phase) * 9 : Math.sin(phase * 0.4) * 1.6;
  const coat = o.coat || '#2e7a8c';
  const hat = o.hat || '#f2d492';
  const skin = o.skin || '#e8b48c';
  const z = o.z || 0;

  TR.drawShadow(ctx, x, y + 4, 17 * s, 6 * s, 0.28 - Math.min(0.18, z / 900));
  ctx.save();
  ctx.translate(x, y - z - bob);
  ctx.scale(s, s);

  if (!o.sitting) {
    /* legs and boots */
    ctx.strokeStyle = '#4a3a2e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-4, -16); ctx.lineTo(-4 + swing * 0.7, -2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, -16); ctx.lineTo(4 - swing * 0.7, -2); ctx.stroke();
    ctx.fillStyle = '#33261c';
    ctx.beginPath(); ctx.ellipse(-4 + swing * 0.7, -1, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4 - swing * 0.7, -1, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
  }
  /* cloak: a tapered body with a lighter front panel and a belt */
  const hem = o.sitting ? -8 : -14;
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-11, hem);
  ctx.quadraticCurveTo(-13, -34, -7, -44);
  ctx.lineTo(7, -44);
  ctx.quadraticCurveTo(13, -34, 11, hem);
  ctx.quadraticCurveTo(0, hem + 5, -11, hem);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(-3, hem + 1); ctx.lineTo(0, -44); ctx.lineTo(4, hem + 1);
  ctx.quadraticCurveTo(0, hem + 4, -3, hem + 1); ctx.fill();
  ctx.fillStyle = '#5a4028';
  ctx.fillRect(-9, -26, 18, 4);
  ctx.fillStyle = '#e8a83e';
  ctx.fillRect(-2.5, -26, 5, 4);
  /* scarf */
  ctx.fillStyle = o.scarf || '#e8a83e';
  ctx.beginPath(); ctx.ellipse(0, -43, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
  const scarfWave = Math.sin(phase * 0.9 + 1) * 3;
  ctx.beginPath();
  ctx.moveTo(5, -43); ctx.quadraticCurveTo(13, -38 + scarfWave, 12, -28 + scarfWave);
  ctx.quadraticCurveTo(8, -34, 4, -38); ctx.closePath(); ctx.fill();
  /* arms */
  ctx.strokeStyle = coat; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-8, -40); ctx.lineTo(-13, -26 - swing * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -40); ctx.lineTo(13, -26 + swing * 0.5); ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(-13, -25 - swing * 0.5, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(13, -25 + swing * 0.5, 3.4, 0, Math.PI * 2); ctx.fill();
  /* head, hair, hat */
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(0, -52, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = o.hair || '#5a3a24';
  ctx.beginPath(); ctx.arc(0, -55, 9, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ctx.fillStyle = '#20303c';
  ctx.beginPath(); ctx.arc(-3.2, -51, 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(3.2, -51, 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(120,70,50,0.8)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, -47.5, 3, 0.25, Math.PI - 0.25); ctx.stroke();
  ctx.fillStyle = 'rgba(240,140,130,0.45)';
  ctx.beginPath(); ctx.ellipse(-6, -47, 2.6, 1.7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(6, -47, 2.6, 1.7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = hat;
  ctx.beginPath(); ctx.ellipse(0, -59, 15, 4.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-8, -59); ctx.quadraticCurveTo(-7, -70, 0, -71);
  ctx.quadraticCurveTo(7, -70, 8, -59); ctx.closePath(); ctx.fill();
  ctx.fillStyle = o.scarf || '#e8a83e';
  ctx.fillRect(-8, -61.5, 16, 3);

  if (o.lantern) {
    const lx = 17, ly = -22 + swing * 0.5;
    ctx.strokeStyle = '#4a3a2e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(13, -25 + swing * 0.5); ctx.lineTo(lx, ly - 7); ctx.stroke();
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46);
    glow.addColorStop(0, 'rgba(255,205,110,0.55)');
    glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lx, ly, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a3a42';
    ctx.fillRect(lx - 5, ly - 8, 10, 14);
    ctx.fillStyle = '#ffd98c';
    ctx.fillRect(lx - 3.4, ly - 5.5, 6.8, 9);
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath(); ctx.ellipse(lx, ly - 1, 2.2, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  if (o.label) {
    ctx.save();
    ctx.font = '600 15px Georgia, serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(o.label).width + 16;
    const ly = y - z - 84 * s;
    ctx.fillStyle = 'rgba(24,38,48,0.72)';
    TR.roundRect(ctx, x - w / 2, ly - 13, w, 21, 10); ctx.fill();
    ctx.fillStyle = o.labelColor || '#ffe9bd';
    ctx.fillText(o.label, x, ly + 2);
    ctx.restore();
  }
};

TR.roundRect = function (ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y); ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr); ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h); ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr); ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
};

/* Villagers wander between home and a nearby point, pausing to chat with
   the air. They face their travel direction through walk phase only —
   the painter is front-facing by design, like a storybook. */
TR.newNpcState = function (def, rng) {
  return {
    def: def, x: def.x, y: def.y, tx: def.x, ty: def.y,
    phase: rng() * 10, moving: false, pause: rng() * 3, line: 0, face: 0,
  };
};
TR.updateNpc = function (npc, dt, rng) {
  const d = TR.dist(npc.x, npc.y, npc.tx, npc.ty);
  if (npc.pause > 0) {
    npc.pause -= dt; npc.moving = false; npc.phase += dt * 1.6;
    return;
  }
  if (d < 8) {
    npc.pause = 1.5 + rng() * 3.5;
    const a = rng() * Math.PI * 2;
    const r = rng() * npc.def.r;
    const nx = npc.def.home[0] + Math.cos(a) * r;
    const ny = npc.def.home[1] + Math.sin(a) * r;
    if (TR.walkable(nx, ny)) { npc.tx = nx; npc.ty = ny; }
    return;
  }
  const sp = 46;
  npc.x += ((npc.tx - npc.x) / d) * sp * dt;
  npc.y += ((npc.ty - npc.y) / d) * sp * dt;
  npc.moving = true;
  npc.phase += dt * 8;
  npc.face = Math.atan2(npc.ty - npc.y, npc.tx - npc.x);
};

/* Sheep and wild horses graze; birds are handled by the render sky layer. */
TR.newAnimal = function (kind, x, y, rng) {
  return { kind: kind, x: x, y: y, tx: x, ty: y, phase: rng() * 10,
           pause: rng() * 4, moving: false, flip: rng() > 0.5 ? 1 : -1, home: [x, y] };
};
TR.updateAnimal = function (an, dt, rng) {
  const d = TR.dist(an.x, an.y, an.tx, an.ty);
  an.phase += dt * (an.moving ? 9 : 2);
  if (an.pause > 0) { an.pause -= dt; an.moving = false; return; }
  if (d < 10) {
    an.pause = 2 + rng() * 5;
    const a = rng() * Math.PI * 2, r = 40 + rng() * 150;
    const nx = an.home[0] + Math.cos(a) * r, ny = an.home[1] + Math.sin(a) * r;
    if (TR.walkable(nx, ny)) { an.tx = nx; an.ty = ny; }
    return;
  }
  const sp = an.kind === 'horse' ? 70 : 34;
  an.x += ((an.tx - an.x) / d) * sp * dt;
  an.y += ((an.ty - an.y) / d) * sp * dt;
  an.flip = an.tx >= an.x ? 1 : -1;
  an.moving = true;
};
TR.drawSheep = function (ctx, an) {
  const bob = an.moving ? Math.abs(Math.sin(an.phase)) * 2 : 0;
  TR.drawShadow(ctx, an.x, an.y + 3, 20, 6, 0.22);
  ctx.save(); ctx.translate(an.x, an.y - bob); ctx.scale(an.flip, 1);
  ctx.strokeStyle = '#5a4a3e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  const sw = an.moving ? Math.sin(an.phase) * 5 : 0;
  ctx.beginPath(); ctx.moveTo(-10, -8); ctx.lineTo(-10 + sw, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, -8); ctx.lineTo(10 - sw, 0); ctx.stroke();
  ctx.fillStyle = '#f6f1e4';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 13, -18 + Math.sin(a) * 7, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath(); ctx.ellipse(0, -18, 19, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6e5a4a';
  ctx.beginPath(); ctx.ellipse(21, -20, 8, 6.5, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(18, -27, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#20303c';
  ctx.beginPath(); ctx.arc(24, -21, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
};

})(window.TR);
