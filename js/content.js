// ================= MORE CONTENT: tutorial, potato cellar, seasonal events, Boss-Rush II =================
ACHIEVEMENTS.push(...[
  ['tutorial', '🎓', 'Klatsch-Schüler', 'Slap Student', 'Schließe das Tutorial ab.', 'Finish the tutorial.'],
  ['spider', '🕷️', 'Kammerjäger', 'Exterminator', 'Klatsch 5 Spinnen im Keller weg.', 'Slap away 5 spiders in the cellar.'],
  ['event', '🎉', 'Festtagsklatscher', 'Holiday Slapper', 'Spiele während eines Saison-Events.', 'Play during a seasonal event.'],
  ['rush2', '🧀', 'Adelsbezwinger', 'Noble Breaker', 'Gewinne Boss-Rush II.', 'Win Boss Rush II.'],
].map(([id, icon, de, en, dDe, dEn]) => ({ id, icon, de, en, dDe, dEn })));
FIELDS.push({ id: 'keller', icon: '🕯️', de: 'Kartoffelkeller', en: 'Potato Cellar', cost: 1500 });

// Count butt hits and finishers for the tutorial.
const _slapExtrasC = slapExtras;
slapExtras = (...a) => { roundStats.buttHits = (roundStats.buttHits || 0) + 1; return _slapExtrasC(...a); };
const _finisherC = finisher;
finisher = () => { const ok = state === 'play' && combo >= 10 && stun <= 0; _finisherC(); if (ok) roundStats.finishers = (roundStats.finishers || 0) + 1; };

const _extraRulesC = extraRules;
extraRules = (m, r) => {
  _extraRulesC(m, r);
  if (m === 'tutorial') Object.assign(r, { time: Infinity, penalties: false, throws: false, weather: false, wanted: false, bossAt: null, pool: [], noSpawn: true, beetleRate: 1e-6, speedMul: 0.55 });
  if (m === 'rush2') Object.assign(r, { time: Infinity, lives: 3, bossAt: null, rush: true, pool: [], wanted: false, weather: false, maxNormals: 2 });
  if (EVENT === 'wiesn' && !r.field) r.field = 'wiesn';
};

