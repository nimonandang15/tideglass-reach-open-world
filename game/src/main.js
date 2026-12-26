'use strict';
/* Tideglass Reach — main loop, input and interactions.
   Boots the archipelago, runs the fixed-step update (movement, vehicles,
   villagers, foes, weather, day cycle), wires keyboard and mouse, and
   stages the four deterministic screenshot scenes behind ?shot=1..4. */
(function (TR) {

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
if (!ctx) {
  document.getElementById('fallback').style.display = 'block';
  canvas.style.display = 'none';
  return;
}

const rng = TR.makeRng(20261226);
const G = {
  time: 0, elapsed: 0, hour: 10.2, nightFactor: 0,
  state: 'title',           // title | play
  paused: false, mapOpen: false, won: false, gameOver: false,
  cam: { x: 900, y: 2150, zoom: 0.92, tx: 900, ty: 2150, tzoom: 0.92 },
  player: TR.newPlayer(),
  horse: TR.newHorse(),
  skiff: TR.newSkiff(),
  quest: TR.newQuestState(),
  terrain: TR.generateTerrain(),
  shards: TR.shardSpots(),
  enemies: TR.enemySpots().map(function (s) { return TR.newEnemy(s, rng); }),
  npcs: TR.NPCS.map(function (d) { return TR.newNpcState(d, rng); }),
  animals: [],
  boss: TR.newBoss(),
  particles: [], flares: [], birds: [], fireflies: [],
  dialogue: null, prompt: '', waypoint: null,
  weather: 'clear', weatherTimer: 26, rain: 0,
  shake: 0, defeated: 0, titleRibbon: false, shot: 0,
  keys: {}, mouse: { x: 640, y: 400 },
};
window.TIDEGLASS = G;

/* Wildlife: sheep on the meadows, wild horses on the plains, gulls over
   the channels, fireflies waiting for dark. */
(function seedLife() {
  const sheepHomes = [[1050, 2380], [700, 1850], [1200, 1050], [2350, 2580], [3700, 2380]];
  for (const home of sheepHomes) {
    for (let i = 0; i < 4; i++) {
      G.animals.push(TR.newAnimal('sheep', home[0] + (rng() - 0.5) * 160, home[1] + (rng() - 0.5) * 110, rng));
    }
  }
  const horseHomes = [[1300, 2250, '#6e4a34'], [2250, 2450, '#a87c58'], [1500, 900, '#4a3a34'], [3900, 2300, '#8a6a4a']];
  for (const home of horseHomes) {
    const an = TR.newAnimal('horse', home[0], home[1], rng);
    an.coat = home[2];
    G.animals.push(an);
  }
  for (let i = 0; i < 16; i++) {
    G.birds.push({
      x: rng() * TR.WORLD_W, y: rng() * TR.WORLD_H,
      vx: 40 + rng() * 55, vy: (rng() - 0.5) * 26, phase: rng() * 10,
    });
  }
  for (let i = 0; i < 90; i++) {
    const isl = TR.ISLANDS[Math.floor(rng() * TR.ISLANDS.length)];
    G.fireflies.push({
      x: isl.x + (rng() - 0.5) * isl.rx * 1.5,
      y: isl.y + (rng() - 0.5) * isl.ry * 1.5,
      phase: rng() * 10, vx: (rng() - 0.5) * 22, vy: (rng() - 0.5) * 16,
    });
  }
})();

function nightFactorFor(hour) {
  if (hour >= 20.5 || hour < 5) return 1;
  if (hour < 6.8) return 1 - (hour - 5) / 1.8;
  if (hour > 18.6) return (hour - 18.6) / 1.9;
  return 0;
}
function surfaceAt(x, y) {
  const land = TR.landAt(x, y);
  if (!land) return 'sand';
  if (land.depth < 0.07) return 'sand';
  if (land.island.biome === 'snow') return 'snow';
  if (TR.onBridge(x, y)) return 'wood';
  return 'grass';
}

/* Movement with axis-separated collision so the keeper slides along shores
   instead of sticking to them. */
function tryMove(entity, dx, dy, mode) {
  const passable = mode === 'skiff' ? TR.sailable : mode === 'glide' ? function () { return true; } : TR.walkable;
  if (passable(entity.x + dx, entity.y)) entity.x += dx;
  if (passable(entity.x, entity.y + dy)) entity.y += dy;
  entity.x = TR.clamp(entity.x, 36, TR.WORLD_W - 36);
  entity.y = TR.clamp(entity.y, 36, TR.WORLD_H - 36);
}

function inputVector() {
  const k = G.keys;
  let x = 0, y = 0;
  if (k['a'] || k['arrowleft']) x -= 1;
  if (k['d'] || k['arrowright']) x += 1;
  if (k['w'] || k['arrowup']) y -= 1;
  if (k['s'] || k['arrowdown']) y += 1;
  const len = Math.sqrt(x * x + y * y);
  if (len > 0) { x /= len; y /= len; }
  return { x: x, y: y, active: len > 0 };
}

function updatePlayer(dt) {
  const p = G.player;
  const input = inputVector();
  const running = (G.keys['shift']) && p.stamina > 1;
  const tuning = TR.VEHICLE_TUNING[p.mode];
  let speed = running ? tuning.runSpeed : tuning.speed;
  if (p.mode === 'foot' && running) p.stamina = Math.max(0, p.stamina - dt * 26);
  else p.stamina = Math.min(100, p.stamina + dt * (p.mode === 'foot' ? 17 : 24));
  if (p.mode === 'glide') {
    /* The glider always flies forward; steering banks the wing. */
    const steer = (G.keys['a'] || G.keys['arrowleft'] ? -1 : 0) + (G.keys['d'] || G.keys['arrowright'] ? 1 : 0);
    p.face += steer * dt * 1.55;
    p.glideBank = TR.lerp(p.glideBank || 0, steer * 0.34, dt * 6);
    const climb = (G.keys['w'] || G.keys['arrowup']) ? 26 : 0;
    const dive = (G.keys['s'] || G.keys['arrowdown']) ? 60 : 0;
    p.altitude -= dt * (34 + dive - climb);
    speed = tuning.speed + dive * 2.4 - climb * 1.6;
    p.x += Math.cos(p.face) * speed * dt;
    p.y += Math.sin(p.face) * speed * dt;
    p.x = TR.clamp(p.x, 40, TR.WORLD_W - 40);
    p.y = TR.clamp(p.y, 40, TR.WORLD_H - 40);
    p.speedNow = speed;
    if (Math.random() < dt * 9) {
      G.particles.push({
        x: p.x + (Math.random() - 0.5) * 130, y: p.y - p.altitude + 30,
        vx: -Math.cos(p.face) * 130, vy: 26, life: 0.55, maxLife: 0.55,
        size: 2.4, color: 'rgba(255,255,255,0.8)', kind: 'spark', grav: 0,
      });
    }
    if (p.altitude <= 0) {
      p.altitude = 0;
      if (TR.walkable(p.x, p.y)) {
        p.mode = 'foot';
        TR.spawnDust(G, p.x, p.y, 10);
        G.quest.banner = 'Touchdown. The Reach looks smaller from up there.';
        G.quest.bannerTimer = 3;
      } else {
        const shore = TR.nearestShore(p.x, p.y);
        if (shore) { p.x = shore.x; p.y = shore.y; }
        p.mode = 'foot';
        TR.Audio.splash();
        TR.hurtPlayer(G, 0.5, p.x + 30, p.y);
        G.quest.banner = 'A wet landing! You scramble ashore.';
        G.quest.bannerTimer = 3.4;
      }
    }
    return;
  }
  if (!input.active) {
    p.speedNow = TR.lerp(p.speedNow, 0, dt * 8);
    if (p.mode === 'horse') { G.horse.moving = false; G.horse.gallop = false; }
    if (p.mode === 'skiff') G.skiff.moving = false;
    return;
  }
  const targetFace = Math.atan2(input.y, input.x);
  const turnRate = p.mode === 'skiff' ? 3.2 : 11;
  p.face = TR.angleLerp(p.face, targetFace, Math.min(1, dt * turnRate));
  const dx = input.x * speed * dt;
  const dy = input.y * speed * dt;
  const beforeX = p.x, beforeY = p.y;
  tryMove(p, dx, dy, p.mode);
  const moved = TR.dist(p.x, p.y, beforeX, beforeY);
  p.speedNow = dt > 0 ? moved / dt : 0;
  p.walkPhase += dt * (running ? 13 : 9.5) * (p.speedNow > 12 ? 1 : 0);
  p.stepTimer -= dt * (running ? 1.5 : 1);
  if (p.mode === 'foot' && p.stepTimer <= 0 && p.speedNow > 30) {
    p.stepTimer = 0.34;
    TR.Audio.footstep(surfaceAt(p.x, p.y));
    if (surfaceAt(p.x, p.y) === 'sand') TR.spawnDust(G, p.x, p.y, 2, 'rgba(236,217,160,0.5)');
  }
  if (p.mode === 'horse') {
    const h = G.horse;
    h.x = p.x; h.y = p.y; h.face = p.face;
    h.moving = p.speedNow > 20;
    h.gallop = running && h.moving;
    h.phase += dt * (h.gallop ? 15 : 10);
    if (h.moving && p.stepTimer <= 0) {
      p.stepTimer = h.gallop ? 0.21 : 0.32;
      TR.Audio.hoof();
      TR.spawnDust(G, p.x - Math.cos(p.face) * 34, p.y + 4, h.gallop ? 4 : 2);
    }
  }
  if (p.mode === 'skiff') {
    const s = G.skiff;
    s.x = p.x; s.y = p.y; s.face = p.face;
    s.moving = p.speedNow > 20;
    if (s.moving && Math.random() < dt * 14) {
      s.wake.push({ x: p.x - Math.cos(p.face) * 52, y: p.y - Math.sin(p.face) * 52 + 12, life: 1, ang: p.face });
      if (s.wake.length > 42) s.wake.shift();
    }
    if (s.moving && Math.random() < dt * 2.2) TR.Audio.splash();
  }
  /* jumping arc */
  if (p.jumpV !== 0 || p.jumpZ > 0) {
    p.jumpZ += p.jumpV * dt;
    p.jumpV -= 900 * dt;
    if (p.jumpZ <= 0) { p.jumpZ = 0; p.jumpV = 0; TR.spawnDust(G, p.x, p.y, 4); }
  }
}

function nearestNpc(maxDist) {
  let best = null, bestD = maxDist;
  for (const npc of G.npcs) {
    const d = TR.dist(G.player.x, G.player.y, npc.x, npc.y);
    if (d < bestD) { bestD = d; best = npc; }
  }
  return best;
}
function nearestLantern(maxDist) {
  let best = null, bestD = maxDist;
  for (const lan of TR.LANTERNS) {
    const d = TR.dist(G.player.x, G.player.y, lan.x, lan.y);
    if (d < bestD) { bestD = d; best = lan; }
  }
  return best;
}

function computePrompt() {
  const p = G.player;
  if (G.state !== 'play' || G.mapOpen || G.quest.logOpen) { G.prompt = ''; return; }
  const lan = nearestLantern(96);
  if (lan && !G.quest.lit[lan.id] && p.mode === 'foot') {
    G.prompt = 'E · Relight the ' + lan.name;
    return;
  }
  if (p.mode === 'foot' && TR.dist(p.x, p.y, G.horse.x, G.horse.y) < 104) {
    G.prompt = 'E · Ride Bramble the horse';
    return;
  }
  if (p.mode === 'foot' && TR.dist(p.x, p.y, G.skiff.x, G.skiff.y) < 128) {
    G.prompt = "E · Board Mara's skiff";
    return;
  }
  if (p.mode === 'horse') { G.prompt = 'E · Dismount · Shift gallop'; return; }
  if (p.mode === 'skiff') { G.prompt = 'E · Step ashore (near land)'; return; }
  if (p.mode === 'glide') { G.prompt = 'A/D bank · W climb · S dive'; return; }
  const npc = nearestNpc(104);
  if (npc) { G.prompt = 'F · Talk to ' + npc.def.name; return; }
  const lm = TR.LANDMARKS.find(function (l) { return TR.dist(p.x, p.y, l.x, l.y) < 130; });
  if (lm && (lm.kind === 'shrine' || lm.kind === 'tower' || lm.kind === 'storm')) {
    G.prompt = 'Space, Space again · glide from ' + lm.name;
    return;
  }
  G.prompt = '';
}

function interact() {
  const p = G.player;
  TR.Audio.ensure();
  if (p.mode === 'horse') {
    p.mode = 'foot';
    const side = { x: p.x + Math.cos(p.face + Math.PI / 2) * 52, y: p.y + Math.sin(p.face + Math.PI / 2) * 52 };
    if (TR.walkable(side.x, side.y)) { p.x = side.x; p.y = side.y; }
    G.horse.x = p.x - Math.cos(p.face + Math.PI / 2) * 30;
    G.horse.y = p.y - Math.sin(p.face + Math.PI / 2) * 30;
    TR.Audio.mount();
    return;
  }
  if (p.mode === 'skiff') {
    const shore = TR.nearestShore(p.x, p.y);
    if (shore && TR.dist(p.x, p.y, shore.x, shore.y) < 300) {
      G.skiff.x = p.x; G.skiff.y = p.y;
      p.x = shore.x; p.y = shore.y;
      p.mode = 'foot';
      TR.Audio.splash();
      G.quest.banner = 'Ashore. The skiff waits where you left her.';
      G.quest.bannerTimer = 2.6;
    } else {
      G.quest.banner = 'Too far from shore to step off. Sail closer to land.';
      G.quest.bannerTimer = 2.6;
    }
    return;
  }
  if (p.mode !== 'foot') return;
  const lan = nearestLantern(110);
  if (lan && !G.quest.lit[lan.id]) {
    G.quest.lit[lan.id] = true;
    TR.Audio.chime();
    TR.spawnSparkles(G, lan.x + 14, lan.y - 60, 42, '#ffd98c');
    G.shake = Math.max(G.shake, 0.16);
    const step = TR.currentStep(G.quest);
    if (step && step.kind === 'lantern' && step.lantern === lan.id) {
      const next = TR.QUEST_STEPS[G.quest.step + 1];
      TR.advanceQuest(G, lan.name + ' relit! ' + (next ? 'Next: ' + next.title : ''));
    } else if (step && step.kind === 'lanternPair' && (step.lantern === lan.id || step.lantern2 === lan.id)) {
      const other = step.lantern === lan.id ? step.lantern2 : step.lantern;
      if (G.quest.lit[other]) TR.pollQuest(G);
      else {
        G.quest.banner = lan.name + ' relit! One shore remains.';
        G.quest.bannerTimer = 3.6;
        const otherLan = TR.LANTERNS.find(function (l) { return l.id === other; });
        if (otherLan) { step.x = otherLan.x; step.y = otherLan.y; }
      }
    } else {
      G.quest.banner = lan.name + ' relit · ' + TR.litCount(G.quest) + ' of 7 lanterns burning';
      G.quest.bannerTimer = 3.6;
    }
    return;
  }
  if (TR.dist(p.x, p.y, G.horse.x, G.horse.y) < 118) {
    p.mode = 'horse';
    p.x = G.horse.x; p.y = G.horse.y; p.face = G.horse.face;
    TR.Audio.mount();
    G.quest.banner = 'Riding Bramble · Shift to gallop · E to dismount';
    G.quest.bannerTimer = 2.8;
    return;
  }
  if (TR.dist(p.x, p.y, G.skiff.x, G.skiff.y) < 142) {
    const water = TR.nearestWater(G.skiff.x, G.skiff.y);
    p.mode = 'skiff';
    p.x = water ? water.x : G.skiff.x;
    p.y = water ? water.y : G.skiff.y;
    G.skiff.x = p.x; G.skiff.y = p.y;
    p.face = G.skiff.face;
    TR.Audio.splash();
    G.quest.banner = "Sailing Mara's skiff · click to set a waypoint · E near shore to land";
    G.quest.bannerTimer = 3.2;
    return;
  }
}
function talk() {
  const npc = nearestNpc(126);
  if (npc) TR.openDialogue(G, npc);
  else {
    G.quest.banner = 'No one close enough to talk to. Villagers wear name tags.';
    G.quest.bannerTimer = 2.4;
  }
}
function jumpOrGlide() {
  const p = G.player;
  TR.Audio.ensure();
  if (p.mode === 'glide') return;
  if (p.mode !== 'foot') return;
  if (p.jumpZ > 26) {
    /* second press in the air: the glider catches */
    const high = TR.LANDMARKS.some(function (l) {
      return (l.kind === 'shrine' || l.kind === 'tower' || l.kind === 'storm') &&
             TR.dist(p.x, p.y, l.x, l.y) < 340;
    });
    p.mode = 'glide';
    p.altitude = high ? 330 : 150;
    p.jumpZ = 0; p.jumpV = 0;
    TR.Audio.glide();
    G.quest.banner = 'Gliding! A/D to bank, W to climb, S to dive.';
    G.quest.bannerTimer = 2.8;
    return;
  }
  if (p.jumpZ === 0) {
    p.jumpV = 380;
    p.jumpZ = 1;
    TR.Audio.footstep('grass');
  }
}
function restart() {
  const p = G.player;
  p.x = 900; p.y = 2240; p.mode = 'foot'; p.hearts = p.maxHearts;
  p.altitude = 0; p.jumpZ = 0; p.invuln = 1;
  G.horse.x = 1120; G.horse.y = 2330;
  G.skiff.x = 520; G.skiff.y = 2520;
  G.gameOver = false;
  G.cam.x = p.x; G.cam.y = p.y;
  G.quest.banner = 'Back on your feet at Brinemarket Harbor.';
  G.quest.bannerTimer = 3;
}

function update(dt) {
  G.time += dt;
  G.shake = Math.max(0, G.shake - dt * 1.7);
  if (!G.shot) G.quest.bannerTimer = Math.max(0, G.quest.bannerTimer - dt);
  if (G.state !== 'play' || G.paused || G.mapOpen || G.quest.logOpen) return;
  G.elapsed += dt;
  if (!G.shot) G.hour = (G.hour + dt * (24 / 420)) % 24;  // a full day in seven minutes
  G.nightFactor = nightFactorFor(G.hour);
  const p = G.player;
  p.invuln = Math.max(0, p.invuln - dt);
  p.hurtTimer = Math.max(0, p.hurtTimer - dt);
  p.flareTimer = Math.max(0, p.flareTimer - dt);
  if (!G.gameOver && !G.won) updatePlayer(dt);
  else if (G.won) updatePlayer(dt);
  for (const npc of G.npcs) TR.updateNpc(npc, dt, rng);
  for (const an of G.animals) TR.updateAnimal(an, dt, rng);
  if (!G.shot) for (const e of G.enemies) TR.updateEnemy(G, e, dt);
  if (!G.shot) TR.updateBoss(G, dt);
  else if (G.boss) G.boss.phase += dt * 2.2;
  TR.updateFlares(G, dt);
  TR.updateParticles(G, dt);
  TR.pollQuest(G);
  /* shards */
  for (const sh of G.shards) {
    if (!sh.taken && TR.dist2(p.x, p.y, sh.x, sh.y) < 52 * 52 && p.mode !== 'glide') {
      sh.taken = true;
      p.shards++;
      TR.Audio.pickup();
      TR.spawnSparkles(G, sh.x, sh.y - 24, 20, '#6ef0e1');
      const step = TR.currentStep(G.quest);
      G.quest.banner = 'Tideglass shard gathered · ' + p.shards + ' in your satchel' +
        (step && step.kind === 'shards' ? ' (' + Math.min(p.shards, step.need) + '/' + step.need + ' for Mara)' : '');
      G.quest.bannerTimer = 2.6;
    }
  }
  /* waypoint arrival */
  if (G.waypoint && TR.dist(p.x, p.y, G.waypoint.x, G.waypoint.y) < 70) {
    G.waypoint = null;
    TR.Audio.pickup();
    G.quest.banner = 'Waypoint reached.';
    G.quest.bannerTimer = 2;
  }
  /* dialogue closes when you walk away */
  if (G.dialogue && !G.shot) {
    G.dialogue.timer -= dt;
    const npc = G.dialogue.npc;
    if (G.dialogue.timer <= 0 || (npc && TR.dist(p.x, p.y, npc.x, npc.y) > 240)) G.dialogue = null;
  }
  /* birds and fireflies */
  for (const b of G.birds) {
    b.x += b.vx * dt; b.y += b.vy * dt + Math.sin(G.time + b.phase) * 9 * dt;
    if (b.x > TR.WORLD_W + 80) { b.x = -80; b.y = rng() * TR.WORLD_H; }
    if (Math.random() < dt * 0.012 && TR.dist(b.x, b.y, p.x, p.y) < 700) TR.Audio.gull();
  }
  for (const f of G.fireflies) {
    f.x += (f.vx + Math.sin(G.time * 1.4 + f.phase) * 16) * dt;
    f.y += (f.vy + Math.cos(G.time * 1.1 + f.phase) * 13) * dt;
  }
  /* weather: clear spells, rain bursts, storm near the Warden */
  if (!G.shot) G.weatherTimer -= dt;
  if (!G.shot && G.weatherTimer <= 0) {
    G.weatherTimer = 22 + rng() * 30;
    G.weather = G.weather === 'rain' ? 'clear' : (rng() > 0.45 ? 'rain' : 'clear');
    if (G.weather === 'rain') {
      G.quest.banner = 'Rain sweeps in off the channel.';
      G.quest.bannerTimer = 2.6;
    }
  }
  const bossStorm = G.boss && G.boss.active ? 0.85 : 0;
  const rainTarget = Math.max(G.weather === 'rain' ? 0.8 : 0, bossStorm);
  G.rain = TR.lerp(G.rain, rainTarget, dt * 0.55);
  if (G.rain > 0.5 && Math.random() < dt * 0.14) {
    TR.Audio.thunder();
    G.shake = Math.max(G.shake, 0.22);
  }
  /* ambient audio follows the shore */
  if (TR.Audio.ctx) {
    const land = TR.landAt(p.x, p.y);
    TR.Audio.setShoreLevel(p.mode === 'skiff' ? 1 : land ? TR.clamp(1 - land.depth * 2.4, 0.12, 1) : 1);
    if (Math.random() < dt * 0.008 && TR.dist(p.x, p.y, 1050, 900) < 620) TR.Audio.bell();
  }
  /* gentle heart mend near lit lanterns */
  const lan = nearestLantern(150);
  if (lan && G.quest.lit[lan.id] && p.hearts < p.maxHearts) {
    p.hearts = Math.min(p.maxHearts, p.hearts + dt * 0.08);
  }
  if (!G.shot) computePrompt();
  /* camera follows with a look-ahead toward travel */
  const lookX = Math.cos(p.face) * Math.min(90, p.speedNow * 0.22);
  const lookY = Math.sin(p.face) * Math.min(70, p.speedNow * 0.17);
  G.cam.tx = TR.clamp(p.x + lookX, 560, TR.WORLD_W - 560);
  G.cam.ty = TR.clamp(p.y + lookY, 380, TR.WORLD_H - 380);
  G.cam.tzoom = G.shot ? G.cam.tzoom : (p.mode === 'glide' ? 0.72 : p.mode === 'skiff' ? 0.8 : 0.92);
  const k = G.shot ? 0 : Math.min(1, dt * 3.4);
  G.cam.x = TR.lerp(G.cam.x, G.cam.tx, k);
  G.cam.y = TR.lerp(G.cam.y, G.cam.ty, k);
  G.cam.zoom = TR.lerp(G.cam.zoom, G.cam.tzoom, Math.min(1, dt * 2.2));
  for (const w of G.skiff.wake) w.life -= dt * 0.5;
  G.skiff.wake = G.skiff.wake.filter(function (w) { return w.life > 0; });
}

function render() {
  TR.drawWorld(ctx, G);
  if (G.state === 'title') {
    TR.drawHUD(ctx, G);
    TR.drawTitleScreen(ctx, G);
    return;
  }
  TR.drawHUD(ctx, G);
  if (G.quest.logOpen) TR.drawQuestLog(ctx, G);
  if (G.mapOpen) TR.drawFullMap(ctx, G);
  if (G.paused) TR.drawPause(ctx, G);
  if (G.won && G.quest.bannerTimer <= 0) TR.drawEnding(ctx, G);
  if (G.gameOver) TR.drawEnding(ctx, G);
}

let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

/* Input ------------------------------------------------------------------- */
window.addEventListener('keydown', function (ev) {
  const key = ev.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(key) >= 0) ev.preventDefault();
  G.keys[key === ' ' ? 'space' : key] = true;
  if (key === 'shift') G.keys['shift'] = true;
  TR.Audio.ensure();
  if (G.state === 'title') {
    if (key === 'enter' || key === ' ') { G.state = 'play'; }
    return;
  }
  if (key === 'm') { G.mapOpen = !G.mapOpen; G.quest.logOpen = false; }
  else if (key === 'q') { G.quest.logOpen = !G.quest.logOpen; G.mapOpen = false; }
  else if (key === 'p') G.paused = !G.paused;
  else if (key === 'escape') {
    if (G.mapOpen) G.mapOpen = false;
    else if (G.quest.logOpen) G.quest.logOpen = false;
    else G.paused = !G.paused;
  }
  else if (key === 'n') {
    const muted = TR.Audio.toggleMute();
    G.quest.banner = muted ? 'Sound off · N to unmute' : 'Sound on · waves, chimes and gulls';
    G.quest.bannerTimer = 2.2;
  }
  else if (key === 'e' && !G.paused && !G.mapOpen) interact();
  else if (key === 'f' && !G.paused && !G.mapOpen) talk();
  else if (key === ' ' && !G.paused && !G.mapOpen) jumpOrGlide();
  else if (key === 'j' && !G.paused && !G.mapOpen) {
    const p = G.player;
    TR.fireFlare(G, p.x + Math.cos(p.face) * 320, p.y + Math.sin(p.face) * 320);
  }
  else if (key === 'r') restart();
  else if (key === 'enter' && G.won) { G.quest.bannerTimer = 0; G.won = false; }
});
window.addEventListener('keyup', function (ev) {
  const key = ev.key.toLowerCase();
  G.keys[key === ' ' ? 'space' : key] = false;
  if (key === 'shift') G.keys['shift'] = false;
});
function canvasPoint(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) / rect.width * 1280,
    y: (ev.clientY - rect.top) / rect.height * 800,
  };
}
canvas.addEventListener('mousemove', function (ev) { G.mouse = canvasPoint(ev); });
canvas.addEventListener('click', function (ev) {
  TR.Audio.ensure();
  const pt = canvasPoint(ev);
  if (G.state === 'title') { G.state = 'play'; return; }
  if (G.mapOpen || G.quest.logOpen || G.paused) return;
  const wx = G.cam.x + (pt.x - 640) / G.cam.zoom;
  const wy = G.cam.y + (pt.y - 400) / G.cam.zoom;
  /* clicking a foe flares it; clicking elsewhere sets the waypoint */
  let foe = null;
  for (const e of G.enemies) {
    if (!e.dead && TR.dist(wx, wy, e.x, e.y) < 90) foe = e;
  }
  if (G.boss && G.boss.active && TR.dist(wx, wy, G.boss.x, G.boss.y - 60) < 150) foe = G.boss;
  if (foe) {
    TR.fireFlare(G, foe.x, foe.y - 30);
    return;
  }
  G.waypoint = { x: TR.clamp(wx, 40, TR.WORLD_W - 40), y: TR.clamp(wy, 40, TR.WORLD_H - 40) };
  TR.spawnSparkles(G, G.waypoint.x, G.waypoint.y - 20, 14, '#6ef0e1');
  G.quest.banner = 'Waypoint set · ' + TR.fmtDist(TR.dist(G.player.x, G.player.y, wx, wy)) + ' away · dotted route on M';
  G.quest.bannerTimer = 2.4;
});

