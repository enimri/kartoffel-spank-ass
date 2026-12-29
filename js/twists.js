// ================= GAMEPLAY TWISTS: tornado, combo finisher, konter, chickens, quicksand =================
let tornado = null, chickens = [], sands = [], sandTimer = 25, finisherFlash = 0;
WEATHER.tornado = { icon: '🌪️', de: 'TORNADO', en: 'TORNADO', dur: 9 };

function resetTwists() {
  tornado = null; chickens = []; sands = [];
  sandTimer = 18 + Math.random() * 10; finisherFlash = 0;
}

function updateTwists(dt, wdt, play) {
  finisherFlash = Math.max(0, finisherFlash - dt);
  if (weather && weather.type === 'tornado' && !tornado && weather.t > 1) spawnTornado();
  updateTornado(wdt);
  updateChickens(dt, play);
  updateSands(dt, wdt, play);
}

// ---------- Tornado (a weather type) ----------
function spawnTornado() {
  const left = Math.random() < .5;
  tornado = { x: left ? -40 : W + 40, y: 230 + Math.random() * Math.max(50, H - 420), vx: left ? 85 : -85, t: 0, caught: [] };
}
function updateTornado(wdt) {
  const T = tornado; if (!T) return;
  T.t += wdt; T.x += T.vx * wdt; T.y += Math.sin(T.t * 1.3) * 40 * wdt;
  for (const p of potatoes) {
    if (p.dead || p.flying || p.tornado || ['boss', 'balloon', 'guard', 'racer'].includes(p.kind)) continue;
    if (T.caught.length < 6 && Math.hypot(p.x - T.x, p.y - T.y) < 140) {
      p.tornado = T; p.orbitA = Math.atan2(p.y - T.y, p.x - T.x); p.orbitR = 60 + Math.random() * 50;
      T.caught.push(p);
      popups.push({ x: p.x, y: p.y - 60, text: TT('Huiii!', 'Wheee!'), t: .8, color: '#ddd' });
    }
  }
  T.caught = T.caught.filter(p => !p.dead && p.tornado === T);
  for (const p of T.caught) {
    p.orbitA += wdt * 4.5;
    p.x = T.x + Math.cos(p.orbitA) * p.orbitR; p.y = T.y - 30 + Math.sin(p.orbitA) * p.orbitR * 0.45;
    p.facing = Math.sin(p.orbitA) > 0 ? -1 : 1; p.vx = p.vy = 0; p.hop += wdt * 10;
  }
  if (T.x < -150 || T.x > W + 150 || !weather || weather.type !== 'tornado') releaseTornado();
}
function releaseTornado() {
  if (!tornado) return;
  for (const p of tornado.caught) p.tornado = null;
  tornado = null;
}
function hitTornado(hs) {
  const T = tornado;
  if (!T || Math.hypot(mouse.x - T.x, mouse.y - (T.y - 40)) > 70 * hs) return false;
  const caught = T.caught.slice();
  releaseTornado();
  if (weather && weather.type === 'tornado') weather.t = 0;
  boomSound(); shake = Math.max(shake, 20); burst(T.x, T.y - 40, '#ccc', 30);
  for (const p of caught) {
    const a = Math.atan2(p.y - T.y, p.x - T.x);
    p.vx = Math.cos(a) * 700; p.vy = Math.sin(a) * 700;
    if (p.kind === 'oma') continue;
    if (p.kind === 'bomb') { detonate(p); continue; }
    if (p.kind === 'knight') p.armored = false;
    const b = buttPos(p); buttSlap(p, b.x, b.y, { bonus: 2 });
  }
  shout(TT(`TORNADO-KLATSCH! ${caught.length}x`, `TORNADO SLAP! ${caught.length}x`), '#cfe8ff');
  unlock('tornado');
  return true;
}

