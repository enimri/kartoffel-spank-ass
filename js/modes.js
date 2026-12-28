// ================= EXTRA MODES: versus split-screen, level editor, cooking show =================
let vs = null, keys = {}, order = null, orderNo = 0, orderDelay = 0;

function resetExtras() {
  resetTwists();
  resetReplay();
  vs = mode === 'versus' && state === 'play'
    ? { p2: { score: 0, combo: 0, comboTimer: 0, feverTime: 0, feverAt: 0, lastAnnounced: 0, stun: 0 }, hand2: { x: W * .75, y: H / 2, down: 0, touch: false }, active: 0 }
    : null;
  order = null; orderNo = 0; orderDelay = 1.5;
  if (vs) mouse.x = W * .25;
  if (state === 'play' && mode === 'custom') unlock('editor');
}

// ---------- rules for the new modes ----------
const EDIT_KINDS = ['golden', 'sweet', 'ninja', 'knight', 'pommes', 'twins', 'balloon', 'bomb', 'ghost', 'oma', 'mama', 'croquettes', 'wizard', 'mirror', 'racer', 'stack'];
function defaultCustom() {
  return { field: 'acker', time: 45, speed: 100, size: 100, night: false, weather: 'auto', boss: true, w: Object.fromEntries(EDIT_KINDS.map(k => [k, 1])) };
}
if (!save.custom || !save.custom.w) save.custom = defaultCustom();

function extraRules(m, r) {
  if (m === 'versus') { r.time = 45; r.wanted = false; }
  if (m === 'cookshow') { r.time = 90; r.wanted = false; r.bossAt = null; }
  if (m === 'custom') {
    const c = save.custom;
    r.time = c.time; r.field = c.field; r.night = c.night; r.speedMul = c.speed / 100; r.sizeMul = c.size / 100;
    r.bossAt = c.boss ? 15 : null;
    r.pool = EDIT_KINDS.filter(k => c.w[k] > 0).map(k => [k, c.w[k]]);
    if (c.weather === 'none') r.weather = false; else if (c.weather !== 'auto') r.weatherForce = c.weather;
  }
}

// ---------- versus: P1 mouse, P2 keyboard (WASD/arrows + Space) or gamepad ----------
function getG() { return { score, combo, comboTimer, feverTime, feverAt, lastAnnounced, stun }; }
function setG(o) { ({ score, combo, comboTimer, feverTime, feverAt, lastAnnounced, stun } = o); }
function withP2(fn) {
  if (!vs || vs.active === 1) return fn();
  const g1 = getG(); setG(vs.p2);
  const m = mouse; mouse = vs.hand2; vs.active = 1;
  try { return fn(); } finally { vs.p2 = getG(); setG(g1); mouse = m; vs.active = 0; }
}
function updateModes(dt) {
  if (vs) {
    const p2 = vs.p2, h = vs.hand2;
    p2.comboTimer -= dt; if (p2.comboTimer <= 0) p2.combo = 0;
    p2.feverTime = Math.max(0, p2.feverTime - dt); p2.stun = Math.max(0, p2.stun - dt);
    h.down = Math.max(0, h.down - dt * 6);
    const sp = 760 * dt;
    if (keys.arrowleft || keys.a) h.x -= sp;
    if (keys.arrowright || keys.d) h.x += sp;
    if (keys.arrowup || keys.w) h.y -= sp;
    if (keys.arrowdown || keys.s) h.y += sp;
    h.x = clamp(h.x, 0, W); h.y = clamp(h.y, 0, H);
    for (const pr of projectiles) {
      if (!pr.deflected && pr.t > 0 && p2.stun <= 0 && Math.hypot(pr.x - h.x, pr.y - h.y) < 30) { pr.t = 0; withP2(bonkHand); }
    }
  }
  if (mode === 'cookshow' && !order) { orderDelay -= dt; if (orderDelay <= 0) newOrder(); }
}
addEventListener('keydown', e => {
  if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (state !== 'play') return;
  if (vs) {
    if (k === ' ' || k === 'enter') { e.preventDefault(); if (!e.repeat) withP2(slap); }
    if (k === 'q' || k === 'shift') withP2(finisher);
    if (k.startsWith('arrow') || k === ' ') e.preventDefault();
  } else if (k === 'f' || k === ' ') { e.preventDefault(); finisher(); }
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { keys = {}; });

function vsEndInfo(info, coinsLine) {
  const a = score, b = vs.p2.score;
  info.title = a === b ? TT('UNENTSCHIEDEN!', "IT'S A TIE!") : TT(`SPIELER ${a > b ? 1 : 2} GEWINNT!`, `PLAYER ${a > b ? 1 : 2} WINS!`);
  info.html = TT(`🖱️ Spieler 1: <b>${a}</b> · ⌨️ Spieler 2: <b>${b}</b><br>`, `🖱️ Player 1: <b>${a}</b> · ⌨️ Player 2: <b>${b}</b><br>`) + coinsLine;
  unlock('versus');
}
function drawPlayerTag(label, color) {
  ctx.strokeStyle = color; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 44, 0, Math.PI * 2); ctx.stroke();
  ctx.font = 'bold 18px "Comic Sans MS", sans-serif'; ctx.textAlign = 'center';
  ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.fillStyle = color;
  ctx.strokeText(label, mouse.x, mouse.y - 52); ctx.fillText(label, mouse.x, mouse.y - 52);
}

