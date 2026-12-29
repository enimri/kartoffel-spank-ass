// ================= 3D RENDERER (WebGL2): lights the field and the potato bodies in real 3D =================
// The game logic stays 2D. An orthographic camera tilted by ~37 degrees maps the 3D world exactly onto
// the 2D playfield, so every hit zone still matches. Faces, hats and labels are drawn on top by draw.js.
//
//  - Subdivision surface : potato meshes are coarse cages refined with Catmull-Clark (catmullClark)
//  - Quaternion rotation : every body part is oriented by quaternions; turning around is a slerp
//  - Inverse kinematics  : two-bone IK legs with planted, stepping feet (ik2, updateLegs)
//  - Ray tracing         : shadow, lantern and reflection rays against ellipsoids in the shaders (hybrid:
//                          the visible surfaces themselves are rasterised)
//  - Rayleigh scattering : single-scattering atmosphere for sky, sunlight colour and distance haze
//  - Emission            : glowing materials that also light their surroundings
//  - Volumetric light    : ray-marched, shadowed light shafts at reduced resolution
//  - Motion blur         : per-pixel velocity buffer
//  - PBR materials       : metallic/roughness, Cook-Torrance GGX for sun, lamps and reflections (pbrLight, envBRDF)
//  - Instancing          : one draw call per mesh type for all body parts and props, one for thousands of grass tufts
//  - ACES tone mapping   : HDR (half float) to display, RRT+ODT fit
// World units are CSS pixels: X right, Y up, Z towards the viewer. Z = 0 is the horizon line.

save.gfx = Object.assign({ r3d: 1, blur: 1 }, save.gfx);

const Q = {
  axis: (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; },
  mul: (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
  rot: (q, v) => {
    const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
    return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
  },
  norm: q => { const l = Math.hypot(...q) || 1; return q.map(v => v / l); },
  slerp: (a, b, t) => {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    if (d < 0) { b = b.map(v => -v); d = -d; }
    if (d > 0.9995) return Q.norm(a.map((v, i) => v + (b[i] - v) * t));
    const th = Math.acos(d), s = Math.sin(th), k0 = Math.sin((1 - t) * th) / s, k1 = Math.sin(t * th) / s;
    return a.map((v, i) => v * k0 + b[i] * k1);
  },
  // shortest rotation that turns +Y into direction d
  fromY: d => { const l = Math.hypot(...d) || 1, y = d[1] / l; return y < -0.9999 ? [1, 0, 0, 0] : Q.norm([d[2] / l, 0, -d[0] / l, 1 + y]); },
};
const V3 = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], len: a => Math.hypot(...a) };

// ---------- Catmull-Clark subdivision ----------
function catmullClark(verts, faces) {
  const avg = l => l.reduce((s, v) => V3.add(s, v), [0, 0, 0]).map(x => x / l.length);
  const fp = faces.map(f => avg(f.map(i => verts[i])));
  const edges = new Map(), vf = verts.map(() => []), ve = verts.map(() => []);
  faces.forEach((f, fi) => f.forEach((a, k) => {
    const b = f[(k + 1) % f.length], key = a < b ? a + '_' + b : b + '_' + a;
    vf[a].push(fi);
    if (!edges.has(key)) edges.set(key, { a, b, f: [] });
    edges.get(key).f.push(fi);
  }));
  const out = [];
  for (const e of edges.values()) { e.mid = avg([verts[e.a], verts[e.b]]); ve[e.a].push(e.mid); ve[e.b].push(e.mid); }
  verts.forEach((v, i) => { // (F + 2R + (n-3)P) / n
    const n = vf[i].length, F = avg(vf[i].map(k => fp[k])), R = avg(ve[i]);
    out.push([0, 1, 2].map(c => (F[c] + 2 * R[c] + (n - 3) * v[c]) / n));
  });
  const fBase = out.length; fp.forEach(p => out.push(p));
  for (const e of edges.values()) { e.i = out.length; out.push(avg([verts[e.a], verts[e.b], ...e.f.map(k => fp[k])])); }
  const quads = [], ei = (a, b) => edges.get(a < b ? a + '_' + b : b + '_' + a).i;
  faces.forEach((f, fi) => f.forEach((v, k) => quads.push([v, ei(v, f[(k + 1) % f.length]), fBase + fi, ei(f[(k + f.length - 1) % f.length], v)])));
  return [out, quads];
}
function subdividedMesh(cage, levels) {
  let v = cage, f = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
  for (let i = 0; i < levels; i++) [v, f] = catmullClark(v, f);
  const lo = [0, 1, 2].map(c => Math.min(...v.map(p => p[c]))), hi = [0, 1, 2].map(c => Math.max(...v.map(p => p[c])));
  v = v.map(p => p.map((x, c) => (x - (lo[c] + hi[c]) / 2) / ((hi[c] - lo[c]) / 2))); // fit into the unit ball's box
  const n = v.map(() => [0, 0, 0]);
  for (const q of f) {
    const a = V3.sub(v[q[2]], v[q[0]]), b = V3.sub(v[q[3]], v[q[1]]);
    const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    for (const i of q) n[i] = V3.add(n[i], c);
  }
  const data = new Float32Array(v.length * 6);
  v.forEach((p, i) => {
    let m = V3.mul(n[i], 1 / (V3.len(n[i]) || 1));
    if (m[0] * p[0] + m[1] * p[1] + m[2] * p[2] < 0) m = V3.mul(m, -1);
    data.set([...p, ...m], i * 6);
  });
  return { data, index: new Uint16Array(f.flatMap(q => [q[0], q[1], q[2], q[0], q[2], q[3]])) };
}
function boxMesh() { // sharp edges need one normal per face, so no subdivision here
  const data = [], index = [];
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const o = data.length / 6, n = [0, 0, 0]; n[a] = s;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[a] = s; p[(a + 1) % 3] = u; p[(a + 2) % 3] = v; data.push(...p, ...n); }
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  return { data: new Float32Array(data), index: new Uint16Array(index) };
}
const cubeCage = f => Array.from({ length: 8 }, (_, i) => f([i & 4 ? 1 : -1, i & 2 ? 1 : -1, i & 1 ? 1 : -1], i));

// ---------- two-bone inverse kinematics: returns the knee position ----------
function ik2(hip, foot, l1, l2, pole) {
  const d = V3.sub(foot, hip), dist = clamp(V3.len(d), 1e-3, (l1 + l2) * 0.999), dir = V3.mul(d, 1 / (V3.len(d) || 1));
  const cosA = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const pd = pole[0] * dir[0] + pole[1] * dir[1] + pole[2] * dir[2];
  let bend = V3.sub(pole, V3.mul(dir, pd)); bend = V3.mul(bend, 1 / (V3.len(bend) || 1));
  return V3.add(hip, V3.add(V3.mul(dir, l1 * cosA), V3.mul(bend, l1 * Math.sqrt(1 - cosA * cosA))));
}

// ---------- Rayleigh atmosphere (CPU copy for the light colours; the sky pixels use the GLSL version) ----------
const RAY = { g: 6360, top: 6420, h: 8, beta: [5.8e-3, 13.5e-3, 33.1e-3] };
function raySphere(o, d, r) { const b = o[0] * d[0] + o[1] * d[1] + o[2] * d[2], c = o[0] ** 2 + o[1] ** 2 + o[2] ** 2 - r * r, h = b * b - c; return h < 0 ? -1 : -b + Math.sqrt(h); }
function opticalDepth(o, d, n = 8) {
  const t = raySphere(o, d, RAY.top), dt = t / n; let s = 0;
  for (let i = 0; i < n; i++) s += Math.exp(-Math.max(0, V3.len(V3.add(o, V3.mul(d, (i + .5) * dt))) - RAY.g) / RAY.h) * dt;
  return s;
}
function sunTransmittance(sun) { const od = opticalDepth([0, RAY.g + .3, 0], sun, 24); return RAY.beta.map(b => Math.exp(-b * od)); }
function rayleighSky(dir, sun) {
  const o = [0, RAY.g + .3, 0], n = 12, dt = raySphere(o, dir, RAY.top) / n, out = [0, 0, 0]; let od = 0;
  for (let i = 0; i < n; i++) {
    const p = V3.add(o, V3.mul(dir, (i + .5) * dt)), rho = Math.exp(-Math.max(0, V3.len(p) - RAY.g) / RAY.h) * dt;
    od += rho; const l = od + opticalDepth(p, sun, 6);
    RAY.beta.forEach((b, c) => { out[c] += rho * b * Math.exp(-b * l); });
  }
  const mu = dir[0] * sun[0] + dir[1] * sun[1] + dir[2] * sun[2], ph = 3 / (16 * Math.PI) * (1 + mu * mu);
  return out.map(v => v * ph);
}

