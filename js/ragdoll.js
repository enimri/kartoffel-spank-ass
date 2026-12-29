// ================= RAGDOLL: slapped potatoes fly, tumble, roll, bounce off walls and each other =================
// p.rag = { h: height above the field, v: vertical speed, w: spin speed, t: seconds }. p.x / p.y stay the point on the ground.
const RAG_KINDS = new Set(['normal', 'golden', 'knight', 'wizard', 'mama', 'guard']);
const RAG_G = 1500;

function startRag(p, power = 1) {
  if (!RAG_KINDS.has(p.kind) || p.dead || p.flying || p.frozen > 0 || p.tornado) return;
  if (!p.rag) { p.rag = { h: 0, v: 0, w: 0, t: 0, thud: 0 }; p.spin = 0; }
  const r = p.rag, dir = Math.sign(p.vx) || p.facing;
  r.v = Math.max(r.v, 0) * .3 + (300 + 90 * Math.min(power, 2)) * Math.sqrt(80 / p.size);
  r.w = dir * (8 + Math.random() * 5); r.t = 0; p.sinking = 0;
}
function ragThud(p, hard) {
  if (clock - p.rag.thud < .08) return;
  p.rag.thud = clock; p.squash = Math.max(p.squash, Math.min(.9, hard / 500));
  if (ac && hard > 160) noiseHit(.09, 3, 'lowpass', 260, Math.min(.5, hard / 1100));
  for (let i = 0; i < 4; i++) particles.push({ x: p.x + (Math.random() - .5) * p.size, y: p.y + p.size * .65, vx: (Math.random() - .5) * 160, vy: -30, t: .45, color: 'rgba(200,180,130,.5)', r: 5, g: 0, shape: 'puff', grow: 28 });
}
function ragStep(p, dt) {
  const r = p.rag, s = p.size; r.t += dt;
  r.v -= RAG_G * dt; r.h += r.v * dt;
  if (r.h <= 0) {
    r.h = 0;
    if (r.v < -130) { ragThud(p, -r.v); r.v *= -.48; r.w *= .8; } else r.v = 0;
  }
  const ground = r.h === 0 && r.v === 0;
  const drag = Math.pow(ground ? .10 : .65, dt); p.vx *= drag; p.vy *= drag;
  if (ground) r.w += (p.vx / (.62 * s) - r.w) * Math.min(1, dt * 10); // rolls without slipping
  p.x += p.vx * dt; p.y += p.vy * dt;
  if (p.x < s) { p.x = s; ragThud(p, -p.vx); p.vx = Math.abs(p.vx) * .7; r.w = Math.abs(r.w); }
  if (p.x > W - s) { p.x = W - s; ragThud(p, p.vx); p.vx = -Math.abs(p.vx) * .7; r.w = -Math.abs(r.w); }
  if (p.y < 110) { p.y = 110; p.vy = Math.abs(p.vy) * .7; }
  if (p.y > H - s * .8) { p.y = H - s * .8; p.vy = -Math.abs(p.vy) * .7; }
  // bounce off the others (chain reactions are scored in chainHit first, while p.launch is running)
  for (const q of potatoes) {
    if (q === p || q.dead || q.flying || q.tornado || ['balloon', 'racer'].includes(q.kind) || (p.launch > 0 && p.chainHit && !p.chainHit.has(q.id))) continue;
    const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, min = (s + q.size) * .6;
    if (d > min || Math.abs(r.h - (q.rag ? q.rag.h : 0)) > (s + q.size) * .5) continue;
    const nx = dx / d, ny = dy / d, rel = (p.vx - (q.vx || 0)) * nx + (p.vy - (q.vy || 0)) * ny, mp = s * s, mq = q.size * q.size, push = Math.min(min - d, 400 * dt);
    p.x -= nx * push * mq / (mp + mq); p.y -= ny * push * mq / (mp + mq); q.x += nx * push * mp / (mp + mq); q.y += ny * push * mp / (mp + mq);
    if (rel <= 0) continue;
    const j = 1.6 * rel / (mp + mq); p.vx -= j * mq * nx; p.vy -= j * mq * ny; q.vx += j * mp * nx; q.vy += j * mp * ny; r.w *= -.6;
    if (rel > 240) { ragThud(p, rel); q.wobbleV += 14; if (!q.rag) startRag(q, .2); }
  }
  p.spin += r.w * dt;
  if (ground && (Math.hypot(p.vx, p.vy) < 90 || r.t > 1.4)) { // get back on the feet
    const up = Math.round(p.spin / (Math.PI * 2)) * Math.PI * 2; r.w = 0;
    p.spin += (up - p.spin) * Math.min(1, dt * 14); p.vx *= Math.pow(.01, dt); p.vy *= Math.pow(.01, dt);
    if (Math.abs(up - p.spin) < .08) { p.spin = 0; p.rag = null; p.target = null; p.squash = .5; }
  }
}
const _moveSpecialR = moveSpecial;
moveSpecial = (p, wdt, play) => {
  if (p.rag && p.tornado) { p.rag = null; p.spin = 0; }
  if (!p.rag) return _moveSpecialR(p, wdt, play);
  ragStep(p, wdt); return true;
};
// While it tumbles there is no clear front or back: the whole potato counts, and a hit in the air pays extra.
const ragY = p => p.y - p.rag.h * .8;
const _buttPosR = buttPos, _zoneAtR = zoneAt, _buttSlapR = buttSlap;
buttPos = p => p.rag ? { x: p.x, y: ragY(p) } : _buttPosR(p);
zoneAt = (p, x, y, hs) => p.rag && !p.dead ? (Math.hypot(x - p.x, y - ragY(p)) < p.size * .8 * hs ? 'butt' : null) : _zoneAtR(p, x, y, hs);
buttSlap = (p, x, y, o) => {
  const air = p.rag && p.rag.h > 14, pts = _buttSlapR(p, x, y, o);
  if (pts) {
    if (air) { score += 10; popups.push({ x, y: y - 74, text: TT('LUFTKLATSCH! +10', 'AIR SLAP! +10'), t: 1, color: '#9ef0ff' }); }
    startRag(p, (o && o.bonus) || 1);
  }
  return pts;
};
