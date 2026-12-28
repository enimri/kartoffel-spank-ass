// ================= NEW POTATOES: wizard, mirror, bodyguards, racer, stack =================
Object.assign(COOK_AT, { racer: 1, wizard: 3, mirror: 3, guard: 2 });
Object.assign(KIND_MULT, { racer: 5, wizard: 2.5, mirror: 3, guard: 2 });
['wizard', 'mirror', 'racer', 'stack'].forEach(k => SPECIALS.add(k));
['wizard', 'stack'].forEach(k => { BEETLE_OK.add(k); ESCAPERS.add(k); });
['mirror', 'racer', 'stack'].forEach(k => NO_THROW.add(k));
['wizard', 'guard', 'racer'].forEach(k => HAT_SKIP.add(k));
Object.assign(SKINS, { wizard: ['#b48a5a', '#84603a'], mirror: ['#c8d0d8', '#8a96a2'], guard: ['#c9955a', '#9c6b3a'], racer: ['#d9a066', '#a8743e'] });
ALBUM.push(...[
  ['wizard', '🧙', 'Kartoffel-Zauberer', 'Potato Wizard', 'Vertauscht Po und Gesicht. Läuft dann rückwärts.', 'Swaps butt and face. Then walks backwards.'],
  ['mirror', '🪞', 'Spiegel-Kartoffel', 'Mirror Potato', 'Macht dir alles nach. Nur andersrum.', 'Copies your every move. Mirrored.'],
  ['guard', '💂', 'Leibwache', 'Bodyguard', 'Schützt den Po des Königs mit dem Leben.', "Guards the king's butt with its life."],
  ['racer', '🏁', 'Rennkartoffel', 'Racing Potato', 'Einmal quer übers Feld. Blinzeln verboten.', 'One sprint across the field. Do not blink.'],
  ['stack', '🗼', 'Kartoffel-Stapel', 'Potato Stack', 'Drei Freunde, ein Turm. Von unten abbauen.', 'Three friends, one tower. Take it down from the bottom.'],
].map(([key, icon, de, en, dDe, dEn]) => ({ key, icon, de, en, dDe, dEn })));
ACHIEVEMENTS.push(...[
  ['finisher', '💥', 'Großes Finale', 'Grand Finale', 'Zünde einen Combo-Finisher.', 'Fire a combo finisher.'],
  ['konter', '🛡️', 'Konterkönig', 'Counter King', 'Kontere einen Wurf.', 'Counter a throw.'],
  ['tornado', '🌪️', 'Sturmjäger', 'Storm Chaser', 'Klatsch einen Tornado.', 'Slap a tornado.'],
  ['chicken', '🐔', 'Hühnerschreck', 'Chicken Chaser', 'Verscheuche insgesamt 10 Hühner.', 'Shoo 10 chickens in total.'],
  ['racer', '🏁', 'Schneller als der Wind', 'Faster Than Wind', 'Erwische eine Rennkartoffel.', 'Catch a racing potato.'],
  ['stack', '🗼', 'Turmabriss', 'Tower Toppler', 'Wirf einen ganzen Stapel um.', 'Topple a whole stack.'],
  ['chef', '👨‍🍳', 'Sternekoch', 'Star Chef', 'Schaffe 5 Bestellungen in einer Kochshow.', 'Complete 5 orders in one cooking show.'],
  ['versus', '⚔️', 'Duellant', 'Duelist', 'Spiele ein Versus-Duell.', 'Play a versus duel.'],
  ['editor', '🛠️', 'Baumeister', 'Level Builder', 'Spiele ein eigenes Level.', 'Play a custom level.'],
].map(([id, icon, de, en, dDe, dEn]) => ({ id, icon, de, en, dDe, dEn })));

const dirOf = p => p.swapped ? -p.facing : p.facing;

