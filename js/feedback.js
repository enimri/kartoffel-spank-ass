// ================= FEEDBACK: three questions for testers =================
// Nothing is sent from here. The tester sees the whole message and shares or copies it themselves.
const GAME_VERSION = '1.3.1'; // tools/build_web.py checks this against package.json
const fb = { text: '', again: '', smooth: '' };

// frame times while playing, so "it stutters" comes with a number
const perf = { last: 0, n: 0, ms: 0, slow: 0 };
UPDATE_HOOKS.push((dt, wdt, play) => {
  const t = performance.now(), d = t - perf.last; perf.last = t;
  if (!play || d <= 0 || d > 1000) return;
  perf.n++; perf.ms += d; if (d > 34) perf.slow++;
});
function deviceInfo() {
  const ua = navigator.userAgent, v = (re, name) => { const m = ua.match(re); return m && `${name} ${m[1].replace(/_/g, '.')}`; };
  const os = v(/Android (\d+)/, 'Android') || v(/(?:iPhone OS|CPU OS) (\d+[_\d]*)/, 'iOS') || (/Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '?');
  const browser = window.desktop ? 'App' : v(/Edg\/(\d+)/, 'Edge') || v(/SamsungBrowser\/(\d+)/, 'Samsung') || v(/Firefox\/(\d+)/, 'Firefox') || v(/FxiOS\/(\d+)/, 'Firefox') || v(/Chrome\/(\d+)/, 'Chrome') || v(/CriOS\/(\d+)/, 'Chrome') || v(/Version\/(\d+).*Safari/, 'Safari') || '?';
  const model = (ua.match(/Android [^;)]*; ([^;)]+)/) || [])[1];
  return [`v${GAME_VERSION}`, os + (model && model.length > 1 ? ` (${model.trim().slice(0, 30)})` : ''), browser, `${innerWidth}×${innerHeight}`,
    save.gfx.r3d && G3.ok ? `3D ${Math.round(G3.scale * 100)}%` : G3.ok === false ? '3D –' : '2D',
    perf.n > 60 ? `${Math.round(1000 * perf.n / perf.ms)} fps, ${Math.round(perf.slow / perf.n * 100)}% ${TT('Ruckler', 'stutter')}` : ''].filter(Boolean).join(' · ');
}
const FB_OPT = { again: [['yes', 'Ja', 'Yes'], ['maybe', 'Vielleicht', 'Maybe'], ['no', 'Nein', 'No']], smooth: [['yes', 'Flüssig', 'Smooth'], ['some', 'Etwas ruckelig', 'A bit choppy'], ['no', 'Stark ruckelig', 'Very choppy']] };
const fbLabel = k => { const o = FB_OPT[k].find(x => x[0] === fb[k]); return o ? TT(o[1], o[2]) : '–'; };
function feedbackText() {
  return ['🥔 Kartoffel Spank Ass – Feedback',
    `1. ${TT('Was hat genervt oder war unklar?', 'What was annoying or confusing?')}\n${fb.text.trim() || '–'}`,
    `2. ${TT('Nochmal spielen?', 'Play another round?')} ${fbLabel('again')}`,
    `3. ${TT('Lief es flüssig?', 'Did it run smoothly?')} ${fbLabel('smooth')}`,
    `(${deviceInfo()})`].join('\n');
}
SCREENS.feedback = () => {
  const opts = k => `<div class="row tabs">${FB_OPT[k].map(([v, de, en]) => `<button class="small ${fb[k] === v ? 'active' : ''}" aria-pressed="${fb[k] === v}" data-act="fbPick" data-k="${k}" data-v="${v}">${TT(de, en)}</button>`).join('')}</div>`;
  return `<h1>💬 Feedback</h1>
    <div class="fb"><label for="fbText">1. ${TT('Was hat genervt oder war unklar?', 'What was annoying or confusing?')}</label>
      <textarea id="fbText" rows="4" maxlength="1500">${escapeHtml(fb.text)}</textarea>
      <b>2. ${TT('Nochmal spielen?', 'Play another round?')}</b>${opts('again')}
      <b>3. ${TT('Lief es flüssig?', 'Did it run smoothly?')}</b>${opts('smooth')}
      <small>${TT('Das wird angehängt, damit Fehler leichter zu finden sind:', 'This is added so bugs are easier to find:')}<br>${escapeHtml(deviceInfo())}</small></div>
    <button data-act="fbSend" id="fbSend">${IS_TOUCH && navigator.share ? '📤 ' + TT('Teilen', 'Share') : '📋 ' + TT('Kopieren', 'Copy')}</button>
    <p id="fbHint" class="hidden"></p><textarea id="fbOut" rows="7" readonly class="hidden" aria-label="Feedback"></textarea>${backBtn()}`;
};
ov.addEventListener('input', e => { if (e.target.id === 'fbText') fb.text = e.target.value; });
ACTIONS.fbPick = d => {
  fb[d.k] = fb[d.k] === d.v ? '' : d.v;
  for (const b of ov.querySelectorAll(`[data-k="${d.k}"]`)) { const on = b.dataset.v === fb[d.k]; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); }
};
ACTIONS.fbSend = async () => {
  const text = feedbackText(), hint = m => { const h = $('fbHint'); if (h) { h.textContent = m; h.classList.remove('hidden'); } };
  if (IS_TOUCH && navigator.share) { try { await navigator.share({ text }); hint(TT('Danke! 🥔', 'Thank you! 🥔')); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); hint(TT('Kopiert! Füge es jetzt in den Chat mit der Person ein, die dir das Spiel geschickt hat.', 'Copied! Now paste it into the chat with the person who sent you the game.')); }
  catch (e) { const o = $('fbOut'); if (!o) return; o.value = text; o.classList.remove('hidden'); o.focus(); o.select(); hint(TT('Kopiere diesen Text und schick ihn weiter:', 'Copy this text and send it on:')); }
};
const fbBtn = () => `<button class="small" data-act="open" data-s="feedback">💬 Feedback</button>`;
{ const e = SCREENS.end; SCREENS.end = () => e().replace('<button class="small" data-act="menu">', fbBtn() + '<button class="small" data-act="menu">'); }
