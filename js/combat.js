// ================= INPUT =================
function setPos(e) { mouse.x = e.clientX / VZ; mouse.y = e.clientY / VZ; mouse.touch = e.pointerType === 'touch'; }
cv.addEventListener('pointermove', setPos);
cv.addEventListener('pointerdown', e => { if (e.button === 2) return; setPos(e); if (state === 'intro') return finishIntro(); if (state === 'replay') return stopReplay(); slap(); });

// Butt is on the side opposite to facing (potato walks face-first).
function buttPos(p) { return { x: p.x - dirOf(p) * p.size * 0.55, y: p.y + p.size * 0.25 }; }
function facePos(p) { return { x: p.x + dirOf(p) * p.size * 0.35, y: p.y - p.size * 0.2 }; }
function balloonPos(p) { return { x: p.x + Math.sin(p.hop) * 6, y: p.y - p.size * 1.5 }; }
function comboMult() { return Math.min(1 + Math.floor(combo / 3), 8); }
function comboPitch() {
  const deg = [0, 2, 4, 5, 7, 9, 11], i = clamp(combo - 1, 0, 14);
  return 330 * Math.pow(2, (12 * Math.floor(i / 7) + deg[i % 7]) / 12);
}
const albumKey = p => p.kind === 'boss' ? 'boss_' + p.bossType : p.kind;

function zoneAt(p, x, y, hs) {
  if (p.dead || p.flying) return null;
  if (['fry', 'croquette', 'baby', 'racer'].includes(p.kind)) return Math.hypot(x - p.x, y - p.y) < p.size * 1.15 * hs ? 'butt' : null;
  if (p.kind === 'balloon') { const b = balloonPos(p); if (Math.hypot(x - b.x, y - b.y) < p.size * .6 * hs) return 'butt'; }
  const b = buttPos(p), f = facePos(p);
  if (Math.hypot(x - b.x, y - b.y) < p.size * 0.5 * hs) return 'butt';
  if (Math.hypot(x - f.x, y - f.y) < p.size * 0.4) return 'face';
  if (Math.hypot((x - p.x) / p.size, (y - p.y) / (p.size * 0.75)) < 1) return 'body';
  return null;
}

