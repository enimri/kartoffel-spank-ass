// ================= SAVE DATA =================
const DEFAULT_SAVE = () => ({
  coins: 0, up: { hand: 0, power: 0, combo: 0, pan: 0, fuse: 0 },
  hands: ['hand'], hand: 'hand', fields: ['acker'], field: 'acker', hats: ['none'], hat: 'none',
  boards: { classic: [], endless: [] }, music: true, name: '',
  vol: { music: 0.7, sfx: 1, voice: 0.9 }, lang: 'de',
  ach: {}, stats: { cooked: {}, beetles: 0, balloons: 0 }, seen: {},
  prestige: 0, story: 1, daily: {}, rushBest: 0, introSeen: false,
});
let save = DEFAULT_SAVE();
try {
  let raw = null;
  try { raw = localStorage.getItem('kartoffelSave'); } catch (e) {}
  if (window.desktop) raw = newestSave([raw, window.desktop.readSave(), window.desktop.cloudRead()]); // desktop: newest of browser storage, disk backup, Steam Cloud
  const s = JSON.parse(raw);
  if (s) {
    const d = DEFAULT_SAVE();
    for (const k in s) {
      if (d[k] && typeof d[k] === 'object' && !Array.isArray(d[k]) && s[k] && typeof s[k] === 'object') d[k] = Object.assign(d[k], s[k]);
      else d[k] = s[k];
    }
    d.stats.cooked = Object.assign({}, (s.stats || {}).cooked || {});
    save = d;
  }
  const old = +localStorage.getItem('kartoffelBest');
  if (old && !save.boards.classic.length) save.boards.classic.push({ name: 'Du', score: old });
} catch (e) {}
function newestSave(list) {
  let best = null, bestT = -1;
  for (const r of list) {
    if (!r) continue;
    try { const t = JSON.parse(r).savedAt || 0; if (t > bestT) { bestT = t; best = r; } } catch (e) {}
  }
  return best;
}
let backupTimer = null;
function persist() {
  save.savedAt = Date.now();
  try { localStorage.setItem('kartoffelSave', JSON.stringify(save)); } catch (e) {}
  if (window.desktop) { clearTimeout(backupTimer); backupTimer = setTimeout(() => { const j = JSON.stringify(save); window.desktop.writeSave(j); window.desktop.cloudWrite(j); }, 400); }
}

const UPGRADES = [
  { id: 'hand', icon: '🖐️', de: 'Große Hand', en: 'Big Hand', dDe: '+15% Po-Trefferzone', dEn: '+15% butt hit zone', cost: [150, 400, 900] },
  { id: 'power', icon: '💪', de: 'Starker Klatsch', en: 'Strong Slap', dDe: '+3 Punkte pro Treffer', dEn: '+3 points per hit', cost: [200, 500, 1000] },
  { id: 'combo', icon: '⏱️', de: 'Combo-Zeit', en: 'Combo Time', dDe: '+0,3 s bis die Combo abbricht', dEn: '+0.3 s before the combo drops', cost: [150, 350, 800] },
  { id: 'pan', icon: '🍳', de: 'Lange Pfanne', en: 'Long Pan', dDe: '+2 s Bratpfanne', dEn: '+2 s frying pan', cost: [100, 300, 700] },
  { id: 'fuse', icon: '💣', de: 'Lange Lunte', en: 'Long Fuse', dDe: '+2 s Bomben-Zündschnur', dEn: '+2 s bomb fuse', cost: [150, 400] },
];
const HANDS = [
  { id: 'hand', icon: '🖐️', de: 'Hand', en: 'Hand', cost: 0 },
  { id: 'glove', icon: '🥊', de: 'Boxhandschuh', en: 'Boxing Glove', cost: 300 },
  { id: 'lederhose', icon: '🥨', de: 'Lederhosen-Ärmel', en: 'Lederhosen Sleeve', cost: 500 },
  { id: 'robot', icon: '🤖', de: 'Roboterhand', en: 'Robot Hand', cost: 800 },
  { id: 'fish', icon: '🐟', de: 'Fisch', en: 'Fish', cost: 1200 },
  { id: 'golden', icon: '🌟', de: 'Goldene Hand', en: 'Golden Hand', cost: null },
];
const FIELDS = [
  { id: 'acker', icon: '🥔', de: 'Kartoffelacker', en: 'Potato Field', cost: 0 },
  { id: 'kitchen', icon: '🍳', de: 'Küche', en: 'Kitchen', cost: 600 },
  { id: 'wiesn', icon: '🍺', de: 'Oktoberfest', en: 'Oktoberfest', cost: 1000 },
];
const HATS = [
  { id: 'none', icon: '🚫', de: 'Kein Hut', en: 'No Hat', cost: 0 },
  { id: 'top', icon: '🎩', de: 'Zylinder', en: 'Top Hat', cost: 200 },
  { id: 'party', icon: '🥳', de: 'Partyhut', en: 'Party Hat', cost: 250 },
  { id: 'tirol', icon: '🌲', de: 'Tirolerhut', en: 'Alpine Hat', cost: 400 },
  { id: 'sombrero', icon: '🌵', de: 'Sombrero', en: 'Sombrero', cost: 500 },
  { id: 'viking', icon: '⚔️', de: 'Wikingerhelm', en: 'Viking Helmet', cost: 700 },
];

