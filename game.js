'use strict';
// PLAY ANTS!: send ant crews to haul a pixel picture away, one color at a time.

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const VW = 400, VH = 820;
let scale = 1, ox = 0, oy = 0, dpr = 1;

function resize() {
  dpr = window.devicePixelRatio || 1;
  const w = innerWidth, h = innerHeight;
  scale = Math.min(w / VW, h / VH);
  cv.style.width = w + 'px';
  cv.style.height = h + 'px';
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  ox = (w - VW * scale) / 2;
  oy = (h - VH * scale) / 2;
}
addEventListener('resize', resize);
resize();

// ---------- utilities ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
const shadeCache = new Map();
function shade(hex, amt) {
  const k = hex + amt;
  if (shadeCache.has(k)) return shadeCache.get(k);
  const [r, g, b] = hexToRgb(hex);
  const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  const f = v => Math.round(v + (t - v) * p);
  const out = `rgb(${f(r)},${f(g)},${f(b)})`;
  shadeCache.set(k, out);
  return out;
}
function rrect(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

// ---------- UI tokens ----------
// A cut through an ant farm: soil above, dug-out chambers below, amber for progress.
const TIER_COLOR = [null, '#ffb547', '#d33a2f'];
const UI = {
  soil: '#33211a', soilDeep: '#1f140d', loam: '#4a3122', loamHi: '#5f402d',
  chamber: '#170e09', nook: '#26180f', amber: '#ffb547', bone: '#f2dcc2',
  boneDim: 'rgba(242,220,194,.6)', ink: '#22140c'
};
const DISPLAY = '"Lilita One", ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif';
const TEXT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const reduceMotion = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();

// ---------- palette ----------
const PAL = {
  sky: '#7cc8f0', grass: '#5dbb4c', red: '#e5484d', white: '#f4f1ea', cream: '#f2d8a7',
  blue: '#2f6fd0', yellow: '#ffd23f', brown: '#8a5a3b', sand: '#e3b96a', orange: '#f28c28',
  green: '#2e9e5b', pink: '#ff7eb6', navy: '#26306b', grey: '#a9b4c2', purple: '#8e5bd6',
  teal: '#2bb3a3', dark: '#3a3244'
};
const KEYS = { ruby: '#ff3b5c', jade: '#22c77a', gold: '#ffb000', violet: '#a35cff' };
const KEY_ORDER = ['gold', 'jade', 'ruby', 'violet'];

// ---------- layout ----------
const BOARD = { x: 26, y: 76, size: 348 };
const HOLE = { x: 200, y: 452 };
const SLOT = { y: 478, s: 54, gap: 8, n: 6 };
SLOT.x0 = (VW - (SLOT.n * SLOT.s + (SLOT.n - 1) * SLOT.gap)) / 2;
const BAR = { y: 742 };
const TRAY = { y: 560, s: 72, gapX: 12, gapY: 10, cols: 4 };
TRAY.x0 = (VW - (TRAY.cols * TRAY.s + (TRAY.cols - 1) * TRAY.gapX)) / 2;
const ANT_SPEED = 120;

// ---------- grid search ----------
// The walk grid is the picture plus a one-cell ring around it (the frame the ants walk on).
// Claims: how many ants are already headed to each block. A stone can take two (one per trip).
class Claims {
  constructor(m) { this.m = new Map(m || []); }
  add(i) { this.m.set(i, (this.m.get(i) || 0) + 1); }
  delete(i) { const n = (this.m.get(i) || 0) - 1; if (n > 0) this.m.set(i, n); else this.m.delete(i); }
  any(i) { return this.m.has(i); }
  full(i, hp) { return this.m.has(i) && this.m.get(i) >= ((hp && hp.get(i)) || 1); }
  clone() { return new Claims(this.m); }
}
// pass: ants can walk through a block a crewmate already claimed (it'll be gone when they arrive), but not a stone that will only crack
function findTarget(lv, color, claimed, pass) {
  const { W, H, EW, EH } = lv;
  const N = EW * EH;
  if (!lv._prev) { lv._prev = new Int32Array(N); lv._q = new Int32Array(N); }
  const prev = lv._prev, q = lv._q;
  prev.fill(-2);
  let h = 0, t = 0;
  q[t++] = lv.start; prev[lv.start] = -1;
  while (h < t) {
    const e = q[h++];
    const ex = e % EW, ey = (e / EW) | 0;
    for (let d = 0; d < 4; d++) {
      const nx = ex + (d === 0 ? 1 : d === 1 ? -1 : 0);
      const ny = ey + (d === 2 ? 1 : d === 3 ? -1 : 0);
      if (nx < 0 || ny < 0 || nx >= EW || ny >= EH) continue;
      const ne = ny * EW + nx;
      if (prev[ne] !== -2) continue;
      const px = nx - 1, py = ny - 1;
      if (px >= 0 && py >= 0 && px < W && py < H) {
        const pi = py * W + px;
        const c = lv.cells[pi];
        if (c !== null) {
          if ((color === null || c === color) && !(claimed && claimed.full(pi, lv.hp))) {
            const path = [];
            for (let k = e; k !== -1; k = prev[k]) path.push(k);
            path.reverse();
            return { path, target: pi, tExt: ne, color: c };
          }
          if (!(pass && claimed && claimed.any(pi) && !(lv.hp && lv.hp.get(pi) > 1))) continue;
        }
      }
      prev[ne] = e; q[t++] = ne;
    }
  }
  return null;
}
function exposedColors(lv) {
  const { W, H, EW, EH } = lv;
  const seen = new Uint8Array(EW * EH);
  const counts = new Map();
  const q = [lv.start]; seen[lv.start] = 1;
  while (q.length) {
    const e = q.pop();
    const ex = e % EW, ey = (e / EW) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = ex + dx, ny = ey + dy;
      if (nx < 0 || ny < 0 || nx >= EW || ny >= EH) continue;
      const ne = ny * EW + nx;
      if (seen[ne]) continue;
      seen[ne] = 1;
      const px = nx - 1, py = ny - 1;
      if (px >= 0 && py >= 0 && px < W && py < H && lv.cells[py * W + px] !== null) {
        const c = lv.cells[py * W + px];
        counts.set(c, (counts.get(c) || 0) + 1);
        continue;
      }
      q.push(ne);
    }
  }
  return counts;
}

// ---------- digging (stone blocks take two trips) ----------
// Returns true when the block is gone, false when a stone only cracked.
function digCell(o, cell) {
  const hp = o.hp && o.hp.get(cell);
  if (hp > 1) { o.hp.set(cell, hp - 1); return false; }
  o.cells[cell] = null;
  if (o.hp) o.hp.delete(cell);
  return true;
}
function tripsLeft(o) { let n = 0; for (const c of o.cells) if (c !== null) n++; if (o.hp) for (const v of o.hp.values()) n += v - 1; return n; }

// ---------- puzzle features ----------
function hexMix(hex, amt) {
  const n = parseInt(hex.slice(1), 16), t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  const f = v => Math.round(v + (t - v) * p);
  return '#' + [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join('');
}
// How many blocks deep each picture cell is, counting from open air.
function blockDepth(lv) {
  const { W, H, EW, EH } = lv, N = EW * EH, dist = new Int32Array(N).fill(-1), q = [];
  const isBlock = e => { const x = e % EW - 1, y = ((e / EW) | 0) - 1; return x >= 0 && y >= 0 && x < W && y < H && lv.cells[y * W + x] !== null; };
  // open air: the frame ring plus any hollow cells joined to it
  for (let e = 0; e < N; e++) { const x = e % EW, y = (e / EW) | 0; if (x === 0 || y === 0 || x === EW - 1 || y === EH - 1) { dist[e] = 0; q.push(e); } }
  for (let h = 0; h < q.length; h++) {
    const e = q[h], x = e % EW, y = (e / EW) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= EW || ny >= EH) continue;
      const ne = ny * EW + nx; if (dist[ne] !== -1) continue;
      if (dist[e] === 0 && !isBlock(ne)) { dist[ne] = 0; q.push(ne); continue; }
      if (!isBlock(ne)) continue;
      dist[ne] = dist[e] + 1; q.push(ne);
    }
  }
  // BFS order above is not strictly by distance once air and blocks mix, so relax until stable
  let changed = true;
  while (changed) {
    changed = false;
    for (let e = 0; e < N; e++) {
      if (!isBlock(e) || dist[e] < 0) continue;
      const x = e % EW, y = (e / EW) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ne = (y + dy) * EW + x + dx;
        if (dist[ne] >= 0 && dist[ne] + 1 < dist[e]) { dist[e] = dist[ne] + 1; changed = true; }
      }
    }
  }
  const out = new Int32Array(W * H).fill(-1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[y * W + x] = dist[(y + 1) * EW + x + 1];
  return out;
}
function addPuzzles(lv, df, rnd) {
  const { W, H } = lv;
  const nb = i => { const x = i % W, y = (i / W) | 0, o = []; if (x > 0) o.push(i - 1); if (x < W - 1) o.push(i + 1); if (y > 0) o.push(i - W); if (y < H - 1) o.push(i + W); return o; };
  const depth = blockDepth(lv);
  // Tunnel colors: pick the two that stand out most from this picture's own colors.
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const used = [...new Set(lv.cells.filter(c => c !== null))].map(rgb);
  const far = h => { const a = rgb(h); return Math.min(...used.map(b => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]))); };
  const TUN = ['#7a5a3c', '#55697d', '#b0613a', '#6d7f3a', '#7d4f6e', '#c9a35a', '#3f6f6a', '#9c3d54']
    .sort((a, b) => far(b) - far(a)).slice(0, 2);
  const taken = new Set(), tunnels = [];
  const nT = df.tier === 2 ? 2 : 1;
  for (let t = 0; t < nT; t++) {
    const maxD = Math.max(...depth);
    if (maxD < 6) break; // too shallow for a real tunnel
    const lo = Math.min(maxD, df.tier === 2 ? 10 : 8), hi = lo + 6; // 8 to 14 deep (10 to 16 on Super hard), shorter only in shallow pictures
    const cand = [];
    for (let i = 0; i < W * H; i++) if (depth[i] >= lo && depth[i] <= hi && !taken.has(i) && !nb(i).some(n => taken.has(n))) cand.push(i);
    if (!cand.length) break;
    const target = cand[Math.floor(rnd() * cand.length)];
    const path = [target];
    let cur = target;
    while (depth[cur] > 1) {
      const next = nb(cur).filter(n => depth[n] === depth[cur] - 1 && !taken.has(n));
      if (!next.length) break;
      cur = next[Math.floor(rnd() * next.length)];
      path.push(cur);
    }
    if (depth[cur] !== 1 || path.length < 8) continue; // trails are at least 8 blocks
    for (const c of path) { lv.cells[c] = TUN[t]; taken.add(c); }
    tunnels.push({ color: TUN[t], target, len: path.length });
    // Decoys: small patches of the trail's color, buried 2-3 blocks deep and nearer the nest than the key.
    // Send the trail's crew early and it digs the trail; wait until these are uncovered and it digs them instead.
    const sx = (lv.EW >> 1) - 1, sy = H; // the nest, in picture coordinates
    const dist = i => Math.abs(i % W - sx) + Math.abs(((i / W) | 0) - sy);
    const dKey = dist(target);
    let placed = 0;
    let decoyBlocks = 0; const decoyWas = new Map();
    for (let tries = 0; tries < 600 && (placed < 2 || decoyBlocks < 8) && placed < 4; tries++) {
      const seed = Math.floor(rnd() * W * H);
      if (lv.cells[seed] === null || depth[seed] < 2 || depth[seed] > 3 || taken.has(seed) || nb(seed).some(n => taken.has(n)) || dist(seed) >= dKey - 3) continue;
      const clump = [seed];
      while (clump.length < 3 + Math.floor(rnd() * 3)) {
        const opts = clump.flatMap(nb).filter(n => !clump.includes(n) && !taken.has(n) && lv.cells[n] !== null && depth[n] >= 2 && !nb(n).some(m => taken.has(m) && !clump.includes(m)));
        if (!opts.length) break;
        clump.push(opts[Math.floor(rnd() * opts.length)]);
      }
      for (const c of clump) { decoyWas.set(c, lv.cells[c]); lv.cells[c] = TUN[t]; taken.add(c); }
      placed++; decoyBlocks += clump.length;
    }
    // too few decoy blocks for a proper tile: put them back the way they were
    if (decoyBlocks < 8) for (const [c, was] of decoyWas) { lv.cells[c] = was; taken.delete(c); }
  }
  // Stones: blocks that need two trips. Anything behind them stays put until both are made.
  const nStones = Math.round(W * H * (df.tier === 2 ? 0.045 : 0.02));
  const stoneSpots = [];
  for (let i = 0; i < W * H; i++) if (lv.cells[i] !== null && !taken.has(i) && depth[i] >= 1 && depth[i] <= 8) stoneSpots.push(i);
  for (let k = 0; k < nStones && stoneSpots.length; k++) {
    const i = stoneSpots.splice(Math.floor(rnd() * stoneSpots.length), 1)[0];
    lv.hp.set(i, 2); taken.add(i);
  }

  // Trick blocks: lone off-shade blocks sprinkled through the biggest color area.
  const counts = new Map();
  for (const c of lv.cells) if (c !== null && !TUN.includes(c)) counts.set(c, (counts.get(c) || 0) + 1);
  let base = null, bn = 0;
  for (const [c, n] of counts) if (n > bn) { base = c; bn = n; }
  if (base) {
    const n0 = parseInt(base.slice(1), 16), lum = ((n0 >> 16) & 255) * 0.3 + ((n0 >> 8) & 255) * 0.59 + (n0 & 255) * 0.11;
    let trick = hexMix(base, lum > 150 ? -0.3 : 0.34);
    while (counts.has(trick)) trick = hexMix(trick, 0.05);
    const want = Math.round(W * H * (df.tier === 2 ? 0.032 : 0.015));
    const spots = [];
    for (let i = 0; i < W * H; i++) if (lv.cells[i] === base && depth[i] >= 2 && !taken.has(i)) spots.push(i);
    lv.trickCount = 0;
    for (let k = 0; k < want && spots.length; k++) {
      const i = spots.splice(Math.floor(rnd() * spots.length), 1)[0];
      if (nb(i).some(n => lv.cells[n] === trick)) continue;
      lv.cells[i] = trick; lv.trickCount++; lv.trickColor = trick;
    }
  }
  return tunnels;
}