function spawnRacer() {
  const left = Math.random() < .5;
  const p = makePotato('racer', left ? -60 : W + 60, 180 + Math.random() * (H - 300));
  p.vx = left ? 640 : -640; p.facing = left ? 1 : -1;
  potatoes.push(p);
  popups.push({ x: left ? 150 : W - 150, y: p.y - 70, text: TT('🏁 RENNKARTOFFEL!', '🏁 RACING POTATO!'), t: 1.4, big: true, color: '#ff9a2a' });
}
function spawnGuards(boss) {
  for (const off of [-1, 1]) {
    const g = makePotato('guard', boss.x, boss.y + off * 90);
    g.boss = boss; g.guardOff = off;
    potatoes.push(g);
  }
}
function bossShielded(p) { return potatoes.some(g => g.kind === 'guard' && !g.dead && g.boss === p); }
function shieldClonk(p, x, y) {
  clonkSound(); shake = Math.max(shake, 5); burst(x, y, '#dde', 10);
  popups.push({ x, y: y - 30, text: TT('KLONK! Erst die Leibwache!', 'CLONK! Bodyguards first!'), t: 1.1, color: '#cfd8e0' });
}
function toppleStack(p) {
  if (!(p.stack > 1)) return;
  p.stack--;
  const top = makePotato('normal', p.x, p.y - p.size * p.stack);
  top.vx = (Math.random() < .5 ? -1 : 1) * 420; top.vy = -250; top.flee = 1.5; top.redness = .3;
  potatoes.push(top);
  popups.push({ x: p.x, y: p.y - p.size * (p.stack + 1), text: TT('Umgekippt!', 'Timber!'), t: 1, big: true, color: '#ffd966' });
  cookEvent('stack');
  if (p.stack === 1) { p.kind = 'normal'; unlock('stack'); }
}

// Movement for kinds that do not use the normal wander/flee AI. Returns true when handled.
function moveSpecial(p, wdt, play) {
  if (p.tornado) return true;
  if (p.sinking > 0) {
    p.vx *= Math.pow(.02, wdt); p.vy *= Math.pow(.02, wdt); p.hop += wdt * 20;
    if (play && Math.random() < wdt * .8) popups.push({ x: p.x, y: p.y - p.size, text: TT('Hilfe!', 'Help!'), t: .8, color: '#e0b060' });
    return true;
  }
  if (p.kind === 'racer') {
    p.x += p.vx * wdt; p.hop += wdt * 25;
    if (Math.random() < .6) particles.push({ x: p.x - p.facing * p.size * .6, y: p.y + p.size * .6, vx: -p.facing * 60, vy: -20, t: .5, color: 'rgba(200,170,120,.6)', r: 6, g: 0, shape: 'puff', grow: 30 });
    if (p.x < -140 || p.x > W + 140) {
      p.dead = true;
      if (play) popups.push({ x: clamp(p.x, 90, W - 90), y: p.y - 40, text: TT('Zu langsam!', 'Too slow!'), t: 1, color: '#ddd' });
    }
    return true;
  }
  if (p.kind === 'mirror') {
    const tx = clamp(W - mouse.x, 60, W - 60), ty = clamp(mouse.y, 120, H - 60), dx = tx - p.x;
    p.x += dx * Math.min(1, wdt * 5); p.y += (ty - p.y) * Math.min(1, wdt * 5);
    if (Math.abs(dx) > 2) p.facing = Math.sign(dx);
    p.hop += wdt * 8;
    return true;
  }
  if (p.kind === 'wizard') {
    p.swapT = (p.swapT === undefined ? 3.5 : p.swapT) - wdt;
    if (p.swapT <= 0) {
      p.swapT = 3 + Math.random() * 2; p.swapped = !p.swapped;
      burst(p.x, p.y, '#b388ff', 16, 100); poofSound();
      popups.push({ x: p.x, y: p.y - p.size - 20, text: TT('Simsalabim!', 'Abracadabra!'), t: 1, color: '#b388ff' });
    }
  }
  if (p.kind === 'guard') {
    if (p.boss && !p.boss.dead) {
      const b = buttPos(p.boss);
      p.target = { x: b.x - dirOf(p.boss) * 40, y: b.y + p.guardOff * p.boss.size * 0.45 };
    } else p.boss = null;
  }
  return false;
}

