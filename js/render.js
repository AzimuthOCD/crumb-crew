'use strict';
// PLAY ANTS! Everything drawn on the canvas.
// Loaded in order after levels.js: levelgen, state, render, screens, input (they share one global scope).

// ---------- drawing ----------
let buttons = [];
function button(x, y, w, h, fn, hold, opt) { buttons.push({ x, y, w, h, fn, hold, ms: opt && opt.ms, release: opt && opt.release }); }

function drawBlock(x, y, s, hex) {
  if (s < 8) { ctx.fillStyle = hex; ctx.fillRect(x, y, s - 0.4, s - 0.4); return; }
  ctx.fillStyle = shade(hex, -0.28);
  ctx.fillRect(x + 0.5, y + 0.5, s - 1, s - 1);
  ctx.fillStyle = hex;
  ctx.fillRect(x + 0.5, y + 0.5, s - 1, s - 3);
  ctx.fillStyle = shade(hex, 0.28);
  ctx.fillRect(x + 1.5, y + 1.5, s - 3, 2);
}

function drawKey(x, y, size, key) {
  const col = KEYS[key];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.lineWidth = size * 0.16;
  ctx.strokeStyle = '#2a1a12';
  ctx.fillStyle = col;
  // shaft
  ctx.beginPath(); rrect(-size * 0.05, -size * 0.09, size * 0.62, size * 0.18, size * 0.05); ctx.stroke(); ctx.fill();
  ctx.beginPath(); rrect(size * 0.36, 0, size * 0.1, size * 0.22, 2); ctx.stroke(); ctx.fill();
  ctx.beginPath(); rrect(size * 0.48, 0, size * 0.1, size * 0.17, 2); ctx.stroke(); ctx.fill();
  // bow
  ctx.beginPath(); ctx.arc(-size * 0.2, 0, size * 0.24, 0, Math.PI * 2); ctx.stroke(); ctx.fill();
  ctx.fillStyle = '#2a1a12';
  ctx.beginPath(); ctx.arc(-size * 0.2, 0, size * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.beginPath(); ctx.arc(-size * 0.28, -size * 0.1, size * 0.05, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawPadlock(cx, cy, s, key, open) {
  const col = KEYS[key];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineWidth = s * 0.09;
  ctx.strokeStyle = '#2a1a12';
  ctx.beginPath();
  const lift = open ? -s * 0.12 * Math.min(1, open * 3) : 0;
  ctx.arc(0, -s * 0.08 + lift, s * 0.2, Math.PI, 0);
  ctx.lineTo(s * 0.2, s * 0.02 + lift);
  ctx.moveTo(-s * 0.2, -s * 0.08 + lift);
  ctx.lineTo(-s * 0.2, s * 0.02 + lift);
  ctx.stroke();
  ctx.strokeStyle = shade(col, 0.35);
  ctx.lineWidth = s * 0.045;
  ctx.stroke();
  ctx.strokeStyle = '#2a1a12';
  ctx.lineWidth = s * 0.06;
  ctx.fillStyle = col;
  rrect(-s * 0.33, -s * 0.04, s * 0.66, s * 0.46, s * 0.12);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = shade(col, 0.3);
  rrect(-s * 0.26, 0, s * 0.52, s * 0.08, s * 0.04); ctx.fill();
  ctx.fillStyle = '#2a1a12';
  ctx.beginPath(); ctx.arc(0, s * 0.15, s * 0.06, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-s * 0.025, s * 0.15, s * 0.05, s * 0.13);
  ctx.restore();
}

function numText(txt, x, y, size, color) {
  ctx.font = `${size}px ${DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.22;
  ctx.strokeStyle = UI.ink;
  if (color !== UI.ink) ctx.strokeText(txt, x, y); // dark text on a light chip needs no outline
  ctx.fillStyle = color || '#fff';
  ctx.fillText(txt, x, y);
}

function drawTileFace(x, y, s, hex, label, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = shade(hex, -0.35);
  rrect(x, y + 5, s, s - 5, s * 0.2); ctx.fill();
  ctx.fillStyle = hex;
  rrect(x, y, s, s - 6, s * 0.2); ctx.fill();
  ctx.fillStyle = shade(hex, 0.25);
  rrect(x + s * 0.12, y + s * 0.07, s * 0.76, s * 0.12, s * 0.06); ctx.fill();
  if (label !== null) numText(label, x + s / 2, y + s / 2 - 2, s * 0.42);
  ctx.restore();
}

// Hats, seen from above like the ants are, sitting just behind the eyes.
function drawHat(id) {
  const disc = (x, r, c, ry) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, 0, r, ry || r, 0, 0, Math.PI * 2); ctx.fill(); };
  if (id === 'cap') { disc(5.6, 2.6, '#1f4a8e', 3); disc(2.8, 3.7, '#2f6fd0'); disc(2.8, 0.9, '#f4f1ea'); }
  else if (id === 'hard') { disc(3, 4.6, '#c98a12', 4.2); disc(2.8, 3.7, '#ffd23f'); ctx.fillStyle = '#fff2a8'; ctx.fillRect(-0.6, -0.8, 6.8, 1.6); }
  else if (id === 'party') { disc(2.8, 3.8, '#ff5f9e'); disc(2.8, 2.6, '#ffd23f'); disc(2.8, 1.5, '#2f9bff'); disc(2.8, 0.7, '#ffffff'); }
  else if (id === 'cowboy') { disc(2.6, 4.2, '#7a4a2a', 5.8); disc(2.6, 3.4, '#a8683a', 2.7); ctx.fillStyle = '#5c3520'; ctx.fillRect(0.4, -0.5, 4.4, 1); }
  else if (id === 'santa') { disc(3, 4.2, '#ffffff'); disc(2.8, 3.1, '#e0262f'); ctx.fillStyle = '#e0262f'; ctx.beginPath(); ctx.moveTo(2.5, -3); ctx.lineTo(-5, 0); ctx.lineTo(2.5, 3); ctx.fill(); disc(-5, 1.8, '#ffffff'); }
  else if (id === 'shako') { disc(5.6, 2.2, '#111318', 3); disc(2.8, 3.9, '#23262e'); ctx.strokeStyle = '#f4f1ea'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(2.8, 0, 3.2, 0, 7); ctx.stroke(); disc(3.4, 1.7, '#ffd21f'); disc(1, 2.6, '#ae122a', 1.1); }
  else if (id === 'crown') { ctx.fillStyle = '#ffc21f'; ctx.strokeStyle = '#a87a12'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let i = 0; i < 14; i++) { const r = i % 2 ? 3 : 4.9, a = i * Math.PI / 7; ctx.lineTo(2.8 + Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke(); disc(2.8, 1.9, '#e5262f'); }
}
function drawAnt(a) {
  const hex = a.color;
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.ang);
  const k = 1.1;
  const as = Math.max(0.8, Math.min(1.25, lv.cs / 16.4 * 1.15)); ctx.scale(as, as);
  // legs
  ctx.strokeStyle = shade(hex, -0.5);
  ctx.lineWidth = 1.2;
  const sw = Math.sin(a.step) * 2.2;
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    const o = (i % 2 === 0 ? sw : -sw);
    ctx.moveTo(i * 2.4 * k, 0); ctx.lineTo(i * 3 * k + o, -5.5 * k);
    ctx.moveTo(i * 2.4 * k, 0); ctx.lineTo(i * 3 * k - o, 5.5 * k);
  }
  ctx.stroke();
  ctx.fillStyle = hex;
  ctx.strokeStyle = shade(hex, -0.45);
  ctx.lineWidth = 1;
  for (const [cx, r] of [[-5.2, 3.1], [0, 2.3], [4.4, 2.6]]) {
    ctx.beginPath(); ctx.ellipse(cx * k, 0, r * k * 1.1, r * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  // eyes
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(5.4, -1.3, 1.1, 0, 7); ctx.arc(5.4, 1.3, 1.1, 0, 7); ctx.fill();
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.arc(5.9, -1.3, 0.6, 0, 7); ctx.arc(5.9, 1.3, 0.6, 0, 7); ctx.fill();
  // antennae
  ctx.strokeStyle = shade(hex, -0.5);
  ctx.beginPath(); ctx.moveTo(6, -1); ctx.lineTo(9, -3.5); ctx.moveTo(6, 1); ctx.lineTo(9, 3.5); ctx.stroke();
  if (shop.hat) drawHat(shop.hat);
  if (a.carry) {
    const bs = 7;
    if (a.chip) { ctx.fillStyle = '#6b6f76'; ctx.fillRect(4.5, -2.5, 5, 5); ctx.restore(); return; }
    ctx.fillStyle = shade(hex, -0.25);
    ctx.fillRect(4.5, -bs / 2, bs, bs);
    ctx.fillStyle = hex;
    ctx.fillRect(4.5, -bs / 2, bs - 1.5, bs - 1.5);
  }
  ctx.restore();
}

// The frame, blocks and stones only change when a crew digs, so they're drawn into a saved layer
// and copied each frame, instead of redrawing up to 3,600 blocks 60 times a second.
// Some phones (Safari, low on canvas memory) can hand back a layer that never shows up on
// screen. Once per level we check one pixel, and if it didn't arrive we go back to
// drawing the board directly every frame. (Reading a pixel is slow, so never do it per block.)
let boardLayer = null, boardKey = '', layerOff = false, layerSeen = 0;
function layerArrived() {
  try {
    const x = Math.floor(cv.width / 2), y = Math.floor((oy + (lv.by + 20) * scale) * dpr);
    const a = boardLayer.getContext('2d').getImageData(x, y, 1, 1).data, b = ctx.getImageData(x, y, 1, 1).data;
    return a[3] > 0 && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 24;
  } catch (e) { return true; } // can't read pixels here, so trust it
}
function drawBoard() {
  if (layerOff) {
    ctx.save(); drawBoardLayer(); ctx.restore();
    drawBoardLive();
    return;
  }
  const key = [lv.id, lv.version || 0, cv.width, cv.height, scale, ox, oy].join('|');
  let fresh = false;
  if (!boardLayer || boardKey !== key) {
    fresh = true;
    if (!boardLayer) boardLayer = document.createElement('canvas');
    boardLayer.width = cv.width; boardLayer.height = cv.height;
    const main = ctx;
    ctx = boardLayer.getContext('2d');
    try {
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
      drawBoardLayer();
      boardKey = key;
    } finally { ctx = main; }
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(boardLayer, 0, 0);
  if (fresh && layerSeen !== lv.id && (layerSeen = lv.id) && !layerArrived()) { layerOff = true; boardLayer.width = boardLayer.height = 0; boardLayer = null; }
  ctx.restore();
  if (layerOff) { ctx.save(); drawBoardLayer(); ctx.restore(); }
  drawBoardLive();
}
function drawBackground() {
  // soil, darkening with depth, edge to edge
  const bg = ctx.createLinearGradient(0, 0, 0, VH);
  bg.addColorStop(0, UI.soil); bg.addColorStop(0.55, shade(UI.soil, -0.18)); bg.addColorStop(1, UI.soilDeep);
  ctx.fillStyle = bg;
  ctx.fillRect(-ox / scale, -oy / scale, cv.width / dpr / scale, cv.height / dpr / scale);
  // pebbles and grit
  ctx.fillStyle = 'rgba(242,220,194,.035)';
  for (let i = 0; i < 70; i++) ctx.fillRect((i * 97) % VW, (i * 173) % VH, 2 + (i % 3), 2 + (i % 2));
}
function drawBoardLayer() {
  drawBackground();
  const { cs, W, H, bx, by, EW, EH } = lv;
  const fw = EW * cs, fh = EH * cs;
  // frame
  ctx.fillStyle = UI.soilDeep;
  rrect(bx - 6, by - 4, fw + 12, fh + 14, 22); ctx.fill();
  ctx.fillStyle = lv.tier ? shade(TIER_COLOR[lv.tier], -0.45) : UI.loamHi;
  rrect(bx - 6, by - 6, fw + 12, fh + 12, 22); ctx.fill();
  ctx.fillStyle = UI.nook;
  rrect(bx + cs * 0.5, by + cs * 0.5, fw - cs, fh - cs, 10); ctx.fill();
  // grain on the frame
  ctx.fillStyle = 'rgba(0,0,0,.14)';
  for (let i = 0; i < 40; i++) {
    const t = (i * 37) % 100 / 100;
    const side = i % 4;
    const x = side === 0 || side === 2 ? bx + t * fw : side === 1 ? bx + fw - 4 : bx;
    const y = side === 0 ? by - 2 : side === 2 ? by + fh - 4 : by + t * fh;
    ctx.fillRect(x, y, 6, 2);
  }
  // blocks
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = lv.cells[y * W + x];
    if (c === null) continue;
    drawBlock(bx + (x + 1) * cs, by + (y + 1) * cs, cs, c);
  }
  // stones: grey grain on top; a crack once the first crew has been
  for (const [cell, hp] of lv.hp) {
    const x = bx + (cell % W + 1) * cs, y = by + (((cell / W) | 0) + 1) * cs;
    ctx.fillStyle = 'rgba(40,40,44,.42)'; ctx.fillRect(x + 0.5, y + 0.5, cs - 1, cs - 1);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + cs * 0.2, y + cs * 0.25, cs * 0.18, cs * 0.15); ctx.fillRect(x + cs * 0.6, y + cs * 0.55, cs * 0.15, cs * 0.12);
    ctx.strokeStyle = 'rgba(20,20,22,.8)'; ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, cs - 1, cs - 1);
    if (hp === 1) { ctx.beginPath(); ctx.moveTo(x + cs * 0.2, y + cs * 0.15); ctx.lineTo(x + cs * 0.5, y + cs * 0.5); ctx.lineTo(x + cs * 0.35, y + cs * 0.85); ctx.moveTo(x + cs * 0.5, y + cs * 0.5); ctx.lineTo(x + cs * 0.85, y + cs * 0.4); ctx.stroke(); }
  }
}
// The finished picture, whole again. p runs 0 to 1: blocks pop back in from the bottom up.
function drawWinPicture(p) {
  const { cs, W, H, bx, by, pic } = lv;
  if (!pic) return;
  if (p < 1) for (let i = 0; i < pic.length; i++) {
    if (!pic[i]) continue;
    const x = i % W, y = (i / W) | 0, wait = ((H - 1 - y) / H) * 0.7 + ((x * 7 + y * 13) % 10) * 0.012;
    const k = Math.min(1, (p - wait) / 0.16); if (k <= 0) continue;
    const s = cs * (k < 1 ? k * (1.5 - 0.5 * k) : 1);
    ctx.fillStyle = pic[i];
    ctx.fillRect(bx + (x + 1.5) * cs - s / 2, by + (y + 1.5) * cs - s / 2, s + 0.4, s + 0.4);
  } else for (let y = 0; y < H; y++) for (let x = 0; x < W;) {
    const c = pic[y * W + x]; let n = 1;
    while (x + n < W && pic[y * W + x + n] === c) n++;
    if (c) { ctx.fillStyle = c; ctx.fillRect(bx + (x + 1) * cs, by + (y + 1) * cs, n * cs + 0.4, cs + (y < H - 1 ? 1 : 0)); }
    x += n;
  }
}
function drawBoardLive() {
  const { cs, W, H, bx, by, EW, EH } = lv;
  const fw = EW * cs, fh = EH * cs;
  if (holdColor) {
    ctx.fillStyle = 'rgba(15,9,6,.68)';
    ctx.fillRect(bx + cs, by + cs, W * cs, H * cs);
    const pulse = reduceMotion ? 1 : 0.75 + 0.25 * Math.sin(performance.now() / 160);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (lv.cells[i] !== holdColor) continue;
      const px = bx + (x + 1) * cs, py = by + (y + 1) * cs;
      drawBlock(px, py, cs, holdColor);
      if (preview && preview.cells.has(i)) {
        // this crew would dig it now
        ctx.strokeStyle = `rgba(255,181,71,${pulse})`; ctx.lineWidth = 2;
        ctx.strokeRect(px + 1, py + 1, cs - 2, cs - 2);
      } else { ctx.fillStyle = 'rgba(15,9,6,.35)'; ctx.fillRect(px, py, cs, cs); }
    }
  }
  if (preview) {
    const txt = preview.k === 0 ? 'Can\'t reach any yet' : `Reaches ${preview.k} of ${preview.n} now${preview.key ? ', digs out a key' : ''}`;
    ctx.font = `600 13px ${TEXT}`;
    const tw = ctx.measureText(txt).width + 28;
    ctx.fillStyle = preview.key ? UI.amber : UI.bone; rrect((VW - tw) / 2, by + 6, tw, 28, 14); ctx.fill();
    ctx.fillStyle = UI.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(txt, VW / 2, by + 20.5);
  }
  for (const [cell, key] of lv.keys) {
    const x = cell % W, y = (cell / W) | 0;
    drawKey(bx + (x + 1.5) * cs, by + (y + 1.5) * cs, Math.max(20, cs * 1.5), key);
  }
  // progress: an amber seam along the bottom lip of the frame
  const pw = fw - 40, px = bx + 20, py = by + fh + 1;
  ctx.fillStyle = UI.chamber;
  rrect(px, py, pw, 5, 2.5); ctx.fill();
  const prog = 1 - lv.remaining / lv.total;
  if (prog > 0) { ctx.fillStyle = UI.bone; rrect(px, py, Math.max(5, pw * prog), 5, 2.5); ctx.fill(); }
}

function drawGallery() {
  // The slots live in a gallery dug under the nest hole, joined to it by a short tunnel.
  const first = slotPos(0), last = slotPos(galN - 1);
  const gx = first.x - 10, gw = last.x + SLOT.s + 10 - gx, gy = SLOT.y - 10, gh = SLOT.s + 22;
  ctx.fillStyle = UI.loamHi;
  rrect(HOLE.x - 21, HOLE.y, 42, gy - HOLE.y + 8, 10); ctx.fill();
  rrect(gx - 3, gy - 3, gw + 6, gh + 6, 26); ctx.fill();
  ctx.fillStyle = UI.chamber;
  rrect(HOLE.x - 17, HOLE.y, 34, gy - HOLE.y + 8, 8); ctx.fill();
  rrect(gx, gy, gw, gh, 23); ctx.fill();
  // soft light from the tunnel mouth
  const g = ctx.createRadialGradient(HOLE.x, gy, 4, HOLE.x, gy, gw * 0.55);
  g.addColorStop(0, 'rgba(255,181,71,.10)'); g.addColorStop(1, 'rgba(255,181,71,0)');
  ctx.fillStyle = g;
  rrect(gx, gy, gw, gh, 23); ctx.fill();
}

function drawHole() {
  ctx.fillStyle = UI.loamHi;
  ctx.beginPath(); ctx.ellipse(HOLE.x, HOLE.y + 2, 30, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0f0907';
  ctx.beginPath(); ctx.ellipse(HOLE.x, HOLE.y, 25, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.05)';
  ctx.beginPath(); ctx.ellipse(HOLE.x, HOLE.y - 3, 17, 4, 0, 0, Math.PI * 2); ctx.fill();
}

function drawSlots() {
  // connectors for linked slots
  for (let i = 0; i < slotCount() - 1; i++) {
    const a = slots[i], b = slots[i + 1];
    if (a && b && a.gid && a.gid === b.gid && a.anim >= 1 && b.anim >= 1) {
      const p = slotPos(i), q = slotPos(i + 1);
      const x1 = p.x + SLOT.s / 2 + (a.slide || 0), x2 = q.x + SLOT.s / 2 + (b.slide || 0), y = p.y + SLOT.s / 2;
      ctx.globalAlpha = 1 - Math.max(a.leave, b.leave);
      ctx.lineCap = 'round';
      ctx.strokeStyle = UI.soilDeep; ctx.lineWidth = 16;
      ctx.beginPath(); ctx.moveTo(x1, y + 3); ctx.lineTo(x2, y + 3); ctx.stroke();
      ctx.strokeStyle = a.color; ctx.lineWidth = 11;
      ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  for (let i = 0; i < slotCount(); i++) {
    const p = slotPos(i);
    const s = slots[i];
    const extra = false;
    if (extra && !extraOpen) {
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = 'rgba(255,181,71,.55)';
      ctx.lineWidth = 2;
      rrect(p.x + 1, p.y + 1, SLOT.s - 2, SLOT.s - 2, 13); ctx.stroke();
      ctx.restore();
      const afford = coins >= EXTRA_PRICE;
      ctx.globalAlpha = afford ? 1 : 0.5;
      numText('+', p.x + SLOT.s / 2, p.y + 19, 24, UI.amber);
      drawCoin(p.x + 17, p.y + 40, 6);
      ctx.font = `14px ${DISPLAY}`; ctx.textAlign = 'left'; ctx.fillStyle = UI.amber;
      ctx.fillText(String(EXTRA_PRICE), p.x + 26, p.y + 41);
      ctx.textAlign = 'center';
      ctx.globalAlpha = 1;
      if (state === 'play') button(p.x, p.y, SLOT.s, SLOT.s, buyExtra);
      continue;
    }
    // an empty nook: darker recess with a lit lower lip
    ctx.fillStyle = UI.nook;
    rrect(p.x, p.y, SLOT.s, SLOT.s, 14); ctx.fill();
    ctx.strokeStyle = '#7a5a45'; ctx.lineWidth = 2;
    rrect(p.x + 1, p.y + 1, SLOT.s - 2, SLOT.s - 2, 13); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    rrect(p.x + 3, p.y + 3, SLOT.s - 6, SLOT.s - 12, 11); ctx.fill();
    if (!s) continue;
    const t = ease(s.anim);
    const sc = 1 - ease(s.leave) * 0.6;
    const x = lerp(s.fromX - SLOT.s / 2, p.x, t) + (s.slide || 0);
    const y = lerp(s.fromY - SLOT.s / 2, p.y, t) - Math.sin(t * Math.PI) * 40;
    ctx.save();
    ctx.translate(x + SLOT.s / 2, y + SLOT.s / 2);
    const bounce = s.land > 0 && !reduceMotion ? 1 + 0.14 * Math.sin((1 - s.land) * Math.PI) : 1;
    ctx.scale(sc * bounce, sc * bounce);
    const left = s.total - s.sent; // counts down as each ant heads out
    const waiting = s.gid && left === 0 && s.leave === 0;
    const stuck = s.blocked && s.sent < s.total;
    drawTileFace(-SLOT.s / 2, -SLOT.s / 2, SLOT.s, s.color, waiting ? null : String(left), 1 - s.leave);
    if (stuck) {
      // stuck: no reachable block of this color right now
      ctx.fillStyle = 'rgba(23,14,9,.45)'; rrect(-SLOT.s / 2, -SLOT.s / 2, SLOT.s, SLOT.s - 2, SLOT.s * 0.2); ctx.fill();
      numText(String(left), 0, -2, SLOT.s * 0.42);
      const bx = SLOT.s / 2 - 9, by = -SLOT.s / 2 + 9;
      ctx.fillStyle = UI.ink; ctx.beginPath(); ctx.arc(bx, by, 8, 0, 7); ctx.fill();
      ctx.strokeStyle = '#ff8a7a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(bx, by, 4.5, 0, 7); ctx.moveTo(bx - 3.2, by + 3.2); ctx.lineTo(bx + 3.2, by - 3.2); ctx.stroke();
    }
    if (waiting) drawChain(0, -2, UI.ink);
    tileSymbol(s.color, -SLOT.s / 2, -SLOT.s / 2, SLOT.s);
    ctx.restore();
    if (armed === 'home' && s.sent < s.total && !s.leave && s.anim >= 1) {
      targetRing(x, y, SLOT.s);
      button(x, y, SLOT.s, SLOT.s, () => doSendHome(i));
    }
  }
}

function targetRing(x, y, sz) {
  const k = reduceMotion ? 0 : Math.sin(performance.now() / 200) * 2;
  ctx.strokeStyle = UI.amber; ctx.lineWidth = 3;
  rrect(x - 4 - k, y - 4 - k, sz + 8 + 2 * k, sz + 4 + 2 * k, sz * 0.24); ctx.stroke();
}

// A small chain: "done, waiting on its linked partner".
function drawChain(x, y, col) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.strokeStyle = col; ctx.lineWidth = 3.5;
  rrect(-13, -5, 15, 10, 5); ctx.stroke();
  rrect(-2, -5, 15, 10, 5); ctx.stroke();
  ctx.restore();
}

function drawTray() {
  ctx.save();
  ctx.beginPath(); ctx.rect(0, TRAY.y - 14, VW, BAR.y - TRAY.y + 14); ctx.clip();
  const maxShow = 4;
  const now = performance.now() / 1000;
  const ties = [], seenG = new Set();
  lv.cols.forEach(col => col.forEach((t, i) => {
    if (!t.gid || seenG.has(t.gid)) return;
    seenG.add(t.gid);
    const g = groupOf(t).map(m => ({ t: m, r: lv.cols[m.col].indexOf(m) }));
    for (let k = 1; k < g.length; k++) ties.push([g[0], g[k]]);
  }));
  for (let r = maxShow - 1; r >= 0; r--) {
    // ties: drawn center to center (slanted when the partner sits lower),
    // just before the shallower of the two tiles so it shows over the deeper one.
    for (const [a, b] of ties) {
      if (Math.max(a.r, b.r) !== r) continue;
      const pa = tilePos(a.t), pb = tilePos(b.t);
      const x1 = pa.x + TRAY.s / 2, y1 = pa.y + TRAY.s / 2, x2 = pb.x + TRAY.s / 2, y2 = pb.y + TRAY.s / 2;
      ctx.lineCap = 'round';
      ctx.globalAlpha = Math.abs(a.r - b.r) > 1 ? 0.45 : 1;
      ctx.strokeStyle = UI.soilDeep; ctx.lineWidth = 20;
      ctx.beginPath(); ctx.moveTo(x1, y1 + 3); ctx.lineTo(x2, y2 + 3); ctx.stroke();
      ctx.strokeStyle = a.t.color; ctx.lineWidth = 14;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = shade(a.t.color, 0.35); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x1, y1 - 3); ctx.lineTo(x2, y2 - 3); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    for (const col of lv.cols) {
      const t = col[r];
      if (!t) continue;
      const p = tilePos(t);
      let x = p.x, y = p.y;
      if (t.shake) x += Math.sin(t.shake * 60) * 5 * (t.shake / 0.35);
      const acc = accessible(t);
      if (t.lock) {
        const op = t.opening || 0;
        ctx.save();
        ctx.globalAlpha = 1 - Math.max(0, op - 0.5) * 2;
        const sc = 1 + Math.sin(op * Math.PI) * 0.15;
        ctx.translate(x + TRAY.s / 2, y + TRAY.s / 2);
        ctx.scale(sc, sc);
        drawTileFace(-TRAY.s / 2, -TRAY.s / 2, TRAY.s, '#5c4537', null, 1);
        drawPadlock(0, -4, TRAY.s * 0.85, t.lock, op);
        ctx.restore();
        if (r > 0) { ctx.fillStyle = 'rgba(31,20,13,.45)'; rrect(x, y, TRAY.s, TRAY.s, TRAY.s * 0.2); ctx.fill(); }
        if (armed === 'key' && !op) { targetRing(x, y, TRAY.s); button(x, y, TRAY.s, TRAY.s, () => doMasterKey(t)); }
        else if (state === 'play' && !op && !armed) button(x, y, TRAY.s, TRAY.s, () => { shake(t); keyHint = { key: t.lock, x: x + TRAY.s / 2, y: y + TRAY.s / 2, t: 0 }; });
        continue;
      }
      const bob = acc && state === 'play' && !reduceMotion ? Math.sin(now * 3 + t.col) * 1.2 : 0;
      drawTileFace(x, y + bob, TRAY.s, t.color, String(t.total), 1);
      tileSymbol(t.color, x, y + bob, TRAY.s);
      if (kbUsed && r === 0) { const n = liveCols().indexOf(t.col) + 1; ctx.fillStyle = UI.ink; ctx.beginPath(); ctx.arc(x + TRAY.s - 12, y + 12, 9, 0, 7); ctx.fill(); ctx.fillStyle = UI.bone; ctx.font = `12px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), x + TRAY.s - 12, y + 12.5); }
      // Front-row tiles stay bright even when tied to a buried partner; the tie shows why.
      if (!acc && r > 0) { ctx.fillStyle = 'rgba(31,20,13,.52)'; rrect(x, y, TRAY.s, TRAY.s, TRAY.s * 0.2); ctx.fill(); }
      if (armed === 'dig') { if (r > 0) { targetRing(x, y, TRAY.s); button(x, y, TRAY.s, TRAY.s, () => doDigUp(t)); } }
      else if (armed) { /* other power-ups target other things */ }
      else if (acc && state === 'play') button(x, y, TRAY.s, TRAY.s, () => takeTile(t), () => holdTile(t), { ms: 280, release: releaseHold });
      else if (state === 'play') button(x, y, TRAY.s, TRAY.s, () => groupOf(t).forEach(shake), () => holdTile(t), { ms: 280, release: releaseHold });
    }
  }
  ctx.restore();
  // deeper rows fade into the power-up bar
  const g = ctx.createLinearGradient(0, BAR.y - 48, 0, BAR.y);
  g.addColorStop(0, 'rgba(31,20,13,0)');
  g.addColorStop(1, 'rgba(31,20,13,1)');
  ctx.fillStyle = g;
  ctx.fillRect(0, BAR.y - 48, VW, 48);
}

