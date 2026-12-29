// ================= OPTIONS: graphics settings, keyboard & gamepad menu navigation =================
save.gfx = Object.assign({ fps: 0, scale: 1 }, save.gfx || {});
resize();

const settingsBeforeGfx = SCREENS.settings;
SCREENS.settings = () => {
  const opt = (k, v, label) => `<button class="small ${save.gfx[k] === v ? 'active' : ''}" data-act="gfx" data-k="${k}" data-v="${v}">${label}</button>`;
  const gfx = `<h2>🖥️ ${TT('Grafik', 'Graphics')}</h2>
    <div class="slider"><span>${TT('Bildrate', 'Frame rate')}</span><div class="row tabs">${opt('fps', 30, '30')}${opt('fps', 60, '60')}${opt('fps', 0, TT('Unbegrenzt', 'Unlimited'))}</div></div>
    <div class="slider"><span>${TT('Auflösung', 'Resolution')}</span><div class="row tabs">${opt('scale', 1, '100%')}${opt('scale', 0.75, '75%')}${opt('scale', 0.5, '50%')}</div></div>
    ${window.desktop ? `<button class="small" data-act="fullscreen">🖥️ ${TT('Vollbild / Fenster (F11)', 'Fullscreen / window (F11)')}</button>` : ''}`;
  return settingsBeforeGfx().replace(backBtn(), gfx + backBtn());
};
ACTIONS.gfx = d => { save.gfx[d.k] = +d.v; persist(); resize(); render(); };
if (!ACTIONS.fullscreen) ACTIONS.fullscreen = () => { if (window.desktop) window.desktop.toggleFullscreen(); };

// ---------- menu navigation without a mouse ----------
const focusables = () => [...ov.querySelectorAll('button:not([disabled]), input, select, textarea')].filter(el => el.offsetParent !== null);
function focusFirst() { const f = focusables()[0]; if (f) f.focus(); }
function moveFocus(dx, dy) {
  document.body.classList.add('kbnav');
  const list = focusables(); if (!list.length) return;
  const cur = document.activeElement;
  if (!list.includes(cur)) return focusFirst();
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null, bestScore = Infinity;
  for (const el of list) {
    if (el === cur) continue;
    const b = el.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2;
    const ddx = bx - ax, ddy = by - ay;
    const along = dx ? ddx * dx : ddy * dy, across = dx ? Math.abs(ddy) : Math.abs(ddx);
    if (along <= 4) continue;
    const sc = along + across * 2.5;
    if (sc < bestScore) { bestScore = sc; best = el; }
  }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); }
}
function menuPress() {
  const f = document.activeElement;
  if (f && ov.contains(f) && f.tagName === 'BUTTON') f.click();
  else focusFirst();
}
function menuBack() {
  const b = ov.querySelector('[data-act="back"], [data-act="resume"]');
  if (b) b.click();
}
let navRepeat = 0;
function menuPadNav(pad, dt, edge) {
  const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
  const dir = edge(12) ? [0, -1] : edge(13) ? [0, 1] : edge(14) ? [-1, 0] : edge(15) ? [1, 0] : null;
  if (dir) { moveFocus(...dir); navRepeat = 0.35; return; }
  const stick = Math.abs(ay) > .6 ? [0, Math.sign(ay)] : Math.abs(ax) > .6 ? [Math.sign(ax), 0] : null;
  navRepeat -= dt;
  if (stick && navRepeat <= 0) { moveFocus(...stick); navRepeat = 0.25; }
  if (!stick && !dir) navRepeat = Math.min(navRepeat, 0);
}
addEventListener('keydown', e => {
  if (!screen || (document.activeElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName))) return;
  const map = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  if (map[e.key]) { e.preventDefault(); moveFocus(...map[e.key]); }
  if (e.key === 'Backspace') { e.preventDefault(); menuBack(); }
});
addEventListener('pointermove', () => document.body.classList.remove('kbnav'));
