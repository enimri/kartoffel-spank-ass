// ================= PHONES & TABLETS: finisher button, split-screen touch, readable bars, lighter 3D =================
// The playfield itself is zoomed out on small screens (VZ in util.js), so potatoes have room to run.
const IS_TOUCH = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch', IS_TOUCH);
if (IS_TOUCH) {
  mouse.touch = true;
  G3.scale = .65; // adapt() lowers it further on slow phones
  const s = TUT_STEPS.find(x => x.hold && x.de.includes('RECHTSKLICK'));
  s.de = 'Ab einer 10er Combo erscheint der 💥-Knopf: der FINISHER! Tippe jetzt darauf!'; s.en = 'At a 10-hit combo the 💥 button appears: the FINISHER! Tap it now!';
}
// bars, order card and tutorial text keep their normal size although the field is zoomed out
function uiSpace(fn) {
  if (VZ === 1) return fn();
  const w = W, h = H; ctx.save(); ctx.scale(1 / VZ, 1 / VZ); W *= VZ; H *= VZ;
  try { fn(); } finally { W = w; H = h; ctx.restore(); }
}
{ const a = drawBars, b = drawOrderCard, c = drawBeat; drawBars = () => uiSpace(a); drawOrderCard = () => uiSpace(b); drawBeat = () => uiSpace(c); TOP_HOOKS.forEach((h, i) => { TOP_HOOKS[i] = () => uiSpace(h); }); }

const finBtn = $('finBtn');
finBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); finisher(); });
const _updateHudT = updateHud;
updateHud = () => {
  _updateHudT();
  const on = mouse.touch && !vs && state === 'play' && combo >= 10 && stun <= 0;
  finBtn.classList.toggle('hidden', !on); if (on) finBtn.textContent = '💥 x' + finisherLevel();
};
// versus on one phone or tablet: left half is player 1, right half player 2
const rightHalf = e => vs && state === 'play' && e.pointerType === 'touch' && e.clientX > innerWidth / 2;
cv.addEventListener('pointerdown', e => { if (!rightHalf(e)) return; e.stopImmediatePropagation(); Object.assign(vs.hand2, { x: e.clientX / VZ, y: e.clientY / VZ, touch: true }); withP2(slap); }, true);
cv.addEventListener('pointermove', e => { if (rightHalf(e)) { e.stopImmediatePropagation(); vs.hand2.x = e.clientX / VZ; vs.hand2.y = e.clientY / VZ; } }, true);
