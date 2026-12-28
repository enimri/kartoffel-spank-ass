// ================= GAME STATE =================
const GAME_TIME = 40, BOSS_AT = 15, FEVER_TIME = 6, STUN_TIME = 1.2, POWER_DUR = 6, PAN_RADIUS = 90, BEETLE_T = 4.5, INTRO_LEN = 6.5;
const ESCAPERS = new Set(['normal', 'twin', 'knight', 'sweet', 'pommes', 'ninja', 'mama']);
const COOK_AT = { normal: 4, golden: 3, twin: 4, knight: 3, ninja: 3, mama: 5, ghost: 3 };
const KIND_MULT = { golden: 3, ninja: 2, fry: 0.5, ghost: 4, baby: 3, croquette: 1.5, balloon: 4 };
const SPECIALS = new Set(['golden', 'sweet', 'ninja', 'knight', 'pommes', 'twin', 'balloon', 'bomb', 'ghost', 'oma', 'mama']);
const BEETLE_OK = new Set(['normal', 'golden', 'twin', 'sweet', 'ninja', 'mama', 'ghost', 'pommes', 'knight']);
const NO_THROW = new Set(['bomb', 'oma', 'fry', 'croquette', 'baby', 'balloon', 'ghost']);
const HAT_SKIP = new Set(['boss', 'knight', 'oma', 'pommes', 'bomb', 'mama']);
const OUCH = { de: ['AUA!', 'AUTSCH!', 'NEIN!', 'HEY!', 'OOF!', 'MAMA!', 'WARUM?!', 'PFUI!', 'HILFE!'], en: ['OUCH!', 'YOWCH!', 'NO!', 'HEY!', 'OOF!', 'MOMMY!', 'WHY?!', 'YUCK!', 'HELP!'] };
const OUCH_GHOST = { de: ['BUUUH!', 'HUIII!'], en: ['BOOOO!', 'WOOOO!'] };
const OUCH_BABY = { de: ['Mamaaa!', 'Bäää!'], en: ['Mommyyy!', 'Waaah!'] };
const MAD = { de: ['Nicht ins Gesicht!', 'Frechheit!', 'Grrr!'], en: ['Not the face!', 'How rude!', 'Grrr!'] };
const COMBO_CALLS = [[5, 'DOPPELKLATSCH!', 'DOUBLE SLAP!'], [10, 'KLATSCH-ATTACKE!', 'SLAP ATTACK!'], [15, 'KARTOFFELMASSAKER!', 'POTATO MASSACRE!'],
  [20, 'PÜREE-PANIK!', 'MASH PANIC!'], [30, 'POMMES-APOKALYPSE!', 'FRY-POCALYPSE!'], [50, 'KNOLLENGOTT!', 'TUBER GOD!']];
const POWERS = {
  pan: { de: 'BRATPFANNE', en: 'FRYING PAN', icon: '🍳', color: '#e0e0e0' },
  double: { de: 'DOPPELHAND', en: 'DOUBLE HAND', icon: '🖐️', color: '#ffb347' },
  slow: { de: 'ZEITLUPE', en: 'SLOW-MO', icon: '⏳', color: '#9ef0ff' },
  butter: { de: 'BUTTER', en: 'BUTTER', icon: '🧈', color: '#fff27a' },
};
const WEATHER = {
  rain: { icon: '🌧️', de: 'REGEN', en: 'RAIN', dur: 9 },
  storm: { icon: '⛈️', de: 'GEWITTER', en: 'THUNDERSTORM', dur: 8 },
  snow: { icon: '❄️', de: 'SCHNEE', en: 'SNOW', dur: 9 },
};