// ================= SHADERS =================
const G3_MAXP = 15, G3_MAXE = 6; // potatoes in the ray-traced scene (plus the hand), glowing lights
const GLSL_COMMON = `#version 300 es
precision highp float; precision highp int;
#define MAXP ${G3_MAXP + 1}
#define MAXE ${G3_MAXE}
const float S = 0.6, C = 0.8;                 // camera tilt
const vec3 VIEW = vec3(0., -S, -C);           // view direction (orthographic)
uniform vec2 uRes; uniform float uHZ, uTime, uWet, uSnow; uniform int uField, uNP, uNE;
uniform vec3 uSunDir, uSkySun, uSun, uZen, uHor;
uniform vec4 uBS[MAXP];                       // bounding sphere per potato
uniform vec4 uEC[MAXP * 3], uEQ[MAXP * 3];    // ellipsoid centre, orientation quaternion
uniform vec3 uER[MAXP * 3], uCol[MAXP];       // radii, base colour
uniform vec4 uEP[MAXE]; uniform vec3 uEL[MAXE]; // emitters: position + reach, colour
vec3 qrot(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 qinv(vec4 q, vec3 v) { return qrot(vec4(-q.xyz, q.w), v); }
float hash(vec2 p) { vec3 a = fract(vec3(p.xyx) * .1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
// --- ray tracing against the ellipsoids ---
bool nearBS(vec3 ro, vec3 rd, int p, float pad) {
  vec3 o = uBS[p].xyz - ro; float b = dot(o, rd), r = uBS[p].w * pad; return b > -r && dot(o, o) - b * b < r * r; }
float lightRay(vec3 ro, vec3 rd, float maxT, int skip, float soft) {   // 1 = lit, 0 = shadowed, soft penumbra
  float lit = 1.;
  for (int p = 0; p < uNP; p++) {
    if (!nearBS(ro, rd, p, 1.6)) continue;
    for (int k = 0; k < 3; k++) {
      int i = p * 3 + k; if (i == skip) continue;
      vec3 r = uER[i], o = qinv(uEQ[i], ro - uEC[i].xyz) / r, d = qinv(uEQ[i], rd) / r;
      float dd = dot(d, d), t = -dot(o, d) / dd;
      if (t < 0. || t > maxT) continue;
      float w = clamp(soft * t / min(r.x, r.y), .02, .55), m = length(o + d * t);
      lit = min(lit, smoothstep(1. - w, 1. + w, m));
    }
    if (lit < .01) return 0.;
  }
  return lit;
}
float hitScene(vec3 ro, vec3 rd, int skipP, out vec3 n, out int id) {
  float best = 1e9; id = -1; n = vec3(0, 1, 0);
  for (int p = 0; p < uNP; p++) {
    if (p == skipP || !nearBS(ro, rd, p, 1.)) continue;
    for (int k = 0; k < 3; k++) {
      int i = p * 3 + k; vec3 r = uER[i], o = qinv(uEQ[i], ro - uEC[i].xyz) / r, d = qinv(uEQ[i], rd) / r;
      float a = dot(d, d), b = dot(o, d), h = b * b - a * (dot(o, o) - 1.);
      if (h < 0.) continue;
      float t = (-b - sqrt(h)) / a;
      if (t > .5 && t < best) { best = t; id = p; n = normalize(qrot(uEQ[i], (o + d * t) / r)); }
    }
  }
  return best;
}
// --- light that passes clouds (outdoors) or a window (kitchen) ---
float gobo(vec3 p) {
  if (uField == 3) return 0.;
  vec2 q = p.xz + uSunDir.xz / max(uSunDir.y, .2) * (420. - p.y);
  if (uField == 1) { vec2 g = abs(fract(q / vec2(760., 900.)) - .5); return mix(.12, 1., smoothstep(.34, .32, g.x) * smoothstep(.36, .34, g.y) * smoothstep(.008, .018, g.x) * smoothstep(.008, .018, g.y)); }
  q += vec2(uTime * 9., uTime * 3.);
  float n = noise(q * .0048) * .65 + noise(q * .011) * .35;
  return mix(.42, 1., smoothstep(.34, .54, n));
}
vec3 skyFast(vec3 d) { return mix(uHor, uZen, pow(clamp(d.y, 0., 1.), .5)); }
vec3 emitters(vec3 p, vec3 n, int skip) {
  vec3 s = vec3(0);
  for (int i = 0; i < uNE; i++) {
    vec3 l = uEP[i].xyz - p; float d = length(l), r = uEP[i].w; l /= d;
    float a = max(dot(n, l) * .8 + .2, 0.) / (1. + d * d / (r * r));
    if (i == 0 && uField == 3) a *= lightRay(p + n * 2., l, d, skip, .12);  // the lantern casts shadows
    s += uEL[i] * a;
  }
  return s;
}
float occlusion(vec3 p, vec3 n, int skipP) {
  float a = 1.;
  for (int i = 0; i < uNP; i++) { if (i == skipP) continue;
    vec3 d = uBS[i].xyz - p; float l2 = dot(d, d), r = uBS[i].w * .72; a *= 1. - .85 * clamp(max(dot(n, d) / sqrt(l2), 0.) * r * r / l2, 0., 1.); }
  return a;
}
// --- physically based shading: GGX distribution, Smith visibility, Schlick Fresnel ---
// Light colours are pre-multiplied by PI, so diffuse is albedo * light and specular carries the PI.
vec3 pbrLight(vec3 n, vec3 v, vec3 l, vec3 alb, float rough, float metal) {
  float nl = max(dot(n, l), 0.), nv = max(dot(n, v), .05); if (nl <= 0.) return vec3(0);
  vec3 h = normalize(l + v), F0 = mix(vec3(.04), alb, metal); float nh = max(dot(n, h), 0.), a = max(rough * rough, .006), a2 = a * a;
  float q = nh * nh * (a2 - 1.) + 1., D = a2 / (q * q);                       // GGX (times PI)
  float vis = .5 / (nl * sqrt(nv * nv * (1. - a2) + a2) + nv * sqrt(nl * nl * (1. - a2) + a2));
  vec3 F = F0 + (1. - F0) * pow(1. - max(dot(h, v), 0.), 5.);
  return ((1. - F) * (1. - metal) * alb + min(D * vis, 60.) * F) * nl;
}
vec3 envBRDF(vec3 F0, float rough, float nv) {                                // split-sum fit (Karis)
  vec4 r = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
  return F0 * (a * -1.04 + r.z) + a * 1.04 + r.w; }
vec3 emittersPBR(vec3 p, vec3 n, vec3 v, vec3 alb, float rough, float metal, int skip) {
  vec3 s = vec3(0);
  for (int i = 0; i < uNE; i++) {
    vec3 l = uEP[i].xyz - p; float d = length(l), r = uEP[i].w; l /= d; float a = 1. / (1. + d * d / (r * r));
    if (a < .01) continue;
    if (i == 0 && uField == 3) a *= lightRay(p + n * 2., l, d, skip, .12);
    s += uEL[i] * a * (pbrLight(n, v, l, alb, max(rough, .12), metal) * .8 + alb * (1. - metal) * .2);
  }
  return s; }
vec3 simpleLit(vec3 p, vec3 n, int id) {      // shading of whatever a reflection ray hits
  float s = max(dot(n, uSunDir), 0.); if (s > 0.) s *= lightRay(p + n * 2., uSunDir, 1e5, -1, .05) * gobo(p);
  return uCol[id] * (uSun * s + skyFast(vec3(0, .5 + .5 * n.y, 0)) + emitters(p, n, -1)); }
`;