// A color with fewer blocks than the smallest tile would make a 1- or 2-ant tile.
// Fold it into the existing color it looks most like (a 2-block eye joins the nearest dark color).
function foldTinyColors(lv, minTile, protect) {
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  for (let pass = 0; pass < 4; pass++) {
    const count = new Map();
    lv.cells.forEach((c, i) => { if (c !== null) count.set(c, (count.get(c) || 0) + ((lv.hp && lv.hp.get(i)) || 1)); });
    const tiny = [...count].filter(([c, n]) => n < minTile && !(protect && protect.has(c))).map(([c]) => c);
    const keep = [...count].filter(([c, n]) => n >= minTile && !(protect && protect.has(c))).map(([c]) => c);
    if (!tiny.length || !keep.length) return;
    const to = new Map(tiny.map(c => { const a = rgb(c); let best = keep[0], bd = 1e9; for (const k of keep) { const b = rgb(k), d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2; if (d < bd) { bd = d; best = k; } } return [c, best]; }));
    lv.cells = lv.cells.map(c => (c !== null && to.has(c)) ? to.get(c) : c);
  }
}

// ---------- solvability check ----------
// Play the level out with unlimited slots. If it still jams, the jam is built in (not the player's fault).
function solveRelaxed(lv) {
  const o = { W: lv.W, H: lv.H, EW: lv.EW, EH: lv.EH, start: lv.start, cells: lv.cells.slice(), hp: new Map(lv.hp) };
  const keys = new Map(lv.keys), cols = lv.cols.map(c => c.slice()), pending = [];
  const grp = t => t.gid ? cols.flat().filter(x => x.gid === t.gid) : [t];
  const acc = t => !t.lock && grp(t).every(m => { const col = cols[m.col], i = col.indexOf(m); return i === 0 || (col[i - 1].gid && col[i - 1].gid === m.gid); });
  let progress = true;
  while (progress) {
    progress = false;
    for (const col of cols) {
      const t = col[0];
      if (t && acc(t)) { for (const m of grp(t)) { cols[m.col].splice(cols[m.col].indexOf(m), 1); pending.push({ color: m.color, left: m.total }); } progress = true; }
    }
    for (const p of pending) {
      while (p.left > 0) {
        const f = findTarget(o, p.color, null);
        if (!f) break;
        p.left--; progress = true;
        if (digCell(o, f.target) && keys.has(f.target)) {
          const k = keys.get(f.target); keys.delete(f.target);
          for (const col of cols) { const i = col.findIndex(x => x.lock === k); if (i >= 0) col.splice(i, 1); }
        }
      }
    }
  }
  return { ok: tripsLeft(o) === 0, keysLeft: [...keys.values()] };
}
function makeSolvable(lv) {
  let r = solveRelaxed(lv);
  if (r.ok) return;
  // first: drop the locks whose keys can't be dug out
  for (const k of r.keysLeft) {
    for (const [cell, kk] of lv.keys) if (kk === k) lv.keys.delete(cell);
    for (const col of lv.cols) { const i = col.findIndex(t => t.lock === k); if (i >= 0) col.splice(i, 1); }
  }
  r = solveRelaxed(lv);
  if (r.ok) return;
  // then: untie everything
  for (const col of lv.cols) for (const t of col) t.gid = 0;
  r = solveRelaxed(lv);
  if (r.ok) return;
  // last resort: no locks at all
  lv.keys.clear();
  for (const col of lv.cols) for (let i = col.length - 1; i >= 0; i--) if (col[i].lock) col.splice(i, 1);
}

// ---------- level generation ----------
let tileId = 1;
function buildLevel(L, pic) {
  const rnd = mulberry32(L * 7919 + 13 + (kid ? 777777 : 0));
  const a = pic || window.CC_LEVELS.makeLevel(L, rnd, kid ? 'kid' : 'adult');
  const W = a.W, H = a.H, EW = W + 2, EH = H + 2;
  const cs = BOARD.size / Math.max(EW, EH);
  const lv = {
    L, name: a.name, title: a.title, W, H, EW, EH, cs,
    bx: BOARD.x + (BOARD.size - EW * cs) / 2, by: BOARD.y + (BOARD.size - EH * cs) / 2,
    start: (EH - 1) * EW + (EW >> 1),
    cells: a.g.slice(), keys: new Map(), hp: new Map(), total: a.g.filter(c => c !== null).length
  };
  const easy = !!pic; // photo levels: no puzzles, no scramble, big tiles, can't be lost
  const df = kid || easy ? null : window.CC_LEVELS.difficulty(L);

  // Hard and Super hard puzzles: tunnels to buried keys, and trick blocks.
  const tunnels = df && df.tier >= 1 ? addPuzzles(lv, df, rnd) : [];
  const MINT = pic ? 20 : kid ? 6 : 8; // the smallest tile allowed
  foldTinyColors(lv, MINT, new Set(tunnels.map(t => t.color).concat(lv.trickColor ? [lv.trickColor] : [])));
  if (lv.trickColor) lv.trickCount = lv.cells.filter(c => c === lv.trickColor).length;
  lv.total = lv.cells.filter(c => c !== null).length;
  lv.remaining = lv.total;

  // Peel the picture in a playable order to decide the tile sequence.
  const sim = { W, H, EW, EH, start: lv.start, cells: lv.cells.slice(), hp: new Map(lv.hp) };
  const minC = easy ? 60 : kid ? 10 : df.minC, maxC = easy ? 140 : kid ? Math.min(24, 14 + Math.floor(L / 8)) : df.maxC;
  const chunks = [];
  let left = tripsLeft(sim);
  // Tunnels are dug first, in order from the edge in, so each one is a single front-row tile.
  for (const t of tunnels) {
    const removed = [];
    for (let k = 0; k < t.len; k++) {
      const f = findTarget(sim, t.color, null);
      if (!f) break;
      digCell(sim, f.target); removed.push(f.target);
    }
    left -= removed.length;
    chunks.push({ color: t.color, total: removed.length, cells: removed, tunnel: t });
  }
  const forced = chunks.length;
  while (left > 0) {
    const exp = exposedColors(sim);
    let sum = 0; for (const v of exp.values()) sum += v;
    let r = rnd() * sum, color = null;
    for (const [c, v] of exp) { r -= v; if (r <= 0) { color = c; break; } }
    if (color === null) color = exp.keys().next().value;
    const n = minC + Math.floor(rnd() * (maxC - minC + 1));
    const removed = [];
    for (let k = 0; k < n; k++) {
      const f = findTarget(sim, color, null);
      if (!f) break;
      digCell(sim, f.target); removed.push(f.target);
    }
    left -= removed.length;
    const prevChunk = chunks[chunks.length - 1];
    if (prevChunk && prevChunk.color === color && prevChunk.total + removed.length <= Math.max(45, maxC)) {
      prevChunk.total += removed.length; prevChunk.cells.push(...removed);
    } else chunks.push({ color, total: removed.length, cells: removed });
  }

  // No tiny tiles: a short leftover joins the next tile of its color (or the previous one).
  for (let i = chunks.length - 1; i >= 0; i--) {
    const ch = chunks[i];
    if (ch.total >= MINT || ch.tunnel) continue;
    // earlier tile first: tiles in between were planned on these blocks already being gone
    let j = -1;
    for (let k = i - 1; k >= 0 && j < 0; k--) if (chunks[k].color === ch.color && !chunks[k].tunnel) j = k;
    for (let k = i + 1; k < chunks.length && j < 0; k++) if (chunks[k].color === ch.color && !chunks[k].tunnel) j = k;
    if (j < 0) continue;
    chunks[j].total += ch.total; chunks[j].cells.push(...ch.cells);
    chunks.splice(i, 1);
  }

  // Adult levels: scramble the order so the front of the tray isn't always what's reachable.
  // The scramble window grows with the level, which is what makes later levels losable.
  if (df) {
    const d = window.__disorder != null ? window.__disorder : df.disorder;
    for (let i = forced; i < chunks.length; i++) {
      const j = i + Math.floor(rnd() * (d + 1));
      if (j < chunks.length) { const t = chunks[i]; chunks[i] = chunks[j]; chunks[j] = t; }
    }
  }

  // Super hard: tunnel tiles sit one row back, so you have to clear the way to them first.
  if (forced && df && df.tier === 2 && chunks.length > forced + 4) chunks.splice(4, 0, ...chunks.splice(0, forced));

  // Deal into columns, row by row, shuffling within each row.
  const cols = [[], [], [], []];
  const chunkRow = [];
  for (let i = 0; i < chunks.length; i += 4) {
    const order = [0, 1, 2, 3].sort(() => rnd() - 0.5);
    for (let k = 0; k < 4 && i + k < chunks.length; k++) {
      const ch = chunks[i + k];
      cols[order[k]].push({ id: tileId++, color: ch.color, total: ch.total, gid: 0, lock: null, col: order[k], ry: cols[order[k]].length + 2 });
      chunkRow[i + k] = i / 4;
    }
  }

  // Locks and keys.
  const nLocks = !df ? 0 : Math.min(KEY_ORDER.length, Math.max(df.locks, tunnels.length));
  const used = new Set();
  // Tunnel keys: the lock sits one tile deep in another column, so ignoring the tunnel blocks that column early.
  tunnels.forEach((t, j) => {
    used.add(j);
    const key = KEY_ORDER[j];
    lv.keys.set(t.target, key);
    const tCol = cols.findIndex(c => c.some(x => x.color === t.color));
    let col = Math.floor(rnd() * 4);
    if (col === tCol) col = (col + 1 + Math.floor(rnd() * 3)) % 4;
    const at = Math.min(df.tier === 2 ? 2 : 1, cols[col].length);
    cols[col].splice(at, 0, { id: tileId++, color: null, total: 0, gid: 0, lock: key, col, ry: at + 2 });
  });
  for (let j = tunnels.length; j < nLocks; j++) {
    let i = Math.floor(chunks.length * (0.08 + 0.3 * rnd()));
    while (used.has(i) && i < chunks.length - 1) i++;
    if (used.has(i)) break;
    used.add(i);
    const ch = chunks[i];
    const free = ch.cells.filter(c => !lv.keys.has(c)); // never stack two keys on one block
    if (!free.length) continue;
    const cell = free[Math.floor(rnd() * free.length)];
    const key = KEY_ORDER[j];
    lv.keys.set(cell, key);
    const col = Math.floor(rnd() * 4);
    const at = Math.min(chunkRow[i] + (df.tier === 2 ? 1 : 3) + Math.floor(rnd() * 2), cols[col].length);
    cols[col].splice(at, 0, { id: tileId++, color: null, total: 0, gid: 0, lock: key, col, ry: at + 2 });
  }

  // Linked pairs.
  const linkP = easy ? 0 : kid ? (L < 10 ? 0 : 0.08) : df.linkP;
  let gid = 1;
  if (L > 0) {
    const maxRows = Math.max(...cols.map(c => c.length));
    // never tie a tile that sits behind a lock: its partner would be stuck until the lock opens,
    // and that can deadlock the level when the key is buried under colors behind the same lock
    const lockAt = cols.map(c => { const i = c.findIndex(t => t.lock); return i < 0 ? 1e9 : i; });
    for (let r = 1; r < maxRows; r++) {
      for (let c = 0; c < 3; c++) {
        const A = cols[c][r], B = cols[c + 1][r];
        if (r >= lockAt[c] || r >= lockAt[c + 1]) continue;
        if (A && B && !A.lock && !B.lock && !A.gid && !B.gid && rnd() < linkP) { A.gid = B.gid = gid++; A.link = 'h'; }
      }
      for (let c = 0; c < 4; c++) {
        const A = cols[c][r], B = cols[c][r + 1];
        if (r + 1 >= lockAt[c]) continue;
        if (A && B && !A.lock && !B.lock && !A.gid && !B.gid && rnd() < linkP * 0.5) { A.gid = B.gid = gid++; A.link = 'v'; }
      }
    }
  }
  lv.cols = cols;
  cols.forEach((c, ci) => c.forEach(t => { t.col = ci; }));
  makeSolvable(lv);
  for (const c of lv.cols) c.forEach((t, i) => { t.ry = i + 1.5; });
  lv.tier = df ? df.tier : 0; lv.tierName = df ? df.name : '';
  lv.tunnelCount = tunnels.length;
  const freq = new Map(); for (const c of lv.cells) if (c !== null) freq.set(c, (freq.get(c) || 0) + 1);
  lv.palette = [...freq.keys()].sort((a, b) => freq.get(b) - freq.get(a));
  return lv;
}