// ---------- tutorial ----------
let tut = null;
const TUT_STEPS = [
  { de: 'Klick auf den PO der Kartoffel: die Seite mit den zwei runden Backen!', en: "Click the potato's BUTT: the side with the two round cheeks!",
    setup: () => tutSpawn(1), done: () => (roundStats.buttHits || 0) >= 1 },
  { de: 'Nicht ins Gesicht! Das kostet normalerweise 15 Punkte und macht die Kartoffel wütend.', en: 'Not the face! That normally costs 15 points and makes the potato angry.',
    auto: 4.5 },
  { de: 'Klatsch dieselbe Kartoffel 4-mal. Dann ist sie durch und wird zu POMMES (+50)!', en: 'Slap the same potato 4 times. Then it is done and turns into FRIES (+50)!',
    setup: () => tutSpawn(1), done: () => roundStats.cooked >= 1 },
  { de: 'Treffer hintereinander ergeben eine COMBO und mehr Punkte. Schaffe eine 5er Combo!', en: 'Hits in a row build a COMBO for more points. Reach a 5-hit combo!',
    setup: () => tutSpawn(3), done: () => combo >= 5 },
  { de: 'Ab einer 10er Combo: RECHTSKLICK (oder F) = FINISHER! Hier ist eine 10er Combo, probier es aus!', en: 'At a 10-hit combo: RIGHT-CLICK (or F) = FINISHER! Here is a 10 combo, try it!',
    setup: () => { tutSpawn(3); combo = 10; }, hold: () => { comboTimer = 99; if (combo < 10 && !(roundStats.finishers > 0)) combo = 10; }, done: () => (roundStats.finishers || 0) >= 1 },
  { de: 'Wütende Kartoffeln werfen zurück. Klick die fliegende Kartoffel an, um sie abzuwehren!', en: 'Angry potatoes throw back. Click the flying potato to swat it away!',
    setup: () => { rules.throws = true; tutSpawn(1); }, hold: tutThrower, done: () => roundStats.swatted },
  { de: 'Super! Du bist bereit. Viel Spaß beim Klatschen!', en: 'Great! You are ready. Have fun slapping!', auto: 3 },
];
function tutSpawn(n) {
  for (let i = 0; i < n; i++) {
    const p = makePotato('normal', W * (0.3 + 0.2 * i), H * 0.55);
    p.throwCd = 1e9; p.patience = Infinity; potatoes.push(p);
  }
}
function tutThrower(dt) {
  if (projectiles.some(pr => pr.deflected)) roundStats.swatted = true;
  let p = potatoes.find(q => !q.dead);
  if (!p) { tutSpawn(1); p = potatoes[potatoes.length - 1]; }
  tut.throwT = (tut.throwT || 1) - dt;
  if (tut.throwT <= 0 && !projectiles.some(pr => !pr.deflected)) {
    tut.throwT = 2;
    const sx = p.x, sy = p.y - p.size * .3, a = Math.atan2(mouse.y - sy, mouse.x - sx);
    projectiles.push({ x: sx, y: sy, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, rot: 0, t: 5, deflected: false });
  }
}
function startTutorial(then) {
  tut = { step: -1, t: 0, then };
  startMode('tutorial');
  roundStats.buttHits = 0;
  potatoes = [];
  tutNext();
}
function tutNext() {
  tut.step++; tut.t = 0;
  const s = TUT_STEPS[tut.step];
  if (!s) return tutFinish();
  if (s.setup) s.setup();
  bell([660, 880], 0.3, 0.12);
}
function tutFinish() {
  save.tutorialDone = true; persist(); unlock('tutorial');
  const then = tut.then; tut = null;
  toast('🎓 ' + TT('Tutorial geschafft!', 'Tutorial complete!'));
  if (then) startMode(then); else showMenu();
}
UPDATE_HOOKS.push((dt, wdt, play) => {
  if (!tut || mode !== 'tutorial' || !play) return;
  const s = TUT_STEPS[tut.step]; tut.t += dt;
  if (s.hold) s.hold(dt);
  if (s.setup && s !== TUT_STEPS[5] && !potatoes.some(p => !p.dead && !p.flying)) s.setup();
  if ((s.auto && tut.t >= s.auto) || (s.done && s.done())) tutNext();
});
TOP_HOOKS.push(() => {
  if (!tut || mode !== 'tutorial' || (state !== 'play' && state !== 'paused')) return;
  const s = TUT_STEPS[tut.step]; if (!s) return;
  const text = TT(s.de, s.en), w = Math.min(760, W - 40), x = W / 2 - w / 2, y = 70;
  ctx.font = 'bold 22px "Comic Sans MS", sans-serif';
  const lines = []; let line = '';
  for (const word of text.split(' ')) {
    const t = line ? line + ' ' + word : word;
    if (ctx.measureText(t).width > w - 40) { lines.push(line); line = word; } else line = t;
  }
  lines.push(line);
  const h = 54 + lines.length * 30;
  ctx.fillStyle = 'rgba(59,42,20,.92)'; ctx.strokeStyle = '#ffd966'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffd966'; ctx.textAlign = 'left'; ctx.font = 'bold 16px "Comic Sans MS", sans-serif';
  ctx.fillText(`🎓 TUTORIAL ${tut.step + 1}/${TUT_STEPS.length} · ${TT('Esc = Pause/Überspringen', 'Esc = pause/skip')}`, x + 20, y + 28);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 22px "Comic Sans MS", sans-serif';
  lines.forEach((l, i) => ctx.fillText(l, x + 20, y + 60 + i * 30));
});
ACTIONS.tutorial = () => startTutorial(null);
{
  const baseMode = ACTIONS.mode;
  ACTIONS.mode = d => (d.mode === 'classic' && !save.tutorialDone) ? startTutorial('classic') : baseMode(d);
}

