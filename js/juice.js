// ================= JUICE: replay, music layers, particles, gamepad, accessibility =================
save.a11y = Object.assign({ colorblind: false, noShake: false, bigHit: false, noFlash: false }, save.a11y || {});
applyUpgrades();
const hurtRGB = () => save.a11y.colorblind ? '40,110,230' : '255,40,60';
const printRGB = () => save.a11y.colorblind ? '20,60,160' : '200,0,30';

// ---------- slow-motion replay of the best combo ----------
const REPLAY_FPS = 10, REPLAY_N = 50;
let rbuf = [], rpool = [], rIdx = 0, rCount = 0, rTimer = 0, bestReplay = null, bestReplayCombo = 0, prevCombo = 0, replay = null;
function makeFrames() {
  const w = Math.max(160, W / 4 | 0), h = Math.max(90, H / 4 | 0);
  const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  rbuf = Array.from({ length: REPLAY_N }, mk); rpool = Array.from({ length: REPLAY_N }, mk);
}
function resetReplay() {
  if (!rbuf.length || rbuf[0].width !== Math.max(160, W / 4 | 0)) makeFrames();
  rIdx = 0; rCount = 0; rTimer = 0; bestReplay = null; bestReplayCombo = 0; prevCombo = 0;
}
function captureFrame(dt) {
  if (state !== 'play' || !rbuf.length) return;
  rTimer += dt; if (rTimer < 1 / REPLAY_FPS) return;
  rTimer = 0;
  const c = rbuf[rIdx];
  c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height);
  rIdx = (rIdx + 1) % REPLAY_N; rCount = Math.min(REPLAY_N, rCount + 1);
}
function snapshotReplay(c) {
  const frames = [];
  for (let i = 0; i < rCount; i++) {
    const src = rbuf[(rIdx - rCount + i + REPLAY_N) % REPLAY_N], dst = rpool[i];
    const x = dst.getContext('2d'); x.clearRect(0, 0, dst.width, dst.height); x.drawImage(src, 0, 0);
    frames.push(dst);
  }
  if (frames.length > 5) { bestReplay = { frames, combo: c }; bestReplayCombo = c; }
}
function trackReplay() {
  if (state === 'play' && combo < prevCombo && prevCombo >= 10 && prevCombo > bestReplayCombo) snapshotReplay(prevCombo);
  prevCombo = combo;
}
function replayOnEnd() { if (combo >= 10 && combo > bestReplayCombo) snapshotReplay(combo); }
function startReplay() {
  if (!bestReplay) return;
  replay = { t: 0 }; state = 'replay'; openScreen(null, true);
}
function stopReplay() { replay = null; state = 'over'; openScreen('end', true); }
function updateReplay(dt) {
  replay.t += dt * 0.5; // slow motion
  if (replay.t * REPLAY_FPS >= bestReplay.frames.length + 5) stopReplay();
}
function drawReplay() {
  const f = bestReplay.frames, i = Math.min(f.length - 1, Math.floor(replay.t * REPLAY_FPS));
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(f[i], 0, 0, W, H);
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H * .07); ctx.fillRect(0, H * .93, W, H * .07);
  ctx.font = 'bold 26px "Comic Sans MS", sans-serif'; ctx.textAlign = 'left';
  ctx.fillStyle = Math.sin(clock * 6) > 0 ? '#ff3030' : '#802020';
  ctx.fillText('● REPLAY', 20, H * .07 - 12);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffd966';
  ctx.fillText(TT(`${bestReplay.combo}er Combo · Zeitlupe`, `${bestReplay.combo} combo · slow-mo`), W - 20, H * .07 - 12);
  ctx.textAlign = 'center'; ctx.font = '16px "Comic Sans MS", sans-serif'; ctx.fillStyle = '#fff';
  ctx.fillText(TT('Klicken zum Beenden', 'Click to close'), W / 2, H - 14);
}
ACTIONS.replay = () => startReplay();
const replayBtn = () => `<button class="small" data-act="replay">🎬 Replay (${bestReplay.combo}er Combo)</button>`;

