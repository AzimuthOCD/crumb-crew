'use strict';
// Level designs for Crumb Crew. Each design is a character grid plus palettes.
// '.' cells are filled by the level's background. Designs x palettes x backgrounds = 200 levels.

(function () {
  // ---------- painting helpers ----------
  function G(W, H, fn) {
    const g = Array.from({ length: H }, () => Array(W).fill('.'));
    const P = {
      W, H,
      set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) g[y][x] = c; },
      fill(pred, c) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (pred(x, y, g[y][x])) g[y][x] = c; },
      rect(x0, y0, w, h, c) { P.fill((x, y) => x >= x0 && x < x0 + w && y >= y0 && y < y0 + h, c); },
      circ(cx, cy, r, c) { P.fill((x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r, c); },
      ell(cx, cy, rx, ry, c) { P.fill((x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, c); },
      ring(cx, cy, r0, r1, c) { P.fill((x, y) => { const d = Math.hypot(x - cx, y - cy); return d >= r0 && d <= r1; }, c); },
      line(x0, y0, x1, y1, c, w) {
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
        for (let i = 0; i <= n; i++) {
          const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
          P.set(x, y, c);
          if (w) P.set(x + 1, y, c);
        }
      },
      pts(list, c) { for (const [x, y] of list) P.set(x, y, c); }
    };
    fn(P);
    return g.map(r => r.join(''));
  }
  function A(rows) {
    const W = Math.max(...rows.map(r => r.length));
    return rows.map(r => r.padEnd(W, '.'));
  }

  // ---------- backgrounds ----------
  const BG = {
    range: { name: 'Range day', fn: (x, y, W, H) => y < H * 0.68 ? '#8fd0f5' : '#5dbb4c' },
    sky: { name: 'Clear sky', fn: () => '#8fd0f5' },
    cream: { name: 'Paper', fn: () => '#f2e3c6' },
    night: { name: 'Night', fn: (x, y, W, H, r) => r() < 0.06 ? '#f4f1ea' : '#26306b' },
    desert: { name: 'Desert', fn: (x, y, W, H) => y < H * 0.3 ? '#f28c28' : y < H * 0.75 ? '#ffc970' : '#e3b96a' },
    camo: { name: 'Camo', fn: null },
    vmi: { name: 'Post colors', fn: (x, y, W, H) => { const t = Math.floor(x / Math.max(2, Math.round(W / 6))) % 3; return t === 0 ? '#ae122a' : t === 1 ? '#ffd21f' : '#f4f1ea'; } },
    red: { name: 'Keydet red', fn: () => '#ae122a' },
    sunset: { name: 'Sunset', fn: (x, y, W, H) => y < H * 0.35 ? '#8e5bd6' : y < H * 0.65 ? '#ff7eb6' : '#ffb26b' },
    teal: { name: 'Lagoon', fn: () => '#2bb3a3' },
    lair: { name: 'Secret lair', fn: (x, y) => ((x >> 1) + (y >> 1)) % 2 ? '#3a3244' : '#4b4160' },
    steel: { name: 'Steel', fn: (x, y) => (y % 4 === 0 ? '#7d868f' : '#a9b4c2') },
    dawn: { name: 'Dawn', fn: (x, y, W, H) => y < H * 0.5 ? '#ffd9a8' : '#ffb26b' },
    sea: { name: 'Open water', fn: (x, y, W, H) => y < H * 0.4 ? '#8fd0f5' : '#2f6fd0' },
    mint: { name: 'Calm', fn: () => '#bfe8d2' },
    lavender: { name: 'Soft', fn: () => '#cdb8f0' },
    none: { name: '', fn: () => '#f2e3c6' },
  };
  function camo(W, H, rnd) {
    const cols = ['#6b7a3a', '#a08a5a', '#4a3b2a'];
    const seeds = [];
    for (let i = 0; i < Math.ceil(W * H / 22); i++) seeds.push([rnd() * W, rnd() * H, Math.floor(rnd() * 3)]);
    return (x, y) => {
      let best = 1e9, c = 0;
      for (const [sx, sy, k] of seeds) { const d = (sx - x) ** 2 + ((sy - y) * 1.6) ** 2; if (d < best) { best = d; c = k; } }
      return cols[c];
    };
  }

  // ---------- designs ----------
  const D = [];

  // Glock-style striker pistol, muzzle right.
  D.push({
    name: 'Glock 19',
    rows: A([
      '........................',
      '...K................K...',
      '..SSSSSSSSSSSSSSSSSSSS..',
      '..SdSdSdSSSPPPPSSSSSSS..',
      '..SdSdSdSSSSSSSSSSSSSSb.',
      '..SSSSSSSSSSSSSSSSSSSS..',
      '...FFFFFFFFFFFFFFFFFFF..',
      '..GGGGGGGFFFF.T....FFF..',
      '..GgGgGgGGFF..T....FF...',
      '..GGGGGGGG.FFFFFFFFF....',
      '.GgGgGgGG...............',
      '.GGGGGGGG...............',
      '.GgGgGgGG...............',
      'GGGGGGGG................',
      'GgGgGgGG................',
      'GGGGGGGG................',
      'MMMMMMMM................',
      '........................',
    ]),
    pals: [
      { label: 'Black', S: '#5d6573', d: '#2b2d31', P: '#2b2d31', b: '#2b2d31', T: '#2b2d31', K: '#f4f1ea', F: '#2b2d31', G: '#2b2d31', g: '#2b2d31', M: '#2b2d31' },
      { label: 'FDE', S: '#6c7480', d: '#2b2d31', P: '#2b2d31', b: '#2b2d31', T: '#2b2d31', K: '#f4f1ea', F: '#c8a875', G: '#c8a875', g: '#9c7f52', M: '#c8a875' },
      { label: 'OD green', S: '#6c7480', d: '#2b2d31', P: '#2b2d31', b: '#2b2d31', T: '#2b2d31', K: '#22c77a', F: '#6b7a3a', G: '#6b7a3a', g: '#4c5728', M: '#6b7a3a' },
      { label: 'Two-tone', S: '#b9c0c8', d: '#6c737c', P: '#2b2d31', b: '#2b2d31', T: '#2b2d31', K: '#ffb000', F: '#2b2d31', G: '#2b2d31', g: '#2b2d31', M: '#2b2d31' },
    ],
    bgs: ['range', 'cream', 'desert', 'sky', 'vmi'],
  });

  // Stealth Arms Platypus: 1911-style frame under a Glock-pattern slide.
  D.push({
    name: 'Stealth Arms Platypus',
    rows: A([
      '........................',
      '...K................K...',
      '..SSSSSSSSSSSSSSSSSSSS..',
      '..SdSdSdSSSPPPPSSSSSSS..',
      '..SdSdSdSSSSSSSSSSSSSSb.',
      '..SSSSSSSSSSSSSSSSSSSS..',
      '.FFFFFFFFFFFFFFFFFFFFF..',
      'FFFFFFFFFFFFF.T....FFF..',
      '..FWWWWWFFF...T....FF...',
      '..FWwWwWFF.FFFFFFFFF....',
      '..FWWWWWF...............',
      '..FWwWwWF...............',
      '..FWWWWWF...............',
      '..FWwWwWF...............',
      '..FWWWWWF...............',
      '..FFFFFFF...............',
      '.MMMMMMMMM..............',
      '........................',
    ]),
    pals: [
      { label: 'Bronze', S: '#6c7480', d: '#2b2d31', P: '#2b2d31', b: '#2b2d31', T: '#2b2d31', K: '#f4f1ea', F: '#b5793a', M: '#b5793a', W: '#2b2d31', w: '#2b2d31' },
      { label: 'Black', S: '#5d6573', d: '#2b2d31', P: '#2b2d31', b: '#2b2d31', T: '#2b2d31', K: '#f4f1ea', F: '#2b2d31', M: '#2b2d31', W: '#8a5a3b', w: '#5c3520' },
      { label: 'Cobalt', S: '#6c7480', d: '#2b2d31', P: '#2b2d31', b: '#2b2d31', T: '#2b2d31', K: '#f4f1ea', F: '#2f6fd0', M: '#2f6fd0', W: '#2b2d31', w: '#2b2d31' },
      { label: 'Red', S: '#6c7480', d: '#2b2d31', P: '#2b2d31', b: '#2b2d31', T: '#2b2d31', K: '#f4f1ea', F: '#c8202f', M: '#c8202f', W: '#2b2d31', w: '#2b2d31' },
      { label: 'Teal', S: '#6c7480', d: '#2b2d31', P: '#2b2d31', b: '#2b2d31', T: '#2b2d31', K: '#ff9f1c', F: '#1fb5a8', M: '#1fb5a8', W: '#7a4a2a', w: '#3a2316' },
    ],
    bgs: ['cream', 'range', 'steel', 'desert', 'lair'],
  });

  // Agent platypus portrait.
  D.push({
    name: 'Agent Platypus',
    rows: G(20, 20, P => {
      P.rect(6, 1, 8, 4, 'H'); P.pts([[9, 1], [10, 1]], '.');
      P.rect(6, 4, 8, 1, 'h');
      P.rect(3, 5, 14, 1, 'H');
      P.fill((x, y) => y >= 6 && y <= 15 && ((x - 9.5) / 6.6) ** 2 + ((y - 10.5) / 5.2) ** 2 <= 1, 'T');
      P.rect(5, 15, 10, 5, 'T');
      P.rect(5, 8, 3, 2, 'W'); P.rect(12, 8, 3, 2, 'W');
      P.pts([[7, 9], [14, 9]], 'K');
      P.rect(5, 8, 3, 1, 'T'); P.rect(12, 8, 3, 1, 'T');
      P.ell(9.5, 12.8, 6.6, 1.7, 'B');
      P.pts([[8, 12], [11, 12]], 'K');
      P.rect(8, 17, 4, 1, 'B');
    }),
    pals: [
      { label: '', H: '#7a4a2a', h: '#2b2d31', T: '#1fb5a8', W: '#f4f1ea', K: '#2b2d31', B: '#ff9f1c' },
      { label: 'Undercover', H: '#5d6573', h: '#ae122a', T: '#1fb5a8', W: '#f4f1ea', K: '#2b2d31', B: '#ff9f1c' },
      { label: 'Night ops', H: '#2b2d31', h: '#ffd21f', T: '#178f86', W: '#f4f1ea', K: '#2b2d31', B: '#ff9f1c' },
    ],
    bgs: ['lair', 'teal', 'sunset', 'night', 'cream'],
  });

  D.push({
    name: 'Bullseye',
    rows: G(20, 20, P => {
      P.fill((x, y) => { const d = Math.hypot(x - 9.5, y - 9.5); return d < 9.7; }, 'A');
      P.fill((x, y) => Math.hypot(x - 9.5, y - 9.5) < 7.7, 'B');
      P.fill((x, y) => Math.hypot(x - 9.5, y - 9.5) < 5.7, 'A');
      P.fill((x, y) => Math.hypot(x - 9.5, y - 9.5) < 3.7, 'B');
      P.fill((x, y) => Math.hypot(x - 9.5, y - 9.5) < 1.8, 'C');
    }),
    pals: [
      { label: 'Classic', A: '#f4f1ea', B: '#2b2d31', C: '#e5484d' },
      { label: 'Red', A: '#f4f1ea', B: '#e5484d', C: '#ffd23f' },
      { label: 'Blue', A: '#ffd23f', B: '#2f6fd0', C: '#e5484d' },
    ],
    bgs: ['range', 'steel', 'cream', 'camo', 'desert'],
  });

  // VMI letters.
  (() => {
    const V = ['Y...Y', 'Y...Y', 'Y...Y', 'Y...Y', '.Y.Y.', '.Y.Y.', '..Y..'];
    const M = ['Y...Y', 'YY.YY', 'Y.Y.Y', 'Y...Y', 'Y...Y', 'Y...Y', 'Y...Y'];
    const I = ['YYY', '.Y.', '.Y.', '.Y.', '.Y.', '.Y.', 'YYY'];
    D.push({
      name: 'VMI',
      rows: G(21, 11, P => {
        const put = (L, ox) => L.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'Y') P.set(ox + x, 2 + y, 'W'); }));
        put(V, 2); put(M, 8); put(I, 14);
      }),
      pals: [
        { label: 'Red & gold', W: '#ffd21f', S: '#f4f1ea' },
        { label: 'White', W: '#f4f1ea', S: '#ffd21f' },
        { label: 'Gold', W: '#ffd21f', S: '#2b2d31' },
      ],
      bgs: ['red', 'night', 'red', 'steel', 'red'],
    });
  })();

  D.push({
    name: 'Brain',
    rows: G(20, 18, P => {
      P.ell(9.5, 8, 9, 6.8, 'B');
      P.fill((x, y, c) => c === 'B' && Math.abs(Math.sin(x * 0.95) + Math.cos(y * 1.15)) < 0.32, 'f');
      P.fill((x, y, c) => c === 'B' && (x === 9 || x === 10) && y >= 2 && y <= 12, 'f');
      P.rect(9, 14, 3, 3, 's');
    }),
    pals: [
      { label: '', B: '#ff8fb1', f: '#d9668a', s: '#d9668a' },
      { label: 'Calm', B: '#8fd0f5', f: '#2f6fd0', s: '#2f6fd0' },
      { label: 'Bright', B: '#ffd23f', f: '#f28c28', s: '#f28c28' },
    ],
    bgs: ['mint', 'lavender', 'cream', 'teal', 'sunset'],
  });

  D.push({
    name: 'Revolver',
    rows: A([
      '....................',
      '....H...............',
      '...HFFFFFFFFFFFFFFK.',
      '...FFCCCCFBBBBBBBBB.',
      '...FFCcCCFBBBBBBBBB.',
      '...FFCCCCFFFFF......',
      '...FFFFFFF.T.F......',
      '..GGGFF...TT.F......',
      '.GGGGG.FFFFFF.......',
      '.GgGG...............',
      'GGGG................',
      'GgGG................',
      'GGG.................',
      '....................',
    ]),
    pals: [
      { label: 'Stainless', F: '#a9b4c2', B: '#7d868f', C: '#c9ced4', c: '#2b2d31', H: '#2b2d31', T: '#2b2d31', K: '#2b2d31', G: '#8a5a3b', g: '#5c3520' },
      { label: 'Blued', F: '#2c3a55', B: '#1d2638', C: '#4a5a7a', c: '#2b2d31', H: '#2b2d31', T: '#2b2d31', K: '#2b2d31', G: '#8a5a3b', g: '#5c3520' },
      { label: 'Nickel', F: '#dfe3e8', B: '#b9c0c8', C: '#f4f1ea', c: '#2b2d31', H: '#2b2d31', T: '#2b2d31', K: '#2b2d31', G: '#f4f1ea', g: '#c9ced4' },
    ],
    bgs: ['desert', 'cream', 'red', 'sunset', 'range'],
  });

  D.push({
    name: 'Shako',
    rows: G(16, 20, P => {
      P.circ(7.5, 2, 2.3, 'P');
      P.rect(4, 4, 8, 11, 'S');
      P.rect(4, 4, 8, 1, 'g');
      P.fill((x, y) => Math.abs(x - 7.5) + Math.abs(y - 9) <= 2.6, 'g');
      P.set(7, 9, 'S'); P.set(8, 9, 'S');
      P.rect(4, 13, 8, 1, 'g');
      P.rect(3, 15, 10, 1, 'K'); P.rect(2, 16, 8, 1, 'K');
    }),
    pals: [
      { label: 'Full dress', P: '#f4f1ea', S: '#5d6573', g: '#ffd21f', K: '#2b2d31' },
      { label: 'Red plume', P: '#ae122a', S: '#5d6573', g: '#ffd21f', K: '#2b2d31' },
      { label: 'Black plume', P: '#2b2d31', S: '#5d6573', g: '#ffd21f', K: '#2b2d31' },
    ],
    bgs: ['red', 'cream', 'vmi', 'sky', 'steel'],
  });

  D.push({
    name: 'Heart',
    rows: G(20, 18, P => {
      P.circ(6, 6, 4.4, 'H'); P.circ(13, 6, 4.4, 'H');
      P.fill((x, y) => y >= 6 && y <= 16 && Math.abs(x - 9.5) <= (16.2 - y) * 0.95, 'H');
      P.pts([[4, 4], [5, 4], [4, 5], [3, 6]], 'h');
    }),
    pals: [
      { label: '', H: '#e5484d', h: '#ff9aa0' },
      { label: 'Gold', H: '#ffb000', h: '#ffe08a' },
      { label: 'Purple', H: '#8e5bd6', h: '#cdb8f0' },
    ],
    bgs: ['cream', 'mint', 'lavender', 'night', 'dawn'],
  });

  D.push({
    name: 'AR-15',
    rows: A([
      '............................',
      '...........OOOO.............',
      '............OO........K.....',
      'SSSS...RRRRRRRRHHHHHHHHK....',
      'SSSSSSSRRRRRRRRHhHhHhHHBBBBB',
      'SSSSSSSRRRRRRRRHHHHHHHH.....',
      'SSSS....RRRRRRR.............',
      'SSS.....GG.T.MMM............',
      '.......GG..RRMMM............',
      '.......GG.....MMM...........',
      '......GG.......MMM..........',
      '................MM..........',
    ]),
    pals: [
      { label: 'Black', S: '#2b2d31', R: '#8b939c', H: '#2b2d31', h: '#2b2d31', O: '#2b2d31', K: '#2b2d31', B: '#2b2d31', G: '#2b2d31', T: '#2b2d31', M: '#8b939c' },
      { label: 'FDE', S: '#c8a875', R: '#6c7480', H: '#c8a875', h: '#9c7f52', O: '#2b2d31', K: '#2b2d31', B: '#2b2d31', G: '#c8a875', T: '#2b2d31', M: '#c8a875' },
      { label: 'OD green', S: '#6b7a3a', R: '#6c7480', H: '#6b7a3a', h: '#4c5728', O: '#2b2d31', K: '#2b2d31', B: '#2b2d31', G: '#6b7a3a', T: '#2b2d31', M: '#6c7480' },
    ],
    bgs: ['range', 'desert', 'cream', 'sky', 'dawn'],
  });

  D.push({
    name: 'Semicolon',
    rows: G(14, 20, P => {
      P.rect(5, 3, 4, 4, 'S');
      P.rect(5, 10, 4, 4, 'S');
      P.pts([[7, 14], [8, 14], [7, 15], [6, 16], [5, 17]], 'S');
      P.pts([[6, 4], [6, 11]], 'h');
    }),
    pals: [
      { label: '', S: '#3a3244', h: '#7d6b90' },
      { label: 'Purple', S: '#8e5bd6', h: '#cdb8f0' },
      { label: 'Blue', S: '#2f6fd0', h: '#8fd0f5' },
    ],
    bgs: ['cream', 'mint', 'dawn', 'lavender', 'sky'],
  });

  D.push({
    name: 'Shotgun shells',
    rows: G(20, 20, P => {
      for (const x0 of [2, 8, 14]) {
        P.rect(x0, 3, 4, 11, 'R');
        P.rect(x0, 3, 4, 1, 'r');
        P.rect(x0 + 1, 5, 1, 8, 'h');
        P.rect(x0, 14, 4, 3, 'B');
        P.rect(x0 - 0, 17, 4, 1, 'b');
      }
    }),
    pals: [
      { label: 'Red', R: '#c8202f', r: '#8e1520', h: '#e8505c', B: '#d9a93f', b: '#a87a22' },
      { label: 'Green', R: '#2e8b3e', r: '#1f5e2a', h: '#5dbb4c', B: '#d9a93f', b: '#a87a22' },
      { label: 'Blue', R: '#2f6fd0', r: '#1f4a8e', h: '#7cc8f0', B: '#d9a93f', b: '#a87a22' },
    ],
    bgs: ['cream', 'camo', 'steel', 'range', 'desert'],
  });

  D.push({
    name: 'Compass rose',
    rows: G(20, 20, P => {
      P.fill((x, y) => Math.hypot(x - 9.5, y - 9.5) <= 9.6, 'C');
      P.fill((x, y) => Math.hypot(x - 9.5, y - 9.5) <= 8.4, 'c');
      P.fill((x, y) => y >= 1 && y <= 9.5 && Math.abs(x - 9.5) <= (y - 1) * 0.28, 'N');
      P.fill((x, y) => y >= 9.5 && y <= 18 && Math.abs(x - 9.5) <= (18 - y) * 0.28, 'P');
      P.fill((x, y) => x >= 1 && x <= 18 && Math.abs(y - 9.5) <= (9.5 - Math.abs(x - 9.5)) * 0.28 && Math.abs(x - 9.5) > 1, 'P');
      P.rect(9, 9, 2, 2, 'C');
    }),
    pals: [
      { label: 'Azimuth', C: '#d9a93f', c: '#f2e3c6', N: '#e5484d', P: '#3a3244' },
      { label: 'Brass', C: '#a87a22', c: '#f4f1ea', N: '#c8202f', P: '#26306b' },
      { label: 'Night nav', C: '#c9ced4', c: '#1d2638', N: '#ff3b5c', P: '#ffd21f' },
    ],
    bgs: ['sea', 'cream', 'night', 'teal', 'steel'],
  });

  D.push({
    name: 'Silhouette target',
    rows: G(20, 20, P => {
      P.rect(1, 0, 18, 20, 'P');
      P.circ(9.5, 4.5, 2.9, 'S');
      P.rect(8, 7, 4, 2, 'S');
      P.fill((x, y) => y >= 9 && y <= 19 && Math.abs(x - 9.5) <= 6 + (y - 9) * 0.15, 'S');
      P.fill((x, y, c) => c === 'S' && (() => { const d = Math.hypot(x - 9.5, y - 13); return (d >= 2.2 && d < 3.1) || (d >= 4.6 && d < 5.4); })(), 'W');
      P.set(9.5, 13, 'W'); P.set(10, 13, 'W');
    }),
    pals: [
      { label: 'Blue', P: '#efe6cf', S: '#1f2d55', W: '#f4f1ea' },
      { label: 'Black', P: '#efe6cf', S: '#2b2d31', W: '#ffd23f' },
      { label: 'Green', P: '#f4f1ea', S: '#2e6b3e', W: '#ffd23f' },
    ],
    bgs: ['range', 'steel', 'camo', 'sky', 'desert'],
  });

  D.push({
    name: 'Agent platypus at sea',
    rows: G(24, 14, P => {
      P.ell(3, 7.5, 3.2, 2.1, 'p');
      P.ell(12, 7, 7.2, 3.2, 'P');
      P.ell(21, 7, 2.7, 1.4, 'B');
      P.set(18, 6, 'K');
      P.pts([[9, 10], [10, 10], [15, 10], [16, 10]], 'B');
      P.rect(15, 2, 4, 2, 'H'); P.rect(14, 4, 6, 1, 'H');
    }),
    pals: [
      { label: '', P: '#1fb5a8', p: '#16897f', B: '#ff9f1c', K: '#2b2d31', H: '#7a4a2a' },
      { label: 'Wild', P: '#8a5a3b', p: '#5c3a22', B: '#3a3244', K: '#2b2d31', H: '#8a5a3b' },
    ],
    bgs: ['sea', 'teal', 'night', 'sunset', 'sky'],
  });

  D.push({
    name: 'Ammo can',
    rows: G(24, 16, P => {
      P.rect(2, 4, 20, 11, 'O');
      P.rect(1, 3, 22, 2, 'o');
      P.rect(9, 1, 6, 1, 'K'); P.pts([[9, 2], [14, 2]], 'K');
      P.rect(1, 5, 1, 3, 'K');
      P.rect(5, 8, 8, 1, 'Y'); P.rect(5, 10, 12, 1, 'Y'); P.rect(5, 12, 6, 1, 'Y');
    }),
    pals: [
      { label: 'OD', O: '#5b6a32', o: '#454f25', K: '#2b2d31', Y: '#ffd23f' },
      { label: 'Tan', O: '#c8a875', o: '#9c7f52', K: '#2b2d31', Y: '#2b2d31' },
      { label: 'Steel', O: '#7d868f', o: '#5d6573', K: '#2b2d31', Y: '#f4f1ea' },
    ],
    bgs: ['camo', 'cream', 'desert', 'steel', 'range'],
  });

  D.push({
    name: 'Green ribbon',
    rows: A([
      '......GGGGGGGG......',
      '.....GGGGGGGGGG.....',
      '....GGG......GGG....',
      '....GG........GG....',
      '....GG........GG....',
      '....GGG......GGG....',
      '.....GGG....GGG.....',
      '......GGG..GGG......',
      '.......GGGGGG.......',
      '........gggg........',
      '.......gggGGG.......',
      '......ggg..GGG......',
      '.....ggg....GGG.....',
      '....ggg......GGG....',
      '...ggg........GGG...',
      '..ggg..........GGG..',
      '.ggg............GGG.',
      '.gg..............GG.',
      '....................',
    ]),
    pals: [
      { label: 'Mental health', G: '#22b24c', g: '#178a3a' },
      { label: 'Lime', G: '#8bd346', g: '#5c9e24' },
    ],
    bgs: ['cream', 'mint', 'dawn', 'lavender', 'sky'],
  });

  D.push({
    name: 'Crossed sabres',
    rows: G(20, 20, P => {
      P.line(4, 15, 17, 2, 'B', true);
      P.line(15, 15, 2, 2, 'B', true);
      P.line(1, 18, 3, 16, 'H', true);
      P.line(18, 18, 16, 16, 'H', true);
      P.line(2, 14, 6, 18, 'g');
      P.line(13, 18, 17, 14, 'g');
    }),
    pals: [
      { label: '', B: '#c9ced4', H: '#2b2d31', g: '#ffd21f' },
      { label: 'Gilded', B: '#f4f1ea', H: '#ae122a', g: '#ffd21f' },
    ],
    bgs: ['red', 'night', 'vmi', 'steel', 'cream'],
  });

  D.push({
    name: 'Cartridges',
    rows: G(20, 20, P => {
      for (const x0 of [2, 7, 12, 17]) {
        P.rect(x0, 9, 3, 8, 'B');
        P.rect(x0, 16, 3, 1, 'b');
        P.rect(x0, 10, 1, 6, 'h');
        P.rect(x0, 6, 3, 3, 'C');
        P.set(x0 + 1, 5, 'C');
      }
    }),
    pals: [
      { label: '9mm', B: '#d9a93f', b: '#a87a22', h: '#f0cf72', C: '#c26b3a' },
      { label: 'Nickel', B: '#c9ced4', b: '#8b939c', h: '#f4f1ea', C: '#c26b3a' },
      { label: 'Steel case', B: '#5b6a32', b: '#3b4520', h: '#7d8c48', C: '#c26b3a' },
    ],
    bgs: ['cream', 'steel', 'camo', 'red', 'desert'],
  });

  D.push({
    name: 'Better days',
    rows: G(20, 20, P => {
      P.fill((x, y) => y <= 13 && Math.hypot(x - 9.5, y - 13) <= 6.2, 'S');
      for (let k = 0; k < 7; k++) {
        const a = Math.PI + (k + 0.5) * Math.PI / 7;
        P.line(9.5 + Math.cos(a) * 7.5, 13 + Math.sin(a) * 7.5, 9.5 + Math.cos(a) * 9.2, 13 + Math.sin(a) * 9.2, 'r');
      }
      P.rect(0, 14, 20, 6, 'G');
      P.fill((x, y) => y === 14 && x % 5 === 2, 'g');
    }),
    pals: [
      { label: 'Sunrise', S: '#ffd23f', r: '#f28c28', G: '#5dbb4c', g: '#2e9e5b' },
      { label: 'Golden hour', S: '#ffb000', r: '#e5484d', G: '#8a5a3b', g: '#5c3a22' },
    ],
    bgs: ['dawn', 'sky', 'sunset', 'lavender', 'mint'],
  });

  D.push({
    name: 'Glock magazine',
    rows: G(14, 22, P => {
      P.rect(4, 1, 7, 18, 'M');
      P.rect(5, 0, 3, 1, 'C'); P.rect(4, 0, 1, 1, 'C');
      for (const y of [5, 8, 11, 14]) P.set(9, y, 'h');
      P.rect(3, 19, 9, 2, 'b');
    }),
    pals: [
      { label: '', M: '#2b2d31', C: '#d9a93f', h: '#f4f1ea', b: '#2b2d31' },
      { label: 'Red base', M: '#2b2d31', C: '#d9a93f', h: '#f4f1ea', b: '#e5484d' },
      { label: 'Blue base', M: '#2b2d31', C: '#d9a93f', h: '#f4f1ea', b: '#2f6fd0' },
    ],
    bgs: ['cream', 'range', 'desert', 'sky', 'steel'],
  });

  D.push({
    name: 'Barracks',
    rows: G(24, 16, P => {
      P.rect(1, 5, 22, 11, 'Y');
      P.fill((x, y) => y === 4 && x >= 1 && x <= 22 && x % 2 === 1, 'Y');
      P.rect(1, 2, 4, 3, 'Y'); P.rect(19, 2, 4, 3, 'Y'); P.rect(9, 1, 6, 4, 'Y');
      P.fill((x, y) => y === 1 && ((x >= 1 && x <= 4) || (x >= 19 && x <= 22)) && x % 2 === 1, 'Y');
      P.fill((x, y) => y === 0 && x >= 9 && x <= 14 && x % 2 === 1, 'Y');
      P.rect(10, 11, 4, 5, 'K'); P.pts([[11, 10], [12, 10]], 'K');
      for (const x of [3, 6, 17, 20]) { P.rect(x, 7, 1, 2, 'K'); P.rect(x, 11, 1, 2, 'K'); }
      P.rect(11, 2, 2, 2, 'K');
    }),
    pals: [
      { label: '', Y: '#e8d6a0', K: '#3a3244' },
      { label: 'Stone', Y: '#c9ced4', K: '#3a3244' },
    ],
    bgs: ['sky', 'dawn', 'night', 'sunset', 'vmi'],
  });

  D.push({
    name: 'Ear protection',
    rows: G(20, 20, P => {
      P.fill((x, y) => y <= 10 && (() => { const d = Math.hypot(x - 9.5, y - 10); return d >= 7.6 && d <= 9.1; })(), 'B');
      P.rect(1, 9, 4, 9, 'C'); P.rect(15, 9, 4, 9, 'C');
      P.pts([[1, 9], [4, 9], [1, 17], [4, 17], [15, 9], [18, 9], [15, 17], [18, 17]], '.');
      P.rect(5, 10, 1, 7, 'p'); P.rect(14, 10, 1, 7, 'p');
    }),
    pals: [
      { label: 'Green', B: '#2b2d31', C: '#2e9e5b', p: '#2b2d31' },
      { label: 'Orange', B: '#2b2d31', C: '#ff7a1a', p: '#2b2d31' },
      { label: 'Yellow', B: '#2b2d31', C: '#ffd23f', p: '#2b2d31' },
    ],
    bgs: ['cream', 'range', 'steel', 'camo', 'sky'],
  });

  D.push({
    name: 'Growth',
    rows: G(20, 20, P => {
      P.line(9.5, 13, 9.5, 4, 'g');
      P.ell(6, 8, 3.2, 1.5, 'L'); P.ell(13, 6, 3.2, 1.5, 'L'); P.ell(6.5, 4, 2.6, 1.3, 'L'); P.ell(13, 10, 3, 1.4, 'L');
      P.fill((x, y) => y >= 13 && y <= 19 && Math.abs(x - 9.5) <= 4.6 - (y - 13) * 0.25, 'T');
      P.rect(4, 13, 12, 2, 't');
    }),
    pals: [
      { label: '', g: '#2e9e5b', L: '#5dbb4c', T: '#c4643a', t: '#9c4a28' },
      { label: 'Spring', g: '#2e9e5b', L: '#8bd346', T: '#2f6fd0', t: '#1f4a8e' },
    ],
    bgs: ['cream', 'mint', 'sky', 'dawn', 'lavender'],
  });

  D.push({
    name: 'Fedora',
    rows: G(20, 14, P => {
      P.ell(9.5, 10, 9.6, 1.7, 'H');
      P.rect(5, 3, 10, 7, 'H');
      P.pts([[9, 3], [10, 3], [5, 3], [14, 3]], '.');
      P.rect(5, 8, 10, 1, 'h');
    }),
    pals: [
      { label: 'Agent issue', H: '#7a4a2a', h: '#2b2d31' },
      { label: 'Grey', H: '#5d6573', h: '#ae122a' },
      { label: 'Black', H: '#2b2d31', h: '#ffd21f' },
    ],
    bgs: ['teal', 'lair', 'cream', 'night', 'sunset'],
  });

  D.push({
    name: 'Steel gong',
    rows: G(20, 20, P => {
      P.rect(2, 3, 16, 1, 'F');
      P.rect(2, 3, 1, 17, 'F'); P.rect(17, 3, 1, 17, 'F');
      P.rect(9, 4, 2, 2, 'c');
      P.circ(9.5, 11.5, 5.6, 'P');
      P.pts([[8, 10], [11, 12], [10, 14], [7, 12], [12, 9]], 'g');
    }),
    pals: [
      { label: 'Orange', F: '#5d6573', c: '#a9b4c2', P: '#f28c28', g: '#c9ced4' },
      { label: 'White', F: '#5d6573', c: '#a9b4c2', P: '#f4f1ea', g: '#7d868f' },
      { label: 'Red', F: '#5d6573', c: '#a9b4c2', P: '#e5484d', g: '#c9ced4' },
    ],
    bgs: ['range', 'desert', 'sky', 'dawn', 'camo'],
  });

  D.push({
    name: 'Lighthouse',
    rows: G(20, 20, P => {
      P.fill((x, y) => y >= 6 && y <= 17 && Math.abs(x - 9.5) <= 2 + (y - 6) * 0.17, 'R');
      P.fill((x, y, c) => c === 'R' && Math.floor((y - 6) / 3) % 2 === 1, 'W');
      P.rect(8, 3, 4, 3, 'Y');
      P.rect(7, 2, 6, 1, 'K'); P.rect(8, 1, 4, 1, 'K'); P.rect(7, 6, 6, 1, 'K');
      P.fill((x, y) => x < 8 && Math.abs(y - 4) <= (8 - x) * 0.22, 'y');
      P.fill((x, y) => x > 11 && Math.abs(y - 4) <= (x - 11) * 0.22, 'y');
      P.rect(3, 18, 14, 2, 'g');
    }),
    pals: [
      { label: '', R: '#e5484d', W: '#f4f1ea', Y: '#ffd23f', y: '#fff2a8', K: '#3a3244', g: '#7d868f' },
      { label: 'Harbor', R: '#2f6fd0', W: '#f4f1ea', Y: '#ffd23f', y: '#fff2a8', K: '#3a3244', g: '#5b6a32' },
    ],
    bgs: ['night', 'sunset', 'sea', 'lair', 'dawn'],
  });

  D.push({
    name: 'Red dot',
    rows: G(22, 14, P => {
      P.rect(3, 10, 16, 2, 'M');
      P.rect(4, 3, 13, 7, 'H');
      P.rect(6, 4, 8, 5, 'L');
      P.set(10, 6, 'R');
      P.rect(17, 5, 2, 3, 'H'); P.rect(8, 2, 3, 1, 'H');
    }),
    pals: [
      { label: 'Red', H: '#2b2d31', M: '#8b939c', L: '#8fd3f4', R: '#ff2a2a' },
      { label: 'Green', H: '#2b2d31', M: '#8b939c', L: '#8fd3f4', R: '#22c77a' },
      { label: 'FDE', H: '#c8a875', M: '#8b939c', L: '#8fd3f4', R: '#ff2a2a' },
    ],
    bgs: ['cream', 'range', 'desert', 'steel', 'sky'],
  });

  D.push({
    name: 'Moe the Kangaroo',
    rows: G(20, 20, P => {
      P.ell(9, 12, 4.2, 5.2, 'K');
      P.ell(13, 5, 2.6, 2, 'K');
      P.line(11, 9, 12, 6, 'K', true);
      P.pts([[12, 2], [12, 1], [14, 2], [14, 1]], 'K');
      P.pts([[15, 5], [16, 5], [16, 6]], 'K');
      P.line(6, 15, 1, 19, 'K', true);
      P.rect(9, 17, 7, 2, 'K');
      P.pts([[14, 5]], 'e');
      P.rect(14, 9, 2, 2, 'R');
    }),
    pals: [
      { label: '', K: '#b0702f', e: '#2b2d31', R: '#ae122a' },
      { label: 'Gold', K: '#d9a93f', e: '#2b2d31', R: '#ae122a' },
    ],
    bgs: ['vmi', 'sky', 'red', 'dawn', 'cream'],
  });

  D.push({
    name: 'Old Glory',
    rows: G(24, 13, P => {
      P.fill((x, y) => true, 'R');
      P.fill((x, y) => y % 2 === 1, 'W');
      P.rect(0, 0, 10, 7, 'B');
      P.fill((x, y) => x < 10 && y < 7 && x % 2 === 1 && y % 2 === 1, 'S');
    }),
    pals: [
      { label: '', R: '#c8202f', W: '#f4f1ea', B: '#26306b', S: '#f4f1ea' },
      { label: 'Subdued', R: '#55602f', W: '#a08a5a', B: '#5d6573', S: '#a08a5a' },
      { label: 'Thin blue line', R: '#2b2d31', W: '#5d6573', B: '#2b2d31', S: '#5d6573' },
    ],
    bgs: ['none'],
  });

  D.push({
    name: 'Class ring',
    rows: G(20, 20, P => {
      P.ring(9.5, 12.5, 4.6, 6.8, 'G');
      P.fill((x, y, c) => c === 'G' && x > 10, 'g');
      P.ring(9.5, 5, 2.4, 3.6, 'G');
      P.ell(9.5, 5, 2.6, 2.3, 'S');
    }),
    pals: [
      { label: '', G: '#ffd21f', g: '#c99a12', S: '#ae122a' },
      { label: 'Silver', G: '#dfe3e8', g: '#a9b4c2', S: '#2f6fd0' },
    ],
    bgs: ['red', 'night', 'cream', 'steel', 'lavender'],
  });

  D.push({
    name: 'Azimuth peaks',
    rows: G(22, 16, P => {
      P.fill((x, y) => y >= 5 + Math.abs(x - 15), 'm');
      P.fill((x, y) => y >= 3 + Math.abs(x - 7) * 1.1, 'M');
      P.fill((x, y, c) => c === 'M' && y <= 5, 'S');
      P.fill((x, y, c) => c === 'm' && y <= 7, 'S');
      P.rect(0, 14, 22, 2, 'G');
      P.pts([[19, 1], [19, 2], [18, 2], [20, 2], [19, 3]], 'N');
    }),
    pals: [
      { label: '', M: '#5d6573', m: '#7d868f', S: '#f4f1ea', G: '#2e9e5b', N: '#e5484d' },
      { label: 'Dusk', M: '#3a3244', m: '#4b4160', S: '#ffd9a8', G: '#26306b', N: '#ffd21f' },
    ],
    bgs: ['sky', 'sunset', 'dawn', 'mint', 'night'],
  });

  // A few non-theme favorites from the first version.
  D.push({
    name: 'Toadstool',
    rows: G(20, 20, P => {
      P.fill((x, y) => y >= 16, 'g');
      P.pts([[2, 2], [3, 2], [4, 2], [3, 1], [15, 1], [16, 1], [17, 1], [16, 0]], 'w');
      P.fill((x, y) => { const dx = (x - 9.5) / 8.6, dy = (y - 8.6) / 6.2; return y <= 8 && dx * dx + dy * dy <= 1; }, 'r');
      P.pts([[5, 6], [6, 6], [5, 7], [9, 4], [10, 4], [9, 5], [10, 5], [14, 6], [14, 7], [13, 7], [7, 8], [12, 8]], 'w');
      P.rect(8, 9, 4, 7, 'c');
    }),
    pals: [{ label: '', g: '#5dbb4c', w: '#f4f1ea', r: '#e5484d', c: '#f2d8a7' }],
    bgs: ['sky', 'dawn', 'lavender'],
  });
  D.push({
    name: 'Sailboat',
    rows: G(20, 20, P => {
      P.fill((x, y) => (x - 15.5) ** 2 + (y - 3.5) ** 2 <= 7, 'y');
      P.fill((x, y) => y >= 14, 'b');
      P.fill((x, y) => (y === 15 && x % 5 === 1) || (y === 17 && x % 6 === 3) || (y === 19 && x % 5 === 3), 'w');
      P.fill((x, y) => x === 9 && y >= 2 && y <= 11, 'n');
      P.fill((x, y) => y >= 3 && y <= 11 && x < 9 && x >= 9 - Math.floor((y - 2) * 0.75), 'w');
      P.fill((x, y) => y >= 4 && y <= 11 && x > 9 && x <= 9 + Math.floor((y - 3) * 0.55), 'r');
      P.fill((x, y) => y >= 12 && y <= 14 && x >= 3 + (y - 12) && x <= 16 - (y - 12), 'n');
    }),
    pals: [{ label: '', y: '#ffd23f', b: '#2f6fd0', w: '#f4f1ea', n: '#8a5a3b', r: '#e5484d' }],
    bgs: ['sky', 'sunset', 'dawn'],
  });
  D.push({
    name: 'Rocket',
    rows: G(20, 20, P => {
      P.fill((x, y) => (x - 3.5) ** 2 + (y - 16.5) ** 2 <= 6.5, 'p');
      P.fill((x, y) => x >= 8 && x <= 11 && y >= 5 && y <= 14, 'g');
      P.fill((x, y) => (y === 2 && x >= 9 && x <= 10) || (y >= 3 && y <= 4 && x >= 8 && x <= 11), 'r');
      P.pts([[9, 7], [10, 7], [9, 8], [10, 8]], 's');
      P.fill((x, y) => ((x >= 6 && x <= 7) || (x >= 12 && x <= 13)) && y >= 11 && y <= 14 && !((x === 6 || x === 13) && y === 11), 'r');
      P.fill((x, y) => x >= 8 && x <= 11 && y >= 15 && y <= 17, 'o');
      P.fill((x, y) => (x >= 9 && x <= 10 && y >= 15 && y <= 16), 'y');
      P.pts([[9, 18], [10, 18]], 'o');
    }),
    pals: [{ label: '', p: '#8e5bd6', g: '#a9b4c2', r: '#e5484d', s: '#7cc8f0', o: '#f28c28', y: '#ffd23f' }],
    bgs: ['night', 'lair', 'night'],
  });
  D.push({
    name: 'Strawberry',
    rows: G(20, 20, P => {
      P.fill((x, y) => { if (y < 6 || y > 17) return false; const hw = y <= 10 ? 7 : 7 - (y - 10) * 0.9; return Math.abs(x - 9.5) <= hw; }, 'r');
      P.fill((x, y) => y > 6 && y < 17 && (x * 3 + y * 2) % 7 === 0 && Math.abs(x - 9.5) <= (y <= 10 ? 6 : 6 - (y - 10) * 0.9), 'y');
      P.fill((x, y) => (y === 5 && x >= 5 && x <= 14) || (y === 4 && [6, 7, 9, 10, 12, 13].includes(x)) || (y === 6 && x >= 7 && x <= 12), 'g');
      P.fill((x, y) => x >= 9 && x <= 10 && y >= 1 && y <= 3, 'b');
    }),
    pals: [{ label: '', r: '#e5484d', y: '#ffd23f', g: '#2e9e5b', b: '#8a5a3b' }],
    bgs: ['cream', 'mint', 'sky'],
  });

  // VMI design: add a drop shadow under the letters.
  for (const d of D) if (d.shadow) {
    const g = d.rows.map(r => [...r]);
    for (let y = g.length - 1; y >= 1; y--) for (let x = g[0].length - 1; x >= 1; x--) {
      if (g[y][x] === '.' && g[y - 1][x - 1] === 'W') g[y][x] = 'S';
    }
    d.rows = g.map(r => r.join(''));
  }

  // ---------- assemble 200 levels ----------
  const LEVELS = [];
  const seen = new Set();
  for (let v = 0; LEVELS.length < 200 && v < 40; v++) {
    for (let i = 0; i < D.length && LEVELS.length < 200; i++) {
      const d = D[i];
      const combos = d.pals.length * d.bgs.length;
      if (v >= Math.max(combos, 1)) continue;
      const pal = d.pals[v % d.pals.length];
      const bgKey = d.bgs[(v + Math.floor(v / d.pals.length)) % d.bgs.length];
      const key = d.name + '|' + pal.label + '|' + bgKey;
      if (seen.has(key)) continue;
      seen.add(key);
      const bg = BG[bgKey];
      const label = [d.name, pal.label, bg.name].filter(Boolean).join(' · ');
      LEVELS.push({ design: d, pal, bgKey, label });
    }
  }

  function makeLevel(L, rnd) {
    const spec = LEVELS[L % LEVELS.length];
    const rows = spec.design.rows;
    const H = rows.length, W = rows[0].length;
    const bgf = spec.bgKey === 'camo' ? camo(W, H, rnd) : BG[spec.bgKey].fn;
    const g = new Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = rows[y][x];
      if (ch === '.') g[y * W + x] = bgf(x, y, W, H, rnd);
      else {
        const hex = spec.pal[ch];
        if (!hex) throw new Error(`Design ${spec.design.name} has no color for '${ch}'`);
        g[y * W + x] = hex;
      }
    }
    return { name: spec.label, W, H, g };
  }

  window.CC_LEVELS = { count: LEVELS.length, makeLevel, list: LEVELS };
})();