// ---------- potato cellar: stone floor, lantern light, spiders ----------
let spiders = [], spiderTimer = 4;
const inCellar = () => (rules.field || save.field) === 'keller';
const _drawBackgroundC = drawBackground;
drawBackground = () => {
  if (!inCellar()) return _drawBackgroundC();
  ctx.fillStyle = '#2e2a26'; ctx.fillRect(0, 0, W, H);
  const tw = 96, th = 56;
  for (let r = 0, y = 0; y < H; r++, y += th) for (let c = -1, x = (r % 2) * -tw / 2; x < W; c++, x += tw) {
    const shade = 52 + ((r * 7 + c * 13) % 5) * 5;
    ctx.fillStyle = `rgb(${shade},${shade - 4},${shade - 10})`;
    ctx.fillRect(x + 3, y + 3, tw - 6, th - 6);
  }
  ctx.fillStyle = '#4a3020'; ctx.fillRect(0, 0, W, 64);
  ctx.fillStyle = '#6b4420'; ctx.fillRect(0, 56, W, 10);
  for (let x = 60; x < W; x += 140) {
    ctx.fillStyle = 'rgba(180,200,150,.55)'; ctx.fillRect(x, 18, 26, 38);
    ctx.fillStyle = '#8a5a2b'; ctx.fillRect(x - 2, 14, 30, 7);
  }
  for (const bx of [60, W - 60]) {
    ctx.fillStyle = '#6b4420'; ctx.strokeStyle = '#3b2a14'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(bx, H - 90, 50, 70, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx - 50, H - 120); ctx.lineTo(bx + 50, H - 120); ctx.moveTo(bx - 50, H - 60); ctx.lineTo(bx + 50, H - 60); ctx.stroke();
  }
};
UPDATE_HOOKS.push((dt, wdt, play) => {
  if (!inCellar() || !play) { if (!play && state !== 'paused') spiders = []; return; }
  spiderTimer -= dt;
  if (spiderTimer <= 0 && spiders.length < 3) {
    spiderTimer = 5 + Math.random() * 5;
    spiders.push({ x: 80 + Math.random() * (W - 160), y: 60, len: 200 + Math.random() * (H - 420), st: 'down', t: 0, sw: Math.random() * 6 });
  }
  for (const s of spiders) {
    s.sw += dt * 2;
    if (s.st === 'down') { s.y += 170 * wdt; if (s.y >= s.len) { s.st = 'hang'; s.t = 4; } }
    else if (s.st === 'hang') { s.t -= wdt; if (s.t <= 0) s.st = 'up'; }
    else if (s.st === 'up') { s.y -= 220 * wdt; if (s.y < 40) s.gone = true; }
    else if (s.st === 'fall') { s.y += 600 * wdt; if (s.y > H + 40) s.gone = true; }
    const sx = s.x + Math.sin(s.sw) * 14;
    if (s.st !== 'fall' && s.st !== 'up' && stun <= 0 && rules.throws && Math.hypot(mouse.x - sx, mouse.y - s.y) < 32) {
      bonkHand(); s.st = 'up';
      popups.push({ x: mouse.x, y: mouse.y - 90, text: TT('Iiih! Spinne!', 'Eek! Spider!'), t: 1.2, big: true, color: '#c9a0ff' });
    }
  }
  spiders = spiders.filter(s => !s.gone);
});
SLAP_HOOKS.push(hs => {
  const s = spiders.find(s => s.st !== 'fall' && Math.hypot(mouse.x - (s.x + Math.sin(s.sw) * 14), mouse.y - s.y) < 40 * hs);
  if (!s) return false;
  s.st = 'fall'; score += 15; slapSound(1);
  burst(s.x, s.y, '#555', 10);
  popups.push({ x: s.x, y: s.y - 40, text: TT('Spinne weg! +15', 'Spider gone! +15'), t: 1, color: '#c9a0ff' });
  save.stats.spiders = (save.stats.spiders || 0) + 1;
  if (save.stats.spiders >= 5) unlock('spider');
  return true;
});
WORLD_HOOKS.push(() => {
  for (const s of spiders) {
    const sx = s.x + (s.st === 'fall' ? 0 : Math.sin(s.sw) * 14);
    if (s.st !== 'fall') { ctx.strokeStyle = 'rgba(230,230,230,.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(s.x, 0); ctx.lineTo(sx, s.y); ctx.stroke(); }
    ctx.strokeStyle = '#111'; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) for (const side of [-1, 1]) {
      const a = (i - 1.5) * 0.45, wig = Math.sin(clock * 12 + i) * 3;
      ctx.beginPath(); ctx.moveTo(sx, s.y);
      ctx.quadraticCurveTo(sx + side * 16, s.y - 10 + a * 20, sx + side * 24, s.y + a * 22 + wig); ctx.stroke();
    }
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.ellipse(sx, s.y, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff3030';
    ctx.beginPath(); ctx.arc(sx - 4, s.y - 5, 2.5, 0, Math.PI * 2); ctx.arc(sx + 4, s.y - 5, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  if (inCellar()) { // lantern light around the hand
    const g = ctx.createRadialGradient(mouse.x, mouse.y, 40, mouse.x, mouse.y, 340);
    g.addColorStop(0, 'rgba(255,190,90,.12)'); const k = G3.on ? .5 : 1; // the 3D renderer already lights the cellar
    g.addColorStop(0.5, `rgba(20,12,5,${.35 * k * k})`); g.addColorStop(1, `rgba(10,6,2,${.82 * k})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
});

// ---------- seasonal events (December, Halloween, Oktoberfest) ----------
function currentEvent() {
  const q = new URLSearchParams(location.search).get('event');
  if (q) return q === 'none' ? null : q;
  const d = new Date(), m = d.getMonth() + 1, day = d.getDate();
  if (m === 12) return 'xmas';
  if ((m === 10 && day >= 20) || (m === 11 && day <= 2)) return 'halloween';
  if ((m === 9 && day >= 16) || (m === 10 && day <= 6)) return 'wiesn';
  return null;
}
const EVENT = currentEvent();
let eventHat = EVENT === 'xmas' ? 'santa' : EVENT === 'wiesn' ? 'tirol' : 'none';
const EVENT_INFO = {
  xmas: { icon: '🎄', de: 'Weihnachts-Event: Nikolausmützen, Glühkartoffeln und viel Schnee!', en: 'Christmas event: Santa hats, mulled potatoes and lots of snow!' },
  halloween: { icon: '🎃', de: 'Halloween-Event: Kürbiskartoffeln und Fledermäuse!', en: 'Halloween event: pumpkin potatoes and bats!' },
  wiesn: { icon: '🍺', de: 'Oktoberfest-Event: Tirolerhüte und die Wiesn für alle!', en: 'Oktoberfest event: Alpine hats and the festival field for everyone!' },
};
if (EVENT === 'xmas') SKINS.golden = ['#e8553b', '#a8301a'];
if (EVENT === 'halloween') { SKINS.normal = ['#e8862a', '#b0581a']; SKINS.twin = ['#f09a3a', '#b8601e']; }
const _drawHatC = drawHat;
drawHat = (h, s) => {
  if (h !== 'santa') return _drawHatC(h, s);
  const hx = s * .2, hy = -s * .58;
  ctx.fillStyle = '#d62828'; ctx.strokeStyle = '#7a1010'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(hx - s * .26, hy); ctx.quadraticCurveTo(hx, hy - s * .7, hx + s * .32, hy - s * .3); ctx.lineTo(hx + s * .26, hy); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.roundRect(hx - s * .3, hy - s * .07, s * .6, s * .12, s * .06); ctx.fill();
  ctx.beginPath(); ctx.arc(hx + s * .32, hy - s * .3, s * .08, 0, Math.PI * 2); ctx.fill();
};
if (EVENT === 'xmas') {
  const _startWeatherC = startWeather;
  startWeather = type => _startWeatherC(Math.random() < .5 ? 'snow' : type);
}
if (EVENT === 'halloween') WORLD_HOOKS.push(() => {
  ctx.fillStyle = 'rgba(30,10,40,.25)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#111';
  for (let i = 0; i < 5; i++) {
    const x = ((clock * (60 + i * 15) + i * 400) % (W + 200)) - 100, y = 90 + i * 40 + Math.sin(clock * 3 + i) * 20, f = Math.sin(clock * 18 + i) * 10;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 14, y - 10 - f, x - 26, y + 2); ctx.quadraticCurveTo(x - 14, y - 2, x, y + 4);
    ctx.quadraticCurveTo(x + 14, y - 2, x + 26, y + 2); ctx.quadraticCurveTo(x + 14, y - 10 - f, x, y); ctx.fill();
  }
});
UPDATE_HOOKS.push((dt, wdt, play) => { if (EVENT && play) unlock('event'); });

// ---------- Boss-Rush II: Countess Gratin and Prince Rösti ----------
Object.assign(BOSSES, {
  gratin: { size: 150, hp: 28, speed: 75, skin: ['#f3d27a', '#c9a04a'], icon: '🧀', de: 'GRÄFIN GRATIN', en: 'COUNTESS GRATIN' },
  rosti: { size: 160, hp: 30, speed: 85, skin: ['#c98a3a', '#8a5a1a'], icon: '🥔', de: 'FÜRST RÖSTI', en: 'PRINCE RÖSTI' },
});
ALBUM.push(...[
  ['boss_gratin', '🧀', 'Gräfin Gratin', 'Countess Gratin', 'Überbäckt sich selbst. Dann hilft nur Warten.', 'Bakes herself a crust. Then all you can do is wait.'],
  ['boss_rosti', '🥔', 'Fürst Rösti', 'Prince Rösti', 'Zerbröselt bei halber Kraft in Rennkartoffeln.', 'Crumbles into racing potatoes at half strength.'],
].map(([key, icon, de, en, dDe, dEn]) => ({ key, icon, de, en, dDe, dEn })));
function rushOrder() { return mode === 'rush2' ? ['gratin', 'rosti', 'kloss'] : RUSH_ORDER; }
const _bossShieldedC = bossShielded;
bossShielded = p => _bossShieldedC(p) || p.crust > 0;
const _shieldClonkC = shieldClonk;
shieldClonk = (p, x, y) => {
  if (!(p.crust > 0)) return _shieldClonkC(p, x, y);
  clonkSound(); burst(x, y, '#f3d27a', 10);
  popups.push({ x, y: y - 30, text: TT('Überbacken! Kurz warten!', 'Baked crust! Wait a moment!'), t: 1, color: '#f3d27a' });
};
UPDATE_HOOKS.push((dt, wdt, play) => {
  if (!play) return;
  for (const p of potatoes) {
    if (p.kind !== 'boss' || p.dead) continue;
    if (p.bossType === 'gratin') {
      p.crustCd = (p.crustCd === undefined ? 4 : p.crustCd) - wdt;
      p.crust = Math.max(0, (p.crust || 0) - wdt);
      if (p.crustCd <= 0) { p.crust = 1.8; p.crustCd = 5; sizzleSound(); }
    }
    if (p.bossType === 'rosti' && !p.crumbled && p.hp <= p.maxHp / 2) {
      p.crumbled = true; spawnRacer(); spawnRacer();
      shout(TT('FÜRST RÖSTI ZERBRÖSELT!', 'PRINCE RÖSTI CRUMBLES!'), '#c98a3a');
    }
  }
});
const _drawKindExtrasC = drawKindExtras;
drawKindExtras = (p, s, fx, fy) => {
  _drawKindExtrasC(p, s, fx, fy);
  if (p.kind !== 'boss') return;
  if (p.bossType === 'gratin') {
    ctx.fillStyle = '#ffe9a0';
    for (const x of [-.3, -.05, .25]) { ctx.beginPath(); ctx.ellipse(x * s, -s * .55, s * .07, s * .16, 0, 0, Math.PI * 2); ctx.fill(); }
    if (p.crust > 0) {
      ctx.fillStyle = 'rgba(214,150,40,.7)';
      ctx.beginPath(); ctx.ellipse(s * .1, -s * .05, s * .8, s * .65, -0.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(120,70,10,.6)';
      for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(Math.cos(i * 2.4) * s * .45, Math.sin(i * 1.7) * s * .35, s * .05, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  if (p.bossType === 'rosti') {
    ctx.strokeStyle = 'rgba(110,60,10,.55)'; ctx.lineWidth = Math.max(2, s * .02);
    for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(-s * .55, i * s * .1); ctx.quadraticCurveTo(0, i * s * .1 + s * .08, s * .65, i * s * .1 - s * .04); ctx.stroke(); }
  }
};
{
  const _endC = end;
  end = function (win) {
    if (mode !== 'rush2') return _endC(win);
    const keep = save.rushBest; save.rushBest = save.rush2Best || 0;
    _endC(win);
    save.rush2Best = save.rushBest; save.rushBest = keep; persist();
    if (win) unlock('rush2');
  };
}

// ---------- menu additions ----------
{
  const baseMenu = SCREENS.menu;
  SCREENS.menu = () => {
    const ev = EVENT && EVENT_INFO[EVENT];
    return (ev ? `<div class="demo-banner">${ev.icon} ${TT(ev.de, ev.en)}</div>` : '') + baseMenu().replace(
      `<div class="row">\n      ${openBtn('shop', '🛒 Shop')}`,
      `<div class="row">
      ${save.ach.rush ? modeBtn('rush2', '🧀 BOSS-RUSH II', TT('Gräfin Gratin & Fürst Rösti', 'Countess Gratin & Prince Rösti'))
        : `<button class="mode" disabled>🧀 BOSS-RUSH II<small>${TT('Erst Boss-Rush gewinnen', 'Win Boss Rush first')}</small></button>`}
      <button class="mode" data-act="tutorial">🎓 TUTORIAL<small>${TT('Die Grundlagen in 2 Minuten', 'The basics in 2 minutes')}</small></button>
      </div>
      <div class="row">\n      ${openBtn('shop', '🛒 Shop')}`);
  };
}
