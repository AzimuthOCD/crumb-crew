'use strict';
// PLAY ANTS! Game state: teaching, stars and stickers, your own levels, resume, sound and haptics, power-ups, and the per-frame update.
// Loaded in order after levels.js: levelgen, state, render, screens, input (they share one global scope).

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
function swipeHome(i) {
  const sl = slots[i];
  if (kid || state !== 'play' || !sl || sl.sent >= sl.total || sl.leave) return;
  if (usedPU.home) { showToast('Send home is used up for this level.'); return; }
  if (coins < 25) { showToast(`Send home costs 25 coins. You have ${coins}.`); return; }
  doSendHome(i);
}
function doSendHome(i) {
  const sl = slots[i];
  slots[i] = null;
  if (sl.gid) for (const o of slots) if (o && o !== sl && o.gid === sl.gid) o.gid = 0; // the partner carries on alone
  let ci = 0;
  for (let c = 1; c < 4; c++) if (lv.cols[c].length < lv.cols[ci].length) ci = c;
  returnToTray(sl.color, sl.total - sl.sent, ci);
  const p = slotPos(i);
  fx.push({ kind: 'pop', x: p.x + SLOT.s / 2, y: p.y + SLOT.s / 2, color: sl.color, t: 0, life: 0.45 });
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
  if (lv.daily) return `Daily puzzle, ${lv.title}, Hard. Keys: 1 to 4 send a column's front tile; R restart; L library.`;
  if (lv.customId) return `Your level: ${lv.title}${kid ? ', kid mode' : ''}. Keys: 1 to 4 send a column's front tile; R restart; L library.`;
  return `${replaying ? 'Replay of level' : 'Level'} ${level % total + 1}: ${lv.title}${tier}${kid ? ', kid mode' : ''}. ` +
    `Keys: 1 to 4 send a column's front tile, hold to see its blocks; 5 to 8 power-ups; R restart; L library;${kid ? '' : ' C shop;'} S sound; F speed.`;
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
  kid = on; // the level on screen still belongs to the other mode (lv.kid) until bootLevel swaps it
 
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
// The first time this version runs, remember where you were: levels you'd already reached keep the
// picture and layout you knew, and the new ones start after that.
(() => {
  let mix = loadJSON('crumbcrew.mix', null);
  if (mix === null) {
    let at = 0; try { at = parseInt(localStorage.getItem('crumbcrew.level') || '0', 10) || 0; } catch (e) { }
    const s = loadJSON('crumbcrew.save', null);
    mix = { from: s && s.level === at ? at + 1 : at };
    try { localStorage.setItem('crumbcrew.mix', JSON.stringify(mix)); } catch (e) { }
  }
  window.CC_LEVELS.setOldBefore(mix.from || 0);
})();
function saveJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
let starMap = loadJSON('crumbcrew.stars', {});
let stickers = new Set(loadJSON('crumbcrew.stickers', []));
const PERFECT_BONUS = 15;
// ---------- shop: things to spend coins on, just for looks ----------
const SHOP = [
  { kind: 'hat', title: 'Hats', note: 'Every ant wears it.', items: [
    { id: '', name: 'No hat', price: 0 }, { id: 'cap', name: 'Ball cap', price: 75 }, { id: 'hard', name: 'Hard hat', price: 100 }, { id: 'party', name: 'Party hat', price: 100 },
    { id: 'cowboy', name: 'Cowboy hat', price: 125 }, { id: 'santa', name: 'Santa hat', price: 150 }, { id: 'shako', name: 'Parade shako', price: 200 }, { id: 'crown', name: 'Crown', price: 300 }] },
  { kind: 'ants', title: 'Nest ants', note: 'The three that hang around the nest. Crews keep their own colors.', items: [
    { id: '', name: 'Honey', price: 0, colors: ['#d39a4a'] }, { id: 'fire', name: 'Fire ants', price: 75, colors: ['#e5482f'] }, { id: 'ocean', name: 'Ocean', price: 75, colors: ['#2f8fe8'] }, { id: 'mint', name: 'Mint', price: 75, colors: ['#4fd1a0'] },
    { id: 'camo', name: 'Woodland', price: 125, colors: ['#6b7a3a', '#8a6a3f', '#4c5728'] }, { id: 'flag', name: 'Red, white and blue', price: 175, colors: ['#e5262f', '#f4f1ea', '#2f6fd0'] }, { id: 'neon', name: 'Neon', price: 200, colors: ['#ff4fa3', '#c6ff3f', '#3fe8ff'] }, { id: 'gold', name: 'Solid gold', price: 300, colors: ['#ffc21f'] }] },
  { kind: 'theme', title: 'Nest', note: 'The dirt your colony lives in.', items: [
    { id: '', name: 'Topsoil', price: 0, ui: { ...UI } },
    { id: 'night', name: 'Night camp', price: 150, ui: { soil: '#1c2440', soilDeep: '#10162b', loam: '#2c3860', loamHi: '#3d4c7c', chamber: '#0a0e1d', nook: '#151c35' } },
    { id: 'forest', name: 'Forest floor', price: 150, ui: { soil: '#20301f', soilDeep: '#121d12', loam: '#30472e', loamHi: '#42603f', chamber: '#0b130b', nook: '#182617' } },
    { id: 'clay', name: 'Red clay', price: 150, ui: { soil: '#4a2018', soilDeep: '#2c110c', loam: '#663024', loamHi: '#824132', chamber: '#1e0a07', nook: '#381711' } },
    { id: 'reef', name: 'Deep reef', price: 200, ui: { soil: '#12343a', soilDeep: '#0a2024', loam: '#1d4b53', loamHi: '#2b646e', chamber: '#061518', nook: '#0f2a2f' } },
    { id: 'berry', name: 'Berry patch', price: 200, ui: { soil: '#38193a', soilDeep: '#210d23', loam: '#502854', loamHi: '#6a3a6e', chamber: '#160817', nook: '#2b132d' } },
    { id: 'steel', name: 'Steel range', price: 250, ui: { soil: '#2a2e35', soilDeep: '#181b20', loam: '#3b414b', loamHi: '#505865', chamber: '#0f1114', nook: '#21252b' } }] }
];
const shop = Object.assign({ own: [], hat: '', ants: '', theme: '' }, loadJSON('crumbcrew.shop', {}));
const shopItem = (kind, id) => { const items = SHOP.find(s => s.kind === kind).items; return items.find(i => i.id === id) || items[0]; };
const owns = (kind, item) => !item.price || shop.own.includes(kind + ':' + item.id);
function applyLook() {
  Object.assign(UI, shopItem('theme', '').ui, shopItem('theme', shop.theme).ui);
  document.documentElement.style.background = document.body.style.background = UI.soilDeep;
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = UI.soilDeep;
  if (lv) lv.version = (lv.version || 0) + 1; // redraw the saved board layer
}
// Wear it, buying it first if need be. Returns how many coins short you are (0 means done).
function chooseLook(kind, item) {
  if (!owns(kind, item)) {
    if (coins < item.price) return item.price - coins;
    coins -= item.price; saveCoins(); shop.own.push(kind + ':' + item.id);
  }
  shop[kind] = item.id; saveJSON('crumbcrew.shop', shop); applyLook();
  return 0;
}
applyLook();
function scoreWin() {
  winInfo = null;
  if (lv.daily) { winInfo = { daily: finishDaily() }; return; }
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
// Tries at your current level are remembered, so leaving and coming back never counts as a first try.
const triesKey = () => kid ? 'crumbcrew.tries.kid' : 'crumbcrew.tries';
function savedTries(L) { const t = loadJSON(triesKey(), null); return t && t.L === L ? t.n : 1; }
function saveTries(L, n) { saveJSON(triesKey(), { L, n }); }
function startLevel(L, replay, retry) {
  if (replay) parkLevel();
  attempt = retry && L === level ? attempt + 1 : replay ? 1 : savedTries(L);
  level = L;
  replaying = !!replay;
  dropSave(sideKey());
  if (!replaying) {
    dropSave(mainKey());
    saveTries(L, attempt);
    try { localStorage.setItem(levelKey(), String(L)); } catch (e) { }
  }
  lv = buildLevel(L);
  resetPlay();
}
function hashStr(t) { let h = 7; for (const ch of String(t)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); }
function resetPlay() {
  slots = new Array(SLOT.n).fill(null);
  ants = []; claimed = new Claims(); state = 'play'; undo = null; parts = []; rushN = 0; rushT = 0; extraOpen = kid || !!(lv && lv.easy); armed = null; usedPU = {}; holdColor = null; preview = null;
  stuckT = 0; winT = 0; fx = []; flyKeys = []; confetti = []; autoFast = false; introT = 0;
  planTeaching();
  setLabel();
  announce(describe().split('. Keys')[0]);
  const ct0 = colTargets(); for (let c = 0; c < 4; c++) colX[c] = ct0[c];
  galN = slotCount();
}
// ---------- daily puzzle: one Hard puzzle a day, timed, with a streak ----------
function todayKey() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function dailyState() { return loadJSON('crumbcrew.daily', { last: '', streak: 0, times: {} }); }
function dailyDoneToday() { return dailyState().last === todayKey(); }
// always a Hard puzzle, and the same picture for every player whatever level they're on
function dailyLevel(L) {
  const C = window.CC_LEVELS, was = C.oldBefore();
  window.__tier = 1; C.setOldBefore(0);
  try { return buildLevel(L); } finally { delete window.__tier; C.setOldBefore(was); }
}
function startDaily(retry, key) {
  parkLevel();
  const day = key || todayKey();
  attempt = retry ? attempt + 1 : 1;
  replaying = true;
  dropSave(sideKey());
  const L = hashStr('daily ' + day) % window.CC_LEVELS.count('adult');
  lv = dailyLevel(L);
  lv.daily = day;
  resetPlay();
  lv.dailyTime = 0; // seconds of actual play; pauses don't count
}
function finishDaily() {
  const st = dailyState(), day = lv.daily, secs = Math.round(lv.dailyTime || 0);
  const first = st.last !== day;
  if (first) {
    const y = new Date(); y.setDate(y.getDate() - 1);
    const yk = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
    st.streak = st.last === yk ? st.streak + 1 : 1;
    st.last = day;
    coins += 25; saveCoins();
  }
  st.times[day] = Math.min(st.times[day] || 1e9, secs);
  saveJSON('crumbcrew.daily', st);
  return { secs, first, streak: st.streak, bonus: first ? 25 : 0 };
}
function fmtTime(s) { return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
function shareDaily(d) {
  const text = `PLAY ANTS! daily puzzle ${lv.daily}: done in ${fmtTime(d.secs)}${d.streak > 1 ? `, ${d.streak}-day streak` : ''}.`;
  if (navigator.share) navigator.share({ text }).catch(() => { });
  else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => showToast('Copied. Paste it anywhere.'), () => { });
}

// restart whatever you're playing (a level, a replay, or one of your own)
function restartCurrent() { if (lv && lv.daily) { startDaily(true, lv.daily); return; } if (lv && lv.customId && customById(lv.customId)) startCustom(customById(lv.customId), true); else startLevel(level, replaying, true); }

// ---------- your own levels ----------
function customList() { return loadJSON('crumbcrew.custom', []); }
function customById(id) { return customList().find(c => c.id === id) || null; }
const MAX_PHOTOS = 30; // per mode; each photo level takes about 30 KB of storage
function saveCustom(c) {
  let all = customList().filter(x => x.id !== c.id);
  all.unshift(c);
  const mine = all.filter(x => !!x.kid === !!c.kid);
  if (mine.length > MAX_PHOTOS) { const drop = new Set(mine.slice(MAX_PHOTOS).map(x => x.id)); all = all.filter(x => !drop.has(x.id)); }
  saveJSON('crumbcrew.custom', all);
}
function deleteCustom(id) { saveJSON('crumbcrew.custom', customList().filter(x => x.id !== id)); }
function startCustom(c, retry) {
  parkLevel();
  attempt = retry ? attempt + 1 : 1;
  replaying = true; // your own levels never move progress or pay coins
  dropSave(sideKey());
  lv = buildLevel(kid ? 5 : 20, { name: c.name, title: c.name, W: c.W, H: c.H, g: c.g.slice() });
  lv.customId = c.id;
  lv.easy = true;
  resetPlay();
}

// ---------- resume: the level in progress survives closing the app ----------
// Two saves per mode: your current level, and whatever you're playing on the side (daily, replay,
// photo). Starting something on the side parks your level so you can come back to it.
const mainKey = () => kid ? 'crumbcrew.save.kid' : 'crumbcrew.save';
const sideKey = () => mainKey() + '.side';
function saveKey() { return replaying ? sideKey() : mainKey(); }
function dropSave(k) { try { localStorage.removeItem(k); } catch (e) { } }
function parkLevel() { if (lv && !replaying) persist(); }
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
  return { v: 1, level, replaying, custom: lv.customId || null, daily: lv.daily || null, dailyTime: lv.dailyTime || 0, attempt, cells, hp: [...o.hp], keys: [...keys], cols, slots: sl, extraOpen, usedPU };
}
function persist() {
  if (!lv || lv.kid !== kid) return;
  const snap = snapshot();
  try { if (snap) localStorage.setItem(saveKey(), JSON.stringify(snap)); } catch (e) { }
}
function resumeFrom(snap) {
  if (snap.daily) { if (snap.daily !== todayKey()) return false; startDaily(false, snap.daily); lv.dailyTime = snap.dailyTime || 0; }
  else if (snap.custom) { const c = customById(snap.custom); if (!c) return false; startCustom(c); }
  else startLevel(snap.level, snap.replaying);
  if (!saveFits(snap, lv)) return false;
  attempt = snap.attempt || 1;
  lv.cells = snap.cells;
  lv.keys = new Map(snap.keys);
  lv.hp = new Map(snap.hp || []);
  lv.version = (lv.version || 0) + 1;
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
// A save from an older version can describe a different picture, so only resume one that fits:
// every block left is where this level has it, every color has exactly the ants it needs, and every
// lock has its key.
const HEX = /^#[0-9a-f]{6}$/i;
function saveFits(snap, fresh) {
  if (!Array.isArray(snap.cells) || snap.cells.length !== fresh.cells.length) return false;
  if (!snap.cells.every((c, i) => c === null || (typeof c === 'string' && HEX.test(c) && c === fresh.cells[i]))) return false;
  if (!Array.isArray(snap.cols) || snap.cols.length !== fresh.cols.length || !Array.isArray(snap.slots)) return false;
  const ok = t => t && typeof t.color === 'string' && HEX.test(t.color) && t.total > 0;
  const lockOk = t => t && KEYS[t.lock] && (snap.keys || []).some(e => e[1] === t.lock); // lock tiles have no color
  if (!snap.cols.every(c => Array.isArray(c) && c.every(t => t && t.lock ? lockOk(t) : ok(t)))) return false;
  if (!snap.slots.every(x => x === null || ok(x))) return false;
  const n = fresh.cells.length, inGrid = k => Number.isInteger(k) && k >= 0 && k < n;
  if (!(snap.hp || []).every(e => Array.isArray(e) && inGrid(e[0]))) return false;
  if (!(snap.keys || []).every(e => Array.isArray(e) && inGrid(e[0]))) return false;
  const need = new Map(), hp = new Map(snap.hp || []);
  snap.cells.forEach((c, i) => { if (c !== null) need.set(c, (need.get(c) || 0) + (hp.get(i) || 1)); });
  const send = (c, k) => need.set(c, (need.get(c) || 0) - k);
  for (const t of snap.cols.flat()) if (!t.lock) send(t.color, t.total);
  for (const x of snap.slots) if (x) send(x.color, x.total - x.sent);
  return [...need.values()].every(v => v === 0);
}
function dropSaves() { for (const k of ['crumbcrew.save', 'crumbcrew.save.kid']) { dropSave(k); dropSave(k + '.side'); } }
// open the mode you're in: resume the saved level if there is one, otherwise start fresh
function bootLevel() { if (!resumeKey(sideKey())) backToLevel(); }
// your own level, right where you left it
function backToLevel() { if (!resumeKey(mainKey())) startLevel(savedLevel()); }
function resumeKey(k) {
  const snap = loadJSON(k, null);
  if (!snap || snap.v !== 1) return false;
  try { if (resumeFrom(snap)) { announce('Picked up where you left off.'); return true; } } catch (e) { }
  dropSave(k); // it doesn't fit this version, so let it go
  return false;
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
  // remember where each tile came from, so a quick tap can be undone
  const from = g.map(m => ({ m, col: m.col, idx: lv.cols[m.col].indexOf(m) }));
  g.forEach((m, k) => {
    const p = tilePos(m);
    slots[idxs[k]] = {
      color: m.color, total: m.total, sent: 0, done: 0, cool: UNDO_WINDOW + 0.1 * k, blocked: false,
      gid: m.gid, anim: 0, fromX: p.x + TRAY.s / 2, fromY: p.y + TRAY.s / 2, leave: 0
    };
    const col = lv.cols[m.col];
    col.splice(col.indexOf(m), 1);
  });
  undo = { slots: idxs.map(i => slots[i]), from };
  return true;
}
// ---------- undo ----------
const UNDO_WINDOW = 0.55; // seconds after the tile lands before its first ant leaves
let undo = null;
function canUndo() { return !!undo && state === 'play' && undo.slots.every(sl => slots.includes(sl) && sl.sent === 0 && !sl.blocked && !sl.leave); }
function doUndo() {
  if (!canUndo()) return;
  for (const sl of undo.slots) slots[slots.indexOf(sl)] = null;
  // put tiles back where they were, lowest position first so indexes line up
  for (const f of undo.from.slice().sort((a, b) => a.idx - b.idx)) { f.m.col = f.col; f.m.ry = f.idx; lv.cols[f.col].splice(Math.min(f.idx, lv.cols[f.col].length), 0, f.m); }
  undo = null;
  announce('Undone.');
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
  // a leftover too small for a tile of its own joins a crew of its color that's already waiting,
  // or borrows enough ants from the other tiles of its color
  const min = lv.minTile || 1;
  if (n < min) {
    const waiting = slots.find(s => s && s.color === color && s.sent < s.total);
    if (waiting) { waiting.total += n; waiting.land = 1; return; }
    const same = lv.cols.flat().filter(t => !t.lock && t.color === color).sort((a, b) => b.total - a.total);
    if (same.reduce((k, t) => k + t.total - min, 0) >= min - n) {
      for (const t of same) { const k = Math.min(min - n, t.total - min); t.total -= k; n += k; }
    } else if (same.length) {
      const t = same.find(x => !x.gid) || same[0];
      for (const m of groupOf(t)) m.gid = 0;
      n += t.total; lv.cols[t.col].splice(lv.cols[t.col].indexOf(t), 1);
    }
  }
  lv.cols[ci].unshift({ id: tileId++, color, total: n, gid: 0, lock: null, col: ci, ry: -1 });
}
function rescue() {
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (!s || s.sent >= s.total || !s.blocked) continue;
    slots[i] = null;
    if (s.gid) for (const o of slots) if (o && o !== s && o.gid === s.gid) o.gid = 0; // partner may clear alone now
    let ci = 0;
    for (let c = 1; c < 4; c++) if (lv.cols[c].length < lv.cols[ci].length) ci = c;
    returnToTray(s.color, s.total - s.sent, ci);
    const p = slotPos(i);
    fx.push({ kind: 'pop', x: p.x + SLOT.s / 2, y: p.y + SLOT.s / 2, color: s.color, t: 0, life: 0.45 });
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
// ---------- particles: crumbs when a block is grabbed, sparkles when a slot clears ----------
let parts = [];
function crumbs(x, y, color, n) { if (reduceMotion) return; for (let i = 0; i < n; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 60, g: 320, t: 0, life: 0.45, size: 2 + Math.random() * 2, color }); }
function sparkle(x, y, color) { if (reduceMotion) return; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; parts.push({ x, y, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, g: 0, t: 0, life: 0.5, size: 3, color: i % 2 ? color : '#f2dcc2' }); } }
function stepParts(dt) { for (const p of parts) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; } parts = parts.filter(p => p.t < p.life); }
// ---------- live ants: a few wander by the nest; tap one and it waves ----------
const idleAnts = [0, 1, 2].map(i => ({ x: 150 + i * 50, y: 448, tx: 150 + i * 50, ty: 448, ang: 0, step: i, wave: 0, color: '#d39a4a', carry: false }));
function stepIdleAnts(dt) {
  for (const a of idleAnts) {
    a.step += dt * 10;
    if (a.wave > 0) { a.wave -= dt; continue; }
    const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
    if (d < 2) { a.tx = 110 + Math.random() * 180; a.ty = 440 + Math.random() * 18; if (Math.abs(a.tx - HOLE.x) < 34) a.tx += a.tx < HOLE.x ? -34 : 34; continue; }
    const sp = 26 * dt; a.x += dx / d * sp; a.y += dy / d * sp;
    a.ang = Math.atan2(dy, dx);
  }
}
function waveAnt(a) {
  a.wave = 0.9;
  if (!reduceMotion) parts.push({ x: a.x, y: a.y - 8, vx: 0, vy: -40, g: 0, t: 0, life: 0.9, size: 10, color: '#ff7eb6', heart: true });
  pop(true, 0.6);
}

