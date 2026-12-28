// ================= UPDATE =================
function update(dt) {
  clock += dt;
  updateFx(dt);
  pollGamepads(dt);
  if (state === 'intro') { introT += dt; if (introT > INTRO_LEN) finishIntro(); updateHud(); return; }
  if (state === 'replay') { updateReplay(dt); updateHud(); return; }
  if (state === 'paused') { updateHud(); return; }
  mouse.down = Math.max(0, mouse.down - dt * 6);
  shake = Math.max(0, shake - dt * 40);
  flash = Math.max(0, flash - dt);
  const play = state === 'play';
  const final = play && timed() && timeLeft <= 5;

  if (play) {
    elapsed += dt;
    if (timed()) {
      const before = Math.ceil(timeLeft);
      timeLeft -= dt;
      if (timeLeft <= 5 && Math.ceil(timeLeft) !== before && timeLeft > 0) tickSound();
      if (timeLeft <= 5 && !finalShouted) { finalShouted = true; shout(TT('LETZTE 5 SEKUNDEN!', 'LAST 5 SECONDS!'), '#ff6b6b'); }
      if (timeLeft <= 0) { timeLeft = 0; end(false); }
    }
    if (rules.lives && lives <= 0) end(false);
    if (mode === 'endless' && elapsed >= 120) unlock('endless120');
    if (mode === 'zen' && elapsed >= 180) unlock('zen');
    comboTimer -= dt; if (comboTimer <= 0) combo = 0;
    chainTimer -= dt; if (chainTimer <= 0) chainCount = 0;

    let want = rules.escape ? Math.min(6, 1 + Math.floor(elapsed / 20)) : 1 + Math.floor(elapsed / 10) + (final ? 2 : 0);
    if (rules.maxNormals) want = Math.min(rules.maxNormals, want);
    if (!rules.noSpawn && potatoes.filter(p => p.kind === 'normal').length < want) potatoes.push(makePotato());
    if (!rules.rush && !rules.noSpawn) {
      specialTimer -= dt;
      if (specialTimer <= 0) {
        specialTimer = Math.max(1.5, 4 - elapsed / 30) + Math.random() * 2;
        const specials = potatoes.filter(p => SPECIALS.has(p.kind)).length;
        if (specials < Math.min(4, 1 + Math.floor(elapsed / 15))) spawnSpecial();
      }
    }
    if (rules.rush) {
      if (rushIndex < rushOrder().length && elapsed >= rushNextAt && !potatoes.some(p => p.kind === 'boss')) { spawnBoss(rushOrder()[rushIndex]); rushNextAt = Infinity; }
    } else if (elapsed >= nextBossAt && !potatoes.some(p => p.kind === 'boss')) { spawnBoss('knolle'); nextBossAt = Infinity; }

    if (rules.weather) {
      if (weather) {
        weather.t -= dt; weatherTick -= dt;
        if (weatherTick <= 0) {
          if (weather.type === 'storm') { lightning(); weatherTick = 1.6; }
          else if (weather.type === 'snow') { freezeOne(); weatherTick = 2.2; }
          else weatherTick = 99;
        }
        if (weather.t <= 0) { weather = null; weatherTimer = rules.weatherForce ? 1.5 : 14 + Math.random() * 8; }
      } else {
        weatherTimer -= dt;
        if (weatherTimer <= 0) {
          const types = Object.keys(WEATHER);
          startWeather(rules.weatherForce === 'cycle' ? types[weatherCycle++ % 3] : rules.weatherForce || pick(types));
        }
      }
    }
    beetleTimer -= dt;
    if (beetleTimer <= 0) {
      beetleTimer = (10 + Math.random() * 6) / rules.beetleRate;
      const c = potatoes.filter(p => BEETLE_OK.has(p.kind) && !p.armored && !p.beetle && !p.dead && !p.flying && !p.escaping);
      if (c.length) {
        const v = pick(c); v.beetle = { t: BEETLE_T };
        popups.push({ x: v.x, y: v.y - v.size - 30, text: TT('Kartoffelkäfer! 🪲', 'Potato beetle! 🪲'), t: 1.3, color: '#f2d03b' });
      }
    }
    if (rules.wanted && !potatoes.some(p => p.wanted && !p.dead)) {
      wantedTimer -= dt;
      if (wantedTimer <= 0) {
        wantedTimer = 6;
        const c = potatoes.filter(p => COOK_AT[p.kind] && !p.dead && !p.flying && !p.escaping);
        if (c.length) { pick(c).wanted = true; shout(TT('GESUCHT! 🎯', 'WANTED! 🎯'), '#ff6b6b', false); }
      }
    }
    feverTime = Math.max(0, feverTime - dt);
    stun = Math.max(0, stun - dt);
    for (const k in power) power[k] = Math.max(0, power[k] - dt);
    scheduleMusic();
    updateModes(dt);
  }
  for (const k of pickups) { k.t -= dt; k.bob += dt * 4; }
  pickups = pickups.filter(k => k.t > 0);
  for (const pl of piles) pl.t -= dt;
  piles = piles.filter(pl => pl.t > 0);
  for (const b of bolts) b.t -= dt;
  bolts = bolts.filter(b => b.t > 0);
  if (announce) { announce.t -= dt; if (announce.t <= 0) announce = null; }

  const wdt = dt * (power.slow > 0 ? 0.4 : 1);
  const slippery = power.butter > 0 ? 1 : weather && weather.type === 'rain' ? 0.5 : 0;
  let speedLvl = (timed() ? 1 + elapsed / rules.time : 1 + Math.min(1.5, elapsed / 90)) * rules.speedMul;
  if (final) speedLvl *= 1.4;
  if (weather && weather.type === 'snow') speedLvl *= 0.75;
  updateTwists(dt, wdt, play);
  for (const h of UPDATE_HOOKS) h(dt, wdt, play);

  for (const p of potatoes) {
    if (play && !p.seenMarked) {
      p.seenMarked = true;
      const k = albumKey(p); if (!(k in save.seen)) save.seen[k] = 0;
      if (p.kind === 'oma') roundStats.omaSeen = true;
    }
    if (p.flying) {
      p.vy += 1400 * wdt; p.x += p.vx * wdt; p.y += p.vy * wdt; p.spin += wdt * 14;
      if (p.y > H + 300) p.dead = true;
      continue;
    }
    p.life -= wdt;
    p.flee = Math.max(0, p.flee - wdt);
    p.angry = Math.max(0, p.angry - wdt);
    p.redness = Math.max(0, p.redness - wdt * 0.05);
    p.squash = Math.max(0, p.squash - wdt * 5);
    p.frozen = Math.max(0, p.frozen - wdt);
    p.wobbleV += -p.wobble * 300 * wdt; p.wobbleV *= Math.pow(0.02, wdt); p.wobble += p.wobbleV * wdt;
    for (const mk of p.marks) mk.a = Math.max(0, mk.a - wdt * 0.08);
    if (p.beetle && play) { p.beetle.t -= wdt; if (p.beetle.t <= 0) beetleEats(p); }
    if (p.launch > 0) {
      p.launch -= wdt;
      if (play && p.chainDepth < 3) for (const q of potatoes) {
        if (q === p || q.dead || q.flying || p.chainHit.has(q.id)) continue;
        if (Math.hypot(q.x - p.x, q.y - p.y) < (p.size + q.size) * 0.55) chainHit(p, q);
      }
    }
    if (moveSpecial(p, wdt, play)) continue;
    if (p.kind === 'balloon') {
      p.y -= (45 + elapsed * 0.4) * rules.speedMul * wdt;
      p.x += Math.sin(clock * 1.5 + p.id) * 30 * wdt;
      p.hop += wdt * 2;
      if (p.y < -p.size * 2.4) { p.dead = true; popups.push({ x: p.x, y: 70, text: TT('Weg! 🎈', 'Gone! 🎈'), t: 1, color: '#ddd' }); }
      continue;
    }
    if (p.frozen > 0) continue;
    const sp = Math.hypot(p.vx, p.vy);

    if (play && !p.escaping) {
      p.patience -= wdt;
      if (p.patience <= 0) { p.escaping = true; popups.push({ x: p.x, y: p.y - 70, text: TT('Ich hau ab!', "I'm outta here!"), t: 1.2, color: '#ff9a9a' }); }
    }
    if (p.escaping) {
      const dir = p.x < W / 2 ? -1 : 1;
      p.vx = clamp(p.vx + dir * 900 * wdt, -380, 380); p.vy *= Math.pow(0.3, wdt);
      p.facing = dir; p.x += p.vx * wdt; p.y += p.vy * wdt;
      p.hop += wdt * 14;
      if (p.x < -p.size * 1.3 || p.x > W + p.size * 1.3) { p.escaped = true; p.dead = true; }
      continue;
    }

    if (!p.target || Math.hypot(p.target.x - p.x, p.target.y - p.y) < 30)
      p.target = { x: 80 + Math.random() * (W - 160), y: 140 + Math.random() * (H - 220) };
    if (p.kind === 'baby' && p.mama && !p.mama.dead) {
      const lead = p.leader && !p.leader.dead ? p.leader : p.mama;
      p.target = { x: lead.x - lead.facing * lead.size * 1.1, y: lead.y + 8 };
    }
    if (p.kind === 'croquette') p.target = { x: mouse.x, y: mouse.y };
    const BASE = { golden: 260, bomb: 90, oma: 55, ninja: 200, fry: 230, sweet: 100, mama: 90, baby: 170, ghost: 130, croquette: 150, wizard: 120, guard: 240, stack: 80 };
    const base = (p.kind === 'boss' ? BOSSES[p.bossType].speed : BASE[p.kind] || 120) * speedLvl;
    let ax = p.target.x - p.x, ay = p.target.y - p.y;
    const al = Math.hypot(ax, ay) || 1;
    ax = ax / al * base * 3; ay = ay / al * base * 3;
    const dm = Math.hypot(mouse.x - p.x, mouse.y - p.y) || 1;
    if (dm < 220 && play && !['oma', 'croquette', 'guard'].includes(p.kind)) {
      const k = (1 - dm / 220) * base * (p.kind === 'golden' ? 9 : 5);
      ax += (p.x - mouse.x) / dm * k; ay += (p.y - mouse.y) / dm * k;
    }
    if (p.kind === 'ninja' && play) {
      p.blinkCd -= wdt;
      if (dm < 120 && p.blinkCd <= 0) { teleport(p); p.blinkCd = 2.2; }
    }
    if (p.twin && !p.twin.dead && !p.twin.flying) {
      const dx = p.twin.x - p.x, dy = p.twin.y - p.y, d = Math.hypot(dx, dy) || 1, want = p.size * 1.9;
      ax += dx / d * (d - want) * 6; ay += dy / d * (d - want) * 6;
    }
    if (p.kind === 'croquette' && play && stun <= 0 && rules.throws && dm < p.size + 14) {
      bonkHand(); p.dead = true; burst(p.x, p.y, '#b5651d', 14); continue;
    }
    updateThrow(p, wdt, play);
    if (slippery) { ax *= 1 - slippery * 0.92; ay *= 1 - slippery * 0.92; }
    p.vx += ax * wdt; p.vy += ay * wdt;
    const maxS = base * (p.flee > 0 ? 3 : 1.6) * (1 + slippery * 1.5);
    if (sp > maxS) { p.vx *= maxS / sp; p.vy *= maxS / sp; }
    const damp = 0.4 + slippery * 0.52;
    p.vx *= Math.pow(damp, wdt); p.vy *= Math.pow(damp, wdt);
    p.x += p.vx * wdt; p.y += p.vy * wdt;
    const m = p.kind === 'croquette' ? 0 : p.size;
    if (p.x < m) { p.x = m; p.vx = Math.abs(p.vx); }
    if (p.x > W - m) { p.x = W - m; p.vx = -Math.abs(p.vx); }
    if (p.y < 110) { p.y = 110; p.vy = Math.abs(p.vy); }
    if (p.y > H - m * .8) { p.y = H - m * .8; p.vy = -Math.abs(p.vy); }
    if (Math.abs(p.vx) > 20) p.facing = Math.sign(p.vx);
    p.hop += wdt * (slippery ? 3 : 6 + sp / 40);
    if (COOK_AT[p.kind] && p.hits >= COOK_AT[p.kind] - 1 && Math.random() < wdt * 10)
      particles.push({ x: p.x + (Math.random() - .5) * p.size, y: p.y - p.size * .5, vx: (Math.random() - .5) * 30, vy: -60, t: 1, color: 'rgba(255,255,255,.6)', r: 6, g: -40 });
  }
  potatoes = potatoes.filter(p => {
    if (p.escaped) {
      lives--;
      popups.push({ x: clamp(p.x, 80, W - 80), y: p.y, text: TT('Entkommen! 💔', 'Escaped! 💔'), t: 1.5, big: true, color: '#ff6b6b' });
      shake = 12; buzz(150);
      if (lives === 1) shout(TT('LETZTES LEBEN!', 'LAST LIFE!'), '#ff6b6b');
      if (p.wanted) wantedTimer = 4;
      return false;
    }
    if (p.dead) { if (p.wanted) wantedTimer = Math.min(wantedTimer, 4); return false; }
    if (p.life <= 0) {
      const bye = { bomb: ['Pfffft...', 'Pfffft...'], oma: ['Tschüssi!', 'Bye-bye!'], golden: ['Tschüss!', 'Bye!'], ninja: ['Hai-ya!', 'Hai-ya!'], ghost: ['Buuuh...', 'Boooo...'] }[p.kind];
      if (bye) popups.push({ x: p.x, y: p.y - 60, text: TT(bye[0], bye[1]), t: 1, color: p.kind === 'golden' ? '#ffd700' : '#ddd' });
      burst(p.x, p.y, p.kind === 'golden' ? '#ffd700' : '#888', 16);
      return false;
    }
    return true;
  });

  for (const pr of projectiles) {
    pr.x += pr.vx * wdt; pr.y += pr.vy * wdt; pr.rot += wdt * 12; pr.t -= wdt;
    if (pr.deflected) { pr.vy += 900 * wdt; continue; }
    if (play && stun <= 0 && Math.hypot(pr.x - mouse.x, pr.y - mouse.y) < 30) {
      pr.t = 0; bonkHand(); burst(pr.x, pr.y, '#c9955a', 14);
    }
  }
  projectiles = projectiles.filter(pr => pr.t > 0 && pr.x > -50 && pr.x < W + 50 && pr.y > -50 && pr.y < H + 50);

  if (state === 'play' && mode === 'story') { const gp = goalProgress(); if (gp && gp[0] >= gp[1]) end(true); }
  trackReplay();
  updateHud();
}

function updateHud() {
  const playing = state === 'play' || state === 'paused';
  $('hud').style.display = playing || state === 'over' ? '' : 'none';
  $('pauseBtn').classList.toggle('hidden', state !== 'play');
  const who = mode === 'duo' ? `P${duoTurn + 1} ` : '';
  $('score').textContent = `${who}${TT('Punkte', 'Score')}: ${score}`;
  $('time').textContent = !playing ? '' : timed() ? Math.ceil(timeLeft) + 's'
    : (rules.lives ? '❤️'.repeat(Math.max(0, lives)) + ' ' : '') + Math.floor(elapsed) + 's';
  $('combo').textContent = playing && combo > 1 ? TT(`${combo}er Combo! x${comboMult()}`, `${combo} combo! x${comboMult()}`) : '';
  if (vs && (playing || state === 'over')) {
    $('score').textContent = `🖱️ P1: ${score} · ⌨️ P2: ${vs.p2.score}`;
    $('combo').textContent = [combo > 1 ? `P1 x${comboMult()}` : '', vs.p2.combo > 1 ? `P2 x${Math.min(1 + Math.floor(vs.p2.combo / 3), 8)}` : ''].filter(Boolean).join(' · ');
  }
}
