// ================= STEAM BUILD: achievements, error log, demo version =================
const DESK = window.desktop ? window.desktop.info : null;
const IS_DEMO = !!(DESK && DESK.demo);

// ---------- Steam achievements: API name = ACH_ + id in capitals (see steam/achievements.csv) ----------
if (window.desktop && DESK.steam) {
  const _unlock = unlock;
  unlock = id => { _unlock(id); if (save.ach[id]) window.desktop.achievement('ACH_' + id.toUpperCase()); };
  for (const id in save.ach) window.desktop.achievement('ACH_' + id.toUpperCase()); // sync older unlocks
}

// ---------- crash / error log ----------
if (window.desktop) {
  addEventListener('error', e => window.desktop.logError(`${e.message} @ ${e.filename}:${e.lineno}:${e.colno} ${e.error && e.error.stack || ''}`));
  addEventListener('unhandledrejection', e => window.desktop.logError('unhandled rejection: ' + (e.reason && e.reason.stack || e.reason)));
}

// ---------- demo version ----------
const DEMO_MODES = ['classic', 'story', 'tutorial'];
const DEMO_STORY = 3;
if (IS_DEMO) {
  const st = document.createElement('style');
  st.textContent = `[data-locked]{opacity:.55} [data-locked]::after{content:" 🔒"}
    .demo-banner{background:#3b2a14;color:#ffe27a;border:3px solid #ffd966;border-radius:12px;padding:8px 16px;font-size:18px}`;
  document.head.appendChild(st);

  const baseMenu = SCREENS.menu;
  SCREENS.menu = () => {
    let h = baseMenu();
    for (const m of ['endless', 'duo', 'daily', 'rush', 'rush2', 'zen', 'versus', 'cookshow'])
      h = h.replace(`data-mode="${m}"`, `data-mode="${m}" data-locked="1"`);
    h = h.replace('data-s="editor"', 'data-s="editor" data-locked="1"');
    return `<div class="demo-banner">🎟️ DEMO · ${TT('Klassisch und Story-Level 1–3 spielbar', 'Classic and story levels 1–3 playable')}</div>` + h
      + `<button class="small" data-act="wishlist">⭐ ${TT('Vollversion auf die Wunschliste', 'Wishlist the full game')}</button>`;
  };
  const baseMode = ACTIONS.mode;
  ACTIONS.mode = d => DEMO_MODES.includes(d.mode) ? baseMode(d) : openScreen('wishlist');
  const baseOpen = ACTIONS.open;
  ACTIONS.open = d => d.s === 'editor' ? openScreen('wishlist') : baseOpen(d);
  const baseStory = SCREENS.story;
  SCREENS.story = () => {
    const s = save.story; save.story = Math.min(s, DEMO_STORY);
    try { return baseStory() + `<p>${TT('Level 4–10 gibt es in der Vollversion.', 'Levels 4–10 are in the full game.')}</p>`; } finally { save.story = s; }
  };
  const baseNext = ACTIONS.next;
  ACTIONS.next = d => storyLevel >= DEMO_STORY ? openScreen('wishlist') : baseNext(d);
  const baseEnd = SCREENS.end;
  SCREENS.end = () => baseEnd() + `<button class="small" data-act="wishlist">⭐ ${TT('Gefällt dir die Demo? Auf die Wunschliste!', 'Enjoying the demo? Wishlist it!')}</button>`;
}
SCREENS.wishlist = () => `<h1>${TT('VOLLVERSION', 'FULL GAME')}</h1>
  <p>${TT('Die Vollversion hat noch viel mehr:', 'The full game has much more:')}</p>
  <ul class="help">
    <li>📖 ${TT('Alle 10 Story-Level bis zum Kampf gegen König Knolle', 'All 10 story levels up to the fight against King Spud')}</li>
    <li>♾️ ${TT('Endlos, Tages-Challenge, Zen, Kochshow und zwei Boss-Rushs', 'Endless, Daily Challenge, Zen, Cooking Show and two Boss Rushes')}</li>
    <li>⚔️ ${TT('Versus zu zweit und der Level-Editor', 'Two-player versus and the level editor')}</li>
    <li>🕯️ ${TT('Der Kartoffelkeller mit Spinnen und Laterne', 'The potato cellar with spiders and a lantern')}</li>
  </ul>
  <button data-act="openStore">⭐ ${TT('Auf Steam ansehen', 'View on Steam')}</button>
  ${backBtn()}`;
ACTIONS.wishlist = () => openScreen('wishlist');
ACTIONS.openStore = () => { if (window.desktop) window.desktop.openStore(); };