// ---------- cooking show: fill orders for tips and extra time ----------
const ORDER_TYPES = [
  { type: 'cook', n: [3, 5], de: 'Pommes machen', en: 'Make fries' },
  { type: 'golden', n: [1, 1], de: 'Goldkartoffel zu Pommes', en: 'Fry a golden potato', hint: () => addKind('golden') },
  { type: 'ice', n: [1, 2], de: 'Eisklatscher', en: 'Ice slaps', hint: () => startWeather('snow') },
  { type: 'beetle', n: [1, 1], de: 'Käfer entfernen', en: 'Remove a beetle', hint: () => { beetleTimer = 0.5; } },
  { type: 'chain', n: [1, 2], de: 'Kettenreaktionen', en: 'Chain reactions' },
  { type: 'balloon', n: [1, 1], de: 'Ballon platzen lassen', en: 'Pop a balloon', hint: () => addKind('balloon') },
  { type: 'konter', n: [1, 1], de: 'Wurf kontern', en: 'Counter a throw', hint: () => { const p = potatoes.find(q => q.kind === 'normal'); if (p) p.angry = 4; } },
  { type: 'stack', n: [1, 2], de: 'Turm umwerfen', en: 'Topple a stack', hint: () => addKind('stack') },
  { type: 'sand', n: [1, 1], de: 'Aus Treibsand ziehen', en: 'Pull out of quicksand', hint: () => { sandTimer = 0; } },
  { type: 'beat', n: [3, 4], de: 'Treffer im Takt', en: 'On-beat hits', music: true },
];
function newOrder() {
  orderNo++;
  const pool = ORDER_TYPES.filter(o => !o.music || (save.music && save.vol.music > 0)).sort(() => Math.random() - .5);
  const n = orderNo > 2 ? 3 : 2;
  order = { tasks: pool.slice(0, n).map(o => ({ o, need: o.n[0] + Math.floor(Math.random() * (o.n[1] - o.n[0] + 1)), done: 0 })) };
  for (const t of order.tasks) if (t.o.hint) t.o.hint();
  bell([660, 990], 0.4, 0.15);
  shout(TT(`BESTELLUNG #${orderNo}!`, `ORDER #${orderNo}!`), '#ffe27a', false);
}
function cookEvent(type) {
  if (mode !== 'cookshow' || !order || state !== 'play') return;
  let changed = false;
  for (const t of order.tasks) if (t.o.type === type && t.done < t.need) { t.done++; changed = true; }
  if (changed && order.tasks.every(t => t.done >= t.need)) {
    const bonus = 150 + 50 * order.tasks.length;
    score += bonus; timeLeft += 8;
    roundStats.orders = (roundStats.orders || 0) + 1;
    if (roundStats.orders >= 5) unlock('chef');
    bell([784, 988, 1175, 1568], 0.6, 0.2);
    burst(140, 100, '#ffe27a', 30);
    shout(TT(`BESTELLUNG FERTIG! +${bonus} +8s`, `ORDER UP! +${bonus} +8s`), '#7ee07e');
    order = null; orderDelay = 1.2;
  }
}
function drawOrderCard() {
  if (mode !== 'cookshow' || (state !== 'play' && state !== 'paused')) return;
  const x = 12, y = 46, w = 250;
  const lines = order ? order.tasks : [];
  const h = 40 + Math.max(1, lines.length) * 26;
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.02);
  ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#6b4420'; ctx.lineWidth = 3;
  ctx.fillRect(0, 0, w, h); ctx.strokeRect(0, 0, w, h);
  ctx.fillStyle = '#d62828'; ctx.fillRect(0, 0, w, 6);
  ctx.textAlign = 'left'; ctx.fillStyle = '#3b2a14'; ctx.font = 'bold 16px "Comic Sans MS", sans-serif';
  ctx.fillText(order ? `👨‍🍳 ${TT('Bestellung', 'Order')} #${orderNo}` : TT('👨‍🍳 Nächste Bestellung...', '👨‍🍳 Next order...'), 10, 26);
  ctx.font = '15px "Comic Sans MS", sans-serif';
  lines.forEach((t, i) => {
    const done = t.done >= t.need;
    ctx.fillStyle = done ? '#2e7d32' : '#3b2a14';
    ctx.fillText(`${done ? '✅' : '⬜'} ${TT(t.o.de, t.o.en)} ${Math.min(t.done, t.need)}/${t.need}`, 10, 52 + i * 26);
  });
  ctx.restore();
}
function cookEndInfo(info, coinsLine) {
  const n = roundStats.orders || 0, best = n > (save.cookBest || 0);
  if (best) { save.cookBest = n; if (n > 0) startFireworks(); }
  persist();
  info.title = TT('KÜCHE ZU!', 'KITCHEN CLOSED!');
  info.html = TT(`<b>${n}</b> Bestellungen erledigt, ${score} Punkte.${best && n ? ' 🏆 Rekord!' : ` (Rekord: ${save.cookBest || 0})`}<br>`,
    `<b>${n}</b> orders served, ${score} points.${best && n ? ' 🏆 Record!' : ` (record: ${save.cookBest || 0})`}<br>`) + coinsLine;
}
function cookBoardHtml() {
  return `<p>${TT('Meiste Bestellungen in einer Kochshow', 'Most orders in one cooking show')}: <b>${save.cookBest || 0}</b></p>`;
}

