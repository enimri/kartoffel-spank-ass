// ================= SCREENS =================
const ov = $('ov');
let screen = null, screenStack = [];
function openScreen(name, reset = false) {
  if (reset) screenStack = [];
  else if (screen && name) screenStack.push(screen);
  screen = name; render();
}
function back() {
  screen = screenStack.pop() || null;
  if (!screen) showMenu(); else render();
}
function render() {
  if (!screen) { ov.classList.add('hidden'); return; }
  ov.classList.remove('hidden');
  ov.classList.toggle('clear', screen === 'end' && fireworksT > 0);
  ov.innerHTML = SCREENS[screen]();
  ov.scrollTop = 0;
}
const modeBtn = (m, title, sub) => `<button class="mode" data-act="mode" data-mode="${m}">${title}<small>${sub}</small></button>`;
const openBtn = (s, label) => `<button class="small" data-act="open" data-s="${s}">${label}</button>`;
const backBtn = () => `<button class="small" data-act="back">⬅ ${TT('Zurück', 'Back')}</button>`;

const portraitCache = {};
function portrait(key) {
  const ck = key + '|' + save.hat;
  if (portraitCache[ck]) return portraitCache[ck];
  const c = document.createElement('canvas'); c.width = c.height = 220;
  const prevCtx = ctx, prevRules = rules, prevState = state;
  ctx = c.getContext('2d'); ctx.scale(2, 2); rules = baseRules(); state = 'menu';
  const boss = key.startsWith('boss_');
  const p = makePotato(boss ? 'boss' : key, 55, 64);
  if (boss) p.bossType = key.slice(5);
  p.size = boss ? 34 : { fry: 22, croquette: 22, baby: 24, balloon: 24 }[key] || 30;
  if (key === 'balloon') p.y = 78;
  p.facing = 1; p.hop = 0; p.noLabel = true; p.portrait = true;
  if (key === 'ghost') p.hits = 3;
  drawPotato(p);
  ctx = prevCtx; rules = prevRules; state = prevState;
  return (portraitCache[ck] = c.toDataURL());
}