// ---------- music layers that join as the combo grows ----------
let musicLayer = 0;
function musicNoise(t, len, freq, vol) {
  const a = audio(), src = noise(len, 4);
  const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = freq;
  const g = a.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(busMusic); src.start(t);
}
function musicLayers(ch, beat, m, step, t) {
  const lv = combo >= 20 ? 3 : combo >= 10 ? 2 : combo >= 5 ? 1 : 0;
  if (lv > musicLayer && state === 'play') {
    const names = [null, ['🎵 +Hi-Hat', '🎵 +Hi-hat'], ['🪗 +Akkordeon', '🪗 +Accordion'], ['🏔️ +Jodler & Trommel', '🏔️ +Yodel & drum']][lv];
    popups.push({ x: W / 2, y: H - 120, text: TT(names[0], names[1]), t: 1.2, color: '#c9a0ff' });
  }
  musicLayer = lv;
  if (lv >= 1) musicNoise(t, 0.05, 7000, beat % 2 ? 0.08 : 0.14);
  if (lv >= 2 && beat % 2 === 1) for (const f of ch.stab) { note('sawtooth', f, t, step * 1.4, 0.012, 1400, 0, 'music'); note('sawtooth', f * 1.006, t, step * 1.4, 0.01, 1400, 0, 'music'); }
  if (lv >= 3) {
    if (beat % 2 === 0) note('sine', 120, t, 0.16, 0.3, 0, 40, 'music');
    if (m) note('sine', NT[m] * 1.5, t, step * .8, 0.03, 0, NT[m] * 2, 'music');
  }
}

// ---------- extra hit particles: skin flakes, starch puffs, cartoon stars ----------
function hitFx(x, y) {
  const lots = !save.a11y.noFlash;
  for (let i = 0; i < (lots ? 5 : 2); i++) {
    const a = Math.random() * Math.PI * 2, s = 150 + Math.random() * 250;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 150, t: .8, color: '#b07a45', r: 4 + Math.random() * 4, g: 700, shape: 'flake', rot: Math.random() * 6, vr: (Math.random() - .5) * 20 });
  }
  for (let i = 0; i < (lots ? 3 : 1); i++)
    particles.push({ x: x + (Math.random() - .5) * 30, y: y + (Math.random() - .5) * 20, vx: (Math.random() - .5) * 60, vy: -40, t: .6, color: 'rgba(255,255,255,.75)', r: 8, g: -30, shape: 'puff', grow: 50 });
  for (let i = 0; i < (lots ? 3 : 1); i++) {
    const a = -Math.PI / 2 + (Math.random() - .5) * 2;
    particles.push({ x, y: y - 20, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, t: .7, color: '#ffe27a', r: 8, g: 300, shape: 'star', rot: 0, vr: 10 });
  }
}
function drawParticle(q) {
  ctx.globalAlpha = Math.min(1, q.t * 2);
  ctx.fillStyle = q.color;
  if (q.shape === 'flake') {
    ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot);
    ctx.beginPath(); ctx.moveTo(-q.r, -q.r * .4); ctx.lineTo(q.r * .8, -q.r * .6); ctx.lineTo(q.r, q.r * .5); ctx.lineTo(-q.r * .6, q.r * .4); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (q.shape === 'star') {
    ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? q.r * .45 : q.r; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); ctx.restore();
  } else { ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill(); }
}

// ---------- gamepad ----------
let padPrev = [], padRef = null;
function pollGamepads(dt) {
  if (!navigator.getGamepads) return;
  const pad = [...navigator.getGamepads()].find(Boolean);
  padRef = pad || null;
  if (!pad) return;
  const dz = v => Math.abs(v) < 0.18 ? 0 : v;
  const target = vs ? vs.hand2 : mouse;
  const ax = dz(pad.axes[0] || 0), ay = dz(pad.axes[1] || 0);
  if (ax || ay) { target.x = clamp(target.x + ax * 950 * dt, 0, W); target.y = clamp(target.y + ay * 950 * dt, 0, H); target.touch = false; }
  const down = i => pad.buttons[i] && pad.buttons[i].pressed, edge = i => down(i) && !padPrev[i];
  if (edge(0)) {
    if (state === 'intro') finishIntro();
    else if (state === 'replay') stopReplay();
    else if (state === 'play') vs ? withP2(slap) : slap();
    else if (screen) menuPress();
  }
  if (screen && edge(1)) menuBack();
  else if (edge(1) || edge(2)) vs ? withP2(finisher) : finisher();
  if (screen) menuPadNav(pad, dt, edge);
  if (edge(9)) { if (state === 'play') pauseGame(); else if (state === 'paused' && screen === 'pause') resumeGame(); }
  padPrev = pad.buttons.map(b => b.pressed);
}
function rumble(ms) {
  try {
    if (padRef && padRef.vibrationActuator)
      padRef.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, ms / 150), weakMagnitude: Math.min(1, ms / 250) });
  } catch (e) {}
}

