'use strict';
/* Tideglass Reach — quests, dialogue, foes and the finale.
   The nine-step lantern chain, the villagers' talk boxes, beach crabs,
   storm sprites, lantern-flare combat and the Storm Warden boss. */
(function (TR) {

TR.newQuestState = function () {
  return {
    step: 0,                 // index into TR.QUEST_STEPS
    done: false,
    lit: {},                 // lantern id -> true
    shardsAtStepStart: 0,
    banner: '', bannerTimer: 0,
    logOpen: false,
  };
};
TR.currentStep = function (q) {
  return q.done ? null : TR.QUEST_STEPS[q.step];
};
TR.litCount = function (q) {
  let n = 0;
  for (const id in q.lit) if (q.lit[id]) n++;
  return n;
};

/* Advance the chain, raise the banner, chime. Returns true on completion. */
TR.advanceQuest = function (G, message) {
  const q = G.quest;
  if (q.done) return false;
  q.step++;
  G.player.shardsAtStepStart = G.player.shards;
  if (q.step >= TR.QUEST_STEPS.length) {
    q.done = true;
    q.banner = 'The Reach is lit — every shore burns gold again.';
    q.bannerTimer = 6;
    G.won = true;
    TR.Audio.win();
    return true;
  }
  const step = TR.QUEST_STEPS[q.step];
  q.banner = message || ('Quest updated: ' + step.title);
  q.bannerTimer = 4.5;
  TR.Audio.questDone();
  TR.spawnSparkles(G, G.player.x, G.player.y - 40, 26, '#ffd98c');
  return false;
};

/* Check the passive completions (talking and lanterns are event-driven in
   main.js; shard gathering and the boss are polled here). */
TR.pollQuest = function (G) {
  const q = G.quest;
  const step = TR.currentStep(q);
  if (!step) return;
  if (step.kind === 'shards' && G.player.shards >= step.need) {
    TR.advanceQuest(G, 'Three shards hum in your satchel. Now the Harbor Lantern.');
  }
  if (step.kind === 'lanternPair' && q.lit[step.lantern] && q.lit[step.lantern2]) {
    TR.advanceQuest(G, 'Seven lanterns lit. The Warden wakes at the Storm Shrine.');
  }
  if (step.kind === 'boss' && G.boss && G.boss.defeated) {
    TR.advanceQuest(G);
  }
};

/* Dialogue: one box at a time, lines rotate per villager. */
TR.openDialogue = function (G, npc) {
  const def = npc.def;
  const line = def.lines[npc.line % def.lines.length];
  npc.line++;
  G.dialogue = { name: def.name, role: def.role, text: line, timer: 7, npc: npc };
  TR.Audio.talk();
  const step = TR.currentStep(G.quest);
  if (step && step.kind === 'talk' && step.npc === def.id) {
    TR.advanceQuest(G, 'Mara trusts you with the lanterns. Gather 3 tideglass shards.');
  }
};

/* Enemies ---------------------------------------------------------------- */
TR.newEnemy = function (spot, rng) {
  return {
    kind: spot.kind, x: spot.x, y: spot.y, home: [spot.x, spot.y],
    hp: spot.kind === 'sprite' ? 2 : 1, phase: rng() * 10,
    state: 'idle', timer: rng() * 2, vx: 0, vy: 0, flash: 0, dead: false, respawn: 0,
  };
};
TR.updateEnemy = function (G, e, dt) {
  if (e.dead) {
    e.respawn -= dt;
    if (e.respawn <= 0) { e.dead = false; e.hp = e.kind === 'sprite' ? 2 : 1; e.x = e.home[0]; e.y = e.home[1]; }
    return;
  }
  e.phase += dt * 6;
  e.flash = Math.max(0, e.flash - dt * 4);
  const p = G.player;
  const d = TR.dist(e.x, e.y, p.x, p.y);
  const aggro = e.kind === 'sprite' ? 300 : 210;
  const speed = e.kind === 'sprite' ? 118 : 82;
  e.timer -= dt;
  if (d < aggro && p.mode !== 'skiff' && p.mode !== 'glide') {
    e.state = 'chase';
    const vx = (p.x - e.x) / (d || 1), vy = (p.y - e.y) / (d || 1);
    const wob = e.kind === 'crab' ? Math.sin(e.phase * 1.7) * 0.55 : Math.sin(e.phase) * 0.3;
    e.x += (vx - vy * wob) * speed * dt;
    e.y += (vy + vx * wob) * speed * dt;
    if (d < 46 && p.invuln <= 0) TR.hurtPlayer(G, 1, e.x, e.y);
  } else if (e.timer <= 0) {
    e.timer = 1.6 + Math.random() * 2.4;
    const a = Math.random() * Math.PI * 2;
    e.tx = e.home[0] + Math.cos(a) * 90;
    e.ty = e.home[1] + Math.sin(a) * 90;
    e.state = 'wander';
  } else if (e.state === 'wander' && e.tx != null) {
    const dd = TR.dist(e.x, e.y, e.tx, e.ty);
    if (dd > 6) {
      e.x += ((e.tx - e.x) / dd) * speed * 0.35 * dt;
      e.y += ((e.ty - e.y) / dd) * speed * 0.35 * dt;
    }
  }
  if (e.kind === 'crab' && !TR.walkable(e.x, e.y)) { e.x = e.home[0]; e.y = e.home[1]; }
};

TR.drawCrab = function (ctx, e) {
  const scuttle = Math.sin(e.phase * 2.2) * 3;
  TR.drawShadow(ctx, e.x, e.y + 3, 24, 7, 0.24);
  ctx.save(); ctx.translate(e.x, e.y);
  ctx.strokeStyle = '#a83e34'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const off = (i - 1) * 9;
    ctx.beginPath(); ctx.moveTo(-14, off * 0.4);
    ctx.quadraticCurveTo(-26, off, -30, off + 8 + scuttle * (i % 2 ? 1 : -1)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, off * 0.4);
    ctx.quadraticCurveTo(26, off, 30, off + 8 - scuttle * (i % 2 ? 1 : -1)); ctx.stroke();
  }
  ctx.fillStyle = e.flash > 0 ? '#ffd9c9' : '#d9553e';
  ctx.beginPath(); ctx.ellipse(0, -8, 22, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.ellipse(-5, -14, 12, 6, -0.3, 0, Math.PI * 2); ctx.fill();
  /* claws */
  const snap = Math.sin(e.phase * 3) * 4;
  for (const side of [-1, 1]) {
    ctx.fillStyle = e.flash > 0 ? '#ffd9c9' : '#c84a34';
    ctx.beginPath(); ctx.ellipse(side * 24, -20 + snap * side, 10, 7, side * 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2d8c8';
    ctx.beginPath(); ctx.ellipse(side * 30, -24 + snap * side, 5, 3.4, side * 0.6, 0, Math.PI * 2); ctx.fill();
  }
  /* eye stalks */
  ctx.strokeStyle = '#a83e34'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-6, -18); ctx.lineTo(-8, -28); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -18); ctx.lineTo(8, -28); ctx.stroke();
  ctx.fillStyle = '#20303c';
  ctx.beginPath(); ctx.arc(-8, -29, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(8, -29, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(-9, -30, 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(7, -30, 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
};

TR.drawSprite = function (ctx, e, time) {
  const hover = Math.sin(time * 2.6 + e.phase) * 7;
  TR.drawShadow(ctx, e.x, e.y + 8, 20, 6, 0.2);
  ctx.save(); ctx.translate(e.x, e.y - 34 + hover);
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 52);
  glow.addColorStop(0, 'rgba(140,190,255,0.5)');
  glow.addColorStop(1, 'rgba(140,190,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = e.flash > 0 ? '#ffffff' : '#5a7ab8';
  ctx.beginPath();
  ctx.arc(-13, 4, 13, 0, Math.PI * 2);
  ctx.arc(0, -6, 17, 0, Math.PI * 2);
  ctx.arc(14, 5, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = e.flash > 0 ? '#eaf4ff' : '#7a9ad4';
  ctx.beginPath(); ctx.ellipse(-3, -12, 13, 8, -0.3, 0, Math.PI * 2); ctx.fill();
  /* lightning core and angry eyes */
  ctx.fillStyle = '#ffe98c';
  ctx.beginPath();
  ctx.moveTo(2, -8); ctx.lineTo(-5, 4); ctx.lineTo(0, 4); ctx.lineTo(-3, 14);
  ctx.lineTo(7, 1); ctx.lineTo(2, 1); ctx.lineTo(7, -8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#16263a';
  ctx.beginPath(); ctx.arc(-8, -8, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(9, -8, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#16263a'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-12, -14); ctx.lineTo(-4, -11); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(13, -14); ctx.lineTo(5, -11); ctx.stroke();
  ctx.restore();
};

/* The Storm Warden: a tall cloud-spirit bound to the shrine circle. It
   hovers, dives at the keeper, and calls sprite-lightning. Three flares
   break it; the health bar is drawn by the HUD. */
TR.newBoss = function () {
  const shrine = TR.landmarkById('storm-shrine');
  return {
    x: shrine.x, y: shrine.y - 60, home: [shrine.x, shrine.y - 60],
    hp: 9, maxHp: 9, phase: 0, state: 'dormant', timer: 0,
    vx: 0, vy: 0, flash: 0, defeated: false, active: false, diveT: 0,
  };
};
TR.updateBoss = function (G, dt) {
  const b = G.boss;
  if (!b || b.defeated) return;
  b.phase += dt * 2.2;
  b.flash = Math.max(0, b.flash - dt * 3);
  const p = G.player;
  const dHome = TR.dist(p.x, p.y, b.home[0], b.home[1]);
  const step = TR.currentStep(G.quest);
  if (!b.active) {
    if (step && step.kind === 'boss' && dHome < 520) {
      b.active = true; b.state = 'hover'; b.timer = 1.6;
      G.quest.banner = 'The Storm Warden rises — flare it when it dives! (J or click)';
      G.quest.bannerTimer = 4;
      TR.Audio.thunder();
      G.shake = Math.max(G.shake, 0.5);
    }
    return;
  }
  b.timer -= dt;
  if (b.state === 'hover') {
    const a = b.phase * 0.55;
    const tx = b.home[0] + Math.cos(a) * 170;
    const ty = b.home[1] + Math.sin(a) * 110;
    b.x = TR.lerp(b.x, tx, dt * 1.6);
    b.y = TR.lerp(b.y, ty, dt * 1.6);
    if (b.timer <= 0) {
      b.state = 'dive'; b.diveT = 0;
      b.vx = (p.x - b.x) * 1.9; b.vy = (p.y - b.y) * 1.9;
      TR.Audio.thunder();
    }
  } else if (b.state === 'dive') {
    b.diveT += dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.vx *= (1 - dt * 1.4); b.vy *= (1 - dt * 1.4);
    if (TR.dist(b.x, b.y, p.x, p.y) < 62 && p.invuln <= 0 && p.mode !== 'glide') {
      TR.hurtPlayer(G, 1, b.x, b.y);
    }
    if (b.diveT > 1.15) { b.state = 'hover'; b.timer = 2.1; }
  }
  if (dHome > 900) { b.active = false; b.state = 'dormant'; b.x = b.home[0]; b.y = b.home[1]; }
};
TR.drawBoss = function (ctx, b, time) {
  if (b.defeated) return;
  const hover = Math.sin(time * 1.9 + b.phase) * 12;
  const scale = b.state === 'dive' ? 1.12 : 1;
  TR.drawShadow(ctx, b.x, b.y + 26, 62 * scale, 15, 0.32);
  ctx.save();
  ctx.translate(b.x, b.y - 92 + hover);
  ctx.scale(scale, scale);
  const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, 150);
  glow.addColorStop(0, 'rgba(120,170,255,0.45)');
  glow.addColorStop(1, 'rgba(120,170,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, 150, 0, Math.PI * 2); ctx.fill();
  /* tattered storm cloak */
  ctx.fillStyle = b.flash > 0 ? '#dfeaff' : '#4e6396';
  ctx.beginPath();
  ctx.moveTo(-52, 78);
  for (let i = 0; i <= 6; i++) {
    const fx = -52 + i * 17.3;
    const fy = 78 + Math.sin(time * 5 + i * 1.7) * 13 - (i % 2) * 16;
    ctx.lineTo(fx, fy);
  }
  ctx.quadraticCurveTo(58, 10, 40, -42);
  ctx.quadraticCurveTo(22, -84, 0, -86);
  ctx.quadraticCurveTo(-24, -84, -40, -42);
  ctx.quadraticCurveTo(-58, 10, -52, 78);
  ctx.fill();
  ctx.fillStyle = b.flash > 0 ? '#ffffff' : '#7288bc';
  ctx.beginPath(); ctx.ellipse(-8, -34, 30, 40, 0.12, 0, Math.PI * 2); ctx.fill();
  /* hood and burning eyes */
  ctx.fillStyle = '#26324e';
  ctx.beginPath(); ctx.ellipse(0, -62, 27, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#101a2c';
  ctx.beginPath(); ctx.ellipse(0, -58, 19, 22, 0, 0, Math.PI * 2); ctx.fill();
  const eyeGlow = 0.75 + Math.sin(time * 7) * 0.25;
  ctx.fillStyle = 'rgba(255,233,140,' + eyeGlow + ')';
  ctx.beginPath(); ctx.ellipse(-8, -62, 4.6, 3, -0.35, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(8, -62, 4.6, 3, 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,140,0.8)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, -44, 7, 0.35, Math.PI - 0.35); ctx.stroke();
  /* arms of cloud ending in lightning claws */
  for (const side of [-1, 1]) {
    const reach = b.state === 'dive' ? 26 : Math.sin(time * 2.4 + side) * 8;
    ctx.strokeStyle = b.flash > 0 ? '#dfeaff' : '#46587e';
    ctx.lineWidth = 17; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(side * 34, -30);
    ctx.quadraticCurveTo(side * 66, -6 + reach * 0.4, side * (78 + reach * 0.5), 26 + reach);
    ctx.stroke();
    ctx.strokeStyle = '#ffe98c'; ctx.lineWidth = 3.4;
    for (let c = -1; c <= 1; c++) {
      ctx.beginPath();
      ctx.moveTo(side * (78 + reach * 0.5), 26 + reach);
      ctx.lineTo(side * (90 + reach * 0.5) + c * 5, 44 + reach + Math.abs(c) * -4);
      ctx.stroke();
    }
  }
  /* storm core */
  ctx.fillStyle = '#ffe98c';
  ctx.beginPath();
  ctx.moveTo(4, -34); ctx.lineTo(-9, -8); ctx.lineTo(-1, -8); ctx.lineTo(-6, 12);
  ctx.lineTo(11, -14); ctx.lineTo(2, -14); ctx.lineTo(11, -34);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  /* name plate */
  ctx.save();
  ctx.font = '700 17px Georgia, serif'; ctx.textAlign = 'center';
  const label = 'ϟ THE STORM WARDEN ϟ';
  const w = ctx.measureText(label).width + 24;
  ctx.fillStyle = 'rgba(16,26,44,0.78)';
  TR.roundRect(ctx, b.x - w / 2, b.y - 228 + hover, w, 26, 12); ctx.fill();
  ctx.fillStyle = '#ffe98c';
  ctx.fillText(label, b.x, b.y - 210 + hover);
  ctx.restore();
};

/* Combat ----------------------------------------------------------------- */
TR.hurtPlayer = function (G, amount, fromX, fromY) {
  const p = G.player;
  if (p.invuln > 0 || G.won || G.gameOver) return;
  p.hearts -= amount;
  p.invuln = 1.4; p.hurtTimer = 0.5;
  G.shake = Math.max(G.shake, 0.45);
  const d = TR.dist(p.x, p.y, fromX, fromY) || 1;
  p.x += ((p.x - fromX) / d) * 42;
  p.y += ((p.y - fromY) / d) * 42;
  TR.Audio.hurt();
  TR.spawnSparkles(G, p.x, p.y - 36, 12, '#ff8c9a');
  if (p.hearts <= 0) {
    G.gameOver = true;
    G.quest.banner = 'The storm takes you… press R to wake at the harbor.';
    G.quest.bannerTimer = 8;
  }
};
TR.fireFlare = function (G, tx, ty) {
  const p = G.player;
  if (p.flareTimer > 0 || G.gameOver) return;
  p.flareTimer = 0.42;
  const d = TR.dist(p.x, p.y - 40, tx, ty) || 1;
  const sp = 760;
  G.flares.push({
    x: p.x + 14, y: p.y - 44,
    vx: ((tx - p.x) / d) * sp, vy: ((ty - (p.y - 40)) / d) * sp,
    life: 0.85,
  });
  TR.Audio.flare();
};
TR.updateFlares = function (G, dt) {
  for (let i = G.flares.length - 1; i >= 0; i--) {
    const f = G.flares[i];
    f.x += f.vx * dt; f.y += f.vy * dt; f.life -= dt;
    TR.spawnSparkles(G, f.x, f.y, 1, '#ffd98c');
    let hit = false;
    for (const e of G.enemies) {
      if (e.dead) continue;
      if (TR.dist2(f.x, f.y, e.x, e.y - 16) < 42 * 42) {
        e.hp -= 1; e.flash = 1; hit = true;
        if (e.hp <= 0) {
          e.dead = true; e.respawn = 45;
          G.defeated++;
          TR.Audio.enemyDown();
          TR.spawnSparkles(G, e.x, e.y - 20, 22, e.kind === 'sprite' ? '#9ac4ff' : '#ffb49a');
          G.player.hearts = Math.min(G.player.maxHearts, G.player.hearts + 0.5);
        } else TR.Audio.bossHit();
        break;
      }
    }
    const b = G.boss;
    if (!hit && b && b.active && !b.defeated && TR.dist2(f.x, f.y, b.x, b.y - 70) < 96 * 96) {
      b.hp -= 3; b.flash = 1; hit = true;
      TR.Audio.bossHit();
      G.shake = Math.max(G.shake, 0.35);
      TR.spawnSparkles(G, b.x, b.y - 80, 30, '#ffe98c');
      if (b.hp <= 0) {
        b.defeated = true; b.active = false;
        G.weather = 'clear'; G.rain = 0;
        TR.Audio.thunder();
        TR.spawnSparkles(G, b.x, b.y - 80, 90, '#ffe98c');
        TR.spawnSparkles(G, b.x, b.y - 40, 60, '#9ac4ff');
      }
    }
    if (hit || f.life <= 0) G.flares.splice(i, 1);
  }
};

/* Particles: one pool for sparkles, dust, spray, leaves and fireflies. */
TR.spawnSparkles = function (G, x, y, n, color) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 30 + Math.random() * 130;
    G.particles.push({
      x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 46,
      life: 0.5 + Math.random() * 0.8, maxLife: 1.3, size: 2 + Math.random() * 3.4,
      color: color, kind: 'spark', grav: 130,
    });
  }
};
TR.spawnDust = function (G, x, y, n, color) {
  for (let i = 0; i < n; i++) {
    G.particles.push({
      x: x + (Math.random() - 0.5) * 26, y: y + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 60, vy: -18 - Math.random() * 36,
      life: 0.6 + Math.random() * 0.7, maxLife: 1.3, size: 5 + Math.random() * 8,
      color: color || 'rgba(226,205,165,0.55)', kind: 'dust', grav: -24,
    });
  }
};
TR.updateParticles = function (G, dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const pt = G.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) { G.particles.splice(i, 1); continue; }
    pt.vy += (pt.grav || 0) * dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vx *= (1 - dt * 1.6);
  }
  if (G.particles.length > 900) G.particles.splice(0, G.particles.length - 900);
};

})(window.TR);
