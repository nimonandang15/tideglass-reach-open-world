'use strict';
/* Tideglass Reach — HUD and maps.
   Hearts, stamina, satchel counts, compass strip, round minimap, objective
   card, prompts, dialogue, quest log, the full-screen route map, title,
   pause and ending screens. All parchment-and-ink, readable at small size. */
(function (TR) {

const P = TR.PALETTE;
function panel(ctx, x, y, w, h, alpha) {
  ctx.save();
  ctx.shadowColor = 'rgba(10,26,38,0.45)';
  ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
  ctx.fillStyle = 'rgba(247,234,208,' + (alpha == null ? 0.94 : alpha) + ')';
  TR.roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(138,101,52,0.85)'; ctx.lineWidth = 2.4;
  TR.roundRect(ctx, x, y, w, h, 14); ctx.stroke();
  ctx.strokeStyle = 'rgba(138,101,52,0.35)'; ctx.lineWidth = 1.2;
  TR.roundRect(ctx, x + 5, y + 5, w - 10, h - 10, 10); ctx.stroke();
  ctx.restore();
}
TR.hudPanel = panel;
function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text).split(' ');
  let line = '', lines = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? line + ' ' + words[i] : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (maxLines && lines >= maxLines) return lines;
      line = words[i];
    } else line = test;
  }
  if (line) { ctx.fillText(line, x, y + lines * lineHeight); lines++; }
  return lines;
}
TR.wrapText = wrapText;

function drawHeart(ctx, x, y, s, fill) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.bezierCurveTo(-16, -2, -11, -15, -4.5, -15);
  ctx.bezierCurveTo(-1, -15, 0, -11, 0, -8);
  ctx.bezierCurveTo(0, -11, 1, -15, 4.5, -15);
  ctx.bezierCurveTo(11, -15, 16, -2, 0, 10);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(110,30,44,0.8)'; ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(-5.4, -8.6, 3, 2, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/* Map drawing shared by minimap and the full route map. The route is the
   dotted line through every quest stop, travelled gold, ahead teal. */
function mapIslandPath(ctx, isl, mx, my, scale) {
  ctx.beginPath();
  const steps = 56;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wob = 1 + isl.wobble * Math.sin(a * 3 + isl.seed) +
                isl.wobble * 0.6 * Math.sin(a * 5 + isl.seed * 2.7) +
                isl.wobble * 0.35 * Math.sin(a * 8 + isl.seed * 5.1);
    const x = mx + (isl.x + Math.cos(a) * isl.rx * wob) * scale;
    const y = my + (isl.y + Math.sin(a) * isl.ry * wob) * scale;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}
