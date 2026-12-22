'use strict';
// PLAY ANTS! Photo levels, the sticker book, the Library, and the sound and haptics check screen.
// Loaded in order after levels.js: levelgen, state, render, screens, input (they share one global scope).

// ---------- photo levels: turn a photo into a pixel picture ----------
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
    <div id="stkPage" role="region" aria-label="Sticker page: tap a sticker below to stick it here, drag to move, drag off to take it back" style="position:relative;width:min(388px,calc(100% - 32px));height:210px;margin:4px auto 8px;background:#f6ecd9;border-radius:18px;box-shadow:inset 0 0 0 3px #e2d2b4;overflow:hidden;touch-action:none;flex:none">
      <div id="stkHint" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#a8916f;font:18px 'Lilita One',system-ui">Tap a sticker to stick it here!</div>
    </div>
    <div style="flex:1;min-height:0;width:100%;overflow-y:auto;-webkit-overflow-scrolling:touch">
      <div id="stkGrid" style="width:min(420px,100%);margin:0 auto;box-sizing:border-box;padding:10px 16px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px 14px"></div>
    </div>
    <div style="width:min(420px,100%);box-sizing:border-box;padding:10px 16px calc(14px + env(safe-area-inset-bottom))">
      <button id="stkClose" style="width:100%;border:0;border-radius:20px;background:#2b7d27;box-shadow:0 5px 0 #1d5a1a;color:#fff;font:26px 'Lilita One',system-ui;padding:16px;min-height:64px">Keep playing</button>
    </div>`;
  document.body.appendChild(d);
  const grid = d.querySelector('#stkGrid');
  const pics = new Map();
  const add = (pic, name, has, i, key) => {
    if (has) pics.set(key, pic);
    const cell = document.createElement('div');
    cell.style.cssText = 'text-align:center;min-width:0';
    const c = picCanvas(pic, 90, !has);
    c.style.cssText = `width:100%;aspect-ratio:1/1;object-fit:contain;image-rendering:pixelated;display:block;border-radius:14px;${has ? `background:#fff;padding:6px;box-sizing:border-box;box-shadow:0 4px 0 rgba(0,0,0,.35);transform:rotate(${((i * 37) % 9 - 4) * 0.8}deg)` : 'background:#1f140d;padding:6px;box-sizing:border-box;opacity:.8'}`;
    c.setAttribute('role', 'img'); c.setAttribute('aria-label', has ? name + ' sticker' : 'Sticker not found yet');
    const label = document.createElement('div');
    label.style.cssText = `font:13px 'Lilita One',system-ui;margin-top:8px;color:${has ? '#f2dcc2' : 'rgba(242,220,194,.35)'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis`;
    label.textContent = has ? name : '?';
    if (has) { cell.style.cursor = 'pointer'; cell.setAttribute('role', 'button'); cell.tabIndex = 0; cell.onclick = () => placeSticker(key); cell.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); placeSticker(key); } }; }
    cell.append(c, label); grid.appendChild(cell);
  };
  all.forEach((a, i) => add(window.CC_LEVELS.makeLevel(a.L, mulberry32(a.L * 7919 + 13 + 777777), 'kid'), a.name, stickers.has(a.name), i, a.name));
  mine.forEach((c, i) => add({ W: c.W, H: c.H, g: c.g }, c.name, true, all.length + i, 'custom:' + c.id));
  // Owen's page: stickers he places, saved where he left them
  const page = d.querySelector('#stkPage'), hint = d.querySelector('#stkHint');
  let placed = loadJSON('crumbcrew.stickerPage', []).filter(e => pics.has(e.k));
  const savePage = () => saveJSON('crumbcrew.stickerPage', placed);
  const drawPage = () => {
    [...page.querySelectorAll('canvas')].forEach(el => el.remove());
    hint.style.display = placed.length ? 'none' : 'flex';
    placed.forEach(e => {
      const c = picCanvas(pics.get(e.k), 64);
      c.style.cssText = `position:absolute;left:${e.x * 100}%;top:${e.y * 100}%;width:70px;height:70px;object-fit:contain;image-rendering:pixelated;background:#fff;padding:5px;box-sizing:border-box;border-radius:12px;box-shadow:0 4px 0 rgba(0,0,0,.25);transform:translate(-50%,-50%) rotate(${e.r}deg);touch-action:none;cursor:grab`;
      c.onpointerdown = ev => {
        c.setPointerCapture(ev.pointerId);
        const box = page.getBoundingClientRect();
        c.onpointermove = mv => { e.x = (mv.clientX - box.left) / box.width; e.y = (mv.clientY - box.top) / box.height; c.style.left = e.x * 100 + '%'; c.style.top = e.y * 100 + '%'; };
        c.onpointerup = () => { c.onpointermove = null; if (e.x < -0.05 || e.x > 1.05 || e.y < -0.05 || e.y > 1.05) placed = placed.filter(x => x !== e); savePage(); drawPage(); };
      };
      page.appendChild(c);
    });
  };
  window.placeSticker = key => {
    if (placed.length >= 24) placed.shift();
    placed.push({ k: key, x: 0.15 + Math.random() * 0.7, y: 0.2 + Math.random() * 0.6, r: Math.round((Math.random() - 0.5) * 24) });
    savePage(); drawPage(); pop(true, 0.8);
  };
  drawPage();
  const close = () => { d.querySelectorAll('canvas').forEach(c => { c.width = c.height = 0; }); d.remove(); libraryOpen = false; cv.focus(); };
  d.querySelector('#stkClose').onclick = close;
  makeDialog(d, "Owen's stickers", close);
}

