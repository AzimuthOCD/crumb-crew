'use strict';
// Level designs for PLAY ANTS!. Each design is a character grid plus palettes.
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
    cream: { name: 'Hollow', fn: () => null },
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
    none: { name: '', fn: () => null },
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

  // ---------- second set: 26 more pictures ----------
  const N = [];
  const add = (name, W, H, fn, pals, bgs) => N.push({ name, rows: G(W, H, fn), pals, bgs });

  add('Shot timer', 18, 22, P => {
    P.rect(3, 3, 12, 18, 'B'); P.rect(7, 1, 4, 2, 'O');
    P.rect(5, 5, 8, 5, 'L');
    P.pts([[6, 6], [6, 7], [6, 8], [8, 6], [9, 6], [9, 7], [8, 8], [9, 8], [11, 6], [11, 7], [11, 8]], 'D');
    P.rect(5, 12, 3, 3, 'O'); P.rect(10, 12, 3, 3, 'R'); P.rect(6, 17, 6, 1, 'g'); P.rect(6, 19, 6, 1, 'g');
  }, [
    { label: 'Yellow', B: '#ffd23f', O: '#2b2d31', L: '#bfe8d2', D: '#2b2d31', R: '#e5484d', g: '#8a6a12' },
    { label: 'Black', B: '#3b3f47', O: '#ffb000', L: '#8fd3f4', D: '#1d2638', R: '#e5484d', g: '#a9b4c2' },
  ], ['range', 'steel', 'cream', 'desert']);

  add('Range bag', 24, 18, P => {
    P.ring(11.5, 6, 4, 5.4, 'h'); P.rect(6, 6, 12, 3, '.');
    P.rect(2, 6, 20, 11, 'B'); P.rect(2, 6, 20, 1, 'z');
    P.rect(4, 10, 6, 5, 'p'); P.rect(14, 10, 6, 5, 'p'); P.rect(4, 11, 6, 1, 'z'); P.rect(14, 11, 6, 1, 'z');
    P.rect(11, 6, 2, 11, 'h');
  }, [
    { label: 'Tan', B: '#c8a875', p: '#9c7f52', z: '#5c3520', h: '#2b2d31' },
    { label: 'Olive', B: '#6b7a3a', p: '#4c5728', z: '#c8a875', h: '#2b2d31' },
    { label: 'Red', B: '#c8202f', p: '#8e1420', z: '#f4f1ea', h: '#2b2d31' },
  ], ['range', 'cream', 'sky', 'dawn']);

  add('Clay pigeon', 22, 20, P => {
    P.ell(8, 13, 7, 3.6, 'o'); P.ell(8, 11.4, 7, 3.6, 'O'); P.ell(8, 11, 4, 1.9, 'k');
    P.pts([[14, 6], [15, 6], [15, 5], [17, 8], [18, 8], [18, 7], [16, 3], [19, 4], [20, 4], [18, 11], [19, 11]], 'O');
    P.pts([[16, 7], [17, 5], [20, 7], [18, 2], [16, 10], [20, 9]], 'k');
  }, [
    { label: 'Orange', O: '#ff7a1a', o: '#a8470b', k: '#2b2d31' },
    { label: 'Green', O: '#8fdc3a', o: '#4c8a1a', k: '#2b2d31' },
  ], ['sky', 'range', 'sunset', 'cream']);

  add('Plate rack', 26, 16, P => {
    P.rect(1, 11, 24, 2, 'F'); P.rect(3, 13, 2, 3, 'F'); P.rect(21, 13, 2, 3, 'F');
    for (const x of [4, 11]) { P.rect(x, 9, 1, 2, 'F'); P.circ(x, 6, 3.2, 'P'); P.pts([[x - 1, 5], [x + 1, 7]], 'g'); }
    P.rect(16, 9, 8, 2, 'x');
  }, [
    { label: 'White', F: '#5d6573', P: '#f4f1ea', x: '#e5484d', g: '#7d868f' },
    { label: 'Yellow', F: '#3b3f47', P: '#ffd23f', x: '#2f6fd0', g: '#8a6a12' },
  ], ['range', 'desert', 'sunset', 'camo']);

  add('Safety glasses', 26, 14, P => {
    P.ell(7, 7, 6, 4.4, 'F'); P.ell(18, 7, 6, 4.4, 'F'); P.rect(11, 5, 4, 2, 'F');
    P.ell(7, 7, 4.8, 3.3, 'L'); P.ell(18, 7, 4.8, 3.3, 'L');
    P.line(4, 8, 7, 5, 's', true); P.line(15, 8, 18, 5, 's', true);
    P.rect(0, 4, 2, 2, 'F'); P.rect(24, 4, 2, 2, 'F');
  }, [
    { label: 'Amber', F: '#2b2d31', L: '#ffb000', s: '#ffe08a' },
    { label: 'Smoke', F: '#e5484d', L: '#5d6573', s: '#a9b4c2' },
    { label: 'Blue', F: '#2b2d31', L: '#2f6fd0', s: '#8fd0f5' },
  ], ['cream', 'range', 'mint', 'steel']);

  add('Mallard', 24, 20, P => {
    P.fill((x, y) => y >= 15, 'w'); P.fill((x, y) => (y === 16 && x % 7 < 3) || (y === 18 && (x + 3) % 8 < 3), 'v');
    P.ell(14, 12.5, 8, 4.2, 'B'); P.fill((x, y, c) => c === 'B' && y >= 15, 'w');
    P.ell(15, 11.5, 4.6, 2, 'W'); P.pts([[21, 8], [22, 8], [22, 9], [21, 9]], 'k');
    P.rect(5, 8, 4, 1, 'c'); P.circ(6.5, 5, 3, 'H'); P.rect(5, 7, 4, 1, 'H');
    P.rect(1, 5, 3, 2, 'Y'); P.set(5, 4, 'k');
  }, [
    { label: '', w: '#2f6fd0', v: '#8fd0f5', B: '#8a5a3b', W: '#c9ced4', H: '#1f8a4c', c: '#f4f1ea', Y: '#ffb000', k: '#2b2d31' },
    { label: 'Dusk', w: '#26306b', v: '#8e5bd6', B: '#7a4a2a', W: '#d9a93f', H: '#1f6a3a', c: '#f4f1ea', Y: '#ff7a1a', k: '#17131f' },
  ], ['sky', 'dawn', 'sunset', 'mint']);

  add('Match trophy', 20, 22, P => {
    P.ring(9.5, 6, 5.6, 7.4, 'g'); P.rect(0, 11, 20, 4, '.');
    P.fill((x, y) => y >= 2 && y <= 12 && Math.abs(x - 9.5) <= (y < 8 ? 5 : 5 - (y - 7) * 0.8), 'G');
    P.rect(5, 2, 10, 1, 'l'); P.rect(6, 3, 1, 5, 'l');
    P.rect(9, 12, 2, 4, 'g'); P.rect(6, 16, 8, 2, 'G'); P.rect(4, 18, 12, 3, 'B');
    P.pts([[9, 5], [10, 5], [10, 6], [10, 7], [10, 8]], 'B'); P.set(8, 6, 'B');
  }, [
    { label: 'Gold', G: '#ffc21f', g: '#b8861a', l: '#fff0b0', B: '#5c3520' },
    { label: 'Silver', G: '#c9ced4', g: '#7d868f', l: '#f4f1ea', B: '#26306b' },
  ], ['red', 'night', 'lavender', 'vmi']);

  add('Dog tags', 20, 22, P => {
    P.line(9, 0, 5, 8, 'c'); P.line(10, 0, 14, 7, 'c');
    P.rect(9, 8, 8, 11, 'm'); P.set(9, 8, '.'); P.set(16, 8, '.'); P.set(9, 18, '.'); P.set(16, 18, '.');
    P.rect(3, 9, 8, 12, 'M'); P.set(3, 9, '.'); P.set(10, 9, 'm'); P.set(3, 20, '.'); P.set(10, 20, '.');
    P.set(6, 10, 'k'); P.set(7, 10, 'k');
    P.rect(5, 13, 4, 1, 'k'); P.rect(5, 15, 4, 1, 'k'); P.rect(5, 17, 3, 1, 'k'); P.rect(12, 12, 3, 1, 'k'); P.rect(12, 14, 3, 1, 'k');
  }, [
    { label: 'Steel', c: '#7d868f', M: '#dfe3e8', m: '#9aa3ad', k: '#3b3f47' },
    { label: 'Brass', c: '#8a6a12', M: '#ffd878', m: '#c99a12', k: '#4a3510' },
  ], ['camo', 'red', 'cream', 'sky']);

  add('Binoculars', 22, 20, P => {
    P.rect(3, 2, 5, 3, 'k'); P.rect(14, 2, 5, 3, 'k');
    P.fill((x, y) => y >= 5 && y <= 14 && Math.abs(x - 5.5) <= 2.6 + (y - 5) * 0.22, 'B');
    P.fill((x, y) => y >= 5 && y <= 14 && Math.abs(x - 15.5) <= 2.6 + (y - 5) * 0.22, 'B');
    P.rect(9, 6, 4, 4, 'k'); P.rect(10, 4, 2, 2, 'g');
    P.ell(5.5, 16, 5, 2.6, 'k'); P.ell(15.5, 16, 5, 2.6, 'k'); P.ell(5.5, 16, 3.4, 1.5, 'L'); P.ell(15.5, 16, 3.4, 1.5, 'L');
  }, [
    { label: 'Olive', B: '#6b7a3a', k: '#2b2d31', g: '#a9b4c2', L: '#8fd3f4' },
    { label: 'Black', B: '#5d6573', k: '#2b2d31', g: '#ffb000', L: '#ff7eb6' },
    { label: 'Tan', B: '#c8a875', k: '#4a3b2a', g: '#a9b4c2', L: '#2bb3a3' },
  ], ['cream', 'sky', 'desert', 'dawn']);

  add('Flashlight', 26, 16, P => {
    P.fill((x, y) => x >= 13 && Math.abs(y - 7.5) <= 2.5 + (x - 13) * 0.45, 'y'); P.fill((x, y) => x >= 13 && Math.abs(y - 7.5) <= 1 + (x - 13) * 0.2, 'Y');
    P.rect(1, 6, 8, 4, 'B'); P.rect(9, 5, 4, 6, 'k'); P.rect(12, 5, 1, 6, 'g'); P.rect(4, 5, 2, 1, 'R'); P.rect(2, 7, 6, 1, 'g');
  }, [
    { label: '', y: '#ffe08a', Y: '#fff8dc', B: '#5d6573', k: '#2b2d31', g: '#a9b4c2', R: '#e5484d' },
    { label: 'Tan', y: '#bfe8ff', Y: '#ffffff', B: '#c8a875', k: '#9c7f52', g: '#5c3520', R: '#22c77a' },
  ], ['night', 'lair', 'teal', 'cream']);

  add('Field cannon', 26, 18, P => {
    P.line(3, 15, 13, 9, 'w', true); P.line(3, 16, 13, 10, 'w', true);
    P.fill((x, y) => x >= 7 && x <= 24 && Math.abs(y - (9.5 - (x - 7) * 0.25)) <= 1.9 - (x - 7) * 0.035, 'B');
    P.rect(23, 3, 2, 5, 'b'); P.circ(6.5, 9.5, 1.3, 'b');
    P.ring(13, 11.5, 4.4, 5.8, 'W'); P.fill((x, y) => { const d = Math.hypot(x - 13, y - 11.5); return d < 4.4 && (Math.abs(x - 13) < 0.6 || Math.abs(y - 11.5) < 0.6 || Math.abs(Math.abs(x - 13) - Math.abs(y - 11.5)) < 0.6); }, 'W');
    P.circ(13, 11.5, 1.3, 'b');
  }, [
    { label: 'Bronze', w: '#5c3520', B: '#c98a2b', b: '#7a4a12', W: '#8e1420' },
    { label: 'Iron', w: '#8a5a3b', B: '#3b3f47', b: '#a9b4c2', W: '#ffd21f' },
  ], ['sky', 'cream', 'dawn', 'sunset']);

  add('Cardinal', 22, 22, P => {
    P.line(0, 18, 21, 16, 'b', true); P.line(0, 19, 21, 17, 'b', true);
    P.ell(11, 11.5, 5, 6, 'R'); P.circ(8.5, 6, 3.5, 'R'); P.line(9, 0, 9, 4, 'R', true); P.line(11, 2, 10, 5, 'R', true);
    P.line(14, 14, 18, 21, 'r', true); P.line(13, 15, 17, 21, 'r', true); P.ell(13.5, 11.5, 2.4, 4.4, 'r');
    P.rect(5, 5, 3, 4, 'k'); P.rect(3, 6, 3, 2, 'Y'); P.set(8, 5, 'w'); P.pts([[4, 13], [17, 12], [2, 16], [19, 14]], 'g');
  }, [
    { label: '', b: '#5c3520', R: '#e0262f', r: '#9c1420', k: '#2b2d31', Y: '#ffb000', w: '#f4f1ea', g: '#2e9e5b' },
  ], ['sky', 'mint', 'cream', 'dawn']);

  add('Dogwood', 22, 22, P => {
    for (const [x, y] of [[10.5, 4.8], [10.5, 16.2], [4.8, 10.5], [16.2, 10.5]]) P.ell(x, y, 4.4, 4.4, 'W');
    P.fill((x, y, c) => c === 'W' && Math.abs(Math.abs(x - 10.5) - Math.abs(y - 10.5)) < 0.6 && Math.hypot(x - 10.5, y - 10.5) < 8, 's');
    P.pts([[10, 0], [11, 0], [10, 1], [11, 1], [10, 20], [11, 20], [10, 21], [11, 21], [0, 10], [0, 11], [1, 10], [1, 11], [20, 10], [20, 11], [21, 10], [21, 11]], 'p');
    P.circ(10.5, 10.5, 2.3, 'Y'); P.pts([[10, 10], [11, 11], [12, 10], [10, 12]], 'g');
  }, [
    { label: 'White', W: '#f4f1ea', s: '#cdb8f0', p: '#b0562a', Y: '#d8c62f', g: '#4c8a1a' },
    { label: 'Pink', W: '#ff9ccb', s: '#d1508f', p: '#8e1f4f', Y: '#ffe08a', g: '#4c8a1a' },
  ], ['mint', 'sky', 'teal', 'night']);

  add('Bugle', 26, 16, P => {
    P.ring(10, 8, 3.4, 5, 'G'); P.rect(3, 4, 20, 2, 'G'); P.rect(1, 3, 2, 4, 'l');
    P.fill((x, y) => x >= 18 && x <= 24 && Math.abs(y - 4.5) <= 1 + Math.pow((x - 18) / 6, 2) * 3.4, 'G'); P.rect(24, 1, 1, 8, 'l');
    P.rect(6, 11, 9, 1, 'l'); P.line(11, 12, 9, 15, 'R', true); P.line(14, 12, 15, 15, 'R', true); P.rect(9, 12, 7, 1, 'R');
  }, [
    { label: '', G: '#e0a92b', l: '#fff0b0', R: '#ae122a' },
    { label: 'Silver', G: '#a9b4c2', l: '#f4f1ea', R: '#2f6fd0' },
  ], ['night', 'red', 'mint', 'cream']);

  add('Parade drum', 20, 20, P => {
    P.ell(9.5, 16, 8, 3, 'R'); P.rect(2, 7, 16, 10, 'B'); P.ell(9.5, 7.5, 8, 3.2, 'R'); P.ell(9.5, 7, 6.6, 2.3, 'W');
    for (let i = 0; i < 4; i++) { P.line(2 + i * 4, 10, 4 + i * 4, 16, 'Y'); P.line(6 + i * 4, 10, 4 + i * 4, 16, 'Y'); }
    P.fill((x, y, c) => c === 'Y' && (x < 2 || x > 17), '.');
    P.line(2, 1, 10, 6, 's', true); P.line(17, 0, 11, 6, 's', true);
  }, [
    { label: '', R: '#ae122a', B: '#26306b', W: '#f4f1ea', Y: '#ffd21f', s: '#8a5a3b' },
    { label: 'Regimental', R: '#ffd21f', B: '#ae122a', W: '#f4f1ea', Y: '#f4f1ea', s: '#5c3520' },
  ], ['sky', 'cream', 'steel', 'mint']);

  add('Morning coffee', 22, 22, P => {
    P.ring(15.5, 13, 2.6, 4.4, 'M'); P.rect(3, 8, 13, 11, 'M'); P.rect(4, 19, 11, 1, 'm'); P.rect(3, 8, 13, 2, 'c'); P.rect(12, 10, 2, 9, 'm');
    P.rect(1, 20, 18, 2, 't');
    P.line(6, 6, 7, 4, 's', true); P.line(7, 4, 5, 1, 's', true); P.line(11, 6, 12, 4, 's', true); P.line(12, 4, 10, 1, 's', true);
    P.pts([[6, 12], [7, 12], [9, 12], [10, 12], [6, 13], [7, 13], [8, 13], [9, 13], [10, 13], [7, 14], [8, 14], [9, 14], [8, 15]], 'h');
  }, [
    { label: '', M: '#2f6fd0', m: '#1f4a8e', c: '#5c3520', t: '#c98a5a', s: '#f4f1ea', h: '#f4f1ea' },
    { label: 'Cozy', M: '#e5484d', m: '#a02530', c: '#4a2412', t: '#8a5a3b', s: '#f4f1ea', h: '#ffd9a8' },
  ], ['dawn', 'lavender', 'teal', 'mint']);

  add('New sunrise', 24, 18, P => {
    P.fill((x, y) => { const a = Math.atan2(10 - y, x - 11.5); return y < 10 && Math.hypot(x - 11.5, y - 10) > 6 && Math.floor((a / Math.PI) * 11) % 2 === 0; }, 'r');
    P.fill((x, y) => y < 10 && Math.hypot(x - 11.5, y - 10) <= 5.2, 'Y'); P.fill((x, y) => y < 10 && Math.hypot(x - 11.5, y - 10) <= 3, 'y');
    P.rect(0, 10, 24, 8, 'w'); P.fill((x, y) => y >= 10 && Math.abs(x - 11.5) <= 5 - (y - 10) * 0.4 && y % 2 === 1, 'Y'); P.fill((x, y, c) => c === 'w' && y > 13, 'v');
  }, [
    { label: '', r: '#ffd878', Y: '#ff9f1c', y: '#fff2a8', w: '#2f6fd0', v: '#1f4a8e' },
    { label: 'Rose', r: '#ffc2dd', Y: '#ff5f8f', y: '#ffe9b0', w: '#8e5bd6', v: '#5a358e' },
  ], ['sky', 'dawn', 'lavender', 'mint']);

  add('Butterfly', 24, 20, P => {
    P.ell(6, 6, 5.4, 4.8, 'W'); P.ell(17, 6, 5.4, 4.8, 'W'); P.ell(7.5, 14, 4, 4.4, 'w'); P.ell(15.5, 14, 4, 4.4, 'w');
    P.fill((x, y, c) => (c === 'W' || c === 'w') && [[6, 6, 5.4, 4.8], [17, 6, 5.4, 4.8], [7.5, 14, 4, 4.4], [15.5, 14, 4, 4.4]].every(([a, b, r, q]) => ((x - a) / (r - 1.2)) ** 2 + ((y - b) / (q - 1.2)) ** 2 > 1), 'k');
    P.circ(5.5, 5.5, 1.3, 's'); P.circ(17.5, 5.5, 1.3, 's'); P.circ(7.5, 14.5, 1.1, 's'); P.circ(15.5, 14.5, 1.1, 's');
    P.rect(11, 4, 2, 13, 'k'); P.line(11, 4, 9, 0, 'k'); P.line(12, 4, 14, 0, 'k');
  }, [
    { label: 'Monarch', W: '#ff8a1f', w: '#ffb547', k: '#2b2d31', s: '#f4f1ea' },
    { label: 'Blue', W: '#2f8fe8', w: '#7cc8f0', k: '#1d2638', s: '#fff2a8' },
    { label: 'Purple', W: '#a35cff', w: '#ff7eb6', k: '#2a1a4a', s: '#ffe08a' },
  ], ['mint', 'sky', 'cream', 'dawn']);

  add('Campfire', 22, 22, P => {
    P.fill((x, y) => y >= 2 && y <= 16 && Math.abs(x - 10.5 - Math.sin(y * 0.9) * 0.8) <= (y < 11 ? (y - 1) * 0.6 : 6 - (y - 11) * 0.3), 'R');
    P.fill((x, y) => y >= 6 && y <= 16 && Math.abs(x - 10.5) <= (y < 12 ? (y - 5) * 0.55 : 4), 'O'); P.fill((x, y) => y >= 10 && y <= 16 && Math.abs(x - 10.5) <= (y < 13 ? (y - 9) * 0.5 : 2), 'Y');
    P.line(3, 20, 17, 15, 'b', true); P.line(3, 19, 17, 14, 'b', true); P.line(17, 20, 3, 15, 'l', true); P.line(17, 19, 3, 14, 'l', true);
    P.rect(1, 20, 4, 2, 's'); P.rect(7, 20, 4, 2, 's'); P.rect(13, 20, 3, 2, 's'); P.rect(18, 20, 3, 2, 's');
  }, [
    { label: '', R: '#e5382f', O: '#ff8a1f', Y: '#ffe066', b: '#5c3520', l: '#8a5a3b', s: '#8b939c' },
  ], ['night', 'sunset', 'teal', 'cream']);

  add('Umbrella', 22, 22, P => {
    P.pts([[2, 1], [2, 2], [7, 0], [19, 2], [19, 3], [1, 14], [1, 15], [5, 17], [5, 18], [17, 14], [17, 15], [20, 18], [20, 19], [14, 19], [14, 20]], 'd');
    P.fill((x, y) => y >= 3 && y <= 11 && ((x - 10.5) / 9.6) ** 2 + ((y - 11.5) / 8.6) ** 2 <= 1, 'U'); P.fill((x, y, c) => c === 'U' && Math.abs(x - 10.5) <= 1 + Math.sqrt(Math.max(0, y - 3)) * 1.1, 'u');
    P.pts([[4, 11], [5, 11], [10, 11], [11, 11], [16, 11], [17, 11]], '.'); P.rect(10, 1, 2, 2, 'h'); P.rect(10, 11, 1, 9, 'h'); P.pts([[10, 20], [9, 21], [8, 21], [7, 20]], 'h');
  }, [
    { label: 'Red', d: '#2f6fd0', U: '#e5484d', u: '#ff9aa0', h: '#3a3244' },
    { label: 'Yellow', d: '#2f6fd0', U: '#ffb000', u: '#ffe08a', h: '#5c3520' },
    { label: 'Green', d: '#26306b', U: '#2e9e5b', u: '#bfe8d2', h: '#5c3520' },
  ], ['steel', 'lavender', 'mint', 'cream']);

  add('Hot air balloon', 20, 24, P => {
    P.fill((x, y) => ((x - 9.5) / 8.4) ** 2 + ((y - 8) / 8) ** 2 <= 1 || (y > 8 && y <= 17 && Math.abs(x - 9.5) <= 8 - (y - 8) * 0.68), 'A');
    P.fill((x, y, c) => c === 'A' && Math.floor((x - 9.5) / Math.max(0.35, Math.sqrt(Math.max(0.01, 1 - ((y - 8) / 10) ** 2))) / 2.4 + 20) % 2 === 0, 'B');
    P.rect(1, 8, 18, 2, 'Y'); P.fill((x, y, c) => c === 'Y' && Math.abs(x - 9.5) > 8.4, '.');
    P.line(7, 17, 8, 20, 'k'); P.line(12, 17, 11, 20, 'k'); P.rect(7, 20, 6, 4, 'b'); P.rect(7, 20, 6, 1, 'k');
  }, [
    { label: 'Bold', A: '#e5484d', B: '#f4f1ea', Y: '#ffd23f', k: '#3a3244', b: '#8a5a3b' },
    { label: 'Cool', A: '#2f6fd0', B: '#2bb3a3', Y: '#ff7eb6', k: '#3a3244', b: '#c98a5a' },
  ], ['sky', 'sunset', 'dawn', 'mint']);

  add('Trail map', 24, 18, P => {
    P.rect(1, 2, 22, 15, 'M'); P.fill((x, y, c) => c === 'M' && Math.floor((x - 1) / 5.6) % 2 === 1, 'm');
    P.fill((x, y, c) => (c === 'M' || c === 'm') && Math.abs(y - (12 + Math.sin(x * 0.5) * 2)) < 1.1, 'w');
    P.fill((x, y, c) => (c === 'M' || c === 'm') && y < 7 && y >= 4 + Math.abs(x - 6) * 0.8, 'g');
    P.pts([[4, 15], [6, 14], [8, 14], [10, 15], [12, 15], [14, 14], [15, 12]], 'r');
    P.circ(17, 5, 2.6, 'R'); P.pts([[16, 8], [17, 8], [17, 9], [18, 8]], 'R'); P.rect(17, 4, 1, 2, 'h');
  }, [
    { label: '', M: '#f2e3c6', m: '#d9c59a', w: '#7cc8f0', g: '#5dbb4c', r: '#8a5a3b', R: '#e5262f', h: '#ffffff' },
    { label: 'Night nav', M: '#3f5a86', m: '#2c4168', w: '#8fd3f4', g: '#2bb3a3', r: '#ffd23f', R: '#ff5f3b', h: '#ffffff' },
  ], ['cream', 'teal', 'camo', 'dawn']);

  add('Tent at night', 26, 18, P => {
    P.circ(21, 4, 2.6, 'o'); P.circ(20, 3.4, 2.1, '.');
    P.rect(0, 15, 26, 3, 'g'); P.fill((x, y) => y >= 4 && y <= 15 && Math.abs(x - 11) <= (y - 4) * 0.85, 'T'); P.fill((x, y, c) => c === 'T' && x > 11, 't');
    P.fill((x, y) => y >= 8 && y <= 15 && Math.abs(x - 11) <= (y - 8) * 0.45, 'Y');
    P.fill((x, y) => y >= 7 && y <= 15 && Math.abs(x - 23) <= (y - 7) * 0.32, 'p');
  }, [
    { label: '', o: '#fff2a8', g: '#1f6a3a', T: '#ff8a1f', t: '#c25a10', Y: '#ffe066', p: '#2e9e5b' },
    { label: 'Olive', o: '#fff2a8', g: '#4a3b2a', T: '#8a9a4a', t: '#5b6a32', Y: '#ffc970', p: '#1f6a3a' },
  ], ['night', 'sunset', 'lair', 'teal']);

  add('Pickup', 26, 16, P => {
    P.rect(1, 7, 24, 5, 'B'); P.rect(9, 3, 8, 4, 'B'); P.line(17, 4, 19, 7, 'B', true); P.rect(10, 4, 3, 3, 'L'); P.rect(14, 4, 3, 3, 'L');
    P.rect(1, 6, 8, 1, 'k'); P.rect(1, 11, 24, 1, 'k'); P.rect(24, 8, 1, 2, 'Y'); P.rect(1, 8, 1, 2, 'r'); P.rect(11, 8, 2, 1, 's');
    for (const x of [6, 19.5]) { P.circ(x, 12, 2.9, 'k'); P.circ(x, 12, 1.3, 's'); }
  }, [
    { label: 'Red', B: '#d3262f', L: '#8fd3f4', k: '#2b2d31', Y: '#ffe066', r: '#ff9f1c', s: '#c9ced4' },
    { label: 'Blue', B: '#2f6fd0', L: '#d6ebff', k: '#2b2d31', Y: '#ffe066', r: '#e5484d', s: '#c9ced4' },
    { label: 'Desert', B: '#c8a875', L: '#7cc8f0', k: '#3b3f47', Y: '#fff2a8', r: '#e5484d', s: '#8b939c' },
  ], ['range', 'sunset', 'cream', 'dawn']);

  add('Largemouth bass', 26, 18, P => {
    P.ell(12, 9, 9.6, 5, 'G'); P.fill((x, y, c) => c === 'G' && y >= 11, 'W'); P.fill((x, y, c) => c === 'G' && y === 9 && x % 3 !== 0, 'k'); P.fill((x, y, c) => c === 'G' && y < 6, 'g');
    P.fill((x, y) => x >= 20 && x <= 25 && Math.abs(y - 9) <= (x - 19) * 0.9 && !(x > 23 && Math.abs(y - 9) < 2), 'g');
    P.fill((x, y) => y >= 1 && y <= 4 && x >= 9 + (4 - y) * 0.6 && x <= 17 - (4 - y) * 0.3, 'g'); P.pts([[12, 14], [13, 14], [13, 15], [14, 15], [14, 14]], 'g');
    P.circ(6, 7.5, 1.2, 'Y'); P.set(6, 7, 'k'); P.rect(2, 10, 5, 1, 'k');
  }, [
    { label: '', G: '#7fae3f', g: '#3f7030', W: '#f2e9c8', k: '#27351f', Y: '#ffd23f' },
    { label: 'Smallmouth', G: '#c08a3f', g: '#7a4f1f', W: '#f4e4c0', k: '#3a2412', Y: '#e5484d' },
  ], ['sea', 'teal', 'cream', 'mint']);

  add('Anchor', 20, 22, P => {
    P.ring(9.5, 3, 1.5, 3, 'A'); P.rect(9, 5, 2, 15, 'A'); P.rect(5, 7, 10, 2, 'A');
    P.fill((x, y) => y >= 12 && Math.hypot(x - 9.5, y - 12) >= 6 && Math.hypot(x - 9.5, y - 12) <= 8.2, 'A'); P.fill((x, y) => y >= 10 && y <= 13 && (Math.abs(x - 2) <= (y - 9) * 0.6 || Math.abs(x - 17) <= (y - 9) * 0.6), 'A');
    P.line(12, 2, 15, 8, 'r', true); P.line(15, 8, 6, 12, 'r', true); P.line(6, 12, 13, 17, 'r', true); P.line(13, 17, 11, 21, 'r', true);
  }, [
    { label: '', A: '#26306b', r: '#e3b96a' },
    { label: 'Rust', A: '#b0562a', r: '#f4f1ea' },
    { label: 'Steel', A: '#5d6573', r: '#ffd23f' },
  ], ['sea', 'sky', 'mint', 'dawn']);

  // ---------- Owen's kid-mode designs ----------
  Object.assign(BG, {
    snow: { name: 'Snow day', fn: (x, y, W, H, r) => r() < 0.08 ? '#f4f1ea' : '#d6ebff' },
    xmas: { name: 'Silent night', fn: (x, y, W, H, r) => r() < 0.07 ? '#f4f1ea' : '#1e2a5a' },
    evergreen: { name: 'Evergreen', fn: () => '#1f6a3a' },
    frozen: { name: 'Frozen', fn: (x, y, W, H, r) => r() < 0.06 ? '#8fd0f5' : '#1f4a8e' },
    ice: { name: 'Ice', fn: () => '#bfeaff' },
    space: { name: 'Deep space', fn: (x, y, W, H, r) => r() < 0.07 ? '#f4f1ea' : '#140f2e' },
    garden: { name: 'Garden', fn: (x, y, W, H) => y < H * 0.6 ? '#bfe8ff' : '#7cd36a' },
    playroom: { name: 'Hollow', fn: () => null },
  });
  const K = [];
  K.push({
    name: 'Grumpy Green Guy',
    rows: G(20, 20, P => {
      P.rect(5, 2, 10, 4, 'R'); P.rect(8, 1, 8, 1, 'R'); P.rect(13, 0, 4, 1, 'R');
      P.pts([[17, 0], [18, 0], [17, 1], [18, 1]], 'W');
      P.rect(4, 6, 12, 1, 'W');
      P.fill((x, y) => y >= 7 && ((x - 9.5) / 6.6) ** 2 + ((y - 12) / 5.6) ** 2 <= 1, 'G');
      P.pts([[3, 12], [16, 12], [3, 13], [16, 13], [4, 15], [15, 15]], 'g');
      P.pts([[5, 9], [6, 9], [13, 9], [14, 9]], 'g');
      P.pts([[6, 10], [7, 10], [12, 10], [13, 10]], 'Y');
      P.pts([[7, 10], [12, 10]], 'r');
      P.rect(6, 14, 8, 1, 'k'); P.pts([[5, 13], [14, 13]], 'k');
      P.rect(7, 17, 6, 3, 'G');
    }),
    pals: [{ label: '', R: '#d42a2a', W: '#f4f1ea', G: '#7bbf2a', g: '#4f8a1a', Y: '#ffe14d', r: '#c21f1f', k: '#2b3a12' }],
    bgs: ['snow', 'xmas', 'playroom'],
  });
  K.push({
    name: 'Christmas tree',
    rows: G(20, 20, P => {
      P.fill((x, y) => y >= 3 && y <= 16 && Math.abs(x - 9.5) <= ((y - 3) % 5) * 0.9 + Math.floor((y - 3) / 5) * 1.7 + 0.6, 'T');
      P.fill((x, y, c) => c === 'T' && (x * 7 + y * 3) % 11 === 0, 'O');
      P.fill((x, y, c) => c === 'T' && (x * 5 + y * 7) % 13 === 0, 'B');
      P.pts([[9, 0], [10, 0], [8, 1], [9, 1], [10, 1], [11, 1], [9, 2], [10, 2]], 'S');
      P.rect(8, 17, 4, 2, 'K');
    }),
    pals: [{ label: '', T: '#1f8a3a', S: '#ffd23f', O: '#e5484d', B: '#2f9bff', K: '#8a5a3b' }],
    bgs: ['snow', 'xmas', 'playroom'],
  });
  K.push({
    name: 'Present',
    rows: G(20, 20, P => {
      P.rect(3, 8, 14, 11, 'B'); P.rect(2, 6, 16, 3, 'L');
      P.rect(9, 6, 2, 13, 'R'); P.rect(3, 12, 14, 2, 'R');
      P.ell(6.8, 4, 2.4, 1.6, 'R'); P.ell(12.2, 4, 2.4, 1.6, 'R'); P.pts([[9, 5], [10, 5]], 'R');
    }),
    pals: [
      { label: 'Blue', B: '#2f6fd0', L: '#1f4a8e', R: '#ffd23f' },
      { label: 'Red', B: '#e5484d', L: '#a8202f', R: '#2e9e5b' },
      { label: 'Green', B: '#2e9e5b', L: '#1f6a3a', R: '#e5484d' },
    ],
    bgs: ['playroom', 'snow', 'evergreen'],
  });
  K.push({
    name: 'Candy cane',
    rows: G(20, 20, P => {
      P.fill((x, y) => y <= 6 && (() => { const d = Math.hypot(x - 10, y - 6.5); return d >= 3 && d <= 5.2; })(), 'W');
      P.rect(5, 6, 3, 14, 'W');
      P.rect(13, 6, 3, 3, 'W');
      P.fill((x, y, c) => c === 'W' && (x + y) % 4 < 2, 'R');
    }),
    pals: [{ label: '', W: '#f4f1ea', R: '#e5484d' }, { label: 'Mint', W: '#f4f1ea', R: '#2e9e5b' }],
    bgs: ['evergreen', 'xmas', 'snow'],
  });
  K.push({
    name: 'Snowman',
    rows: G(20, 20, P => {
      P.circ(9.5, 15, 4.6, 'W'); P.circ(9.5, 9.5, 3.4, 'W'); P.circ(9.5, 4.5, 2.7, 'W');
      P.pts([[8, 4], [11, 4]], 'K'); P.pts([[10, 5], [11, 5]], 'O');
      P.pts([[9, 9], [9, 11], [9, 14], [9, 16]], 'K');
      P.rect(7, 7, 6, 1, 'R'); P.pts([[12, 8], [12, 9]], 'R');
      P.line(6, 9, 2, 6, 'B'); P.line(13, 9, 17, 6, 'B');
    }),
    pals: [{ label: '', W: '#f4f1ea', K: '#2b2d31', O: '#ff9f1c', B: '#8a5a3b', R: '#2f9bff' }, { label: 'Red scarf', W: '#f4f1ea', K: '#2b2d31', O: '#ff9f1c', B: '#8a5a3b', R: '#e5484d' }],
    bgs: ['ice', 'xmas', 'frozen'],
  });
  K.push({
    name: 'Snowflake',
    rows: G(21, 21, P => {
      for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3 - Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
        P.line(10, 10, 10 + ca * 9.4, 10 + sa * 9.4, 'F');
        for (const t of [4.5, 7]) {
          const bx = 10 + ca * t, by = 10 + sa * t;
          for (const s of [-1, 1]) {
            const b = a + s * Math.PI / 3.2;
            P.line(bx, by, bx + Math.cos(b) * 2.4, by + Math.sin(b) * 2.4, 'F');
          }
        }
      }
      P.circ(10, 10, 1.6, 'c');
    }),
    pals: [{ label: '', F: '#e9fbff', c: '#8fd0f5' }, { label: 'Sparkle', F: '#cdb8f0', c: '#f4f1ea' }],
    bgs: ['frozen', 'space', 'frozen'],
  });
  K.push({
    name: 'Ice castle',
    rows: G(22, 18, P => {
      P.rect(9, 5, 4, 12, 'I');
      P.fill((x, y) => y <= 4 && Math.abs(x - 10.5) <= (y + 0.5) * 0.45, 'S');
      P.rect(3, 9, 3, 8, 'I'); P.rect(16, 9, 3, 8, 'I');
      P.fill((x, y) => y >= 5 && y <= 8 && (Math.abs(x - 4) <= (y - 4.5) * 0.45 || Math.abs(x - 17) <= (y - 4.5) * 0.45), 'S');
      P.rect(1, 14, 20, 4, 'I');
      P.rect(10, 13, 2, 5, 'd'); P.pts([[10, 7], [11, 7], [4, 11], [17, 11]], 'd');
    }),
    pals: [{ label: '', I: '#bfeaff', S: '#8fd0f5', d: '#2f6fd0' }],
    bgs: ['frozen', 'space', 'xmas'],
  });
  K.push({
    name: 'Laser sword',
    rows: G(20, 20, P => {
      P.line(6, 13, 18, 1, 'B', true);
      P.line(6, 13, 18, 1, 'C');
      P.line(2, 17, 5, 14, 'H', true);
      P.pts([[3, 16], [5, 14]], 'K');
    }),
    pals: [
      { label: 'Blue', B: '#2f9bff', C: '#e9f6ff', H: '#a9b4c2', K: '#2b2d31' },
      { label: 'Green', B: '#22e05a', C: '#eaffef', H: '#a9b4c2', K: '#2b2d31' },
      { label: 'Red', B: '#ff2a2a', C: '#ffe9e9', H: '#2b2d31', K: '#a9b4c2' },
      { label: 'Purple', B: '#a35cff', C: '#f3e9ff', H: '#a9b4c2', K: '#2b2d31' },
    ],
    bgs: ['space', 'space', 'lair', 'night'],
  });
  K.push({
    name: 'Laser duel',
    rows: G(20, 20, P => {
      P.line(4, 15, 16, 3, 'B', true); P.line(4, 15, 16, 3, 'C');
      P.line(15, 15, 3, 3, 'R', true); P.line(16, 15, 4, 3, 'C');
      P.line(1, 18, 3, 16, 'H', true); P.line(17, 18, 15, 16, 'H', true);
    }),
    pals: [{ label: '', B: '#2f9bff', R: '#ff2a2a', C: '#f4f1ea', H: '#a9b4c2' }, { label: 'Green vs red', B: '#22e05a', R: '#ff2a2a', C: '#f4f1ea', H: '#a9b4c2' }],
    bgs: ['space', 'lair', 'night'],
  });
  K.push({
    name: 'Star fighter',
    rows: G(20, 20, P => {
      P.line(9, 9, 2, 3, 'W', true); P.line(9, 12, 2, 17, 'W', true);
      P.line(10, 9, 16, 3, 'W', true); P.line(10, 12, 16, 17, 'W', true);
      P.rect(8, 1, 4, 18, 'W');
      P.pts([[9, 0], [10, 0]], 'W');
      P.rect(9, 6, 2, 2, 'K');
      P.pts([[2, 3], [3, 3], [17, 3], [18, 3], [2, 17], [3, 17], [17, 17], [18, 17]], 'R');
      P.pts([[9, 19], [10, 19], [8, 19], [11, 19]], 'O');
    }),
    pals: [{ label: '', W: '#dfe3e8', R: '#e5484d', K: '#2b2d31', O: '#ff9f1c' }],
    bgs: ['space', 'night', 'space'],
  });
  K.push({
    name: 'Beep-boop bot',
    rows: G(20, 20, P => {
      P.rect(4, 9, 2, 9, 'W'); P.rect(14, 9, 2, 9, 'W');
      P.rect(6, 8, 8, 9, 'W');
      P.fill((x, y) => y <= 8 && ((x - 9.5) / 4.6) ** 2 + ((y - 8.5) / 4.6) ** 2 <= 1, 'S');
      P.rect(6, 7, 8, 1, 'B');
      P.pts([[9, 5], [10, 5]], 'K'); P.set(12, 6, 'r');
      P.rect(7, 10, 2, 4, 'B'); P.rect(11, 10, 2, 3, 'B');
      P.rect(3, 18, 4, 1, 'B'); P.rect(13, 18, 4, 1, 'B');
    }),
    pals: [{ label: '', W: '#f4f1ea', S: '#c9ced4', B: '#2f6fd0', K: '#2b2d31', r: '#e5484d' }, { label: 'Red', W: '#f4f1ea', S: '#c9ced4', B: '#e5484d', K: '#2b2d31', r: '#2f9bff' }],
    bgs: ['space', 'desert', 'playroom'],
  });
  K.push({
    name: 'Battle moon',
    rows: G(20, 20, P => {
      P.circ(9.5, 9.5, 8.6, 'M');
      P.fill((x, y, c) => c === 'M' && x > 11 && y > 4, 'm');
      P.fill((x, y, c) => c !== '.' && y === 10, 'K');
      P.circ(6, 6, 2.2, 'm'); P.set(6, 6, 'K');
    }),
    pals: [{ label: '', M: '#a9b4c2', m: '#7d868f', K: '#2b2d31' }],
    bgs: ['space', 'night', 'space'],
  });
  K.push({
    name: 'Space ranger',
    rows: G(20, 20, P => {
      P.ring(9.5, 10, 8.6, 9.6, 'V');
      P.ell(9.5, 10, 6.6, 7.6, 'P');
      P.ell(9.5, 11, 4.3, 4.9, 'F');
      P.pts([[7, 8], [8, 8], [11, 8], [12, 8]], 'b');
      P.pts([[8, 10], [11, 10]], 'K');
      P.pts([[8, 13], [9, 14], [10, 14], [11, 13]], 'm');
      P.rect(4, 17, 12, 2, 'G'); P.rect(3, 19, 14, 1, 'W');
    }),
    pals: [{ label: '', V: '#bfeaff', P: '#7b3fc4', F: '#f5c8a0', b: '#5c3520', K: '#2b2d31', m: '#c4643a', G: '#7ed321', W: '#f4f1ea' }],
    bgs: ['space', 'sky', 'playroom'],
  });
  K.push({
    name: 'Pup badge',
    rows: G(20, 20, P => {
      const shield = (inset) => (x, y) => y >= 1 + inset && y <= 18 - inset && Math.abs(x - 9.5) <= (y <= 11 ? 8.4 - inset : 8.4 - inset - (y - 11) * 1.25);
      P.fill(shield(0), 'Y');
      P.fill(shield(1.5), 'B');
      P.ell(9.5, 12, 2.7, 2.1, 'W');
      for (const [x, y] of [[6.6, 8.8], [8.5, 7], [10.5, 7], [12.4, 8.8]]) P.circ(x, y, 1.2, 'W');
    }),
    pals: [
      { label: 'Police', Y: '#ffd23f', B: '#2f6fd0', W: '#f4f1ea' },
      { label: 'Fire', Y: '#ffd23f', B: '#e5484d', W: '#f4f1ea' },
      { label: 'Recycle', Y: '#ffd23f', B: '#2e9e5b', W: '#f4f1ea' },
      { label: 'Sky', Y: '#ffd23f', B: '#ff7eb6', W: '#f4f1ea' },
    ],
    bgs: ['sky', 'playroom', 'garden', 'dawn'],
  });
  K.push({
    name: 'Fire pup',
    rows: G(20, 20, P => {
      P.ell(3.6, 11, 1.9, 3.6, 'K'); P.ell(15.4, 11, 1.9, 3.6, 'K');
      P.ell(9.5, 11.5, 5.6, 5.2, 'W');
      P.pts([[6, 8], [13, 14], [7, 15], [12, 9]], 'K');
      P.pts([[7, 10], [12, 10]], 'E');
      P.pts([[9, 13], [10, 13]], 'K');
      P.pts([[9, 15], [10, 15]], 'P');
      P.rect(5, 3, 10, 3, 'R'); P.rect(3, 6, 14, 1, 'R'); P.pts([[9, 4], [10, 4]], 'Y');
    }),
    pals: [
      { label: '', W: '#f4f1ea', K: '#2b2d31', E: '#5c3520', P: '#ff7eb6', R: '#e5484d', Y: '#ffd23f' },
      { label: 'Police pup', W: '#d08a4a', K: '#5c3520', E: '#2b2d31', P: '#ff7eb6', R: '#2f6fd0', Y: '#ffd23f' },
    ],
    bgs: ['sky', 'playroom', 'garden'],
  });
  K.push({
    name: 'Dog bone',
    rows: G(20, 14, P => {
      P.rect(5, 5, 10, 4, 'W');
      for (const [x, y] of [[4, 5], [4, 8.5], [15, 5], [15, 8.5]]) P.circ(x, y, 2.1, 'W');
      P.fill((x, y, c) => c === 'W' && y >= 9, 's');
    }),
    pals: [{ label: '', W: '#f4f1ea', s: '#d9cfbf' }],
    bgs: ['playroom', 'garden', 'sky'],
  });
  K.push({
    name: 'Blue fox',
    rows: G(20, 20, P => {
      P.fill((x, y) => y >= 1 && y <= 7 && (Math.abs(x - 4.5) <= (y - 1) * 0.55 || Math.abs(x - 14.5) <= (y - 1) * 0.55), 'B');
      P.fill((x, y) => y >= 3 && y <= 7 && (Math.abs(x - 4.5) <= (y - 3) * 0.3 || Math.abs(x - 14.5) <= (y - 3) * 0.3), 'p');
      P.ell(9.5, 11, 7, 5.6, 'B');
      P.ell(9.5, 14, 3.6, 2.5, 'W');
      P.pts([[9, 12], [10, 12]], 'K');
      P.pts([[6, 9], [13, 9]], 'K'); P.pts([[6, 8], [13, 8]], 'W');
    }),
    pals: [{ label: '', B: '#3b8fe0', p: '#ff9ac0', W: '#f4f1ea', K: '#2b2d31' }],
    bgs: ['garden', 'dawn', 'playroom'],
  });
  K.push({
    name: 'Garden caterpillar',
    rows: G(22, 16, P => {
      [[3, 11], [6, 10.5], [9, 11], [12, 10.5]].forEach(([x, y], i) => P.circ(x, y, 2.1, i % 2 ? 'g' : 'G'));
      P.circ(16.5, 8, 3, 'H');
      P.pts([[15, 7], [18, 7]], 'K'); P.pts([[16, 9], [17, 9]], 'K');
      P.line(15, 5, 14, 2, 'K'); P.line(18, 5, 19, 2, 'K');
      for (const x of [3, 6, 9, 12]) P.set(x, 13.5, 'K');
    }),
    pals: [{ label: '', G: '#5dbb4c', g: '#2e9e5b', H: '#8bd346', K: '#2b2d31' }],
    bgs: ['garden', 'sky', 'dawn'],
  });
  K.push({
    name: 'Gingerbread pal',
    rows: G(20, 20, P => {
      P.circ(9.5, 4, 3.3, 'G');
      P.rect(6, 7, 8, 7, 'G');
      P.rect(2, 8, 4, 3, 'G'); P.rect(14, 8, 4, 3, 'G');
      P.rect(6, 14, 3, 5, 'G'); P.rect(11, 14, 3, 5, 'G');
      P.pts([[8, 3], [11, 3], [8, 5], [9, 6], [10, 6], [11, 5]], 'W');
      P.rect(3, 8, 1, 3, 'W'); P.rect(16, 8, 1, 3, 'W'); P.rect(6, 17, 3, 1, 'W'); P.rect(11, 17, 3, 1, 'W');
      P.pts([[9, 9], [10, 9], [9, 11], [10, 11]], 'R');
    }),
    pals: [{ label: '', G: '#b5651d', W: '#f4f1ea', R: '#e5484d' }],
    bgs: ['snow', 'playroom', 'evergreen'],
  });
  K.push({
    name: 'Red-nosed reindeer',
    rows: G(20, 20, P => {
      P.line(6, 6, 3, 1, 'A', true); P.line(4, 3, 2, 3, 'A');
      P.line(13, 6, 16, 1, 'A', true); P.line(15, 3, 18, 3, 'A');
      P.ell(4.5, 8, 2, 1.1, 'D'); P.ell(14.5, 8, 2, 1.1, 'D');
      P.ell(9.5, 11, 4.6, 6.2, 'D');
      P.ell(9.5, 15, 3, 2.2, 'd');
      P.pts([[8, 9], [11, 9]], 'K');
      P.circ(9.5, 14.2, 1.4, 'R');
    }),
    pals: [{ label: '', A: '#d9b382', D: '#8a5a3b', d: '#b0804f', K: '#2b2d31', R: '#ff2a2a' }],
    bgs: ['snow', 'xmas', 'evergreen'],
  });
  K.push({
    name: 'Ornament',
    rows: G(20, 20, P => {
      P.circ(9.5, 11.5, 7.2, 'O');
      P.fill((x, y, c) => c === 'O' && (y === 10 || y === 13 || (y === 11 && x % 2 === 0) || (y === 12 && x % 2 === 1)), 'S');
      P.rect(8, 3, 4, 2, 'S'); P.pts([[9, 1], [10, 1], [8, 2], [11, 2]], 'S');
      P.pts([[6, 7], [6, 8], [7, 6]], 'W');
    }),
    pals: [
      { label: 'Red', O: '#e5484d', S: '#ffd23f', W: '#f4f1ea' },
      { label: 'Blue', O: '#2f6fd0', S: '#c9ced4', W: '#f4f1ea' },
      { label: 'Purple', O: '#8e5bd6', S: '#ffd23f', W: '#f4f1ea' },
    ],
    bgs: ['evergreen', 'xmas', 'snow'],
  });
  K.push(D.find(d => d.name === 'Rocket'));

  // ---------- assemble level lists ----------
  function assemble(designs, total) {
    const out = [], seen = new Set();
    for (let v = 0; out.length < total && v < 40; v++) {
      for (let i = 0; i < designs.length && out.length < total; i++) {
        const d = designs[i];
        if (v >= d.pals.length * d.bgs.length) continue;
        const pal = d.pals[v % d.pals.length];
        const bgKey = d.bgs[(v + Math.floor(v / d.pals.length)) % d.bgs.length];
        const key = d.name + '|' + pal.label + '|' + bgKey;
        if (seen.has(key)) continue;
        seen.add(key);
        const label = [d.name, pal.label, BG[bgKey].name].filter(Boolean).join(' · ');
        out.push({ design: d, pal, bgKey, label });
      }
    }
    return out;
  }
  // The first list you ever played, and the one with the second set of pictures mixed in: the 36
  // originals, then new and old taking turns. Levels you'd already reached keep their old picture.
  const first = assemble(D, 200), more = assemble(N, 82);
  const mixed = first.slice(0, D.length);
  for (let i = 0; mixed.length < 200; i++) mixed.push(more[i], first[D.length + i]);
  const SETS = { adult: mixed, kid: assemble(K, 60) };
  let oldBefore = 0; // levels below this one use the first list
  const isOld = L => L < oldBefore;

  // ---------- difficulty ----------
  // Levels cycle Normal, Normal, Hard, Normal, Super hard; every tier also ramps up over the 200 levels.
  const TIERS = ['Normal', 'Hard', 'Super hard'];
  function tierOf(L) {
    if (window.__tier != null) return window.__tier;
    if (L < 3) return 0;
    const t = [0, 0, 1, 0, 2][L % 5];
    return L < 10 ? Math.min(t, 1) : t; // no Super hard until level 11
  }
  function difficulty(L) {
    const tier = tierOf(L), p = Math.min(1, L / 120), q = Math.max(0, Math.min(1, (L - 120) / 79)); // p climbs to level 121, q takes over from there
    const D = [
      { slots: 5, disorder: 12 + 8 * p + 6 * q, linkP: 0.26 + 0.1 * p + 0.1 * q, locks: L < 3 ? 0 : 1 + (p > 0.35 ? 1 : 0) + (q > 0.4 ? 1 : 0), minC: 14 + 6 * p, maxC: 32 + 16 * p, bgTones: L < 6 ? 1 : 2, shade: L >= 10 },
      { slots: 5, disorder: 25 + 6 * q, linkP: 0.36 + 0.1 * p + 0.1 * q, locks: 2 + (p > 0.3 ? 1 : 0) + (q > 0.3 ? 1 : 0), minC: 20 + 6 * p, maxC: 44 + 14 * p, bgTones: 3, shade: true },
      { slots: 5, disorder: 32 + 10 * q, linkP: 0.55 + 0.1 * p + 0.1 * q, locks: 4, minC: 26 + 8 * p, maxC: 60, bgTones: 3, shade: 2 },
    ][tier];
    D.disorder = Math.round(D.disorder); D.minC = Math.round(D.minC); D.maxC = Math.min(60, Math.round(D.maxC));
    return Object.assign({ tier, name: TIERS[tier] }, D);
  }

  function mixHex(hex, amt) {
    const n = parseInt(hex.slice(1), 16), t = amt < 0 ? 0 : 255, p = Math.abs(amt);
    const f = v => Math.round(v + (t - v) * p);
    return '#' + [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join('');
  }
  // Harder adult levels split colors into tones: more colors means more of them start buried.
  const TONE_BGS = new Set(['sky', 'red', 'teal', 'mint', 'lavender', 'night', 'range']);
  function toneSplit(g, W, H, rows, L, rnd, bgKey, k) {
    const df = difficulty(L);
    const bgTones = !TONE_BGS.has(bgKey) ? 1 : df.bgTones;
    const subjectShade = df.shade;
    const ph = rnd() * 6.28, pv = rnd() * 6.28, cut = (W + H) / 2 + (rnd() - 0.5) * 6;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, c = g[i];
      if (c === null) continue;
      if (rows[y][x] === '.') {
        if (bgTones < 2) continue;
        const v = Math.sin(x / k * 0.32 + ph) * Math.cos(y / k * 0.3 + pv) + Math.sin((x + y) / k * 0.13 + pv) * 0.5;
        if (v > 0.45) g[i] = mixHex(c, 0.2);
        else if (bgTones > 2 && v < -0.6) g[i] = mixHex(c, -0.17);
      } else if (subjectShade) {
        const d = x + y + Math.sin(x / k * 0.9 + ph) * 1.5 * k;
        if (d > cut) g[i] = mixHex(c, -0.2);
        else if (subjectShade === 2 && d < cut - (W + H) * 0.28) g[i] = mixHex(c, 0.2); // Super hard: a third, lighter shade
      }
    }
  }

  // Pictures are scaled up (nearest neighbor, so the pixel art keeps its hard edges):
  // adult designs to 40 blocks on their long side, kid designs to 28.
  const BIG = 40, KID_BIG = 28;
  function upscale(rows, size) {
    const H0 = rows.length, W0 = rows[0].length, k = (size || BIG) / Math.max(W0, H0);
    if (k <= 1) return { rows, k: 1 };
    const W = Math.round(W0 * k), H = Math.round(H0 * k), out = [];
    for (let y = 0; y < H; y++) {
      const src = rows[Math.min(H0 - 1, Math.floor(y * H0 / H))];
      let r = '';
      for (let x = 0; x < W; x++) r += src[Math.min(W0 - 1, Math.floor(x * W0 / W))];
      out.push(r);
    }
    return { rows: out, k };
  }

  // ---------- telling colors apart ----------
  // Distances in OKLab, where equal steps look about equally different.
  const labCache = new Map();
  function lab(hex) {
    if (labCache.has(hex)) return labCache.get(hex);
    const n = parseInt(hex.slice(1), 16), [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const out = [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
    labCache.set(hex, out); return out;
  }
  function labHex(L, a, b) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const f = v => { v = Math.min(1, Math.max(0, v)); v = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055; return Math.round(v * 255).toString(16).padStart(2, '0'); };
    return '#' + f(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) + f(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) + f(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  }
  function colorGap(p, q) { const a = lab(p), b = lab(q); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
  const GAP = 0.105; // closer than this and two tiles are hard to tell apart on a phone
  // Nudge look-alike colors apart, changing each as little as possible. `fixed` colors never move.
  // Colors in `keep` (a picture's own) go first. Any other shade that can't get clear of the rest
  // joins the color it looks most like.
  function separate(colors, fixed, keep) {
    const done = [...(fixed || [])], map = new Map(), own = new Set(keep || []);
    for (const c of [...colors].sort((a, b) => own.has(b) - own.has(a))) {
      const gap = h => done.reduce((m, d) => Math.min(m, colorGap(h, d)), 9);
      let best = c, far = gap(c);
      if (far < GAP) {
        const [L, a, b] = lab(c), C = Math.hypot(a, b), h0 = Math.atan2(b, a);
        let cost = 1e9;
        for (let dL = -0.36; dL <= 0.361; dL += 0.03) for (let dh = -30; dh <= 30; dh += 10) for (const k of [1, 0.7, 1.3]) {
          if (L + dL < 0.3 || L + dL > 0.97) continue;
          const h = h0 + dh * Math.PI / 180, hex = labHex(L + dL, Math.cos(h) * C * k, Math.sin(h) * C * k), g = gap(hex);
          const w = Math.abs(dL) + Math.abs(dh) / 120 + Math.abs(k - 1) * 0.2;
          if (g >= GAP ? w < cost : cost === 1e9 && g > far) { best = hex; far = g; if (g >= GAP) cost = w; }
        }
        if (far < GAP * 0.85 && !own.has(c)) { map.set(c, done.reduce((m, d) => colorGap(c, d) < colorGap(c, m) ? d : m)); continue; }
      }
      map.set(c, best); done.push(best);
    }
    return map;
  }

  function makeLevel(L, rnd, set) {
    const list = (set || 'adult') === 'adult' && isOld(L) ? first : SETS[set || 'adult'];
    const spec = list[L % list.length];
    const adult = (set || 'adult') === 'adult';
    const up = upscale(spec.design.rows, adult ? BIG : KID_BIG);
    const rows = up.rows;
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
    if (adult) toneSplit(g, W, H, rows, L, rnd, spec.bgKey, up.k);
    let out = g;
    if (adult && !isOld(L)) {
      const n = new Map(); for (const c of g) if (c !== null) n.set(c, (n.get(c) || 0) + 1);
      const map = separate([...n.keys()].sort((a, b) => n.get(b) - n.get(a)), null, Object.values(spec.pal));
      out = g.map(c => c === null ? null : map.get(c));
    }
    return { name: spec.label, title: spec.design.name, W, H, g: out };
  }

  window.CC_LEVELS = { count: set => SETS[set || 'adult'].length, makeLevel, difficulty, list: SETS.adult, kidList: SETS.kid, separate, colorGap, isOld, oldBefore: () => oldBefore, setOldBefore: n => { oldBefore = n; } };
})();
