// ================= ROUND FLOW =================
function startRound() {
  rules = makeRules(mode);
  applyUpgrades();
  score = 0; combo = 0; comboTimer = 0; timeLeft = rules.time; elapsed = 0; lives = rules.lives;
  particles = []; popups = []; pickups = []; projectiles = []; piles = []; bolts = [];
  announce = null; lastAnnounced = 0; feverTime = 0; feverAt = 0; stun = 0; chainCount = 0; flash = 0;
  power = { pan: 0, double: 0, slow: 0, butter: 0 };
  nextBossAt = rules.bossAt === null ? Infinity : rules.bossAt;
  rushIndex = 0; rushNextAt = 2; specialTimer = 3; finalShouted = false;
  weather = null; weatherTimer = rules.weatherForce ? 2 : 14 + Math.random() * 6; weatherCycle = 0;
  beetleTimer = 8 / rules.beetleRate; wantedTimer = 4;
  roundStats = { cooked: 0, cookedKind: {}, babies: 0, bossKills: 0, rhythm: 0, omaSeen: false, omaHit: false };
  state = 'play';
  potatoes = [makePotato()];
  resetExtras();
  openScreen(null, true);
  audio(); nextNote = 0; musicStep = 0; beatTimes = [];
  if (mode === 'duo') shout(TT(`SPIELER ${duoTurn + 1}, LOS!`, `PLAYER ${duoTurn + 1}, GO!`));
  if (mode === 'story') shout(TT(`LEVEL ${storyLevel}: ${STORY[storyLevel - 1].de}`, `LEVEL ${storyLevel}: ${STORY[storyLevel - 1].en}`));
  if (mode === 'daily') shout(TT('TAGES-CHALLENGE!', 'DAILY CHALLENGE!'));
}
function startMode(m) { mode = m; duoTurn = 0; duoScores = [0, 0]; startRound(); }

function showMenu() {
  state = 'menu'; rules = baseRules();
  potatoes = [makePotato()]; projectiles = []; pickups = []; piles = []; weather = null;
  resetExtras();
  openScreen('menu', true);
}

function pauseGame() { if (state !== 'play') return; state = 'paused'; openScreen('pause', true); }
function resumeGame() { state = 'play'; openScreen(null, true); nextNote = 0; beatTimes = []; }

function rating(s) {
  return s < 100 ? TT('Die Kartoffel lacht dich aus.', 'The potato laughs at you.')
    : s < 400 ? TT('Die Kartoffel ist leicht gerötet.', 'The potato is slightly pink.')
    : s < 900 ? TT('Das wird Kartoffelbrei.', 'That is going to be mash.')
    : s < 2000 ? TT('Pommes-Level erreicht. Respekt.', 'Fries level reached. Respect.')
    : TT('Du bist der Knollen-Kaiser.', 'You are the Spud Emperor.');
}
function goalProgress() {
  const g = rules.goal; if (!g) return null;
  if (g.type === 'score') return [score, g.n];
  if (g.type === 'cook') return [roundStats.cooked, g.n];
  if (g.type === 'cookKind') return [roundStats.cookedKind[g.kind] || 0, g.n];
  if (g.type === 'babies') return [roundStats.babies, g.n];
  if (g.type === 'boss') return [roundStats.bossKills, g.n];
}
function goalText(g) {
  if (g.type === 'score') return TT(`${g.n} Punkte`, `${g.n} points`);
  if (g.type === 'cook') return TT(`${g.n} Kartoffeln zu Pommes`, `${g.n} potatoes into fries`);
  if (g.type === 'cookKind') {
    const a = ALBUM.find(e => e.key === g.kind);
    return TT(`${g.n}x ${a.de} zu Pommes`, `${g.n}x ${a.en} into fries`);
  }
  if (g.type === 'babies') return TT(`${g.n} Babys klatschen`, `Slap ${g.n} babies`);
  if (g.type === 'boss') return TT('König Knolle besiegen', 'Defeat King Spud');
}
function startFireworks() { fireworksT = 5; }