// ---------- library: browse and replay past levels ----------
// ---------- shop ----------
function shopPreview(kind, item) {
  const c = document.createElement('canvas'), was = ctx, hat = shop.hat;
  c.width = 168; c.height = 108; c.setAttribute('aria-hidden', 'true');
  c.style.cssText = 'width:100%;aspect-ratio:168/108;display:block;border-radius:8px;background:' + (kind === 'theme' ? item.ui.soil : '#26180f');
  const ant = (color, x, y, s) => { ctx.save(); ctx.translate(x, y); const as = Math.max(0.8, Math.min(1.25, lv.cs / 16.4 * 1.15)); ctx.scale(s / as, s / as); drawAnt({ x: 0, y: 0, ang: -0.5, step: 1, color }); ctx.restore(); };
  ctx = c.getContext('2d');
  try {
    if (kind === 'hat') { shop.hat = item.id; ant('#d39a4a', 78, 60, 5); }
    else if (kind === 'ants') { shop.hat = ''; for (let i = 0; i < 3; i++) ant(item.colors[i % item.colors.length], 34 + i * 50, 56 + (i % 2) * 14 - 7, 2.3); }
    else {
      const u = item.ui, r = (col, x, y, w, h) => { ctx.fillStyle = col; rrect(x, y, w, h, 10); ctx.fill(); };
      r(u.loam, 14, 12, 140, 46); r(u.chamber, 22, 20, 124, 30); for (let i = 0; i < 4; i++) { r(u.soilDeep, 18 + i * 34, 70, 28, 28); r(u.loamHi, 18 + i * 34, 66, 28, 28); }
    }
  } finally { ctx = was; shop.hat = hat; }
  return c;
}
function openShop() {
  if (kid || document.getElementById('shop')) return;
  libraryOpen = true; // pauses the game
  const d = document.createElement('div');
  d.id = 'shop';
  d.style.cssText = 'position:fixed;inset:0;z-index:8;background:rgba(15,9,6,.94);display:flex;flex-direction:column;align-items:center;font:15px system-ui,-apple-system,sans-serif;color:#f2dcc2;padding-top:env(safe-area-inset-top)';
  d.innerHTML = `
    <div style="width:min(420px,100%);box-sizing:border-box;padding:14px 16px 10px;display:flex;align-items:center;gap:12px">
      <div style="flex:1"><div style="font:28px 'Lilita One',system-ui">Shop</div>
        <div id="shopCoins" role="status" style="margin-top:4px;font:15px 'Lilita One',system-ui;color:#ffb547"></div></div>
      <button id="shopClose" style="border:0;border-radius:13px;background:#4a3122;box-shadow:0 3px 0 #1f140d;color:#f2dcc2;font:600 15px system-ui;padding:12px 16px;min-height:44px">Close</button>
    </div>
    <div tabindex="0" role="group" aria-label="Things to buy" style="flex:1;min-height:0;width:100%;overflow-y:auto;-webkit-overflow-scrolling:touch">
      <div id="shopList" style="width:min(420px,100%);margin:0 auto;box-sizing:border-box;padding:0 16px calc(24px + env(safe-area-inset-bottom))"></div>
    </div>`;
  document.body.appendChild(d);
  const close = () => { d.remove(); libraryOpen = false; cv.focus(); };
  d.querySelector('#shopClose').onclick = close;
  makeDialog(d, 'Shop', close);
  const purse = d.querySelector('#shopCoins'), list = d.querySelector('#shopList'), paints = [];
  const paint = msg => { purse.textContent = msg || `You have ${coins} coins`; paints.forEach(f => f()); };
  for (const s of SHOP) {
    list.insertAdjacentHTML('beforeend', `<h2 style="font:20px 'Lilita One',system-ui;margin:18px 0 2px">${s.title}</h2><div style="font-size:13px;color:rgba(242,220,194,.75);margin-bottom:10px">${s.note}</div>`);
    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px';
    for (const item of s.items) {
      const b = document.createElement('button');
      b.dataset.item = s.kind + ':' + item.id;
      b.style.cssText = 'min-width:0;border:2px solid #5f402d;border-radius:16px;background:#2a1b13;padding:8px 6px 10px;color:#f2dcc2;text-align:center;font:inherit;cursor:pointer;min-height:44px;display:flex;flex-direction:column;align-items:center';
      b.append(shopPreview(s.kind, item));
      b.insertAdjacentHTML('beforeend', `<div style="font:15px/1.15 'Lilita One',system-ui;margin:7px 0 6px;flex:1">${item.name}</div><div style="padding:2px 9px;border-radius:9px;font:13px 'Lilita One',system-ui"></div>`);
      const tag = b.lastChild;
      paints.push(() => {
        const on = shop[s.kind] === item.id, own = owns(s.kind, item), can = coins >= item.price;
        b.setAttribute('aria-pressed', String(on)); b.style.borderColor = on ? '#ffb547' : '#5f402d';
        tag.textContent = on ? 'Using' : own ? 'Use' : `${item.price} coins`;
        tag.style.background = on ? '#ffb547' : own ? '#2b7d27' : can ? '#f2dcc2' : 'transparent';
        tag.style.color = on || (can && !own) ? '#22140c' : own ? '#fff' : 'rgba(242,220,194,.75)';
      });
      b.onclick = () => {
        const had = owns(s.kind, item), short = chooseLook(s.kind, item);
        if (!short && !had) pop(true);
        paint(short ? `${item.name} needs ${short} more coins` : had ? '' : `${item.name} is yours. ${coins} coins left`);
      };
      grid.append(b);
    }
    list.append(grid);
  }
  paint();
}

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
        ${kid ? '' : `<button id="libDaily" style="margin:8px 8px 0 0;border:0;border-radius:13px;box-shadow:0 3px 0 #1f140d;background:#d33a2f;color:#fff;font:16px 'Lilita One',system-ui;padding:10px 14px;min-height:44px">${dailyDoneToday() ? 'Daily puzzle ✓' : 'Daily puzzle'}${dailyState().streak > 1 ? ' · ' + dailyState().streak + '-day streak' : ''}</button>`}
        <button id="libMake" aria-label="Take a photo and play it" style="margin:8px 8px 0 0;border:0;border-radius:13px;box-shadow:0 3px 0 #1f140d;background:#2b7d27;color:#fff;font:16px 'Lilita One',system-ui;padding:6px 14px;min-height:44px;display:inline-flex;align-items:center;gap:8px"><svg width="30" height="24" viewBox="0 0 30 24" aria-hidden="true"><rect x="1" y="5" width="28" height="18" rx="4" fill="#fff"/><rect x="10" y="1" width="10" height="6" rx="2" fill="#fff"/><circle cx="15" cy="14" r="6" fill="#2b7d27"/><circle cx="15" cy="14" r="3.4" fill="#fff"/></svg>Photo</button>
        <button id="libAssist" style="margin:8px 8px 0 0;border:0;border-radius:13px;box-shadow:0 3px 0 #1f140d;font:600 13px system-ui;padding:10px 12px;min-height:44px"></button>
        ${kid ? '' : `<button id="libShop" style="margin-top:8px;border:0;border-radius:13px;box-shadow:0 3px 0 #1f140d;background:#ffb547;color:#22140c;font:16px 'Lilita One',system-ui;padding:10px 14px;min-height:44px">Shop</button>`}
        <div style="color:rgba(242,220,194,.72);font-size:13px;margin-top:8px">${cur === 0 ? 'Beat a level and it shows up here.' : `Tap a picture to replay it. You've beaten ${Math.min(cur, total)} of ${total}.`}</div>
      </div>
      <button id="libClose" style="border:0;border-radius:13px;background:#4a3122;box-shadow:0 3px 0 #1f140d;color:#f2dcc2;font:600 15px system-ui;padding:12px 16px;min-height:44px">Close</button>
    </div>
    <div style="flex:1;min-height:0;width:100%;overflow-y:auto;-webkit-overflow-scrolling:touch">
      <div id="libGrid" style="width:min(420px,100%);margin:0 auto;box-sizing:border-box;padding:6px 16px calc(24px + env(safe-area-inset-bottom));display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:max-content;gap:12px"></div>
    </div>`;
  document.body.appendChild(d);
  const close = () => { d.querySelectorAll('canvas').forEach(c => { c.width = c.height = 0; }); d.remove(); libraryOpen = false; cv.focus(); };
  d.querySelector('#libClose').onclick = close;
  makeDialog(d, kid ? "Owen's library" : 'Library', close);
  if (kid) d.querySelector('#libStickers').onclick = () => { close(); openStickers(); };
  d.querySelector('#libMake').onclick = () => { close(); openCamera(); };
  if (!kid) d.querySelector('#libShop').onclick = () => { close(); openShop(); };
  if (!kid) d.querySelector('#libDaily').onclick = () => { close(); startDaily(); };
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
    const at = picIndex(L), pic = window.CC_LEVELS.makeLevel(at, mulberry32(at * 7919 + 13 + (kid ? 777777 : 0)), set);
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
    card.onclick = () => { close(); if (!isCur) startLevel(L, true); else if (replaying || state !== 'play') backToLevel(); };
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