// ---------- game state ----------
let introT = 9, keyHint = null, panelActions = [], kbUsed = false;
// ---------- color assist ----------
let colorAssist = false, holdColor = null;
try { colorAssist = localStorage.getItem('crumbcrew.assist') === '1'; } catch (e) { }
function setAssist(on) { colorAssist = on; try { localStorage.setItem('crumbcrew.assist', on ? '1' : '0'); } catch (e) { } }
function symbolIndex(color) { const i = lv.palette.indexOf(color); return i < 0 ? 0 : i; }
// Twelve shapes that stay tellable apart at 12px.
let preview = null;
// Run the crew's dig on a copy of the board: the blocks it would take, in order.
function previewTile(t) {
  const o = { W: lv.W, H: lv.H, EW: lv.EW, EH: lv.EH, start: lv.start, cells: lv.cells.slice(), hp: new Map(lv.hp) };
  const cl = claimed.clone(), cells = new Set(); let k = 0, key = false;
  for (let i = 0; i < t.total; i++) {
    const f = findTarget(o, t.color, cl, true);
    if (!f) break;
    k++; cells.add(f.target);
    if (digCell(o, f.target) && lv.keys.has(f.target)) key = true;
  }
  return { color: t.color, cells, k, n: t.total, key };
}
function holdTile(t) { holdColor = t.color; preview = previewTile(t); }
function releaseHold() { holdColor = null; preview = null; }
function drawSymbol(i, cx, cy, r, fill) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fill; ctx.strokeStyle = fill; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (i >= 12) { ctx.lineWidth = r * 0.3; ctx.beginPath(); ctx.arc(0, 0, r * 1.75, 0, 7); ctx.stroke(); r *= 0.72; } // second set: ringed
  ctx.lineWidth = r * 0.45;
  const poly = (n, rot, rr) => { ctx.beginPath(); for (let k = 0; k < n; k++) { const a = rot + k * Math.PI * 2 / n; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); };
  switch (i % 12) {
    case 0: ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); break;                       // dot
    case 1: poly(3, -Math.PI / 2, r * 1.15); ctx.fill(); break;                               // triangle
    case 2: ctx.fillRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7); break;                       // square
    case 3: poly(4, 0, r * 1.15); ctx.fill(); break;                                           // diamond
    case 4: ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.5 : r * 1.2; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); break; // star
    case 5: ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke(); break; // plus
    case 6: ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 0.8); ctx.lineTo(r * 0.8, r * 0.8); ctx.moveTo(r * 0.8, -r * 0.8); ctx.lineTo(-r * 0.8, r * 0.8); ctx.stroke(); break; // x
    case 7: poly(6, 0, r * 1.05); ctx.fill(); break;                                           // hexagon
    case 8: ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, 7); ctx.stroke(); break;               // ring
    case 9: poly(3, Math.PI / 2, r * 1.15); ctx.fill(); break;                                // down triangle
    case 10: ctx.fillRect(-r * 1.1, -r * 0.4, r * 2.2, r * 0.8); break;                        // bar
    case 11: ctx.beginPath(); ctx.arc(-r * 0.55, 0, r * 0.45, 0, 7); ctx.arc(r * 0.55, 0, r * 0.45, 0, 7); ctx.fill(); break; // two dots
  }
  ctx.restore();
}
function tileSymbol(color, x, y, sz) {
  if (!colorAssist || !color) return;
  const r = sz * 0.085, cx = x + sz * 0.17, cy = y + sz * 0.2;
  ctx.fillStyle = 'rgba(23,14,9,.78)'; ctx.beginPath(); ctx.arc(cx, cy, r * 2.2, 0, 7); ctx.fill();
  drawSymbol(symbolIndex(color), cx, cy, r, '#f2dcc2');
}
// ---------- teaching: level 1 tutorial and one-time cards for each new mechanic ----------
let seen = new Set();
try { seen = new Set(JSON.parse(localStorage.getItem('crumbcrew.seen') || '[]')); } catch (e) { }
function markSeen(k) { seen.add(k); try { localStorage.setItem('crumbcrew.seen', JSON.stringify([...seen])); } catch (e) { } }
let coach = null, pendingCards = [], tut = null, libHint = false;
const CARDS = {
  lock: ['Locked tiles', 'A key is hidden in the picture. When a crew carries off the block under it, the matching lock opens. Tap a lock to see where its key is.'],
  link: ['Linked tiles', 'Tied tiles go out together, need a free slot each, and only clear once both reach 0.'],
  tunnel: ['Tunnels', 'A colored trail leads to a buried key. Patches of the same color are buried nearer the nest: send the trail\'s crew before they\'re uncovered, or it digs those instead. Hold a tile to see where its crew will dig.'],
  stone: ['Stone blocks', 'Gray-grained blocks take two trips: the first crew cracks it, the next one carries it off. Hold a tile to see what its crew can reach.'],
  trick: ['Trick blocks', 'Odd-shade specks hide inside the biggest color. Their crew has to wait until the specks are uncovered, so don\'t send it too early.'],
};
const KID_CARDS = {
  link: ['Tied tiles', 'Tied tiles go together and finish together!'],
};
function planTeaching() {
  pendingCards = []; tut = null; coach = null;
  if (replaying) return;
  const tk = kid ? 'kidtut' : 'tut';
  if (level === 0 && !seen.has(tk)) tut = { step: 0, t: 0, key: tk };
  const has = { lock: lv.keys.size > 0, link: lv.cols.some(c => c.some(t => t.gid)), tunnel: lv.tunnelCount > 0, trick: lv.trickCount > 0, stone: lv.hp.size > 0 };
  for (const k of ['lock', 'link', 'tunnel', 'trick', 'stone']) {
    const card = kid ? KID_CARDS[k] : CARDS[k];
    const id = (kid ? 'kid_' : '') + k;
    if (has[k] && card && !seen.has(id)) pendingCards.push({ id, title: card[0], body: card[1] });
  }
}
function tutText(step) {
  return kid
    ? ['Tap a block to send the ants!', 'The ants carry away blocks of their color.', 'When it hits 0, it\'s done!'][step]
    : ['Tap a tile to send its crew.', 'The crew hauls every block of its color it can reach.', 'When a tile reaches 0, its slot frees up for the next one.'][step];
}
// Coins: earned by winning, spent on the extra-slot power-up.
const EXTRA_PRICE = 30, WIN_COINS = [10, 20, 35];
// Power-ups: each one once per level, paid only when it's actually used.
const POWERS = [
  { id: 'extra', name: 'Extra slot', price: 30 },
  { id: 'home', name: 'Send home', price: 25, hint: 'Tap a tile in a slot to send it back to the tray.' },
  { id: 'dig', name: 'Dig up', price: 35, hint: 'Tap any tile in the tray to pull it to the front.' },
  { id: 'key', name: 'Master key', price: 40, hint: 'Tap a lock to open it.' },
];
let armed = null, usedPU = {};
function powerUsed(id) { return id === 'extra' ? extraOpen : !!usedPU[id]; }
function pay(id) { const p = POWERS.find(x => x.id === id); coins -= p.price; saveCoins(); usedPU[id] = true; armed = null; }
function armPower(id) {
  const p = POWERS.find(x => x.id === id);
  if (id === 'extra') { buyExtra(); return; }
  if (armed === id) { armed = null; return; }
  if (powerUsed(id)) { showToast(`${p.name} is used up for this level.`); return; }
  if (coins < p.price) { showToast(`${p.name} costs ${p.price} coins. You have ${coins}.`); return; }
  if (id === 'key' && !lv.cols.some(c => c.some(t => t.lock && !t.opening))) { showToast('There are no locks to open.'); return; }
  if (id === 'home' && !slots.some(x => x && x.sent < x.total && !x.leave)) { showToast('No tile in the slots to send home.'); return; }
  armed = id; toast = null;
}
function doSendHome(i) {
  const sl = slots[i];
  if (sl.gid) for (const o of slots) if (o && o !== sl && o.gid === sl.gid) o.gid = 0; // the partner carries on alone
  let ci = 0;
  for (let c = 1; c < 4; c++) if (lv.cols[c].length < lv.cols[ci].length) ci = c;
  returnToTray(sl.color, sl.total - sl.sent, ci);
  const p = slotPos(i);
  fx.push({ kind: 'pop', x: p.x + SLOT.s / 2, y: p.y + SLOT.s / 2, color: sl.color, t: 0, life: 0.45 });
  slots[i] = null;
  pay('home'); showToast('Sent home. Its ants already out finish their trips.');
}
function doDigUp(t) {
  // pull the tile (and anything tied to it) to the front of its column
  const members = groupOf(t).map(m => ({ m, i: lv.cols[m.col].indexOf(m) })).sort((a, b) => b.i - a.i);
  for (const { m } of members) { const col = lv.cols[m.col]; col.splice(col.indexOf(m), 1); col.unshift(m); }
  for (const { m } of members) fx.push({ kind: 'pop', x: tilePos(m).x + TRAY.s / 2, y: TRAY.y + TRAY.s / 2, color: m.color, t: 0, life: 0.45 });
  pay('dig');
}
function doMasterKey(t) {
  t.opening = 0.001;
  for (const [cell, k] of lv.keys) if (k === t.lock) lv.keys.delete(cell);
  pay('key'); showToast('Lock opened.');
}
let coins = 60, earned = 0, toast = null;
try { const c = localStorage.getItem('crumbcrew.coins'); if (c !== null) coins = parseInt(c, 10) || 0; } catch (e) { }
function saveCoins() { try { localStorage.setItem('crumbcrew.coins', String(coins)); } catch (e) { } }
function showToast(text) { toast = { text, t: 0 }; announce(text); }
const liveEl = document.getElementById('live');
function announce(text) { if (!liveEl) return; liveEl.textContent = ''; setTimeout(() => { liveEl.textContent = text; }, 60); }
function describe() {
  const total = window.CC_LEVELS.count(kid ? 'kid' : 'adult');
  const tier = lv.tier ? `, ${lv.tierName}` : '';
  if (lv.customId) return `Your level: ${lv.title}${kid ? ', kid mode' : ''}. Keys: 1 to 4 send a column's front tile; R restart; L library.`;
  return `${replaying ? 'Replay of level' : 'Level'} ${level % total + 1}: ${lv.title}${tier}${kid ? ', kid mode' : ''}. ` +
    `Keys: 1 to 4 send a column's front tile, hold to see its blocks; 5 to 8 power-ups; R restart; L library; S sound; F speed.`;
}
function setLabel() { cv.setAttribute('aria-label', 'PLAY ANTS! ' + describe()); }
function buyExtra() {
  if (extraOpen) return true;
  if (coins < EXTRA_PRICE) { showToast(`The extra slot costs ${EXTRA_PRICE} coins. You have ${coins}.`); return false; }
  coins -= EXTRA_PRICE; saveCoins(); extraOpen = true;
  const p = slotPos(baseSlots());
  fx.push({ kind: 'pop', x: p.x + SLOT.s / 2, y: p.y + SLOT.s / 2, color: UI.amber, t: 0, life: 0.45 });
  showToast(`Extra slot open. ${coins} coins left.`);
  return true;
}
let lv, slots, ants, claimed, state, extraOpen, stuckT, winT, fx, speed = 1, flyKeys, confetti, autoFast = false;
let level = 0, kid = false, gate = null;
// Kid mode ("Owen") has its own picture set and its own saved level.
const levelKey = () => kid ? 'crumbcrew.kidLevel' : 'crumbcrew.level';
function savedLevel() { try { return parseInt(localStorage.getItem(levelKey()) || '0', 10) || 0; } catch (e) { return 0; } }
try { kid = localStorage.getItem('crumbcrew.kid') === '1'; } catch (e) { }
level = savedLevel();
function setKid(on) {
  persist();
  kid = on;
  try { localStorage.setItem('crumbcrew.kid', on ? '1' : '0'); } catch (e) { }
  bootLevel();
}
function newGate() {
  // single-digit addition
  const a = 2 + Math.floor(Math.random() * 8), b = 2 + Math.floor(Math.random() * 8);
  gate = { a, b, input: '', wrong: 0 };
}
try { speed = localStorage.getItem('crumbcrew.speed') === '2' ? 2 : 1; } catch (e) { }