const ACHIEVEMENTS = [
  ['first', '🖐️', 'Erster Klatsch', 'First Slap', 'Klatsch zum ersten Mal einen Po.', 'Slap a butt for the first time.'],
  ['fever', '🔥', 'Fieberwahn', 'Fever Dream', 'Löse den Fever-Modus aus.', 'Trigger Fever mode.'],
  ['combo50', '⚡', 'Knollengott', 'Tuber God', 'Erreiche eine 50er Combo.', 'Reach a 50-hit combo.'],
  ['omaFriend', '👵', 'Oma-Freund', "Grandma's Friend", 'Beende eine Runde mit Oma, ohne sie zu hauen.', 'Finish a timed round with Grandma in it without hitting her.'],
  ['ninja', '🥷', 'Ninja-Jäger', 'Ninja Hunter', 'Mach insgesamt 10 Ninjas zu Pommes.', 'Turn 10 ninjas into fries in total.'],
  ['king', '👑', 'Königsmörder', 'Kingslayer', 'Besiege König Knolle.', 'Defeat King Spud.'],
  ['rush', '🏆', 'Boss-Bezwinger', 'Boss Breaker', 'Gewinne den Boss-Rush.', 'Win the Boss Rush.'],
  ['fries', '🍟', 'Pommesbude', 'Chip Shop', 'Mach insgesamt 100 Kartoffeln zu Pommes.', 'Turn 100 potatoes into fries in total.'],
  ['score2000', '💯', 'Knollen-Kaiser', 'Spud Emperor', 'Hol 2000 Punkte im Klassisch-Modus.', 'Score 2000 in Classic.'],
  ['endless120', '⏳', 'Zäh wie Kloß', 'Tough as Dumpling', 'Überlebe 120 Sekunden im Endlos-Modus.', 'Survive 120 seconds in Endless.'],
  ['beetle', '🪲', 'Käferjäger', 'Beetle Buster', 'Entferne insgesamt 10 Kartoffelkäfer.', 'Remove 10 potato beetles in total.'],
  ['chain', '🔗', 'Kettenreaktion', 'Chain Reaction', 'Schaffe eine 3er Kette.', 'Make a chain of 3.'],
  ['rhythm', '🥁', 'Taktgefühl', 'Got Rhythm', '10 Treffer im Takt in einer Runde.', '10 on-beat hits in one round.'],
  ['story', '📖', 'Rezept gerettet', 'Recipe Rescued', 'Beende die Story.', 'Finish the story.'],
  ['daily', '📅', 'Tagesform', 'Daily Grind', 'Spiele eine Tages-Challenge.', 'Play a Daily Challenge.'],
  ['ghost', '👻', 'Spuk vorbei', 'Spook Slayer', 'Mach einen Geist zu Pommes.', 'Turn a ghost into fries.'],
  ['balloon', '🎈', 'Luftpost', 'Air Mail', 'Bring insgesamt 10 Ballons zum Platzen.', 'Pop 10 balloons in total.'],
  ['wanted', '🎯', 'Kopfgeldjäger', 'Bounty Hunter', 'Mach eine gesuchte Kartoffel zu Pommes.', 'Fry a wanted potato.'],
  ['prestige', '⭐', 'Goldene Hand', 'Golden Hand', 'Mach einen Prestige-Reset.', 'Do a prestige reset.'],
  ['album', '📔', 'Sammler', 'Collector', 'Triff jede Kartoffelart.', 'Meet every potato type.'],
  ['zen', '🧘', 'Innere Ruhe', 'Inner Peace', 'Spiele 3 Minuten im Zen-Modus.', 'Play Zen mode for 3 minutes.'],
].map(([id, icon, de, en, dDe, dEn]) => ({ id, icon, de, en, dDe, dEn }));

