// ================= MAIN MENU: one clear start, extras grouped, the 3D field stays visible =================
const inDemo = () => typeof IS_DEMO !== 'undefined' && IS_DEMO;
const modeLocked = m => (inDemo() && !DEMO_MODES.includes(m)) || (m === 'rush2' && !save.ach.rush);

SCREENS.menu = () => {
  const ev = EVENT && EVENT_INFO[EVENT], best = save.boards.classic[0], lvl = Math.min(save.story, 10);
  const lock = m => modeLocked(m) ? ' data-locked="1"' : '';
  const icon = (act, ic, label, badge = '') => `<button class="mm-icon" ${act} aria-label="${label}"><span>${ic}${badge ? `<i>${badge}</i>` : ''}</span>${label}</button>`;
  return `<div class="mm">
    <div class="mm-top"><span>${ev ? `${ev.icon} ${TT(ev.de, ev.en)}` : inDemo() ? `🎟️ DEMO · ${TT('Klassisch und Story-Level 1–3 spielbar', 'Classic and story levels 1–3 playable')}` : ''}</span>
      <b>🪙 ${save.coins}${save.prestige ? ` · ⭐ ${save.prestige}` : ''}</b></div>
    <div class="mm-main">
      <h1>KARTOFFEL <br>SPANK ASS</h1>
      <button class="mm-play" data-act="mode" data-mode="classic">▶ ${TT('SPIELEN', 'PLAY')}
        <small>${TT('Klassisch', 'Classic')} · ${TT('40 Sekunden, maximale Punkte', '40 seconds, max points')}${best ? ` · 🏆 ${best.score}` : ''}</small></button>
      <div class="mm-two">
        <button class="mm-card" data-act="open" data-s="story">📖 STORY<small>Level ${lvl}/10</small><u style="--p:${(Math.min(save.story, 11) - 1) * 10}%"></u></button>
        <button class="mm-card" data-act="mode" data-mode="daily"${lock('daily')}>📅 ${TT('Täglich', 'Daily')}<small>${dailyMods().map(m => TT(m.de, m.en)).join(' + ')}</small></button>
      </div>
      <div class="mm-links"><button class="mm-more" data-act="open" data-s="modes">${TT('Mehr Modi', 'More modes')} ›</button><button class="mm-more" data-act="open" data-s="feedback">💬 Feedback</button></div>
      ${inDemo() ? `<button class="mm-more" data-act="wishlist">⭐ ${TT('Vollversion auf die Wunschliste', 'Wishlist the full game')}</button>` : ''}
    </div>
    <div class="mm-bar">
      ${icon('data-act="open" data-s="shop"', '🛒', 'Shop')}
      ${icon('data-act="open" data-s="board"', '🏆', TT('Bestenliste', 'Leaderboard'))}
      ${icon('data-act="open" data-s="ach"', '🏅', TT('Erfolge', 'Achievements'), `${Object.keys(save.ach).length}/${ACHIEVEMENTS.length}`)}
      ${icon('data-act="open" data-s="album"', '📔', 'Album')}
      ${icon('data-act="open" data-s="help"', '❓', TT('Anleitung', 'How to play'))}
      ${icon('data-act="open" data-s="settings"', '⚙️', TT('Einstellungen', 'Settings'))}
      ${icon('data-act="toggleMusic"', save.music ? '🔊' : '🔇', TT('Musik', 'Music'))}
      ${window.desktop ? icon('data-act="quitApp"', '🚪', TT('Beenden', 'Quit')) : ''}
    </div>
  </div>`;
};

