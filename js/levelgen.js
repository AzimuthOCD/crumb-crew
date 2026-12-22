'use strict';
const GAME_FILES = ['js/deals.js', 'js/levelgen.js', 'js/state.js', 'js/render.js', 'js/screens.js', 'js/input.js'];
// PLAY ANTS!: send ant crews to haul a pixel picture away, one color at a time.
// Canvas setup, layout, pathfinding, puzzles, solvability check, and level building.
// Loaded in order after levels.js: levelgen, state, render, screens, input (they share one global scope).

const cv = document.getElementById('c');
let ctx = cv.getContext('2d'); // swapped briefly while the board layer is drawn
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
let tileId = 1, levelSeq = 0;
// Each level's layout number was picked by bots (tools/deals.js): every layout can be won with 5
// slots and no power-ups, and how forgiving it is follows the level's difficulty. 0 is the plain deal.
function dealSeed(L) {
  if (window.__deal != null) return window.__deal;
  const D = window.CC_DEALS;
  if (!D || window.CC_LEVELS.isOld(L)) return 0;
  return (window.__tier === 1 ? D.daily : D.levels)[L] || 0;
}
// after the last adult level the list starts over
const picIndex = L => kid ? L : L % window.CC_LEVELS.count('adult');
function buildLevel(at, pic) {
  const L = picIndex(at);
  let rnd = mulberry32(L * 7919 + 13 + (kid ? 777777 : 0));
  const a = pic || window.CC_LEVELS.makeLevel(L, rnd, kid ? 'kid' : 'adult');
  const W = a.W, H = a.H, EW = W + 2, EH = H + 2;
  const cs = BOARD.size / Math.max(EW, EH);
  const lv = {
    id: ++levelSeq, version: 0, kid,
    L: at, name: a.name, title: a.title, W, H, EW, EH, cs,
    bx: BOARD.x + (BOARD.size - EW * cs) / 2, by: BOARD.y + (BOARD.size - EH * cs) / 2,
    start: (EH - 1) * EW + (EW >> 1),
    pic: a.g, // the clean picture, shown whole again when you win
    cells: a.g.slice(), keys: new Map(), hp: new Map(), total: a.g.filter(c => c !== null).length
  };
  const easy = !!pic; // photo levels: no puzzles, no scramble, big tiles, can't be lost
  const df = kid || easy ? null : window.CC_LEVELS.difficulty(L);

  const deal = df ? dealSeed(L) : 0;
  if (deal) rnd = mulberry32(L * 7919 + 13 + deal * 104729);

  // Hard and Super hard puzzles: tunnels to buried keys, and trick blocks.
  const tunnels = df && df.tier >= 1 ? addPuzzles(lv, df, rnd) : [];
  const MINT = pic ? 20 : kid ? 6 : 8; // the smallest tile allowed
  lv.minTile = MINT;
  foldTinyColors(lv, MINT, new Set(tunnels.map(t => t.color).concat(lv.trickColor ? [lv.trickColor] : [])));
  if (lv.trickColor) lv.trickCount = lv.cells.filter(c => c === lv.trickColor).length;
  lv.total = lv.cells.filter(c => c !== null).length;
  lv.remaining = lv.total;

  // Peel the picture in a playable order to decide the tile sequence.
  const sim = { W, H, EW, EH, start: lv.start, cells: lv.cells.slice(), hp: new Map(lv.hp) };
  let minC = easy ? 60 : kid ? 10 : df.minC, maxC = easy ? 140 : kid ? Math.min(24, 14 + Math.floor(L / 8)) : df.maxC;
  // late Super hard with a small picture: smaller tiles, so there are still enough of them to jam you
  if (df && df.tier === 2 && L >= 100 && lv.total < 700) { minC = MINT + 1; maxC = Math.max(14, Math.round(lv.total / 24)); }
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
    const d = window.__disorder != null ? window.__disorder : df.disorder + 6 * (deal % 3); // layouts come in three degrees of shuffle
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
    // a plain shuffle: sorting by a random comparison comes out differently from one browser to the next
    const order = [0, 1, 2, 3];
    for (let k = 3; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)), t = order[k]; order[k] = order[j]; order[j] = t; }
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