const ALBUM = [
  ['normal', '🥔', 'Kartoffel', 'Potato', 'Gewöhnlich. Frech. Hat es verdient.', 'Ordinary. Cheeky. Had it coming.'],
  ['golden', '✨', 'Goldkartoffel', 'Golden Potato', 'Glänzt, rennt, zählt dreifach.', 'Shiny, fast, worth triple.'],
  ['sweet', '🍠', 'Süßkartoffel', 'Sweet Potato', 'Hält drei Klatscher aus, dann hebt sie ab.', 'Takes three slaps, then takes off.'],
  ['ninja', '🥷', 'Ninja-Kartoffel', 'Ninja Potato', 'Trainierte zehn Jahre im Keller. Teleportiert.', 'Trained ten years in a cellar. Teleports.'],
  ['knight', '🛡️', 'Ritter-Kartoffel', 'Knight Potato', 'Trägt Rüstung genau da, wo es zählt.', 'Wears armor exactly where it counts.'],
  ['oma', '👵', 'Oma-Kartoffel', 'Grandma Potato', 'Hat dich nie geklatscht. Klatsch sie auch nicht.', 'Never slapped you. Do not slap her.'],
  ['twin', '👫', 'Zwillinge', 'Twins', 'Unzertrennlich. Auch beim Klatschen.', 'Inseparable. Even when slapped.'],
  ['pommes', '🍟', 'Mr. Pommes', 'Mr. Fries', 'Ein Mann, fünf Pommes.', 'One man, five fries.'],
  ['fry', '🍟', 'Pommes', 'Fry', 'Klein, schnell, salzig.', 'Small, fast, salty.'],
  ['bomb', '💣', 'Bomben-Kartoffel', 'Bomb Potato', 'Nur auf den Po. Wirklich.', 'Butt only. Seriously.'],
  ['mama', '👩', 'Kartoffel-Mama', 'Mama Potato', 'Beschützt ihre Babys mit Wurfgeschossen.', 'Protects her babies with projectiles.'],
  ['baby', '👶', 'Kartoffel-Baby', 'Baby Potato', 'Klein, wertvoll, sofort beleidigt.', 'Small, valuable, instantly offended.'],
  ['ghost', '👻', 'Geisterkartoffel', 'Ghost Potato', 'Unsichtbar, bis du sie markierst.', 'Invisible until you mark it.'],
  ['croquette', '🟤', 'Krokette', 'Croquette', 'Kommt in Banden. Greift an.', 'Travels in gangs. Attacks.'],
  ['balloon', '🎈', 'Ballon-Kartoffel', 'Balloon Potato', 'Wollte schon immer fliegen.', 'Always wanted to fly.'],
  ['boss_knolle', '👑', 'König Knolle', 'King Spud', 'Herrscher des Ackers.', 'Ruler of the field.'],
  ['boss_herzog', '🍟', 'Herzog Pommes', 'Duke Fries', 'Adlig, frittiert, verliert Pommes.', 'Noble, fried, sheds fries.'],
  ['boss_kloss', '🥟', 'Kaiser Kloß', 'Emperor Dumpling', 'Rund, schwer, wirft gern.', 'Round, heavy, loves to throw.'],
].map(([key, icon, de, en, dDe, dEn]) => ({ key, icon, de, en, dDe, dEn }));

const BOSSES = {
  knolle: { size: 150, hp: 20, speed: 70, skin: ['#c9955a', '#9c6b3a'], icon: '👑', de: 'KÖNIG KNOLLE', en: 'KING SPUD' },
  herzog: { size: 140, hp: 25, speed: 90, skin: ['#f2c94c', '#c99a12'], icon: '🍟', de: 'HERZOG POMMES', en: 'DUKE FRIES' },
  kloss: { size: 175, hp: 30, speed: 50, skin: ['#efe6d2', '#bfb49a'], icon: '🥟', de: 'KAISER KLOSS', en: 'EMPEROR DUMPLING' },
};
const RUSH_ORDER = ['knolle', 'herzog', 'kloss'];