let replaying = false, libraryOpen = false;
// Replays come from the Library: they never move your saved progress or pay coins.
let attempt = 1, saveT = 0, winInfo = null;
// ---------- stars (your levels) and stickers (Owen's) ----------
function loadJSON(k, d) { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } }
function saveJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
let starMap = loadJSON('crumbcrew.stars', {});
let stickers = new Set(loadJSON('crumbcrew.stickers', []));
const PERFECT_BONUS = 15;
function scoreWin() {
  winInfo = null;
  if (lv.customId) {
    if (kid) { const id = 'custom:' + lv.customId, isNew = !stickers.has(id); stickers.add(id); saveJSON('crumbcrew.stickers', [...stickers]); const c = customById(lv.customId); if (c) winInfo = { sticker: { W: c.W, H: c.H, g: c.g }, isNew }; }
    return;
  }
  if (!kid) {
    const usedAny = extraOpen || Object.keys(usedPU).length > 0, firstTry = attempt === 1;
    const n = 1 + (usedAny ? 0 : 1) + (firstTry ? 1 : 0);
    const prev = starMap[level] || 0;
    if (n > prev) { starMap[level] = n; saveJSON('crumbcrew.stars', starMap); }
    const bonus = n === 3 && prev < 3 ? PERFECT_BONUS : 0;
    if (bonus) { coins += bonus; saveCoins(); }
    winInfo = { stars: n, prev, bonus, usedAny, firstTry };
  } else {
    const isNew = !stickers.has(lv.title);
    stickers.add(lv.title); saveJSON('crumbcrew.stickers', [...stickers]);
    const pic = window.CC_LEVELS.makeLevel(level, mulberry32(level * 7919 + 13 + 777777), 'kid');
    winInfo = { sticker: pic, isNew };
  }
}
function drawStar(cx, cy, r, filled) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  ctx.closePath();
  if (filled) { ctx.fillStyle = UI.amber; ctx.fill(); ctx.strokeStyle = '#b8741a'; ctx.lineWidth = 2; ctx.stroke(); }
  else { ctx.fillStyle = 'rgba(23,14,9,.6)'; ctx.fill(); ctx.strokeStyle = UI.loamHi; ctx.lineWidth = 2; ctx.stroke(); }
}
// a picture drawn as a sticker: white die-cut border, slight tilt
function drawSticker(pic, cx, cy, size, tilt) {
  const k = size / Math.max(pic.W, pic.H), w = pic.W * k, h = pic.H * k;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; rrect(-w / 2 - 6, -h / 2 - 3, w + 12, h + 12, 12); ctx.fill();
  ctx.fillStyle = '#fff'; rrect(-w / 2 - 7, -h / 2 - 7, w + 14, h + 14, 12); ctx.fill();
  for (let i = 0; i < pic.g.length; i++) { const c = pic.g[i]; if (!c) continue; ctx.fillStyle = c; ctx.fillRect(-w / 2 + (i % pic.W) * k, -h / 2 + Math.floor(i / pic.W) * k, k + 0.5, k + 0.5); }
  ctx.restore();
}
function startLevel(L, replay, retry) {
  attempt = retry && L === level ? attempt + 1 : 1;
  level = L;
  replaying = !!replay;
  try { localStorage.removeItem(saveKey()); } catch (e) { }
  if (!replaying) { try { localStorage.setItem(levelKey(), String(L)); } catch (e) { } }
  lv = buildLevel(L);
  resetPlay();
}
function resetPlay() {
  slots = new Array(SLOT.n).fill(null);
  ants = []; claimed = new Claims(); state = 'play'; extraOpen = kid || !!(lv && lv.easy); armed = null; usedPU = {}; holdColor = null; preview = null;
  stuckT = 0; winT = 0; fx = []; flyKeys = []; confetti = []; autoFast = false; introT = 0;
  planTeaching();
  setLabel();
  announce(describe().split('. Keys')[0]);
  const ct0 = colTargets(); for (let c = 0; c < 4; c++) colX[c] = ct0[c];
  galN = slotCount();
}
// restart whatever you're playing (a level, a replay, or one of your own)
function restartCurrent() { if (lv && lv.customId && customById(lv.customId)) startCustom(customById(lv.customId), true); else startLevel(level, replaying, true); }

// ---------- your own levels ----------
function customList() { return loadJSON('crumbcrew.custom', []); }
function customById(id) { return customList().find(c => c.id === id) || null; }
function saveCustom(c) { const all = customList().filter(x => x.id !== c.id); all.unshift(c); saveJSON('crumbcrew.custom', all); }
function deleteCustom(id) { saveJSON('crumbcrew.custom', customList().filter(x => x.id !== id)); }
function startCustom(c, retry) {
  attempt = retry ? attempt + 1 : 1;
  replaying = true; // your own levels never move progress or pay coins
  try { localStorage.removeItem(saveKey()); } catch (e) { }
  lv = buildLevel(kid ? 5 : 20, { name: c.name, title: c.name, W: c.W, H: c.H, g: c.g.slice() });
  lv.customId = c.id;
  lv.easy = true;
  resetPlay();
}

// ---------- resume: the level in progress survives closing the app ----------
function saveKey() { return kid ? 'crumbcrew.save.kid' : 'crumbcrew.save'; }
function snapshot() {
  if (!lv || state !== 'play') return null;
  // ants still out are counted as done, so no block is left without a tile to collect it
  const o = { cells: lv.cells.slice(), hp: new Map(lv.hp) }, keys = new Map(lv.keys), opened = new Set();
  for (const a of ants) if (!a.carry && o.cells[a.target] !== null) {
    if (digCell(o, a.target) && keys.has(a.target)) { opened.add(keys.get(a.target)); keys.delete(a.target); }
  }
  const cells = o.cells;
  const cols = lv.cols.map(c => c.filter(t => !(t.lock && (t.opening || opened.has(t.lock)))).map(t => ({ color: t.color, total: t.total, gid: t.gid, lock: t.lock })));
  const sl = slots.map(x => x && !x.leave ? { color: x.color, total: x.total, sent: x.sent, gid: x.gid } : null);
  return { v: 1, level, replaying, custom: lv.customId || null, attempt, cells, hp: [...o.hp], keys: [...keys], cols, slots: sl, extraOpen, usedPU };
}
function persist() {
  const snap = snapshot();
  try { if (snap) localStorage.setItem(saveKey(), JSON.stringify(snap)); } catch (e) { }
}
function resumeFrom(snap) {
  if (snap.custom) { const c = customById(snap.custom); if (!c) return false; startCustom(c); }
  else startLevel(snap.level, snap.replaying);
  attempt = snap.attempt || 1;
  lv.cells = snap.cells;
  lv.keys = new Map(snap.keys);
  lv.hp = new Map(snap.hp || []);
  lv.remaining = lv.cells.filter(c => c !== null).length;
  lv.cols = snap.cols.map((c, ci) => c.map((t, i) => ({ id: tileId++, color: t.color, total: t.total, gid: t.gid, lock: t.lock, col: ci, ry: i })));
  slots = new Array(SLOT.n).fill(null);
  snap.slots.forEach((x, i) => { if (x) slots[i] = { color: x.color, total: x.total, sent: x.sent, done: x.sent, cool: 0.3, blocked: false, gid: x.gid, anim: 1, fromX: 0, fromY: 0, leave: 0 }; });
  extraOpen = snap.extraOpen; usedPU = snap.usedPU || {};
  tut = null; pendingCards = []; introT = 9;
  const ct = colTargets(); for (let c = 0; c < 4; c++) colX[c] = ct[c];
  galN = slotCount();
  return true;
}
// open the mode you're in: resume the saved level if there is one, otherwise start fresh
function bootLevel() {
  let snap = null;
  try { snap = JSON.parse(localStorage.getItem(saveKey()) || 'null'); } catch (e) { }
  if (snap && snap.v === 1) { try { if (resumeFrom(snap)) { announce('Picked up where you left off.'); return; } } catch (e) { } }
  startLevel(savedLevel());
}
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') persist(); });
addEventListener('pagehide', persist);

