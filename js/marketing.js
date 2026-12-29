// ================= MARKETING: autopilot, trailer recording, library logo, achievement icons =================
// Only runs inside the desktop wrapper via `npm run trailer` / `npm run shots`.

// ---------- autopilot: plays the game on camera ----------
let bot = null; // { rate, cd, oma, finishAt }
function botTargets() {
  return potatoes.filter(p => !p.dead && !p.flying && p.kind !== 'oma' && !(p.kind === 'boss' && bossShielded(p)))
    .concat(bot.oma ? potatoes.filter(p => p.kind === 'oma' && !p.dead) : []);
}
function botStep(dt, b) {
  b.cd -= dt;
  const pr = projectiles.find(q => !q.deflected && Math.hypot(q.x - mouse.x, q.y - mouse.y) < 170);
  let tx, ty;
  if (pr) { tx = pr.x; ty = pr.y; }
  else if (tornado && tornado.caught.length >= 2) { tx = tornado.x; ty = tornado.y - 40; }
  else {
    const list = b.oma ? potatoes.filter(p => p.kind === 'oma' && !p.dead) : botTargets();
    if (!list.length) return;
    const t = list.reduce((best, p) => Math.hypot(p.x - mouse.x, p.y - mouse.y) < Math.hypot(best.x - mouse.x, best.y - mouse.y) ? p : best);
    const pt = t.kind === 'knight' && t.armored ? facePos(t) : buttPos(t);
    tx = pt.x; ty = pt.y;
  }
  const dx = tx - mouse.x, dy = ty - mouse.y, d = Math.hypot(dx, dy), step = 2600 * dt;
  if (d > step) { mouse.x += dx / d * step; mouse.y += dy / d * step; } else { mouse.x = tx; mouse.y = ty; }
  if (d < 18 && b.cd <= 0) { slap(); b.cd = b.rate; }
  if (b.finishAt && combo >= b.finishAt) { finisher(); b.finishAt = 0; }
}
UPDATE_HOOKS.push((dt, wdt, play) => {
  if (!bot || !play) return;
  botStep(dt, bot);
  if (vs && bot.p2) withP2(() => botStep(dt, bot.p2));
});