const GLSL_GROUND = GLSL_COMMON + `
layout(location = 0) out vec4 oCol; layout(location = 1) out vec4 oVel;
uniform vec3 uSunE; uniform vec2 uView;
const vec3 BR = vec3(5.8e-3, 13.5e-3, 33.1e-3);
float sph(vec3 o, vec3 d, float r) { float b = dot(o, d), h = b * b - dot(o, o) + r * r; return h < 0. ? -1. : -b + sqrt(h); }
vec3 rayleigh(vec3 d) {
  vec3 o = vec3(0., 6360.3, 0.), sum = vec3(0); float dt = sph(o, d, 6420.) / 12., od = 0.;
  for (int i = 0; i < 12; i++) {
    vec3 p = o + d * (float(i) + .5) * dt; float rho = exp(-max(length(p) - 6360., 0.) / 8.) * dt; od += rho;
    float ld = sph(p, uSkySun, 6420.) / 5., lo = 0.;
    for (int j = 0; j < 5; j++) lo += exp(-max(length(p + uSkySun * (float(j) + .5) * ld) - 6360., 0.) / 8.) * ld;
    sum += rho * exp(-BR * (od + lo));
  }
  float mu = dot(d, uSkySun); return sum * BR * uSunE * 3. / (16. * 3.14159) * (1. + mu * mu);
}
void main() {
  vec2 s = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uRes, sp = s * uView; oVel = vec4(0);
  bool indoor = uField == 1 || uField == 3;
  if (sp.y < uHZ) {
    float k = 1. - sp.y / uHZ;
    if (uField == 1) oCol = vec4(mix(vec3(.20, .10, .035), vec3(.12, .055, .02), step(.86, fract(sp.x / 90.))) * (uZen + uHor + uSun * .06), 1.);
    else if (uField == 3) { vec3 e = emitters(vec3(sp.x, 40. * k, 0.), vec3(0, 0, 1), -1); oCol = vec4(vec3(.09, .055, .03) * (uZen + e), 1.); }
    else {
      float az = (s.x - .5) * 1.4, el = .015 + k * .5;
      vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
      vec3 c = rayleigh(d);
      float cl = noise(vec2(sp.x * .008 + uTime * .02, k * 5.)) * .6 + noise(vec2(sp.x * .021 + uTime * .03, k * 11.)) * .4;
      c = mix(c, uSun * .30 + uHor, smoothstep(.52, .8, cl) * .75 * smoothstep(0., .25, k));
      float hills = 5. + 9. * noise(vec2(sp.x * .009, 3.)) + 3. * noise(vec2(sp.x * .05, 9.));
      if (uHZ - sp.y < hills) c = mix(vec3(.05, .10, .035) * (uSun * .3 + uZen), uHor, .55);
      oCol = vec4(c, 1.);
    }
    return;
  }
  vec3 P = vec3(sp.x, 0., (sp.y - uHZ) / S), N = vec3(0, 1, 0); vec2 g = P.xz;
  vec3 alb; float refl = 0., rough = .4;
  if (uField == 1) {                                     // kitchen tiles: glossy
    vec2 t = g / vec2(80., 80. / S); vec2 f = abs(fract(t) - .5); float ch = mod(floor(t.x) + floor(t.y), 2.);
    alb = mix(vec3(.62, .52, .38), vec3(.86, .80, .68), ch); float gr = smoothstep(.47, .485, max(f.x, f.y));
    alb = mix(alb, vec3(.3, .25, .2), gr); refl = .16 * (1. - gr); rough = .03;
  } else if (uField == 2) {                              // Oktoberfest cloth
    vec2 t = g / vec2(64., 64. / S); float dm = abs(fract(t.x) - .5) + abs(fract(t.y) - .5);
    alb = mix(vec3(.80, .86, .92), vec3(.12, .34, .72), smoothstep(.51, .49, dm)); alb *= .94 + .12 * noise(g * .6);
  } else if (uField == 3) {                              // cellar stone
    vec2 t = g / vec2(96., 90.); t.x += .5 * mod(floor(t.y), 2.); vec2 f = abs(fract(t) - .5); float r = hash(floor(t));
    alb = vec3(.20, .17, .13) * (.7 + .5 * r) * (.75 + .5 * noise(g * .12)); float gr = smoothstep(.45, .49, max(f.x, f.y)); alb *= 1. - .7 * gr;
    N = normalize(vec3((noise(g * .09) - .5) * .5, 1., (noise(g * .09 + 40.) - .5) * .5)); refl = .05 * r; rough = .12;
  } else {                                               // potato field
    vec2 t = floor(g / vec2(60., 60. / S)); float ch = mod(t.x + t.y, 2.);
    alb = mix(vec3(.13, .30, .055), vec3(.20, .42, .085), ch);
    float blades = noise(vec2(g.x * .55, g.y * .16)), row = abs(fract((g.y - g.x * .03) / 190.) - .5);
    alb *= .72 + .56 * blades; float dirt = smoothstep(.09, .05, row);
    alb = mix(alb, vec3(.20, .115, .05) * (.7 + .6 * noise(g * .2)), dirt * .8);
    N = normalize(vec3((blades - .5) * .7, 1., (noise(g * .3) - .5) * .5));
  }
  if (uSnow > 0.) { alb = mix(alb, vec3(.86, .90, .95), uSnow * smoothstep(.2, .7, noise(g * .02) * .6 + noise(g * .09) * .4 + uSnow * .35)); }
  if (uWet > 0. && !indoor) { float pud = smoothstep(.50, .62, noise(g * .008 + 7.)) * uWet; alb *= mix(1., .45, max(pud, uWet * .4)); refl = max(refl, .42 * pud); rough = mix(rough, .02, pud); N = normalize(mix(N, vec3(0, 1, 0), pud)); }
  float ao = occlusion(P, vec3(0, 1, 0), -1);
  float gr2 = clamp(rough * 1.6 + .25 * (1. - step(.05, refl)), .06, .95), lit = lightRay(P + vec3(0, .5, 0), uSunDir, 1e5, -1, .055) * gobo(P);
  vec3 c = uSun * lit * pbrLight(N, -VIEW, uSunDir, alb, gr2, 0.) + alb * (uZen * .75 + uHor * .25) * ao + emittersPBR(P, N, -VIEW, alb, gr2, 0., -1);
  if (refl > .01) {                                      // traced reflection ray
    vec3 rn = normalize(vec3((noise(g * .25 + uTime * uWet) - .5) * rough, 1., (noise(g * .25 + 9.) - .5) * rough)), rd = reflect(VIEW, rn), n; int id;
    float t = hitScene(P + vec3(0, 1, 0), rd, -1, n, id);
    vec3 r = id >= 0 ? simpleLit(P + rd * t, n, id) : uField == 3 ? vec3(0) : skyFast(rd);
    c += r * refl;
  }
  if (!indoor) { float haze = exp(-(sp.y - uHZ) / 85.) * .75; c = mix(c, uHor, haze); }  // Rayleigh distance haze
  oCol = vec4(c, 1.);
}`;

// Per-instance attributes (32 floats): see inst() in the renderer.
const GLSL_MESH_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN;
layout(location = 2) in vec4 iPos; layout(location = 3) in vec4 iPos0; layout(location = 4) in vec4 iRad;  // +seed, +ray-scene part, +ray-scene object
layout(location = 5) in vec4 iRot; layout(location = 6) in vec4 iRot0;
layout(location = 7) in vec4 iAlb; layout(location = 8) in vec4 iEmi; layout(location = 9) in vec4 iSkin;   // +roughness, +metal, skin bumps / frost / wetness
uniform vec2 uView; uniform float uHZ;
out vec3 vP, vN, vL; out vec2 vV; flat out vec4 fAlb, fEmi, fSkin; flat out float fSeed; flat out ivec2 fId;
vec3 qrot(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec2 scr(vec3 p) { return vec2(p.x, uHZ + p.z * .6 - p.y * .8); }
void main() {
  vP = iPos.xyz + qrot(iRot, aP * iRad.xyz); vN = qrot(iRot, aN / iRad.xyz); vL = aP;
  vec2 s = scr(vP); vV = s - scr(iPos0.xyz + qrot(iRot0, aP * iRad.xyz));
  fAlb = iAlb; fEmi = iEmi; fSkin = iSkin; fSeed = iPos.w; fId = ivec2(iPos0.w, iRad.w);
  gl_Position = vec4(s.x / uView.x * 2. - 1., 1. - s.y / uView.y * 2., dot(vP, vec3(0., -.6, -.8)) / 9000., 1.);
}`;
const GLSL_MESH_FS = GLSL_COMMON + `
in vec3 vP, vN, vL; in vec2 vV; flat in vec4 fAlb, fEmi, fSkin; flat in float fSeed; flat in ivec2 fId;
layout(location = 0) out vec4 oCol; layout(location = 1) out vec4 oVel;
uniform float uVelK;
float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { p += 50.; vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0, 1);
  return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y), mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z); }