const SCREENS = {
  menu: () => {
    const mods = dailyMods();
    return `<h1>🥔 KARTOFFEL<br>SPANK ASS 🖐️</h1>
    <p>${TT('Die Kartoffel war sehr unartig. Klatsch ihr auf den stärkehaltigen Po!', 'The potato has been very naughty. Slap its starchy butt!')}</p>
    <div class="row">
      ${modeBtn('classic', TT('KLASSISCH', 'CLASSIC'), TT('40 Sekunden, maximale Punkte', '40 seconds, max points'))}
      ${modeBtn('endless', TT('ENDLOS', 'ENDLESS'), TT('3 Leben, lass keine entkommen', '3 lives, let none escape'))}
      ${modeBtn('duo', TT('2 SPIELER', '2 PLAYERS'), TT('Abwechselnd, wer klatscht mehr?', 'Take turns, who slaps more?'))}
    </div>
    <div class="row">
      <button class="mode" data-act="open" data-s="story">📖 STORY<small>${TT('Omas Rezeptbuch', "Grandma's recipe book")} · Level ${Math.min(save.story, 10)}/10</small></button>
      ${modeBtn('daily', '📅 ' + TT('TAGES-CHALLENGE', 'DAILY CHALLENGE'), mods.map(m => TT(m.de, m.en)).join(' + '))}
      ${modeBtn('rush', '👑 BOSS-RUSH', TT('3 Bosse am Stück', '3 bosses back to back'))}
      ${modeBtn('zen', '🧘 ZEN', TT('Kein Timer, keine Strafen', 'No timer, no penalties'))}
    </div>
    <div class="row">
      ${modeBtn('versus', '⚔️ VERSUS', TT('2 Hände gleichzeitig: Maus gegen Tastatur', 'Two hands at once: mouse vs keyboard'))}
      ${modeBtn('cookshow', '👨‍🍳 ' + TT('KOCHSHOW', 'COOKING SHOW'), TT('Bestellungen erfüllen, Zeit verdienen', 'Fill orders, earn time'))}
      <button class="mode" data-act="open" data-s="editor">🛠️ ${TT('LEVEL-EDITOR', 'LEVEL EDITOR')}<small>${TT('Bau dein eigenes Level', 'Build your own level')}</small></button>
    </div>
    <div class="row">
      ${openBtn('shop', '🛒 Shop')}
      ${openBtn('board', '🏆 ' + TT('Bestenliste', 'Leaderboard'))}
      ${openBtn('ach', `🏅 ${TT('Erfolge', 'Achievements')} ${Object.keys(save.ach).length}/${ACHIEVEMENTS.length}`)}
      ${openBtn('album', '📔 Album')}
      ${openBtn('help', '❓ ' + TT('Anleitung', 'How to play'))}
      ${openBtn('settings', '⚙️ ' + TT('Einstellungen', 'Settings'))}
    </div>
    <div class="coins">🪙 ${save.coins} ${TT('Taler', 'coins')}${save.prestige ? ` · ⭐ Prestige ${save.prestige}` : ''}</div>`;
  },

  help: () => {
    const items = save.lang !== 'de' ? [
      '🖐️ <b>Hit the butt</b> for points. Face = −15 and the potato gets angry. Streaks build a combo multiplier up to x8.',
      '🍟 After 3–5 slaps a potato is <b>done</b> and turns into fries: +50. 🎯 The <b>WANTED</b> potato is worth +200 extra.',
      '🔗 A slapped potato that flies into another one slaps it too: <b>chain reaction</b>!',
      '🥁 Slap <b>on the beat</b> of the polka for double points (watch the drum, bottom right).',
      '🪲 A <b>potato beetle</b> crawls onto a butt: slap it off (+30) or it eats 2 seconds.',
      '✨ Golden x3 · 🥷 Ninja x2, teleports · 🍠 Sweet potato: 3 slaps, then liftoff (x4) · 👻 Ghost x4, invisible',
      '🛡️ <b>Knight</b>: armored butt. Slap the face first. · 👫 <b>Twins</b>: one slap hits both · 🍟 <b>Mr. Fries</b> splits into 5 fries',
      '👩 <b>Mama</b> + 👶 babies (x3): slap a baby and Mama throws at you · 🟤 <b>Croquette gang</b> charges your hand · 🎈 <b>Balloon</b>: pop it before it floats away (x4)',
      "👵 <b>Grandma</b>: do NOT hit her! −50. 💣 <b>Bomb</b>: butt = everything gets slapped, anything else = −5 seconds.",
      '🥔 Red and angry potatoes <b>throw back</b>. Click a thrown potato to swat it. Get hit = stunned.',
      'Power-ups: 🍳 Frying pan · 🖐️ Double hand · ⏳ Slow-mo · 🧈 Butter. Weather: 🌧️ rain (slippery) · ⛈️ storm (lightning fries potatoes) · ❄️ snow (frozen potatoes x2)',
      '🔥 20 combo = <b>FEVER</b> (double points). 👑 Bosses: King Spud, Duke Fries, Emperor Dumpling.',
      '🪙 Every round earns coins (score ÷ 10). Shop: upgrades, hands, fields, hats, prestige. ⏸ Esc pauses.',
    ] : [
      '🖐️ <b>Po treffen</b> = Punkte. Gesicht = −15 und die Kartoffel wird sauer. Serien geben einen Combo-Multiplikator bis x8.',
      '🍟 Nach 3–5 Klatschern ist eine Kartoffel <b>durch</b> und wird zu Pommes: +50. 🎯 Die <b>GESUCHTE</b> Kartoffel bringt +200 extra.',
      '🔗 Eine geklatschte Kartoffel, die in eine andere fliegt, klatscht diese mit: <b>Kettenreaktion</b>!',
      '🥁 Klatsch <b>im Takt</b> der Polka für doppelte Punkte (die Trommel unten rechts zeigt den Takt).',
      '🪲 Ein <b>Kartoffelkäfer</b> krabbelt auf einen Po: wegklatschen (+30), sonst frisst er 2 Sekunden.',
      '✨ Gold x3 · 🥷 Ninja x2, teleportiert · 🍠 Süßkartoffel: 3 Klatscher, dann Abflug (x4) · 👻 Geist x4, unsichtbar',
      '🛡️ <b>Ritter</b>: Po gepanzert, erst ins Gesicht. · 👫 <b>Zwillinge</b>: ein Klatscher trifft beide · 🍟 <b>Mr. Pommes</b> zerfällt in 5 Pommes',
      '👩 <b>Mama</b> + 👶 Babys (x3): Klatschst du ein Baby, wirft Mama zurück · 🟤 <b>Kroketten-Bande</b> greift deine Hand an · 🎈 <b>Ballon</b>: zerplatzen, bevor er wegfliegt (x4)',
      '👵 <b>Oma</b>: NICHT hauen! −50. 💣 <b>Bombe</b>: Po = alle werden geklatscht, woanders = −5 Sekunden.',
      '🥔 Rote und wütende Kartoffeln <b>werfen zurück</b>. Wurfkartoffel anklicken = abgewehrt. Getroffen = betäubt.',
      'Power-ups: 🍳 Bratpfanne · 🖐️ Doppelhand · ⏳ Zeitlupe · 🧈 Butter. Wetter: 🌧️ Regen (rutschig) · ⛈️ Gewitter (Blitz macht Pommes) · ❄️ Schnee (gefrorene Kartoffeln x2)',
      '🔥 20er Combo = <b>FEVER</b> (doppelte Punkte). 👑 Bosse: König Knolle, Herzog Pommes, Kaiser Kloß.',
      '🪙 Jede Runde bringt Taler (Punkte ÷ 10). Shop: Upgrades, Hände, Felder, Hüte, Prestige. ⏸ Esc pausiert.',
    ];
    return `<h1>${TT('ANLEITUNG', 'HOW TO PLAY')}</h1><ul class="help">${items.map(i => `<li>${TT(i, i)}</li>`).join('')}</ul>${backBtn()}`;
  },

  shop: () => {
    let h = `<h1>SHOP</h1><div class="coins">🪙 ${save.coins} ${TT('Taler', 'coins')}</div><h2>Upgrades</h2><div class="grid">`;
    for (const u of UPGRADES) {
      const lvl = save.up[u.id], max = u.cost.length, cost = u.cost[lvl];
      h += `<div class="card"><b>${u.icon} ${TT(u.de, u.en)}</b><small>${TT(u.dDe, u.dEn)}</small><div class="lvl">${'●'.repeat(lvl)}${'○'.repeat(max - lvl)}</div>
        <button class="small" data-act="buyUp" data-id="${u.id}" ${lvl >= max || save.coins < cost ? 'disabled' : ''}>${lvl >= max ? 'MAX' : cost + ' 🪙'}</button></div>`;
    }
    const items = (list, owned, active, kind) => list.map(it => {
      const has = save[owned].includes(it.id), on = save[active] === it.id;
      const label = on ? TT('Aktiv ✔', 'Active ✔') : has ? TT('Auswählen', 'Select') : it.cost === null ? '⭐ Prestige' : it.cost + ' 🪙';
      const dis = on || (!has && (it.cost === null || save.coins < it.cost));
      return `<div class="card"><span class="big">${it.icon}</span><b>${TT(it.de, it.en)}</b>
        <button class="small" data-act="item" data-kind="${kind}" data-id="${it.id}" ${dis ? 'disabled' : ''}>${label}</button></div>`;
    }).join('');
    h += `</div><h2>${TT('Hände', 'Hands')}</h2><div class="grid">${items(HANDS, 'hands', 'hand', 'hand')}</div>`;
    h += `<h2>${TT('Felder', 'Fields')}</h2><div class="grid">${items(FIELDS, 'fields', 'field', 'field')}</div>`;
    h += `<h2>${TT('Hüte', 'Hats')}</h2><div class="grid">${items(HATS, 'hats', 'hat', 'hat')}</div>`;
    const allMax = UPGRADES.every(u => save.up[u.id] >= u.cost.length);
    h += `<h2>⭐ Prestige ${save.prestige}</h2><p>${TT(
      'Wenn alle Upgrades auf MAX sind: Setz sie zurück und bekomm dauerhaft +10% Punkte pro Prestige-Stufe und die Goldene Hand.',
      'Once every upgrade is MAX: reset them for a permanent +10% points per prestige level and the Golden Hand.')}</p>
      <button class="small" data-act="prestige" ${allMax ? '' : 'disabled'}>⭐ ${TT('Prestige-Reset', 'Prestige reset')}</button>`;
    return h + backBtn();
  },

  board: () => {
    const tab = (id, label) => `<button class="small ${boardTab === id ? 'active' : ''}" data-act="tab" data-tab="${id}">${label}</button>`;
    let body;
    if (boardTab === 'daily') {
      const days = Object.entries(save.daily).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 10);
      body = days.length ? '<table>' + days.map(([d, s], i) => `<tr class="${d === todayKey() ? 'me' : ''}"><td>${i + 1}.</td><td>${d}</td><td>${s}</td></tr>`).join('') + '</table>'
        : `<p>${TT('Noch keine Tages-Challenge gespielt.', 'No Daily Challenge played yet.')}</p>`;
    } else if (boardTab === 'rush') {
      body = `<p>${save.rushBest ? TT(`Bestzeit: <b>${save.rushBest} s</b>`, `Best time: <b>${save.rushBest} s</b>`) : TT('Noch nicht geschafft.', 'Not beaten yet.')}</p>`;
    } else if (boardTab === 'cook') body = cookBoardHtml();
    else if (boardTab === 'online') body = onlineBoardHtml();
    else body = boardHtml(save.boards[boardTab], -1);
    return `<h1>${TT('BESTENLISTE', 'LEADERBOARD')}</h1>
      <div class="row tabs">${tab('classic', TT('Klassisch', 'Classic'))}${tab('endless', TT('Endlos', 'Endless'))}${tab('daily', TT('Täglich', 'Daily'))}${tab('rush', 'Boss-Rush')}${tab('cook', TT('Kochshow', 'Cooking show'))}${typeof onlineTab === 'function' ? onlineTab(tab) : ''}</div>
      ${body}${backBtn()}`;
  },

  ach: () => `<h1>${TT('ERFOLGE', 'ACHIEVEMENTS')}</h1><p>${Object.keys(save.ach).length}/${ACHIEVEMENTS.length} · ${TT('Jeder Erfolg bringt 50 Taler', 'Each one gives 50 coins')}</p>
    <div class="grid">${ACHIEVEMENTS.map(a => `<div class="card ${save.ach[a.id] ? '' : 'locked'}"><span class="big">${save.ach[a.id] ? a.icon : '🔒'}</span>
      <b>${TT(a.de, a.en)}</b><small>${TT(a.dDe, a.dEn)}</small></div>`).join('')}</div>${backBtn()}`,

  album: () => {
    const n = ALBUM.filter(e => e.key in save.seen).length;
    return `<h1>${TT('KARTOFFEL-ALBUM', 'POTATO ALBUM')}</h1><p>${n}/${ALBUM.length} ${TT('entdeckt', 'discovered')}</p>
    <div class="grid">${ALBUM.map(e => {
      const seen = e.key in save.seen;
      return `<div class="card ${seen ? '' : 'locked'}"><img src="${portrait(e.key)}" alt="">
        <b>${seen ? e.icon + ' ' + TT(e.de, e.en) : '???'}</b>
        <small>${seen ? TT(e.dDe, e.dEn) + `<br>${TT('Geklatscht', 'Slapped')}: ${save.seen[e.key]}x` : TT('Noch nicht getroffen', 'Not met yet')}</small></div>`;
    }).join('')}</div>${backBtn()}`;
  },

  settings: () => {
    const sl = (k, label) => `<div class="slider"><span>${label}</span><input type="range" min="0" max="100" value="${Math.round(save.vol[k] * 100)}" data-vol="${k}"></div>`;
    return `<h1>${TT('EINSTELLUNGEN', 'SETTINGS')}</h1>
      ${sl('music', '🎵 ' + TT('Musik', 'Music'))}${sl('sfx', '💥 ' + TT('Effekte', 'Effects'))}${sl('voice', '🗣️ ' + TT('Stimme', 'Voice'))}
      <h2>${TT('Sprache', 'Language')}</h2>
      <div class="row tabs"><button class="small ${save.lang === 'de' ? 'active' : ''}" data-act="lang" data-lang="de">🇩🇪 Deutsch</button>
      <button class="small ${save.lang === 'en' ? 'active' : ''}" data-act="lang" data-lang="en">🇬🇧 English</button></div>
      ${state === 'paused' ? '' : `<button class="small" data-act="intro">🎬 ${TT('Intro ansehen', 'Watch intro')}</button>`}
      ${backBtn()}`;
  },

  pause: () => `<h1>PAUSE</h1>
    <button data-act="resume">▶ ${TT('WEITER', 'RESUME')}</button>
    <div class="row">
      ${mode === 'zen' ? `<button class="small" data-act="quit">🧘 ${TT('Beenden & Ergebnis', 'Finish & results')}</button>` : `<button class="small" data-act="restart">🔄 ${TT('Neustart', 'Restart')}</button>`}
      ${openBtn('settings', '⚙️ ' + TT('Einstellungen', 'Settings'))}
      <button class="small" data-act="menu">🏠 ${TT('Menü', 'Menu')}</button>
    </div>`,

  story: () => `<h1>📖 STORY</h1><p>${TT('Die Kartoffeln haben Omas Rezeptbuch geklaut. Hol es zurück!', "The potatoes stole Grandma's recipe book. Get it back!")}</p>
    <div class="grid">${STORY.map((L, i) => {
      const n = i + 1, locked = n > save.story, done = n < save.story;
      return `<div class="card ${locked ? 'locked' : ''}"><span class="big">${locked ? '🔒' : L.icon}</span><b>${n}. ${TT(L.de, L.en)}</b>
        <button class="small" data-act="level" data-n="${n}" ${locked ? 'disabled' : ''}>${done ? '✔ ' + TT('Nochmal', 'Replay') : TT('Spielen', 'Play')}</button></div>`;
    }).join('')}</div>${backBtn()}`,

  comic: () => {
    const L = STORY[storyLevel - 1];
    return `<h1>LEVEL ${storyLevel}<br>${TT(L.de, L.en)}</h1><div class="comic">${L.icon}</div>
      <p>${TT(L.xDe, L.xEn)}</p>
      <div class="goal">🎯 ${TT('Ziel', 'Goal')}: ${goalText(L.goal)} · ⏱️ ${L.time}s</div>
      <button data-act="go">${TT('LOS!', 'GO!')}</button>${backBtn()}`;
  },

  turn: () => `<h1>${TT('SPIELERWECHSEL', 'SWITCH PLAYERS')}</h1><p>${endInfo.turnText}</p>
    <button data-act="turnGo">${TT('SPIELER 2, LOS!', 'PLAYER 2, GO!')}</button>`,

  end: () => {
    const e = endInfo;
    return `<h1>${e.title}</h1><p>${e.html}</p>
      ${e.form ? `<form><input type="text" id="nameInput" maxlength="12" placeholder="${TT('Dein Name', 'Your name')}" autocomplete="off" value="${escapeHtml(save.name)}">
        <button class="small" type="submit">🏆 ${TT('Eintragen', 'Submit')}</button></form>` : ''}
      ${e.board}
      ${bestReplay ? replayBtn() : ''}
      ${e.next ? `<button data-act="next">${TT('NÄCHSTES LEVEL ▶', 'NEXT LEVEL ▶')}</button>` : ''}
      <button ${e.next ? 'class="small"' : ''} data-act="again">${e.again}</button>
      <div class="row">
        <button class="small" data-act="menu">🏠 ${TT('Menü', 'Menu')}</button>
        ${openBtn('shop', '🛒 Shop')}
        <button class="small" data-act="share" id="shareBtn">📋 ${TT('Teilen', 'Share')}</button>
      </div>`;
  },
};

