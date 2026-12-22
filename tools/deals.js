// Picks the layout for every level and writes js/deals.js (plus tests/plans.json, a winning line for each).
//   npm run deals            all 200 levels and the daily puzzles
//   npm run deals -- 40 60   only levels 41 to 60, keeping the rest
// Each level is dealt many ways. Bots play every deal, and the one that best fits the level's place on
// the difficulty curve wins, as long as the planner can beat it in the real game with no power-ups.
const path = require('path'), fs = require('fs'), os = require('os');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const [from, to] = [+(process.argv[2] || 0), +(process.argv[3] || 200)];
const PLANS = path.join(ROOT, 'tests/plans.json');

function inPage([L, daily, extra]) {
  const x = L / 199, mix = (a, b) => a + (b - a) * x;
  if (daily) window.__tier = 1; else delete window.__tier;
  const tier = window.CC_LEVELS.difficulty(L).tier;
  // how often random tapping and simple careful play should win: easy going early, less so later
  const want = daily ? [0.35, 0.75] : [[mix(1, 0.55), mix(1, 0.9)], [mix(0.55, 0.15), mix(0.95, 0.6)], [mix(0.25, 0), mix(0.75, 0.25)]][tier];
  const r = mulberry32(L * 31 + (daily ? 7 : 1)), tries = [];
  for (let deal = 1; deal <= (extra ? 96 : 32); deal++) {
    window.__deal = deal;
    const s = Sim.load(buildLevel(L));
    let m = 0; for (let i = 0; i < 12; i++) m += Sim.masher(s, r);
    let off = Math.abs(m / 12 - want[0]);
    if (off > 0.4) { tries.push({ deal, off: off + 1, m: m / 12, c: -1 }); continue; }
    for (let i = 0; i < 12; i++) m += Sim.masher(s, r);
    let c = 0; for (let i = 0; i < 10; i++) c += Sim.careful(s, r);
    off = Math.abs(m / 24 - want[0]) + Math.abs(c / 10 - want[1]);
    tries.push({ deal, off, m: m / 24, c: c / 10 });
    if (off < 0.09 && !extra) break; // close enough (the second go looks at everything)
  }
  tries.sort((a, b) => a.off - b.off);
  for (const t of tries) {
    window.__deal = t.deal;
    const plan = Sim.planner(Sim.load(buildLevel(L)), 16) || Sim.planner(Sim.load(buildLevel(L)), 90);
    if (plan && replay(L, plan) && replay(L, plan)) return { L, daily, deal: t.deal, plan, tier, m: t.m, c: t.c, want };
  }
  return { L, daily, deal: 0, plan: null, tier };
}
// the real game, tapping the planned columns one at a time once everything has settled
function replayPlan(L, plan) {
  level = L; replaying = true; lv = buildLevel(L); resetPlay();
  let k = 0, still = 0;
  for (let n = 0; n < 60000 && state === 'play'; n++) {
    coach = null; pendingCards = []; tut = null;
    const quiet = !ants.length && !flyKeys.length && slots.every(s => !s || (s.sent < s.total ? s.blocked : s.gid && !s.leave)) && !lv.cols.flat().some(t => t.opening);
    still = quiet ? still + 1 : 0; // a waiting crew looks again every 0.2 seconds, so give it time to notice
    if (still > 6 && k < plan.length) { still = 0; const t = lv.cols[+plan[k]][0]; if (!t || !takeTile(t)) return false; k++; }
    rushLast = 0; rushN = 0; // Rush runs on the wall clock, which would make replays differ
    update(0.05);
    if (lv.remaining === 0) return true;
  }
  return false;
}
async function gamePage(browser) {
  const p = await browser.newPage();
  await p.goto('file://' + path.join(ROOT, 'index.html'));
  await p.waitForFunction(() => window.__cc && window.__cc.lv);
  await p.addScriptTag({ path: path.join(__dirname, 'sim.js') });
  await p.addScriptTag({ content: `var replay = ${replayPlan}; frame = () => { }; persist = () => { }; window.CC_LEVELS.setOldBefore(0);` });
  return p;
}
module.exports = { gamePage };
if (require.main === module) (async () => {
  const browser = await chromium.launch(), jobs = [], rows = [];
  for (let L = from; L < to; L++) jobs.push([L, false], [L, true]);
  const total = jobs.length;
  await Promise.all(Array.from({ length: Math.max(1, os.cpus().length) }, async () => {
    const p = await gamePage(browser);
    while (jobs.length) { const j = jobs.shift(); let r = await p.evaluate(inPage, [...j, false]); if (!r.plan) r = await p.evaluate(inPage, [...j, true]); rows.push(r); if (rows.length % 20 === 0) console.log(`${rows.length} of ${total}`); }
  }));
  await browser.close();
  global.window = {}; require('../js/deals.js');
  const D = global.window.CC_DEALS, plans = fs.existsSync(PLANS) ? JSON.parse(fs.readFileSync(PLANS)) : { levels: [], daily: [] };
  for (const r of rows) { const k = r.daily ? 'daily' : 'levels'; D[k][r.L] = r.deal; plans[k][r.L] = r.plan; }
  fs.writeFileSync(path.join(ROOT, 'js/deals.js'), `// Written by tools/deals.js: which layout each level uses. Rerun "npm run deals" after changing pictures,\n// puzzles or difficulty, or the layouts here stop being the ones the bots tested.\nwindow.CC_DEALS = {\n  levels: [${D.levels}],\n  daily: [${D.daily}]\n};\n`);
  fs.writeFileSync(PLANS, JSON.stringify(plans));
  const missing = rows.filter(r => !r.plan).map(r => (r.daily ? 'daily ' : '') + (r.L + 1));
  console.log(missing.length ? 'NO WINNABLE LAYOUT: ' + missing : 'Every layout is proven winnable.');
  for (const [name, f] of [['Normal', r => !r.daily && r.tier === 0], ['Hard', r => !r.daily && r.tier === 1], ['Super hard', r => !r.daily && r.tier === 2], ['Daily', r => r.daily]])
    for (let b = 0; b < 200; b += 50) { const g = rows.filter(r => f(r) && r.plan && r.L >= b && r.L < b + 50); if (g.length) { const avg = k => Math.round(g.reduce((n, r) => n + Math.max(0, k(r)), 0) / g.length * 100) + '%'; console.log(`${name} ${b + 1}-${b + 50}: random ${avg(r => r.m)} (aim ${avg(r => r.want[0])}), careful ${avg(r => r.c)} (aim ${avg(r => r.want[1])})`); } }
})();