// ---------- Combo finisher: spend a 10+ combo on one giant slap ----------
function finisherLevel() { return 1 + Math.floor(combo / 10); }
function finisher() {
  if (state !== 'play' || combo < 10 || stun > 0) return;
  const lvl = finisherLevel();
  finisherFlash = 0.6; shake = 30; boomSound(); buzz(200);
  let n = 0;
  const targets = potatoes.filter(p => !p.dead && !p.flying && p.kind !== 'oma')
    .sort((a, b) => (a.kind === 'boss') - (b.kind === 'boss')); // guards before their boss
  for (const p of targets) {
    if (p.dead) continue;
    if (p.kind === 'bomb') { p.dead = true; burst(p.x, p.y, '#555', 20); continue; }
    if (p.kind === 'knight') p.armored = false;
    const b = buttPos(p);
    buttSlap(p, b.x, b.y, { bonus: lvl, noLaunch: true, fromTwin: true });
    n++;
  }
  for (const c of chickens) shooChicken(c, true);
  combo = 0; lastAnnounced = 0; feverAt = 0; comboTimer = 0;
  shout(TT(`FINISHER! ${n}x KLATSCH (x${lvl})`, `FINISHER! ${n}x SLAP (x${lvl})`), '#ff5ad1');
  unlock('finisher');
}

// ---------- Konter: slap a potato while it winds up a throw ----------
function doThrow(p) {
  if (p.kind === 'boss') {
    if (p.bossType === 'kloss') { for (const s of [-.3, 0, .3]) throwAt(p, s); p.throwCd = 2.2 + Math.random(); }
    else { throwAt(p); p.throwCd = (p.bossType === 'herzog' ? 1.4 : 1.6) + Math.random() * 1.2; }
  } else if (p.kind === 'mama') { for (const s of [-.2, 0, .2]) throwAt(p, s); p.throwCd = 3 + Math.random() * 2; }
  else { throwAt(p); p.throwCd = 2.5 + Math.random() * 2; }
}
function updateThrow(p, wdt, play) {
  p.throwCd -= wdt;
  if (p.windup > 0) {
    p.windup -= wdt;
    if (p.windup <= 0) { p.windup = 0; if (play && rules.throws) doThrow(p); }
    return;
  }
  if (play && p.throwCd <= 0 && !NO_THROW.has(p.kind) && rules.throws) {
    if (p.kind === 'boss' || p.angry > 0 || p.redness > 0.45) p.windup = p.kind === 'boss' ? 0.5 : 0.65;
    else p.throwCd = 0.5;
  }
}

// Shared side effects of every successful butt slap (called from buttSlap).
function slapExtras(p, x, y, counter) {
  p.lastHitBy = vs ? vs.active : 0;
  if (p.tornado) p.tornado = null;
  if (counter) {
    p.windup = 0; p.throwCd = 3; p.angry = 0;
    shake = Math.max(shake, 14); clonkSound();
    popups.push({ x, y: y - 100, text: TT('KONTER! x3', 'COUNTER! x3'), t: 1.2, big: true, color: '#7ee07e' });
    unlock('konter'); cookEvent('konter');
  }
  if (p.frozen > 0) cookEvent('ice');
  if (p.beetle) cookEvent('beetle');
  if (onBeat) cookEvent('beat');
  if (p.kind === 'balloon') cookEvent('balloon');
  pullFromSand(p);
  hitFx(x, y);
}

// ---------- Hungry chickens steal fries piles ----------
function spawnChicken() {
  const left = Math.random() < .5;
  chickens.push({ x: left ? -30 : W + 30, y: 180 + Math.random() * (H - 280), facing: left ? 1 : -1, hop: 0, peck: 0, pile: null, flee: false, vx: 0, vy: 0, gone: false });
}
function updateChickens(dt, play) {
  if (play && rules.penalties && piles.length && chickens.filter(c => !c.flee).length < 2 && Math.random() < dt * 0.35) spawnChicken();
  for (const c of chickens) {
    c.hop += dt * 10;
    if (c.flee) {
      c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 120 * dt;
      if (c.x < -80 || c.x > W + 80 || c.y < -80) c.gone = true;
      continue;
    }
    if (!c.pile || !piles.includes(c.pile)) {
      c.peck = 0;
      c.pile = piles.reduce((best, pl) => !best || Math.hypot(pl.x - c.x, pl.y - c.y) < Math.hypot(best.x - c.x, best.y - c.y) ? pl : best, null);
      if (!c.pile) { c.vx = c.facing * 120; c.x += c.vx * dt; if (c.x < -60 || c.x > W + 60) c.gone = true; continue; }
    }
    const dx = c.pile.x - c.x, dy = c.pile.y + 10 - c.y, d = Math.hypot(dx, dy);
    if (d > 18) { c.x += dx / d * 120 * dt; c.y += dy / d * 120 * dt; c.facing = Math.sign(dx) || c.facing; c.peck = 0; }
    else {
      c.peck += dt; c.pile.t = Math.max(c.pile.t, 1.5);
      if (c.peck >= 2.5) {
        c.pile.t = 0; c.peck = 0; c.pile = null;
        if (play) {
          score = Math.max(0, score - 25);
          popups.push({ x: c.x, y: c.y - 40, text: TT('Gack! -25 🍟', 'Cluck! -25 🍟'), t: 1.3, big: true, color: '#ff6b6b' });
        }
      }
    }
  }
  chickens = chickens.filter(c => !c.gone);
}
function shooChicken(c, silent) {
  if (c.flee) return;
  c.flee = true; c.vx = (c.x < W / 2 ? -1 : 1) * 320; c.vy = -260;
  burst(c.x, c.y, '#fff', 12, 200);
  if (!silent) {
    score += 10; whoosh();
    popups.push({ x: c.x, y: c.y - 40, text: TT('Husch! +10', 'Shoo! +10'), t: 1, color: '#fff' });
    save.stats.chickens = (save.stats.chickens || 0) + 1;
    if (save.stats.chickens >= 10) unlock('chicken');
  }
}
function hitChicken(hs) {
  const c = chickens.find(c => !c.flee && Math.hypot(mouse.x - c.x, mouse.y - c.y) < 38 * hs);
  if (!c) return false;
  shooChicken(c); return true;
}

