// A fast stand-in for the real game, used to pick level layouts. Ants are instant: a crew digs the
// nearest block of its color it can reach, one per tick, exactly as the real crews choose targets.
// Loaded into the game page by tools/deals.js, so it can use buildLevel's output directly.
window.Sim = (() => {
  const INF = 30000;
  function load(lv) {
    const { W, H, EW, EH } = lv, ids = new Map(), N = W * H;
    const id = c => { if (!ids.has(c)) ids.set(c, ids.size); return ids.get(c); };
    const S = { W, H, EW, EH, cells: new Int16Array(N), hp: new Uint8Array(N), air: new Int16Array(EW * EH).fill(INF), fd: new Int16Array(N).fill(INF), keys: new Map(lv.keys), slots: [], left: 0 };
    for (let i = 0; i < N; i++) { S.cells[i] = lv.cells[i] === null ? -1 : id(lv.cells[i]); S.hp[i] = lv.hp.get(i) || 1; if (S.cells[i] >= 0) S.left += S.hp[i]; }
    S.cols = lv.cols.map(c => c.map(t => ({ color: t.lock ? -1 : id(t.color), n: t.total, gid: t.gid, lock: t.lock, col: t.col })));
    spread(S, lv.start, 0);
    return S;
  }
  function clone(s) {
    return { W: s.W, H: s.H, EW: s.EW, EH: s.EH, cells: s.cells.slice(), hp: s.hp.slice(), air: s.air.slice(), fd: s.fd.slice(), keys: new Map(s.keys), slots: s.slots.map(x => ({ ...x })), left: s.left, cols: s.cols.map(c => c.slice()) };
  }
  const q = [];
  // open air at e, d steps from the nest: pass the shorter distance on
  function spread(s, e0, d0) {
    q.length = 0; q.push(e0); s.air[e0] = d0;
    for (let h = 0; h < q.length; h++) {
      const e = q[h], d = s.air[e] + 1, x = e % s.EW, y = (e / s.EW) | 0;
      for (let k = 0; k < 4; k++) {
        const nx = x + (k === 0) - (k === 1), ny = y + (k === 2) - (k === 3);
        if (nx < 0 || ny < 0 || nx >= s.EW || ny >= s.EH) continue;
        if (nx > 0 && ny > 0 && nx <= s.W && ny <= s.H) { const i = (ny - 1) * s.W + nx - 1; if (s.cells[i] >= 0) { if (d < s.fd[i]) s.fd[i] = d; continue; } }
        const ne = ny * s.EW + nx;
        if (d < s.air[ne]) { s.air[ne] = d; q.push(ne); }
      }
    }
  }
  function dig(s, color) {
    const { cells, fd } = s; let best = -1, bd = INF;
    for (let i = 0; i < cells.length; i++) if (cells[i] === color && fd[i] < bd) { bd = fd[i]; best = i; }
    if (best < 0) return false;
    s.left--;
    if (--s.hp[best] > 0) return true;
    cells[best] = -1;
    spread(s, ((best / s.W | 0) + 1) * s.EW + best % s.W + 1, bd);
    if (s.keys.has(best)) { const k = s.keys.get(best); s.keys.delete(best); for (const c of s.cols) { const i = c.findIndex(t => t.lock === k); if (i >= 0) { c.splice(i, 1); break; } } }
    return true;
  }
  // every waiting crew sends one ant; false when nobody can move
  function tick(s) {
    let moved = false;
    for (const x of s.slots) if (x.n > 0 && dig(s, x.color)) { x.n--; moved = true; }
    if (moved) s.slots = s.slots.filter(x => x.n > 0 || (x.gid && s.slots.some(o => o !== x && o.gid === x.gid && o.n > 0)));
    return moved;
  }
  const group = (s, t) => t.gid ? s.cols.flat().filter(x => x.gid === t.gid) : [t];
  // groups that can be tapped right now, one entry per group
  function choices(s) {
    const out = [], free = 5 - s.slots.length;
    for (const col of s.cols) {
      const t = col[0]; if (!t || t.lock) continue;
      const g = group(s, t); if (g.length > free || out.some(o => o.includes(t))) continue;
      if (g.every(m => { const c = s.cols[m.col], i = c.indexOf(m); return i === 0 || (c[i - 1].gid && c[i - 1].gid === m.gid); })) out.push(g);
    }
    return out;
  }
  function take(s, g) { for (const m of g) { const c = s.cols[m.col]; c.splice(c.indexOf(m), 1); s.slots.push({ color: m.color, n: m.n, gid: m.gid }); } }
  const settle = s => { while (tick(s)); };
  const pick = (a, r) => a[Math.floor(r() * a.length)];

  // taps something at random about twice a second, without looking
  function masher(s0, r) {
    const s = clone(s0);
    for (;;) {
      const c = choices(s); if (c.length) take(s, pick(c, r));
      let moved = false; for (let i = 0; i < 6; i++) moved = tick(s) || moved;
      if (!s.left) return true;
      if (!moved && !choices(s).length) return false;
    }
  }
  // waits for things to settle, then takes whichever tile can do the most of its work right away
  function careful(s0, r) {
    const s = clone(s0);
    for (;;) {
      settle(s); if (!s.left) return true;
      const c = choices(s); if (!c.length) return false;
      let best = null, bs = -1;
      if (c.length > 1) for (const g of c) {
        let done = 0, all = 0; const seen = new Set();
        const p = { ...s, cells: s.cells.slice(), hp: s.hp.slice(), air: s.air.slice(), fd: s.fd.slice(), keys: new Map(), cols: [] };
        for (const m of g) { all += m.n; let k = 0; while (k < m.n && dig(p, m.color)) k++; done += k; }
        const v = done / all + r() * 0.12; if (v > bs) { bs = v; best = g; }
      } else best = c[0];
      take(s, best);
    }
  }
  // looks many moves ahead; returns the columns to tap, in order, or null if it finds no way through
  function planner(s0, width) {
    const first = clone(s0); first.plan = ''; let beam = [first];
    while (beam.length) {
      const next = new Map();
      for (const s of beam) for (const g of choices(s)) {
        const n = clone(s), col = g.find(m => s.cols[m.col][0] === m).col;
        take(n, g.map(m => m)); settle(n); n.plan = s.plan + col;
        if (!n.left) return n.plan;
        let owed = 0; for (const x of n.slots) owed += x.n;
        n.score = n.left + n.slots.length * n.slots.length * 14 + owed * 0.5;
        const key = n.cols.map(c => c.length).join() + '|' + n.slots.length;
        if (!next.has(key) || next.get(key).score > n.score) next.set(key, n);
      }
      beam = [...next.values()].sort((a, b) => a.score - b.score).slice(0, width);
    }
    return null;
  }
  return { load, masher, careful, planner };
})();