// ---------- hit outcomes ----------
function buttSlap(p, x, y, o = {}) {
  const bonus = o.bonus || 1;
  if (p.dead || p.flying) return 0;
  if (p.kind === 'knight' && p.armored) { clonk(p, x, y); return 0; }
  if (p.kind === 'boss' && bossShielded(p)) { shieldClonk(p, x, y); return 0; }
  const counter = p.windup > 0;
  slapHits++;
  combo++; comboTimer = comboWindow;
  const mult = comboMult();
  let km = KIND_MULT[p.kind] || 1;
  if (p.kind === 'sweet') km = p.hp <= 1 ? 4 : 0.5;
  const frozen = p.frozen > 0;
  const pts = Math.round(basePts * mult * bonus * km * (frozen ? 2 : 1) * (onBeat ? 2 : 1) * (counter ? 3 : 1) * (feverTime > 0 ? 2 : 1));
  score += pts; p.hits++;
  slapExtras(p, x, y, counter);
  const ak = albumKey(p); save.seen[ak] = (save.seen[ak] || 0) + 1;
  unlock('first');
  if (frozen) { p.frozen = 0; freezeSound(); burst(p.x, p.y, '#cdeeff', 16); popups.push({ x: p.x, y: p.y - 100, text: TT('EISKLATSCH! x2', 'ICE SLAP! x2'), t: 1, big: true, color: '#9ef0ff' }); }
  if (p.beetle) {
    p.beetle = null; score += 30; save.stats.beetles++;
    burst(x, y, '#f2d03b', 12);
    popups.push({ x, y: y - 70, text: TT('Käfer weg! +30', 'Beetle gone! +30'), t: 1.1, color: '#f2d03b' });
    if (save.stats.beetles >= 10) unlock('beetle');
  }
  if (onBeat && !beatShown) { beatShown = true; popups.push({ x, y: y - 110, text: TT('🎵 IM TAKT! x2', '🎵 ON BEAT! x2'), t: 1, big: true, color: '#c9a0ff' }); }
  p.wobbleV += 28; p.redness = Math.min(1, p.redness + 0.25); p.squash = 1;
  p.marks.push({ dx: (x - p.x) * p.facing, dy: y - p.y, r: Math.random() * Math.PI, a: 1 });
  if (p.marks.length > 6) p.marks.shift();
  p.flee = 1.4; p.target = null;
  const push = p.kind === 'boss' ? 0.35 : p.kind === 'sweet' ? 0.4 : 1;
  p.vx += p.facing * 380 * push; p.vy += (Math.random() - .5) * 200 * push;
  if (!o.noLaunch) {
    p.launch = 0.45; p.chainHit = new Set([p.id]);
    p.chainDepth = o.chainFrom ? o.chainFrom.chainDepth + 1 : 0;
    if (o.chainFrom) p.chainHit.add(o.chainFrom.id);
  }
  slapSound(mult); yelp(comboPitch() * (p.kind === 'golden' ? 1.25 : 1));
  buzz(18);
  shake = Math.max(shake, 8 + mult);
  burst(x, y, p.kind === 'golden' ? '#ffd700' : '#ff5a5a', 14);
  const ouch = p.kind === 'ghost' ? OUCH_GHOST : p.kind === 'baby' ? OUCH_BABY : OUCH;
  popups.push({ x, y: y - 30, text: pick(ouch[save.lang]), t: 1, big: true });
  popups.push({ x: x + 40, y: y + 10, text: '+' + pts + (mult > 1 ? ' x' + mult : ''), t: 1, color: p.kind === 'golden' ? '#ffd700' : '#fff' });

  switch (p.kind) {
    case 'boss':
      p.hp -= bonus > 1 ? 3 : 1;
      if (p.bossType === 'herzog' && p.hits % 3 === 0) for (let i = 0; i < 2; i++) {
        const f = makePotato('fry', p.x, p.y); f.vx = (Math.random() - .5) * 700; f.vy = (Math.random() - .5) * 700; potatoes.push(f);
      }
      if (p.hp <= 0) defeatBoss(p);
      break;
    case 'sweet':
      p.hp--;
      if (p.hp <= 0) {
        p.flying = true; p.vy = -1300; p.vx = p.facing * 350;
        popups.push({ x: p.x, y: p.y - 80, text: TT('ABFLUG! 🚀', 'LIFTOFF! 🚀'), t: 1.4, big: true, color: '#ff9ad5' });
      } else popups.push({ x: p.x, y: p.y - 80, text: p.hp === 2 ? TT('Härter!', 'Harder!') : TT('Noch einmal!', 'One more!'), t: .9, color: '#ff9ad5' });
      break;
    case 'stack': toppleStack(p); break;
    case 'pommes': splitPommes(p); break;
    case 'fry': p.dead = true; burst(p.x, p.y, '#f2c94c', 10); break;
    case 'croquette': p.dead = true; burst(p.x, p.y, '#b5651d', 14); break;
    case 'baby': {
      p.dead = true; roundStats.babies++; poofSound();
      burst(p.x, p.y, '#ffb3d9', 14);
      const m = p.mama;
      if (m && !m.dead) {
        m.angry = 3;
        popups.push({ x: m.x, y: m.y - m.size - 20, text: TT('FINGER WEG VON MEINEN BABYS!', 'HANDS OFF MY BABIES!'), t: 1.4, color: '#ff6b6b' });
        if (rules.throws) for (const sp of [-.2, 0, .2]) throwAt(m, sp);
      }
      break;
    }
    case 'balloon':
      p.flying = true; p.vy = -120; p.vx = 0; popSound();
      save.stats.balloons++; if (save.stats.balloons >= 10) unlock('balloon');
      burst(balloonPos(p).x, balloonPos(p).y, '#ff4d6d', 18);
      popups.push({ x: p.x, y: p.y - p.size * 2, text: TT('PLOPP!', 'POP!'), t: 1, big: true, color: '#ff4d6d' });
      break;
    case 'twin':
      if (!o.fromTwin && p.twin && !p.twin.dead) {
        const tb = buttPos(p.twin);
        buttSlap(p.twin, tb.x, tb.y, { bonus, fromTwin: true, noLaunch: true });
        if (p.chainHit) p.chainHit.add(p.twin.id);
        popups.push({ x: (p.x + p.twin.x) / 2, y: p.y - 90, text: TT('DOPPELPO!', 'DOUBLE BUTT!'), t: 1.2, big: true, color: '#ffb3d9' });
      }
      break;
  }
  if (COOK_AT[p.kind] && p.hits >= COOK_AT[p.kind] && !p.dead) cook(p);
  if (p.kind === 'ninja' && !p.dead) teleport(p);
  maybeDrop(p);
  return pts;
}