// ---------- title cards and a canvas HUD for the recording ----------
let trailerCard = null, trailerHud = false;
TOP_HOOKS.push(() => {
  if (trailerHud && (state === 'play')) {
    ctx.font = 'bold 34px "Comic Sans MS", sans-serif'; ctx.textAlign = 'left'; ctx.lineWidth = 6; ctx.strokeStyle = '#3b2a14'; ctx.fillStyle = '#fff';
    const s = vs ? `P1 ${score} · P2 ${vs.p2.score}` : `Score ${score}`;
    ctx.strokeText(s, 30, 52); ctx.fillText(s, 30, 52);
    if (combo > 1) { ctx.textAlign = 'right'; const c = `${combo} combo x${comboMult()}`; ctx.strokeText(c, W - 30, 52); ctx.fillStyle = '#ffd966'; ctx.fillText(c, W - 30, 52); }
  }
  const c = trailerCard; if (!c) return;
  const age = clock - c.t0, a = Math.min(1, age * 4, (c.dur - age) * 4);
  if (a <= 0) { if (age > c.dur) trailerCard = null; return; }
  ctx.save(); ctx.globalAlpha = a;
  if (c.full) { ctx.fillStyle = 'rgba(40,25,10,.55)'; ctx.fillRect(0, 0, W, H); }
  else { const g = ctx.createLinearGradient(0, H * .72, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.65)'); ctx.fillStyle = g; ctx.fillRect(0, H * .7, W, H * .3); }
  const pop = 1 + Math.max(0, 0.25 - age) * 1.2;
  ctx.translate(W / 2, c.full ? H * .42 : H * .86); ctx.rotate(-0.03); ctx.scale(pop, pop);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.font = `900 ${c.size || 86}px "Comic Sans MS", sans-serif`;
  ctx.lineWidth = 16; ctx.strokeStyle = '#3b2a14'; ctx.fillStyle = '#ffd966';
  c.text.split('\n').forEach((l, i, arr) => { const y = (i - (arr.length - 1) / 2) * (c.size || 86) * 1.05; ctx.strokeText(l, 0, y); ctx.fillText(l, 0, y); });
  if (c.sub) { ctx.font = 'bold 44px "Comic Sans MS", sans-serif'; ctx.lineWidth = 8; ctx.fillStyle = '#fff'; const y = (c.size || 86) * (c.text.split('\n').length * .55) + 50; ctx.strokeText(c.sub, 0, y); ctx.fillText(c.sub, 0, y); }
  ctx.restore();
});
const card = (text, dur, o = {}) => { trailerCard = Object.assign({ text, dur, t0: clock }, o); };

// ---------- trailer: ~47 s of scripted gameplay, recorded with sound ----------
async function runTrailer() {
  const D = window.desktop;
  persist = () => {};
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const st = document.createElement('style');
  st.textContent = '#mute,#pauseBtn,#toasts,#hud{display:none!important}';
  document.head.appendChild(st);
  Object.assign(save, { lang: 'en', music: true, hat: 'none', hand: 'hand', field: 'acker', tutorialDone: true });
  save.vol = { music: 0.75, sfx: 0.9, voice: 0 };
  eventHat = 'none';
  await D.resize(1920, 1080); await wait(600);

  const a = audio(); applyVolumes();
  const dest = a.createMediaStreamDestination(); busMusic.connect(dest); busSfx.connect(dest);
  // Picture: canvas frames go straight to the hardware H.264 encoder, one per 1/60 s slot (MediaRecorder drops frames).
  // Sound: MediaRecorder. ffmpeg joins both, see steam/STEAM-CHECKLIST.md.
  const rec = new MediaRecorder(dest.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 256e3 });
  const video = []; let slot = 0, fresh = 0, recording = false;
  const enc = new VideoEncoder({ output: c => { const d = new Uint8Array(c.byteLength); c.copyTo(d); video.push(d); }, error: e => console.warn('encoder: ' + e) });
  enc.configure({ codec: 'avc1.640033', width: cv.width, height: cv.height, framerate: 60, bitrate: 45e6, hardwareAcceleration: 'prefer-hardware', latencyMode: 'realtime', avc: { format: 'annexb' } });
  const grab = () => { // runs after the game has drawn its frame
    if (!recording) return;
    const due = Math.floor((performance.now() - t0) * .06) + 1;
    if (due > slot) fresh++;
    while (slot < due) { const fr = new VideoFrame(cv, { timestamp: Math.round(slot * 1e6 / 60) }); enc.encode(fr, { keyFrame: slot % 120 === 0 }); fr.close(); slot++; }
    requestAnimationFrame(grab);
  };
  const chunks = []; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const marks = []; let t0 = 0;
  const mark = name => marks.push({ name, t: +((performance.now() - t0) / 1000).toFixed(2) });
  const quiet = () => { specialTimer = beetleTimer = wantedTimer = weatherTimer = sandTimer = 1e9; nextBossAt = Infinity; };
  const put = (k, x, y) => { const p = makePotato(k, x, y); p.patience = Infinity; potatoes.push(p); return p; };
  trailerHud = true;

  rec.start(500); t0 = performance.now(); recording = true; requestAnimationFrame(grab);
  // 1. intro cartoon
  mark('intro'); startIntro(() => {}); await wait(6200);
  // 2. gameplay
  mark('gameplay'); startMode('classic'); quiet(); specialTimer = 1; timeLeft = 40;
  bot = { rate: 0.17, cd: 0 }; mouse.x = W / 2; mouse.y = H / 2;
  for (const [x, y] of [[.25, .4], [.6, .35], [.75, .7], [.4, .7]]) put('normal', W * x, H * y);
  card('SLAP THEIR\nSTARCHY BUTTS!', 2.6); await wait(4200);
  put('golden', W * .5, H * .5); put('stack', W * .2, H * .75);
  card('BUILD HUGE COMBOS', 2.2); await wait(3800);
  // 2b. ragdoll: one bomb sends a whole crowd flying
  mark('ragdoll'); bot = null; startMode('classic'); quiet(); rules.noSpawn = true; timeLeft = 33; potatoes = [];
  const bomb = put('bomb', W * .5, H * .56); bomb.life = 9;
  ['normal', 'golden', 'normal', 'wizard', 'normal', 'knight', 'mama', 'normal', 'normal'].forEach((k, i) => { const a = i / 9 * Math.PI * 2, p = put(k, W * .5 + Math.cos(a) * 330, H * .56 + Math.sin(a) * 210); p.throwCd = 1e9; p.facing = Math.cos(a) > 0 ? 1 : -1; });
  const bb = buttPos(bomb); mouse.x = bb.x - 130; mouse.y = bb.y + 60; card('SEND THEM FLYING', 3);
  await wait(900); { const b = buttPos(bomb); mouse.x = b.x; mouse.y = b.y; mouse.down = 1; } detonate(bomb);
  await wait(500); bot = { rate: 0.2, cd: 0 }; await wait(3700);
  // 3. finisher
  mark('finisher'); combo = Math.max(combo, 12); comboTimer = 5;
  for (let i = 0; i < 6; i++) put(['normal', 'ninja', 'sweet', 'normal', 'knight', 'twin'][i], W * (.15 + i * .14), H * (i % 2 ? .35 : .65));
  card('UNLEASH THE FINISHER', 2.4); bot.finishAt = 10; await wait(3600);
  // 4. boss
  mark('boss'); startMode('classic'); quiet(); timeLeft = 30; potatoes = [];
  spawnBoss('knolle'); const boss = potatoes.find(p => p.kind === 'boss'); boss.x = W * .55; boss.y = H * .55; boss.hp = 7;
  bot = { rate: 0.15, cd: 0 };
  card('DEFEAT ROYAL BOSSES', 2.4); await wait(6200);
  // 5. weather chaos
  mark('tornado'); startMode('classic'); quiet(); timeLeft = 30; potatoes = [];
  startWeather('tornado'); weather.t = 8; tornado = { x: W * .3, y: H * .55, vx: 60, t: 0, caught: [] };
  for (let i = 0; i < 4; i++) put('normal', W * (.25 + i * .05), H * (.45 + (i % 2) * .15));
  sands = [{ x: W * .75, y: H * .78, r: 110, t: 20, rot: 0 }]; put('normal', W * .75, H * .72);
  bot = { rate: 0.16, cd: 0.8 }; mouse.x = W * .5; mouse.y = H * .3;
  card('SURVIVE TORNADOS\n& QUICKSAND', 2.6, { size: 78 }); await wait(5600);
  // 6. grandma gag
  mark('grandma'); startMode('classic'); quiet(); timeLeft = 30; potatoes = []; weather = null; tornado = null; sands = [];
  const oma = put('oma', W * .55, H * .55); oma.life = 99; put('normal', W * .25, H * .4);
  bot = { rate: 1.6, cd: 1.2, oma: true }; // one scolding at a time mouse.x = W * .2; mouse.y = H * .7;
  card('...BUT NEVER\nSLAP GRANDMA', 2.8, { size: 80 }); await wait(4200);
  // 7. versus
  mark('versus'); bot = null; startMode('versus'); quiet(); timeLeft = 40;
  for (const [x, y] of [[.25, .4], [.4, .7], [.6, .35], [.78, .65], [.5, .5]]) put('normal', W * x, H * y);
  bot = { rate: 0.18, cd: 0, p2: { rate: 0.2, cd: 0 } };
  card('PLAY WITH A FRIEND', 2.4); await wait(4600);
  // 8. end card
  mark('endcard'); bot = null; startMode('classic'); quiet(); timeLeft = 99; potatoes = [];
  for (const [x, y] of [[.15, .75], [.85, .72], [.3, .3], [.7, .28]]) put('normal', W * x, H * y);
  mouse.x = -200; mouse.y = -200;
  card('KARTOFFEL\nSPANK ASS', 5.5, { full: true, size: 150, sub: 'Wishlist now on Steam' }); await wait(5400);
  mark('end');
  recording = false; console.warn(`${fresh} different frames in ${slot} slots`);
  rec.stop(); await new Promise(r => { rec.onstop = r; });
  trailerHud = false;
  await enc.flush();
  await D.saveFile('trailer_raw.h264', new Uint8Array(await new Blob(video).arrayBuffer()));
  await D.saveFile('trailer_raw.webm', new Uint8Array(await new Blob(chunks).arrayBuffer()));
  await D.saveFile('trailer_marks.json', new TextEncoder().encode(JSON.stringify(marks, null, 1)));
  D.shotsDone();
}

