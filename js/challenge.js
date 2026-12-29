// ================= CHALLENGE LINK: two players, one seed, the same potatoes in the same order =================
// The link holds everything (seed, score, nickname), so no server is needed. Scores are therefore based on trust.
// Fairness: shop upgrades and prestige do not count in this mode.
const PUBLIC_URL = 'https://enimri.github.io/kartoffel-spank-ass/';
let chal = null; // { seed, target, name, streams, plan, led }

const newSeed = () => Array.from({ length: 6 }, () => pick('abcdefghjkmnpqrstuvwxyz23456789')).join('');
function parseChallenge(q) {
  const m = /^([a-z0-9]{6})\.(\d{1,7})(?:\.(.*))?$/s.exec(q || '');
  return m ? { seed: m[1], target: +m[2], name: (m[3] || '').replace(/[\u0000-\u001f\u200b-\u202e\u2066-\u2069]/g, '').trim().slice(0, 12) } : null;
}
const challengeLink = () => `${PUBLIC_URL}?c=${chal.seed}.${score}${save.name ? '.' + encodeURIComponent(save.name) : ''}`;
function openChallengeLink() { // called once at startup
  const c = parseChallenge(new URLSearchParams(location.search).get('c'));
  if (!c || inDemo()) return false;
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  chal = c; showMenu(); openScreen('challenge'); return true;
}

// ---------- identical rounds: every kind of random event draws from its own seeded stream ----------
function rndStream(name) {
  let h = 2166136261; for (const c of chal.seed + name) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return seeded(h);
}
function withStream(name, fn) {
  const real = Math.random; Math.random = chal.streams[name] || (chal.streams[name] = rndStream(name));
  try { return fn(); } finally { Math.random = real; }
}
function buildPlan() { // which special arrives when, decided before the round starts
  const r = rndStream('plan'), plan = [], pool = [['golden', 3], ['sweet', 2], ['ninja', 2], ['knight', 2], ['pommes', 2], ['stack', 2], ['balloon', 2], ['twins', 2], ['racer', 2], ['ghost', 1], ['wizard', 1], ['mama', 1], ['bomb', 2], ['oma', 1], ['croquettes', 1]], sum = pool.reduce((a, [, w]) => a + w, 0);
  for (let t = 2; t < 38; t += 1.7 + r() * 1.6) { let x = r() * sum; plan.push({ t, kind: pool.find(([, w]) => (x -= w) <= 0)[0] }); }
  plan.push({ t: 9 + r() * 5, weather: ['rain', 'storm', 'snow', 'tornado'][r() * 4 | 0] }, { t: 7 + r() * 6, beetle: 1 }, { t: 24 + r() * 6, beetle: 1 });
  return plan.sort((a, b) => a.t - b.t);
}
{
  const base = extraRules;
  extraRules = (m, r) => { base(m, r); if (m === 'challenge') Object.assign(r, { noSpawn: true, wanted: false, weather: true, bossAt: 15, field: 'acker', night: false }); };
  const up = applyUpgrades;
  applyUpgrades = () => { up(); if (mode === 'challenge') { hitScale = save.a11y.bigHit ? 1.3 : 1; basePts = 10; comboWindow = 1.2; panDur = 6; fuseDur = 8; } };
  const begin = startRound;
  startRound = () => {
    if (mode === 'challenge') { if (!chal) chal = { seed: newSeed(), target: 0, name: '' }; chal.streams = {}; chal.plan = buildPlan(); chal.led = false; }
    begin();
    if (mode === 'challenge') potatoes = [withStream('normal', () => makePotato())];
  };
  const boss = spawnBoss; spawnBoss = t => mode === 'challenge' && state === 'play' ? withStream('boss', () => boss(t)) : boss(t);
  const drop = maybeDrop; maybeDrop = p => mode === 'challenge' ? withStream('drop', () => drop(p)) : drop(p);
  const go = ACTIONS.mode; ACTIONS.mode = d => { if (d.mode === 'challenge' && !inDemo()) chal = null; go(d); };
}
UPDATE_HOOKS.push((dt, wdt, play) => {
  if (!play || state !== 'play' || mode !== 'challenge') return;
  weatherTimer = beetleTimer = sandTimer = 1e9; // the plan decides
  const want = 1 + Math.floor(elapsed / 10) + (timeLeft <= 5 ? 2 : 0);
  if (potatoes.filter(p => p.kind === 'normal' && !p.dead).length < want) potatoes.push(withStream('normal', () => makePotato()));
  while (chal.plan.length && elapsed >= chal.plan[0].t) {
    const e = chal.plan.shift();
    if (e.kind) withStream('special', () => addKind(e.kind));
    else if (e.weather) { const w = WEATHER[e.weather]; weather = { type: e.weather, t: w.dur }; weatherTick = 1.2; shout(`${w.icon} ${TT(w.de, w.en)}!`, '#cfe8ff', false); }
    else { const v = potatoes.find(p => BEETLE_OK.has(p.kind) && !p.armored && !p.beetle && !p.dead && !p.flying); if (v) v.beetle = { t: BEETLE_T }; }
  }
  if (chal.target && !chal.led && score > chal.target) { chal.led = true; shout(TT('DU FÜHRST!', "YOU'RE IN THE LEAD!"), '#7ee07e'); }
});
{
  const hud = updateHud;
  updateHud = () => { hud(); if (mode === 'challenge' && chal && chal.target && (state === 'play' || state === 'paused')) $('score').textContent = `${score} / ${chal.target}`; };
}