void main() {
  int self = fId.x, obj = fId.y; vec3 N = normalize(vN), V = -VIEW, q = vL * 3. + fSeed, alb = fAlb.rgb; float rough = fAlb.w, metal = fEmi.w, bump = fSkin.x;
  if (bump > 0.) {                                     // potato skin: lumps, pores, eyes, uneven roughness
    float e = .06; vec3 g = vec3(n3(q * 2. + vec3(e, 0, 0)), n3(q * 2. + vec3(0, e, 0)), n3(q * 2. + vec3(0, 0, e))) - n3(q * 2.);
    N = normalize(N - g / e * .22 * bump);
    float eye = smoothstep(.70, .80, n3(q * 1.3 + 5.)) * .8 * bump;
    alb *= .80 + .42 * n3(q * 2.6); alb = mix(alb, alb * vec3(.45, .36, .28), eye);
    rough = clamp(rough + (n3(q * 5.) - .5) * .30 * bump + eye * .15, .05, 1.);
  }
  alb = mix(alb, vec3(.55, .75, .92), fSkin.y * .6);
  float wet = fSkin.z * smoothstep(-.4, .8, N.y); alb *= 1. - .35 * wet; rough = mix(rough, .16, wet * .85);   // rain runs down from the top
  float nv = max(dot(N, V), .05), lit = lightRay(vP + N * 3., uSunDir, 1e5, self, .055) * gobo(vP);
  float ao = occlusion(vP, N, obj) * (.55 + .45 * smoothstep(-1., .6, N.y));
  vec3 bounce = uField == 1 ? vec3(.5, .42, .32) : uField == 3 ? vec3(.1) : uField == 2 ? vec3(.4, .5, .6) : vec3(.14, .26, .06);
  vec3 low = bounce * (uSun * .32 * max(uSunDir.y, 0.) + uZen), amb = mix(low, skyFast(vec3(0, max(N.y, 0.), 0)), N.y * .5 + .5) * ao;
  vec3 c = uSun * lit * pbrLight(N, V, uSunDir, alb, rough, metal);
  c += alb * (1. - metal) * uSun * lit * .10 * smoothstep(-.35, .1, dot(N, uSunDir));                         // a little light seeps through starch
  c += alb * (1. - metal) * amb + emittersPBR(vP, N, V, alb, rough, metal, self);
  vec3 rd = reflect(VIEW, N), env;                      // reflections: traced when smooth enough to see a picture in them
  if (rough < .5) {
    vec3 n; int id; float t = hitScene(vP + N * 2., rd, obj, n, id);
    if (id >= 0) env = simpleLit(vP + rd * t, n, id);
    else if (rd.y < 0.) { vec3 g = vP + rd * (-vP.y / rd.y); env = bounce * (uSun * uSunDir.y * lightRay(g, uSunDir, 1e5, -1, .05) * gobo(g) + uZen); }
    else env = skyFast(rd) * 1.3;
    env = mix(env, amb, smoothstep(.25, .5, rough));
  } else env = mix(low, skyFast(vec3(rd.x, max(rd.y, 0.), rd.z)), smoothstep(-.3, .3, rd.y));
  c += env * envBRDF(mix(vec3(.04), alb, metal), rough, nv) * mix(ao, 1., metal);
  oCol = vec4(c + fEmi.rgb, 1.); oVel = vec4(vV * uVelK, 0., 1.);
}`;

// Grass: no vertex data at all. Every tuft is an instance; position, size and colour come from its number.
const GLSL_GRASS_VS = GLSL_COMMON + `
uniform vec2 uView, uGrid; out vec3 vC;
void main() {
  float id = float(gl_InstanceID), blade = float(gl_VertexID / 3); int v = gl_VertexID % 3;
  vec2 cell = vec2(mod(id, uGrid.x), floor(id / uGrid.x)), r = vec2(hash(cell + 3.7), hash(cell + 91.3));
  vec3 b = vec3((cell.x + r.x) / uGrid.x * uView.x, 0., (cell.y + r.y) / uGrid.y * (uView.y - uHZ) / S + 4.);
  float row = abs(fract((b.z - b.x * .03) / 190.) - .5), size = (9. + 9. * hash(cell + 17.)) * step(.085, row) * (.55 + .45 * smoothstep(0., 200., b.z)) * (1. - .45 * uSnow);
  vec2 wind = vec2(sin(uTime * 1.7 + b.x * .012 + b.z * .02) + .5 * sin(uTime * 3.9 + b.x * .05), .4 * cos(uTime * 1.3 + b.x * .02)) * .20;
  for (int i = 0; i < uNP; i++) { vec3 d = b - vec3(uBS[i].x, 0., uBS[i].z); float rr = uBS[i].w * .85, l = length(d.xz);   // bend away from feet and the hand
    if (l < rr && uBS[i].y < uBS[i].w * 2.2) { float k = 1. - l / rr; wind += d.xz / max(l, 1.) * k * 1.6; size *= 1. - .45 * k; } }
  float a = blade * 2.1 + r.x * 6.28; vec2 dir = vec2(cos(a), sin(a)); vec3 p = b + vec3(dir.x, 0, dir.y) * size * .16;
  if (v == 2) p += vec3((dir * .32 + wind) * size, size * 1.15).xzy; else p.x += (v == 0 ? -1. : 1.) * size * .085;
  float lit = lightRay(b + vec3(0, 3, 0), uSunDir, 1e5, -1, .055) * gobo(b), tip = v == 2 ? 1. : 0.;
  vec3 alb = mix(vec3(.10, .24, .035), vec3(.26, .46, .08), hash(cell + 41.)) * mix(.45, 1.25, tip); alb = mix(alb, vec3(.85, .9, .95), uSnow * (.35 + .5 * tip)); alb *= 1. - .3 * uWet;
  vec3 n = normalize(vec3(dir.x * .4 + wind.x, 1., dir.y * .4 + .25));
  vC = uSun * lit * (pbrLight(n, -VIEW, uSunDir, alb, mix(.55, .25, uWet), 0.) + alb * .25 * tip) + alb * (uZen * .75 + uHor * .25) * mix(.5, 1., tip) + emitters(b, n, -1) * alb;
  vec2 s = vec2(p.x, uHZ + p.z * S - p.y * C); vC = mix(vC, uHor, exp(-(s.y - uHZ) / 85.) * .75);
  gl_Position = size < 1. ? vec4(2, 2, 2, 1) : vec4(s.x / uView.x * 2. - 1., 1. - s.y / uView.y * 2., dot(p, VIEW) / 9000., 1.);
}`;
const GLSL_GRASS_FS = `#version 300 es
precision highp float; in vec3 vC; layout(location = 0) out vec4 oCol; layout(location = 1) out vec4 oVel;
void main() { oCol = vec4(vC, 1.); oVel = vec4(0); }`;

const GLSL_TRI_VS = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1), 0., 1.); }`;

const GLSL_VOLUME = GLSL_COMMON + `
out vec4 oCol; uniform vec2 uView; uniform float uDens;
void main() {                                           // march the camera ray through the air above the field
  vec2 sp = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uRes * uView;
  vec3 g = vec3(sp.x, 0., (sp.y - uHZ) / S); float len = 300. / S, st = len / 14.;
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); vec3 sum = vec3(0);
  float mu = dot(VIEW, uSunDir), ph = .35 + .65 * (1. - .3) / pow(1.3 - mu, 1.5);
  for (int i = 0; i < 14; i++) {
    vec3 p = g - VIEW * (float(i) + j) * st; float d = exp(-p.y / 150.) * uDens * st; vec3 l = vec3(0);
    if (uField != 3) l = uSun * ph * smoothstep(.40, 1., gobo(p)) * lightRay(p, uSunDir, 1e5, -1, .05);
    for (int k = 0; k < uNE; k++) { vec3 v = uEP[k].xyz - p; float r = uEP[k].w * .6; float a = .5 / (1. + dot(v, v) / (r * r));
      if (k == 0 && uField == 3) a *= lightRay(p, normalize(v), length(v), -1, .1); l += uEL[k] * a; }
    sum += l * d;
  }
  oCol = vec4(sum * smoothstep(uHZ * .5, uHZ + 40., sp.y), 1.);
}`;

const GLSL_FINAL = `#version 300 es
precision highp float;
uniform sampler2D uHdr, uVel, uVol; uniform vec2 uRes; uniform float uExp, uTime, uBlur; uniform vec2 uPx; out vec4 oCol;
// ACES filmic: RRT + ODT fit (Stephen Hill), sRGB in and out
const mat3 AI = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777);
const mat3 AO = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
vec3 aces(vec3 c) { c = AI * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(AO * c, 0., 1.); }
void main() {
  vec2 uv = gl_FragCoord.xy / uRes; vec3 c = texture(uHdr, uv).rgb;
  if (uBlur > 0.) {
    vec2 v = texture(uVel, uv).xy;                      // widen: also pick up fast neighbours
    for (int i = 0; i < 8; i++) { float a = float(i) * .7854; vec2 o = vec2(cos(a), sin(a)); for (int k = 1; k <= 2; k++) {
      vec2 n = texture(uVel, uv + o * float(k * 7) * uPx).xy; if (dot(n, n) > dot(v, v) && abs(dot(normalize(n + 1e-5), o)) > .5 && length(n) > float(k * 7) * .8) v = n; } }
    float l = length(v); if (l > 1.) { v *= min(1., 48. / l); float w = 1.;
      for (int i = 0; i < 12; i++) { float t = (float(i) + .5) / 12. - .5; c += texture(uHdr, uv + v * vec2(1., -1.) * t * uPx).rgb; w += 1.; } c /= w; }
  }
  vec2 vp = 1. / vec2(textureSize(uVol, 0)); vec3 vol = vec3(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) vol += texture(uVol, uv + vec2(x, y) * vp * 1.2).rgb;
  c = aces((c + vol / 9.) * uExp);
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
  c += (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5) / 255.;
  oCol = vec4(c, 1.);
}`;