// ---------- Quicksand ----------
function updateSands(dt, wdt, play) {
  if (play && rules.weather) {
    sandTimer -= dt;
    if (sandTimer <= 0) {
      sandTimer = 25 + Math.random() * 12;
      for (let i = 0; i < 2; i++) sands.push({ x: 120 + Math.random() * (W - 240), y: 210 + Math.random() * (H - 330), r: 70 + Math.random() * 35, t: 12, rot: 0 });
      popups.push({ x: W / 2, y: 150, text: TT('TREIBSAND!', 'QUICKSAND!'), t: 1.4, big: true, color: '#e0b060' });
    }
  }
  for (const s of sands) { s.t -= dt; s.rot += dt; }
  sands = sands.filter(s => s.t > 0);
  for (const p of potatoes) {
    if (p.dead || p.flying || p.tornado || ['boss', 'balloon', 'racer', 'guard'].includes(p.kind)) continue;
    p.sandImmune = Math.max(0, (p.sandImmune || 0) - wdt);
    const inSand = p.sandImmune <= 0 && sands.some(s => Math.hypot(p.x - s.x, (p.y + p.size * .5 - s.y) * 1.6) < s.r * 0.85);
    if (inSand) {
      p.sinking = (p.sinking || 0) + wdt;
      if (p.sinking >= 3.2) {
        p.dead = true;
        burst(p.x, p.y + p.size * .5, '#d9b26a', 20, 200);
        popups.push({ x: p.x, y: p.y - 40, text: TT('Blubb...', 'Glub...'), t: 1.2, color: '#e0b060' });
      }
    } else if (p.sinking) p.sinking = Math.max(0, p.sinking - wdt * 2);
  }
}
function pullFromSand(p) {
  if (!(p.sinking > 0.2)) return;
  score += 40; p.sinking = 0; p.sandImmune = 2; p.vy -= 350;
  burst(p.x, p.y + p.size * .5, '#d9b26a', 14, 300);
  popups.push({ x: p.x, y: p.y - p.size - 30, text: TT('Rausgezogen! +40', 'Pulled out! +40'), t: 1.1, color: '#e0b060' });
  cookEvent('sand');
}