function cook(p) {
  p.dead = true;
  const fv = feverTime > 0 ? 2 : 1;
  score += 50 * fv;
  save.stats.cooked[p.kind] = (save.stats.cooked[p.kind] || 0) + 1;
  roundStats.cooked++; roundStats.cookedKind[p.kind] = (roundStats.cookedKind[p.kind] || 0) + 1;
  if (p.kind === 'ninja' && save.stats.cooked.ninja >= 10) unlock('ninja');
  if (p.kind === 'ghost') unlock('ghost');
  if (Object.values(save.stats.cooked).reduce((a, b) => a + b, 0) >= 100) unlock('fries');
  piles.push({ x: p.x, y: p.y + p.size * .3, t: 10 });
  cookEvent('cook'); if (p.kind === 'golden') cookEvent('golden'); if (p.kind === 'racer') unlock('racer');
  burst(p.x, p.y, '#f2c94c', 24); burst(p.x, p.y, '#fff', 10);
  sizzleSound();
  popups.push({ x: p.x, y: p.y - 70, text: TT(`POMMES! +${50 * fv}`, `FRIES! +${50 * fv}`), t: 1.4, big: true, color: '#f2c94c' });
  if (p.wanted) {
    score += 200 * fv; wantedTimer = 6; unlock('wanted');
    burst(p.x, p.y, '#ff4040', 20);
    shout(TT(`KOPFGELD! +${200 * fv}`, `BOUNTY! +${200 * fv}`), '#ff6b6b');
  }
}

function splitPommes(p) {
  p.dead = true;
  poofSound();
  burst(p.x, p.y, '#f2c94c', 20);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2, f = makePotato('fry', p.x + Math.cos(a) * 30, p.y + Math.sin(a) * 30);
    f.vx = Math.cos(a) * 500; f.vy = Math.sin(a) * 500; f.flee = 1;
    potatoes.push(f);
  }
  popups.push({ x: p.x, y: p.y - 80, text: TT('POMMES-ALARM!', 'FRY ALERT!'), t: 1.3, big: true, color: '#f2c94c' });
}

function teleport(p) {
  burst(p.x, p.y, '#888', 18);
  let best = null, bestD = -1;
  for (let i = 0; i < 6; i++) {
    const c = { x: 100 + Math.random() * (W - 200), y: 150 + Math.random() * (H - 250) };
    const d = Math.hypot(c.x - mouse.x, c.y - mouse.y);
    if (d > bestD) { bestD = d; best = c; }
  }
  p.x = best.x; p.y = best.y; p.vx = p.vy = 0; p.target = null;
  burst(p.x, p.y, '#888', 18);
  poofSound();
}