// ================= RENDERER =================
const G3 = {
  ok: null, on: false, bmp: null, scale: 1, anim: new Map(), last: 0, slow: 0, frames: 0, lastErr: '',
  init() {
    try {
      this.cv = new OffscreenCanvas(4, 4);
      const gl = this.gl = this.cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
      if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) throw new Error('WebGL2 float rendering not available');
      gl.getExtension('OES_texture_float_linear');
      this.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.ok = false; });
      const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const prog = (v, f) => {
        const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, name); }
        return { p, u };
      };
      this.pGround = prog(GLSL_TRI_VS, GLSL_GROUND); this.pMesh = prog(GLSL_MESH_VS, GLSL_MESH_FS); this.pGrass = prog(GLSL_GRASS_VS, GLSL_GRASS_FS);
      this.pVol = prog(GLSL_TRI_VS, GLSL_VOLUME); this.pFinal = prog(GLSL_TRI_VS, GLSL_FINAL);
      const mesh = m => {
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.index, gl.STATIC_DRAW);
        const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib);
        for (let i = 0; i < 8; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 128, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
        gl.bindVertexArray(null); return { vao, ib, n: m.index.length, list: [] };
      };
      const bump = [.12, -.08, .05, .16, -.05, .1, -.12, .04]; // uneven cage corners make it a potato, not an egg
      this.mPotato = mesh(subdividedMesh(cubeCage((c, i) => c.map((v, k) => v * (1 + bump[(i + k * 3) % 8]))), 4));
      this.mRound = mesh(subdividedMesh(cubeCage(c => c), 3));
      this.mBox = mesh(boxMesh());
      this.meshes = [this.mPotato, this.mRound, this.mBox];
      this.empty = gl.createVertexArray();
      this.samples = Math.min(4, ...['RGBA16F', 'RG16F', 'DEPTH_COMPONENT24'].map(f => Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, gl[f], gl.SAMPLES) || [0]))));
      this.ok = true;
    } catch (e) { this.ok = false; this.lastErr = String(e.message || e); if (window.desktop) window.desktop.logError('3D renderer off: ' + this.lastErr); else console.warn('3D renderer off:', this.lastErr); }
  },
  active() {
    if (!save.gfx.r3d) return (this.on = false);
    if (this.ok === null) this.init();
    return (this.on = this.ok);
  },
  size(w, h) {
    if (this.w === w && this.h === h) return;
    const gl = this.gl; this.w = this.cv.width = w; this.h = this.cv.height = h;
    for (const t of this.trash || []) t();
    this.trash = [];
    const tex = (f, w, h, filter) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h);
      for (const [k, v] of [['MIN_FILTER', filter], ['MAG_FILTER', filter], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v);
      this.trash.push(() => gl.deleteTexture(t)); return t; };
    const fbo = (...att) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); att.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(att.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); this.trash.push(() => gl.deleteFramebuffer(f)); return f; };
    this.tHdr = tex(gl.RGBA16F, w, h, gl.LINEAR); this.tVel = tex(gl.RG16F, w, h, gl.NEAREST);
    this.fHdr = fbo(this.tHdr); this.fVel = fbo(this.tVel);
    this.vw = Math.max(8, w / 3 | 0); this.vh = Math.max(8, h / 3 | 0); this.tVol = tex(gl.RGBA16F, this.vw, this.vh, gl.LINEAR); this.fVol = fbo(this.tVol);
    this.fMS = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fMS);
    const rb = (f, at) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); this.trash.push(() => gl.deleteRenderbuffer(r)); };
    rb(gl.RGBA16F, gl.COLOR_ATTACHMENT0); rb(gl.RG16F, gl.COLOR_ATTACHMENT1); rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
    const f = this.fMS; this.trash.push(() => gl.deleteFramebuffer(f));
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer incomplete');
  },

  // Which potatoes get a 3D body (ghosts must stay see-through; fries and croquettes keep their sprites).
  list() {
    const src = state === 'intro' && introActors ? [introActors.thief, introActors.oma] : potatoes, out = [];
    for (const p of src) {
      if (p.dead || ['fry', 'croquette', 'ghost'].includes(p.kind)) { // sprites or props()
        if (p.kind === 'ghost') p.g3 = false; continue; }
      const parts = p.kind === 'stack' ? p.stack : 1;
      p.g3 = out.length + parts <= G3_MAXP;
      if (p.g3) for (let i = 0; i < parts; i++) out.push({ p, key: p.id + '_' + i, i, x: p.x, y: p.y - i * p.size * .95, base: p.y, dir: i % 2 ? -dirOf(p) : dirOf(p), hop: p.hop + i * 1.3 });
    }
    return out;
  },
  turnOf(p) { // -1..1: how far the body has turned, used to squeeze the 2D face along
    const i = p.g3i || 0, a = this.anim.get(p.id + '_' + i); return a ? a.turn : dirOf(p);
  },

  pose(it, dt) {
    const p = it.p, s = p.size;
    let a = this.anim.get(it.key);
    const target = Q.axis(0, 1, 0, it.dir > 0 ? 0 : Math.PI);
    if (!a) { a = { yaw: target, feet: null, x: it.x, y: it.y, prev: null }; this.anim.set(it.key, a); }
    a.seen = this.frames;
    const jump = Math.hypot(it.x - a.x, it.y - a.y) > s * 1.5; // teleport: no blur streak across the field
    a.x = it.x; a.y = it.y; if (jump) { a.prev = null; a.feet = null; }
    a.yaw = Q.slerp(a.yaw, target, 1 - Math.exp(-dt * 16));
    a.turn = Q.rot(a.yaw, [1, 0, 0])[0]; if (Math.abs(a.turn) < .08) a.turn = a.turn < 0 ? -.08 : .08;
    const still = p.frozen > 0 || p.rag, hopY = p.rag ? p.rag.h * C3 : p.kind === 'balloon' || still ? 0 : Math.abs(Math.sin(it.hop)) * 8;
    let q = Q.mul(a.yaw, Q.axis(1, 0, 0, still ? 0 : Math.sin(it.hop) * .13));              // waddle
    if (p.flying || p.rag) q = Q.mul(Q.axis(0, S3, C3, -p.spin), q);                                 // tumble around the view axis
    // screen position -> ground depth + height
    let z = (it.base + .72 * s - G3_HZ) / S3;
    if (p.kind === 'balloon') z += 130; if (p.tornado) z += 40;
    if (p.flying) { a.gz = Math.max(a.gz || z, (it.y - G3_HZ) / S3 + 1); z = a.gz; } else a.gz = z;
    const sy = it.y - (hopY), h = (G3_HZ + z * S3 - sy) / C3, o = [it.x, h, z], sq = p.squash || 0, sx = 1 + sq * .12, syq = 1 - sq * .1, w = (p.wobble || 0) * .012;
    const at = l => V3.add(o, Q.rot(q, [l[0] * s * sx, l[1] * s * syq, l[2] * s]));
    const parts = [
      { c: at([.1, .0625, 0]), q, r: [.75 * s * sx, .6 * s * syq, .6 * s] },
      { c: at([-.55, -.3, .27]), q, r: [.3 * s * (1 + w), .3 * s * (1 - w), .3 * s] },
      { c: at([-.55, -.3, -.27]), q, r: [.3 * s * (1 - w), .3 * s * (1 + w), .3 * s] }];
    const legs = it.i === 0 ? this.legs(it, a, at, q, s, h, dt) : [];
    const cur = [...parts, ...legs], prev = a.prev && a.prev.length === cur.length ? a.prev : cur;
    a.prev = cur; return { it, parts: cur, prev, body: parts, o, q };
  },
  legs(it, a, at, q, s, h, dt) {
    const p = it.p, fwd = Q.rot(q, [1, 0, 0]), hips = [at([-.16, -.42, .14]), at([.2, -.42, -.14])], l = .34 * s, out = [];
    const air = p.flying || p.kind === 'balloon' || p.tornado || h > 1.6 * s;
    if (!a.feet) a.feet = hips.map(k => ({ pos: [k[0], 0, k[2]], t: 1, from: null }));
    hips.forEach((hip, i) => {
      const f = a.feet[i], other = a.feet[1 - i], lead = clamp((p.vx || 0) * .07, -.35 * s, .35 * s), leadZ = clamp((p.vy || 0) * .09, -.3 * s, .3 * s);
      const rest = [hip[0] + lead, 0, hip[2] + leadZ];
      if (p.rag) { // limp legs: each foot is a weight on a string
        const v = f.vel || (f.vel = [0, 0, 0]), old = f.pos; v[1] -= 1500 * dt;
        let n = V3.add(old, V3.mul(v, dt)); n[1] = Math.max(n[1], 0);
        const d = V3.sub(n, hip), dl = V3.len(d); if (dl > l * 1.9) n = V3.add(hip, V3.mul(d, l * 1.9 / dl));
        if (dt > 0) f.vel = V3.mul(V3.sub(n, old), clamp(.96 / dt, 0, 200)); f.pos = n; f.t = 1;
      } else if (air) { f.pos = V3.add(hip, Q.rot(q, [Math.sin(clock * 5 + i * 3) * .15 * s, -.5 * s, 0])); f.t = 1; }
      else {
        if (Math.abs(f.pos[1]) > 1 && f.t >= 1) f.pos = [...rest];
        const off = Math.hypot(f.pos[0] - rest[0], f.pos[2] - rest[2]);
        if (off > 2.2 * s) { f.pos = [...rest]; f.t = 1; }
        else if (f.t >= 1 && off > .24 * s && (other.t >= .55 || off > .6 * s)) { f.t = 0; f.from = [...f.pos]; }      // lift this foot
        if (f.t < 1) { f.t = Math.min(1, f.t + dt / .13); const e = f.t * f.t * (3 - 2 * f.t); f.pos = [0, 1, 2].map(c => f.from[c] + (rest[c] - f.from[c]) * e); f.pos[1] = Math.sin(f.t * Math.PI) * .16 * s; }
      }
      let foot = [f.pos[0], f.pos[1] + .07 * s, f.pos[2]];
      const d = V3.sub(foot, hip), dl = V3.len(d); if (dl > l * 1.98) foot = V3.add(hip, V3.mul(d, l * 1.98 / dl));
      const knee = ik2(hip, foot, l, l, fwd), seg = (A, B, r) => ({ c: V3.mul(V3.add(A, B), .5), q: Q.fromY(V3.sub(B, A)), r: [r * s, V3.len(V3.sub(B, A)) * .62, r * s], leg: 1 });
      out.push(seg(hip, knee, .085), seg(knee, foot, .07), { c: V3.add(foot, V3.mul(fwd, .06 * s)), q, r: [.15 * s, .075 * s, .095 * s], leg: 2 });
    });
    return out;
  },

  // Fries, croquettes and cartons of fries. Each prop: { bs, col, ray: ellipsoids for the ray tracer, parts }.
  props() {
    const out = [], I = [0, 0, 0, 1], FRY = [.90, .54, .10], GLOW = [.16, .085, .012], YAW = Q.axis(0, 1, 0, -.8), tiltZ = a => Q.mul(Q.axis(0, 0, 1, -a), YAW), // turned so one side catches the sun; fried potato lets a little light through
      up = (x, sy, z) => [x, (G3_HZ + z * S3 - sy) / C3, z];
    const potatoList = state === 'intro' ? [] : potatoes;
    for (const p of potatoList) {
      if (p.dead || (p.kind !== 'croquette' && p.kind !== 'fry')) continue;
      p.g3 = true; const parts = [], s = p.size;
      if (p.kind === 'croquette') {
        const z = (p.y + .65 * s - G3_HZ) / S3, c = up(p.x, p.y - Math.abs(Math.sin(p.hop)) * 5, z), q = Q.axis(1, 0, 0, Math.sin(p.hop) * .3), f = p.facing;
        parts.push({ m: 'mPotato', c, q, r: [.98 * s, .52 * s, .5 * s], alb: [.52, .20, .045], rough: .78, bump: 1.6 });
        for (const d of [-1, 1]) { const st = Math.sin(p.hop) * d * .2 * s; parts.push({ m: 'mRound', c: [p.x + d * .4 * s + st, .12 * s + Math.max(0, st) * .5, z + d * .1 * s], q: I, r: [.2 * s, .11 * s, .14 * s], alb: [.09, .04, .018], rough: .4 }); }
        out.push({ p, parts, bs: [...c, s], col: [.52, .20, .045], ray: [parts[0]] });
      } else {
        const k = s / 30, z = (p.y + 30 * k - G3_HZ) / S3, a = Math.sin(p.hop) * .2, hop = Math.abs(Math.sin(p.hop)) * 6, c = up(p.x + 2 * k * a, p.y - hop - 2 * k, z), leg = Math.sin(p.hop) * 6 * k;
        parts.push({ m: 'mBox', c, q: tiltZ(a), r: [6.5 * k, 26 * k, 6 * k], alb: FRY, rough: .45, bump: .5, emi: GLOW });
        for (const d of [-1, 1]) parts.push({ m: 'mRound', c: [p.x + d * 5 * k + d * leg, 5 * k, z], q: I, r: [5 * k, 5 * k, 4 * k], alb: [.42, .22, .03], rough: .6 });
        out.push({ p, parts, bs: [...c, 28 * k], col: FRY, ray: [{ c, q: tiltZ(a), r: [9 * k, 28 * k, 8 * k] }] });
      }
    }
    for (const pl of piles) {
      const g = clamp(pl.t, .01, 1), z = (pl.y + 22 - G3_HZ) / S3, parts = [], c = [pl.x, 22 * g, z];
      parts.push({ m: 'mBox', c, q: YAW, r: [17 * g, 22 * g, 15 * g], alb: [.72, .03, .022], rough: .3, emi: [.05, .001, .001] });
      for (let i = 0; i < 12; i++) { const a = (i % 6 - 2.5) * .15 + (i > 5 ? .06 : 0), q = tiltZ(a), len = (19 + (i * 7) % 6) * g; parts.push({ m: 'mBox', c: V3.add([pl.x, 26 * g, z + (i > 5 ? 6 : -4) * g], Q.rot(q, [0, len, 0])), q, r: [3.6 * g, len, 3.4 * g], alb: FRY, rough: .42, bump: .5, emi: GLOW }); }
      out.push({ p: pl, parts, bs: [...c, 48 * g], col: [.62, .025, .02], ray: [{ c, q: I, r: [23 * g, 24 * g, 13 * g] }, { c: [pl.x, 56 * g, z], q: I, r: [24 * g, 16 * g, 9 * g] }] });
    }
    return out;
  },
  inst(mesh, e, e0, o) { // append one instance: 8 vec4 attributes
    this[mesh].list.push(...e.c, o.seed, ...e0.c, o.self, ...e.r, o.obj, ...e.q, ...e0.q, ...o.alb, o.rough, ...o.emi, o.metal, o.bump, o.frost, o.wet, 0);
  },

  material(p) {
    let [skin] = p.kind === 'boss' ? BOSSES[p.bossType].skin : p.kind === 'stack' ? SKINS.normal : SKINS[p.kind] || SKINS.normal;
    const cook = COOK_AT[p.kind] ? Math.min(1, p.hits / COOK_AT[p.kind]) : 0, c = hexLin(skin), m = { alb: c, mat: [.62, 0, 1, 0], emi: [0, 0, 0] };
    if (cook) m.alb = c.map((v, i) => v + ([.80, .36, .045][i] - v) * cook * .8);
    if (p.kind === 'golden') { m.mat = [.22, .9, .35, 0]; m.alb = [1, .50, .06]; const g = .34 + .1 * Math.sin(clock * 5); m.emi = [g, g * .5, g * .04]; }
    if (p.kind === 'mirror') { m.mat = [.04, 1, 0, 0]; m.alb = [.92, .95, 1]; }
    if (p.kind === 'bomb') { m.mat = [.28, .55, .15, 0]; if (p.life < 3 && Math.sin(p.life * 20) > 0) m.emi = [1.6, .1, .04]; }
    if (p.frozen > 0) { m.mat = [.12, 0, .3, 1]; m.emi = [.02, .05, .08]; }
    if (COOK_AT[p.kind] && p.hits && p.hits >= COOK_AT[p.kind] - 1) { const g = .5 + .2 * Math.sin(clock * 9); m.emi = [g, g * .28, g * .03]; } // nearly done: glowing hot
    return m;
  },

  render() {
    const gl = this.gl, dt = clamp(clock - this.last, 0, .1); this.last = clock; this.frames++;
    this.adapt();
    const k = Math.min(1.5, DPR) * this.scale; this.size(Math.max(64, Math.round(W * k)), Math.max(64, Math.round(H * k)));
    const f = rules.field || save.field, field = { kitchen: 1, wiesn: 2, keller: 3 }[f] || 0, cellar = field === 3, night = rules.night && (state === 'play' || state === 'paused');
    // time of day: a round runs from midday into the sunset
    const inRound = state === 'play' || state === 'paused' || state === 'over';
    let el = 34; if (inRound) el = timed() ? 56 - 53.5 * clamp(elapsed / rules.time, 0, 1) ** .75 : 34 + 21 * Math.cos(elapsed / 35);
    if (field === 1) el = Math.max(el, 32);
    // The sky and the light colour follow the real sun down to 2.5 degrees; the shadow direction stops at 15 so shadows stay readable.
    const az = 1.25, E = 22, dirAt = d => { const r = d * Math.PI / 180; return [-Math.sin(az) * Math.cos(r), Math.sin(r), -Math.cos(az) * Math.cos(r)]; }, skySun = dirAt(el), sun = dirAt(Math.max(el, 15));
    let cSun = sunTransmittance(skySun).map(v => v * E * .34), zen = rayleighSky([0, 1, 0], skySun).map(v => v * E * 2.2), hor = rayleighSky(V3.mul([-.55, .12, -.85], 1 / 1.02), skySun).map(v => v * E * 1.1);
    const storm = weather && (weather.type === 'storm' || weather.type === 'rain'), sunE = [E * 2, E * 2, E * 2];
    const grey = (c, a) => { const l = c[0] * .3 + c[1] * .6 + c[2] * .1; return c.map(v => v + (l - v) * a); };
    if (storm) { cSun = grey(cSun, .5).map(v => v * .3); zen = grey(zen, .6); hor = grey(hor, .6); }
    if (field === 1) { zen = [.75, .68, .58]; hor = [.8, .72, .6]; }
    if (night) { cSun = [.35, .5, .95]; zen = zen.map(v => v * .12); hor = hor.map(v => v * .12); sunE.fill(E * .1); }
    if (cellar) { cSun = [0, 0, 0]; zen = [.075, .062, .055]; hor = [.05, .042, .036]; }
    // exposure keeps a mid-grey ground at the same brightness all day
    const lum = c => c[0] * .2126 + c[1] * .7152 + c[2] * .0722, key = lum(cSun) * Math.max(.22, sun[1]) * .8 + lum(zen) * .8;
    const exposure = cellar ? 1.25 : night ? .95 : .92 / Math.max(.3, key) ** .8;
    if (flash > 0 && !save.a11y.noFlash) zen = zen.map(v => v + flash * 6);

    const poses = this.list().map(it => this.pose(it, dt));
    if (this.frames % 120 === 0) for (const [key, a] of this.anim) if (a.seen < this.frames - 60) this.anim.delete(key);
    // emitters: glowing things light the ground, the potatoes and the air
    const em = []; const emit = (pos, reach, col) => { if (em.length < G3_MAXE) em.push([pos, reach, col]); };
    const ground = (x, y, h) => [x, h, (y + h * C3 - G3_HZ) / S3];
    if (cellar) { const fl = 1 + .08 * Math.sin(clock * 13) + .05 * Math.sin(clock * 29); emit(ground(mouse.x, mouse.y, 120), 270, [3.4 * fl, 2.0 * fl, .85 * fl]); }
    const mats = poses.map(po => this.material(po.it.p));
    poses.forEach((po, i) => {
      const p = po.it.p, e = mats[i].emi;
      if (p.kind === 'bomb') { const sp = 1.1 + Math.random() * .7; emit(V3.add(po.o, [p.size * .1, p.size * 1.15, 0]), 70, [2.6 * sp, 1.1 * sp, .25 * sp]); }
      else if (e[0] > .15) emit(V3.add(po.o, [0, 10, p.size * .5]), p.size * 1.1, V3.mul(e, p.kind === 'golden' ? 1.6 : 1.3));
    });
    for (const pk of pickups) emit(ground(pk.x, pk.y, 20), 60, [1.1, .95, .45]);
    // ray-tracing scene
    const props = this.props(), traced = props.slice(0, G3_MAXP - poses.length), n = poses.length + traced.length, hand = state === 'play' && !cellar && n < G3_MAXP + 1, NP = n + (hand ? 1 : 0), M = G3_MAXP + 1;
    const BS = new Float32Array(M * 4), EC = new Float32Array(M * 12), EQ = new Float32Array(M * 12), ER = new Float32Array(M * 9), COL = new Float32Array(M * 3);
    const putE = (i, e) => { EC.set(e.c, i * 4); EQ.set(e.q, i * 4); ER.set(e.r, i * 3); };
    poses.forEach((po, i) => { BS.set([...po.o, po.it.p.size * 1.02], i * 4); COL.set(mats[i].alb, i * 3); po.body.forEach((e, j) => putE(i * 3 + j, e)); });
    traced.forEach((pr, i) => { const o = poses.length + i; pr.obj = o; BS.set(pr.bs, o * 4); COL.set(pr.col, o * 3); for (let j = 0; j < 3; j++) putE(o * 3 + j, pr.ray[j] || { c: [0, -9e4, 0], q: [0, 0, 0, 1], r: [1, 1, 1] }); });
    if (hand) { // the hand hovers over the field and casts a shadow too
      const o = ground(mouse.x, mouse.y, 60 - mouse.down * 35), I = [0, 0, 0, 1]; BS.set([...o, 60], n * 4); COL.set([.9, .6, .42], n * 3);
      putE(n * 3, { c: o, q: I, r: [24, 10, 26] }); putE(n * 3 + 1, { c: V3.add(o, [-8, 0, -34]), q: I, r: [20, 7, 18] }); putE(n * 3 + 2, { c: V3.add(o, [14, 0, 40]), q: I, r: [18, 12, 22] });
    }
    const EP = new Float32Array(G3_MAXE * 4), EL = new Float32Array(G3_MAXE * 3); em.forEach(([p, r, c], i) => { EP.set([...p, r], i * 4); EL.set(c, i * 3); });

    const wet = weather && ['rain', 'storm'].includes(weather.type) ? 1 : 0, snow = weather && weather.type === 'snow' ? 1 : 0;
    this.wet = (this.wet || 0) + (wet - (this.wet || 0)) * Math.min(1, dt * 1.2); this.snow = (this.snow || 0) + (snow - (this.snow || 0)) * Math.min(1, dt * .8);
    const common = (pr, w, h) => {
      gl.useProgram(pr.p); const u = pr.u;
      gl.uniform2f(u.uRes, w, h); gl.uniform2f(u.uView, W, H); gl.uniform1f(u.uHZ, G3_HZ); gl.uniform1f(u.uTime, clock % 1000); gl.uniform1f(u.uWet, this.wet); gl.uniform1f(u.uSnow, field === 1 || cellar ? 0 : this.snow);
      gl.uniform1i(u.uField, field); gl.uniform1i(u.uNP, NP); gl.uniform1i(u.uNE, em.length); gl.uniform3fv(u.uSunDir, sun); gl.uniform3fv(u.uSkySun, skySun); gl.uniform3fv(u.uSun, cSun); gl.uniform3fv(u.uZen, zen); gl.uniform3fv(u.uHor, hor);
      gl.uniform4fv(u.uBS, BS); gl.uniform4fv(u.uEC, EC); gl.uniform4fv(u.uEQ, EQ); gl.uniform3fv(u.uER, ER); gl.uniform3fv(u.uCol, COL); gl.uniform4fv(u.uEP, EP); gl.uniform3fv(u.uEL, EL);
      return u;
    };
    // 1. HDR scene + velocity
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fMS); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, 0, this.w, this.h);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(this.empty);
    let u = common(this.pGround, this.w, this.h); gl.uniform3fv(u.uSunE, sunE); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    u = common(this.pMesh, this.w, this.h);
    const blur = save.gfx.blur && dt > 0 ? k * Math.min(3, (1 / 45) / dt) : 0; gl.uniform1f(u.uVelK, blur);
    for (const m of this.meshes) m.list.length = 0;
    const wetK = field === 1 || cellar ? 0 : this.wet, zero = [0, 0, 0];
    poses.forEach((po, i) => {
      const p = po.it.p, m = mats[i], red = hurtLin().map((v, c) => m.alb[c] + (v - m.alb[c]) * p.redness * .75 * (po.it.i ? 0 : 1)), [rough, metal, bump, frost] = m.mat;
      po.parts.forEach((e, j) => {
        const cheek = j === 1 || j === 2, o = { seed: (p.id * 7.3 + po.it.i * 3) % 50, self: j < 3 ? i * 3 + j : -1, obj: i, alb: cheek ? red : m.alb, rough, metal, bump: bump * (cheek ? .45 : 1), frost, wet: wetK, emi: m.emi };
        if (cheek && p.armored) Object.assign(o, { alb: [.72, .76, .8], rough: .2, metal: 1, bump: 0, emi: zero });
        else if (e.leg === 2) Object.assign(o, { alb: [.09, .04, .018], rough: .35, metal: 0, bump: 0, emi: zero });
        else if (e.leg) Object.assign(o, { alb: m.alb.map(v => v * .6), rough: Math.max(rough, .5), metal: metal * .5, bump: .3, emi: zero });
        this.inst(j === 0 ? 'mPotato' : 'mRound', e, po.prev[j], o);
      });
    });
    props.forEach((pr, i) => {
      const prev = pr.p.g3prev && pr.p.g3prev.length === pr.parts.length ? pr.p.g3prev : pr.parts; pr.p.g3prev = pr.parts;
      pr.parts.forEach((e, j) => this.inst(e.m, e, prev[j], { seed: (i * 5.1 + j * 1.7) % 50, self: j === 0 && pr.obj !== undefined ? pr.obj * 3 : -1, obj: pr.obj === undefined ? -1 : pr.obj, alb: e.alb, rough: e.rough, metal: 0, bump: e.bump || 0, frost: 0, wet: wetK, emi: cellar ? zero : e.emi || zero }));
    });
    this.stats = { drawCalls: 0, instances: 0, grass: 0 };
    for (const m of this.meshes) {                       // one draw call per mesh type
      const cnt = m.list.length / 32; if (!cnt) continue;
      gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.list), gl.DYNAMIC_DRAW);
      gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, cnt); this.stats.drawCalls++; this.stats.instances += cnt;
    }
    if (field === 0) {                                   // grass, thinner when the resolution had to be lowered
      const dens = (this.scale > .9 ? 1 : this.scale > .6 ? .6 : .3) * Math.min(1, 16000 / (W * (H - G3_HZ) / 105)), gx = Math.floor(W / 13 * Math.sqrt(dens)), gy = Math.floor((H - G3_HZ) / 8 * Math.sqrt(dens));
      u = common(this.pGrass, this.w, this.h); gl.uniform2f(u.uGrid, gx, gy); gl.bindVertexArray(this.empty);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 9, gx * gy); this.stats.drawCalls++; this.stats.grass = gx * gy;
    }
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fMS);
    [this.fHdr, this.fVel].forEach((t, i) => { gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); });
    // 2. volumetric light
    gl.bindVertexArray(this.empty); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fVol); gl.viewport(0, 0, this.vw, this.vh);
    u = common(this.pVol, this.vw, this.vh); gl.uniform1f(u.uDens, cellar ? .0007 : field === 1 ? .0005 : .00042 * (.35 + .65 * Math.min(1, skySun[1] / .45))); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // 3. motion blur, light shafts, ACES
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); gl.useProgram(this.pFinal.p); u = this.pFinal.u;
    [this.tHdr, this.tVel, this.tVol].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i([u.uHdr, u.uVel, u.uVol][i], i); });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform2f(u.uRes, this.w, this.h); gl.uniform2f(u.uPx, 1 / this.w, 1 / this.h); gl.uniform1f(u.uExp, exposure); gl.uniform1f(u.uBlur, blur > 0 ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.bmp) this.bmp.close();
    this.bmp = this.cv.transferToImageBitmap();
  },

  // Lower the 3D resolution on slow graphics chips, and switch back to 2D if even that is not enough.
  adapt() {
    const now = performance.now(), ms = now - (this.t || now); this.t = now;
    if (G3_FIXED || document.hidden || ms > 250 || ms <= 0 || (save.gfx.fps && save.gfx.fps < 60) || this.frames < 30) return;
    this.avg = (this.avg || 16) * .95 + ms * .05; if (++this.slow < 60 || this.avg < 22) return;
    this.slow = 0;
    if (this.scale > .45) { this.scale *= .8; this.avg = 16; }
    else if (this.avg > 40) { save.gfx.r3d = 0; persist(); toast('🖥️ ' + TT('3D-Grafik aus: zu langsam auf diesem Gerät', '3D graphics off: too slow on this device')); }
  },

  stampRect(p, x, y, w, h) { // same for fries and croquettes
    const base = ctx.getTransform(), kx = this.bmp.width / W, ky = this.bmp.height / H;
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(w, h) / 2); ctx.clip();
    const x1 = clamp(x, 0, W), y1 = clamp(y, 0, H), x2 = clamp(x + w, 0, W), y2 = clamp(y + h, 0, H);
    if (x2 > x1 && y2 > y1) ctx.drawImage(this.bmp, x1 * kx, y1 * ky, (x2 - x1) * kx, (y2 - y1) * ky, x1, y1, x2 - x1, y2 - y1);
    ctx.restore(); ctx.setTransform(base);
  },
  // Redraw the 3D pixels of one potato over whatever 2D was drawn before it (correct front-to-back order).
  stamp(p) {
    const s = p.size * 1.03, base = ctx.getTransform(), hopY = p.rag ? -p.rag.h * C3 : p.kind === 'balloon' || p.frozen > 0 ? 0 : -Math.abs(Math.sin(p.hop)) * 8, t = this.turnOf(p), wx = Math.hypot(.75 * t, .6 * Math.sqrt(1 - t * t));
    ctx.save(); ctx.translate(p.x, p.y); if (p.flying) ctx.rotate(p.spin); ctx.translate(0, hopY); if (p.rag) ctx.rotate(p.spin);
    ctx.beginPath(); ctx.ellipse(.1 * s * t, -.05 * s, wx * s, .6 * s, 0, 0, Math.PI * 2);
    for (const o of [-1, 1]) { ctx.moveTo((-.55 * t + .3) * s, (.25 + o * .17) * s); ctx.arc(-.55 * s * t, (.25 + o * .17) * s, .3 * s, 0, Math.PI * 2); }
    ctx.setTransform(base); ctx.clip();
    const r = p.size * 1.1, x = clamp(p.x - r, 0, W), y = clamp(p.y + hopY - r - 8, 0, H), x2 = clamp(p.x + r, 0, W), y2 = clamp(p.y + hopY + r + 8, 0, H), kx = this.bmp.width / W, ky = this.bmp.height / H;
    if (x2 > x && y2 > y) ctx.drawImage(this.bmp, x * kx, y * ky, (x2 - x) * kx, (y2 - y) * ky, x, y, x2 - x, y2 - y);
    ctx.restore();
  },
};
const S3 = .6, C3 = .8, G3_HZ = 90, G3_FIXED = /[?&](shots|trailer|bench)=/.test(location.search);
const hexCache = {};
function hexLin(h) {
  if (hexCache[h]) return hexCache[h];
  const s = h.length === 4 ? h.slice(1).split('').map(c => c + c).join('') : h.slice(1);
  return (hexCache[h] = [0, 2, 4].map(i => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2));
}
const hurtLin = () => save.a11y.colorblind ? [.02, .16, .8] : [.95, .03, .05];
const use3D = p => G3.on && p.g3 && !p.portrait;

