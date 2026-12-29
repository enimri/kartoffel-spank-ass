// ================= DRAW =================
function lerpColor(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = s => [(s >> 16) & 255, (s >> 8) & 255, s & 255];
  const [r1, g1, b1] = ch(pa), [r2, g2, b2] = ch(pb);
  const m = (x, y) => Math.round(x + (y - x) * t);
  return `rgb(${m(r1, r2)},${m(g1, g2)},${m(b1, b2)})`;
}

function drawBackground() {
  const f = rules.field || save.field;
  if (f === 'kitchen') {
    const t = 80;
    for (let x = 0; x < W; x += t) for (let y = 0; y < H; y += t) {
      ctx.fillStyle = ((x + y) / t) % 2 === 0 ? '#f4ead8' : '#d9c7a7'; ctx.fillRect(x, y, t, t);
    }
    ctx.fillStyle = '#8a5a2b'; ctx.fillRect(0, 0, W, 76);
    ctx.fillStyle = '#6b4420'; ctx.fillRect(0, 68, W, 10);
    for (let x = 90; x < W; x += 180) {
      ctx.fillStyle = '#2b2b30'; ctx.beginPath(); ctx.arc(x, 36, 24, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d04020'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, 36, 15, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.arc((i * 397) % W, 120 + (i * 211) % (H - 140), 10 + (i % 4) * 6, 0, Math.PI * 2); ctx.fill(); }
  } else if (f === 'wiesn') {
    ctx.fillStyle = '#f2f6fb'; ctx.fillRect(0, 0, W, H);
    const s = 64, h = 40;
    ctx.fillStyle = '#7fb4e6';
    for (let j = 0; j * h / 2 < H + h; j += 2) for (let i = -1; i * s < W + s; i++) {
      const cx = i * s + (j % 4 === 0 ? 0 : s / 2), cy = j * h / 2;
      ctx.beginPath(); ctx.moveTo(cx, cy - h / 2); ctx.lineTo(cx + s / 2, cy); ctx.lineTo(cx, cy + h / 2); ctx.lineTo(cx - s / 2, cy); ctx.fill();
    }
    ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 70); for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 70 + Math.sin(x / 120) * 6); ctx.stroke();
    for (let x = 0, i = 0; x < W; x += 40, i++) {
      ctx.fillStyle = i % 2 ? '#1a6fc4' : '#fff';
      const y = 70 + Math.sin(x / 120) * 6;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 40, y); ctx.lineTo(x + 20, y + 26); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#7cbf52'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#6aad44';
    for (let x = 0; x < W; x += 60) for (let y = 0; y < H; y += 60) if (((x + y) / 60) % 2 === 0) ctx.fillRect(x, y, 60, 60);
    ctx.strokeStyle = 'rgba(90,60,30,.25)'; ctx.lineWidth = 18;
    for (let y = 140; y < H; y += 110) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y + 20); ctx.stroke(); }
  }
}

const SKINS = {
  normal: ['#c9955a', '#9c6b3a'], golden: ['#f5c542', '#c99a12'], bomb: ['#4b4b52', '#2a2a30'],
  sweet: ['#b8566f', '#7e3247'], ninja: ['#8a6a48', '#5a4028'], knight: ['#c9955a', '#9c6b3a'], oma: ['#d8b98a', '#a8875a'],
  twin: ['#d2a066', '#a07040'], pommes: ['#f2c94c', '#c99a12'], mama: ['#c48a52', '#94623a'], baby: ['#e2b27a', '#b0804a'],
  ghost: ['#e8f0ff', '#9aa8c8'], balloon: ['#c9955a', '#9c6b3a'],
};