const STORY = [
  { icon: '📖🥔💨', de: 'Der Diebstahl', en: 'The Heist',
    xDe: 'Die Kartoffeln haben Omas geheimes Rezeptbuch geklaut! Fang an zu klatschen, damit sie reden.',
    xEn: "The potatoes stole Grandma's secret recipe book! Start slapping so they talk.",
    oDe: 'Eine Kartoffel packt aus: "Das Buch ist weitergewandert!"', oEn: 'A potato spills the beans: "The book has moved on!"',
    time: 30, goal: { type: 'score', n: 300 }, rules: { pool: [] } },
  { icon: '🥔🔥🍟', de: 'Heiße Spur', en: 'Hot Trail',
    xDe: 'Eine Kartoffel weiß etwas. Mach 5 Kartoffeln zu Pommes, um die Spur aufzunehmen.',
    xEn: 'Somebody knows something. Turn 5 potatoes into fries to pick up the trail.',
    oDe: 'In den Pommes steckt ein Hinweis: "Fragt die Ritter."', oEn: 'A clue in the fries: "Ask the knights."',
    time: 40, goal: { type: 'cook', n: 5 }, rules: { pool: [['golden', 1], ['sweet', 1]] } },
  { icon: '🛡️🥔⚔️', de: 'Die Kartoffel-Ritter', en: 'The Potato Knights',
    xDe: 'Ritter bewachen die Spur. Erst ins Gesicht, dann auf den Po! Hol 500 Punkte.',
    xEn: 'Knights guard the trail. Face first, then the butt! Score 500.',
    oDe: 'Die Ritter verraten: Die Ninjas haben eine Seite!', oEn: 'The knights confess: the ninjas have a page!',
    time: 45, goal: { type: 'score', n: 500 }, rules: { pool: [['knight', 3], ['golden', 1]] } },
  { icon: '🥷🌙🥔', de: 'Ninja-Nacht', en: 'Ninja Night',
    xDe: 'Drei Ninja-Kartoffeln haben eine Seite aus dem Buch. Mach 3 Ninjas zu Pommes.',
    xEn: 'Three ninja potatoes have a page of the book. Turn 3 ninjas into fries.',
    oDe: 'Seite gefunden: "Kartoffelsalat, Teil 1". Der Rest ist bei den Bomben-Kartoffeln.', oEn: 'Page found: "Potato salad, part 1". The rest is with the bomb potatoes.',
    time: 45, goal: { type: 'cookKind', kind: 'ninja', n: 3 }, rules: { pool: [['ninja', 3]] } },
  { icon: '💣💥🥔', de: 'Bombenstimmung', en: 'Bomb Party',
    xDe: 'Die Diebe verteidigen sich mit Bomben. Hol 700 Punkte. Nur auf den Po!',
    xEn: 'The thieves defend themselves with bombs. Score 700. Butt only!',
    oDe: 'Im Rauch liegt ein Zettel: "Treffpunkt: Omas Küche."', oEn: 'A note in the smoke: "Meet at Grandma\'s kitchen."',
    time: 45, goal: { type: 'score', n: 700 }, rules: { pool: [['bomb', 3], ['twins', 1]], multi: true } },
  { icon: '🍳🍟🔪', de: 'Ärger in der Küche', en: 'Trouble in the Kitchen',
    xDe: 'Die Spur führt in Omas Küche. Mr. Pommes hat sich eingenistet. Hol 700 Punkte!',
    xEn: "The trail leads to Grandma's kitchen. Mr. Fries has moved in. Score 700!",
    oDe: 'Mr. Pommes zerfällt und flüstert: "Der Dieb kann das Wetter steuern..."', oEn: 'Mr. Fries crumbles and whispers: "The thief controls the weather..."',
    time: 45, goal: { type: 'score', n: 700 }, rules: { pool: [['pommes', 3], ['sweet', 1]], field: 'kitchen' } },
  { icon: '⛈️❄️🌧️', de: 'Wetterchaos', en: 'Weather Chaos',
    xDe: 'Der Dieb hat das Wetter verhext. Regen, Gewitter und Schnee: Hol trotzdem 900 Punkte!',
    xEn: 'The thief hexed the weather. Rain, thunder and snow: score 900 anyway!',
    oDe: 'Die Sonne kommt raus. Am Horizont: eine Kartoffel-Mama mit vielen Babys...', oEn: 'The sun comes out. On the horizon: a mama potato with lots of babies...',
    time: 45, goal: { type: 'score', n: 900 }, rules: { weatherForce: 'cycle' } },
  { icon: '👩👶👶', de: 'Mamas Rache', en: "Mama's Revenge",
    xDe: 'Kartoffel-Mama versteckt Seiten bei ihren Babys. Klatsch 6 Babys, aber pass auf Mama auf!',
    xEn: 'Mama Potato hides pages with her babies. Slap 6 babies, but watch out for Mama!',
    oDe: 'Fast alle Seiten sind zurück. Nur das Rezept fehlt noch. Es ist Mitternacht...', oEn: 'Almost every page is back. Only the recipe is missing. It is midnight...',
    time: 50, goal: { type: 'babies', n: 6 }, rules: { pool: [['mama', 3]], multi: true } },
  { icon: '👻🌑🥔', de: 'Geisterstunde', en: 'Witching Hour',
    xDe: 'Unsichtbare Geisterkartoffeln! Mach 3 Geister zu Pommes. Nur deine Handabdrücke verraten sie.',
    xEn: 'Invisible ghost potatoes! Turn 3 ghosts into fries. Only your handprints give them away.',
    oDe: 'Ein Geist seufzt: "König Knolle hat das Rezept. Er feiert auf der Wiesn."', oEn: 'A ghost sighs: "King Spud has the recipe. He is partying at Oktoberfest."',
    time: 50, goal: { type: 'cookKind', kind: 'ghost', n: 3 }, rules: { pool: [['ghost', 3], ['balloon', 1]], night: true } },
  { icon: '👑🍺🥔', de: 'König Knolle', en: 'King Spud',
    xDe: 'Auf dem Oktoberfest wartet der Boss: König Knolle hat das Rezept. Besieg ihn!',
    xEn: 'The boss awaits at Oktoberfest: King Spud has the recipe. Defeat him!',
    oDe: 'Omas Rezeptbuch ist zurück! Heute Abend gibt es... Kartoffelsalat. 🥗', oEn: "Grandma's recipe book is back! Tonight's dinner: potato salad. 🥗",
    time: 60, goal: { type: 'boss', n: 1 }, rules: { field: 'wiesn', bossAt: 3 } },
];

