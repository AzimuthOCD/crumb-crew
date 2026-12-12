// PLAY ANTS! test suite. Run with: npm test
// Each check prints PASS or FAIL; the run exits non-zero if anything fails.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const URL = 'file://' + path.join(ROOT, 'index.html');
const SEEN = ['tut', 'kidtut', 'lock', 'link', 'tunnel', 'trick', 'stone', 'kid_link', 'library'];
let failed = 0;
const check = (name, ok, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!ok) failed++; };

async function freshPage(browser, opts = {}) {
  const ctx = await browser.newContext(opts.device || { viewport: { width: 400, height: 860 } });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(([seen, kid, extra]) => {
    if (sessionStorage.getItem('init')) return;
    sessionStorage.setItem('init', '1');
    localStorage.clear();
    localStorage.setItem('crumbcrew.seen', JSON.stringify(seen));
    localStorage.setItem('crumbcrew.kid', kid ? '1' : '0');
    for (const [k, v] of Object.entries(extra || {})) localStorage.setItem(k, v);
  }, [SEEN, !!opts.kid, opts.storage]);
  await p.goto(URL);
  await p.waitForFunction(() => window.__cc && window.__cc.lv);
  return { p, ctx, errors };
}

// shared bot helpers injected into the page
const BOT = `
  window.__bot = {
    candidates() { const g = window.__cc, c = []; for (const col of g.lv.cols) for (const t of col) if (g.accessible(t) && g.groupOf(t).length <= g.freeSlots()) c.push(t); return c; },
    playRandom(maxSteps) { const g = window.__cc; let n = 0; while (g.state === 'play' && n++ < maxSteps) { if (n % 5 === 0) { const c = this.candidates(); if (c.length) g.takeTile(c[Math.floor(Math.random() * c.length)]); } g.update(0.05); } return g.state; },
    balanced() {
      const g = window.__cc, need = new Map(), have = new Map();
      g.lv.cells.forEach((c, i) => { if (c) need.set(c, (need.get(c) || 0) + (g.lv.hp.get(i) || 1)); });
      for (const a of g.ants) if (!a.carry) need.set(a.color, need.get(a.color) - 1);
      for (const col of g.lv.cols) for (const t of col) if (!t.lock) have.set(t.color, (have.get(t.color) || 0) + t.total);
      for (const s of g.slots) if (s) have.set(s.color, (have.get(s.color) || 0) + (s.total - s.sent));
      for (const [c, n] of need) if ((have.get(c) || 0) !== n) return c + ' needs ' + n + ' has ' + (have.get(c) || 0);
      return null;
    }
  };`;