let mode = 'classic', state = 'menu', duoTurn = 0, duoScores = [0, 0], storyLevel = 1;
let score = 0, combo = 0, comboTimer = 0, timeLeft = GAME_TIME, elapsed = 0, lives = 3;
let potatoes = [], particles = [], popups = [], pickups = [], projectiles = [], piles = [], rockets = [], bolts = [];
let shake = 0, lastAnnounced = 0, clock = 0, nextId = 1, flash = 0;
let feverTime = 0, feverAt = 0, stun = 0, chainCount = 0, chainTimer = 0;
let power = { pan: 0, double: 0, slow: 0, butter: 0 };
let nextBossAt = Infinity, rushIndex = 0, rushNextAt = 2, specialTimer = 3, finalShouted = false;
let weather = null, weatherTimer = 15, weatherTick = 0, weatherCycle = 0, beetleTimer = 8, wantedTimer = 3;
let fireworksT = 0, onBeat = false, beatShown = false, slapHits = 0;
let roundStats = {};
let introT = 0, introThen = null, introActors = null;
let mouse = { x: W / 2, y: H / 2, down: 0, touch: false };
let hitScale = 1, basePts = 10, comboWindow = 1.2, panDur = 6, fuseDur = 8;
let endInfo = null, boardTab = 'classic';

function baseRules() {
  return { time: GAME_TIME, lives: 0, bossAt: BOSS_AT, bossEvery: 0, penalties: true, escape: false, throws: true,
    pool: null, exclude: [], sizeMul: 1, speedMul: 1, weather: true, weatherForce: null, beetleRate: 1, multi: false,
    goal: null, field: null, night: false, rush: false, wanted: true, maxNormals: null };
}
let rules = baseRules();
function makeRules(m) {
  const r = baseRules();
  if (m === 'endless') { r.time = Infinity; r.lives = 3; r.escape = true; r.bossAt = 30; r.bossEvery = 45; }
  if (m === 'zen') { r.time = Infinity; r.penalties = false; r.throws = false; r.bossAt = null; r.exclude = ['bomb', 'oma', 'croquettes']; }
  if (m === 'rush') { r.time = Infinity; r.lives = 3; r.bossAt = null; r.rush = true; r.pool = []; r.wanted = false; r.weather = false; r.maxNormals = 2; }
  if (m === 'daily') dailyMods().forEach(md => md.apply(r));
  if (m === 'story') {
    const L = STORY[storyLevel - 1];
    r.bossAt = null; Object.assign(r, L.rules); r.time = L.time; r.goal = L.goal;
  }
  if (typeof extraRules === 'function') extraRules(m, r);
  return r;
}
const timed = () => isFinite(rules.time);

function applyUpgrades() {
  const u = save.up;
  hitScale = (1 + 0.15 * u.hand) * (save.a11y && save.a11y.bigHit ? 1.3 : 1);
  basePts = (10 + 3 * u.power) * (1 + 0.1 * save.prestige);
  comboWindow = 1.2 + 0.3 * u.combo;
  panDur = 6 + 2 * u.pan; fuseDur = 8 + 2 * u.fuse;
}
applyUpgrades();

