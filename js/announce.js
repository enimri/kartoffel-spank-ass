// ================= ANNOUNCER / TOASTS =================
function speak(text) {
  try {
    if (!window.speechSynthesis || save.vol.voice <= 0) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[!?]|\p{Extended_Pictographic}/gu, ''));
    u.lang = (typeof LANGS !== 'undefined' && LANGS[save.lang] ? LANGS[save.lang][2] : save.lang === 'en' ? 'en-US' : 'de-DE'); u.rate = 1.1; u.pitch = 1.3; u.volume = save.vol.voice;
    speechSynthesis.speak(u);
  } catch (e) {}
}
let announce = null;
function shout(text, color = '#ffd966', force = true) {
  if (!force && announce && announce.t > 1.2) return;
  announce = { text, color, t: 1.6 };
  speak(text);
}
function toast(text) {
  const d = document.createElement('div');
  d.className = 'toast'; d.textContent = text;
  $('toasts').appendChild(d);
  setTimeout(() => d.remove(), 3300);
}
function unlock(id) {
  if (save.ach[id]) return;
  const a = ACHIEVEMENTS.find(x => x.id === id); if (!a) return;
  save.ach[id] = true; save.coins += 50; persist();
  toast(`🏅 ${TT('Erfolg', 'Achievement')}: ${a.icon} ${TT(a.de, a.en)} (+50 🪙)`);
}
