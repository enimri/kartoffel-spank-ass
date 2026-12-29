// Extension points used by later modules.
const UPDATE_HOOKS = [], WORLD_HOOKS = [], TOP_HOOKS = [], SLAP_HOOKS = [];
const renderScale = () => (typeof save !== 'undefined' && save.gfx && save.gfx.scale) || 1;

const $ = id => document.getElementById(id);
const cv = $('c');
const mainCtx = cv.getContext('2d');
let ctx = mainCtx;
let W, H, DPR, VZ = 1; // VZ: zoom of the playfield, below 1 on phones
function resize() {
  VZ = /[?&](shots|trailer)=/.test(location.search) ? 1 : Math.max(.45, Math.min(1, innerWidth / 640, innerHeight / 560));
  DPR = (window.devicePixelRatio || 1) * renderScale() * VZ;
  W = innerWidth / VZ; H = innerHeight / VZ;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  mainCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
addEventListener('resize', resize); resize();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = arr => arr[Math.random() * arr.length | 0];
// German/English text picker. js/i18n.js extends it with more languages.
let TT = (de, en) => save.lang === 'en' ? en : de;