function end(win = false) {
  if (state !== 'play' && state !== 'paused') return;
  state = 'over';
  replayOnEnd();
  const earned = Math.floor(score / 10);
  save.coins += earned;
  if (mode === 'classic' && score >= 2000) unlock('score2000');
  if (timed() && roundStats.omaSeen && !roundStats.omaHit) unlock('omaFriend');
  if (mode === 'zen' && elapsed >= 180) unlock('zen');
  if (ALBUM.every(e => e.key in save.seen)) unlock('album');
  persist();
  const coinsLine = `+${earned} 🪙 ${TT('Taler', 'coins')} (${TT('jetzt', 'now')} ${save.coins})`;
  const info = { title: '', html: '', form: false, board: '', next: false, again: TT('NOCHMAL!', 'AGAIN!') };

  if (endExtraModes(info, coinsLine)) { endInfo = info; openScreen('end', true); return; }
  if (mode === 'duo') {
    duoScores[duoTurn] = score;
    if (duoTurn === 0) {
      endInfo = { turnText: TT(`Spieler 1 hat <b>${score}</b> Punkte erspankt! (+${earned} 🪙)<br>Gib die Maus weiter. Jetzt ist <b>Spieler 2</b> dran.`,
        `Player 1 scored <b>${score}</b> points! (+${earned} 🪙)<br>Pass the mouse. Now it's <b>Player 2</b>'s turn.`) };
      openScreen('turn', true); return;
    }
    const [a, b] = duoScores;
    info.title = a === b ? TT('UNENTSCHIEDEN!', "IT'S A TIE!") : TT(`SPIELER ${a > b ? 1 : 2} GEWINNT!`, `PLAYER ${a > b ? 1 : 2} WINS!`);
    info.html = TT(`Spieler 1: <b>${a}</b> · Spieler 2: <b>${b}</b><br>`, `Player 1: <b>${a}</b> · Player 2: <b>${b}</b><br>`) +
      (a === b ? TT('Beide Kartoffeln gleich rot.', 'Both potatoes equally red.')
        : TT(`Spieler ${a > b ? 2 : 1} muss jetzt die Kartoffeln schälen.`, `Player ${a > b ? 2 : 1} has to peel the potatoes now.`)) + '<br>' + coinsLine;
  } else if (mode === 'story') {
    const L = STORY[storyLevel - 1];
    if (win) {
      save.story = Math.max(save.story, storyLevel + 1); persist();
      info.title = TT('GESCHAFFT!', 'LEVEL CLEAR!');
      info.html = `<div class="comic">${L.icon}</div>${TT(L.oDe, L.oEn)}<br>${coinsLine}`;
      if (storyLevel < STORY.length) info.next = true;
      else { unlock('story'); startFireworks(); info.title = TT('REZEPT GERETTET!', 'RECIPE RESCUED!'); }
    } else {
      info.title = TT('NICHT GESCHAFFT!', 'NOT QUITE!');
      const gp = goalProgress();
      info.html = TT(`Ziel: ${goalText(L.goal)} (${gp[0]}/${gp[1]})`, `Goal: ${goalText(L.goal)} (${gp[0]}/${gp[1]})`) + '<br>' + coinsLine;
      info.again = TT('NOCHMAL VERSUCHEN', 'TRY AGAIN');
    }
  } else if (mode === 'rush' || mode === 'rush2') {
    if (win) {
      const t = Math.floor(elapsed);
      const best = !save.rushBest || t < save.rushBest;
      if (best) { save.rushBest = t; startFireworks(); }
      persist(); unlock('rush');
      info.title = TT('ALLE BOSSE BESIEGT!', 'ALL BOSSES DEFEATED!');
      info.html = TT(`Zeit: <b>${t} s</b>${best ? ' 🏆 Bestzeit!' : ` (Bestzeit ${save.rushBest} s)`}<br>Punkte: ${score}<br>`,
        `Time: <b>${t} s</b>${best ? ' 🏆 Best time!' : ` (best ${save.rushBest} s)`}<br>Score: ${score}<br>`) + coinsLine;
    } else {
      info.title = 'K.O.!';
      info.html = TT(`Du hast ${rushIndex} von 3 Bossen besiegt.<br>`, `You defeated ${rushIndex} of 3 bosses.<br>`) + coinsLine;
    }
  } else if (mode === 'zen') {
    info.title = TT('NAMASTE', 'NAMASTE');
    info.html = TT(`Du hast in Ruhe <b>${score}</b> Punkte erklatscht, in ${Math.floor(elapsed)} Sekunden.<br>`,
      `You calmly slapped <b>${score}</b> points in ${Math.floor(elapsed)} seconds.<br>`) + coinsLine;
  } else if (mode === 'daily') {
    const key = todayKey(), prev = save.daily[key] || 0;
    if (score > prev) { save.daily[key] = score; if (prev) startFireworks(); }
    persist(); unlock('daily');
    info.title = TT('TAGES-CHALLENGE', 'DAILY CHALLENGE');
    info.html = TT(`<b>${score}</b> Punkte! Heutige Bestleistung: ${save.daily[key]}<br>`, `<b>${score}</b> points! Today's best: ${save.daily[key]}<br>`) +
      `${rating(score)}<br>${coinsLine}`;
  } else {
    info.title = mode === 'endless' ? TT('ALLE ENTKOMMEN!', 'THEY GOT AWAY!') : TT('ZEIT VORBEI!', "TIME'S UP!");
    info.html = TT(`Du hast <b>${score}</b> Punkte erspankt!`, `You spanked <b>${score}</b> points!`) +
      (mode === 'endless' ? TT(` Überlebt: <b>${Math.floor(elapsed)} s</b>`, ` Survived: <b>${Math.floor(elapsed)} s</b>`) : '') +
      `<br>${rating(score)}<br>${coinsLine}`;
    const board = save.boards[mode];
    if (score > 0 && (!board.length || score > board[0].score)) {
      startFireworks();
      info.html += '<br>🎆 ' + TT('NEUER REKORD!', 'NEW RECORD!') + ' 🎆';
    }
    if (score > 0 && (board.length < 10 || score > board[board.length - 1].score)) {
      info.form = true;
      info.html += '<br>🏆 ' + TT('Du kommst in die Bestenliste!', 'You made the leaderboard!');
    } else info.board = boardHtml(board, -1);
  }
  endInfo = info;
  openScreen('end', true);
}

function boardHtml(list, me) {
  if (!list.length) return `<p>${TT('Noch keine Einträge. Los, klatschen!', 'No entries yet. Go slap!')}</p>`;
  return '<table>' + list.map((e, i) =>
    `<tr class="${i === me ? 'me' : ''}"><td>${i + 1}.</td><td>${escapeHtml(e.name)}</td><td>${e.score}</td></tr>`).join('') + '</table>';
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