TR.routePoints = function (G) {
  const pts = [{ x: 900, y: 2150, label: 'Start' }];
  for (const step of TR.QUEST_STEPS) pts.push({ x: step.x, y: step.y, label: step.title });
  return pts;
};
function drawRoute(ctx, G, mx, my, scale, width) {
  const pts = TR.routePoints(G);
  const doneUpto = G.quest.done ? pts.length - 1 : G.quest.step + 1;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  /* travelled route, solid gold */
  ctx.strokeStyle = '#e8a83e'; ctx.lineWidth = width;
  ctx.beginPath();
  for (let i = 0; i <= doneUpto && i < pts.length; i++) {
    const x = mx + pts[i].x * scale, y = my + pts[i].y * scale;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  /* route ahead, dotted teal from the player through remaining stops */
  ctx.strokeStyle = '#1d8a84'; ctx.lineWidth = width;
  ctx.setLineDash([1, width * 2.6]);
  ctx.beginPath();
  ctx.moveTo(mx + G.player.x * scale, my + G.player.y * scale);
  for (let i = doneUpto; i < pts.length; i++) {
    ctx.lineTo(mx + pts[i].x * scale, my + pts[i].y * scale);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  /* stop pins */
  for (let i = 1; i < pts.length; i++) {
    const x = mx + pts[i].x * scale, y = my + pts[i].y * scale;
    const isDone = i <= doneUpto - 0 && (G.quest.done || i <= G.quest.step);
    const isNext = !G.quest.done && i === G.quest.step + 1;
    ctx.fillStyle = isNext ? '#e8a83e' : isDone ? '#7ab84e' : '#f7ead0';
    ctx.strokeStyle = '#5a4028'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(x, y, isNext ? width * 2.1 : width * 1.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a2c1c';
    ctx.font = '700 ' + Math.round(width * 2.2) + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(i), x, y + width * 0.8);
  }
  ctx.restore();
}
function drawMapBase(ctx, G, mx, my, mw, mh, detailed) {
  const scale = Math.min(mw / TR.WORLD_W, mh / TR.WORLD_H);
  const ox = mx + (mw - TR.WORLD_W * scale) / 2;
  const oy = my + (mh - TR.WORLD_H * scale) / 2;
  const grad = ctx.createLinearGradient(mx, my, mx, my + mh);
  grad.addColorStop(0, '#3d9ab8'); grad.addColorStop(1, '#256a96');
  ctx.fillStyle = grad;
  ctx.fillRect(mx, my, mw, mh);
  /* chart graticule */
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1;
  for (let gx = 0; gx <= TR.WORLD_W; gx += 600) {
    ctx.beginPath(); ctx.moveTo(ox + gx * scale, my); ctx.lineTo(ox + gx * scale, my + mh); ctx.stroke();
  }
  for (let gy = 0; gy <= TR.WORLD_H; gy += 600) {
    ctx.beginPath(); ctx.moveTo(mx, oy + gy * scale); ctx.lineTo(mx + mw, oy + gy * scale); ctx.stroke();
  }
  for (const isl of TR.ISLANDS) {
    mapIslandPath(ctx, isl, ox, oy, scale);
    ctx.fillStyle = isl.sand; ctx.fill();
    ctx.save(); ctx.translate(0, 0); ctx.restore();
    /* grass heart: shrink toward island centre */
    ctx.save();
    const cx = ox + isl.x * scale, cy = oy + isl.y * scale;
    ctx.translate(cx, cy); ctx.scale(0.88, 0.88); ctx.translate(-cx, -cy);
    mapIslandPath(ctx, isl, ox, oy, scale);
    ctx.fillStyle = isl.grass; ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(90,64,40,0.55)'; ctx.lineWidth = detailed ? 2 : 1.2;
    mapIslandPath(ctx, isl, ox, oy, scale); ctx.stroke();
  }
  /* bridges */
  ctx.strokeStyle = '#9a6c40'; ctx.lineWidth = detailed ? 4 : 2; ctx.lineCap = 'round';
  for (const b of TR.BRIDGES) {
    ctx.beginPath();
    ctx.moveTo(ox + b.x1 * scale, oy + b.y1 * scale);
    ctx.lineTo(ox + b.x2 * scale, oy + b.y2 * scale);
    ctx.stroke();
  }
  drawRoute(ctx, G, ox, oy, scale, detailed ? 4.4 : 2.6);
  /* landmarks */
  for (const lm of TR.LANDMARKS) {
    const x = ox + lm.x * scale, y = oy + lm.y * scale;
    ctx.fillStyle = '#fff7e0';
    ctx.strokeStyle = '#5a4028'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y, detailed ? 10 : 5.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8a5a1e';
    ctx.font = (detailed ? '13px' : '8px') + ' Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(lm.icon, x, y + (detailed ? 4.4 : 2.8));
    if (detailed) {
      ctx.font = '600 14.5px Georgia, serif';
      const w = ctx.measureText(lm.name).width + 12;
      ctx.fillStyle = 'rgba(247,234,208,0.88)';
      TR.roundRect(ctx, x - w / 2, y + 13, w, 20, 9); ctx.fill();
      ctx.fillStyle = '#3a2c1c';
      ctx.fillText(lm.name, x, y + 27.5);
    }
  }
  /* island names */
  if (detailed) {
    for (const isl of TR.ISLANDS) {
      const x = ox + isl.x * scale, y = oy + (isl.y - isl.ry * 0.62) * scale;
      ctx.font = '700 21px Georgia, serif';
      ctx.textAlign = 'center';
      const w = ctx.measureText(isl.name.toUpperCase()).width + 22;
      ctx.fillStyle = 'rgba(24,48,64,0.72)';
      TR.roundRect(ctx, x - w / 2, y - 16, w, 30, 14); ctx.fill();
      ctx.fillStyle = '#ffe9bd';
      ctx.fillText(isl.name.toUpperCase(), x, y + 6);
    }
  }
  /* waypoint */
  if (G.waypoint) {
    const x = ox + G.waypoint.x * scale, y = oy + G.waypoint.y * scale;
    ctx.fillStyle = '#2ea8a0';
    ctx.beginPath(); ctx.arc(x, y, detailed ? 8 : 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, detailed ? 8 : 5, 0, Math.PI * 2); ctx.stroke();
  }
  /* player arrow */
  const px = ox + G.player.x * scale, py = oy + G.player.y * scale;
  ctx.save(); ctx.translate(px, py); ctx.rotate(G.player.face + Math.PI / 2);
  ctx.fillStyle = '#c84a5e';
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, detailed ? -15 : -10);
  ctx.lineTo(detailed ? 9 : 6, detailed ? 11 : 7);
  ctx.lineTo(0, detailed ? 5 : 3);
  ctx.lineTo(detailed ? -9 : -6, detailed ? 11 : 7);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  return { ox: ox, oy: oy, scale: scale };
}

function drawMinimap(ctx, G) {
  const cx = 1148, cy = 128, r = 104;
  ctx.save();
  ctx.shadowColor = 'rgba(10,26,38,0.5)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#256a96';
  ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  drawMapBase(ctx, G, cx - r, cy - r, r * 2, r * 2, false);
  ctx.restore();
  ctx.strokeStyle = '#e8a83e'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(90,64,40,0.9)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r + 8, 0, Math.PI * 2); ctx.stroke();
  /* cardinal letters */
  ctx.fillStyle = '#ffe9bd';
  ctx.font = '700 17px Georgia, serif'; ctx.textAlign = 'center';
  const card = [['N', cx, cy - r - 14], ['S', cx, cy + r + 30], ['W', cx - r - 18, cy + 6], ['E', cx + r + 18, cy + 6]];
  for (const c of card) {
    ctx.fillStyle = 'rgba(24,38,48,0.72)';
    ctx.beginPath(); ctx.arc(c[1], c[2] - 6, 12.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9bd';
    ctx.fillText(c[0], c[1], c[2]);
  }
  /* place label under the minimap */
  const land = TR.landAt(G.player.x, G.player.y);
  const place = land ? land.island.name : 'The Open Channel';
  ctx.font = '700 16px Georgia, serif';
  const w = ctx.measureText(place).width + 26;
  ctx.fillStyle = 'rgba(24,38,48,0.78)';
  TR.roundRect(ctx, cx - w / 2, cy + r + 34, w, 27, 13); ctx.fill();
  ctx.fillStyle = '#ffe9bd';
  ctx.fillText('⌖ ' + place, cx, cy + r + 53);
}

function drawCompass(ctx, G) {
  const x = 390, y = 16, w = 500, h = 40;
  ctx.save();
  ctx.fillStyle = 'rgba(24,38,48,0.72)';
  TR.roundRect(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(232,168,62,0.8)'; ctx.lineWidth = 2;
  TR.roundRect(ctx, x, y, w, h, 20); ctx.stroke();
  ctx.beginPath(); TR.roundRect(ctx, x + 3, y + 3, w - 6, h - 6, 17); ctx.clip();
  const heading = ((G.player.face * 180 / Math.PI) + 90 + 360) % 360;
  const dirs = [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW']];
  ctx.textAlign = 'center';
  for (let deg = -90; deg <= 90; deg += 15) {
    const sx = x + w / 2 + deg * 2.7;
    ctx.fillStyle = 'rgba(247,234,208,0.5)';
    ctx.fillRect(sx - 1, y + 16, 2, 8);
  }
  for (const d of dirs) {
    let rel = ((d[0] - heading) % 360 + 540) % 360 - 180;
    if (Math.abs(rel) > 92) continue;
    const sx = x + w / 2 + rel * 2.7;
    ctx.fillStyle = d[1] === 'N' ? '#ffd98c' : '#f7ead0';
    ctx.font = '700 ' + (d[1].length === 1 ? 20 : 15) + 'px Georgia, serif';
    ctx.fillText(d[1], sx, y + 28);
  }
  /* quest marker on the strip */
  const step = TR.currentStep(G.quest);
  if (step) {
    const targetAng = Math.atan2(step.y - G.player.y, step.x - G.player.x);
    let rel = ((targetAng - G.player.face) * 180 / Math.PI + 540) % 360 - 180;
    rel = TR.clamp(rel, -88, 88);
    const sx = x + w / 2 + rel * 2.7;
    ctx.fillStyle = '#e8a83e';
    ctx.beginPath();
    ctx.moveTo(sx, y + 33); ctx.lineTo(sx - 7, y + 21); ctx.lineTo(sx + 7, y + 21);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ffd98c';
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 2); ctx.lineTo(x + w / 2 - 7, y + 13); ctx.lineTo(x + w / 2 + 7, y + 13);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawObjective(ctx, G) {
  const step = TR.currentStep(G.quest);
  const x = 18, y = 108, w = 356, h = step ? 140 : 96;
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.fillStyle = '#8a5a1e';
  ctx.font = '700 14px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('✦ MAIN QUEST · TIDE LANTERNS', x + 18, y + 27);
  if (step) {
    ctx.fillStyle = '#3a2c1c';
    ctx.font = '700 20px Georgia, serif';
    wrapText(ctx, (G.quest.step + 1) + '/9 · ' + step.title, x + 18, y + 54, w - 36, 23, 2);
    ctx.fillStyle = '#5e4a32';
    ctx.font = '15.5px Georgia, serif';
    wrapText(ctx, step.text, x + 18, y + 84, w - 36, 19, 2);
    const d = TR.dist(G.player.x, G.player.y, step.x, step.y);
    ctx.fillStyle = '#1d6e6a';
    ctx.font = '700 15px Georgia, serif';
    ctx.fillText('➤ ' + TR.fmtDist(d) + ' to the marker · Q quest log · M map', x + 18, y + h - 13);
  } else {
    ctx.fillStyle = '#3a2c1c';
    ctx.font = '700 20px Georgia, serif';
    ctx.fillText('The Reach is lit ✦', x + 18, y + 56);
    ctx.fillStyle = '#5e4a32';
    ctx.font = '15.5px Georgia, serif';
    ctx.fillText('Free roam: shards, shores and fair winds.', x + 18, y + 80);
  }
  ctx.restore();
}

function drawVitals(ctx, G) {
  const p = G.player;
  panel(ctx, 18, 16, 348, 80);
  ctx.save();
  for (let i = 0; i < p.maxHearts; i++) {
    const heartFill = p.hearts >= i + 1 ? '#e84a5e' : p.hearts >= i + 0.5 ? '#f28ba0' : '#d8c8ae';
    drawHeart(ctx, 48 + i * 40, 44, 1.15, heartFill);
  }
  /* stamina */
  ctx.fillStyle = 'rgba(90,64,40,0.35)';
  TR.roundRect(ctx, 30, 66, 196, 13, 6.5); ctx.fill();
  const stGrad = ctx.createLinearGradient(30, 0, 226, 0);
  stGrad.addColorStop(0, '#7ab84e'); stGrad.addColorStop(1, '#b8d84e');
  ctx.fillStyle = stGrad;
  if (p.stamina > 1) { TR.roundRect(ctx, 30, 66, 196 * p.stamina / 100, 13, 6.5); ctx.fill(); }
  ctx.fillStyle = '#5e4a32';
  ctx.font = '700 12.5px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('STAMINA', 32, 63);
  /* satchel counts */
  ctx.font = '700 19px Georgia, serif';
  ctx.fillStyle = '#1d8a84';
  ctx.fillText('◆ ' + p.shards, 244, 50);
  ctx.fillStyle = '#b87a1e';
  ctx.fillText('✦ ' + TR.litCount(G.quest) + '/7', 300, 50);
  ctx.fillStyle = '#5e4a32';
  ctx.font = '13px Georgia, serif';
  ctx.fillText('shards', 244, 68);
  ctx.fillText('lanterns', 300, 68);
  ctx.restore();
}

function drawClockAndMode(ctx, G) {
  const hh = Math.floor(G.hour);
  const mm = Math.floor((G.hour - hh) * 60);
  const clock = (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
  const phase = G.hour < 5.5 ? '☾ Night' : G.hour < 7.5 ? '☀ Dawn' : G.hour < 16.5 ? '☀ Day' :
                G.hour < 19 ? '☀ Golden hour' : G.hour < 20.5 ? '☾ Dusk' : '☾ Night';
  const weather = G.rain > 0.25 ? ' · 🌧 rain' : G.weather === 'rain' ? ' · rain coming' : '';
  const mode = TR.VEHICLE_TUNING[G.player.mode].label;
  const text = phase + ' ' + clock + weather + '   ·   ' + mode +
               (G.player.mode === 'glide' ? ' · ' + Math.round(G.player.altitude / 6) + ' m' : '') +
               (TR.Audio.muted ? '   ·   sound off (N)' : '');
  ctx.save();
  ctx.font = '700 16.5px Georgia, serif';
  const w = ctx.measureText(text).width + 34;
  ctx.fillStyle = 'rgba(24,38,48,0.76)';
  TR.roundRect(ctx, 640 - w / 2, 64, w, 32, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(232,168,62,0.7)'; ctx.lineWidth = 1.8;
  TR.roundRect(ctx, 640 - w / 2, 64, w, 32, 16); ctx.stroke();
  ctx.fillStyle = '#ffe9bd'; ctx.textAlign = 'center';
  ctx.fillText(text, 640, 86);
  ctx.restore();
}

function drawPrompt(ctx, G) {
  if (!G.prompt) return;
  ctx.save();
  ctx.font = '700 19px Georgia, serif';
  const w = ctx.measureText(G.prompt).width + 44;
  const y = (G.boss && G.boss.active) ? 662 : 688;
  ctx.fillStyle = 'rgba(24,38,48,0.85)';
  TR.roundRect(ctx, 640 - w / 2, y, w, 42, 21); ctx.fill();
  ctx.strokeStyle = '#e8a83e'; ctx.lineWidth = 2.4;
  TR.roundRect(ctx, 640 - w / 2, y, w, 42, 21); ctx.stroke();
  ctx.fillStyle = '#ffe9bd'; ctx.textAlign = 'center';
  ctx.fillText(G.prompt, 640, y + 28);
  ctx.restore();
}
function drawBanner(ctx, G) {
  if (G.quest.bannerTimer <= 0 || !G.quest.banner) return;
  const a = TR.clamp(G.quest.bannerTimer, 0, 1);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = '700 21px Georgia, serif';
  const w = Math.min(920, ctx.measureText(G.quest.banner).width + 70);
  ctx.fillStyle = 'rgba(24,38,48,0.88)';
  TR.roundRect(ctx, 640 - w / 2, 112, w, 52, 16); ctx.fill();
  ctx.strokeStyle = '#e8a83e'; ctx.lineWidth = 2.6;
  TR.roundRect(ctx, 640 - w / 2, 112, w, 52, 16); ctx.stroke();
  ctx.fillStyle = '#ffd98c'; ctx.textAlign = 'center';
  ctx.fillText('✦ ' + G.quest.banner, 640, 146);
  ctx.restore();
}
function drawDialogue(ctx, G) {
  if (!G.dialogue) return;
  const d = G.dialogue;
  const x = 250, y = 596, w = 780, h = 128;
  panel(ctx, x, y, w, h, 0.97);
  ctx.save();
  /* portrait medallion */
  const npc = d.npc;
  ctx.fillStyle = npc ? npc.def.coat : '#2e7a8c';
  ctx.beginPath(); ctx.arc(x + 62, y + 64, 42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#e8a83e'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(x + 62, y + 64, 42, 0, Math.PI * 2); ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(x + 62, y + 64, 40, 0, Math.PI * 2); ctx.clip();
  if (npc) {
    TR.drawPerson(ctx, x + 62, y + 122, {
      coat: npc.def.coat, hat: npc.def.hat, skin: npc.def.skin,
      phase: G.time * 2, moving: false, scale: 1.15,
    });
  }
  ctx.restore();
  ctx.fillStyle = '#8a5a1e';
  ctx.font = '700 21px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(d.name, x + 124, y + 38);
  const nameWidth = ctx.measureText(d.name).width;
  ctx.fillStyle = '#7a6248';
  ctx.font = 'italic 15.5px Georgia, serif';
  ctx.fillText('· ' + d.role, x + 124 + nameWidth + 12, y + 38);
  ctx.fillStyle = '#3a2c1c';
  ctx.font = '19px Georgia, serif';
  wrapText(ctx, '“' + d.text + '”', x + 124, y + 68, w - 152, 24, 2);
  ctx.fillStyle = '#1d6e6a';
  ctx.font = '700 13.5px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText('F talk again · walk away to close', x + w - 20, y + h - 14);
  ctx.restore();
}
function drawBossBar(ctx, G) {
  const b = G.boss;
  if (!b || !b.active || b.defeated) return;
  const x = 390, y = 714, w = 500, h = 34;
  ctx.save();
  ctx.fillStyle = 'rgba(16,26,44,0.88)';
  TR.roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = '#9ac4ff'; ctx.lineWidth = 2.4;
  TR.roundRect(ctx, x, y, w, h, 14); ctx.stroke();
  const frac = TR.clamp(b.hp / b.maxHp, 0, 1);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7a5aa8'); grad.addColorStop(1, '#c84a5e');
  ctx.fillStyle = grad;
  if (frac > 0.01) { TR.roundRect(ctx, x + 5, y + 5, (w - 10) * frac, h - 10, 10); ctx.fill(); }
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 17px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('ϟ THE STORM WARDEN · ' + Math.ceil(b.hp / 3) + ' flares to break ϟ', 640, y + 23);
  ctx.restore();
}
function drawControlsBar(ctx, G) {
  const text = 'WASD move · Shift run/gallop · E mount/board/light · F talk · Space jump/glide · J flare · Click waypoint · M map · Q quests · N sound · P pause';
  ctx.save();
  ctx.font = '600 15.5px Georgia, serif';
  const w = ctx.measureText(text).width + 36;
  ctx.fillStyle = 'rgba(24,38,48,0.78)';
  TR.roundRect(ctx, 640 - w / 2, 756, w, 32, 16); ctx.fill();
  ctx.fillStyle = '#f7ead0'; ctx.textAlign = 'center';
  ctx.fillText(text, 640, 777);
  ctx.restore();
}

TR.drawHUD = function (ctx, G) {
  drawVitals(ctx, G);
  drawObjective(ctx, G);
  drawCompass(ctx, G);
  drawClockAndMode(ctx, G);
  drawMinimap(ctx, G);
  drawBanner(ctx, G);
  if (!G.dialogue) drawPrompt(ctx, G);
  drawDialogue(ctx, G);
  drawBossBar(ctx, G);
  if (!G.dialogue && !G.mapOpen && !(G.boss && G.boss.active)) drawControlsBar(ctx, G);
  if (G.titleRibbon) TR.drawTitleRibbon(ctx, G);
};

/* Title ribbon for the cover moment; full title screen for real play. */
TR.drawTitleRibbon = function (ctx, G) {
  ctx.save();
  const w = 640, x = 640 - w / 2, y = 634;
  ctx.shadowColor = 'rgba(10,26,38,0.55)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.fillStyle = 'rgba(24,38,48,0.86)';
  TR.roundRect(ctx, x, y, w, 92, 18); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#e8a83e'; ctx.lineWidth = 3;
  TR.roundRect(ctx, x, y, w, 92, 18); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98c';
  ctx.font = '700 42px Georgia, serif';
  ctx.fillText('✦ TIDEGLASS REACH ✦', 640, y + 48);
  ctx.fillStyle = '#f7ead0';
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillText('Sail, ride and glide a living archipelago · 6 islands · 14 landmarks · 9-step quest', 640, y + 76);
  ctx.restore();
};
TR.drawTitleScreen = function (ctx, G) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,24,38,0.42)';
  ctx.fillRect(0, 0, 1280, 800);
  const x = 290, y = 74, w = 700, h = 652;
  panel(ctx, x, y, w, h, 0.97);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b87a1e';
  ctx.font = '700 20px Georgia, serif';
  ctx.fillText('✦  AN OPEN-WORLD ARCHIPELAGO  ✦', 640, y + 52);
  ctx.fillStyle = '#274b5e';
  ctx.font = '700 64px Georgia, serif';
  ctx.fillText('TIDEGLASS', 640, y + 122);
  ctx.fillText('REACH', 640, y + 186);
  ctx.fillStyle = '#5e4a32';
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText('The seven tide lanterns have gone dark. You are the keeper.', 640, y + 226);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = '#3a2c1c';
  TR.FEATURES.forEach(function (f, i) {
    ctx.fillText('✦  ' + f, 640, y + 272 + i * 30);
  });
  /* controls in two columns */
  ctx.textAlign = 'left';
  ctx.font = '15.5px Georgia, serif';
  TR.CONTROLS.forEach(function (c, i) {
    const col = i < 6 ? 0 : 1;
    const row = i % 6;
    const cx = x + 70 + col * 330;
    const cy = y + 446 + row * 24;
    ctx.fillStyle = '#8a5a1e';
    ctx.font = '700 15.5px Georgia, serif';
    ctx.fillText(c[0], cx, cy);
    ctx.fillStyle = '#3a2c1c';
    ctx.font = '15.5px Georgia, serif';
    ctx.fillText(c[1], cx + 132, cy);
  });
  const pulse = 0.75 + Math.sin(G.time * 3.4) * 0.25;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(29,110,106,' + pulse + ')';
  TR.roundRect(ctx, 490, y + h - 62, 300, 46, 23); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 21px Georgia, serif';
  ctx.fillText('▶  Click or press Enter to play', 640, y + h - 32);
  ctx.restore();
};
TR.drawPause = function (ctx, G) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,24,38,0.5)';
  ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 440, 250, 400, 300, 0.97);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#274b5e';
  ctx.font = '700 42px Georgia, serif';
  ctx.fillText('Paused', 640, 330);
  ctx.fillStyle = '#3a2c1c';
  ctx.font = '18px Georgia, serif';
  ctx.fillText('The tide waits for no keeper —', 640, 376);
  ctx.fillText('except, briefly, for you.', 640, 402);
  ctx.fillStyle = '#1d6e6a';
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText('P / Esc to resume · M map · Q quest log', 640, 462);
  ctx.fillText('R restart at the harbor', 640, 494);
  ctx.restore();
};
TR.drawEnding = function (ctx, G) {
  ctx.save();
  ctx.fillStyle = G.won ? 'rgba(30,40,20,0.38)' : 'rgba(30,16,24,0.55)';
  ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 340, 210, 600, 380, 0.97);
  ctx.textAlign = 'center';
  if (G.won) {
    ctx.fillStyle = '#b87a1e';
    ctx.font = '700 46px Georgia, serif';
    ctx.fillText('✦ The Reach Is Lit ✦', 640, 300);
    ctx.fillStyle = '#3a2c1c';
    ctx.font = '20px Georgia, serif';
    wrapText(ctx, 'Seven lanterns burn gold, the Warden is broken, and every boat in the archipelago can find its way home.', 640, 348, 500, 27, 3);
    ctx.font = '18px Georgia, serif';
    ctx.fillText('Shards gathered: ' + G.player.shards + ' · Foes scattered: ' + G.defeated +
                 ' · Time: ' + Math.floor(G.elapsed / 60) + 'm ' + Math.floor(G.elapsed % 60) + 's', 640, 452);
    ctx.fillStyle = '#1d6e6a';
    ctx.font = '700 20px Georgia, serif';
    ctx.fillText('Enter — keep roaming the lit Reach', 640, 516);
  } else {
    ctx.fillStyle = '#8c3e4a';
    ctx.font = '700 46px Georgia, serif';
    ctx.fillText('The Storm Takes You', 640, 300);
    ctx.fillStyle = '#3a2c1c';
    ctx.font = '20px Georgia, serif';
    wrapText(ctx, 'You wake on the harbor stones with Mara shaking your shoulder. The lanterns still need their keeper.', 640, 348, 500, 27, 3);
    ctx.fillStyle = '#1d6e6a';
    ctx.font = '700 20px Georgia, serif';
    ctx.fillText('R — wake at Brinemarket Harbor', 640, 516);
  }
  ctx.restore();
};

/* Quest log panel (Q). */
TR.drawQuestLog = function (ctx, G) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,24,38,0.45)';
  ctx.fillRect(0, 0, 1280, 800);
  const x = 240, y = 70, w = 800, h = 660;
  panel(ctx, x, y, w, h, 0.98);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b87a1e';
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText('✦ QUEST LOG ✦', 640, y + 44);
  ctx.fillStyle = '#274b5e';
  ctx.font = '700 34px Georgia, serif';
  ctx.fillText('Relight the Tide Lanterns', 640, y + 86);
  ctx.textAlign = 'left';
  TR.QUEST_STEPS.forEach(function (step, i) {
    const ry = y + 122 + i * 56;
    const done = G.quest.done || i < G.quest.step;
    const current = !G.quest.done && i === G.quest.step;
    if (current) {
      ctx.fillStyle = 'rgba(232,168,62,0.22)';
      TR.roundRect(ctx, x + 28, ry - 26, w - 56, 50, 12); ctx.fill();
      ctx.strokeStyle = '#e8a83e'; ctx.lineWidth = 2;
      TR.roundRect(ctx, x + 28, ry - 26, w - 56, 50, 12); ctx.stroke();
    }
    ctx.fillStyle = done ? '#7ab84e' : current ? '#e8a83e' : '#d8c8ae';
    ctx.beginPath(); ctx.arc(x + 62, ry, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a4028'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x + 62, ry, 17, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#3a2c1c';
    ctx.font = '700 17px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(done ? '✓' : String(i + 1), x + 62, ry + 6);
    ctx.textAlign = 'left';
    ctx.fillStyle = done ? '#7a6248' : '#3a2c1c';
    ctx.font = (current ? '700 ' : '') + '19px Georgia, serif';
    ctx.fillText(step.title, x + 96, ry - 2);
    ctx.fillStyle = '#7a6248';
    ctx.font = '14.5px Georgia, serif';
    ctx.fillText(step.text, x + 96, ry + 19);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1d6e6a';
  ctx.font = '700 16px Georgia, serif';
  ctx.fillText('Q or Esc to close · M for the route map', 640, y + h - 22);
  ctx.restore();
};

/* Full-screen route map (M). */
TR.drawFullMap = function (ctx, G) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,24,38,0.55)';
  ctx.fillRect(0, 0, 1280, 800);
  const x = 36, y = 30, w = 1208, h = 740;
  panel(ctx, x, y, w, h, 0.98);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#274b5e';
  ctx.font = '700 32px Georgia, serif';
  ctx.fillText('✦ Chart of the Tideglass Reach ✦', 640, y + 48);
  ctx.fillStyle = '#7a6248';
  ctx.font = 'italic 16.5px Georgia, serif';
  ctx.fillText('Six islands · fourteen landmarks · the dotted route is your lantern quest', 640, y + 74);
  const mx = x + 26, my = y + 90, mw = w - 330, mh = h - 128;
  ctx.save();
  TR.roundRect(ctx, mx, my, mw, mh, 14); ctx.clip();
  drawMapBase(ctx, G, mx, my, mw, mh, true);
  ctx.restore();
  ctx.strokeStyle = 'rgba(90,64,40,0.9)'; ctx.lineWidth = 2.6;
  TR.roundRect(ctx, mx, my, mw, mh, 14); ctx.stroke();
  /* compass rose */
  const rx = mx + mw - 56, ry = my + 58;
  ctx.save(); ctx.translate(rx, ry);
  ctx.fillStyle = 'rgba(247,234,208,0.9)';
  ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6534'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    ctx.save(); ctx.rotate((i / 8) * Math.PI * 2);
    ctx.fillStyle = i % 2 ? '#b8a67e' : '#c84a4a';
    ctx.beginPath();
    ctx.moveTo(0, i % 2 ? -24 : -36); ctx.lineTo(6, 0); ctx.lineTo(-6, 0);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#3a2c1c';
  ctx.font = '700 17px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('N', 0, -44);
  ctx.restore();
  /* side panel: route stops and legend */
  const sx = mx + mw + 22, sw = w - mw - 74;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#b87a1e';
  ctx.font = '700 16px Georgia, serif';
  ctx.fillText('THE LANTERN ROUTE', sx, my + 22);
  TR.QUEST_STEPS.forEach(function (step, i) {
    const ry2 = my + 52 + i * 47;
    const done = G.quest.done || i < G.quest.step;
    const current = !G.quest.done && i === G.quest.step;
    ctx.fillStyle = current ? '#e8a83e' : done ? '#7ab84e' : '#f7ead0';
    ctx.strokeStyle = '#5a4028'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(sx + 13, ry2 - 5, 12.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a2c1c';
    ctx.font = '700 14px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(done ? '✓' : String(i + 1), sx + 13, ry2);
    ctx.textAlign = 'left';
    ctx.fillStyle = done ? '#7a6248' : '#3a2c1c';
    ctx.font = (current ? '700 ' : '') + '15.5px Georgia, serif';
    wrapText(ctx, step.title, sx + 34, ry2, sw - 36, 18, 2);
  });
  const ly = my + 52 + 9 * 47 + 14;
  ctx.fillStyle = '#b87a1e';
  ctx.font = '700 16px Georgia, serif';
  ctx.fillText('LEGEND', sx, ly);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = '#3a2c1c';
  const legend = [
    ['▲', 'You are here (red arrow)'],
    ['✦', 'Landmark — name on chart'],
    ['—', 'Route travelled (gold)'],
    ['···', 'Route ahead (teal dots)'],
    ['●', 'Click waypoint (teal)'],
  ];
  legend.forEach(function (row, i) {
    ctx.fillStyle = '#b87a1e';
    ctx.font = '700 16px Georgia, serif';
    ctx.fillText(row[0], sx + 2, ly + 28 + i * 24);
    ctx.fillStyle = '#3a2c1c';
    ctx.font = '15px Georgia, serif';
    ctx.fillText(row[1], sx + 36, ly + 28 + i * 24);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1d6e6a';
  ctx.font = '700 16.5px Georgia, serif';
  ctx.fillText('M or Esc to close the chart · click the world to set a waypoint', 640, y + h - 20);
  ctx.restore();
};

})(window.TR);