// ---------- rush: clear 3 tiles in quick succession and the whole colony speeds up ----------
const RUSH_WINDOW = 4000, RUSH_TIME = 4;
let rushN = 0, rushLast = 0, rushT = 0;
function onSlotCleared() {
  const now = performance.now();
  rushN = now - rushLast < RUSH_WINDOW ? rushN + 1 : 1;
  rushLast = now;
  if (rushN >= 3) { rushT = RUSH_TIME; rushN = 0; announce('Rush! Ants speed up.'); if (!reduceMotion) for (let i = 0; i < 3; i++) sparkle(SLOT.x0 + 40 + i * 120, SLOT.y + 20, UI.amber); }
}

function pop(force, rise) {
  if (!fxOn && !force) return;
  haptic();
  if (!actx || actx.state !== 'running') return;
  const now = actx.currentTime;
  if (now - lastPop < 0.03) return;
  lastPop = now;
  popN++;
  // Bubble "bloop": a pure tone that slides up (~760 -> ~1100 Hz) and dies in ~30 ms,
  // matched to the reference recording.
  const base = [610, 630, 600, 650, 560][popN % 5] * (0.97 + Math.random() * 0.06) * (1 + 0.3 * (rise || 0));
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
async function fetchVersion(running) {
  // with the service worker in charge, a plain address is the saved copy this page is running from
  const q = running && navigator.serviceWorker && navigator.serviceWorker.controller ? '' : '?check=' + Date.now();
  const parts = await Promise.all(['index.html', 'levels.js', ...GAME_FILES].map(f =>
    fetch(f + q, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })));
  return parts.join('\u0000');
}
async function checkForUpdate() {
  if (updateReady || location.protocol === 'file:') return;
  try {
    if (baseline === null) baseline = await fetchVersion(true);
    if (await fetchVersion() !== baseline) updateReady = true;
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
  stepParts(dt);
  if (rushT > 0) rushT -= dt;
  stepIdleAnts(dt);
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
  if (lv.daily) lv.dailyTime += dt;
  if ((saveT += dt) > 2) { saveT = 0; persist(); }
  if (!autoFast && lv.cols.every(c => c.every(t => t.lock))) autoFast = true;

  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (!s) continue;
    const wasLanding = s.anim < 1;
    s.anim = Math.min(1, s.anim + dt * 4);
    if (wasLanding && s.anim >= 1) s.land = 1; // little bounce as the tile lands
    if (s.land > 0) s.land = Math.max(0, s.land - dt * 4);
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
        sparkle(slotPos(i).x + SLOT.s / 2, SLOT.y + SLOT.s / 2, s.color);
        onSlotCleared();
        slots[i] = null;
      }
    }
  }

  for (const a of ants) {
    a.d += ANT_SPEED * gdt * (rushT > 0 ? 1.6 : 1);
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
        pop(false, a.slot.done / a.slot.total); // the pop rises as the crew nears done
        crumbs(a.pts[a.pts.length - 1].x, a.pts[a.pts.length - 1].y, a.color, 4);
        a.slot.done++; // the tile counts the trip the moment it's made
        lv.version = (lv.version || 0) + 1;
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
    if (winT > 1.4) { // a moment to see the uncovered picture
      state = 'win';
      scoreWin();
      dropSave(saveKey());
      if (!replaying) { try { localStorage.setItem(levelKey(), String(level + 1)); } catch (e) { } } // closing here still counts as beaten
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
    if (kid || lv.easy) { rescue(); stuckT = 0; } else { state = 'lose'; dropSave(saveKey()); if (!replaying) saveTries(level, attempt + 1); announce('Colony jammed. Every slot is waiting on a color no crew can reach. Press Enter to try again.'); }
  }
}