// ---------- drawing ----------
function drawSands() {
  for (const s of sands) {
    ctx.globalAlpha = Math.min(1, s.t);
    const g = ctx.createRadialGradient(s.x, s.y, 5, s.x, s.y, s.r);
    g.addColorStop(0, '#b8894a'); g.addColorStop(1, '#e3c07a');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r, s.r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(120,80,30,.45)'; ctx.lineWidth = 3;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * i / 4, s.r * i / 4 * .62, 0, s.rot * (1 + i * .3), s.rot * (1 + i * .3) + Math.PI * 1.2); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}
function drawTornado() {
  const T = tornado; if (!T) return;
  for (let i = 0; i < 12; i++) {
    const y = T.y + 50 - i * 16, rx = 14 + i * 8, off = Math.sin(clock * 8 + i * .7) * (6 + i);
    ctx.fillStyle = `rgba(${170 + i * 4},${175 + i * 4},${185 + i * 4},.45)`;
    ctx.beginPath(); ctx.ellipse(T.x + off, y, rx, 7 + i * .6, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(120,90,50,.7)';
  for (let i = 0; i < 6; i++) {
    const a = clock * 5 + i, r = 30 + (i * 13) % 50;
    ctx.fillRect(T.x + Math.cos(a) * r, T.y - 20 + Math.sin(a) * r * .4 - i * 12, 5, 5);
  }
  if (T.caught.length) {
    ctx.font = 'bold 16px "Comic Sans MS", sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.fillStyle = '#cfe8ff';
    const t = TT('🌪️ Klatsch mich!', '🌪️ Slap me!');
    ctx.strokeText(t, T.x, T.y - 160); ctx.fillText(t, T.x, T.y - 160);
  }
}
function drawChickens() {
  for (const c of chickens) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.facing, 1);
    const peckDown = !c.flee && c.peck > 0 ? Math.abs(Math.sin(c.peck * 14)) * 10 : 0;
    ctx.strokeStyle = '#e08a1a'; ctx.lineWidth = 3;
    if (!c.flee) {
      const l = Math.sin(c.hop) * 5;
      ctx.beginPath(); ctx.moveTo(-4, 12); ctx.lineTo(-4 + l, 24); ctx.moveTo(4, 12); ctx.lineTo(4 - l, 24); ctx.stroke();
    }
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#999'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(-12, -4, 8, 12, -0.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); // tail
    ctx.beginPath(); ctx.ellipse(0, 2, 18, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); // body
    const wing = c.flee ? Math.sin(c.hop * 3) * 0.9 : 0;
    ctx.save(); ctx.translate(-2, 0); ctx.rotate(wing);
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 6, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.translate(14, -12 + peckDown);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e02020'; ctx.beginPath(); ctx.arc(-2, -8, 4, 0, Math.PI * 2); ctx.arc(3, -9, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f0a020'; ctx.beginPath(); ctx.moveTo(7, -2); ctx.lineTo(14, 1); ctx.lineTo(7, 3); ctx.fill();
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(3, -2, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.restore();
  }
}
function drawPotatoOverlays(p, s) {
  if (p.windup > 0 && !p.portrait) {
    const pulse = 0.5 + 0.5 * Math.sin(clock * 30);
    ctx.strokeStyle = `rgba(255,${save.a11y && save.a11y.colorblind ? 176 : 40},0,${0.5 + pulse * .5})`; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, s * 1.05, s * .85, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.font = `bold ${20 + pulse * 6}px sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('❗', p.x + p.facing * s * .5, p.y - s * .9);
  }
  if (p.sinking > 0) {
    const k = Math.min(1, p.sinking / 3.2);
    ctx.fillStyle = '#d9b26a'; ctx.strokeStyle = '#a07a3a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + s * .78, s * 1.05, s * .2 + k * s * .95, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}
function drawTwistsTop() {
  if (state === 'play' && combo >= 10 && stun <= 0 && !mouse.touch) { // phones get a button instead (js/touch.js)
    const pulse = 0.5 + 0.5 * Math.sin(clock * 8);
    ctx.font = `bold ${18 + pulse * 4}px "Comic Sans MS", sans-serif`; ctx.textAlign = 'center';
    ctx.lineWidth = 5; ctx.strokeStyle = '#3b2a14'; ctx.fillStyle = '#ff9ad5';
    const t = mouse.touch ? TT(`✌️ Zwei Finger: FINISHER x${finisherLevel()}!`, `✌️ Two fingers: FINISHER x${finisherLevel()}!`)
      : TT(`🖱️ Rechtsklick / F: FINISHER x${finisherLevel()}!`, `🖱️ Right-click / F: FINISHER x${finisherLevel()}!`);
    ctx.strokeText(t, W / 2, H - (feverTime > 0 ? 70 : 30)); ctx.fillText(t, W / 2, H - (feverTime > 0 ? 70 : 30));
  }
  if (finisherFlash > 0 && !(save.a11y && save.a11y.noFlash)) {
    ctx.fillStyle = `rgba(255,150,220,${finisherFlash * .6})`; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = `rgba(255,255,255,${finisherFlash})`; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, (0.6 - finisherFlash) * Math.max(W, H) * 1.5, 0, Math.PI * 2); ctx.stroke();
  }
}