// Accessories drawn in the potato's local coordinates.
function drawKindExtras(p, s, fx, fy) {
  if (p.kind === 'wizard') {
    ctx.fillStyle = '#4a2a8a'; ctx.strokeStyle = '#24124a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-s * .25, -s * .55); ctx.lineTo(s * .55, -s * .55); ctx.lineTo(s * .2, -s * 1.25); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(s * .15, -s * .55, s * .5, s * .08, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe27a'; ctx.font = `${s * .18}px sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('★', s * .15, -s * .75); ctx.fillText('☾', s * .28, -s * .95);
    ctx.fillStyle = '#eee';
    ctx.beginPath(); ctx.moveTo(fx - s * .2, fy + s * .25); ctx.lineTo(fx + s * .15, fy + s * .25); ctx.lineTo(fx - s * .02, fy + s * .6); ctx.closePath(); ctx.fill();
  }
  if (p.kind === 'mirror') {
    ctx.fillStyle = 'rgba(255,255,255,.6)';
    ctx.beginPath(); ctx.ellipse(-s * .1, -s * .3, s * .12, s * .3, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(s * .3, s * .15, s * .05, s * .14, -0.6, 0, Math.PI * 2); ctx.fill();
  }
  if (p.kind === 'guard') {
    ctx.fillStyle = '#222'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(s * .2, -s * .6, s * .32, s * .42, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#d62828'; ctx.fillRect(s * .1, -s * .62, s * .2, s * .06);
    ctx.strokeStyle = '#6b4420'; ctx.lineWidth = Math.max(2, s * .05);
    ctx.beginPath(); ctx.moveTo(s * .75, s * .7); ctx.lineTo(s * .75, -s * 1.0); ctx.stroke();
    ctx.fillStyle = '#b0b8c0';
    ctx.beginPath(); ctx.moveTo(s * .68, -s * 1.0); ctx.lineTo(s * .82, -s * 1.0); ctx.lineTo(s * .75, -s * 1.25); ctx.closePath(); ctx.fill();
  }
  if (p.kind === 'racer') {
    ctx.fillStyle = '#fff';
    for (const y of [-.05, .1]) ctx.fillRect(-s * .6, y * s, s * 1.2, s * .07);
    ctx.fillStyle = '#d62828'; ctx.fillRect(-s * .6, s * .02, s * 1.2, s * .05);
    ctx.strokeStyle = '#333'; ctx.lineWidth = Math.max(2, s * .05);
    ctx.beginPath(); ctx.moveTo(fx - s * .35, fy - s * .02); ctx.lineTo(fx + s * .25, fy - s * .02); ctx.stroke();
    ctx.fillStyle = 'rgba(120,200,255,.55)'; ctx.strokeStyle = '#333'; ctx.lineWidth = 2;
    for (const ex of [fx - s * .12, fx + s * .08]) { ctx.beginPath(); ctx.arc(ex, fy, s * .12, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#fff'; ctx.font = `bold ${s * .22}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('7', -s * .05, s * .38);
  }
}

function drawStack(p) {
  drawPotato(Object.assign({}, p, { kind: 'normal', noLabel: true, stackPart: true }));
  for (let i = 1; i < p.stack; i++) {
    drawPotato(Object.assign({}, p, {
      kind: 'normal', g3i: i, stackPart: true, y: p.y - i * p.size * 0.95, hop: p.hop + i * 1.3, noLabel: true, noShadow: true,
      marks: [], redness: 0, beetle: null, wanted: false, facing: i % 2 ? -p.facing : p.facing, squash: 0, wobble: 0,
      sinking: 0, windup: 0, frozen: 0, flee: 0, angry: 0,
    }));
  }
  if (p.noLabel) return;
  ctx.font = 'bold 17px "Comic Sans MS", sans-serif'; ctx.textAlign = 'center';
  ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.fillStyle = '#ffd966';
  const ly = p.y - p.size * (p.stack - 1) * 0.95 - p.size * 1.12;
  ctx.strokeText('🗼 x' + p.stack, p.x, ly); ctx.fillText('🗼 x' + p.stack, p.x, ly);
}