// ---------- screens ----------
const rival = () => chal.name || TT('Jemand', 'Someone');
SCREENS.challenge = () => `<h1>⚔️ ${TT('Herausforderung', 'Challenge')}</h1>
  <p style="font-size:26px">${TT(`<b>${escapeHtml(rival())}</b> fordert dich heraus!`, `<b>${escapeHtml(rival())}</b> challenges you!`)}</p>
  <div class="vsscore"><div><b>${chal.target}</b><span>${TT('Punkte', 'Score')}</span></div></div>
  <p>${TT('Gleiche Kartoffeln, gleiche Reihenfolge, 40 Sekunden. Upgrades zählen nicht.', 'Same potatoes, same order, 40 seconds. Upgrades do not count.')}</p>
  <button data-act="chalGo">${TT('ANNEHMEN', 'ACCEPT')}</button>
  <button class="small" data-act="menu">🏠 ${TT('Menü', 'Menu')}</button>`;
ACTIONS.chalGo = () => startMode('challenge');
ACTIONS.chalNew = () => { chal = null; startMode('challenge'); };

const _endExtraC = endExtraModes;
endExtraModes = (info, coinsLine) => {
  if (mode !== 'challenge') return _endExtraC(info, coinsLine);
  const t = chal.target;
  info.title = !t ? TT('DEINE VORLAGE STEHT!', 'YOUR SCORE IS SET!') : score > t ? TT('GEWONNEN!', 'YOU WIN!') : score === t ? TT('UNENTSCHIEDEN!', "IT'S A TIE!") : TT('KNAPP DANEBEN!', 'SO CLOSE!');
  info.html = `<span class="vsscore"><b>${score}<span>${TT('Du', 'You')}</span></b>${t ? `<b>${t}<span>${escapeHtml(rival())}</span></b>` : ''}</span>${coinsLine}`;
  info.chal = true; announce = null;
  if (t && score > t) startFireworks();
  return true;
};
const _endScreenC = SCREENS.end;
SCREENS.end = () => {
  const h = _endScreenC();
  if (mode === 'classic' && !inDemo()) return h.replace('<div class="row">', `<button class="small" data-act="mode" data-mode="challenge">⚔️ ${TT('Freunde herausfordern', 'Challenge friends')}</button><div class="row">`);
  if (!endInfo.chal) return h;
  return `<h1>${endInfo.title}</h1><p>${endInfo.html}</p>
    <div class="row"><input type="text" id="chalName" maxlength="12" autocomplete="off" placeholder="${TT('Dein Name', 'Your name')}" value="${escapeHtml(save.name)}">
      <button data-act="chalShare" id="chalShare">🔗 ${TT('Link an Freunde schicken', 'Send link to friends')}</button></div>
    <input type="text" id="chalLink" class="linkbox hidden" readonly aria-label="Link">
    <div class="row"><button class="small" data-act="again">🔁 ${TT('Gleiche Runde nochmal', 'Same round again')}</button><button class="small" data-act="chalNew">🎲 ${TT('Neue Runde', 'New round')}</button>
      ${bestReplay ? replayBtn() : ''}<button class="small" data-act="menu">🏠 ${TT('Menü', 'Menu')}</button></div>`;
};
ACTIONS.chalShare = async () => {
  save.name = $('chalName').value.trim().slice(0, 12); persist();
  const url = challengeLink(), text = TT(`Schaffst du mehr als ${score} Punkte? 🥔🖐️`, `Can you beat ${score} points? 🥔🖐️`), b = $('chalShare');
  if (IS_TOUCH && navigator.share) { try { await navigator.share({ title: 'Kartoffel Spank Ass', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  let ok = true; try { await navigator.clipboard.writeText(text + ' ' + url); } catch (e) { ok = false; }
  const box = $('chalLink'); if (!box) return;
  box.value = url; box.classList.remove('hidden'); if (!ok) { box.focus(); box.select(); }
  if (ok) b.textContent = '✅ ' + TT('Link kopiert!', 'Link copied!');
};
{ // first card in "For two"
  const base = SCREENS.modes;
  SCREENS.modes = () => { const lk = inDemo() ? ' data-locked="1"' : ''; return base().replace('<button class="mm-mode" data-act="mode" data-mode="versus"', `<button class="mm-mode" data-act="mode" data-mode="challenge"${lk}><span>🔗</span><b>${TT('Herausforderung', 'Challenge')}</b><small>${TT('Spiel eine Runde und schick Freunden den Link', 'Play a round and send friends the link')}</small></button><button class="mm-mode" data-act="mode" data-mode="versus"`); };
}
