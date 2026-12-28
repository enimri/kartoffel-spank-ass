// ================= AUDIO =================
let ac, busMusic, busSfx;
function audio() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    busMusic = ac.createGain(); busSfx = ac.createGain();
    busMusic.connect(ac.destination); busSfx.connect(ac.destination);
    applyVolumes();
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function applyVolumes() {
  if (!ac) return;
  busMusic.gain.value = save.music ? save.vol.music : 0;
  busSfx.gain.value = save.vol.sfx;
}
function note(type, f, t, d, peak, lp, slideTo, bus) {
  const a = audio();
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  let node = o.connect(g);
  if (lp) { const fl = a.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; node = g.connect(fl); }
  node.connect(bus === 'music' ? busMusic : busSfx);
  o.start(t); o.stop(t + d + 0.03);
}
function noise(len, decay) {
  const a = audio(), buf = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, decay);
  const src = a.createBufferSource(); src.buffer = buf; return src;
}
function noiseHit(len, decay, ftype, freq, vol) {
  const a = audio(), src = noise(len, decay);
  const f = a.createBiquadFilter(); f.type = ftype; f.frequency.value = freq;
  const g = a.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(busSfx); src.start();
}
const now = () => audio().currentTime;
function slapSound(power) { noiseHit(0.18, 6, 'bandpass', 1400 + power * 400, 0.9); }
function yelp(pitch) {
  const a = audio(), t = a.currentTime;
  const o = a.createOscillator(), g = a.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(pitch, t);
  o.frequency.exponentialRampToValueAtTime(pitch * 1.6, t + 0.08);
  o.frequency.exponentialRampToValueAtTime(pitch * 0.75, t + 0.25);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  o.connect(g).connect(busSfx); o.start(t); o.stop(t + 0.32);
}
function whoosh() { note('sine', 300, now(), 0.15, 0.08, 0, 120); }
function bell(freqs, d, v) { const t = now(); freqs.forEach((f, i) => note('sine', f, t, d, v / (i + 1))); }
function panSound() { bell([520, 1310, 2270], 0.8, 0.25); }
function clonkSound() { bell([700, 1650, 2480], 0.35, 0.2); noiseHit(0.08, 3, 'highpass', 2500, 0.4); }
function sizzleSound() { noiseHit(0.6, 1.5, 'highpass', 3500, 0.35); }
function poofSound() { noiseHit(0.25, 2, 'lowpass', 900, 0.6); }
function popSound() { noiseHit(0.08, 2, 'highpass', 1500, 0.9); }
function crunchSound() { noiseHit(0.12, 3, 'lowpass', 700, 0.7); setTimeout(() => noiseHit(0.12, 3, 'lowpass', 600, 0.6), 130); }
function freezeSound() { bell([1800, 2400, 3150], 0.5, 0.08); }
function thunderSound() { noiseHit(1.2, 1.4, 'lowpass', 320, 1.4); }
function tickSound() { note('square', 1200, now(), 0.05, 0.06); }
function boomSound() {
  const a = audio(), t = a.currentTime;
  const src = noise(1.2, 2.5);
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(1200, t); f.frequency.exponentialRampToValueAtTime(80, t + 1);
  const g = a.createGain(); g.gain.value = 1.4;
  src.connect(f).connect(g).connect(busSfx); src.start(t);
  note('sine', 120, t, 0.7, 0.8, 0, 30);
}
function buzz(ms) { try { if (mouse.touch && navigator.vibrate) navigator.vibrate(ms); } catch (e) {} if (typeof rumble === 'function') rumble(ms); }

// --- Oom-pah polka (original tune). Speeds up in the last 10 seconds and in Fever. ---
const NT = { G4: 392, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784, A5: 880, C6: 1046.5 };
const CHORDS = {
  C: { bass: [130.8, 98], stab: [329.6, 392, 523.3] },
  G: { bass: [98, 146.8], stab: [293.7, 349.2, 493.9] },
  F: { bass: [87.3, 130.8], stab: [349.2, 440, 523.3] },
};
const PROG = ['C', 'G', 'C', 'F', 'C', 'G', 'C', 'C'];
const MELODY = ['E5', 0, 'G5', 0, 'F5', 'D5', 'B4', 0, 'C5', 'E5', 'G5', 'C6', 'A5', 0, 'F5', 0,
                'G5', 'E5', 'C5', 'E5', 'D5', 'B4', 'G4', 'B4', 'C5', 0, 'E5', 0, 'C5', 0, 0, 0];
let musicStep = 0, nextNote = 0, beatTimes = [];
function scheduleMusic() {
  if (!save.music || !ac || state !== 'play') return;
  const fast = feverTime > 0 || (timed() && timeLeft <= 10);
  const step = 60 / (fast ? 184 : 132) / 2;
  if (nextNote < ac.currentTime) nextNote = ac.currentTime + 0.05;
  while (nextNote < ac.currentTime + 0.12) {
    const ch = CHORDS[PROG[Math.floor(musicStep / 4) % PROG.length]], beat = musicStep % 4;
    if (beat % 2 === 0) {
      note('sawtooth', ch.bass[beat / 2], nextNote, step * 1.6, 0.13, 450, 0, 'music');
      beatTimes.push(nextNote); if (beatTimes.length > 12) beatTimes.shift();
    } else for (const f of ch.stab) note('square', f, nextNote, step * 0.6, 0.022, 1800, 0, 'music');
    const m = MELODY[musicStep % MELODY.length];
    if (m) note(feverTime > 0 ? 'square' : 'triangle', NT[m] * (feverTime > 0 ? 2 : 1), nextNote, step * 0.9, feverTime > 0 ? 0.03 : 0.05, 3000, 0, 'music');
    musicLayers(ch, beat, m, step, nextNote);
    musicStep++; nextNote += step;
  }
}
function heardTime() { return ac ? ac.currentTime - (ac.outputLatency || ac.baseLatency || 0) : 0; }
function beatOffset() {
  if (!ac || !save.music || save.vol.music <= 0 || !beatTimes.length) return Infinity;
  const t = heardTime();
  return Math.min(...beatTimes.map(b => Math.abs(b - t)));
}