// ---------- extra input: right-click / two fingers = finisher, click ends replay ----------
const activeTouches = new Set();
cv.addEventListener('contextmenu', e => { e.preventDefault(); if (state === 'play') finisher(); });
cv.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') {
    activeTouches.add(e.pointerId);
    if (activeTouches.size >= 2 && state === 'play') finisher();
  }
}, true);
const dropTouch = e => activeTouches.delete(e.pointerId);
cv.addEventListener('pointerup', dropTouch); cv.addEventListener('pointercancel', dropTouch);

// ---------- settings & help additions ----------
const baseSettings = SCREENS.settings;
SCREENS.settings = () => {
  const cb = (k, label) => `<label class="slider" style="justify-content:flex-start"><input type="checkbox" data-a11y="${k}" ${save.a11y[k] ? 'checked' : ''}> ${label}</label>`;
  const a11y = `<h2>♿ ${TT('Barrierefreiheit', 'Accessibility')}</h2>
    ${cb('colorblind', '🎨 ' + TT('Farbenblind-Modus (Blau statt Rot)', 'Colorblind mode (blue instead of red)'))}
    ${cb('noShake', '📳 ' + TT('Kein Bildschirmwackeln', 'No screen shake'))}
    ${cb('noFlash', '⚡ ' + TT('Weniger Blitze & Effekte', 'Fewer flashes & effects'))}
    ${cb('bigHit', '🎯 ' + TT('Größere Trefferzonen (+30%)', 'Bigger hit zones (+30%)'))}`;
  return baseSettings().replace(backBtn(), a11y + backBtn());
};
ov.addEventListener('change', e => {
  const k = e.target.dataset.a11y; if (!k) return;
  save.a11y[k] = e.target.checked; persist(); applyUpgrades();
});
const baseHelp = SCREENS.help;
SCREENS.help = () => {
  const extra = save.lang !== 'de' ? [
    '💥 <b>Finisher</b>: at a 10+ combo, right-click (or F, or two fingers) to spend it on one giant slap that hits everything.',
    '🛡️ <b>Counter</b>: a potato flashing red with ❗ is about to throw. Slap its butt now for x3.',
    '🌪️ <b>Tornado</b> sucks potatoes in: slap the tornado to fling them all. 🟫 <b>Quicksand</b>: slap sinking potatoes out (+40). 🐔 <b>Chickens</b> eat fries piles (−25): click to shoo them.',
    '🧙 Wizard swaps butt and face · 🪞 Mirror copies your hand · 💂 Bodyguards protect the boss · 🏁 Racer: one sprint, x5 · 🗼 Stack: slap from the bottom.',
    '🎮 Gamepad: stick = hand, A = slap, B = finisher, Start = pause. ⚔️ Versus: P2 uses WASD/arrows + Space (Q = finisher) or a gamepad.',
  ] : [
    '💥 <b>Finisher</b>: Ab einer 10er Combo Rechtsklick (oder F, oder zwei Finger): ein Riesenklatscher, der alles trifft.',
    '🛡️ <b>Konter</b>: Blinkt eine Kartoffel rot mit ❗, holt sie gleich zum Wurf aus. Jetzt auf den Po = x3.',
    '🌪️ <b>Tornado</b> saugt Kartoffeln ein: Klatsch den Tornado, um alle rauszuschleudern. 🟫 <b>Treibsand</b>: Versinkende rausklatschen (+40). 🐔 <b>Hühner</b> fressen Pommes-Haufen (−25): anklicken zum Verscheuchen.',
    '🧙 Zauberer vertauscht Po und Gesicht · 🪞 Spiegel macht deine Hand nach · 💂 Leibwache schützt den Boss · 🏁 Rennkartoffel: ein Sprint, x5 · 🗼 Stapel: von unten abklatschen.',
    '🎮 Gamepad: Stick = Hand, A = Klatsch, B = Finisher, Start = Pause. ⚔️ Versus: P2 mit WASD/Pfeiltasten + Leertaste (Q = Finisher) oder Gamepad.',
  ];
  return baseHelp().replace('</ul>', extra.map(i => `<li>${TT(i, i)}</li>`).join('') + '</ul>');
};