function drawPowerIcon(id, cx, cy) {
  ctx.save();
  ctx.strokeStyle = UI.amber; ctx.fillStyle = UI.amber; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (id === 'extra') {
    ctx.setLineDash([4, 3]); rrect(cx - 12, cy - 12, 24, 24, 7); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(cx - 6, cy); ctx.lineTo(cx + 6, cy); ctx.moveTo(cx, cy - 6); ctx.lineTo(cx, cy + 6); ctx.stroke();
  } else if (id === 'home') {
    // arrow curling back down into the tray
    ctx.beginPath(); ctx.arc(cx, cy - 1, 9, Math.PI * 1.1, Math.PI * 0.15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 4, cy + 7); ctx.lineTo(cx + 10, cy + 4); ctx.lineTo(cx + 11, cy + 11); ctx.closePath(); ctx.fill();
    rrect(cx - 12, cy + 9, 12, 5, 2); ctx.fill();
  } else if (id === 'dig') {
    // a little shovel
    ctx.beginPath(); ctx.moveTo(cx - 9, cy + 9); ctx.lineTo(cx + 5, cy - 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 2, cy - 9); ctx.lineTo(cx + 9, cy - 2); ctx.lineTo(cx + 13, cy - 11); ctx.lineTo(cx + 11, cy - 13); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - 12, cy + 6); ctx.lineTo(cx - 6, cy + 12); ctx.stroke();
  } else if (id === 'key') {
    ctx.restore(); drawKey(cx, cy, 24, 'gold'); return;
  }
  ctx.restore();
}