function clonk(p, x, y) {
  clonkSound(); shake = Math.max(shake, 5);
  burst(x, y, '#dde', 10);
  popups.push({ x, y: y - 30, text: TT('KLONK! Erst ins Gesicht!', 'CLONK! Face first!'), t: 1, color: '#cfd8e0' });
}
function unarmor(p) {
  p.armored = false; p.angry = 1.5;
  clonkSound(); score += 5;
  burst(p.x, p.y, '#b0b8c0', 22);
  popups.push({ x: p.x, y: p.y - 80, text: TT('Rüstung ab! +5', 'Armor off! +5'), t: 1.2, big: true, color: '#cfd8e0' });
}
function faceSlap(p) {
  p.wobbleV += 10; p.vx -= p.facing * 200;
  slapSound(0);
  if (!rules.penalties) { popups.push({ x: mouse.x, y: mouse.y - 30, text: TT('Hihi!', 'Hehe!'), t: .8, color: '#ffe' }); return; }
  combo = 0; score = Math.max(0, score - 15);
  p.angry = 2;
  if (p.kind === 'boss') for (const sp of [-.25, 0, .25]) throwAt(p, sp);
  yelp(220); shake = 4;
  popups.push({ x: mouse.x, y: mouse.y - 30, text: pick(MAD[save.lang]), t: 1.2, color: '#ff9a9a' });
  popups.push({ x: mouse.x + 40, y: mouse.y + 10, text: '-15', t: 1, color: '#ff6b6b' });
}
function scoldOma(p) {
  roundStats.omaHit = true;
  save.seen.oma = (save.seen.oma || 0) + 1;
  p.angry = 2; p.wobbleV += 12; shake = 6;
  slapSound(0); yelp(260);
  if (!rules.penalties) return;
  combo = 0; score = Math.max(0, score - 50);
  popups.push({ x: p.x, y: p.y - 90, text: TT('SCHÄM DICH! -50', 'SHAME ON YOU! -50'), t: 1.5, big: true, color: '#ff6b6b' });
  shout(TT('SCHÄM DICH!', 'SHAME ON YOU!'), '#ff6b6b');
}
function maybeDrop(p) {
  const active = Object.values(power).some(v => v > 0);
  if (!active && !pickups.length && Math.random() < 0.12)
    pickups.push({ type: pick(Object.keys(POWERS)), x: clamp(p.x, 60, W - 60), y: clamp(p.y, 120, H - 60), t: 6, bob: 0 });
}

// Bomb slapped on the butt: everything else gets blasted.
function detonate(bomb) {
  bomb.dead = true;
  boomSound(); buzz(120); shake = 30;
  burst(bomb.x, bomb.y, '#ff9a2a', 40); burst(bomb.x, bomb.y, '#555', 25); burst(bomb.x, bomb.y, '#fff27a', 20);
  let n = 0;
  for (const q of [...potatoes]) {
    if (q.dead || q.flying) continue;
    const d = Math.hypot(q.x - bomb.x, q.y - bomb.y) || 1;
    q.vx += (q.x - bomb.x) / d * 900; q.vy += (q.y - bomb.y) / d * 900;
    if (q.kind === 'oma') continue;
    if (q.kind === 'bomb') { q.dead = true; continue; }
    if (q.kind === 'knight') q.armored = false;
    const b = buttPos(q);
    buttSlap(q, b.x, b.y, { bonus: 2, fromTwin: true, noLaunch: true }); n++;
  }
  shout(n ? TT(`KABUMM! ${n}x KARTOFFELBREI!`, `KABOOM! ${n}x MASHED!`) : TT('KABUMM!', 'KABOOM!'), '#ff9a2a');
}
// Bomb slapped anywhere else: it blows up in your face.
function backfire(bomb) {
  bomb.dead = true;
  boomSound(); buzz(200); shake = 25; combo = 0;
  burst(bomb.x, bomb.y, '#555', 35); burst(bomb.x, bomb.y, '#ff9a2a', 20);
  if (!timed()) { stun = 2; popups.push({ x: mouse.x, y: mouse.y - 30, text: TT('Betäubt!', 'Stunned!'), t: 1.4, big: true, color: '#ff6b6b' }); }
  else { timeLeft = Math.max(0, timeLeft - 5); popups.push({ x: mouse.x, y: mouse.y - 30, text: TT('-5 Sekunden!', '-5 seconds!'), t: 1.4, big: true, color: '#ff6b6b' }); }
  shout(TT('AUTSCH! FALSCHE SEITE!', 'OUCH! WRONG END!'), '#ff6b6b');
}

