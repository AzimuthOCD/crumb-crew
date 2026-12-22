'use strict';
// PLAY ANTS! Touch, keyboard, pop-up focus handling, the frame loop, and startup.
// Loaded in order after levels.js: levelgen, state, render, screens, input (they share one global scope).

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
// swipe a slot tile down to send it home
let swipe = null;
cv.addEventListener('pointerdown', e => { swipe = { x: (e.clientX - ox) / scale, y: (e.clientY - oy) / scale, t: performance.now() }; }, true);
cv.addEventListener('pointerup', e => {
  if (!swipe) return;
  const x = (e.clientX - ox) / scale, y = (e.clientY - oy) / scale, s0 = swipe; swipe = null;
  if (y - s0.y < 36 || Math.abs(x - s0.x) > 40 || performance.now() - s0.t > 700) return;
  for (let i = 0; i < slotCount(); i++) { const p = slotPos(i); if (s0.x >= p.x && s0.x <= p.x + SLOT.s && s0.y >= p.y && s0.y <= p.y + SLOT.s) { swipeHome(i); break; } }
});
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
  if (document.getElementById('library') || document.getElementById('diag') || document.getElementById('shop')) return; // dialogs handle their own keys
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
  else if (k === 'u' || k === 'U' || (k === 'z' && (e.ctrlKey || e.metaKey))) doUndo();
  else if (k === 'r' || k === 'R') restartCurrent();
  else if (k === 'l' || k === 'L') openLibrary();
  else if ((k === 'c' || k === 'C') && !kid) openShop();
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
// If something ever breaks mid-frame, keep the loop alive: drop the saved level and start the
// level fresh, and if even that keeps failing, say so with a way out instead of a blank screen.
let frameErrs = 0, recovered = false, crashShown = false;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  try { update(dt); render(); frameErrs = 0; }
  catch (e) {
    frameErrs++;
    if (frameErrs === 1) console.error(e);
    if (frameErrs >= 3 && !recovered) {
      recovered = true; frameErrs = 0; dropSaves();
      try { coach = null; startLevel(savedLevel()); } catch (e2) { console.error(e2); }
    } else if (frameErrs >= 30 && !crashShown) { crashShown = true; showCrash(e); }
  }
  requestAnimationFrame(frame);
}
function showCrash(e) {
  const d = document.createElement('div');
  d.setAttribute('role', 'alert');
  d.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;background:#22140c;color:#f2dcc2;font:18px system-ui;text-align:center;z-index:9';
  d.innerHTML = `<div style="font:28px 'Lilita One',system-ui">The ants got stuck</div><div>Tap below to start the level again. Your level number, stars and stickers are kept.</div><button style="font:22px 'Lilita One',system-ui;padding:14px 28px;border:0;border-radius:14px;background:#3fae4a;color:#fff;min-height:44px">Start again</button><div style="font-size:12px;opacity:.6"></div>`;
  d.lastChild.textContent = String(e && e.message || e).slice(0, 160);
  d.querySelector('button').onclick = () => { dropSaves(); location.replace(location.pathname + '?v=' + Date.now()); };
  document.body.appendChild(d);
}
try { bootLevel(); } catch (e) { console.error(e); dropSaves(); startLevel(savedLevel()); }
requestAnimationFrame(frame);

// test hook
window.__cc = { solveRelaxed, previewTile, holdTile, releaseHold, get preview() { return preview; }, openCamera, get cameraPending() { return cameraPending; }, photoToPicture, saveCustom, startCustom, customList, openStickers, get winInfo() { return winInfo; }, get starMap() { return starMap; }, persist, bootLevel, get attempt() { return attempt; }, setAssist, get holdColor() { return holdColor; }, armPower, doSendHome, doDigUp, doMasterKey, get armed() { return armed; }, get coins() { return coins; }, get coach() { return coach; }, get tut() { return tut; }, openLibrary, get replaying() { return replaying; }, canReach: c => !!findTarget(lv, c, claimed), setKid, newGate, get gate() { return gate; }, showUpdate: () => { updateReady = true; }, get lv() { return lv; }, get slots() { return slots; }, get state() { return state; }, get ants() { return ants; }, accessible, takeTile, startLevel, update, groupOf, freeSlots, setSpeed: s => { speed = s; } };
