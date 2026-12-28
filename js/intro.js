// ================= INTRO =================
function startIntro(then) {
  introThen = then; state = 'intro'; introT = 0;
  rules = baseRules(); potatoes = []; projectiles = []; pickups = []; piles = [];
  openScreen(null, true);
  const thief = makePotato('normal'); thief.size = 70; thief.noLabel = true;
  const oma = makePotato('oma'); oma.noLabel = true;
  introActors = { thief, oma };
}
function finishIntro() {
  if (state !== 'intro') return;
  save.introSeen = true; persist();
  state = 'menu';
  (introThen || showMenu)();
}
