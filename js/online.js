// ================= ONLINE: shared leaderboard (when published as a Claude artifact) + offline app (PWA) =================
// Locally (file:// or your own web server) window.claude does not exist, so the online tab simply stays hidden.
let online = { db: null, user: null, me: null, rows: null, err: null };
let onlineNames = {}, onlineMode = 'classic';

(async () => {
  try {
    if (!window.claude || typeof window.claude.use !== 'function') return;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return;
    const me = await user.id();
    Object.assign(online, { db, user, me });
    const timer = setTimeout(() => { if (!online.rows) { online.err = 'timeout'; rerenderOnline(); } }, 10000);
    db.collection('scores').onSnapshot(snap => {
      clearTimeout(timer);
      online.rows = snap.docs.filter(d => d.exists).map(d => Object.assign({ id: d.id }, d.data()));
      online.err = null;
      resolveOnlineNames();
      rerenderOnline();
    }, e => { clearTimeout(timer); online.err = (e && e.code) || 'error'; rerenderOnline(); });
  } catch (e) { /* no online features in this view */ }
})();

async function resolveOnlineNames() {
  if (!online.user || !online.rows) return;
  try {
    const ps = await online.user.profiles(online.rows.map(r => r.id));
    onlineNames = {};
    for (const id in ps) onlineNames[id] = (ps[id] && ps[id].name) || '';
    rerenderOnline();
  } catch (e) {}
}
function rerenderOnline() { if (screen === 'board' && boardTab === 'online') render(); }
function onlineTab(tab) { return online.db ? tab('online', '🌐 Online') : ''; }
function onlineKey(m) { return m === 'daily' ? 'daily_' + todayKey() : m; }

function onlineBoardHtml() {
  if (!online.rows) return `<p>${online.err ? TT('Online-Bestenliste gerade nicht erreichbar.', 'Online leaderboard unavailable right now.') : TT('Lade...', 'Loading...')}</p>`;
  const sub = (m, label) => `<button class="small ${onlineMode === m ? 'active' : ''}" data-act="onlineMode" data-m="${m}">${label}</button>`;
  const key = onlineKey(onlineMode);
  const rows = online.rows.filter(r => typeof r[key] === 'number').sort((a, b) => b[key] - a[key]).slice(0, 20);
  const table = rows.length ? '<table>' + rows.map((r, i) =>
    `<tr class="${r.id === online.me ? 'me' : ''}"><td>${i + 1}.</td><td>${escapeHtml(onlineNames[r.id] || TT('Jemand', 'Someone'))}</td><td>${r[key]}</td></tr>`).join('') + '</table>'
    : `<p>${TT('Noch keine Online-Einträge.', 'No online entries yet.')}</p>`;
  return `<div class="row tabs">${sub('classic', TT('Klassisch', 'Classic'))}${sub('endless', TT('Endlos', 'Endless'))}${sub('daily', TT('Heute', 'Today'))}</div>${table}
    <p style="font-size:14px">${TT('Deine beste Runde wird automatisch eingetragen.', 'Your best run is submitted automatically.')}</p>`;
}
ACTIONS.onlineMode = d => { onlineMode = d.m; render(); };

async function submitOnline(key, value) {
  if (!online.db || !online.me || !(value > 0)) return;
  const mine = online.rows && online.rows.find(r => r.id === online.me);
  if (mine && typeof mine[key] === 'number' && mine[key] >= value) return;
  try {
    const ref = online.db.doc('scores/' + online.me);
    if (mine) await ref.update({ [key]: value }); else await ref.set({ [key]: value });
    toast('🌐 ' + TT('Online-Bestenliste aktualisiert!', 'Online leaderboard updated!'));
  } catch (e) { /* read-only viewers cannot submit; the local board still works */ }
}
// Submit after every classic, endless or daily round.
const _localEnd = end;
end = function (win) {
  const was = state, m = mode, s = score;
  _localEnd(win);
  if ((was === 'play' || was === 'paused') && state === 'over' && ['classic', 'endless', 'daily'].includes(m)) submitOnline(onlineKey(m), s);
};

// ---------- offline app: register the service worker when served over http(s) ----------
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && window.top === window && location.port !== '8124') { // 8124 = tools/devserver.py
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
