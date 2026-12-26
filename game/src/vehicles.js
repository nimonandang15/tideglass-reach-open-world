'use strict';
/* Tideglass Reach — vehicles.
   Three ways to cross the Reach: Bramble the horse for roads and meadows,
   Mara's sail skiff for the channels, and a canvas glider for the peaks.
   Each has its own painter and its own movement character. */
(function (TR) {

TR.newHorse = function () {
  return { x: 1120, y: 2330, face: 0.4, phase: 0, moving: false, gallop: false,
           name: 'Bramble', coat: '#8a5a34', mane: '#4a2e1c' };
};
TR.newSkiff = function () {
  return { x: 520, y: 2520, face: -0.6, phase: 0, moving: false, sail: 0,
           name: "Mara's Skiff", wake: [] };
};

/* Horse, side-on storybook style, flipped by travel direction. The rider is
   drawn by the caller so the same painter serves the wild horses. */
TR.drawHorse = function (ctx, h, opts) {
  const o = opts || {};
  const flip = Math.cos(h.face) >= 0 ? 1 : -1;
  const phase = h.phase || 0;
  const speed = o.speed || 0;
  const bob = h.moving ? Math.abs(Math.sin(phase)) * (h.gallop ? 5 : 2.5) : Math.sin(phase * 0.5) * 0.7;
  TR.drawShadow(ctx, h.x, h.y + 5, 46, 11, 0.28);
  ctx.save();
  ctx.translate(h.x, h.y - bob);
  ctx.scale(flip * (o.scale || 1), o.scale || 1);
  const coat = h.coat || '#8a5a34';
  const mane = h.mane || '#4a2e1c';
  /* tail */
  ctx.strokeStyle = mane; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-40, -44);
  ctx.quadraticCurveTo(-54, -30 + Math.sin(phase * 0.8) * 4, -50, -8 + Math.sin(phase) * 3);
  ctx.stroke();
  /* legs: diagonal pairs, gallop stretches the stride */
  const stride = h.moving ? (h.gallop ? 20 : 12) : 0;
  ctx.strokeStyle = coat; ctx.lineWidth = 8;
  const leg = function (hx, off) {
    const sw = Math.sin(phase + off) * stride;
    const lift = h.moving ? Math.max(0, Math.cos(phase + off)) * (h.gallop ? 12 : 6) : 0;
    ctx.beginPath();
    ctx.moveTo(hx, -30);
    ctx.quadraticCurveTo(hx + sw * 0.4, -16, hx + sw, -2 - lift);
    ctx.stroke();
    ctx.fillStyle = '#33261c';
    ctx.beginPath(); ctx.ellipse(hx + sw + 2, -1 - lift, 6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  };
  leg(-30, Math.PI); leg(28, 0); leg(-24, 0.4); leg(34, Math.PI + 0.4);
  /* body */
  ctx.fillStyle = coat;
  ctx.beginPath(); ctx.ellipse(0, -42, 44, 21, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.beginPath(); ctx.ellipse(-4, -50, 34, 12, -0.08, 0, Math.PI * 2); ctx.fill();
  /* neck and head */
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(28, -56); ctx.quadraticCurveTo(48, -78, 60, -80);
  ctx.lineTo(78, -68); ctx.quadraticCurveTo(80, -60, 70, -58);
  ctx.lineTo(52, -60); ctx.quadraticCurveTo(42, -46, 36, -34);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath(); ctx.ellipse(72, -64, 8, 6, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#20303c';
  ctx.beginPath(); ctx.arc(60, -72, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(74, -62, 1.8, 0, Math.PI * 2); ctx.fill();
  /* ears and mane */
  ctx.fillStyle = coat;
  ctx.beginPath(); ctx.moveTo(48, -80); ctx.lineTo(52, -92); ctx.lineTo(57, -81); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(56, -81); ctx.lineTo(62, -91); ctx.lineTo(65, -79); ctx.closePath(); ctx.fill();
  ctx.fillStyle = mane;
  ctx.beginPath();
  ctx.moveTo(30, -60);
  ctx.quadraticCurveTo(38, -84, 56, -86);
  ctx.quadraticCurveTo(44, -76, 40, -58);
  ctx.quadraticCurveTo(34, -66, 30, -60);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(36 + i * 5, -62 - i * 4 + Math.sin(phase + i) * 1.5, 5, 10, 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (o.saddle !== false) {
    ctx.fillStyle = '#a83e4a';
    TR.roundRect(ctx, -18, -64, 38, 16, 6); ctx.fill();
    ctx.fillStyle = '#e8a83e';
    ctx.fillRect(-18, -52, 38, 3.4);
    ctx.fillStyle = '#6e4028';
    TR.roundRect(ctx, -12, -70, 26, 10, 5); ctx.fill();
    ctx.strokeStyle = '#4a2e1c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(4, -50); ctx.lineTo(4, -26); ctx.stroke();
  }
  ctx.restore();
  if (o.label) {
    ctx.save();
    ctx.font = '600 15px Georgia, serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(o.label).width + 16;
    ctx.fillStyle = 'rgba(24,38,48,0.72)';
    TR.roundRect(ctx, h.x - w / 2, h.y - 118, w, 21, 10); ctx.fill();
    ctx.fillStyle = '#ffe9bd';
    ctx.fillText(o.label, h.x, h.y - 103);
    ctx.restore();
  }
  return { riderX: h.x, riderY: h.y - 58 - bob, speed: speed };
};

/* The skiff: hull, striped sail, lantern at the stern, foam at the bow.
   Wake points are kept by the game state and drawn under the hull. */
TR.drawSkiff = function (ctx, s, time) {
  const flip = Math.cos(s.face) >= 0 ? 1 : -1;
  const bob = Math.sin(time * 1.7 + s.phase) * 2.4;
  const tilt = Math.sin(time * 1.3 + s.phase) * 0.03 + (s.moving ? 0.04 : 0);
  ctx.save();
  ctx.translate(s.x, s.y + bob);
  ctx.scale(flip, 1);
  ctx.rotate(tilt * flip);
  /* hull */
  ctx.fillStyle = 'rgba(18,52,72,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 16, 62, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a4a2a';
  ctx.beginPath();
  ctx.moveTo(-58, -6); ctx.quadraticCurveTo(-46, 16, -18, 18);
  ctx.lineTo(34, 18); ctx.quadraticCurveTo(58, 12, 66, -10);
  ctx.lineTo(52, -12); ctx.quadraticCurveTo(0, -4, -44, -12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#96603a';
  ctx.beginPath();
  ctx.moveTo(-52, -8); ctx.quadraticCurveTo(0, 0, 58, -10);
  ctx.lineTo(50, -14); ctx.quadraticCurveTo(0, -7, -42, -14);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(60,36,18,0.55)'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-44 + i * 4, 2 + i * 4);
    ctx.quadraticCurveTo(0, 8 + i * 3, 48 - i * 3, 0 + i * 4);
    ctx.stroke();
  }
  ctx.fillStyle = '#2ea8a0';
  ctx.fillRect(-50, -13, 104, 4);
  /* benches and cargo: crates, a barrel, coiled rope */
  ctx.fillStyle = '#b8844e';
  ctx.fillRect(-34, -12, 20, 6); ctx.fillRect(14, -12, 20, 6);
  ctx.fillStyle = '#c89a5e';
  ctx.fillRect(-46, -26, 16, 15);
  ctx.strokeStyle = '#8a6534'; ctx.lineWidth = 2;
  ctx.strokeRect(-46, -26, 16, 15);
  ctx.beginPath(); ctx.moveTo(-46, -26); ctx.lineTo(-30, -11); ctx.stroke();
  ctx.fillStyle = '#8a5a34';
  ctx.beginPath(); ctx.ellipse(40, -18, 8, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5a3a20';
  ctx.beginPath(); ctx.ellipse(40, -22, 8, 3, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(40, -14, 8, 3, 0, 0, Math.PI * 2); ctx.stroke();
  /* mast and sail */
  ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(2, -10); ctx.lineTo(2, -118); ctx.stroke();
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(2, -24); ctx.lineTo(46, -18); ctx.stroke();
  const billow = 16 + Math.sin(time * 2.1) * 4 + (s.moving ? 10 : 0);
  ctx.fillStyle = '#f7ead0';
  ctx.beginPath();
  ctx.moveTo(4, -116);
  ctx.quadraticCurveTo(30 + billow, -78, 44, -22);
  ctx.lineTo(4, -26);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c84a5e';
  ctx.beginPath();
  ctx.moveTo(4, -116);
  ctx.quadraticCurveTo(22 + billow * 0.7, -92, 30 + billow * 0.55, -70);
  ctx.lineTo(4, -72);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2ea8a0';
  ctx.beginPath();
  ctx.moveTo(4, -52);
  ctx.quadraticCurveTo(24 + billow * 0.6, -44, 38 + billow * 0.4, -30);
  ctx.lineTo(4, -28);
  ctx.closePath(); ctx.fill();
  /* jib */
  ctx.fillStyle = 'rgba(247,234,208,0.92)';
  ctx.beginPath();
  ctx.moveTo(-2, -112);
  ctx.quadraticCurveTo(-30 - billow * 0.5, -70, -48, -16);
  ctx.lineTo(-2, -24);
  ctx.closePath(); ctx.fill();
  /* pennant */
  ctx.fillStyle = '#e8a83e';
  ctx.beginPath();
  ctx.moveTo(2, -118);
  ctx.quadraticCurveTo(16, -122 + Math.sin(time * 6) * 2, 26, -116 + Math.sin(time * 6 + 1) * 3);
  ctx.quadraticCurveTo(14, -112, 2, -110);
  ctx.closePath(); ctx.fill();
  /* stern lantern */
  const glow = ctx.createRadialGradient(-54, -24, 2, -54, -24, 40);
  glow.addColorStop(0, 'rgba(255,205,110,0.6)');
  glow.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(-54, -24, 40, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a3a42'; ctx.fillRect(-58, -32, 8, 12);
  ctx.fillStyle = '#ffd98c'; ctx.fillRect(-56.5, -29.5, 5, 7);
  ctx.restore();
};

/* Glider: a canvas wing over the keeper, banking with the turn. Drawn at
   altitude; the shadow stays on the ground so height reads clearly. */
TR.drawGlider = function (ctx, p, time) {
  const alt = p.altitude || 0;
  const shadowScale = TR.clamp(1 - alt / 700, 0.35, 1);
  ctx.save();
  ctx.fillStyle = 'rgba(20,40,50,' + (0.30 * shadowScale) + ')';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 6, 64 * shadowScale, 13 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const gy = p.y - alt;
  const bank = Math.sin(time * 1.8) * 0.06 + (p.glideBank || 0);
  ctx.save();
  ctx.translate(p.x, gy);
  ctx.rotate(bank);
  /* wing */
  const wingGrad = ctx.createLinearGradient(-95, 0, 95, 0);
  wingGrad.addColorStop(0, '#c84a5e');
  wingGrad.addColorStop(0.5, '#f2d492');
  wingGrad.addColorStop(1, '#2ea8a0');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-98, 6);
  ctx.quadraticCurveTo(-50, -26, 0, -28);
  ctx.quadraticCurveTo(50, -26, 98, 6);
  ctx.quadraticCurveTo(50, -6, 0, -7);
  ctx.quadraticCurveTo(-50, -6, -98, 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,58,32,0.7)'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-98, 6); ctx.quadraticCurveTo(0, -34, 98, 6);
  ctx.stroke();
  /* spars and rigging */
  ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-70, -8); ctx.lineTo(-8, 26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(70, -8); ctx.lineTo(8, 26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(0, 24); ctx.stroke();
  /* tail fin */
  ctx.fillStyle = '#c84a5e';
  ctx.beginPath();
  ctx.moveTo(-4, -18); ctx.lineTo(16, -34); ctx.lineTo(20, -14); ctx.lineTo(4, -10);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  /* the keeper hangs below the wing */
  TR.drawPerson(ctx, p.x, gy + 62, {
    coat: '#2e7a8c', hat: '#f2d492', scarf: '#e8a83e', skin: '#e8b48c',
    phase: time * 3, moving: false, lantern: true, z: 0, sitting: true,
  });
};

/* Vehicle tuning, shared by update code and the help panel. */
TR.VEHICLE_TUNING = {
  foot:   { speed: 215, runSpeed: 330, label: 'On foot' },
  horse:  { speed: 360, runSpeed: 560, label: 'Riding Bramble' },
  skiff:  { speed: 380, runSpeed: 470, label: 'Sailing the skiff' },
  glide:  { speed: 430, runSpeed: 520, label: 'Gliding' },
};

})(window.TR);
