// ================= DESKTOP BUILD (Steam): quit, fullscreen, store images =================
// window.desktop only exists inside the Electron wrapper (desktop/preload.js).
if (window.desktop) {
  const baseMenu = SCREENS.menu;
  SCREENS.menu = () => baseMenu() + `<div class="row">
    <button class="small" data-act="fullscreen">🖥️ ${TT('Vollbild an/aus (F11)', 'Toggle fullscreen (F11)')}</button>
    <button class="small" data-act="quitApp">🚪 ${TT('Spiel beenden', 'Quit game')}</button></div>`;
  ACTIONS.quitApp = () => { window.desktop.writeSave(JSON.stringify(save)).finally(() => window.desktop.quit()); };
  ACTIONS.fullscreen = () => window.desktop.toggleFullscreen();
  addEventListener('keydown', e => { if (e.key === 'F11') { e.preventDefault(); window.desktop.toggleFullscreen(); } });
  const q = new URLSearchParams(location.search);
  if (q.get('shots') === '1') setTimeout(runShots, 300);
  if (q.get('trailer') === '1') setTimeout(() => runTrailer(), 300);
}

// Renders the Steam screenshots and capsule images (npm run shots). Never touches the player's save.
async function runShots() {
  const D = window.desktop;
  persist = () => {};
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const st = document.createElement('style');
  st.textContent = `#mute,#pauseBtn,#toasts{display:none!important}
    .capsule{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:30;box-sizing:border-box}
    .capsule.left{justify-content:flex-start;padding-left:4%} .capsule.top{align-items:flex-start;padding-top:7%}
    .capsule h1{font-family:"Comic Sans MS","Chalkboard SE",sans-serif;color:#ffd966;text-align:center;line-height:.95;margin:0;
      transform:rotate(-4deg);text-shadow:0.06em 0.06em 0 #3b2a14,0 0 0.4em rgba(0,0,0,.35);-webkit-text-stroke:0.02em #3b2a14}`;
  document.head.appendChild(st);
  Object.assign(save, { lang: 'en', music: false, introSeen: true, hat: 'none', hand: 'hand', field: 'acker' });
  save.vol.voice = 0;
  for (const e of ALBUM) save.seen[e.key] = 3 + (e.key.length % 5);
  if (state === 'intro') finishIntro();

  const quiet = () => {
    specialTimer = beetleTimer = wantedTimer = weatherTimer = sandTimer = 1e9;
    nextBossAt = Infinity; potatoes = []; pickups = []; projectiles = []; piles = []; popups = []; particles = [];
    chickens = []; sands = []; tornado = null; weather = null; announce = null;
    rules.speedMul = 0; G3.snow = G3.wet = 0; // nobody walks off or turns around while the picture is taken
  };
  const put = (k, x, y, o = {}) => {
    const p = makePotato(k, x, y);
    Object.assign(p, { throwCd: 1e9, patience: Infinity, facing: o.facing || p.facing }, o);
    potatoes.push(p); return p;
  };
  const slapMark = (p, n) => { for (let i = 0; i < n; i++) p.marks.push({ dx: -p.size * (.45 + i * .08), dy: p.size * (.15 + (i % 2) * .15), r: i, a: 1 }); p.redness = Math.min(1, n * .3); };
  const freeze = () => { for (const p of potatoes) { p.vx = p.vy = 0; } };
  const shot = async (name, settle = 350) => {
    freeze(); await wait(settle);
    await D.capture(name);
  };
  const size = async (w, h) => { await D.resize(w, h); await wait(500); };
  const title = (fs, where = '', text = 'KARTOFFEL<br>SPANK ASS') => {
    const d = document.createElement('div'); d.className = 'capsule ' + where;
    d.innerHTML = `<h1 style="font-size:${fs}">${text}</h1>`;
    document.body.appendChild(d); return d;
  };

  await size(1920, 1080);

  // 1: title screen
  showMenu(); mouse.x = W * .8; mouse.y = H * .75;
  await shot('screenshot_01_title', 800);

  // 2: busy classic round with a big combo
  startMode('classic'); quiet(); timeLeft = 23;
  const a = put('normal', W * .3, H * .45, { facing: 1 }); slapMark(a, 3); a.wobble = 6; a.flee = 1;
  put('golden', W * .62, H * .3, { facing: -1 });
  put('stack', W * .78, H * .7, { facing: -1 });
  const n = put('ninja', W * .15, H * .75, { facing: 1 }); slapMark(n, 1);
  put('sweet', W * .55, H * .72, { facing: 1 });
  piles = [{ x: W * .88, y: H * .32, t: 10 }];
  combo = 18; comboTimer = 1e9; score = 1240;
  const b = buttPos(a); mouse.x = b.x + 10; mouse.y = b.y; mouse.down = .7;
  popups.push({ x: b.x, y: b.y - 60, text: 'OUCH!', t: 1e9, big: true }, { x: b.x + 90, y: b.y - 10, text: '+70 x7', t: 1e9, color: '#fff' });
  burst(b.x, b.y, '#ff5a5a', 20); hitFx(b.x, b.y);
  shout('POTATO MASSACRE!'); announce.t = 1.2;
  await shot('screenshot_02_combo');

  // 3: boss fight in the snow
  startMode('classic'); quiet(); timeLeft = 17;
  spawnBoss('knolle'); announce = null;
  const boss = potatoes.find(p => p.kind === 'boss');
  Object.assign(boss, { x: W * .5, y: H * .55, facing: -1, hp: 9, throwCd: 1e9 }); slapMark(boss, 2); score = 1785;
  potatoes.filter(p => p.kind === 'guard').forEach((g, i) => Object.assign(g, { x: W * (.68 + i * .08), y: H * (.4 + i * .3), throwCd: 1e9, facing: -1 }));
  startWeather('snow'); announce = null; weather.t = 5; weatherTick = 1e9; G3.snow = 1;
  put('normal', W * .18, H * .35, { frozen: 1e9 });
  projectiles.push({ x: W * .38, y: H * .42, vx: -300, vy: 60, rot: 1, t: 1e9, deflected: false });
  mouse.x = W * .3; mouse.y = H * .6;
  await shot('screenshot_03_boss');

  // 4: chaos: tornado, quicksand, chickens, balloon, mama and babies
  startMode('classic'); quiet(); timeLeft = 31;
  startWeather('tornado'); announce = null; weather.t = 8;
  tornado = { x: W * .55, y: H * .52, vx: 0, t: 0, caught: [] };
  for (const a of [0.6, 2.6, 4.4]) tornado.caught.push(put('normal', W * .55, H * .45, { tornado, orbitA: a, orbitR: 70 + a * 8, size: 60 }));
  sands = [{ x: W * .2, y: H * .78, r: 120, t: 1e9, rot: 0 }];
  put('normal', W * .2, H * .7, { sinking: 1.7, sandImmune: 0 });
  piles = [{ x: W * .85, y: H * .86, t: 1e9 }]; spawnChicken(); Object.assign(chickens[0], { x: W * .78, y: H * .88, facing: 1 });
  put('balloon', W * .82, H * .42);
  addKind('mama'); const mama = potatoes.find(p => p.kind === 'mama'); mama.x = W * .2; mama.y = H * .3; mama.facing = 1;
  potatoes.filter(p => p.kind === 'baby').forEach((p, i) => { p.x = W * .2 - 90 - i * 60; p.y = H * .33; p.throwCd = 1e9; });
  combo = 14; comboTimer = 1e9; score = 2130;
  mouse.x = W * .45; mouse.y = H * .7;
  await shot('screenshot_04_chaos');

  // 5: two-player versus
  startMode('versus'); quiet(); timeLeft = 28;
  put('normal', W * .3, H * .5, { facing: 1 }); slapMark(potatoes[0], 2);
  put('bomb', W * .55, H * .35, { facing: -1, life: 6 });
  const w = put('normal', W * .72, H * .62, { facing: -1, beetle: { t: 3 } });
  put('wizard', W * .85, H * .3, { facing: -1 });
  w.wanted = true;
  score = 840; vs.p2.score = 910; combo = 7; vs.p2.combo = 9;
  mouse.x = W * .24; mouse.y = H * .62; vs.hand2.x = W * .62; vs.hand2.y = H * .7;
  await shot('screenshot_05_versus');

  // 6: potato album
  showMenu(); openScreen('album');
  await shot('screenshot_06_album', 900);

  // 7: story mode
  showMenu(); storyLevel = 10; openScreen('comic');
  await shot('screenshot_07_story', 700);

  // ---------- capsule images (store page art) ----------
  const capsule = async (name, w, h, opts = {}) => {
    await size(w, h);
    showMenu(); openScreen(null, true); state = 'menu'; quiet();
    const s = Math.min(w, h);
    const hero = put('normal', W * (opts.hx || .5), H * (opts.hy || .68), { size: s * (opts.ps || .32), facing: 1, noLabel: true });
    slapMark(hero, 2); hero.flee = 1;
    if (opts.extra) for (let i = 0; i < opts.extra; i++) {
      const k = ['golden', 'ninja', 'sweet', 'normal', 'knight', 'twin', 'pommes'][i % 7];
      put(k, W * ((i + .5) / opts.extra), H * (i % 2 ? .3 : .8), { size: s * .16, facing: i % 2 ? 1 : -1, noLabel: true });
    }
    const hb = buttPos(hero); mouse.x = hb.x - hero.size * .1; mouse.y = hb.y; mouse.down = .6;
    hitFx(hb.x, hb.y);
    const t = opts.title ? title(opts.title, opts.where) : null;
    await shot(name, 500);
    if (t) t.remove();
  };
  await capsule('capsule_header_920x430', 920, 430, { title: '74px', where: 'left', hx: .8, hy: .64, ps: .4 });
  await capsule('capsule_small_462x174', 462, 174, { title: '40px', where: 'left', hx: .86, hy: .66, ps: .46 });
  await capsule('capsule_main_1232x706', 1232, 706, { title: '104px', where: 'left', hx: .78, hy: .66, ps: .4 });
  await capsule('capsule_vertical_748x896', 748, 896, { title: '92px', where: 'top', hx: .45, hy: .78, ps: .34 });
  await capsule('library_capsule_600x900', 600, 900, { title: '76px', where: 'top', hx: .45, hy: .78, ps: .34 });
  await capsule('library_hero_3840x1240', 3840, 1240, { hx: .5, hy: .6, ps: .3, extra: 10 });

  if (typeof marketingShots === 'function') await marketingShots(size, wait);
  D.shotsDone();
}