function extCenter(e) {
  const { EW, cs } = lv;
  return { x: lv.bx + ((e % EW) + 0.5) * cs, y: lv.by + (((e / EW) | 0) + 0.5) * cs };
}
// Regular slots, plus one dashed extra slot after them.
function baseSlots() {
  if (window.__slots) return window.__slots;
  return kid ? 5 : window.CC_LEVELS.difficulty(level % window.CC_LEVELS.count('adult')).slots;
}
let galN = 5; // displayed slot count, eased toward slotCount() so the row widens smoothly
function slotPos(i) {
  const n = galN;
  const x0 = (VW - (n * SLOT.s + (n - 1) * SLOT.gap)) / 2;
  return { x: x0 + i * (SLOT.s + SLOT.gap), y: SLOT.y };
}
const colX = [0, 1, 2, 3].map(c => TRAY.x0 + c * (TRAY.s + TRAY.gapX));
function colTargets() {
  const live = [0, 1, 2, 3].filter(c => lv.cols[c].length);
  const n = live.length, x0 = (VW - (n * TRAY.s + (n - 1) * TRAY.gapX)) / 2;
  const out = colX.slice();
  live.forEach((c, k) => { out[c] = x0 + k * (TRAY.s + TRAY.gapX); });
  return out;
}
function tilePos(t) { return { x: colX[t.col], y: TRAY.y + t.ry * (TRAY.s + TRAY.gapY) }; }
function curSpeed() { return autoFast ? 2 : speed; }
function slotCount() { return baseSlots() + (extraOpen ? 1 : 0); }
function freeSlots() { let n = 0; for (let i = 0; i < slotCount(); i++) if (!slots[i]) n++; return n; }

function groupOf(t) {
  if (!t.gid) return [t];
  const out = [];
  for (const c of lv.cols) for (const x of c) if (x.gid === t.gid) out.push(x);
  return out;
}
function accessible(t) {
  if (t.lock) return false;
  for (const m of groupOf(t)) {
    const col = lv.cols[m.col];
    const i = col.indexOf(m);
    if (i === 0) continue;
    const p = col[i - 1];
    if (p.gid && p.gid === m.gid) continue;
    return false;
  }
  return true;
}

function takeTile(t) {
  if (state !== 'play' || !accessible(t)) return false;
  const g = groupOf(t).sort((a, b) => a.col - b.col || lv.cols[a.col].indexOf(a) - lv.cols[b.col].indexOf(b));
  if (freeSlots() < g.length) { shake(t); return false; }
  if (fxOn) { if (navigator.vibrate) haptic(); else hapticPending = true; }
  if (tut && tut.step === 0) { tut.step = 1; tut.t = 0; }
  // Prefer a contiguous run of free slots so linked tiles sit side by side.
  const n = slotCount();
  let startI = -1;
  for (let i = 0; i + g.length <= n; i++) {
    let ok = true;
    for (let k = 0; k < g.length; k++) if (slots[i + k]) { ok = false; break; }
    if (ok) { startI = i; break; }
  }
  if (startI < 0) {
    // Linked tiles must sit side by side: slide the occupied slots left to open a run.
    const kept = slots.slice(0, n).filter(Boolean);
    for (let i = 0; i < n; i++) {
      const sl = kept[i] || null;
      if (sl) { const from = slots.indexOf(sl); if (from !== i) sl.slide = (from - i) * (SLOT.s + SLOT.gap); }
      slots[i] = sl;
    }
    startI = kept.length;
  }
  const idxs = [];
  for (let k = 0; k < g.length; k++) idxs.push(startI + k);
  g.forEach((m, k) => {
    const p = tilePos(m);
    slots[idxs[k]] = {
      color: m.color, total: m.total, sent: 0, done: 0, cool: 0.1 * k, blocked: false,
      gid: m.gid, anim: 0, fromX: p.x + TRAY.s / 2, fromY: p.y + TRAY.s / 2, leave: 0
    };
    const col = lv.cols[m.col];
    col.splice(col.indexOf(m), 1);
  });
  return true;
}
function shake(t) { t.shake = 0.35; }

function unlock(key, fromCell) {
  announce('A lock opened.');
  for (const c of lv.cols) for (const t of c) if (t.lock === key && !t.opening) {
    t.opening = 0.001;
    const px = fromCell % lv.W, py = (fromCell / lv.W) | 0;
    const p = tilePos(t);
    flyKeys.push({ key, x0: lv.bx + (px + 1.5) * lv.cs, y0: lv.by + (py + 1.5) * lv.cs, x1: p.x + TRAY.s / 2, y1: p.y + TRAY.s / 2, t: 0, tile: t });
    return;
  }
}

// Kid mode never shows a lose screen: stuck crews walk back to the tray instead.
function returnToTray(color, n, ci) {
  if (n <= 0) return;
  // join a matching tile only if it's in the front row and free to take; never one that's buried
  const mate = lv.cols.map(c => c[0]).find(t => t && !t.lock && !t.gid && t.color === color);
  if (mate) { mate.total += n; mate.shake = 0.35; return; }
  lv.cols[ci].unshift({ id: tileId++, color, total: n, gid: 0, lock: null, col: ci, ry: -1 });
}
function rescue() {
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (!s || s.sent >= s.total || !s.blocked) continue;
    if (s.gid) for (const o of slots) if (o && o !== s && o.gid === s.gid) o.gid = 0; // partner may clear alone now
    let ci = 0;
    for (let c = 1; c < 4; c++) if (lv.cols[c].length < lv.cols[ci].length) ci = c;
    returnToTray(s.color, s.total - s.sent, ci);
    const p = slotPos(i);
    fx.push({ kind: 'pop', x: p.x + SLOT.s / 2, y: p.y + SLOT.s / 2, color: s.color, t: 0, life: 0.45 });
    slots[i] = null;
  }
}

function spawnAnt(slot, f) {
  const jx = (Math.random() - 0.5) * 6, jy = (Math.random() - 0.5) * 6;
  const pts = [{ x: HOLE.x, y: HOLE.y }];
  for (const e of f.path) { const c = extCenter(e); pts.push({ x: c.x + jx, y: c.y + jy }); }
  const tc = extCenter(f.tExt);
  pts.push({ x: tc.x, y: tc.y });
  claimed.add(f.target);
  ants.push({ slot, color: slot.color, pts, i: 0, d: 0, carry: false, target: f.target, x: HOLE.x, y: HOLE.y, ang: -Math.PI / 2, step: Math.random() * 6 });
}

// ---------- sound + haptics ----------
let fxOn = true;
try { fxOn = localStorage.getItem('crumbcrew.fx') !== '0'; } catch (e) { }
let actx = null, lastPop = 0, lastBuzz = 0, popN = 0;
function unlockAudio() {
  try {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      actx = new AC();
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
    }
    if (actx.state !== 'running') actx.resume().catch(() => { });
  } catch (e) { }
}
// iOS Safari has no vibrate(). Toggling a switch-style checkbox fires the system haptic tick,
// but only during a real user gesture (finger lift), so tile taps queue it for pointerup.
let hapticPending = false;
function iosTick() {
  try {
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.display = 'none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    label.appendChild(input);
    document.head.appendChild(label);
    label.click();
    document.head.removeChild(label);
  } catch (e) { }
}
function haptic(gesture) {
  const now = performance.now();
  if (now - lastBuzz < 45) return;
  if (navigator.vibrate) { lastBuzz = now; try { navigator.vibrate(8); } catch (e) { } }
  else if (gesture) { lastBuzz = now; iosTick(); }
}
function pop(force) {
  if (!fxOn && !force) return;
  haptic();
  if (!actx || actx.state !== 'running') return;
  const now = actx.currentTime;
  if (now - lastPop < 0.03) return;
  lastPop = now;
  popN++;
  // Bubble "bloop": a pure tone that slides up (~760 -> ~1100 Hz) and dies in ~30 ms,
  // matched to the reference recording.
  const base = [610, 630, 600, 650, 560][popN % 5] * (0.97 + Math.random() * 0.06);
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(base, now);
  o.frequency.setTargetAtTime(base + 540, now, 0.012);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(0.4, now + 0.003);
  g.gain.exponentialRampToValueAtTime(0.006, now + 0.033);
  g.gain.linearRampToValueAtTime(0, now + 0.04);
  o.connect(g).connect(actx.destination);
  o.start(now); o.stop(now + 0.042);
}

// ---------- new-version check ----------
let updateReady = false, baseline = null;
async function fetchVersion() {
  const t = Date.now();
  const parts = await Promise.all(['index.html', 'levels.js', 'game.js'].map(f =>
    fetch(`${f}?check=${t}`, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })));
  return parts.join('\u0000');
}
async function checkForUpdate() {
  if (updateReady || location.protocol === 'file:') return;
  try {
    const now = await fetchVersion();
    if (baseline === null) baseline = now;
    else if (now !== baseline) updateReady = true;
  } catch (e) { }
}
function applyUpdate() { location.replace(location.pathname + '?v=' + Date.now()); }
checkForUpdate();
setInterval(checkForUpdate, 90000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkForUpdate(); });

// ---------- update ----------
function update(dt) {
  introT += dt;
  if (keyHint && (keyHint.t += dt) > 1.8) keyHint = null;
  if (toast && (toast.t += dt) > 1.9) toast = null;
  if (gate || libraryOpen || coach) return;
  if (pendingCards.length && state === 'play' && (!lv.tier || introT > 1.8)) { coach = { cards: pendingCards, i: 0 }; pendingCards = []; return; }
  if (tut) {
    tut.t += dt;
    if (tut.step === 1 && tut.t > 3.5) { tut.step = 2; tut.t = 0; }
    if (tut.step === 2 && tut.t > 4) { markSeen(tut.key); tut = null; }
  }
  const gdt = dt * curSpeed();
  for (const f of fx) f.t += dt;
  fx = fx.filter(f => f.t < f.life);
  for (const c of confetti) { c.vy += 500 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.vr * dt; }
  confetti = confetti.filter(c => c.y < VH + 20);

  // tray settling animations
  const ct = colTargets();
  for (let c = 0; c < 4; c++) colX[c] = lerp(colX[c], ct[c], 1 - Math.exp(-dt * 10));
  galN = lerp(galN, slotCount(), 1 - Math.exp(-dt * 10));
  if (Math.abs(galN - slotCount()) < 0.01) galN = slotCount();
  for (const col of lv.cols) col.forEach((t, i) => {
    t.ry = lerp(t.ry, i, 1 - Math.exp(-dt * 12));
    if (t.shake) t.shake = Math.max(0, t.shake - dt);
    if (t.opening) t.opening += dt * 2.2;
  });
  for (const col of lv.cols) for (let i = col.length - 1; i >= 0; i--) if (col[i].opening >= 1) col.splice(i, 1);
  for (const k of flyKeys) k.t += dt * 1.6;
  flyKeys = flyKeys.filter(k => k.t < 1);

  if (state !== 'play') return;
  if ((saveT += dt) > 2) { saveT = 0; persist(); }
  if (!autoFast && lv.cols.every(c => c.every(t => t.lock))) autoFast = true;

  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (!s) continue;
    s.anim = Math.min(1, s.anim + dt * 4);
    if (s.slide) s.slide = Math.abs(s.slide) < 0.5 ? 0 : s.slide * Math.exp(-dt * 14);
    if (s.anim < 1) continue;
    if (s.sent < s.total) {
      s.cool -= gdt;
      if (s.cool <= 0) {
        const f = findTarget(lv, s.color, claimed, true);
        if (f) { spawnAnt(s, f); s.sent++; s.cool = lv.easy ? 0.035 : 0.085; s.blocked = false; }
        else { s.blocked = true; s.cool = 0.2; }
      }
    } else {
      // every ant has left: the tile clears now (linked tiles wait for their partner's last ant)
      if (s.gid && slots.some(o => o && o !== s && o.gid === s.gid && o.sent < o.total)) continue;
      s.leave += dt * 5;
      if (s.leave >= 1) {
        fx.push({ kind: 'pop', x: slotPos(i).x + SLOT.s / 2, y: SLOT.y + SLOT.s / 2, color: s.color, t: 0, life: 0.45 });
        slots[i] = null;
      }
    }
  }

  for (const a of ants) {
    a.d += ANT_SPEED * gdt;
    a.step += gdt * 14;
    while (a.i < a.pts.length - 1) {
      const p = a.pts[a.i], q = a.pts[a.i + 1];
      const L = Math.hypot(q.x - p.x, q.y - p.y);
      if (a.d < L) break;
      a.d -= L; a.i++;
    }
    if (a.i >= a.pts.length - 1) {
      if (!a.carry) {
        claimed.delete(a.target);
        a.carry = true;
        pop();
        a.slot.done++; // the tile counts the trip the moment it's made
        if (digCell(lv, a.target)) {
          lv.remaining--;
          if (lv.keys.has(a.target)) { unlock(lv.keys.get(a.target), a.target); lv.keys.delete(a.target); }
        } else a.chip = true; // cracked a stone: carries a chip home
        a.pts = a.pts.slice().reverse(); a.i = 0; a.d = 0;
      } else {
        a.dead = true;
        continue;
      }
    }
    const p = a.pts[a.i], q = a.pts[Math.min(a.i + 1, a.pts.length - 1)];
    const L = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const u = Math.min(1, a.d / L);
    a.x = lerp(p.x, q.x, u); a.y = lerp(p.y, q.y, u);
    if (L > 0.5) {
      const target = Math.atan2(q.y - p.y, q.x - p.x);
      let da = target - a.ang;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      a.ang += da * Math.min(1, gdt * 18);
    }
  }
  ants = ants.filter(a => !a.dead);

  // win
  if (lv.remaining === 0 && ants.length === 0) {
    winT += dt;
    if (winT > 0.5) {
      state = 'win';
      scoreWin();
      try { localStorage.removeItem(saveKey()); } catch (e) { }
      earned = kid || replaying ? 0 : WIN_COINS[lv.tier || 0];
      libHint = !replaying && !seen.has('library');
      if (libHint) markSeen('library');
      if (earned) { coins += earned; saveCoins(); }
      announce(kid ? 'Great job! Picture hauled.' : `Picture hauled.${earned ? ` You earned ${earned} coins and have ${coins}.` : ''} Press Enter for the next level.`);
      if (!reduceMotion) for (let i = 0; i < 120; i++) confetti.push({
        x: VW / 2 + (Math.random() - 0.5) * 120, y: 300, vx: (Math.random() - 0.5) * 520, vy: -250 - Math.random() * 450,
        r: Math.random() * 6, vr: (Math.random() - 0.5) * 12, c: Object.values(PAL)[i % 17]
      });
    }
    return;
  }

  // stuck?
  let stuck = ants.length === 0 && flyKeys.length === 0;
  if (stuck) for (const s of slots) if (s && (s.anim < 1 || (!s.blocked && s.sent < s.total) || s.leave > 0)) { stuck = false; break; }
  if (stuck) for (const col of lv.cols) for (const t of col) if (t.opening) stuck = false;
  if (stuck) {
    const free = freeSlots();
    for (const col of lv.cols) for (const t of col) if (accessible(t) && groupOf(t).length <= free) { stuck = false; break; }
  }
  stuckT = stuck && !armed ? stuckT + dt : 0;
  if (stuckT > 0.9) {
    if (kid || lv.easy) { rescue(); stuckT = 0; } else { state = 'lose'; try { localStorage.removeItem(saveKey()); } catch (e) { } announce('Colony jammed. Every slot is waiting on a color no crew can reach. Press Enter to try again.'); }
  }
}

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