const ACTIONS = {
  mode: d => startMode(d.mode),
  open: d => { if (d.s === 'board') boardTab = 'classic'; openScreen(d.s); },
  back: () => back(),
  menu: () => showMenu(),
  again: () => startMode(mode),
  next: () => { storyLevel++; screenStack = ['menu', 'story']; screen = 'comic'; render(); },
  level: d => { storyLevel = +d.n; openScreen('comic'); },
  go: () => startMode('story'),
  turnGo: () => { duoTurn = 1; startRound(); },
  tab: d => { boardTab = d.tab; render(); },
  resume: () => resumeGame(),
  restart: () => startMode(mode),
  quit: () => end(),
  intro: () => startIntro(showMenu),
  lang: d => { save.lang = d.lang; document.documentElement.lang = d.lang; persist(); updateMute(); render(); },
  buyUp: d => {
    const u = UPGRADES.find(x => x.id === d.id), cost = u.cost[save.up[u.id]];
    if (save.coins >= cost) { save.coins -= cost; save.up[u.id]++; persist(); applyUpgrades(); render(); }
  },
  item: d => {
    const map = { hand: [HANDS, 'hands'], field: [FIELDS, 'fields'], hat: [HATS, 'hats'] };
    const [list, owned] = map[d.kind], it = list.find(x => x.id === d.id);
    if (!save[owned].includes(it.id)) {
      if (it.cost === null || save.coins < it.cost) return;
      save.coins -= it.cost; save[owned].push(it.id);
    }
    save[d.kind] = it.id; persist(); render();
  },
  prestige: () => {
    const b = ov.querySelector('[data-act="prestige"]');
    if (b && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = '⚠️ ' + TT('Sicher? Nochmal klicken zum Zurücksetzen', 'Sure? Click again to reset'); return; }
    for (const k in save.up) save.up[k] = 0;
    save.prestige++;
    if (!save.hands.includes('golden')) save.hands.push('golden');
    save.hand = 'golden';
    persist(); applyUpgrades(); unlock('prestige'); render();
  },
  share: async () => {
    const text = mode === 'duo'
      ? `Kartoffel Spank Ass: P1 ${duoScores[0]} vs. P2 ${duoScores[1]}! 🥔🖐️`
      : TT(`Ich habe ${score} Punkte in Kartoffel Spank Ass erspankt! 🥔🖐️`, `I spanked ${score} points in Kartoffel Spank Ass! 🥔🖐️`);
    const b = $('shareBtn');
    try { await navigator.clipboard.writeText(text); b.textContent = '✅ ' + TT('Kopiert!', 'Copied!'); }
    catch (e) { window.prompt(TT('Zum Kopieren:', 'Copy this:'), text); }
    setTimeout(() => { if (b.isConnected) b.textContent = '📋 ' + TT('Teilen', 'Share'); }, 1500);
  },
};
ov.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const fn = ACTIONS[b.dataset.act];
  if (fn) fn(b.dataset);
});
ov.addEventListener('submit', e => {
  e.preventDefault();
  if (!$('nameInput')) return;
  const name = ($('nameInput').value || '').trim().slice(0, 12) || 'Anonym';
  save.name = name;
  const board = save.boards[mode], entry = { name, score };
  board.push(entry); board.sort((a, b) => b.score - a.score); board.length = Math.min(board.length, 10);
  persist();
  endInfo.form = false; endInfo.board = boardHtml(board, board.indexOf(entry));
  render();
});
ov.addEventListener('input', e => {
  const k = e.target.dataset.vol; if (!k) return;
  save.vol[k] = e.target.value / 100; applyVolumes(); persist();
});
function updateMute() { $('mute').textContent = (save.music ? '🔊 ' : '🔇 ') + TT('Musik', 'Music'); }
$('mute').onclick = () => { save.music = !save.music; persist(); applyVolumes(); updateMute(); };
$('pauseBtn').onclick = () => pauseGame();
updateMute();
document.documentElement.lang = save.lang;
addEventListener('keydown', e => {
  if (e.key !== 'Escape' && e.key !== 'p' && e.key !== 'P') return;
  if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
  if (state === 'play') pauseGame();
  else if (state === 'paused' && screen === 'pause') resumeGame();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