function drawPowerBar() {
  // the bar runs to the bottom edge of the screen
  ctx.fillStyle = UI.soilDeep;
  ctx.fillRect(-ox / scale, BAR.y, cv.width / dpr / scale, VH - BAR.y + oy / scale + 4);
  ctx.fillStyle = UI.loam;
  ctx.fillRect(-ox / scale, BAR.y, cv.width / dpr / scale, 2);
  if (kid) {
    // Owen's bar: one big, bouncy camera. Tap it and the camera opens.
    const w = 150, h = 60, x = (VW - w) / 2, y = BAR.y + 8;
    const bob = reduceMotion ? 0 : Math.sin(performance.now() / 330) * 2;
    ctx.fillStyle = shade('#2f9bff', -0.4); rrect(x, y + 5 + bob, w, h, 20); ctx.fill();
    const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#2f9bff'); g.addColorStop(1, '#a35cff');
    ctx.fillStyle = g; rrect(x, y + bob, w, h, 20); ctx.fill();
    drawCameraIcon(VW / 2, y + h / 2 + bob, 44, '#fff', '#6a4bd6');
    if (state === 'play' && !making) button(x, y, w, h, () => { cameraPending = true; });
    return;
  }
  const n = POWERS.length, gap = 8, w = (VW - 24 - gap * (n - 1)) / n, h = 60, y = BAR.y + 9;
  POWERS.forEach((p, k) => {
    const x = 12 + k * (w + gap);
    const used = powerUsed(p.id), afford = coins >= p.price, on = armed === p.id;
    ctx.save();
    ctx.globalAlpha = used ? 0.45 : afford ? 1 : 0.72;
    ctx.fillStyle = UI.soilDeep; rrect(x, y + 4, w, h, 16); ctx.fill();
    ctx.fillStyle = on ? UI.loamHi : UI.loam; rrect(x, y, w, h, 16); ctx.fill();
    if (on) { ctx.strokeStyle = UI.amber; ctx.lineWidth = 3; rrect(x + 1.5, y + 1.5, w - 3, h - 3, 15); ctx.stroke(); }
    drawPowerIcon(p.id, x + w / 2, y + 17);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = UI.bone; ctx.font = `600 11px ${TEXT}`;
    ctx.fillText(p.name, x + w / 2, y + 37, w - 8);
    if (used) { ctx.fillStyle = UI.boneDim; ctx.fillText('Used', x + w / 2, y + 51); }
    else {
      ctx.font = `13px ${DISPLAY}`;
      const tw = ctx.measureText(String(p.price)).width;
      drawCoin(x + w / 2 - tw / 2 - 5, y + 51, 5);
      ctx.fillStyle = UI.amber; ctx.fillText(String(p.price), x + w / 2 + 5, y + 51.5);
    }
    ctx.restore();
    if (kbUsed) { ctx.fillStyle = UI.bone; ctx.font = `11px ${DISPLAY}`; ctx.textAlign = 'right'; ctx.fillText(String(k + 5), x + w - 7, y + 10); ctx.textAlign = 'center'; }
    if (state === 'play' && !used) button(x, y, w, h, () => armPower(p.id));
  });
}

