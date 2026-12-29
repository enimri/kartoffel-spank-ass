// ================= STARTUP & MAIN LOOP =================
if (!openChallengeLink()) { if (!save.introSeen) startIntro(showMenu); else showMenu(); }
let last = performance.now();
function loop(t) {
  const cap = save.gfx && save.gfx.fps;
  if (cap && t - last < 1000 / cap - 2) { requestAnimationFrame(loop); return; }
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  update(dt); draw(); captureFrame(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