const DAILY_POOLS = [
  { de: 'Nur Ninjas', en: 'Ninjas only', apply: r => { r.pool = [['ninja', 1]]; } },
  { de: 'Bombenstimmung', en: 'Bomb party', apply: r => { r.pool = [['bomb', 3], ['golden', 1]]; r.multi = true; } },
  { de: 'Goldrausch', en: 'Gold rush', apply: r => { r.pool = [['golden', 1]]; r.multi = true; } },
  { de: 'Oma-Tag', en: "Grandma's day", apply: r => { r.pool = [['oma', 3], ['sweet', 1], ['twins', 1]]; r.multi = true; } },
  { de: 'Geisterhaus', en: 'Haunted house', apply: r => { r.pool = [['ghost', 2], ['balloon', 1]]; } },
  { de: 'Ballonfest', en: 'Balloon festival', apply: r => { r.pool = [['balloon', 1]]; r.multi = true; } },
  { de: 'Ritterturnier', en: 'Knight tournament', apply: r => { r.pool = [['knight', 1]]; } },
  { de: 'Krokettenkrieg', en: 'Croquette war', apply: r => { r.pool = [['croquettes', 2], ['golden', 1]]; } },
  { de: 'Alles gemischt', en: 'Everything mixed', apply: r => {} },
];
const DAILY_MODS = [
  { de: 'Turbo', en: 'Turbo', apply: r => { r.speedMul = 1.5; } },
  { de: 'Riesenkartoffeln', en: 'Giant potatoes', apply: r => { r.sizeMul = 1.35; } },
  { de: 'Zwergenaufstand', en: 'Tiny potatoes', apply: r => { r.sizeMul = 0.7; } },
  { de: 'Dauerregen', en: 'Endless rain', apply: r => { r.weatherForce = 'rain'; } },
  { de: 'Schneegestöber', en: 'Blizzard', apply: r => { r.weatherForce = 'snow'; } },
  { de: 'Gewitter', en: 'Thunderstorm', apply: r => { r.weatherForce = 'storm'; } },
  { de: 'Käferplage', en: 'Beetle plague', apply: r => { r.beetleRate = 3; } },
  { de: 'Kurz & knackig', en: 'Short & sharp', apply: r => { r.time = 25; } },
  { de: 'Marathon', en: 'Marathon', apply: r => { r.time = 60; } },
  { de: 'Nachtschicht', en: 'Night shift', apply: r => { r.night = true; } },
];
function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function seeded(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function dailyMods() {
  let h = 7;
  for (const c of todayKey()) h = Math.imul(h ^ c.charCodeAt(0), 2654435761);
  const rnd = seeded(h);
  return [DAILY_POOLS[Math.floor(rnd() * DAILY_POOLS.length)], DAILY_MODS[Math.floor(rnd() * DAILY_MODS.length)]];
}