// ---------- extra store images: transparent library logo and achievement icons ----------
async function marketingShots(size, wait) {
  const D = window.desktop;
  const layer = document.createElement('div');
  layer.style.cssText = 'position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center';
  document.body.appendChild(layer);
  const hideGame = on => {
    document.documentElement.style.background = on ? 'transparent' : '';
    document.body.style.background = on ? 'transparent' : '';
    cv.style.visibility = on ? 'hidden' : '';
    ov.style.display = on ? 'none' : '';
  };
  hideGame(true);
  // library logo: the title on a transparent background
  await size(1280, 720);
  layer.innerHTML = `<h1 style="font-family:'Comic Sans MS','Chalkboard SE',sans-serif;font-size:170px;line-height:.95;margin:0;text-align:center;color:#ffd966;
    transform:rotate(-4deg);text-shadow:10px 10px 0 #3b2a14;-webkit-text-stroke:4px #3b2a14">KARTOFFEL<br>SPANK ASS</h1>`;
  await wait(400); await D.capture('library_logo_1280x720');
  // achievement icons: 256x256, unlocked and locked versions
  await size(256, 256);
  for (const ach of ACHIEVEMENTS) {
    for (const locked of [false, true]) {
      layer.innerHTML = `<div style="width:256px;height:256px;border-radius:36px;display:flex;align-items:center;justify-content:center;
        background:${locked ? 'radial-gradient(#666,#333)' : 'radial-gradient(#ffe27a,#e0902a)'};box-shadow:inset 0 0 0 10px ${locked ? '#222' : '#3b2a14'}">
        <span style="font-size:150px;line-height:1;${locked ? 'filter:grayscale(1) brightness(.6)' : ''}">${ach.icon}</span></div>`;
      await wait(60);
      await D.capture(`achievements/ACH_${ach.id.toUpperCase()}${locked ? '_locked' : ''}`);
    }
  }
  layer.remove(); hideGame(false);
}