function drawArmedHint() {
  if (!armed || state !== 'play') return;
  const p = POWERS.find(x => x.id === armed);
  ctx.save();
  ctx.font = `600 13px ${TEXT}`;
  const text = p.hint + ' Tap the power-up again to cancel.';
  const lines = wrapText(text, 300), w = Math.min(VW - 24, Math.max(...lines.map(l => ctx.measureText(l).width)) + 28), h = 14 + lines.length * 17;
  ctx.fillStyle = UI.amber; rrect((VW - w) / 2, 84, w, h, 14); ctx.fill();
  ctx.fillStyle = UI.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, VW / 2, 84 + 15 + i * 17));
  ctx.restore();
}

function chip(x, y, w, h, active) {
  ctx.fillStyle = UI.soilDeep;
  rrect(x, y + 3, w, h, 13); ctx.fill();
  ctx.fillStyle = active ? UI.bone : UI.loam;
  rrect(x, y, w, h, 13); ctx.fill();
}

function drawHeader() {
  const total = window.CC_LEVELS.count(kid ? 'kid' : 'adult');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `24px ${DISPLAY}`;
  ctx.fillStyle = UI.bone;
  const titleText = lv.daily ? 'Daily puzzle' : lv.customId ? 'My level' : replaying ? `Replay level ${level % total + 1}` : `Level ${level % total + 1}`;
  ctx.font = `${replaying ? 20 : 24}px ${DISPLAY}`;
  const tw = Math.min(150, ctx.measureText(titleText).width);
  ctx.fillText(titleText, VW / 2 - 7, 24, 150);
  // chevron: the title opens the Library
  const cx = VW / 2 - 7 + tw / 2 + 10;
  ctx.strokeStyle = UI.boneDim; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 4, 22); ctx.lineTo(cx, 26); ctx.lineTo(cx + 4, 22); ctx.stroke();
  button(122, 6, 156, 48, openLibrary);
  if (lv.tier > 0) {
    ctx.font = `13px ${DISPLAY}`;
    const label = lv.tierName, pw = ctx.measureText(label).width + 18;
    ctx.fillStyle = TIER_COLOR[lv.tier];
    rrect(VW / 2 - pw / 2, 38, pw, 18, 9); ctx.fill();
    ctx.fillStyle = lv.tier === 1 ? UI.ink : '#fff';
    ctx.fillText(label, VW / 2, 47.5);
  } else {
    ctx.font = `600 12px ${TEXT}`;
    ctx.fillStyle = UI.boneDim;
    ctx.fillText(lv.title, VW / 2, 46, 150);
  }

  const top = 8, h = 44;
  // restart
  chip(12, top, 44, h, false);
  ctx.strokeStyle = UI.bone; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(34, 30, 10, -Math.PI * 0.2, Math.PI * 1.45); ctx.stroke();
  ctx.fillStyle = UI.bone;
  ctx.beginPath(); ctx.moveTo(43, 18); ctx.lineTo(45, 29); ctx.lineTo(35, 25); ctx.closePath(); ctx.fill();
  button(12, top, 44, h, restartCurrent);

  // Kid mode button: bright and inviting in your mode, dull and easy to ignore while a kid plays
  const ox0 = 62, ow = 56;
  if (!kid) {
    ctx.fillStyle = UI.soilDeep; rrect(ox0, top + 3, ow, h, 13); ctx.fill();
    const g = ctx.createLinearGradient(ox0, top, ox0 + ow, top + h);
    g.addColorStop(0, '#2f9bff'); g.addColorStop(0.5, '#a35cff'); g.addColorStop(1, '#ff7eb6');
    ctx.fillStyle = g; rrect(ox0, top, ow, h, 13); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 3 : 7, a2 = -Math.PI / 2 + i * Math.PI / 5;
      ctx.lineTo(ox0 + ow - 9 + Math.cos(a2) * r, top + 9 + Math.sin(a2) * r);
    }
    ctx.fill();
    numText('Kid', ox0 + ow / 2, top + 15, 14, '#fff');
    numText('mode', ox0 + ow / 2, top + 31, 14, '#fff');
  } else {
    // no lift, no color, faint label: it reads as part of the dirt
    ctx.fillStyle = 'rgba(74,49,34,.45)'; rrect(ox0, top, ow, h, 13); ctx.fill();
    ctx.font = `600 11px ${TEXT}`; ctx.fillStyle = 'rgba(242,220,194,.32)';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Kid', ox0 + ow / 2, top + 16);
    ctx.fillText('mode', ox0 + ow / 2, top + 30);
  }
  button(ox0, top, ow, h, () => { if (kid) newGate(); else setKid(true); });

  // sound + haptics (tap to mute, hold for the check screen)
  const sx = VW - 112;
  chip(sx, top, 44, h, false);
  ctx.globalAlpha = fxOn ? 1 : 0.55;
  ctx.fillStyle = UI.bone; ctx.strokeStyle = UI.bone; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx + 9, 25); ctx.lineTo(sx + 15, 25); ctx.lineTo(sx + 22, 18); ctx.lineTo(sx + 22, 42); ctx.lineTo(sx + 15, 35); ctx.lineTo(sx + 9, 35); ctx.closePath(); ctx.fill();
  if (fxOn) {
    ctx.beginPath(); ctx.arc(sx + 23, 30, 6, -0.9, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(sx + 23, 30, 11, -0.9, 0.9); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(sx + 27, 24); ctx.lineTo(sx + 36, 36); ctx.moveTo(sx + 36, 24); ctx.lineTo(sx + 27, 36); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  button(sx, top, 44, h, () => { fxOn = !fxOn; try { localStorage.setItem('crumbcrew.fx', fxOn ? '1' : '0'); } catch (e) { } if (fxOn) pop(true); }, openDiag);

  // speed
  const fast = curSpeed() === 2;
  chip(VW - 62, top, 50, h, fast);
  numText(fast ? '2x' : '1x', VW - 37, top + h / 2 + 1, 20, fast ? UI.ink : UI.bone);
  if (!kid) {
    ctx.font = `15px ${DISPLAY}`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillStyle = UI.amber;
    const cw = ctx.measureText(String(coins)).width, sw = 72 + cw;
    ctx.fillStyle = UI.loam; rrect(VW - 8 - sw, 55, sw, 21, 10.5); ctx.fill();
    ctx.fillStyle = UI.amber;
    ctx.fillText(String(coins), VW - 17, 66);
    drawCoin(VW - 26 - cw, 65.5, 6);
    ctx.fillStyle = UI.bone; ctx.fillText('Shop', VW - 36 - cw, 66);
    ctx.textAlign = 'center';
    button(VW - 8 - sw, 53, sw + 8, 44, openShop);
  }
  button(VW - 62, top, 50, h, () => { if (autoFast) { autoFast = false; speed = 1; } else speed = speed === 2 ? 1 : 2; try { localStorage.setItem('crumbcrew.speed', String(speed)); } catch (e) { } });
}

function drawUpdateButton() {
  if (!updateReady) return;
  const w = 150, h = 34, x = (VW - w) / 2, y = 56;
  const pulse = reduceMotion ? 1 : 1 + Math.sin(performance.now() / 260) * 0.04;
  ctx.save();
  ctx.translate(VW / 2, y + h / 2); ctx.scale(pulse, pulse); ctx.translate(-VW / 2, -(y + h / 2));
  ctx.fillStyle = '#1d130e';
  rrect(x, y + 4, w, h, h / 2); ctx.fill();
  ctx.fillStyle = '#5dbb4c';
  rrect(x, y, w, h, h / 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x + 22, y + h / 2, 7, -Math.PI * 0.2, Math.PI * 1.45); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(x + 28, y + 8); ctx.lineTo(x + 30, y + 16); ctx.lineTo(x + 23, y + 13); ctx.closePath(); ctx.fill();
  ctx.restore();
  numText('Update ready', VW / 2 + 12, y + h / 2, 15);
  button(x, y, w, h, applyUpdate);
}

function drawCoin(x, y, r) {
  ctx.fillStyle = '#b8741a'; ctx.beginPath(); ctx.arc(x, y + 1, r, 0, 7); ctx.fill();
  ctx.fillStyle = UI.amber; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe3a8'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, 7); ctx.fill();
}

function drawKeyHint() {
  if (!keyHint) return;
  let cell = -1;
  for (const [c, k] of lv.keys) if (k === keyHint.key) cell = c;
  if (cell < 0) { keyHint = null; return; }
  const kx = lv.bx + (cell % lv.W + 1.5) * lv.cs, ky = lv.by + (((cell / lv.W) | 0) + 1.5) * lv.cs;
  const t = keyHint.t, a = Math.min(1, t / 0.15, (1.8 - t) / 0.4);
  ctx.save();
  ctx.globalAlpha = Math.max(0, a);
  ctx.strokeStyle = KEYS[keyHint.key]; ctx.lineWidth = 2; ctx.setLineDash([4, 6]);
  ctx.beginPath(); ctx.moveTo(keyHint.x, keyHint.y - 30); ctx.lineTo(kx, ky); ctx.stroke();
  ctx.setLineDash([]); ctx.lineWidth = 3;
  const pr = reduceMotion ? 16 : 12 + (t * 1.6 % 1) * 14;
  ctx.beginPath(); ctx.arc(kx, ky, pr, 0, 7); ctx.stroke();
  ctx.restore();
}

function drawTutorial() {
  if (!tut || state !== 'play' || coach) return;
  const text = tutText(tut.step);
  ctx.save();
  ctx.font = `600 14px ${TEXT}`;
  const lines = wrapText(text, 280), w = Math.min(320, Math.max(...lines.map(l => ctx.measureText(l).width)) + 36), h = 18 + lines.length * 19;
  const y = 418 - h;
  ctx.fillStyle = UI.bone; rrect((VW - w) / 2, y, w, h, 14); ctx.fill();
  ctx.beginPath(); ctx.moveTo(VW / 2 - 8, y + h); ctx.lineTo(VW / 2 + 8, y + h); ctx.lineTo(VW / 2, y + h + 8); ctx.fill();
  ctx.fillStyle = UI.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, VW / 2, y + 18 + i * 19));
  if (tut.step === 0) {
    // point at the first tile you can tap
    const front = lv.cols.map(c => c[0]).filter(x => x && accessible(x));
    const t = front.find(x => findTarget(lv, x.color, claimed)) || front[0];
    if (t) {
      const p = tilePos(t), cx = p.x + TRAY.s / 2, cy = p.y + TRAY.s / 2;
      const k = reduceMotion ? 0.5 : (performance.now() / 900) % 1;
      ctx.strokeStyle = UI.bone; ctx.lineWidth = 3; ctx.globalAlpha = 1 - k;
      ctx.beginPath(); ctx.arc(cx, cy, 26 + k * 22, 0, 7); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = UI.bone; ctx.strokeStyle = UI.ink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx + 14, cy + 18, 9, 0, 7); ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCoach() {
  if (!coach) return;
  buttons = []; // the card captures every tap
  const c = coach.cards[coach.i];
  ctx.fillStyle = 'rgba(15,9,6,.6)';
  ctx.fillRect(-ox / scale, -oy / scale, cv.width / dpr / scale, cv.height / dpr / scale);
  const w = 312, x = (VW - w) / 2;
  ctx.font = `500 15px ${TEXT}`;
  const lines = wrapText(c.body, w - 56);
  const h = 76 + lines.length * 21 + 84, y = 250;
  panel(x, y, w, h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = UI.boneDim; ctx.font = `13px ${DISPLAY}`;
  ctx.fillText(coach.cards.length > 1 ? `New here (${coach.i + 1} of ${coach.cards.length})` : 'New here', VW / 2, y + 26);
  ctx.fillStyle = UI.bone; ctx.font = `28px ${DISPLAY}`;
  ctx.fillText(c.title, VW / 2, y + 52);
  ctx.font = `500 15px ${TEXT}`; ctx.fillStyle = 'rgba(242,220,194,.78)';
  lines.forEach((l, i) => ctx.fillText(l, VW / 2, y + 84 + i * 21));
  const by = y + h - 70, bx = x + 28, bw = w - 56;
  ctx.fillStyle = shade('#5dbb4c', -0.35); rrect(bx, by + 5, bw, 52, 16); ctx.fill();
  ctx.fillStyle = '#5dbb4c'; rrect(bx, by, bw, 52, 16); ctx.fill();
  numText(coach.i < coach.cards.length - 1 ? 'Next' : 'Got it', VW / 2, by + 26, 22);
  button(bx, by, bw, 52, () => {
    markSeen(c.id);
    if (coach.i < coach.cards.length - 1) coach.i++; else coach = null;
  });
}

function drawToast() {
  if (!toast || armed) return;
  const a = Math.min(1, toast.t / 0.15, (1.9 - toast.t) / 0.3);
  ctx.save();
  ctx.globalAlpha = Math.max(0, a);
  ctx.font = `600 13px ${TEXT}`;
  const w = Math.min(VW - 24, ctx.measureText(toast.text).width + 28);
  ctx.fillStyle = 'rgba(15,9,6,.9)';
  rrect((VW - w) / 2, 84, w, 30, 15); ctx.fill();
  ctx.fillStyle = UI.bone; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(toast.text, VW / 2, 99.5, w - 20);
  ctx.restore();
}

function drawIntro() {
  if ((!lv.tier && !lv.easy) || introT > 1.8 || state !== 'play') return;
  const t = introT;
  const a = reduceMotion ? (t < 1.5 ? 1 : 0) : t < 0.25 ? t / 0.25 : t > 1.4 ? Math.max(0, 1 - (t - 1.4) / 0.4) : 1;
  const sc = reduceMotion ? 1 : 0.85 + 0.15 * ease(Math.min(1, t / 0.3));
  const col = lv.easy ? '#5dbb4c' : TIER_COLOR[lv.tier];
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(VW / 2, 230); ctx.scale(sc, sc);
  ctx.font = `40px ${DISPLAY}`;
  const label = lv.easy ? 'Your picture!' : lv.tierName + ' level', w = ctx.measureText(label).width + 48;
  ctx.fillStyle = 'rgba(15,9,6,.8)';
  rrect(-w / 2, -40, w, 80, 24); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 3;
  rrect(-w / 2, -40, w, 80, 24); ctx.stroke();
  numText(label, 0, 2, 40, col);
  ctx.restore();
}

function drawIdleAnts() {
  const t = performance.now() / 1000, looks = shopItem('ants', shop.ants).colors;
  for (const a of idleAnts) {
    a.color = looks[idleAnts.indexOf(a) % looks.length];
    const dance = state === 'win' && !reduceMotion;
    const saved = { y: a.y, ang: a.ang };
    if (dance) { a.y = saved.y - Math.abs(Math.sin(t * 8 + a.step)) * 6; a.ang = t * 4 + a.step; }
    else if (a.wave > 0) a.ang = -Math.PI / 2 + Math.sin(a.wave * 18) * 0.5;
    drawAnt(a);
    a.y = saved.y; a.ang = saved.ang;
    if (state === 'play' || state === 'win') button(a.x - 16, a.y - 16, 32, 32, () => waveAnt(a));
  }
}
function drawRush() {
  if (kid && !rushT) return;
  const x = SLOT.x0 + 4, y = SLOT.y - 30;
  if (rushT > 0) {
    const pulse = reduceMotion ? 1 : 1 + Math.sin(performance.now() / 90) * 0.06;
    ctx.save(); ctx.translate(x + 34, y + 10); ctx.scale(pulse, pulse);
    ctx.fillStyle = UI.amber; rrect(-34, -11, 68, 22, 11); ctx.fill();
    ctx.fillStyle = UI.ink; ctx.font = `14px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Rush!', 0, 0.5);
    ctx.restore(); return;
  }
  const live = performance.now() - rushLast < RUSH_WINDOW ? rushN : 0;
  if (!live) return;
  for (let i = 0; i < 3; i++) { ctx.fillStyle = i < live ? UI.amber : 'rgba(242,220,194,.2)'; ctx.beginPath(); ctx.arc(x + 8 + i * 14, y + 10, 5, 0, 7); ctx.fill(); }
}

function drawParts() {
  for (const p of parts) {
    ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.color;
    if (p.heart) { ctx.font = `${p.size + 4}px ${TEXT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('\u2665', p.x, p.y); }
    else ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}
function drawUndo() {
  if (!canUndo()) return;
  const w = 84, h = 32, x = VW - w - 14, y = SLOT.y - h - 18;
  ctx.fillStyle = UI.soilDeep; rrect(x, y + 3, w, h, 16); ctx.fill();
  ctx.fillStyle = UI.bone; rrect(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = UI.ink; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x + 22, y + 17, 7, Math.PI * 1.1, Math.PI * 0.55, true); ctx.stroke();
  ctx.fillStyle = UI.ink; ctx.beginPath(); ctx.moveTo(x + 11, y + 10); ctx.lineTo(x + 18, y + 11); ctx.lineTo(x + 13, y + 17); ctx.closePath(); ctx.fill();
  ctx.font = `15px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('Undo', x + 52, y + 17);
  button(x - 6, y - 6, w + 12, h + 12, doUndo);
}

function drawFx() {
  drawParts();
  for (const f of fx) {
    const t = f.t / f.life;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = f.color;
    ctx.lineWidth = 4 * (1 - t) + 1;
    ctx.beginPath(); ctx.arc(f.x, f.y, 10 + t * 30, 0, 7); ctx.stroke();
    ctx.restore();
  }
  for (const k of flyKeys) {
    const t = ease(k.t);
    const x = lerp(k.x0, k.x1, t), y = lerp(k.y0, k.y1, t) - Math.sin(t * Math.PI) * 80;
    drawKey(x, y, 30 + Math.sin(t * Math.PI) * 10, k.key);
  }
  for (const c of confetti) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r);
    ctx.fillStyle = c.c; ctx.fillRect(-4, -2.5, 8, 5);
    ctx.restore();
  }
}

function wrapText(text, maxW) {
  const words = text.split(' '), lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

function panel(x, y, w, h) {
  ctx.fillStyle = UI.soilDeep;
  rrect(x, y + 6, w, h, 26); ctx.fill();
  ctx.fillStyle = UI.loam;
  rrect(x, y, w, h, 26); ctx.fill();
  ctx.strokeStyle = UI.loamHi; ctx.lineWidth = 2;
  rrect(x + 1, y + 1, w - 2, h - 2, 25); ctx.stroke();
}

function drawOverlay() {
  panelActions = [];
  if (state === 'play') return;
  ctx.fillStyle = 'rgba(15,9,6,.62)';
  ctx.fillRect(-ox / scale, -oy / scale, cv.width / dpr / scale, cv.height / dpr / scale);
  const win = state === 'win';
  if (win) drawWinPicture(1); // above the dimming, so it stays bright
  const title = win ? (kid ? 'Great job, Owen!' : lv.daily ? 'Daily done!' : 'Picture hauled') : (kid ? 'Oops, stuck!' : 'Colony jammed');
  const dd = win && winInfo && winInfo.daily;
  const body = dd ? `Done in ${fmtTime(dd.secs)}.${dd.first ? ` +${dd.bonus} coins.` : ' Already counted today.'}${dd.streak > 1 ? ` ${dd.streak}-day streak!` : ''}` : win && lv.customId ? (kid ? `${lv.title} is all hauled away!` : `${lv.title} is all hauled away. Your own levels don't earn coins.`) : win && replaying ? `${lv.title} is all hauled away. Replays don't earn coins.` : win ? (earned ? `${lv.title} is all hauled away. You earned ${earned} coins and have ${coins}.` : `${lv.title} is all hauled away.`) : (kid ? 'Let\'s try that one again.' : 'Every slot is waiting on a color no crew can reach yet.' + (!extraOpen && coins < EXTRA_PRICE ? ` The extra slot costs ${EXTRA_PRICE} coins and you have ${coins}.` : ''));
  const fullBody = win && libHint ? body + ' Beaten levels go to your Library: tap the level title to open it.' : body;
  const nBtn = win ? (replaying ? 2 : 1) : 1 + (!extraOpen && coins >= EXTRA_PRICE ? 1 : 0) + (!kid && !usedPU.home && coins >= 25 ? 1 : 0);
  const w = 312, x = (VW - w) / 2;
  ctx.font = `500 15px ${TEXT}`;
  const lines = wrapText(fullBody, w - 56);
  // extra room on a win: three stars, or Owen's new sticker
  const head = win && winInfo ? (winInfo.sticker ? 98 : winInfo.stars ? 52 : 0) : 0;
  const starNote = win && winInfo && winInfo.stars ? (winInfo.stars === 3 ? (winInfo.bonus ? `Perfect! First try with no power-ups: +${winInfo.bonus} bonus coins.` : 'Perfect: first try, no power-ups.') : `For 3 stars: ${[winInfo.usedAny && 'no power-ups', !winInfo.firstTry && 'win on the first try'].filter(Boolean).join(' and ')}.`) : '';
  const noteLines = starNote ? wrapText(starNote, w - 56) : [];
  const h = head + 84 + (lines.length + noteLines.length) * 21 + 18 + nBtn * 64 + (kid && win && winInfo && !replaying ? 64 : 0);
  const y = win ? Math.min(BOARD.y + BOARD.size + 12, VH - 8 - h) : Math.max(90, 236 - head / 2);
  panel(x, y, w, h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (head && winInfo.sticker) {
    drawSticker(winInfo.sticker, VW / 2, y + 60, 72, reduceMotion ? -0.06 : -0.06 + Math.sin(performance.now() / 500) * 0.03);
    if (winInfo.isNew) { ctx.fillStyle = UI.amber; rrect(VW / 2 + 30, y + 16, 92, 24, 12); ctx.fill(); numText('New sticker!', VW / 2 + 76, y + 28.5, 13, UI.ink); }
  } else if (head) {
    for (let i = 0; i < 3; i++) drawStar(VW / 2 + (i - 1) * 46, y + 36 + (i === 1 ? -4 : 0), i === 1 ? 20 : 17, i < winInfo.stars);
  }
  ctx.fillStyle = UI.bone;
  ctx.font = `32px ${DISPLAY}`;
  ctx.fillText(title, VW / 2, y + head + 46);
  ctx.font = `500 15px ${TEXT}`;
  ctx.fillStyle = 'rgba(242,220,194,.78)';
  lines.forEach((l, i) => ctx.fillText(l, VW / 2, y + head + 84 + i * 21));
  ctx.fillStyle = UI.amber;
  noteLines.forEach((l, i) => ctx.fillText(l, VW / 2, y + head + 84 + (lines.length + i) * 21));
  const bx = x + 28, bw = w - 56;
  let by = y + head + 84 + (lines.length + noteLines.length) * 21 + 10;
  const big = (label, color, fn, dark) => {
    ctx.fillStyle = shade(color, -0.35);
    rrect(bx, by + 5, bw, 52, 16); ctx.fill();
    ctx.fillStyle = color;
    rrect(bx, by, bw, 52, 16); ctx.fill();
    numText(label, VW / 2, by + 26, 22, dark ? UI.ink : '#fff');
    button(bx, by, bw, 52, fn);
    panelActions.push(fn);
    by += 64;
  };
  if (dd) {
    big('Share', UI.amber, () => shareDaily(dd), true);
    big(`Back to level ${savedLevel() % window.CC_LEVELS.count('adult') + 1}`, '#5dbb4c', backToLevel);
  } else if (win && replaying) {
    const cur = savedLevel();
    big(`Back to level ${cur % window.CC_LEVELS.count(kid ? 'kid' : 'adult') + 1}`, '#5dbb4c', backToLevel);
    big('Open library', '#2f6fd0', openLibrary);
  } else if (win) { big('Next level', '#5dbb4c', () => startLevel(level + 1)); if (kid && winInfo) big('My stickers', '#a35cff', openStickers); }
  else {
    if (!extraOpen && coins >= EXTRA_PRICE) big(`Buy extra slot for ${EXTRA_PRICE}`, UI.amber, () => { if (buyExtra()) { state = 'play'; stuckT = 0; } }, true);
    if (!kid && !usedPU.home && coins >= 25) big('Send a tile home for 25', UI.amber, () => { state = 'play'; stuckT = 0; armPower('home'); }, true);
    big('Try again', '#2f6fd0', restartCurrent);
  }
}

function drawGate() {
  if (!gate) return;
  buttons = []; // the gate captures every tap
  ctx.fillStyle = 'rgba(20,12,8,.8)';
  ctx.fillRect(0, 0, VW, VH);
  const w = 320, h = 530, x = (VW - w) / 2, y = 120;
  panel(x, y, w, h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = UI.bone;
  ctx.font = `24px ${DISPLAY}`;
  ctx.fillText('Grown-ups only', VW / 2, y + 34);
  ctx.font = `500 13px ${TEXT}`;
  ctx.fillStyle = gate.wrong ? '#ff8a8a' : UI.boneDim;
  ctx.fillText(gate.wrong ? 'Not quite. Here is a new one.' : 'Solve this to turn kid mode off.', VW / 2, y + 60);
  ctx.font = `500 12px ${TEXT}`; ctx.fillStyle = UI.boneDim;
  ctx.fillText('Or hold Kid mode with two fingers for 3 seconds.', VW / 2, y + 78);
  ctx.fillStyle = UI.bone;
  ctx.font = `38px ${DISPLAY}`;
  ctx.fillText(`${gate.a} + ${gate.b} = ?`, VW / 2, y + 104);
  // answer field
  ctx.fillStyle = UI.chamber; rrect(x + 70, y + 132, w - 140, 48, 12); ctx.fill();
  ctx.fillStyle = UI.amber;
  ctx.font = `30px ${DISPLAY}`;
  ctx.fillText(gate.input || ' ', VW / 2, y + 157);
  // keypad
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'];
  const kw = 76, kh = 52, gx = (VW - (kw * 3 + 12 * 2)) / 2, gy = y + 196;
  keys.forEach((k, i) => {
    const kx = gx + (i % 3) * (kw + 12), ky = gy + Math.floor(i / 3) * (kh + 10);
    const col = k === 'OK' ? '#2f6fd0' : k === 'C' ? '#e5484d' : UI.loamHi;
    ctx.fillStyle = shade(col, -0.3); rrect(kx, ky + 4, kw, kh, 12); ctx.fill();
    ctx.fillStyle = col; rrect(kx, ky, kw, kh, 12); ctx.fill();
    numText(k, kx + kw / 2, ky + kh / 2, 22);
    button(kx, ky, kw, kh, () => {
      if (k === 'C') gate.input = '';
      else if (k === 'OK') {
        if (parseInt(gate.input, 10) === gate.a + gate.b) { gate = null; setKid(false); }
        else { const n = gate.wrong + 1; newGate(); gate.wrong = n; }
      } else if (gate.input.length < 3) gate.input += k;
    });
  });
  // the biggest, greenest thing on the screen goes back to the game, so kids tap it
  const cy = gy + 4 * (kh + 10) + 4, cw = kw * 3 + 24;
  ctx.fillStyle = shade('#5dbb4c', -0.35); rrect(gx, cy + 5, cw, 64, 18); ctx.fill();
  ctx.fillStyle = '#5dbb4c'; rrect(gx, cy, cw, 64, 18); ctx.fill();
  numText('Keep playing', VW / 2, cy + 31, 26);
  button(gx, cy, cw, 64, () => { gate = null; });
}

function render() {
  buttons = [];
  if (armed) button(-2000, -2000, 5000, 5000, () => { armed = null; });
  // wipe the whole screen first, so nothing can ever leave trails behind
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.fillStyle = UI.soilDeep; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
  drawBoard(); // background + picture, from the saved layer
  if (state === 'play' && winT > 0) drawWinPicture(reduceMotion ? 1 : winT / 1.15);
  drawHeader();
  drawGallery();
  drawHole();
  drawSlots();
  drawTray();
  drawPowerBar();
  drawIdleAnts();
  drawRush();
  for (const a of ants) drawAnt(a);
  drawFx();
  drawUndo();
  drawIntro();
  drawKeyHint();
  drawTutorial();
  drawArmedHint();
  drawToast();
  drawOverlay();
  drawUpdateButton();
  drawCoach();
  drawGate();
}