function makePotato(kind = 'normal', x, y) {
  const sizes = { boss: 150, fry: 30, sweet: 95, oma: 74, mama: 100, baby: 38, ghost: 80, croquette: 34, balloon: 64, stack: 60, racer: 60, guard: 62, mirror: 72, wizard: 80 };
  let s = sizes[kind] || 70 + Math.random() * 25;
  if (kind !== 'boss') s *= rules.sizeMul;
  const lifes = { golden: 6, bomb: fuseDur, oma: 9, fry: 6, ninja: 10, ghost: 12, croquette: 10, wizard: 14, mirror: 12 };
  const hp = kind === 'boss' ? 20 : kind === 'sweet' ? 3 : 1;
  return {
    id: nextId++, kind, size: s,
    x: x !== undefined ? x : kind === 'boss' ? (Math.random() < .5 ? s : W - s) : Math.random() * (W - 200) + 100,
    y: y !== undefined ? y : kind === 'boss' ? H / 2 : Math.random() * (H - 260) + 160,
    vx: 0, vy: 0, facing: Math.random() < .5 ? -1 : 1, target: null,
    wobble: 0, wobbleV: 0, redness: 0, marks: [], flee: 0, hop: Math.random() * 10, angry: 0, squash: 0,
    dead: false, hits: 0, hp, maxHp: hp, armored: kind === 'knight', throwCd: 1 + Math.random() * 2, blinkCd: 0,
    life: lifes[kind] !== undefined ? lifes[kind] : Infinity, flying: false, spin: 0, twin: null,
    patience: rules.escape && state === 'play' && ESCAPERS.has(kind) ? Math.max(8, 15 - elapsed / 20) : Infinity,
    escaping: false, escaped: false, launch: 0, chainHit: null, chainDepth: 0, frozen: 0, beetle: null, wanted: false,
    bossType: 'knolle', stack: kind === 'stack' ? 3 : 0, windup: 0, sinking: 0,
  };
}
function addKind(k) {
  if (k === 'twins') {
    const a = makePotato('twin');
    const b = makePotato('twin', a.x + (a.x + 150 < W - 80 ? 150 : -150), a.y);
    a.twin = b; b.twin = a; b.facing = a.facing;
    potatoes.push(a, b);
  } else if (k === 'mama') {
    const m = makePotato('mama'); potatoes.push(m);
    let lead = m;
    for (let i = 0; i < 3; i++) {
      const b = makePotato('baby', m.x - m.facing * (60 + i * 45), m.y + 10);
      b.mama = m; b.leader = lead; lead = b; potatoes.push(b);
    }
  } else if (k === 'croquettes') {
    const left = Math.random() < .5, y = 180 + Math.random() * (H - 320);
    for (let i = 0; i < 4; i++) potatoes.push(makePotato('croquette', left ? -30 - i * 40 : W + 30 + i * 40, y + (i % 2) * 40));
    popups.push({ x: left ? 120 : W - 120, y: y - 40, text: TT('KROKETTEN-BANDE!', 'CROQUETTE GANG!'), t: 1.5, big: true, color: '#d9903a' });
  } else if (k === 'racer') { spawnRacer();
  } else if (k === 'balloon') {
    potatoes.push(makePotato('balloon', 100 + Math.random() * (W - 200), H + 60));
  } else potatoes.push(makePotato(k));
}
function poolNow() {
  if (rules.pool) return rules.pool;
  const p = [['golden', 2], ['sweet', 2], ['ninja', 2], ['knight', 2], ['pommes', 2], ['twins', 1.5], ['balloon', 1.5]];
  if (elapsed > 4) p.push(['bomb', 2]);
  if (elapsed > 5) p.push(['ghost', 1.2]);
  if (elapsed > 6) p.push(['oma', 1.5]);
  if (elapsed > 8) p.push(['mama', 1]);
  if (elapsed > 10) p.push(['croquettes', 1]);
  p.push(['stack', 1.5]);
  if (elapsed > 3) p.push(['racer', 1]);
  if (elapsed > 5) p.push(['wizard', 1.2]);
  if (elapsed > 7) p.push(['mirror', 1]);
  return p;
}
function spawnSpecial() {
  const UNIQUE = ['bomb', 'oma', 'golden', 'mama'];
  const ok = poolNow().filter(([k]) => !rules.exclude.includes(k) &&
    (rules.multi || !(UNIQUE.includes(k) && potatoes.some(p => p.kind === k))));
  if (!ok.length) return;
  let r = Math.random() * ok.reduce((a, [, w]) => a + w, 0);
  for (const [k, w] of ok) if ((r -= w) <= 0) return addKind(k);
}
function spawnBoss(type) {
  const b = BOSSES[type], p = makePotato('boss');
  p.bossType = type; p.size = b.size; p.hp = p.maxHp = b.hp;
  p.x = Math.random() < .5 ? b.size : W - b.size;
  potatoes.push(p);
  spawnGuards(p);
  shout(TT(`${b.de} IST DA!`, `${b.en} HAS ARRIVED!`), '#ffd700');
}