function throwAt(p, spread = 0) {
  if (!rules.throws) return;
  const sx = p.x + p.facing * p.size * .3, sy = p.y - p.size * .3;
  const tgt = vs && Math.random() < .5 ? vs.hand2 : mouse;
  const a = Math.atan2(tgt.y - sy, tgt.x - sx) + spread;
  const sp = p.kind === 'boss' ? 420 : 340;
  projectiles.push({ x: sx, y: sy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: 0, t: 4, deflected: false });
  p.squash = 1;
  whoosh();
}
function bonkHand() {
  stun = STUN_TIME; combo = 0; shake = 14;
  slapSound(1); yelp(160); buzz(80);
  popups.push({ x: mouse.x, y: mouse.y - 50, text: 'BONK!', t: 1, big: true, color: '#ff9a2a' });
  if (rules.rush) {
    lives--;
    popups.push({ x: mouse.x, y: mouse.y - 90, text: '💔', t: 1.2, big: true });
  }
}

function startFever() {
  feverTime = FEVER_TIME; feverAt = combo;
  unlock('fever');
  shout(TT('FEVER MODE! PUNKTE x2!', 'FEVER MODE! POINTS x2!'), '#ff5ad1', false);
}
function defeatBoss(p) {
  p.dead = true;
  score += 500;
  roundStats.bossKills++;
  if (p.bossType === 'knolle') unlock('king');
  boomSound(); buzz(250); shake = 35;
  for (const c of ['#ffd700', '#ff5a5a', '#c9955a', '#fff']) burst(p.x, p.y, c, 30);
  const b = BOSSES[p.bossType];
  let extra = '';
  if (rules.rush) { rushIndex++; rushNextAt = elapsed + 3; if (rushIndex >= rushOrder().length) setTimeout(() => end(true), 1200); }
  else if (rules.lives) { lives = Math.min(5, lives + 1); extra = ' +❤️'; }
  else if (timed()) { timeLeft += 5; extra = ' +5s'; }
  if (rules.bossEvery) nextBossAt = elapsed + rules.bossEvery;
  popups.push({ x: p.x, y: p.y - 80, text: '+500' + extra, t: 2, big: true, color: '#ffd700' });
  shout(TT(`${b.de} BESIEGT!`, `${b.en} DEFEATED!`), '#ffd700');
}

function checkCombo() {
  if (combo < lastAnnounced) lastAnnounced = 0;
  for (const [n, de, en] of COMBO_CALLS)
    if (combo >= n && lastAnnounced < n) { lastAnnounced = n; shout(TT(de, en), '#ffd966', false); }
  if (combo >= 50) unlock('combo50');
  if (combo < feverAt) feverAt = 0;
  if (combo >= feverAt + 20 && feverTime <= 0) startFever();
}

function chainHit(p, q) {
  if (vs && p.lastHitBy === 1 && vs.active === 0) return withP2(() => chainHit(p, q));
  p.chainHit.add(q.id);
  if (q.kind === 'oma' || q.kind === 'boss') { q.vx += p.vx * .4; q.vy += p.vy * .4; return; }
  if (q.kind === 'bomb') { detonate(q); return; }
  if (q.kind === 'knight' && q.armored) unarmor(q);
  q.vx += p.vx * .6; q.vy += p.vy * .6;
  chainCount++; chainTimer = 1; cookEvent('chain');
  const b = buttPos(q);
  buttSlap(q, b.x, b.y, { chainFrom: p });
  popups.push({ x: q.x, y: q.y - q.size - 30, text: TT(`KETTE x${chainCount}!`, `CHAIN x${chainCount}!`), t: 1, big: true, color: '#9ef0ff' });
  if (chainCount >= 3) unlock('chain');
  checkCombo();
}