/* Screenshot staging: deterministic scenes for the contact sheet. Each
   shot sets position, vehicle, hour, quest progress and panels so a
   headless capture shows the game at its most readable. */
function stageShot(n) {
  G.shot = n;
  G.state = 'play';
  const p = G.player;
  const setQuest = function (step, litIds) {
    G.quest.step = step;
    G.quest.lit = {};
    for (const id of litIds) G.quest.lit[id] = true;
  };
  if (n === 1) {
    /* Cover: golden hour over Brinemarket, keeper on Bramble in the
       foreground, lighthouse and skiff in frame, title ribbon below. */
    setQuest(3, ['lan-harbor']);
    p.shards = 5; p.hearts = 5;
    p.mode = 'horse';
    p.x = 905; p.y = 2355; p.face = -0.35;
    G.horse.x = p.x; G.horse.y = p.y; G.horse.face = -0.35;
    G.horse.moving = true; G.horse.gallop = true; G.horse.phase = 2.2;
    G.skiff.x = 470; G.skiff.y = 2420; G.skiff.face = 0.5;
    G.hour = 17.75;
    G.cam.x = 810; G.cam.y = 2060; G.cam.zoom = 0.63; G.cam.tzoom = 0.63;
    G.titleRibbon = true;
    G.quest.banner = 'Quest updated: Ride to Windmill Hill';
    G.quest.bannerTimer = 99;
    G.prompt = '';
  } else if (n === 2) {
    /* The full route chart over a mid-voyage world. */
    setQuest(5, ['lan-harbor', 'lan-windmill', 'lan-pine']);
    p.shards = 9; p.hearts = 4.5;
    p.mode = 'skiff';
    p.x = 1900; p.y = 1620; p.face = 0.65;
    G.skiff.x = p.x; G.skiff.y = p.y; G.skiff.face = 0.65; G.skiff.moving = true;
    G.waypoint = { x: 2350, y: 2320 };
    G.hour = 11.4;
    G.cam.x = 1900; G.cam.y = 1620; G.cam.zoom = 0.8; G.cam.tzoom = 0.8;
    G.mapOpen = true;
  } else if (n === 3) {
    /* Sunset sail between Pinewood and Snowpeak, Mara's words aboard. */
    setQuest(4, ['lan-harbor', 'lan-windmill']);
    p.shards = 7; p.hearts = 5;
    p.mode = 'skiff';
    p.x = 1820; p.y = 1160; p.face = -0.35;
    G.skiff.x = p.x; G.skiff.y = p.y; G.skiff.face = -0.35; G.skiff.moving = true;
    for (let i = 0; i < 16; i++) {
      G.skiff.wake.push({ x: p.x - 60 - i * 26, y: p.y + 26 + i * 9, life: 1 - i * 0.05, ang: -0.35 });
    }
    G.hour = 18.35;
    G.weather = 'clear'; G.rain = 0;
    G.cam.x = 1820; G.cam.y = 1080; G.cam.zoom = 0.74; G.cam.tzoom = 0.74;
    const mara = G.npcs[0];
    G.dialogue = {
      name: 'Mara the Keeper', role: 'Lighthouse keeper · aboard',
      text: 'Light them in order and the Reach remembers its roads. Pinewood chapel is next — mind the sprites in the channel.',
      timer: 99, npc: mara,
    };
    G.quest.banner = 'Sailing to Pinewood Chapel · lantern 3 of 7 ahead';
    G.quest.bannerTimer = 99;
  } else if (n === 4) {
    /* Night finale at the Storm Shrine. */
    setQuest(8, ['lan-harbor', 'lan-windmill', 'lan-pine', 'lan-dune', 'lan-snow', 'lan-marsh', 'lan-ember']);
    p.shards = 17; p.hearts = 4;
    p.mode = 'foot';
    p.x = 4105; p.y = 652; p.face = -0.7; p.walkPhase = 3;
    G.horse.x = 3920; G.horse.y = 880; G.horse.face = 0.4;
    G.hour = 21.6;
    G.cam.x = 4105; G.cam.y = 620; G.cam.zoom = 0.8; G.cam.tzoom = 0.8;
    G.boss.active = true; G.boss.state = 'hover'; G.boss.hp = 6;
    G.boss.x = 4236; G.boss.y = 606;
    G.weather = 'rain'; G.rain = 0.3;
    G.quest.banner = 'Quest 9/9: Face the Storm Warden — flare it when it dives!';
    G.quest.bannerTimer = 99;
    G.prompt = 'J or click · Lantern flare · Space jump';
    TR.spawnSparkles(G, p.x + 30, p.y - 60, 18, '#ffd98c');
  }
  G.nightFactor = nightFactorFor(G.hour);
  /* let the staged scene settle: villagers, weather, particles */
  for (let i = 0; i < 40; i++) update(0.05);
  G.quest.bannerTimer = Math.max(G.quest.bannerTimer, 99);
  if (G.dialogue) G.dialogue.timer = 99;
  computePrompt();
  if (n === 1) G.prompt = '';
  if (n === 3) G.prompt = '';
  if (n === 4) G.prompt = 'J or click · Lantern flare · Space jump';
}

const params = new URLSearchParams(window.location.search);
const shotParam = parseInt(params.get('shot') || '0', 10);
if (shotParam >= 1 && shotParam <= 4) stageShot(shotParam);
else {
  G.cam.x = G.player.x; G.cam.y = G.player.y - 60;
  G.hour = 17.4;
  G.nightFactor = nightFactorFor(G.hour);
}
requestAnimationFrame(frame);

})(window.TR);