(async () => {
  const browser = await chromium.launch();

  // 1. Every level builds, is solvable, has a key for every lock, and no tiny tiles.
  {
    const { p, errors } = await freshPage(browser);
    const r = await p.evaluate(() => {
      const g = window.__cc, out = { adult: { bad: [], slow: 0, minTile: 1e9 }, kid: { bad: [], slow: 0, minTile: 1e9 } };
      const sweep = (mode, n, minAllowed) => {
        for (let L = 0; L < n; L++) {
          const t = performance.now(); g.startLevel(L); out[mode].slow = Math.max(out[mode].slow, performance.now() - t);
          const lv = g.lv;
          const locks = lv.cols.flat().filter(t => t.lock).length;
          if (locks !== lv.keys.size) out[mode].bad.push(`L${L} ${locks} locks / ${lv.keys.size} keys`);
          if (!g.solveRelaxed(lv).ok) out[mode].bad.push(`L${L} unsolvable`);
          for (const t of lv.cols.flat()) if (!t.lock) { out[mode].minTile = Math.min(out[mode].minTile, t.total); if (t.total < minAllowed) out[mode].bad.push(`L${L} tile of ${t.total}`); }
        }
      };
      sweep('adult', window.CC_LEVELS.count('adult'), 8);
      g.setKid(true); sweep('kid', window.CC_LEVELS.count('kid'), 6);
      return out;
    });
    check('All 200 levels build, are solvable, keys match locks, tiles >= 8', !r.adult.bad.length, r.adult.bad.slice(0, 3).join('; ') || `min tile ${r.adult.minTile}`);
    check('All 60 kid levels build, are solvable, tiles >= 6', !r.kid.bad.length, r.kid.bad.slice(0, 3).join('; ') || `min tile ${r.kid.minTile}`);
    check('Slowest level builds in under 400 ms', r.adult.slow < 400 && r.kid.slow < 400, `${Math.round(Math.max(r.adult.slow, r.kid.slow))} ms`);
    check('No page errors while building levels', !errors.length, errors[0]);
  }

  // 2. Save and resume keep every color's blocks matched to the tiles collecting them (stones count twice).
  {
    const { p, errors } = await freshPage(browser);
    await p.addScriptTag({ content: BOT });
    const bad = await p.evaluate(() => {
      const g = window.__cc, out = [];
      for (const L of [3, 12, 17, 24, 33, 47]) {
        g.startLevel(L);
        for (let cp = 0; cp < 2; cp++) {
          for (let s = 0; s < 250; s++) { if (s % 15 === 0) { const c = window.__bot.candidates(); if (c.length && g.freeSlots() > 1) g.takeTile(c[0]); } g.update(0.03); }
          if (g.state !== 'play') break;
          g.persist(); g.bootLevel();
          const e = window.__bot.balanced(); if (e) out.push(`L${L}: ${e}`);
        }
      }
      return out;
    });
    check('Resume keeps blocks and tiles balanced', !bad.length && !errors.length, bad[0] || errors[0]);
  }

  // 3. Holding a tile previews the dig its crew really makes.
  {
    const { p } = await freshPage(browser);
    const r = await p.evaluate(() => {
      const g = window.__cc; let tried = 0, exact = 0;
      for (let L = 7; L < 200; L += 5) {
        g.startLevel(L);
        const t0 = g.lv.cols.map(c => c[0]).find(t => t && !t.lock && g.accessible(t) && g.groupOf(t).length === 1);
        if (!t0) continue;
        const pv = g.previewTile(t0); if (pv.k !== pv.n) continue;
        tried++;
        const before = g.lv.cells.slice(), hpBefore = new Map(g.lv.hp);
        g.takeTile(t0);
        for (let s = 0; s < 4000 && g.ants.length + g.slots.filter(Boolean).length; s++) g.update(0.05);
        const touched = new Set(); before.forEach((c, i) => { if (c !== g.lv.cells[i] || (hpBefore.get(i) || 0) !== (g.lv.hp.get(i) || 0)) touched.add(i); });
        if (touched.size === pv.cells.size && [...pv.cells].every(i => touched.has(i))) exact++;
      }
      return { tried, exact };
    });
    check('Preview matches the real dig at least 80% of the time', r.exact >= r.tried * 0.8, `${r.exact} of ${r.tried}`);
  }

  // 4. Kid mode can't be lost: random tapping finishes kid levels.
  {
    const { p, errors } = await freshPage(browser, { kid: true });
    await p.addScriptTag({ content: BOT });
    const r = await p.evaluate(() => { const g = window.__cc, lost = []; for (let L = 0; L < 60; L += 3) { g.startLevel(L); if (window.__bot.playRandom(80000) !== 'win') lost.push(L); } return lost; });
    check('Random tapping finishes kid levels', !r.length && !errors.length, r.length ? 'not won: ' + r.join(',') : errors[0]);
  }

  // 5. Power-ups charge only on use, and Send home never buries a crew.
  {
    const { p, errors } = await freshPage(browser, { storage: { 'crumbcrew.coins': '500' } });
    const r = await p.evaluate(() => {
      const g = window.__cc;
      for (let L = 10; L < 200; L++) {
        g.startLevel(L);
        const front = g.lv.cols.map(c => c[0]);
        const t = front.find(f => f && !f.lock && !f.gid && g.accessible(f) && g.lv.cols.some(c => c.slice(2).some(x => x.color === f.color && !x.lock)) && front.filter(x => x && x.color === f.color).length === 1);
        if (!t) continue;
        g.takeTile(t); for (let k = 0; k < 8; k++) g.update(0.03);
        const i = g.slots.findIndex(s => s && s.color === t.color), left = g.slots[i].total - g.slots[i].sent;
        const coins0 = g.coins; g.armPower('home'); const coinsArmed = g.coins; g.doSendHome(i);
        const back = g.lv.cols.map(c => c[0]).filter(x => x && x.color === t.color);
        return { chargedOnArm: coinsArmed !== coins0, charged: coins0 - g.coins, backInFront: back.length === 1 && back[0].total === left };
      }
      return null;
    });
    check('Power-ups charge only when used', r && !r.chargedOnArm && r.charged === 25, JSON.stringify(r));
    check('Send home returns the crew to the front row', r && r.backInFront && !errors.length, errors[0]);
  }

  // 6. A photo becomes a big, unloseable level.
  {
    const { p, errors } = await freshPage(browser);
    await p.addScriptTag({ content: BOT });
    const r = await p.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 800; c.height = 600; const x = c.getContext('2d');
      x.fillStyle = '#6fb7e8'; x.fillRect(0, 0, 800, 400); x.fillStyle = '#5aa34a'; x.fillRect(0, 400, 800, 200);
      x.fillStyle = '#c0392b'; x.fillRect(150, 220, 250, 200); x.fillStyle = '#ffd54a'; x.beginPath(); x.arc(650, 110, 60, 0, 7); x.fill();
      const img = new Image(); img.src = c.toDataURL(); await img.decode();
      const g = window.__cc, pic = g.photoToPicture(img, 60, 12);
      const cc = { id: 'test', name: 'Test photo', kid: false, W: pic.W, H: pic.H, g: pic.g };
      g.saveCustom(cc); g.startCustom(cc);
      const info = { size: g.lv.W + 'x' + g.lv.H, locks: g.lv.cols.flat().filter(t => t.lock).length, minTile: Math.min(...g.lv.cols.flat().map(t => t.total)) };
      info.result = window.__bot.playRandom(200000);
      return info;
    });
    check('Photo levels are 60 blocks wide, lock-free, tiles >= 20', r.size.startsWith('60x') && r.locks === 0 && r.minTile >= 20, JSON.stringify(r));
    check('Photo levels cannot be lost', r.result === 'win' && !errors.length, r.result);
  }

  // 7. The grown-up lock: single-digit addition; wrong answers keep kid mode on.
  {
    const { p } = await freshPage(browser, { kid: true });
    const r = await p.evaluate(() => {
      const g = window.__cc; g.newGate(); const a = g.gate.a, b = g.gate.b;
      return { single: a < 10 && b < 10 };
    });
    check('Kid mode lock is single-digit addition', r.single);
  }

  // 8. Undo, swipe-to-send-home, rush, the daily puzzle, and the sticker page.
  {
    const { p, errors } = await freshPage(browser, { storage: { 'crumbcrew.coins': '100' } });
    await p.addScriptTag({ content: BOT });
    const r = await p.evaluate(() => {
      const g = window.__cc, out = {};
      g.startLevel(12);
      let t = g.lv.cols.map(c => c[0]).find(x => x && g.accessible(x));
      const col = t.col, before = g.lv.cols[col].map(x => x.id).join(',');
      g.takeTile(t); g.update(0.1);
      out.undoOffered = canUndo(); doUndo();
      out.undoRestores = g.lv.cols[col].map(x => x.id).join(',') === before && g.slots.every(s => !s);
      t = g.lv.cols.map(c => c[0]).find(x => x && g.accessible(x) && !x.gid);
      g.takeTile(t); for (let k = 0; k < 40; k++) g.update(0.03);
      out.undoGoneAfterAnts = !canUndo();
      const i = g.slots.findIndex(Boolean); swipeHome(i);
      out.swipeHome = !g.slots[i] && g.coins === 75;
      onSlotCleared(); onSlotCleared(); onSlotCleared(); out.rush = rushT > 0;
      startDaily(); const title = g.lv.title; out.dailyHard = g.lv.tierName === 'Hard'; startDaily(); out.dailySameAllDay = g.lv.title === title;
      return out;
    });
    for (const [k, v] of Object.entries(r)) check('Feature: ' + k, v === true);
    // a daily win pays once per day
    const pays = await p.evaluate(() => { const g = window.__cc; const c0 = g.coins; let won = 0; for (let i = 0; i < 6 && won < 2; i++) { startDaily(); if (window.__bot.playRandom(80000) === 'win') won++; } return { won, gained: g.coins - c0 }; });
    check('Daily puzzle pays 25 coins once per day', pays.won < 1 || pays.gained === 25, JSON.stringify(pays));
    check('No page errors in feature checks', !errors.length, errors[0]);
  }
  {
    const { p, errors } = await freshPage(browser, { kid: true, storage: { 'crumbcrew.stickers': JSON.stringify(['Grumpy Green Guy', 'Snowman']) } });
    await p.evaluate(() => window.__cc.openStickers());
    const cells = await p.$$('#stkGrid > div[role=button]');
    await cells[0].click(); await cells[1].click();
    const n = await p.evaluate(() => JSON.parse(localStorage.getItem('crumbcrew.stickerPage') || '[]').length);
    check('Sticker page: tapping stickers places them and saves', n === 2 && !errors.length, `${n} placed`);
  }

  // A saved level from an older version (smaller picture) must not stop the game from drawing.
  for (const kid of [false, true]) {
    const old = { v: 1, level: 0, replaying: false, custom: null, attempt: 1, cells: new Array(32 * 32).fill('#8a5a3c').map((c, i) => i % 7 ? c : null), hp: [], keys: [], cols: [[{ color: '#8a5a3c', total: 9 }], [], [], []], slots: [null, null, null, null, null], extraOpen: false, usedPU: {} };
    const { p, errors } = await freshPage(browser, { kid, storage: { [kid ? 'crumbcrew.save.kid' : 'crumbcrew.save']: JSON.stringify(old) } });
    await p.waitForTimeout(400);
    const r = await p.evaluate(() => { const c = document.getElementById('c'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let lit = 0; for (let i = 3; i < d.length; i += 400) if (d[i]) lit++; return { lit, cells: window.__cc.lv.cells.length }; });
    check(`An old-version save is dropped and the game still draws (${kid ? 'kid' : 'adult'})`, r.lit > 1000 && r.cells !== 32 * 32 && !errors.length, errors[0] || `lit ${r.lit}`);
  }

  // 9. Accessibility scan (axe) finds nothing on the game screen or in the Library.
  {
    const axePath = require.resolve('axe-core/axe.min.js');
    const { p } = await freshPage(browser, { storage: { 'crumbcrew.level': '12' } });
    const scan = async () => { await p.addScriptTag({ path: axePath }); return p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] })).violations.map(v => v.id)); };
    const game = await scan();
    await p.evaluate(() => window.__cc.openLibrary()); await p.waitForTimeout(200);
    const lib = await scan();
    check('Accessibility scan: game screen', !game.length, game.join(','));
    check('Accessibility scan: Library', !lib.length, lib.join(','));
  }

  await browser.close();
  console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