function slap() {
  mouse.down = 1;
  if (state !== 'play') return;
  const hs = hitScale * (mouse.touch ? 1.35 : 1);
  if (stun > 0) { whoosh(); popups.push({ x: mouse.x, y: mouse.y - 40, text: '@#%!', t: .5, color: '#ccc' }); return; }
  onBeat = beatOffset() < 0.06; beatShown = false; slapHits = 0;

  // swat incoming potatoes back
  for (const pr of projectiles) {
    if (pr.deflected || Math.hypot(mouse.x - pr.x, mouse.y - pr.y) > 45 * hs) continue;
    pr.deflected = true; pr.vx *= -1.6; pr.vy = -Math.abs(pr.vy) - 300;
    score += 5; slapSound(2); buzz(10);
    burst(pr.x, pr.y, '#fff', 10);
    popups.push({ x: pr.x, y: pr.y - 30, text: TT('Abgewehrt! +5', 'Swatted! +5'), t: .9, color: '#9ef0ff' });
    onBeat = false; return;
  }
  // collect power-up (only when no potato is under the hand, so drops never steal a slap)
  const onPotato = potatoes.some(p => zoneAt(p, mouse.x, mouse.y, hs));
  for (const k of pickups) {
    if (onPotato || Math.hypot(mouse.x - k.x, mouse.y - k.y) > 50 * hs) continue;
    k.t = 0;
    power[k.type] = k.type === 'pan' ? panDur : POWER_DUR;
    slapSound(3); burst(k.x, k.y, POWERS[k.type].color, 20);
    shout(TT(POWERS[k.type].de, POWERS[k.type].en) + '!', POWERS[k.type].color);
    onBeat = false; return;
  }

  if (hitChicken(hs) || hitTornado(hs) || SLAP_HOOKS.some(h => h(hs))) { onBeat = false; return; }
  const swings = power.double > 0 ? 2 : 1;
  if (power.pan > 0) {
    let n = 0, bad = false;
    for (const p of [...potatoes]) {
      if (p.dead || p.flying || Math.hypot(mouse.x - p.x, mouse.y - p.y) > p.size + PAN_RADIUS * 0.6 * hs) continue;
      if (p.kind === 'oma') { scoldOma(p); bad = true; continue; }
      if (p.kind === 'bomb') { detonate(p); n++; continue; }
      if (p.kind === 'knight' && p.armored) { unarmor(p); n++; continue; }
      const b = buttPos(p);
      for (let s = 0; s < swings && !p.dead; s++) buttSlap(p, b.x, b.y);
      n++;
    }
    panSound(); buzz(25);
    if (!n && !bad && rules.penalties) combo = 0;
    else if (n >= 2) shout(TT(`MULTI-KLATSCH x${n}!`, `MULTI-SLAP x${n}!`), '#9ef0ff', false);
  } else {
    let hit = false;
    for (const p of [...potatoes].reverse()) {
      const z = zoneAt(p, mouse.x, mouse.y, hs);
      if (!z) continue;
      hit = true;
      if (p.kind === 'oma') scoldOma(p);
      else if (p.kind === 'bomb') { if (z === 'butt') detonate(p); else backfire(p); }
      else if (z === 'butt') { for (let s = 0; s < swings && !p.dead; s++) buttSlap(p, mouse.x, mouse.y); }
      else if (z === 'face') { if (p.kind === 'knight' && p.armored) unarmor(p); else faceSlap(p); }
      else {
        score += 2; p.wobbleV += 8; slapSound(0); whoosh();
        popups.push({ x: mouse.x, y: mouse.y - 20, text: TT('Tiefer!', 'Lower!'), t: .8, color: '#ffe' });
      }
      break;
    }
    if (!hit) {
      whoosh();
      if (combo > 0) popups.push({ x: mouse.x, y: mouse.y - 20, text: TT('daneben', 'miss'), t: .6, color: '#ddd' });
      if (rules.penalties) combo = 0;
    }
  }
  if (onBeat && slapHits) { roundStats.rhythm++; if (roundStats.rhythm >= 10) unlock('rhythm'); }
  onBeat = false;
  checkCombo();
}