SCREENS.modes = () => {
  const card = (m, ic, title, sub, act = `data-act="mode" data-mode="${m}"`) => {
    const rush = m === 'rush2' && !save.ach.rush, lk = modeLocked(m) || (m === 'editor' && inDemo());
    return `<button class="mm-mode" ${act}${lk ? ' data-locked="1"' : ''}${rush && !inDemo() ? ' disabled' : ''}><span>${ic}</span><b>${title}</b><small>${rush ? TT('Erst Boss-Rush gewinnen', 'Win Boss Rush first') : sub}</small></button>`;
  };
  const group = (title, ...cards) => `<section><h2>${title}</h2><div>${cards.join('')}</div></section>`;
  return `<h1>${TT('Mehr Modi', 'More modes')}</h1><div class="mm-groups">
    ${group(TT('Alleine', 'Solo'),
      card('endless', '♾️', TT('Endlos', 'Endless'), TT('3 Leben, lass keine entkommen', '3 lives, let none escape')),
      card('zen', '🧘', 'Zen', TT('Kein Timer, keine Strafen', 'No timer, no penalties')),
      card('cookshow', '👨‍🍳', TT('Kochshow', 'Cooking show'), TT('Bestellungen erfüllen, Zeit verdienen', 'Fill orders, earn time')))}
    ${group(TT('Bosse', 'Bosses'),
      card('rush', '👑', 'Boss-Rush', TT('3 Bosse am Stück', '3 bosses back to back')),
      card('rush2', '🧀', 'Boss-Rush II', TT('Gräfin Gratin & Fürst Rösti', 'Countess Gratin & Prince Rösti')))}
    ${group(TT('Zu zweit', 'For two'),
      card('versus', '⚔️', 'Versus', TT('2 Hände gleichzeitig: Maus gegen Tastatur', 'Two hands at once: mouse vs keyboard')),
      card('duo', '🤝', TT('Duell', 'Duel'), TT('Abwechselnd, wer klatscht mehr?', 'Take turns, who slaps more?')))}
    ${group(TT('Bauen & Lernen', 'Build & learn'),
      card('editor', '🛠️', TT('Level-Editor', 'Level editor'), TT('Bau dein eigenes Level', 'Build your own level'), 'data-act="open" data-s="editor"'),
      card('tutorial', '🎓', 'Tutorial', TT('Die Grundlagen in 2 Minuten', 'The basics in 2 minutes'), 'data-act="tutorial"'))}
  </div>${backBtn()}`;
};
ACTIONS.toggleMusic = () => { $('mute').click(); render(); };

// lets the stylesheet know which screen is open
const _renderM = render;
render = () => { document.body.dataset.screen = screen || ''; _renderM(); };

// a small crowd strolls behind the menu, and you may already slap it
const _showMenuM = showMenu;
showMenu = () => {
  _showMenuM();
  announce = null; popups = []; // nothing from the last round floats behind the menu
  const wide = innerWidth > 760;
  potatoes = (wide ? ['normal', 'golden', 'ninja', 'sweet', 'knight', 'normal'] : ['normal', 'golden', 'sweet']).map((k, i) => {
    const p = makePotato(k, W * (wide ? .52 + (i % 3) * .19 : .2 + i * .3), H * (wide ? .32 + (i % 2) * .4 : .34));
    if (!wide) p.size = Math.min(p.size, 70);
    return Object.assign(p, { life: Infinity, noLabel: true, armored: false });
  });
};
UPDATE_HOOKS.push(() => { // keep the crowd where the menu leaves room for it
  if (state !== 'menu') return;
  for (const p of potatoes) if (p.target) { if (innerWidth > 760) p.target.x = Math.max(p.target.x, W * .46); else p.target.y = clamp(p.target.y, H * .31, H * .35); }
});
const _slapM = slap;
slap = () => {
  if (state !== 'menu') return _slapM();
  mouse.down = 1;
  const p = [...potatoes].reverse().find(q => zoneAt(q, mouse.x, mouse.y, 1.2));
  if (!p) return whoosh();
  p.wobbleV += 28; p.squash = 1; p.flee = 1.4; p.redness = Math.min(1, p.redness + .25); p.vx += p.facing * 380; p.target = null;
  slapSound(2); yelp(350 + Math.random() * 300); hitFx(mouse.x, mouse.y); startRag(p);
  popups.push({ x: mouse.x, y: mouse.y - 30, text: pick(OUCH[save.lang]), t: 1, big: true });
};