function drawFry(p) {
  if (use3D(p)) { const k = p.size / 30; G3.stampRect(p, p.x - 8 * k, p.y - 30 * k, 16 * k, 48 * k); }
  ctx.save();
  ctx.translate(p.x, p.y - Math.abs(Math.sin(p.hop)) * 6);
  const k = p.size / 30; ctx.scale(k, k);
  ctx.rotate(Math.sin(p.hop) * 0.2);
  ctx.strokeStyle = '#8a6a00'; ctx.lineWidth = 3;
  const leg = Math.sin(p.hop) * 6;
  if (!use3D(p)) {
  ctx.beginPath(); ctx.moveTo(-4, 18); ctx.lineTo(-4 + leg, 30); ctx.moveTo(4, 18); ctx.lineTo(4 - leg, 30); ctx.stroke();
  ctx.fillStyle = '#f2c94c';
  ctx.beginPath(); ctx.roundRect(-8, -24, 16, 44, 5); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(-3, -12, 4, 0, Math.PI * 2); ctx.arc(4, -12, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(-2, -12, 2, 0, Math.PI * 2); ctx.arc(5, -12, 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawCroquette(p) {
  const s = p.size, in3D = use3D(p);
  if (in3D) G3.stampRect(p, p.x - .9 * s, p.y - Math.abs(Math.sin(p.hop)) * 5 - .47 * s, 1.8 * s, .94 * s);
  ctx.save();
  ctx.translate(p.x, p.y);
  if (!in3D) { ctx.fillStyle = 'rgba(0,0,0,.2)';
  ctx.beginPath(); ctx.ellipse(0, s * .65, s, s * .2, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.translate(0, -Math.abs(Math.sin(p.hop)) * 5);
  ctx.scale(p.facing, 1);
  if (!in3D) {
  ctx.strokeStyle = '#5a2e0a'; ctx.lineWidth = 4;
  const leg = Math.sin(p.hop) * 8;
  ctx.beginPath(); ctx.moveTo(-s * .4, s * .4); ctx.lineTo(-s * .4 + leg, s * .65); ctx.moveTo(s * .4, s * .4); ctx.lineTo(s * .4 - leg, s * .65); ctx.stroke();
  ctx.fillStyle = '#b5651d'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-s * .95, -s * .5, s * 1.9, s, s * .5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d9903a';
  for (const [x, y] of [[-.6, -.2], [-.2, .15], [.1, -.25], [-.45, .2], [.3, .2]]) { ctx.beginPath(); ctx.arc(x * s, y * s, s * .07, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(s * .45, -s * .12, s * .16, 0, Math.PI * 2); ctx.arc(s * .75, -s * .12, s * .14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(s * .5, -s * .08, s * .07, 0, Math.PI * 2); ctx.arc(s * .78, -s * .08, s * .06, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(s * .3, -s * .38); ctx.lineTo(s * .58, -s * .26); ctx.moveTo(s * .9, -s * .38); ctx.lineTo(s * .66, -s * .26); ctx.stroke();
  ctx.restore();
}

function drawHat(h, s) {
  const hx = s * .2, hy = -s * .58;
  ctx.lineWidth = 2; ctx.strokeStyle = '#222';
  if (h === 'top') {
    ctx.fillStyle = '#222';
    ctx.fillRect(hx - s * .28, hy - s * .04, s * .56, s * .07); ctx.fillRect(hx - s * .17, hy - s * .42, s * .34, s * .4);
    ctx.fillStyle = '#c0392b'; ctx.fillRect(hx - s * .17, hy - s * .12, s * .34, s * .07);
  } else if (h === 'party') {
    ctx.fillStyle = '#e84393';
    ctx.beginPath(); ctx.moveTo(hx - s * .2, hy); ctx.lineTo(hx + s * .2, hy); ctx.lineTo(hx, hy - s * .5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx - s * .12, hy - s * .12); ctx.lineTo(hx + s * .1, hy - s * .2); ctx.moveTo(hx - s * .06, hy - s * .3); ctx.lineTo(hx + s * .06, hy - s * .34); ctx.stroke();
    ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(hx, hy - s * .5, s * .06, 0, Math.PI * 2); ctx.fill();
  } else if (h === 'tirol') {
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath(); ctx.moveTo(hx - s * .32, hy); ctx.lineTo(hx + s * .32, hy); ctx.lineTo(hx + s * .18, hy - s * .3); ctx.lineTo(hx - s * .18, hy - s * .3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6b4420'; ctx.fillRect(hx - s * .22, hy - s * .1, s * .44, s * .06);
    ctx.fillStyle = '#eee'; ctx.save(); ctx.translate(hx - s * .2, hy - s * .25); ctx.rotate(-0.7);
    ctx.beginPath(); ctx.ellipse(0, 0, s * .05, s * .2, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  } else if (h === 'sombrero') {
    ctx.fillStyle = '#e0b050';
    ctx.beginPath(); ctx.ellipse(hx, hy, s * .55, s * .12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(hx, hy - s * .05, s * .22, s * .28, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#d62828'; ctx.lineWidth = 3;
    ctx.beginPath(); for (let i = 0; i <= 6; i++) ctx.lineTo(hx - s * .2 + i * s * .066, hy - s * .1 - (i % 2) * s * .05); ctx.stroke();
  } else if (h === 'viking') {
    ctx.fillStyle = '#f5f0dc';
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(hx + side * s * .25, hy - s * .05); ctx.quadraticCurveTo(hx + side * s * .5, hy - s * .15, hx + side * s * .45, hy - s * .45);
      ctx.quadraticCurveTo(hx + side * s * .35, hy - s * .2, hx + side * s * .18, hy - s * .15); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#9aa4ad';
    ctx.beginPath(); ctx.arc(hx, hy + s * .05, s * .3, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

function drawPotato(p) {
  if (p.kind === 'stack' && !p.stackPart) return drawStack(p);
  if (p.kind === 'fry') return drawFry(p);
  if (p.kind === 'croquette') return drawCroquette(p);
  const in3D = use3D(p); // body, legs and shadow come from js/gfx3d.js
  const s = p.size, hopY = p.rag ? -p.rag.h * .8 : -Math.abs(Math.sin(p.hop)) * (p.kind === 'balloon' || (in3D && p.frozen > 0) ? 0 : 8);
  const ghostA = p.kind === 'ghost' ? clamp(0.1 + p.hits * 0.12 + 0.05 * Math.sin(clock * 5), 0.06, 0.75) : 1;
  if (p.kind === 'balloon' && !p.flying) {
    const b = balloonPos(p);
    ctx.strokeStyle = '#eee'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x, p.y - s * .6); ctx.quadraticCurveTo(p.x + 8, p.y - s, b.x, b.y + s * .55); ctx.stroke();
    ctx.fillStyle = '#ff4d6d'; ctx.strokeStyle = '#a3132f';
    ctx.beginPath(); ctx.ellipse(b.x, b.y, s * .5, s * .6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(b.x - s * .18, b.y - s * .22, s * .1, s * .16, -0.4, 0, Math.PI * 2); ctx.fill();
  }
  if (in3D) G3.stamp(p);
  ctx.save();
  ctx.translate(p.x, p.y);
  if (!in3D && !p.flying && !p.noShadow && p.kind !== 'ghost' && p.kind !== 'balloon') {
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ctx.beginPath(); ctx.ellipse(0, s * .7, s * .9, s * .18, 0, 0, Math.PI * 2); ctx.fill();
  } else if (p.flying) ctx.rotate(p.spin);
  ctx.translate(0, hopY);
  if (p.rag) ctx.rotate(p.spin);
  ctx.scale(in3D ? G3.turnOf(p) : dirOf(p), 1);
  const sq = p.squash;
  ctx.scale(1 + sq * .12, 1 - sq * .1);
  ctx.globalAlpha = ghostA;

  let [skin, dark] = p.kind === 'boss' ? BOSSES[p.bossType].skin : SKINS[p.kind] || SKINS.normal;
  const cookFrac = COOK_AT[p.kind] ? Math.min(1, p.hits / COOK_AT[p.kind]) : 0;
  if (cookFrac > 0 && p.kind !== 'ghost') skin = lerpColor(skin, '#e8a33a', cookFrac * 0.8);
  if (p.kind === 'bomb' && p.life < 3 && Math.sin(p.life * 20) > 0) skin = '#a33';

  const w = p.wobble * 0.012, bx = -s * .55, by = s * .25;
  ctx.lineCap = 'round';
  if (!in3D) {
  ctx.strokeStyle = dark; ctx.lineWidth = Math.max(3, s * .08);
  const leg = p.kind === 'balloon' ? Math.sin(clock * 3) * 4 : Math.sin(p.hop) * 10;
  ctx.beginPath(); ctx.moveTo(-s * .2, s * .5); ctx.lineTo(-s * .2 + leg, s * .75); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * .2, s * .5); ctx.lineTo(s * .2 - leg, s * .75); ctx.stroke();

  ctx.fillStyle = skin; ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = Math.max(2, s * .055);
  ctx.beginPath(); ctx.ellipse(s * .1, -s * .05, s * .75, s * .6, -0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  for (const off of [-1, 1]) {
    ctx.save();
    ctx.translate(bx, by + off * s * .17);
    ctx.scale(1 + w * off, 1 - w * off);
    ctx.fillStyle = skin; ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = Math.max(2, s * .055);
    ctx.beginPath(); ctx.arc(0, 0, s * .3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (p.redness > 0) {
      ctx.fillStyle = `rgba(${hurtRGB()},${p.redness * .7})`;
      ctx.beginPath(); ctx.arc(0, 0, s * .26, 0, Math.PI * 2); ctx.fill();
    }
    if (p.armored) {
      ctx.fillStyle = '#b0b8c0'; ctx.strokeStyle = '#555'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, s * .31, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#666';
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .6; ctx.beginPath(); ctx.arc(Math.cos(a) * s * .22, Math.sin(a) * s * .22, s * .03, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }
  ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = Math.max(2, s * .04);
  ctx.beginPath(); ctx.moveTo(bx - s * .3, by); ctx.quadraticCurveTo(bx - s * .1, by + 2, bx + s * .1, by); ctx.stroke();
  }

  ctx.globalAlpha = 1; // handprints always fully visible (reveals ghosts)
  for (const mk of p.marks) {
    if (mk.a <= 0) continue;
    ctx.save(); ctx.translate(mk.dx, mk.dy); ctx.rotate(mk.r);
    ctx.fillStyle = `rgba(${printRGB()},${mk.a * .6})`;
    ctx.beginPath(); ctx.ellipse(0, 0, s * .1, s * .12, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(-s * .09 + i * s * .06, -s * .17, s * .025, s * .07, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(s * .13, -s * .02, s * .025, s * .06, -0.9, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (p.beetle) {
    ctx.save();
    ctx.translate(bx, by - s * .15 + Math.sin(clock * 20) * 1.5);
    ctx.rotate(Math.sin(clock * 6) * .3);
    const r = Math.max(8, s * .13);
    ctx.strokeStyle = '#222'; ctx.lineWidth = 2;
    for (const yy of [-.4, 0, .4]) { ctx.beginPath(); ctx.moveTo(-r * 1.2, yy * r + Math.sin(clock * 30) * 2); ctx.lineTo(r * 1.2, yy * r - Math.sin(clock * 30) * 2); ctx.stroke(); }
    ctx.fillStyle = '#f2d03b';
    ctx.beginPath(); ctx.ellipse(0, 0, r * .8, r, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5;
    for (const xx of [-.45, -.15, .15, .45]) { ctx.beginPath(); ctx.moveTo(xx * r, -r * .7); ctx.lineTo(xx * r, r * .8); ctx.stroke(); }
    ctx.fillStyle = '#c0601a'; ctx.beginPath(); ctx.arc(0, -r, r * .45, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = ghostA;
  ctx.fillStyle = dark;
  if (!in3D) for (const [x, y, r] of [[0, -.35, .05], [-.2, -.1, .04], [.15, .25, .045], [-.05, .35, .03]]) {
    ctx.beginPath(); ctx.arc(x * s, y * s, r * s, 0, Math.PI * 2); ctx.fill();
  }

  const fx = s * .45, fy = -s * .2;
  const scared = p.flee > 0 || p.escaping;
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = 2;
  for (const ex of [fx - s * .12, fx + s * .08]) {
    ctx.beginPath(); ctx.arc(ex, fy, s * (scared ? .11 : .09), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(ex + s * .03, fy, s * (scared ? .03 : .045), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
  }
  if (p.angry > 0) {
    ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = Math.max(2, s * .055);
    ctx.beginPath(); ctx.moveTo(fx - s * .22, fy - s * .16); ctx.lineTo(fx - s * .04, fy - s * .1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(fx + s * .18, fy - s * .16); ctx.lineTo(fx + s * .0, fy - s * .1); ctx.stroke();
  }
  ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = Math.max(2, s * .04);
  ctx.beginPath();
  if (p.kind === 'baby') {
    ctx.fillStyle = '#ff8fc0'; ctx.arc(fx - s * .02, fy + s * .2, s * .1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.strokeStyle = '#ff8fc0'; ctx.arc(fx - s * .02, fy + s * .34, s * .07, 0, Math.PI * 2); ctx.stroke();
  } else if (scared) { ctx.fillStyle = '#5a1010'; ctx.ellipse(fx, fy + s * .2, s * .07, s * .09, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  else if (p.angry > 0) { ctx.moveTo(fx - s * .1, fy + s * .22); ctx.quadraticCurveTo(fx, fy + s * .14, fx + s * .1, fy + s * .22); ctx.stroke(); }
  else { ctx.moveTo(fx - s * .1, fy + s * .15); ctx.quadraticCurveTo(fx, fy + s * .25, fx + s * .1, fy + s * .15); ctx.stroke(); }
  if (p.redness > .3) {
    ctx.fillStyle = `rgba(255,80,100,${p.redness * .5})`;
    ctx.beginPath(); ctx.arc(fx - s * .2, fy + s * .12, s * .06, 0, Math.PI * 2); ctx.fill();
  }
  if (scared) {
    ctx.fillStyle = '#8fd3ff';
    ctx.beginPath(); ctx.ellipse(fx - s * .25, fy - s * .2, s * .03, s * .05, 0, 0, Math.PI * 2); ctx.fill();
  }

  // ---- accessories by kind ----
  if (p.kind === 'golden') {
    ctx.fillStyle = '#fff8';
    ctx.beginPath(); ctx.arc(s * .2, -s * .35, s * .08, 0, Math.PI * 2); ctx.fill();
  }
  if (p.kind === 'boss') {
    if (p.bossType === 'herzog') {
      ctx.fillStyle = '#f7dc6f'; ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2;
      for (let i = 0; i < 9; i++) { ctx.save(); ctx.translate(-s * .4 + i * s * .1, -s * .55); ctx.rotate((i - 4) * 0.1); ctx.fillRect(-s * .035, -s * .28, s * .07, s * .32); ctx.strokeRect(-s * .035, -s * .28, s * .07, s * .32); ctx.restore(); }
      ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(fx + s * .08, fy, s * .12, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(fx + s * .2, fy); ctx.lineTo(fx + s * .24, fy + s * .3); ctx.stroke();
    }
    const crownY = p.bossType === 'herzog' ? -s * .8 : -s * .55, crownW = p.bossType === 'kloss' ? 1.3 : 1;
    ctx.fillStyle = p.bossType === 'kloss' ? '#7b2cbf' : '#ffd700'; ctx.strokeStyle = '#8a6a00'; ctx.lineWidth = 3;
    ctx.save(); ctx.translate(0, crownY); ctx.scale(crownW, crownW);
    ctx.beginPath();
    ctx.moveTo(-s * .3, 0); ctx.lineTo(-s * .32, -s * .3); ctx.lineTo(-s * .15, -s * .15);
    ctx.lineTo(0, -s * .4); ctx.lineTo(s * .15, -s * .15); ctx.lineTo(s * .32, -s * .3); ctx.lineTo(s * .3, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = p.bossType === 'kloss' ? '#ffd700' : '#e0245e';
    for (const x of [-.18, 0, .18]) { ctx.beginPath(); ctx.arc(x * s, -s * .07, s * .035, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = '#3b2a14';
    const mw = p.bossType === 'kloss' ? 1.5 : 1;
    ctx.beginPath(); ctx.ellipse(fx - s * .1, fy + s * .1, s * .1 * mw, s * .03, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(fx + s * .08, fy + s * .1, s * .1 * mw, s * .03, -0.3, 0, Math.PI * 2); ctx.fill();
  }
  if (p.kind === 'knight') {
    ctx.fillStyle = '#a9b2bb'; ctx.strokeStyle = '#555'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(s * .3, -s * .5, s * .38, s * .2, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d62828';
    ctx.beginPath(); ctx.ellipse(s * .2, -s * .78, s * .14, s * .08, -0.4, 0, Math.PI * 2); ctx.fill();
  }
  if (p.kind === 'ninja') {
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(fx - s * .32, fy - s * .2, s * .55, s * .08);
    ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = s * .05;
    const wave = Math.sin(clock * 12) * s * .06;
    ctx.beginPath(); ctx.moveTo(fx - s * .32, fy - s * .16); ctx.quadraticCurveTo(fx - s * .55, fy - s * .3 + wave, fx - s * .75, fy - s * .2 - wave); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(fx - s * .32, fy - s * .16); ctx.quadraticCurveTo(fx - s * .55, fy - s * .05 + wave, fx - s * .72, fy - wave); ctx.stroke();
  }
  if (p.kind === 'oma') {
    ctx.fillStyle = '#eeeeee'; ctx.strokeStyle = '#999'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(s * .1, -s * .55, s * .45, s * .16, -0.1, Math.PI, 0); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-s * .05, -s * .72, s * .15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#444'; ctx.lineWidth = 2;
    for (const ex of [fx - s * .12, fx + s * .08]) { ctx.beginPath(); ctx.arc(ex, fy, s * .12, 0, Math.PI * 2); ctx.stroke(); }
    ctx.strokeStyle = '#6b4420'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(s * .75, s * .75); ctx.lineTo(s * .7, 0); ctx.quadraticCurveTo(s * .7, -s * .15, s * .55, -s * .1); ctx.stroke();
  }
  if (p.kind === 'mama') {
    ctx.fillStyle = '#d62828'; ctx.strokeStyle = '#8a1010'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(s * .1, -s * .5, s * .5, s * .22, -0.1, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    for (const [x, y] of [[-.15, -.6], [.1, -.65], [.35, -.58], [-.02, -.52], [.22, -.5]]) { ctx.beginPath(); ctx.arc(x * s, y * s, s * .03, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#d62828';
    ctx.beginPath(); ctx.moveTo(-s * .38, -s * .5); ctx.lineTo(-s * .6, -s * .62); ctx.lineTo(-s * .55, -s * .38); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(fx - s * .25 + i * s * .08, fy + s * .38 + Math.sin(i / 5 * Math.PI) * s * .05, s * .03, 0, Math.PI * 2); ctx.fill(); }
  }
  if (p.kind === 'baby') {
    ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(s * .1, -s * .7, s * .1, Math.PI * .2, Math.PI * 1.6); ctx.stroke();
  }
  if (p.kind === 'pommes') {
    ctx.fillStyle = '#f7dc6f'; ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      ctx.save(); ctx.translate(-s * .35 + i * s * .12, -s * .55); ctx.rotate((i - 3) * 0.12);
      ctx.fillRect(-s * .04, -s * .3, s * .08, s * .35); ctx.strokeRect(-s * .04, -s * .3, s * .08, s * .35);
      ctx.restore();
    }
  }
  if (p.kind === 'bomb') {
    ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(s * .05, -s * .62); ctx.quadraticCurveTo(-s * .1, -s * .9, s * .1, -s * 1.0); ctx.stroke();
    const spk = 6 + Math.random() * 6;
    ctx.fillStyle = Math.random() < .5 ? '#ffd23a' : '#ff6a2a';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? spk * .4 : spk; ctx.lineTo(s * .1 + Math.cos(a) * r, -s + Math.sin(a) * r); }
    ctx.fill();
  }
  drawKindExtras(p, s, fx, fy);
  const hat = save.hat === 'none' && typeof eventHat === 'string' ? eventHat : save.hat;
  if (hat !== 'none' && !HAT_SKIP.has(p.kind)) drawHat(hat, s);
  if (p.frozen > 0) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(170,220,255,.45)'; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-s * .95, -s * .8, s * 1.9, s * 1.6, 14); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.7)';
    ctx.beginPath(); ctx.moveTo(-s * .7, -s * .6); ctx.lineTo(-s * .4, -s * .3); ctx.moveTo(s * .5, -s * .55); ctx.lineTo(s * .7, -s * .35); ctx.stroke();
  }
  ctx.restore();
  drawPotatoOverlays(p, s);

  if (p.beetle && !p.portrait) {
    const b = buttPos(p);
    ctx.strokeStyle = '#ff4040'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(b.x, b.y - s * .6, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.beetle.t / BEETLE_T)); ctx.stroke();
  }
  if (p.noLabel || p.flying) return;
  const label = (text, color) => {
    ctx.font = 'bold 17px "Comic Sans MS", sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.fillStyle = color;
    const ly = p.y - s * (p.kind === 'balloon' ? 2.25 : 1.12);
    ctx.strokeText(text, p.x, ly); ctx.fillText(text, p.x, ly);
  };
  if (p.escaping) label(TT('💨 Haut ab!', '💨 Escaping!'), '#ff6b6b');
  else if (p.wanted) label('🎯 ' + TT('GESUCHT', 'WANTED'), '#ff5050');
  else if (p.kind === 'bomb') label(TT('💣 nur Po! ', '💣 butt only! ') + Math.ceil(p.life), '#ff9a2a');
  else if (p.kind === 'golden') label('★ x3 ★', '#ffd700');
  else if (p.kind === 'oma') label(TT('👵 Nicht hauen!', "👵 Don't hit!"), '#ffb3b3');
  else if (p.kind === 'knight' && p.armored) label(TT('🛡️ Erst ins Gesicht', '🛡️ Face first'), '#cfd8e0');
  else if (p.kind === 'sweet') label('🍠 ' + '♥'.repeat(Math.max(0, p.hp)), '#ff9ad5');
  else if (p.patience < 4 && state === 'play' && Math.sin(clock * 12) > 0) label('❗', '#ff4040');
}

function drawTwinArms() {
  for (const p of potatoes) {
    const q = p.twin;
    if (!q || q.dead || p.dead || p.id > q.id || p.flying || q.flying) continue;
    ctx.strokeStyle = '#a07040'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    const my = (p.y + q.y) / 2 + 10;
    ctx.beginPath(); ctx.moveTo(p.x, p.y + p.size * .1); ctx.quadraticCurveTo((p.x + q.x) / 2, my + 20, q.x, q.y + q.size * .1); ctx.stroke();
    ctx.font = '22px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('❤️', (p.x + q.x) / 2, my + 14);
  }
}

function drawPiles() {
  if (G3.on) return; // cartons are 3D props
  for (const pl of piles) {
    ctx.globalAlpha = Math.min(1, pl.t);
    ctx.save(); ctx.translate(pl.x, pl.y);
    ctx.fillStyle = '#f7dc6f'; ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      ctx.save(); ctx.rotate((i - 3.5) * 0.14); ctx.fillRect(-4, -34, 8, 34); ctx.strokeRect(-4, -34, 8, 34); ctx.restore();
    }
    ctx.fillStyle = '#d62828'; ctx.strokeStyle = '#8a1010';
    ctx.beginPath(); ctx.moveTo(-24, -14); ctx.lineTo(24, -14); ctx.lineTo(16, 22); ctx.lineTo(-16, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawPan(x, y, rot, scale) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale);
  ctx.fillStyle = '#5a3a1a'; ctx.strokeStyle = '#1a1008'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-8, 40, 16, 70, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2b2b30';
  ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#44444c';
  ctx.beginPath(); ctx.arc(0, 0, 38, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.25)';
  ctx.beginPath(); ctx.ellipse(-14, -16, 14, 6, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawPickups() {
  for (const k of pickups) {
    const y = k.y + Math.sin(k.bob) * 8;
    ctx.globalAlpha = k.t < 1.5 ? (Math.sin(k.t * 20) > 0 ? 1 : .3) : 1;
    ctx.fillStyle = 'rgba(255,255,200,.4)';
    ctx.beginPath(); ctx.arc(k.x, y, 46 + Math.sin(k.bob * 2) * 4, 0, Math.PI * 2); ctx.fill();
    if (k.type === 'pan') drawPan(k.x, y, 0.5, 0.55);
    else {
      ctx.font = '44px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(POWERS[k.type].icon, k.x, y);
      if (k.type === 'double') { ctx.font = 'bold 20px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('x2', k.x + 26, y + 22); }
      ctx.textBaseline = 'alphabetic';
    }
    ctx.globalAlpha = 1;
  }
}

function drawProjectiles() {
  for (const pr of projectiles) {
    ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(pr.rot);
    ctx.fillStyle = '#c9955a'; ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 16, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9c6b3a';
    ctx.beginPath(); ctx.arc(-5, -3, 2.5, 0, Math.PI * 2); ctx.arc(5, 3, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (!pr.deflected) {
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(pr.x, pr.y); ctx.lineTo(pr.x - pr.vx * .06, pr.y - pr.vy * .06); ctx.stroke();
    }
  }
}

function drawWeather() {
  if (!weather) return;
  const t = weather.type;
  if (t === 'rain' || t === 'storm') {
    ctx.fillStyle = t === 'storm' ? 'rgba(10,10,40,.28)' : 'rgba(0,0,40,.14)'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(180,200,255,.55)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 110; i++) {
      const x = ((i * 137.5 + clock * 260) % (W + 100)) - 50, y = ((i * 89.3 + clock * 900) % (H + 40)) - 20;
      ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 18);
    }
    ctx.stroke();
  } else if (t === 'snow') {
    ctx.fillStyle = 'rgba(200,230,255,.15)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    for (let i = 0; i < 90; i++) {
      const x = ((i * 151.7 + Math.sin(clock + i) * 30) % W + W) % W, y = ((i * 97.1 + clock * 70) % (H + 20)) - 10;
      ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const b of bolts) {
    ctx.strokeStyle = `rgba(255,255,180,${b.t / .35})`; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(b.x + 40, 0);
    const steps = 8;
    for (let i = 1; i <= steps; i++) ctx.lineTo(b.x + (i === steps ? 0 : Math.sin(b.seed + i * 7) * 30), b.y * i / steps);
    ctx.stroke();
  }
  if (flash > 0 && !save.a11y.noFlash) { ctx.fillStyle = `rgba(255,255,255,${flash * 2})`; ctx.fillRect(0, 0, W, H); }
}

function drawOverlays() {
  if (power.slow > 0) { ctx.fillStyle = 'rgba(120,200,255,.15)'; ctx.fillRect(0, 0, W, H); }
  if (power.butter > 0) { ctx.fillStyle = 'rgba(255,240,120,.12)'; ctx.fillRect(0, 0, W, H); }
  if (rules.night && (state === 'play' || state === 'paused')) {
    const g = ctx.createRadialGradient(mouse.x, mouse.y, 60, mouse.x, mouse.y, 300);
    g.addColorStop(0, 'rgba(0,0,30,0)'); g.addColorStop(1, 'rgba(0,0,30,.72)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (state === 'play' && timed() && timeLeft <= 5) {
    const a = save.a11y.noFlash ? 0.2 : 0.25 + Math.sin(clock * 10) * 0.15;
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75);
    g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, `rgba(255,0,0,${a})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (feverTime > 0) {
    const hue = clock * 360 % 360;
    ctx.fillStyle = `hsla(${hue},100%,60%,${save.a11y.noFlash ? .06 : .2})`; ctx.fillRect(0, 0, W, H);
    ctx.lineWidth = 14; ctx.strokeStyle = `hsl(${(hue + 180) % 360},100%,60%)`;
    ctx.strokeRect(7, 7, W - 14, H - 14);
    ctx.font = '900 28px "Comic Sans MS", sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 6; ctx.strokeStyle = '#3b2a14';
    const txt = `🔥 FEVER x2  ${Math.ceil(feverTime)}s 🔥`;
    ctx.strokeText(txt, W / 2, H - 30);
    ctx.fillStyle = `hsl(${hue},100%,75%)`; ctx.fillText(txt, W / 2, H - 30);
  }
}

function drawAnnounce() {
  if (!announce) return;
  const t = announce.t, age = 1.6 - t;
  const pop = age < .15 ? age / .15 * 1.3 : age < .3 ? 1.3 - (age - .15) / .15 * .3 : 1;
  ctx.save();
  ctx.translate(W / 2, H * 0.32);
  ctx.rotate(-0.06 + Math.sin(age * 12) * 0.02);
  ctx.scale(pop, pop);
  ctx.globalAlpha = Math.min(1, t * 3);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let fs = 72;
  ctx.font = `900 ${fs}px "Comic Sans MS", sans-serif`;
  const tw = ctx.measureText(announce.text).width;
  if (tw > W * 0.75) { fs = fs * W * 0.75 / tw; ctx.font = `900 ${fs}px "Comic Sans MS", sans-serif`; }
  ctx.lineJoin = 'round';
  ctx.lineWidth = 12; ctx.strokeStyle = '#3b2a14'; ctx.strokeText(announce.text, 0, 0);
  ctx.fillStyle = announce.color; ctx.fillText(announce.text, 0, 0);
  ctx.restore();
}

function drawBars() {
  if (state !== 'play' && state !== 'paused') return;
  let y = 56;
  const bar = (label, frac, color, w = 200) => {
    const x = W / 2 - w / 2;
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x, y, w, 12);
    ctx.fillStyle = color; ctx.fillRect(x, y, w * clamp(frac, 0, 1), 12);
    ctx.strokeStyle = '#3b2a14'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, 12);
    ctx.font = 'bold 15px "Comic Sans MS", sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeText(label, W / 2, y - 4);
    ctx.fillStyle = '#fff'; ctx.fillText(label, W / 2, y - 4);
    y += 34;
  };
  const gp = goalProgress();
  if (gp) bar(`🎯 ${goalText(rules.goal)}: ${Math.min(gp[0], gp[1])}/${gp[1]}`, gp[0] / gp[1], '#7ee07e', 260);
  for (const k in power) if (power[k] > 0) bar(`${POWERS[k].icon} ${TT(POWERS[k].de, POWERS[k].en)}`, power[k] / (k === 'pan' ? panDur : POWER_DUR), POWERS[k].color);
  if (weather) bar(`${WEATHER[weather.type].icon} ${TT(WEATHER[weather.type].de, WEATHER[weather.type].en)}`, weather.t / WEATHER[weather.type].dur, '#9ec8ff');
  const b = potatoes.find(p => p.kind === 'boss' && !p.dead);
  if (b) { const B = BOSSES[b.bossType]; bar(`${B.icon} ${TT(B.de, B.en)}`, Math.max(0, b.hp) / b.maxHp, '#e0245e', Math.min(420, W - 40)); }

  // wanted poster
  const w = potatoes.find(p => p.wanted && !p.dead);
  if (w) {
    const px = 12, py = 48;
    ctx.save(); ctx.translate(px + 50, py + 60); ctx.rotate(-0.05);
    ctx.fillStyle = '#f3e2b3'; ctx.strokeStyle = '#6b4420'; ctx.lineWidth = 3;
    ctx.fillRect(-50, -60, 100, 120); ctx.strokeRect(-50, -60, 100, 120);
    ctx.fillStyle = '#6b1a1a'; ctx.font = 'bold 15px "Comic Sans MS", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(TT('GESUCHT', 'WANTED'), 0, -42);
    ctx.fillText('+200 🪙', 0, 52);
    ctx.restore();
    const clone = Object.assign({}, w, { x: px + 50, y: py + 64, size: 24, marks: [], flying: false, escaping: false, patience: Infinity, wanted: false, beetle: null, noLabel: true, frozen: 0, flee: 0, hop: 0, squash: 0, portrait: true, angry: 0 });
    drawPotato(clone);
  }
}

function drawBeat() {
  if (state !== 'play' || !ac || !save.music || save.vol.music <= 0 || !beatTimes.length) return;
  const t = heardTime();
  const past = beatTimes.filter(b => b <= t);
  if (!past.length) return;
  const pulse = Math.exp(-(t - past[past.length - 1]) * 7);
  const x = W - 50, y = H - 100;
  ctx.fillStyle = `rgba(201,160,255,${0.2 + pulse * 0.5})`;
  ctx.beginPath(); ctx.arc(x, y, 26 + pulse * 10, 0, Math.PI * 2); ctx.fill();
  ctx.font = `${30 + pulse * 10}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('🥁', x, y); ctx.textBaseline = 'alphabetic';
}

function drawHandSkin(d) {
  const kind = save.hand;
  ctx.save();
  ctx.translate(mouse.x, mouse.y);
  ctx.rotate(-0.4 + d * 0.9);
  ctx.scale(1 - d * .15, 1 - d * .15);
  ctx.lineWidth = 3;
  if (kind === 'glove') {
    ctx.fillStyle = '#d62828'; ctx.strokeStyle = '#6a0a0a';
    ctx.beginPath(); ctx.ellipse(0, 0, 32, 36, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(28, 10, 11, 17, -0.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-10, -16, 12, 7, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#555';
    ctx.fillRect(-24, 30, 48, 26); ctx.strokeRect(-24, 30, 48, 26);
    ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(-10, 36 + i * 7); ctx.lineTo(10, 40 + i * 7); } ctx.stroke();
  } else if (kind === 'robot') {
    ctx.fillStyle = '#9aa4ad'; ctx.strokeStyle = '#3a4048';
    ctx.beginPath(); ctx.roundRect(-24, -10, 48, 44, 6); ctx.fill(); ctx.stroke();
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.roundRect(-23 + i * 12, -42, 10, 30, 3); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.roundRect(22, 0, 22, 10, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a4048';
    for (const [x, y] of [[-16, 0], [16, 0], [-16, 24], [16, 24]]) { ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#50e0ff'; ctx.beginPath(); ctx.arc(0, 12, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#555';
    for (let i = 0; i < 4; i++) ctx.fillRect(-18, 36 + i * 8, 36, 6);
  } else if (kind === 'fish') {
    ctx.fillStyle = '#6ca0c8'; ctx.strokeStyle = '#2a4a6a';
    ctx.beginPath(); ctx.moveTo(0, 38); ctx.lineTo(-22, 72); ctx.lineTo(22, 72); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -2, 24, 46, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(40,70,100,.5)';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, -8 + i * 12, 14, 0.3, Math.PI - 0.3); ctx.stroke(); }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-8, -30, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(-9, -30, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2a4a6a'; ctx.beginPath(); ctx.arc(4, -44, 6, 0.2, Math.PI - 0.2); ctx.stroke();
  } else {
    const gold = kind === 'golden';
    ctx.fillStyle = gold ? '#ffd34d' : '#ffd0a8'; ctx.strokeStyle = gold ? '#a07800' : '#7a4a2a';
    ctx.beginPath(); ctx.ellipse(0, 10, 26, 30, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(-18 + i * 12, -26, 6, 16, (i - 1.5) * 0.08, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(28, 8, 7, 15, -0.9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (kind === 'lederhose') {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#d62828' : '#fff'; ctx.fillRect(-22 + i * 11, 36 + j * 10, 11, 10);
      }
      ctx.strokeRect(-22, 36, 44, 30);
      ctx.fillStyle = '#7a4a1a'; ctx.fillRect(-6, 36, 10, 30);
      ctx.fillStyle = '#2e7d32'; ctx.beginPath(); ctx.arc(-1, 50, 4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = gold ? '#6a1b9a' : '#3c6fd8';
      ctx.fillRect(-22, 36, 44, 30); ctx.strokeRect(-22, 36, 44, 30);
    }
    if (gold) {
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 3; i++) { const a = clock * 3 + i * 2.1; ctx.font = '14px sans-serif'; ctx.fillText('✦', Math.cos(a) * 30, Math.sin(a) * 30); }
    }
  }
  ctx.restore();
}

function drawHand() {
  if (state === 'intro') return;
  const d = mouse.down;
  if (stun > 0 && state === 'play') {
    for (let i = 0; i < 4; i++) {
      const a = clock * 6 + i * Math.PI / 2;
      ctx.font = '22px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('⭐', mouse.x + Math.cos(a) * 45, mouse.y - 50 + Math.sin(a) * 14);
    }
    ctx.globalAlpha = 0.55;
  }
  if (power.pan > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, PAN_RADIUS * hitScale, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    drawPan(mouse.x, mouse.y, -0.5 + d, 1 - d * .1);
  } else {
    if (power.double > 0) {
      const ox = mouse.x, oy = mouse.y, ga = ctx.globalAlpha;
      ctx.globalAlpha = ga * 0.5; mouse.x += 34; mouse.y += 14; drawHandSkin(d); mouse.x = ox; mouse.y = oy;
      ctx.globalAlpha = ga;
    }
    drawHandSkin(d);
    if (d > .5) {
      ctx.strokeStyle = `rgba(255,255,255,${d})`; ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(mouse.x + Math.cos(a) * 40, mouse.y + Math.sin(a) * 40);
        ctx.lineTo(mouse.x + Math.cos(a) * 60, mouse.y + Math.sin(a) * 60); ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
}

function drawBook(x, y) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.08);
  ctx.fillStyle = '#8b1e1e'; ctx.strokeStyle = '#3b0a0a'; ctx.lineWidth = 3;
  ctx.fillRect(-30, -20, 60, 40); ctx.strokeRect(-30, -20, 60, 40);
  ctx.fillStyle = '#f3e2b3'; ctx.fillRect(-26, 14, 54, 5);
  ctx.fillStyle = '#ffd966'; ctx.font = 'bold 11px "Comic Sans MS", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(TT('REZEPTE', 'RECIPES'), 0, 2);
  ctx.restore();
}
function fitFont(text, size, maxW) {
  ctx.font = `bold ${size}px "Comic Sans MS", sans-serif`;
  const w = ctx.measureText(text).width;
  if (w > maxW) ctx.font = `bold ${Math.max(10, size * maxW / w)}px "Comic Sans MS", sans-serif`;
}
function drawIntro() {
  const t = introT, { thief, oma } = introActors;
  drawBackground();
  const tx = W / 2, ty = H * 0.6;
  ctx.fillStyle = '#8a5a2b'; ctx.strokeStyle = '#4a2a0b'; ctx.lineWidth = 3;
  ctx.fillRect(tx - 90, ty, 180, 16); ctx.strokeRect(tx - 90, ty, 180, 16);
  ctx.fillRect(tx - 80, ty + 16, 12, 60); ctx.fillRect(tx + 68, ty + 16, 12, 60);
  let book = { x: tx, y: ty - 20 };
  thief.facing = 1;
  if (t < 0.6) thief.x = -120;
  else if (t < 2.0) thief.x = -120 + (tx - 110 + 120) * ((t - .6) / 1.4);
  else if (t < 2.4) thief.x = tx - 110;
  else thief.x = tx - 110 + (t - 2.4) * 750;
  thief.y = ty - 20; thief.hop = t * (t < 2.4 ? 5 : 16); thief.flee = t > 2.4 ? 1 : 0;
  if (t >= 2.0) book = { x: thief.x + 10, y: thief.y - thief.size * 1.05 - Math.abs(Math.sin(thief.hop)) * 8 };
  if (thief.x < W + 150) drawPotato(thief);
  if (book.x < W + 100) drawBook(book.x, book.y);
  if (t > 3.3) {
    oma.x = -90 + Math.min(1, (t - 3.3) / 0.9) * 220; oma.y = ty; oma.facing = 1; oma.angry = 1; oma.hop = t * 3;
    drawPotato(oma);
    if (t > 4.1) {
      const txt = TT('HALT! MEIN REZEPTBUCH!', 'STOP! MY RECIPE BOOK!');
      fitFont(txt, 30, W - oma.x - 60);
      ctx.textAlign = 'left'; ctx.lineWidth = 5; ctx.strokeStyle = '#3b2a14'; ctx.fillStyle = '#fff';
      ctx.strokeText(txt, oma.x + 40, oma.y - 110); ctx.fillText(txt, oma.x + 40, oma.y - 110);
    }
  }
  const cap = t < 2 ? TT('Ein ruhiger Tag auf dem Acker...', 'A quiet day on the potato field...')
    : t < 3.3 ? TT('Doch dann...!', 'But then...!')
    : TT('Die Kartoffeln haben Omas Rezeptbuch geklaut! 📖', "The potatoes stole Grandma's recipe book! 📖");
  fitFont(cap, 30, W - 60); ctx.textAlign = 'center';
  const cw = ctx.measureText(cap).width + 40;
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(W / 2 - cw / 2, H - 110, cw, 50);
  ctx.fillStyle = '#ffd966'; ctx.fillText(cap, W / 2, H - 75);
  ctx.font = '16px "Comic Sans MS", sans-serif'; ctx.fillStyle = '#fff';
  ctx.fillText(TT('Klicken zum Überspringen', 'Click to skip'), W / 2, H - 30);
}

function draw() {
  ctx = mainCtx;
  if (state === 'replay' && replay) { drawReplay(); return; }
  ctx.save();
  if (state === 'intro') { drawIntro(); ctx.restore(); return; }
  if (shake > 0 && !save.a11y.noShake) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  drawBackground();
  drawSands();
  drawPiles();
  drawChickens();
  drawPickups();
  drawTwinArms();
  drawTornado();
  potatoes.sort((a, b) => a.y - b.y).forEach(drawPotato);
  drawWeather();
  for (const h of WORLD_HOOKS) h();
  for (const r of rockets) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(r.x, r.y, 3, 0, Math.PI * 2); ctx.fill(); }
  for (const q of particles) drawParticle(q);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const q of popups) {
    ctx.globalAlpha = Math.min(1, q.t * 2);
    ctx.font = `bold ${q.big ? 36 : 22}px "Comic Sans MS", sans-serif`;
    ctx.lineWidth = 5; ctx.strokeStyle = '#3b2a14'; ctx.strokeText(q.text, q.x, q.y);
    ctx.fillStyle = q.color || '#ffef5a'; ctx.fillText(q.text, q.x, q.y);
  }
  ctx.globalAlpha = 1;
  drawProjectiles();
  drawOverlays();
  drawAnnounce();
  ctx.restore();
  drawBars();
  drawOrderCard();
  drawBeat();
  drawTwistsTop();
  drawHand();
  if (vs) { drawPlayerTag('P1', '#ffb347'); withP2(() => { drawHand(); drawPlayerTag('P2', '#7ee07e'); }); }
  for (const h of TOP_HOOKS) h();
}