function drawBoard() {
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
    ctx.scale(sc, sc);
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
  const titleText = lv.customId ? 'My level' : replaying ? `Replay level ${level % total + 1}` : `Level ${level % total + 1}`;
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
    ctx.fillText(String(coins), VW - 14, 66);
    drawCoin(VW - 22 - ctx.measureText(String(coins)).width, 65.5, 6);
    ctx.textAlign = 'center';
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

function drawFx() {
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
  const title = win ? (kid ? 'Great job, Owen!' : 'Picture hauled') : (kid ? 'Oops, stuck!' : 'Colony jammed');
  const body = win && lv.customId ? (kid ? `${lv.title} is all hauled away!` : `${lv.title} is all hauled away. Your own levels don't earn coins.`) : win && replaying ? `${lv.title} is all hauled away. Replays don't earn coins.` : win ? (earned ? `${lv.title} is all hauled away. You earned ${earned} coins and have ${coins}.` : `${lv.title} is all hauled away.`) : (kid ? 'Let\'s try that one again.' : 'Every slot is waiting on a color no crew can reach yet.' + (!extraOpen && coins < EXTRA_PRICE ? ` The extra slot costs ${EXTRA_PRICE} coins and you have ${coins}.` : ''));
  const fullBody = win && libHint ? body + ' Beaten levels go to your Library: tap the level title to open it.' : body;
  const nBtn = win ? (replaying ? 2 : 1) : 1 + (!extraOpen && coins >= EXTRA_PRICE ? 1 : 0) + (!kid && !usedPU.home && coins >= 25 ? 1 : 0);
  const w = 312, x = (VW - w) / 2;
  ctx.font = `500 15px ${TEXT}`;
  const lines = wrapText(fullBody, w - 56);
  // extra room on a win: three stars, or Owen's new sticker
  const head = win && winInfo ? (winInfo.sticker ? 150 : 52) : 0;
  const starNote = win && winInfo && !winInfo.sticker ? (winInfo.stars === 3 ? (winInfo.bonus ? `Perfect! First try with no power-ups: +${winInfo.bonus} bonus coins.` : 'Perfect: first try, no power-ups.') : `For 3 stars: ${[winInfo.usedAny && 'no power-ups', !winInfo.firstTry && 'win on the first try'].filter(Boolean).join(' and ')}.`) : '';
  const noteLines = starNote ? wrapText(starNote, w - 56) : [];
  const h = head + 84 + (lines.length + noteLines.length) * 21 + 18 + nBtn * 64 + (kid && win && winInfo && !replaying ? 64 : 0);
  const y = Math.max(90, 236 - head / 2);
  panel(x, y, w, h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (head && winInfo.sticker) {
    drawSticker(winInfo.sticker, VW / 2, y + 82, 104, reduceMotion ? -0.06 : -0.06 + Math.sin(performance.now() / 500) * 0.03);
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
  if (win && replaying) {
    const cur = savedLevel();
    big(`Back to level ${cur % window.CC_LEVELS.count(kid ? 'kid' : 'adult') + 1}`, '#5dbb4c', () => startLevel(cur));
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
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
  // soil, darkening with depth, edge to edge
  const bg = ctx.createLinearGradient(0, 0, 0, VH);
  bg.addColorStop(0, UI.soil); bg.addColorStop(0.55, '#2a1b13'); bg.addColorStop(1, UI.soilDeep);
  ctx.fillStyle = bg;
  ctx.fillRect(-ox / scale, -oy / scale, cv.width / dpr / scale, cv.height / dpr / scale);
  // pebbles and grit
  ctx.fillStyle = 'rgba(242,220,194,.035)';
  for (let i = 0; i < 70; i++) ctx.fillRect((i * 97) % VW, (i * 173) % VH, 2 + (i % 3), 2 + (i % 2));
  drawHeader();
  drawBoard();
  drawGallery();
  drawHole();
  drawSlots();
  drawTray();
  drawPowerBar();
  for (const a of ants) drawAnt(a);
  drawFx();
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

// ---------- studio: make a level from a photo or a drawing ----------
const hex2 = v => v.toString(16).padStart(2, '0');
// shrink a photo to a ~30-block picture and pick its main colors (k-means)
function photoToPicture(img, size, k) {
  const ratio = img.width / img.height;
  const W = ratio >= 1 ? size : Math.max(8, Math.round(size * ratio)), H = ratio >= 1 ? Math.max(8, Math.round(size / ratio)) : size;
  // halve the photo step by step before the final shrink; one giant jump blurs and aliases
  let src = img, sw = img.width, sh = img.height;
  while (sw / 2 > W * 2) {
    const t = document.createElement('canvas'); t.width = Math.round(sw / 2); t.height = Math.round(sh / 2);
    const tx = t.getContext('2d'); tx.imageSmoothingQuality = 'high'; tx.drawImage(src, 0, 0, t.width, t.height);
    src = t; sw = t.width; sh = t.height;
  }
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data, px = [];
  for (let i = 0; i < W * H; i++) px.push([d[i * 4], d[i * 4 + 1], d[i * 4 + 2], d[i * 4 + 3]]);
  const solid = px.filter(p => p[3] > 127);
  if (!solid.length) return null;
  // spread-out starting colors, then refine
  const cent = [solid[Math.floor(solid.length / 2)].slice(0, 3)];
  while (cent.length < k) {
    let best = null, bd = -1;
    for (const p of solid) { const dd = Math.min(...cent.map(c2 => (p[0] - c2[0]) ** 2 + (p[1] - c2[1]) ** 2 + (p[2] - c2[2]) ** 2)); if (dd > bd) { bd = dd; best = p; } }
    if (bd < 200) break;
    cent.push(best.slice(0, 3));
  }
  const near = p => { let bi = 0, bd = 1e9; cent.forEach((c2, i) => { const dd = (p[0] - c2[0]) ** 2 + (p[1] - c2[1]) ** 2 + (p[2] - c2[2]) ** 2; if (dd < bd) { bd = dd; bi = i; } }); return bi; };
  for (let it = 0; it < 10; it++) {
    const sum = cent.map(() => [0, 0, 0, 0]);
    for (const p of solid) { const i = near(p); sum[i][0] += p[0]; sum[i][1] += p[1]; sum[i][2] += p[2]; sum[i][3]++; }
    sum.forEach((sm, i) => { if (sm[3]) cent[i] = [sm[0] / sm[3], sm[1] / sm[3], sm[2] / sm[3]]; });
  }
  const pal = cent.map(c2 => '#' + c2.map(v => hex2(Math.round(v))).join(''));
  return { W, H, g: px.map(p => p[3] > 127 ? pal[near(p)] : null) };
}
// ---------- camera: snap a photo and play it ----------
// The input opens the camera directly (capture), never the photo library.
const camInput = (() => {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = 'image/*'; i.setAttribute('capture', 'environment');
  i.style.cssText = 'position:fixed;left:-999px;top:0;opacity:0';
  i.setAttribute('aria-hidden', 'true'); i.tabIndex = -1;
  document.body.appendChild(i);
  i.addEventListener('change', () => {
    const f = i.files && i.files[0]; i.value = '';
    if (!f) return;
    making = true;
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => {
      try {
        const pic = photoToPicture(img, 60, 12);
        URL.revokeObjectURL(url);
        if (!pic) { making = false; return; }
        const n = customList().filter(c => !!c.kid === kid).length + 1;
        const c = { id: Date.now().toString(36), name: kid ? `Owen's photo ${n}` : `Photo ${n}`, kid, W: pic.W, H: pic.H, g: pic.g, photo: true };
        try { saveCustom(c); } catch (e) { }
        making = false;
        startCustom(c);
      } catch (e) { making = false; showToast("That photo didn't work. Try again."); }
    };
    img.onerror = () => { making = false; showToast("That photo didn't work. Try again."); };
    img.src = url;
  });
  return i;
})();
let cameraPending = false, making = false;
function openCamera() { cameraPending = false; camInput.click(); }
function drawCameraIcon(cx, cy, s, body, lens) {
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = body; rrect(-s * 0.5, -s * 0.3, s, s * 0.66, s * 0.14); ctx.fill();
  rrect(-s * 0.18, -s * 0.42, s * 0.36, s * 0.18, s * 0.06); ctx.fill();
  ctx.fillStyle = lens; ctx.beginPath(); ctx.arc(0, s * 0.03, s * 0.21, 0, 7); ctx.fill();
  ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, s * 0.03, s * 0.12, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(-s * 0.05, -s * 0.03, s * 0.04, 0, 7); ctx.fill();
  ctx.fillStyle = lens; ctx.beginPath(); ctx.arc(s * 0.36, -s * 0.18, s * 0.05, 0, 7); ctx.fill();
  ctx.restore();
}

// ---------- Owen's sticker book ----------
function picCanvas(pic, px, silhouette) {
  const c = document.createElement('canvas'), k = Math.max(2, Math.floor(px / Math.max(pic.W, pic.H)));
  c.width = pic.W * k; c.height = pic.H * k;
  const x = c.getContext('2d');
  pic.g.forEach((h, j) => {
    if (!h) return;
    if (silhouette) { const n = parseInt(h.slice(1), 16), l = Math.round(((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11); x.fillStyle = `rgba(${l},${l},${l},.28)`; }
    else x.fillStyle = h;
    x.fillRect((j % pic.W) * k, Math.floor(j / pic.W) * k, k, k);
  });
  return c;
}
function openStickers() {
  if (document.getElementById('stickers')) return;
  libraryOpen = true;
  // one sticker per kid picture, in the order Owen meets them
  const seenNames = new Set(), all = [];
  window.CC_LEVELS.kidList.forEach((spec, L) => { if (!seenNames.has(spec.design.name)) { seenNames.add(spec.design.name); all.push({ name: spec.design.name, L }); } });
  const mine = (typeof customList === 'function' ? customList() : []).filter(c => c.kid && stickers.has('custom:' + c.id));
  const got = all.filter(a => stickers.has(a.name)).length + mine.length;
  const d = document.createElement('div');
  d.id = 'stickers';
  d.style.cssText = 'position:fixed;inset:0;z-index:8;background:#2a1b13;display:flex;flex-direction:column;align-items:center;font:15px system-ui,-apple-system,sans-serif;color:#f2dcc2;padding-top:env(safe-area-inset-top)';
  d.innerHTML = `
    <div style="width:min(420px,100%);box-sizing:border-box;padding:16px 16px 6px">
      <div style="font:30px 'Lilita One',system-ui">Owen's stickers</div>
      <div style="color:rgba(242,220,194,.72);font-size:14px;margin-top:2px">${got === 1 ? '1 sticker' : got + ' stickers'} collected. Finish a picture to get its sticker!</div>
    </div>
    <div style="flex:1;min-height:0;width:100%;overflow-y:auto;-webkit-overflow-scrolling:touch">
      <div id="stkGrid" style="width:min(420px,100%);margin:0 auto;box-sizing:border-box;padding:10px 16px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px 14px"></div>
    </div>
    <div style="width:min(420px,100%);box-sizing:border-box;padding:10px 16px calc(14px + env(safe-area-inset-bottom))">
      <button id="stkClose" style="width:100%;border:0;border-radius:20px;background:#2b7d27;box-shadow:0 5px 0 #1d5a1a;color:#fff;font:26px 'Lilita One',system-ui;padding:16px;min-height:64px">Keep playing</button>
    </div>`;
  document.body.appendChild(d);
  const grid = d.querySelector('#stkGrid');
  const add = (pic, name, has, i) => {
    const cell = document.createElement('div');
    cell.style.cssText = 'text-align:center;min-width:0';
    const c = picCanvas(pic, 90, !has);
    c.style.cssText = `width:100%;aspect-ratio:1/1;object-fit:contain;image-rendering:pixelated;display:block;border-radius:14px;${has ? `background:#fff;padding:6px;box-sizing:border-box;box-shadow:0 4px 0 rgba(0,0,0,.35);transform:rotate(${((i * 37) % 9 - 4) * 0.8}deg)` : 'background:#1f140d;padding:6px;box-sizing:border-box;opacity:.8'}`;
    c.setAttribute('role', 'img'); c.setAttribute('aria-label', has ? name + ' sticker' : 'Sticker not found yet');
    const label = document.createElement('div');
    label.style.cssText = `font:13px 'Lilita One',system-ui;margin-top:8px;color:${has ? '#f2dcc2' : 'rgba(242,220,194,.35)'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis`;
    label.textContent = has ? name : '?';
    cell.append(c, label); grid.appendChild(cell);
  };
  all.forEach((a, i) => add(window.CC_LEVELS.makeLevel(a.L, mulberry32(a.L * 7919 + 13 + 777777), 'kid'), a.name, stickers.has(a.name), i));
  mine.forEach((c, i) => add({ W: c.W, H: c.H, g: c.g }, c.name, true, all.length + i));
  const close = () => { d.remove(); libraryOpen = false; cv.focus(); };
  d.querySelector('#stkClose').onclick = close;
  makeDialog(d, "Owen's stickers", close);
}

// ---------- library: browse and replay past levels ----------
function openLibrary() {
  if (document.getElementById('library')) return;
  libraryOpen = true;
  const set = kid ? 'kid' : 'adult';
  const total = window.CC_LEVELS.count(set);
  const cur = savedLevel();
  const d = document.createElement('div');
  d.id = 'library';
  d.style.cssText = 'position:fixed;inset:0;z-index:8;background:rgba(15,9,6,.92);display:flex;flex-direction:column;align-items:center;font:15px system-ui,-apple-system,sans-serif;color:#f2dcc2;padding-top:env(safe-area-inset-top)';
  d.innerHTML = `
    <div style="width:min(420px,100%);box-sizing:border-box;padding:14px 16px 8px;display:flex;align-items:center;gap:12px">
      <div style="flex:1">
        <div style="font:28px 'Lilita One',system-ui">${kid ? "Owen's library" : 'Library'}</div>
        ${kid ? `<button id="libStickers" style="margin:8px 8px 0 0;border:0;border-radius:13px;box-shadow:0 3px 0 #1f140d;background:linear-gradient(135deg,#2f9bff,#a35cff,#ff7eb6);color:#fff;font:16px 'Lilita One',system-ui;padding:10px 14px;min-height:44px">Sticker book</button>` : `<div style="margin-top:6px;font:15px 'Lilita One',system-ui;color:#ffb547">★ ${Object.values(starMap).reduce((a, b) => a + b, 0)} of ${total * 3} stars</div>`}
        <button id="libMake" aria-label="Take a photo and play it" style="margin:8px 8px 0 0;border:0;border-radius:13px;box-shadow:0 3px 0 #1f140d;background:#2b7d27;color:#fff;font:16px 'Lilita One',system-ui;padding:6px 14px;min-height:44px;display:inline-flex;align-items:center;gap:8px"><svg width="30" height="24" viewBox="0 0 30 24" aria-hidden="true"><rect x="1" y="5" width="28" height="18" rx="4" fill="#fff"/><rect x="10" y="1" width="10" height="6" rx="2" fill="#fff"/><circle cx="15" cy="14" r="6" fill="#2b7d27"/><circle cx="15" cy="14" r="3.4" fill="#fff"/></svg>Photo</button>
        <button id="libAssist" style="margin-top:8px;border:0;border-radius:13px;box-shadow:0 3px 0 #1f140d;font:600 13px system-ui;padding:10px 12px;min-height:44px"></button>
        <div style="color:rgba(242,220,194,.72);font-size:13px;margin-top:8px">${cur === 0 ? 'Beat a level and it shows up here.' : `Tap a picture to replay it. You've beaten ${Math.min(cur, total)} of ${total}.`}</div>
      </div>
      <button id="libClose" style="border:0;border-radius:13px;background:#4a3122;box-shadow:0 3px 0 #1f140d;color:#f2dcc2;font:600 15px system-ui;padding:12px 16px;min-height:44px">Close</button>
    </div>
    <div style="flex:1;min-height:0;width:100%;overflow-y:auto;-webkit-overflow-scrolling:touch">
      <div id="libGrid" style="width:min(420px,100%);margin:0 auto;box-sizing:border-box;padding:6px 16px calc(24px + env(safe-area-inset-bottom));display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:max-content;gap:12px"></div>
    </div>`;
  document.body.appendChild(d);
  const close = () => { d.remove(); libraryOpen = false; cv.focus(); };
  d.querySelector('#libClose').onclick = close;
  makeDialog(d, kid ? "Owen's library" : 'Library', close);
  if (kid) d.querySelector('#libStickers').onclick = () => { close(); openStickers(); };
  d.querySelector('#libMake').onclick = () => { close(); openCamera(); };
  // your own levels first
  const grid = d.querySelector('#libGrid');
  customList().filter(c => !!c.kid === kid).forEach(c => {
    const card = document.createElement('div');
    card.style.cssText = 'position:relative;min-width:0';
    const play = document.createElement('button');
    play.style.cssText = 'width:100%;min-width:0;border:2px solid #5dbb4c;border-radius:16px;background:#2a1b13;padding:8px 8px 10px;color:#f2dcc2;text-align:center;font:inherit;cursor:pointer;min-height:44px';
    const cc = picCanvas(c, 84); cc.style.cssText = 'width:100%;aspect-ratio:1/1;object-fit:contain;image-rendering:pixelated;display:block;border-radius:8px;background:#26180f';
    play.appendChild(cc);
    play.insertAdjacentHTML('beforeend', `<div style="font:16px 'Lilita One',system-ui;margin-top:7px">My level</div><div style="font-size:12px;color:rgba(242,220,194,.72);white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div>`);
    play.lastChild.textContent = c.name;
    play.onclick = () => { close(); startCustom(c); };
    card.appendChild(play);
    if (!kid) {
      const del = document.createElement('button');
      del.setAttribute('aria-label', 'Delete ' + c.name);
      del.textContent = '✕';
      del.style.cssText = 'position:absolute;top:-8px;right:-8px;width:44px;height:44px;border-radius:22px;border:0;background:#1f140d;color:#f2dcc2;font:600 16px system-ui';
      del.onclick = e => { e.stopPropagation(); if (confirm(`Delete "${c.name}"?`)) { deleteCustom(c.id); card.remove(); } };
      card.appendChild(del);
    }
    grid.appendChild(card);
  });
  const sw = d.querySelector('#libAssist');
  const paint = () => { sw.setAttribute('aria-pressed', String(colorAssist)); sw.textContent = `Color symbols: ${colorAssist ? 'on' : 'off'}`; sw.style.background = colorAssist ? '#f2dcc2' : '#4a3122'; sw.style.color = colorAssist ? '#22140c' : '#f2dcc2'; };
  sw.onclick = () => { setAssist(!colorAssist); paint(); };
  paint();
  const tierCol = ['#5f402d', '#ffb547', '#d33a2f'];
  // newest first: the level you're on, then everything you've beaten
  for (let L = Math.min(cur, total - 1); L >= 0; L--) {
    const isCur = L === cur;
    const df = kid ? { tier: 0, name: '' } : window.CC_LEVELS.difficulty(L);
    const pic = window.CC_LEVELS.makeLevel(L, mulberry32(L * 7919 + 13 + (kid ? 777777 : 0)), set);
    const card = document.createElement('button');
    card.style.cssText = `min-width:0;border:2px solid ${isCur ? '#f2dcc2' : tierCol[df.tier]};border-radius:16px;background:#2a1b13;padding:8px 8px 10px;color:#f2dcc2;text-align:center;font:inherit;cursor:pointer;min-height:44px`;
    const c = document.createElement('canvas');
    const k = Math.max(2, Math.floor(84 / Math.max(pic.W, pic.H)));
    c.width = pic.W * k; c.height = pic.H * k;
    c.style.cssText = 'width:100%;aspect-ratio:1/1;object-fit:contain;image-rendering:pixelated;display:block;border-radius:8px;background:#26180f';
    const x = c.getContext('2d');
    pic.g.forEach((h, j) => { if (h) { x.fillStyle = h; x.fillRect((j % pic.W) * k, Math.floor(j / pic.W) * k, k, k); } });
    const tag = isCur ? 'Current' : df.tier ? df.name : '';
    const st = !kid && !isCur ? (starMap[L] || 0) : 0;
    const starsHtml = st ? `<div aria-label="${st} of 3 stars" style="font-size:15px;letter-spacing:1px;margin-top:3px"><span style="color:#ffb547">${'★'.repeat(st)}</span><span style="color:rgba(242,220,194,.3)">${'★'.repeat(3 - st)}</span></div>` : '';
    card.innerHTML = `<div style="font:17px 'Lilita One',system-ui;margin-top:7px">Level ${L + 1}</div>
      <div style="font-size:12px;color:rgba(242,220,194,.72);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${pic.title}</div>
      ${starsHtml}
      ${tag ? `<div style="display:inline-block;margin-top:5px;padding:1px 8px;border-radius:9px;font:12px 'Lilita One',system-ui;background:${isCur ? '#f2dcc2' : tierCol[df.tier]};color:${isCur || df.tier === 1 ? '#22140c' : '#fff'}">${tag}</div>` : ''}`;
    card.prepend(c);
    card.onclick = () => { close(); startLevel(L, !isCur); };
    grid.appendChild(card);
  }
}

// ---------- sound & haptics check (long-press the speaker button) ----------
function openDiag() {
  if (document.getElementById('diag')) return;
  const d = document.createElement('div');
  d.id = 'diag';
  d.style.cssText = 'position:fixed;inset:0;background:rgba(15,9,6,.8);display:flex;align-items:center;justify-content:center;z-index:9;font:15px system-ui,sans-serif;color:#f2dcc2';
  d.innerHTML = `<div style="background:#4a3122;border:2px solid #5f402d;border-radius:26px;padding:18px;width:min(340px,90vw);box-sizing:border-box">
    <div style="font:22px \"Lilita One\",system-ui;margin-bottom:8px">Sound &amp; haptics check</div>
    <pre id="dinfo" style="white-space:pre-wrap;font:12px ui-monospace,monospace;background:#170e09;color:#f2dcc2;border-radius:12px;padding:10px;margin:0 0 10px"></pre>
    <button data-a="pop">1. Play pop</button>
    <button data-a="hA">2. Haptic (hidden switch)</button>
    <button data-a="hB">3. Haptic (offscreen switch)</button>
    <label style="display:flex;align-items:center;gap:10px;margin:8px 0">4. Tap this switch yourself: <input type="checkbox" switch style="transform:scale(1.4)"></label>
    <button data-a="fx">Sound + haptics: <b id="dfx"></b></button>
    <button data-a="assist">Color symbols: <b id="dassist"></b></button>
    <button data-a="close" style="background:#6b4a35">Close</button>
  </div>`;
  d.querySelectorAll('button').forEach(b => b.style.cssText = 'display:block;width:100%;margin:6px 0;padding:13px;border:0;border-radius:16px;min-height:44px;background:#2f6fd0;color:#fff;font:700 15px system-ui;' + (b.style.cssText || ''));
  d.querySelector('[data-a=close]').style.background = '#5f402d';
  const info = () => {
    const m = navigator.userAgent.match(/OS (\d+)_(\d+)/);
    d.querySelector('#dinfo').textContent =
      `iOS: ${m ? m[1] + '.' + m[2] : 'not iOS'}\n` +
      `sound+haptics setting: ${fxOn ? 'ON' : 'OFF'}\n` +
      `audio: ${actx ? actx.state : 'not started'}\n` +
      `audio session: ${navigator.audioSession ? navigator.audioSession.type : 'n/a'}\n` +
      `vibrate(): ${'vibrate' in navigator ? 'yes' : 'no'}\n` +
      `log: ${diagLog.slice(-3).join(' | ') || '-'}`;
    d.querySelector('#dfx').textContent = fxOn ? 'ON' : 'OFF';
    d.querySelector('#dassist').textContent = colorAssist ? 'ON' : 'OFF';
  };
  d.addEventListener('click', e => {
    const a = e.target.closest('button') && e.target.closest('button').dataset.a;
    if (!a) return;
    if (a === 'close') { d.remove(); cv.focus(); return; }
    if (a === 'assist') { setAssist(!colorAssist); }
    if (a === 'pop') { unlockAudio(); setTimeout(() => { pop(true); diagLog.push('pop:' + (actx ? actx.state : 'none')); info(); }, 60); }
    if (a === 'hA') { iosTick(); diagLog.push('A fired'); }
    if (a === 'hB') { iosTickVisible(); diagLog.push('B fired'); }
    if (a === 'fx') { fxOn = !fxOn; try { localStorage.setItem('crumbcrew.fx', fxOn ? '1' : '0'); } catch (err) { } }
    info();
  });
  document.body.appendChild(d);
  info();
  makeDialog(d, 'Sound and haptics check', () => d.remove());
}
const diagLog = [];
function iosTickVisible() {
  try {
    const label = document.createElement('label');
    label.style.cssText = 'position:fixed;left:-200px;top:0;opacity:0.01';
    const input = document.createElement('input');
    input.type = 'checkbox'; input.setAttribute('switch', '');
    label.appendChild(input);
    document.body.appendChild(label);
    label.click();
    setTimeout(() => label.remove(), 300);
  } catch (e) { }
}

// ---------- input ----------
let held = null;
function fireHaptic() { if (hapticPending) { hapticPending = false; haptic(true); } }
cv.addEventListener('pointerup', () => {
  unlockAudio();
  if (held) { clearTimeout(held.timer); if (!held.long) held.b.fn(); else if (held.b.release) held.b.release(); held = null; }
});
cv.addEventListener('touchend', () => { unlockAudio(); });
cv.addEventListener('click', () => { unlockAudio(); fireHaptic(); if (cameraPending) openCamera(); });
cv.addEventListener('pointercancel', () => { hapticPending = false; if (held) { clearTimeout(held.timer); if (held.long && held.b.release) held.b.release(); held = null; } });
cv.addEventListener('pointerdown', e => {
  unlockAudio();
  const x = (e.clientX - ox) / scale, y = (e.clientY - oy) / scale;
  // overlay buttons were pushed last, so check from the end
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      if (b.hold) { const h = { b, long: false }; h.timer = setTimeout(() => { h.long = true; b.hold(); }, b.ms || 600); held = h; }
      else b.fn();
      break;
    }
  }
});

// ---------- keyboard ----------
function liveCols() { return [0, 1, 2, 3].filter(c => lv.cols[c].length).sort((a, b) => colX[a] - colX[b]); }
window.addEventListener('keydown', e => {
  if (document.getElementById('library') || document.getElementById('diag')) return; // dialogs handle their own keys
  const k = e.key;
  if (gate) {
    if (/^[0-9]$/.test(k) && gate.input.length < 3) gate.input += k;
    else if (k === 'Backspace' || k === 'c' || k === 'C') gate.input = '';
    else if (k === 'Enter') { if (parseInt(gate.input, 10) === gate.a + gate.b) { gate = null; setKid(false); } else { const n = gate.wrong + 1; newGate(); gate.wrong = n; announce('Not quite. Here is a new one.'); } }
    else if (k === 'Escape') gate = null;
    else return;
    e.preventDefault(); return;
  }
  if (coach) { if (k === 'Enter' || k === ' ' || k === 'Escape') { const c = coach.cards[coach.i]; markSeen(c.id); if (coach.i < coach.cards.length - 1) coach.i++; else coach = null; e.preventDefault(); } return; }
  if (state !== 'play') {
    if (k === 'Enter' && panelActions[0]) { panelActions[0](); e.preventDefault(); }
    else if (/^[1-3]$/.test(k) && panelActions[+k - 1]) { panelActions[+k - 1](); e.preventDefault(); }
    return;
  }
  kbUsed = true;
  const n = /^[1-9]$/.test(k) ? +k : 0;
  if (armed && n) {
    if (armed === 'home') { const sl = slots[n - 1]; if (sl && sl.sent < sl.total && !sl.leave) doSendHome(n - 1); }
    else { const c = liveCols()[n - 1]; if (c != null) {
      const col = lv.cols[c];
      if (armed === 'dig' && col[1] && !col[1].lock) doDigUp(col[1]);
      if (armed === 'key') { const t = col.find((x, i) => x.lock && !x.opening && i < 3); if (t) doMasterKey(t); }
    } }
    e.preventDefault(); return;
  }
  if (n >= 1 && n <= 4) {
    const c = liveCols()[n - 1]; const t = c != null && lv.cols[c][0];
    if (t && !t.lock) { if (accessible(t)) takeTile(t); else groupOf(t).forEach(shake); }
    else if (t && t.lock) keyHint = { key: t.lock, x: tilePos(t).x + TRAY.s / 2, y: TRAY.y + TRAY.s / 2, t: 0 };
  } else if (n >= 5 && n <= 8 && !kid) armPower(POWERS[n - 5].id);
  else if (k === 'Escape') armed = null;
  else if (k === 'r' || k === 'R') restartCurrent();
  else if (k === 'l' || k === 'L') openLibrary();
  else if (k === 's' || k === 'S') { fxOn = !fxOn; try { localStorage.setItem('crumbcrew.fx', fxOn ? '1' : '0'); } catch (err) { } announce(fxOn ? 'Sound on' : 'Sound off'); }
  else if (k === 'f' || k === 'F') { if (autoFast) { autoFast = false; speed = 1; } else speed = speed === 2 ? 1 : 2; announce(curSpeed() === 2 ? 'Double speed' : 'Normal speed'); }
  else if (k === 'k' || k === 'K') { if (kid) newGate(); else setKid(true); }
  else return;
  e.preventDefault();
});
// holding a number key lights up that column's blocks, like press-and-hold on a tile
window.addEventListener('keydown', e => { if (e.repeat && /^[1-4]$/.test(e.key) && state === 'play' && !armed && !preview) { const c = liveCols()[+e.key - 1]; if (c != null && lv.cols[c][0] && !lv.cols[c][0].lock) holdTile(lv.cols[c][0]); } });
window.addEventListener('keyup', e => { if (/^[1-4]$/.test(e.key)) releaseHold(); });

// ---------- grown-up exit: hold Kid mode with two fingers for 3 seconds ----------
const kidTouches = new Map(); let kidExitTimer = null;
function inKidButton(e) { const x = (e.clientX - ox) / scale, y = (e.clientY - oy) / scale; return x >= 62 && x <= 118 && y >= 8 && y <= 52; }
cv.addEventListener('pointerdown', e => {
  if (!kid || !inKidButton(e)) return;
  kidTouches.set(e.pointerId, true);
  if (kidTouches.size >= 2 && !kidExitTimer) kidExitTimer = setTimeout(() => { kidExitTimer = null; kidTouches.clear(); gate = null; setKid(false); announce('Kid mode off.'); }, 3000);
});
const kidLift = e => { kidTouches.delete(e.pointerId); if (kidTouches.size < 2 && kidExitTimer) { clearTimeout(kidExitTimer); kidExitTimer = null; } };
cv.addEventListener('pointerup', kidLift); cv.addEventListener('pointercancel', kidLift);

// ---------- dialogs: focus goes in, Tab stays in, Escape closes, focus comes back ----------
function makeDialog(d, label, onClose) {
  d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', label);
  const focusables = () => [...d.querySelectorAll('button, input, [tabindex="0"]')].filter(el => !el.disabled);
  d.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); cv.focus(); return; }
    if (e.key !== 'Tab') return;
    const f = focusables(); if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  });
  setTimeout(() => { const f = focusables(); if (f.length) f[0].focus(); }, 30);
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
bootLevel();
requestAnimationFrame(frame);

// test hook
window.__cc = { solveRelaxed, previewTile, holdTile, releaseHold, get preview() { return preview; }, openCamera, get cameraPending() { return cameraPending; }, photoToPicture, saveCustom, startCustom, customList, openStickers, get winInfo() { return winInfo; }, get starMap() { return starMap; }, persist, bootLevel, get attempt() { return attempt; }, setAssist, get holdColor() { return holdColor; }, armPower, doSendHome, doDigUp, doMasterKey, get armed() { return armed; }, get coins() { return coins; }, get coach() { return coach; }, get tut() { return tut; }, openLibrary, get replaying() { return replaying; }, canReach: c => !!findTarget(lv, c, claimed), setKid, newGate, get gate() { return gate; }, showUpdate: () => { updateReady = true; }, get lv() { return lv; }, get slots() { return slots; }, get state() { return state; }, get ants() { return ants; }, accessible, takeTile, startLevel, update, groupOf, freeSlots, setSpeed: s => { speed = s; } };