function endExtraModes(info, coinsLine) {
  if (mode === 'versus' && vs) { vsEndInfo(info, coinsLine); return true; }
  if (mode === 'cookshow') { cookEndInfo(info, coinsLine); return true; }
  if (mode === 'custom') {
    info.title = TT('EIGENES LEVEL', 'CUSTOM LEVEL');
    info.html = TT(`<b>${score}</b> Punkte!<br>`, `<b>${score}</b> points!<br>`) + `${rating(score)}<br>${coinsLine}`;
    return true;
  }
  return false;
}

// ---------- level editor ----------
const encodeLevel = c => 'KSA1:' + btoa(unescape(encodeURIComponent(JSON.stringify(c))));
function decodeLevel(code) {
  const c = JSON.parse(decodeURIComponent(escape(atob(code.trim().replace(/^KSA1:/, '')))));
  const d = defaultCustom();
  return Object.assign(d, c, { w: Object.assign(d.w, c.w || {}) });
}
SCREENS.editor = () => {
  const c = save.custom;
  const range = (key, min, max, step, val, unit = '') =>
    `<div class="slider"><span>${{ time: '⏱️ ' + TT('Zeit', 'Time'), speed: '🏃 ' + TT('Tempo', 'Speed'), size: '📏 ' + TT('Größe', 'Size') }[key]}</span>
      <input type="range" min="${min}" max="${max}" step="${step}" value="${val}" data-cfg="${key}"><span>${val}${unit}</span></div>`;
  const opt = (v, label, cur) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${label}</option>`;
  const kindCard = k => {
    const a = ALBUM.find(e => e.key === k.replace(/s$/, '')) || ALBUM.find(e => e.key === k);
    return `<div class="card"><b>${a.icon} ${TT(a.de, a.en)}</b>
      <input type="range" min="0" max="3" step="1" value="${c.w[k]}" data-cfg="w.${k}"><small>${['🚫 ' + TT('aus', 'off'), TT('selten', 'rare'), TT('normal', 'normal'), TT('oft', 'often')][c.w[k]]}</small></div>`;
  };
  return `<h1>🛠️ ${TT('LEVEL-EDITOR', 'LEVEL EDITOR')}</h1>
    ${range('time', 20, 120, 5, c.time, 's')}${range('speed', 60, 160, 10, c.speed, '%')}${range('size', 60, 150, 10, c.size, '%')}
    <div class="slider"><span>🗺️ ${TT('Feld', 'Field')}</span><select data-cfg="field">${FIELDS.map(f => opt(f.id, f.icon + ' ' + TT(f.de, f.en), c.field)).join('')}</select></div>
    <div class="slider"><span>🌦️ ${TT('Wetter', 'Weather')}</span><select data-cfg="weather">${opt('auto', TT('Zufall', 'Random'), c.weather)}${opt('none', TT('Keins', 'None'), c.weather)}${Object.entries(WEATHER).map(([k, w]) => opt(k, w.icon + ' ' + TT(w.de, w.en), c.weather)).join('')}</select></div>
    <div class="row"><label class="slider" style="width:auto"><input type="checkbox" data-cfg="night" ${c.night ? 'checked' : ''}> 🌑 ${TT('Nacht', 'Night')}</label>
    <label class="slider" style="width:auto"><input type="checkbox" data-cfg="boss" ${c.boss ? 'checked' : ''}> 👑 Boss</label></div>
    <h2>${TT('Kartoffeln', 'Potatoes')}</h2><div class="grid">${EDIT_KINDS.map(kindCard).join('')}</div>
    <button data-act="mode" data-mode="custom">▶ ${TT('SPIELEN', 'PLAY')}</button>
    <div class="row"><button class="small" data-act="copyCode" id="copyCodeBtn">📋 ${TT('Code kopieren', 'Copy code')}</button>
    <button class="small" data-act="resetLevel">↺ ${TT('Zurücksetzen', 'Reset')}</button></div>
    <form id="codeForm"><input type="text" id="codeInput" placeholder="KSA1:..." autocomplete="off"><button class="small" data-act="loadCode" type="button">📥 ${TT('Code laden', 'Load code')}</button></form>
    ${backBtn()}`;
};
function onCfg(e) {
  const k = e.target.dataset.cfg; if (!k) return;
  const c = save.custom, el = e.target;
  const v = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
  if (k.startsWith('w.')) c.w[k.slice(2)] = v; else c[k] = v;
  if (el.type === 'range' && el.nextElementSibling) {
    el.nextElementSibling.textContent = k.startsWith('w.') ? ['🚫 ' + TT('aus', 'off'), TT('selten', 'rare'), TT('normal', 'normal'), TT('oft', 'often')][v]
      : v + (k === 'time' ? 's' : '%');
  }
  persist();
}
ov.addEventListener('input', onCfg);
ov.addEventListener('change', onCfg);
Object.assign(ACTIONS, {
  copyCode: async () => {
    const code = encodeLevel(save.custom), b = $('copyCodeBtn');
    try { await navigator.clipboard.writeText(code); b.textContent = '✅ ' + TT('Kopiert!', 'Copied!'); }
    catch (e) { window.prompt(TT('Level-Code:', 'Level code:'), code); }
  },
  loadCode: () => {
    try { save.custom = decodeLevel($('codeInput').value); persist(); render(); toast('📥 ' + TT('Level geladen!', 'Level loaded!')); }
    catch (e) { toast('❌ ' + TT('Ungültiger Code', 'Invalid code')); }
  },
  resetLevel: () => { save.custom = defaultCustom(); persist(); render(); },
});