function burst(x, y, color, n, g = 600) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 100 + Math.random() * 300;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: .6 + Math.random() * .4, color, r: 3 + Math.random() * 4, g });
  }
}

// ---------- weather, beetles, wanted ----------
function startWeather(type) {
  const w = WEATHER[type];
  weather = { type, t: w.dur }; weatherTick = 1.2;
  shout(`${w.icon} ${TT(w.de, w.en)}!`, '#cfe8ff', false);
}
function lightning() {
  const c = potatoes.filter(p => !p.dead && !p.flying && !['oma', 'boss', 'balloon'].includes(p.kind));
  if (!c.length) return;
  const q = pick(c);
  flash = 0.25; shake = Math.max(shake, 12);
  bolts.push({ x: q.x, y: q.y, t: 0.35, seed: Math.random() * 1000 });
  thunderSound();
  popups.push({ x: q.x, y: q.y - q.size - 20, text: TT('⚡ BLITZ!', '⚡ ZAP!'), t: 1, big: true, color: '#fff27a' });
  if (q.kind === 'bomb') detonate(q);
  else if (COOK_AT[q.kind]) cook(q);
  else { const b = buttPos(q); buttSlap(q, b.x, b.y, { noLaunch: true }); }
}
function freezeOne() {
  const c = potatoes.filter(p => !p.dead && !p.flying && p.frozen <= 0 && !['boss', 'balloon'].includes(p.kind));
  if (!c.length) return;
  const q = pick(c);
  q.frozen = 2.6; q.vx = q.vy = 0;
  freezeSound(); burst(q.x, q.y, '#e6f7ff', 14, 200);
}
function beetleEats(p) {
  p.beetle = null;
  burst(p.x, p.y, '#f2d03b', 8, 100);
  if (!rules.penalties) { popups.push({ x: p.x, y: p.y - 60, text: TT('Der Käfer fliegt weg', 'The beetle flies off'), t: 1, color: '#f2d03b' }); return; }
  crunchSound(); shake = Math.max(shake, 6);
  if (timed()) { timeLeft = Math.max(0, timeLeft - 2); popups.push({ x: p.x, y: p.y - 60, text: TT('🪲 Mampf! -2s', '🪲 Munch! -2s'), t: 1.3, big: true, color: '#ff6b6b' }); }
  else { score = Math.max(0, score - 30); popups.push({ x: p.x, y: p.y - 60, text: TT('🪲 Mampf! -30', '🪲 Munch! -30'), t: 1.3, big: true, color: '#ff6b6b' }); }
}

// ---------- fireworks & generic effects ----------
function updateFx(dt) {
  if (fireworksT > 0) {
    fireworksT -= dt;
    if (Math.random() < dt * 5) rockets.push({ x: W * (.15 + Math.random() * .7), y: H + 10, vy: -(520 + Math.random() * 260), fuse: .9 + Math.random() * .5, color: `hsl(${Math.random() * 360 | 0},100%,62%)` });
    if (fireworksT <= 0 && screen === 'end') ov.classList.remove('clear');
  }
  for (const r of rockets) {
    r.y += r.vy * dt; r.vy += 260 * dt; r.fuse -= dt;
    if (Math.random() < .6) particles.push({ x: r.x, y: r.y, vx: 0, vy: 30, t: .3, color: '#ffe9a8', r: 2, g: 0 });
    if (r.fuse <= 0) { burst(r.x, r.y, r.color, 45, 140); try { if (ac) noiseHit(0.3, 3, 'lowpass', 2000, 0.4); } catch (e) {} }
  }
  rockets = rockets.filter(r => r.fuse > 0);
  for (const q of particles) { q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.t -= dt; if (q.vr) q.rot += q.vr * dt; if (q.grow) q.r += q.grow * dt; }
  particles = particles.filter(q => q.t > 0);
  for (const q of popups) { q.y -= 50 * dt; q.t -= dt; }
  popups = popups.filter(q => q.t > 0);
}