const _drawBackground3 = drawBackground;
drawBackground = () => {
  if (ctx !== mainCtx || !G3.active()) return _drawBackground3();
  try { G3.render(); } catch (e) {
    G3.ok = G3.on = false; G3.lastErr = String(e.stack || e);
    if (G3.gl.isContextLost() && (G3.retries = (G3.retries || 0) + 1) <= 3) setTimeout(() => { G3.trash = []; G3.w = G3.h = 0; G3.ok = null; }, 3000); // driver reset: start over
    if (window.desktop) window.desktop.logError(G3.lastErr); return _drawBackground3(); }
  ctx.drawImage(G3.bmp, 0, 0, W, H);
};

// ---------- settings ----------
const _settings3 = SCREENS.settings;
SCREENS.settings = () => {
  const opt = (k, v, label) => `<button class="small ${save.gfx[k] === v ? 'active' : ''}" data-act="gfx" data-k="${k}" data-v="${v}">${label}</button>`;
  const row = (k, label) => `<div class="slider"><span>${label}</span><div class="row tabs">${opt(k, 1, TT('An', 'On'))}${opt(k, 0, TT('Aus', 'Off'))}</div></div>`;
  const extra = row('r3d', '✨ ' + TT('3D-Grafik', '3D graphics')) + (save.gfx.r3d ? row('blur', '💨 ' + TT('Bewegungsunschärfe', 'Motion blur')) : '');
  return _settings3().replace(backBtn(), extra + backBtn());
};
{ const _gfx = ACTIONS.gfx; ACTIONS.gfx = d => { if (d.k === 'r3d') { G3.scale = 1; G3.avg = 16; G3.slow = 0; if (G3.ok === false) G3.ok = null; } _gfx(d); }; }
