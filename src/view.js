// Eden view: an isometric valley painted from the engine's state.
// The engine decides what happens in each step of time (about half a month). This view turns every step into a
// stretch of visible life: people walk out, pick, fish, carry and build, children play, babies ride on hips;
// animals graze in little hops, rest together, follow their mothers, flee and hunt. Whatever changes in the
// world grows, fades, melts or crossfades into its new state; nothing pops in or out.
(function () {
const TW = 64, TH = 32, CLIFF = 46, TICK_MS = 20000, DAY = 4, TS = TICK_MS / 1000;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ease = k => k * k * (3 - 2 * k);
const SMALL = 4;   /* small children (the tot sprite) until this age; grown at the species' mature age (8 for people) */
const qs = new URLSearchParams(location.search), seed = +(qs.get('seed') || 1 + Math.floor(Math.random() * 9999));
/* the look test (2026-11-28): every change of the new look is behind this, so the classic look stays as it was */
const NEWLOOK = window.EDEN_LOOK === 'new';
/* the panel's words in the player's language, and a picture on every card (src/lang.js) */
const L = window.EdenLang || { pt: false, t: (x, ...a) => x.replace(/%(\d)/g, (m, i) => a[i - 1]), need: (k, w) => w, needWord: (k, w) => w, have: (k, w) => w, haveWord: (k, w) => w, idea: (k, w) => w };
/* the look test: a crisp smaller copy of a picture, made once and kept (A.shrink), and of a whole look of a creature
   (frames, poses, their width and height) */
const shrunkPics = new WeakMap();
const shrunkPic = (c, f) => { let m = shrunkPics.get(c); if (!m) shrunkPics.set(c, m = A.shrink(c, f)); return m; };
const shrunkDeep = (v, f) => {
  if (!v || typeof v !== 'object') return v;
  if (v.getContext) return shrunkPic(v, f);
  if (Array.isArray(v)) return v.map(o => shrunkDeep(o, f));
  const o = {}; for (const k in v) if (typeof v[k] !== 'function') o[k] = shrunkDeep(v[k], f);
  if (o.r && o.r[0] && o.r[0].getContext) { o.w = o.r[0].width; o.h = o.r[0].height; }
  return o;
};
let landKept = ''; try { landKept = localStorage.getItem('eden.land') || ''; } catch (e) { /* no storage: the address decides */ }
const landQ = qs.get('land') || landKept || 'wide';
let bandsKept = 0; try { bandsKept = +localStorage.getItem('eden.bands') || 0; } catch (e) { /* no storage */ }
const bandsQ = Math.max(1, Math.min(6, +(qs.get('bands') || bandsKept || 1)));   /* how many bands of people begin on the land */
/* how ideas come: shown by the player (the hand's ideas; nothing new is known unless shown), or worked out by the people alone as well ('idle') */
let inventKept = ''; try { inventKept = localStorage.getItem('eden.invent') || ''; } catch (e) { /* no storage */ }
const inventQ = (qs.get('invent') || inventKept || 'hand') === 'idle' ? 'idle' : 'hand';
/* a saved valley is taken up again when the opening card's Continue was pressed (or ?continue=1); otherwise a new one is made */
let saved = null;
try {
  if (qs.get('continue') === '1' || sessionStorage.getItem('eden.continue')) {
    saved = localStorage.getItem('eden.save');
    sessionStorage.removeItem('eden.continue');
  }
} catch (e) { /* no storage */ }
let loaded = null; if (saved) { try { loaded = Eden.load(saved); } catch (e) { console.warn('the saved valley could not be loaded; starting a new one', e); } }
/* a turn of the seasons takes up to this many times as long as a year of a life (midsummer); winter keeps its old length */
const yearQ = clamp(+(qs.get('yearK') || 3), 1, 8);
const sizeQ = clamp(+(qs.get('size') || (landQ === 'wide' ? 192 : 96)), 24, 256);   /* the wide country is four times the ground of the others */   /* the map, in tiles a side */
const W = loaded || Eden.create(seed, { resettle: true, startT: 0.3, dayCycle: DAY, family: true, land: landQ, size: sizeQ, yearK: yearQ, age: 'wood', human: 6, bands: bandsQ, startWith: inventQ === 'hand' ? [] : ['fire'], kit: inventQ === 'hand' ? 'none' : undefined, invent: inventQ === 'hand' ? 'hand' : undefined }), N = W.N, S = W.S, A = EdenArt.build();
/* the dark test (?dark=1): a look test of night held back by fire. View only; the simulation is untouched.
   ?year=3 runs the valley on to that year before it is shown. */
const DARKQ = qs.get('dark') === '1', aheadQ = clamp(+(qs.get('year') || 0), 0, 300);
if (aheadQ > 0 && !loaded) { for (let n = 0; S.cal < aheadQ && n < 24 * 9 * aheadQ + 50; n++) W.tick(); }
/* TIME AWAY. The valley goes on a little while the game is shut, far slower than while it is watched: for each hour away two days pass (AWAY_PER_HOUR
   steps), from half an hour on, and never more than twelve days however long the absence (AWAY_CAP). What came of it is told on a card when the game
   is carried on. Planned on purpose (the numbers are mine: the owner asked for something to come back to) */
const AWAY_PER_HOUR = 8, AWAY_CAP = 48, AWAY_MIN_H = 0.5;
let away = null;
if (loaded && !window.EDEN_NOSAVE) { try { const at = +(qs.get('awayH') ? Date.now() - (+qs.get('awayH')) * 3600000 : localStorage.getItem('eden.savedAt')) || 0, hours = at ? (Date.now() - at) / 3600000 : 0;
    if (hours >= AWAY_MIN_H) { const n = Math.min(AWAY_CAP, Math.round(hours * AWAY_PER_HOUR)), T = S.tribe, pop0 = S.popPeople, born0 = T.born || 0, dead0 = T.dead || 0, log0 = S.log.length, roofs0 = T.huts || 0;
      for (let i = 0; i < n; i++) W.tick(); S.fx.length = 0;
      away = { hours, days: n / DAY, pop0, pop: S.popPeople, born: (T.born || 0) - born0, died: (T.dead || 0) - dead0, roofs: (T.huts || 0) - roofs0, told: S.log.slice(log0).filter(e => e.first).map(e => e.text).slice(-3) }; } } catch (e) { console.warn('the time away could not be made up', e); } }
const OX = N * TW / 2, OY = 170, WW = N * TW, WH = OY + N * TH + CLIFF + 30;
const isoX = (x, y) => (x - y) * (TW / 2) + OX, isoY = (x, y) => (x + y) * (TH / 2) + OY;
const cellAt = (wx, wy) => { const u = (wx - OX) / (TW / 2), v = (wy - OY) / (TH / 2); return { x: (u + v) / 2, y: (v - u) / 2 }; };
const cv = document.getElementById('cv'), cx = cv.getContext('2d');
let dpr = 1, cam = { x: 0, y: 0, z: 2 }, speed = 1, paused = true, tool = 'hand', tickFrac = 0, now = 0, gameMs = 0;
const hash = (a, b) => { let n = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
let rs = seed * 31 + 7; const rnd = () => { rs = (Math.imul(rs, 1103515245) + 12345) & 0x7fffffff; return rs / 0x7fffffff; }, R = (a, b) => a + rnd() * (b - a);
/* water can be crossed on a bridge and nowhere else */
const crossing = new Uint8Array(N * N);
function syncCrossings() { crossing.fill(0); const T = S.tribe; for (const f of W.fords()) if (T.bridged[f.key]) for (const t of f.tiles) crossing[t] = 1; }
const isWater = (x, y) => { const xi = x | 0, yi = y | 0; return xi < 0 || yi < 0 || xi >= N || yi >= N || (W.water[yi * N + xi] === 1 && !crossing[yi * N + xi]); };
const mkC = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const FAR_DOT = (() => { const c = mkC(12, 7), g = c.getContext('2d'); g.fillStyle = 'rgba(70,52,38,.85)'; g.fillRect(1, 1, 10, 5); return c; })();

// ================================================================== the camp's fixed places
let T0 = S.tribe; const camp = { x: T0.x + 0.5, y: T0.y + 0.5 };   /* T0: the band being watched (the one whose fire is nearest the middle of the view) */
const fire = { x: camp.x + 0.55, y: camp.y + 0.15 }, store = { x: camp.x - 0.45, y: camp.y + 0.35 };
const seat = k => { const a = k * 2.1 + 0.4, r = 0.62 + (k % 3) * 0.16; return { x: fire.x + Math.cos(a) * r, y: fire.y + Math.sin(a) * r * 0.9 }; };
const campR = () => T0.sites.length > 6 ? 4.6 : 3.3;
/* every band's buildings, in a steady order (by the number each was given when begun), and every band's fence stakes as one */
const allSites = () => { const B = S.tribes; if (!B || B.length < 2) return T0.sites; const o = []; for (const b of B) for (const q of b.sites) o.push(q); return o.sort((p, q) => p.id - q.id); };
const allFence = () => { const B = S.tribes; if (!B || B.length < 2) return T0.fence; let F = null; for (const b of B) if (b.fence) { if (!F) F = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) if (b.fence[i]) F[i] = b.fence[i]; } return F; };

// ================================================================== ground: painted from the engine's fields, crossfaded, touched up locally while a power is held
// The ground lives in chunks of CT x CT tiles, one canvas each, so the map can be large. Every screen pixel belongs to
// exactly one tile and so to exactly one chunk; a chunk's canvas holds only its own pixels (the rest transparent), and the
// chunks are laid side by side with no seam. A chunk is repainted into one shared scratch image and crossfades from a copy
// of its old picture taken into a small pool of canvases.
const CT = 16, NC = Math.ceil(N / CT), CMX = 48, CW = CT * TW + 2 * CMX, CHT = CT * TH + CLIFF + 34;
const chunks = [];
for (let j = 0; j < NC; j++) for (let i = 0; i < NC; i++) {
  const ox = Math.floor(isoX(i * CT, (j + 1) * CT)) - CMX, oy = Math.floor(isoY(i * CT, j * CT)) - 2;
  chunks.push({ i, j, ox, oy, cv: null, ctx: null, stale: true, fade: null, painted: false });
}
const scratch = document.createElement('canvas').getContext('2d').createImageData(CW, CHT), px32 = new Uint32Array(scratch.data.buffer);
const fadePool = [];
const chunkOfPixel = (pxx, py) => {
  const v = (py - OY) / (TH / 2), u = (pxx - OX) / (TW / 2), fx = (u + v) / 2, fy = (v - u) / 2;
  if (fx < 0 || fy < 0) return -1;
  const tx = Math.min(N - 1, fx | 0), ty = Math.min(N - 1, fy | 0); return (ty >> 4) * NC + (tx >> 4);
};
/* paint a rectangle (chunk-local pixels) of one chunk into the scratch image; pixels of other chunks stay transparent */
function paintChunkRect(ch, x0, y0, x1, y1) {
  const k = ch.j * NC + ch.i; if (cbFor !== ch) chunkFields(ch);
  for (let y = y0; y < y1; y++) { const py = ch.oy + y; for (let x = x0; x < x1; x++) { const pxx = ch.ox + x; px32[y * CW + x] = pxx >= 0 && py >= 0 && pxx < WW && py < WH && chunkOfPixel(pxx, py) === k ? colorAt(pxx, py) : 0; } }
}
/* the speckle in the ground: a 512 x 512 tile of noise repeated over the whole land, so its size does not grow with the map */
const NT = 512, noise = new Uint8Array(NT * NT), noise2 = new Uint8Array(NT * NT);
{ let s = seed * 9301 + 7; const r = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s >>> 8 & 255; }; for (let i = 0; i < NT * NT; i++) { noise[i] = r(); noise2[i] = r(); } }
/* marks that give the ground a hand: tufts of grass (1 a lit blade, 2 the dark at its foot), short strokes of light on water
   (1 the stroke, 2 the darker line under it), and a soft patchiness for tone. All tile every NT pixels */
const tuft = new Uint8Array(NT * NT), wave = new Uint8Array(NT * NT), blot = new Uint8Array(NT * NT);
{ const put = (A, x, y, v) => { A[((y & (NT - 1)) * NT) | (x & (NT - 1))] = v; };
  for (let gy = 0; gy < NT; gy += 8) for (let gx = 0; gx < NT; gx += 16) {
    const h = hash(gx + seed, gy), h2 = hash(gy + 31, gx + seed);
    if (h < 0.5) { const x = gx + ((h2 * 12) | 0), y = gy + ((h * 2 * 5) | 0), tall = h2 > 0.5;
      put(tuft, x, y, 1); put(tuft, x + 2, y, 1); put(tuft, x + 1, y - 1, 1); if (tall) { put(tuft, x + 1, y - 2, 1); put(tuft, x + 3, y - 1, 1); }
      put(tuft, x, y + 1, 2); put(tuft, x + 1, y + 1, 2); put(tuft, x + 2, y + 1, 2); }
    if (h2 < 0.42) { const x = gx + ((h * 10) | 0), y = gy + ((h2 * 2.38 * 6) | 0), len = 3 + ((h * 97) % 5 | 0);
      for (let k = 0; k < len; k++) put(wave, x + k, y, 1); if (len > 4) { put(wave, x + len, y + 1, 1); put(wave, x + len + 1, y + 1, 1); }
      for (let k = 1; k < len - 1; k++) put(wave, x + k + 1, y + 2, 2); }
  }
  /* patchiness: coarse random values, smoothed between */
  const G = 32, M = NT / G, cell = (x, y) => hash((x % M) + 7, (y % M) + seed * 3), sm = t => t * t * (3 - 2 * t);
  for (let y = 0; y < NT; y++) for (let x = 0; x < NT; x++) { const cx = (x / G) | 0, cy = (y / G) | 0, u = sm(x / G - cx), v = sm(y / G - cy);
    blot[y * NT + x] = 255 * ((cell(cx, cy) * (1 - u) + cell(cx + 1, cy) * u) * (1 - v) + (cell(cx, cy + 1) * (1 - u) + cell(cx + 1, cy + 1) * u) * v); } }
const mulc = (c, f) => (0xff000000 | (Math.min(255, ((c >>> 16) & 255) * f) << 16) | (Math.min(255, ((c >>> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f)) >>> 0;
const rgb = h => { const n = parseInt(h.slice(1), 16); return 0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16); };
const C = {
  herb1: rgb('#f3e9b8'), herb2: rgb('#e9a3b4'), herb3: rgb('#5b78d6'), herb4: rgb('#f4f7ee'), deep: rgb('#3d7a8f'), mid: rgb('#4f93a3'), shal: rgb('#6fb0b5'), foam: rgb('#cfe9e4'), glint: rgb('#9fd3d0'), ice: rgb('#cfe6f2'), ice2: rgb('#eef7fb'), iceCrack: rgb('#a9cfe2'),
  bankLine: rgb('#5a4630'), sand: rgb('#d8c48a'), sandWet: rgb('#b59c68'),
  dry1: rgb('#cdb07a'),
  dry2: rgb('#b99a64'),
  earth1: rgb('#a5825a'),
  earth2: rgb('#8f6f4b'),
  wet1: rgb('#7a5c40'),
  wet2: rgb('#644a34'),
  mud: rgb('#553f2d'),
  puddle: rgb('#6f8f98'),
  puddle2: rgb('#8fb1b8'),
  gA: rgb('#86b24c'),
  gB: rgb('#79a645'),
  gHi: rgb('#a9cf63'),
  gLo: rgb('#5f8a3c'),
  lushA: rgb('#6da247'),
  lushB: rgb('#5f943f'),
  dryA: rgb('#b9b25a'),
  dryB: rgb('#a7a04e'),
  froA: rgb('#93a67c'),
  froB: rgb('#86996f'),
  shadeA: rgb('#4f7f3a'), shadeB: rgb('#447035'), flowerW: rgb('#fbf4e2'), flowerY: rgb('#f3d24f'), flowerP: rgb('#e08fb8'), flowerR: rgb('#d9523f'),
  snow: rgb('#f6f9fc'), snow2: rgb('#e3ebf5'), snow3: rgb('#cddaea'), frost: rgb('#dfeadf'),
  furrow: rgb('#5f4630'), tilled: rgb('#8c6c47'), crop1: rgb('#8fbf52'), crop2: rgb('#c2c957'), crop3: rgb('#e6c453'), stubble: rgb('#cdb06c'),
  yard1: rgb('#a3906a'), yard2: rgb('#968460'), floor: rgb('#7b6a4e'),
  pitRim: rgb('#8c7a62'), pit1: rgb('#6b5c4b'), pit2: rgb('#55493d'), pit3: rgb('#41372f'), pitFloor: rgb('#4f5a56'),
  ash: rgb('#3a3432'), ash2: rgb('#5a5350'), ember: rgb('#c9552c'), floodA: rgb('#6aa3b0'), floodB: rgb('#7bb2bb'),
  path1: rgb('#b49a6c'), path2: rgb('#a3875a'), pathEdge: rgb('#9a9a55'),
  kerb: rgb('#7d776c'), mortar: rgb('#6f6a60'), cob1: rgb('#b3aea2'), cob2: rgb('#a09b90'), cob3: rgb('#c2bdb1'), grav1: rgb('#bdb39a'), grav2: rgb('#a89e86'), grav3: rgb('#cfc6ae'),
  cl1: rgb('#8a6444'), cl2: rgb('#765338'), cl3: rgb('#5f412c'), cl4: rgb('#4a3222'), clEdge: rgb('#3a2619'), clGrass: rgb('#5f8a3c'),
  sandPeb: rgb('#dfd2a2'), sandWet2: rgb('#9c8456'), stone1: rgb('#9c988a'), stone2: rgb('#878376'), stone3: rgb('#b0aca0'),
  leafG: rgb('#cf9c3e'), leafR: rgb('#b25e34')
};
/* THE NEW LOOK'S GROUND (the look test, 2026-11-28): calm colours after Land & Liege. Bare earth and ways a soft grey-brown, water a
   dull teal with a thin pale edge in place of the white foam, snow white with a little blue, the flowers in the sward quieter */
if (NEWLOOK) Object.assign(C, {
  deep: rgb('#2f5759'), mid: rgb('#355e5f'), shal: rgb('#3f6967'), foam: rgb('#7f9f97'), glint: rgb('#4c7875'),
  ice: rgb('#c4d0d8'), ice2: rgb('#d9e1e7'), iceCrack: rgb('#9fb2c0'),
  bankLine: rgb('#3c4632'), sand: rgb('#8c8a6a'), sandWet: rgb('#7a785e'), sandPeb: rgb('#9e9c7c'), sandWet2: rgb('#696750'),
  dry1: rgb('#8e8166'), dry2: rgb('#837760'), earth1: rgb('#85785f'), earth2: rgb('#796d58'), wet1: rgb('#6f6553'), wet2: rgb('#655c4c'), mud: rgb('#5a5245'), puddle: rgb('#55706f'), puddle2: rgb('#62797a'),
  flowerW: rgb('#e4e0cf'), flowerY: rgb('#d2bb62'), flowerP: rgb('#c09aa8'), flowerR: rgb('#ad634f'),
  snow: rgb('#eef2f7'), snow2: rgb('#dfe5ee'), snow3: rgb('#cad3e0'), frost: rgb('#cfd8cf'),
  yard1: rgb('#958a72'), yard2: rgb('#887d68'), floor: rgb('#76695a'),
  floodA: rgb('#4f7a7c'), floodB: rgb('#5a8586'),
  path1: rgb('#958871'), path2: rgb('#877b67'), pathEdge: rgb('#7c7b5e'),
  grav1: rgb('#aaa391'), grav2: rgb('#999282'), grav3: rgb('#b7b09e'),
  stone1: rgb('#8b887c'), stone2: rgb('#7b786e'), stone3: rgb('#9c998d'), earthA: rgb('#857862'), earthB: rgb('#776b58'),
  leafG: rgb('#b89242'), leafR: rgb('#9e5834')
});
/* the new look's sward: one olive meadow, its tone nudged by how wet the ground is (dry olive-gold to lush), how grazed (a browner olive),
   the season (green; turning a dull straw as the days shorten and cool, and still so in a cold spring, in three steps; grey-green under
   frost) and the shade of trees, each pixel one of five close tones so the grass has a fine, even grain. Made once, read per pixel */
const MEAD = NEWLOOK ? (() => {
  const hex = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16)), mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
  const dry = hex('#6f7845'), mid = hex('#5e7843'), lush = hex('#52713e'), worn = hex('#6a704a'), fro = hex('#7d8670'), turned = hex('#7f7646'), TONE = [0.86, 0.94, 1, 1.06, 1.13];
  const L = new Uint32Array(5 * 4 * 8 * 8 * 5);
  for (let f = 0; f < 5; f++) for (let s = 0; s < 4; s++) for (let e = 0; e < 8; e++) for (let w = 0; w < 8; w++) {
    let c = w < 4 ? mix(dry, mid, w / 4) : mix(mid, lush, (w - 4) / 3); c = mix(c, worn, e / 7 * 0.75); c = f === 4 ? mix(c, fro, 0.75) : mix(c, turned, f / 3 * 0.8);
    c = [c[0] * (1 - 0.075 * s), c[1] * (1 - 0.065 * s), c[2] * (1 - 0.03 * s)];
    for (let t = 0; t < 5; t++) { const k = TONE[t]; L[((((f * 4 + s) * 8 + e) * 8 + w) * 5) + t] = (0xff000000 | (Math.min(255, c[2] * k) << 16) | (Math.min(255, c[1] * k) << 8) | Math.min(255, c[0] * k)) >>> 0; }
  }
  return L; })() : null;
/* the fields, smoothed to 8 samples a tile, are held only for the chunk being painted: CB x CB samples, its corner at cbx, cby */
const BN = N * 8, CB = 16 * 8,
  mkB = () => new Float32Array(CB * CB),
  bG = mkB(),
  bS = mkB(),
  bM = mkB(),
  bWt = mkB(),
  bF = mkB(),
  bT = mkB(),
  bFe = mkB(),
  bTr = mkB(),
  bSc = mkB(),
  bRd = mkB(),
  bKn = mkB(),
  bHt = mkB(),
  roadF = new Float32Array(N * N);
/* the new look's stony ground, smoothed like the rest */
const bRk = mkB();
const knownF = new Float32Array(N * N);
/* the ground a building takes: its whole lot is a trodden yard, the floor under the roof bare earth (1 = yard, 2 = floor) */
const lotMask = new Uint8Array(N * N);
function syncLots() { lotMask.fill(0); for (const q of allSites()) { if (q.kind === 'tent') continue; /* a tent is pitched on the grass: only a built house marks the ground under and round it */ const well = q.kind === 'well'; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = q.x + dx, y = q.y + dy; if (x < 0 || y < 0 || x >= N || y >= N) continue; const i = y * N + x; if (W.water[i]) continue; if (!dx && !dy) lotMask[i] = 2; else if (!well && !W.field[i]) lotMask[i] = Math.max(lotMask[i], 1); }
  /* the look test: in the new look the yard is meadow; only the ground before the door is worn. The door faces as the house is drawn: +y, or +x when mirrored (3, 4) */
  if (NEWLOOK && !well) { const toFire = (camp.x - camp.y) - (q.x - q.y), flip = toFire > 0.5 || (Math.abs(toFire) <= 0.5 && q.id % 2 === 1), x = q.x + (flip ? 1 : 0), y = q.y + (flip ? 0 : 1); if (x < N && y < N) { const i = y * N + x; if (lotMask[i] === 1) lotMask[i] = flip ? 4 : 3; } } } }
const scar = new Float32Array(N * N), waterF = new Float32Array(N * N), trail = new Float32Array(N * N), cellT = new Float32Array(N * N);
for (let i = 0; i < N * N; i++) waterF[i] = W.water[i];
let cbx = 0, cby = 0, cbFor = null;
function blurRect(src, dst, bx0, by0, bx1, by1) {
  bx0 = Math.max(cbx, bx0); by0 = Math.max(cby, by0); bx1 = Math.min(BN - 1, cbx + CB - 1, bx1); by1 = Math.min(BN - 1, cby + CB - 1, by1);
  for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) {
    const fx = (bx + 0.5) / 8 - 0.5,
      fy = (by + 0.5) / 8 - 0.5,
      x0 = clamp(Math.floor(fx), 0, N - 1),
      y0 = clamp(Math.floor(fy), 0, N - 1),
      x1 = Math.min(N - 1, x0 + 1),
      y1 = Math.min(N - 1, y0 + 1),
      u = clamp(fx - x0, 0, 1),
      v = clamp(fy - y0, 0, 1);
    dst[(by - cby) * CB + (bx - cbx)] = (src[y0 * N + x0] * (1 - u) + src[y0 * N + x1] * u) * (1 - v) + (src[y1 * N + x0] * (1 - u) + src[y1 * N + x1] * u) * v;
  }
}
const blur = (src, dst) => blurRect(src, dst, cbx, cby, cbx + CB - 1, cby + CB - 1);
/* make the smoothed fields those of one chunk (as the land is now) */
function chunkFields(ch) {
  cbx = ch.i * CB; cby = ch.j * CB; cbFor = ch;
  for (let i = 0; i < N * N; i++) knownF[i] = W.known[i];
  for (const [src, dst] of [[W.height, bHt], [knownF, bKn], [waterF, bWt], [W.fert, bFe], [roadF, bRd], [W.grass, bG], [W.snow, bS], [W.soil, bM], [W.flood, bF], [W.tree, bT], [trail, bTr], [scar, bSc]]) blur(src, dst);
  if (W.rock) blur(W.rock, bRk);
}
let gRipe = 0, gWarm = false, campOn = true, gPhase = 0;
/* the new look: how far the grass has turned (0 green to 3 straw) at a warmth, as the days shorten (from 13 degrees down to 6) or in a
   spring still cold (below 6 degrees); d dithers between the steps */
let gFall = false, gTurn = 0;
const seasonStep = (T, d) => { const k = gFall ? (13 - T) / 7 : (6 - T) / 5; return clamp((k * 3 + 0.5 + d) | 0, 0, 3); };
/* THE NEW LOOK'S FIELDS (look test): a household's sown tiles are one patch, ploughed in furrows that run the same way over the
   whole patch (along its longer side), coloured by where the crop is in its year: turned earth, green rows, gold, pale stubble,
   snow with the furrows showing through. Round the patch runs a headland of rough grass and low shrubs, or a dry-stone line on
   stony ground. fieldDir: per tile, which way that patch's furrows run (0 along x, 1 along y); set from the fields in startPaint */
const fieldDir = NEWLOOK ? new Uint8Array(N * N) : null;
const FC = NEWLOOK ? {
  earth: rgb('#7a6248'), earthHi: rgb('#8b7355'), earthLo: rgb('#5c4835'),
  sprout: rgb('#7f9348'), green: rgb('#6d8a3f'), greenHi: rgb('#7e9a4a'), greenLo: rgb('#55702f'),
  turn: rgb('#9a9a4c'), turnHi: rgb('#aaa758'), turnLo: rgb('#7f7f3c'),
  gold: rgb('#c2a35e'), goldHi: rgb('#d0b36d'), goldLo: rgb('#a58848'),
  stub: rgb('#b7a77a'), stubHi: rgb('#c6b78b'), stubLo: rgb('#998a62'),
  leaf: rgb('#4f7a35'), leafHi: rgb('#6a9444'),
  head: rgb('#808f4a'), head2: rgb('#738443'), weed: rgb('#a3a556'), weedY: rgb('#c9b85a'),
  shrub: rgb('#3f5a2b'), shrubHi: rgb('#557336'), shrubLo: rgb('#2c3f1e'),
  stone: rgb('#9a958a'), stoneHi: rgb('#b3aea2'), stoneLo: rgb('#6c675e'),
  twig: rgb('#77695a'), twigLo: rgb('#54493e'), snowF: rgb('#d4dce6'), snowR: rgb('#eef2f7')
} : null;
let fRow = 0;   /* what the last field pixel was: 0 a furrow, 1 the crop between, 2 headland grass, 3 a shrub (bare twigs in the snow), 4 a stone (stands out of the snow) */
function syncFieldDir() {
  const F = W.field, O = W.owner, seen = new Uint8Array(N * N), q = [];
  for (let s0 = 0; s0 < N * N; s0++) {
    if (!F[s0] || seen[s0]) continue;
    q.length = 0; q.push(s0); seen[s0] = 1; let x0 = N, x1 = 0, y0 = N, y1 = 0;
    for (let h = 0; h < q.length; h++) {
      const i = q[h], x = i % N, y = (i / N) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const j of [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, y > 0 ? i - N : -1, y < N - 1 ? i + N : -1]) if (j >= 0 && F[j] && !seen[j] && O[j] === O[i]) { seen[j] = 1; q.push(j); }
    }
    const d = x1 - x0 > y1 - y0 ? 0 : y1 - y0 > x1 - x0 ? 1 : (hash(s0, 41) < 0.5 ? 0 : 1);
    for (const i of q) fieldDir[i] = d;
  }
}
/* the patch ends here unless the neighbour is a field of the same household */
const fieldEdge = (ci, j) => j < 0 || !W.field[j] || W.owner[j] !== W.owner[ci] || lotMask[j] > 0;
function fieldCol(pxx, py, fx, fy, ci, g, n, n2, jn) {
  const x = ci % N, y = (ci / N) | 0, ux = fx - x, uy = fy - y;
  /* the headland: how near this pixel is to a side of the tile where the patch ends */
  let e = 1;
  if (ux < 0.16 && fieldEdge(ci, x > 0 ? ci - 1 : -1)) e = Math.min(e, ux);
  if (ux > 0.84 && fieldEdge(ci, x < N - 1 ? ci + 1 : -1)) e = Math.min(e, 1 - ux);
  if (uy < 0.16 && fieldEdge(ci, y > 0 ? ci - N : -1)) e = Math.min(e, uy);
  if (uy > 0.84 && fieldEdge(ci, y < N - 1 ? ci + N : -1)) e = Math.min(e, 1 - uy);
  if (e < 0.17 + jn * 0.04) {
    if (W.rock[ci] > 0.1) {   /* a dry-stone line: stones a few pixels long, dark joints between */
      const r = (py >> 1), k = ((pxx + (r & 1) * 2) >> 2), hv = hash(k * 7 + r, 53);
      fRow = 4; if (((pxx + (r & 1) * 2) & 3) === 0) return FC.stoneLo; return py & 1 ? (hv > 0.5 ? FC.stone : FC.stoneLo) : hv > 0.6 ? FC.stoneHi : FC.stone;
    }
    /* rough grass with weeds, and low shrubs along it in clumps */
    const bl = blot[((py >> 1) & (NT - 1)) * NT | (pxx >> 1) & (NT - 1)];
    if (e < 0.085 && bl > 60) { fRow = 3; return e < 0.02 || (e > 0.07 && n2 < 120) ? FC.shrubLo : n2 > 190 ? FC.shrubHi : n2 < 40 ? FC.shrubLo : FC.shrub; }   /* a low hedge on the very edge, with gaps */
    if (bl > 170 && e < 0.12) { fRow = 3; return n2 > 200 ? FC.shrubHi : FC.shrub; }   /* and a bush grown out of it here and there */
    fRow = 2; if (n2 > 246) return n > 140 ? FC.weedY : FC.weed; return n2 > 150 ? FC.head2 : FC.head;
  }
  /* the furrows: lines on a 2:1 slope, one pixel a column, every third row, the same way over the whole patch */
  const v = fieldDir[ci] ? 2 * py + pxx : 2 * py - pxx, ph = ((v % 6) + 6) % 6, line = ph < 2, hi = ph >= 4;
  fRow = line ? 0 : 1;
  const bare = g + (blot[((py >> 2) & (NT - 1)) * NT | (pxx >> 2) & (NT - 1)] - 128) / 4200 < 0.07;   /* what the beasts have eaten off the field (or never came up) shows as earth */
  let a, b, c;   /* the body, its lit row and its furrow */
  if (gPhase === 2) { a = FC.stub; b = FC.stubHi; c = FC.stubLo; }
  else if (gPhase === 1 && gRipe > 0 && !bare) {
    if (W.crop[ci]) {   /* greens: leafy clumps along the rows on earth */
      if (line) return FC.earthLo; const leafy = gRipe > 0.2 && ((pxx >> 1) & 1) === 0;
      return leafy ? (hi ? FC.leafHi : FC.leaf) : hi ? FC.earthHi : FC.earth;
    }
    if (gRipe < 0.2) { a = FC.earth; b = FC.sprout; c = FC.earthLo; }
    else if (gRipe < 0.6) { a = FC.green; b = FC.greenHi; c = FC.greenLo; }
    else if (gRipe < 0.85) { a = FC.turn; b = FC.turnHi; c = FC.turnLo; }
    else { a = FC.gold; b = FC.goldHi; c = FC.goldLo; }
  } else { a = FC.earth; b = FC.earthHi; c = FC.earthLo; }
  let col = line ? c : hi ? b : a;
  if (n2 > 232) col = mulc(col, 1.06); else if (n2 < 22) col = mulc(col, 0.93);
  return col;
}
/* snow on a field: white, the furrows still drawn under it, shrubs and stones standing out */
function fieldSnow(pxx, py, fx, fy, ci, g, n, n2, jn) { const col = fieldCol(pxx, py, fx, fy, ci, g, n, n2, jn); return fRow === 4 ? mulc(col, 1.18) : fRow === 3 ? (n2 > 150 ? C.snow2 : n2 > 70 ? FC.twig : FC.twigLo) : fRow === 0 ? FC.snowF : n2 > 200 ? FC.snowR : C.snow; }
function groundState() { gRipe = T0.sown && T0.cropWarm > 0 ? clamp(T0.cropWarm / 5.6, 0, 1) : 0; gWarm = S.air > 9; campOn = S.popPeople > 0 || T0.huts > 0; gPhase = T0.resting ? 2 : T0.sown ? 1 : 0; }
// The whole land is drawn. (The owner chose not to hide unseen land: the settlement's 'known' record stays in the
// simulation, but the view does not fade it into the dark. SHOW_ALL = false brings the fade back.)
const SHOW_ALL = true;
function colorAt(pxx, py) {
  if (NEWLOOK) { /* past the near edges the new look's land runs on a tile or so, mirrored from just inside, thinning out in a scatter of
      pixels into the land beyond (drawBeyond), so the map has no hard rim there; read within the chunk being painted */
    const u = (pxx - OX) / (TW / 2), v = (py - OY) / (TH / 2), fx = (u + v) / 2, fy = (v - u) / 2;
    if ((fx >= N || fy >= N) && fx >= 0 && fy >= 0) { const d = Math.max(fx - N, fy - N); if (d >= FRINGE || noise2[((py & (NT - 1)) * NT) | (pxx & (NT - 1))] < d / FRINGE * 255) return 0;
      const tx0 = cbx / 8, ty0 = cby / 8, mx = clamp(fx >= N ? 2 * N - fx : fx, tx0 + 0.05, Math.min(N, tx0 + CT) - 0.05), my = clamp(fy >= N ? 2 * N - fy : fy, ty0 + 0.05, Math.min(N, ty0 + CT) - 0.05);
      pxx = Math.round(isoX(mx, my)); py = Math.round(isoY(mx, my)); } }
  let c = colorAt0(pxx, py); if (!c) return 0;
  const v = (py - OY) / (TH / 2), u = (pxx - OX) / (TW / 2), fx = (u + v) / 2, fy = (v - u) / 2;
  let k;
  if (fx >= N || fy >= N) k = W.known[Math.min(N - 1, fy | 0) * N + Math.min(N - 1, fx | 0)];
  else k = bKn[(((fy * 8) | 0) - cby) * CB + (((fx * 8) | 0) - cbx)];
  /* the shape of the land, before it is drawn in relief: low ground a little darker, ridges a little lighter */
  if (fx < N && fy < N && !W.water[(fy | 0) * N + (fx | 0)]) {
    /* and its slopes: ground that rises away from the light (which comes from the upper left) is lit, ground that falls away is in shade */
    const xi = fx | 0, yi = fy | 0, H = W.height, hx = H[yi * N + Math.min(N - 1, xi + 1)] - H[yi * N + Math.max(0, xi - 1)], hy = H[Math.min(N - 1, yi + 1) * N + xi] - H[Math.max(0, yi - 1) * N + xi], lit = clamp(hx * 0.28 + hy * 0.12, -1, 1);
    const h = bHt[(((fy * 8) | 0) - cby) * CB + (((fx * 8) | 0) - cbx)], stp = Math.abs(hx) + Math.abs(hy);
    let f = NEWLOOK ? clamp(0.93 + 0.016 * h, 0.9, 1.1) * (1 + 0.1 * lit) : clamp(0.84 + 0.035 * h, 0.8, 1.22) * (1 + 0.2 * lit);
    /* subtle terraced rock contour rim where hills & mountains step steeply across integer height levels */
    if (stp > 1.35 && h > 2.2) { const fr = h - Math.floor(h); if (fr < 0.085) f *= (lit < 0 ? 0.84 : 0.91); else if (fr > 0.92 && lit > 0) f *= 1.07; }
    const r = Math.min(255, (c & 255) * f), g = Math.min(255, ((c >>> 8) & 255) * f), b = Math.min(255, ((c >>> 16) & 255) * f);
    c = (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
  }
  if (SHOW_ALL || k >= 0.98) return c;
  const t = clamp(k * 1.4 - 0.2, 0, 1), n = noise2[((py & (NT - 1)) * NT) | (pxx & (NT - 1))];
  if (t * 255 <= n) return 0;
  /* the last of the seen land is a little dimmer, as if in mist */
  const dim = 0.72 + 0.28 * t, r = (c & 255) * dim, g = ((c >>> 8) & 255) * dim, b = ((c >>> 16) & 255) * dim;
  return (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
}
/* how much of a point on the ground has been seen, smoothly between tiles (for things standing on it) */
function knownAt(x, y) {
  if (SHOW_ALL) return 1;
  const fx = clamp(x - 0.5, 0, N - 1), fy = clamp(y - 0.5, 0, N - 1), x0 = fx | 0, y0 = fy | 0, x1 = Math.min(N - 1, x0 + 1), y1 = Math.min(N - 1, y0 + 1), u = fx - x0, v = fy - y0, K = W.known;
  return (K[y0 * N + x0] * (1 - u) + K[y0 * N + x1] * u) * (1 - v) + (K[y1 * N + x0] * (1 - u) + K[y1 * N + x1] * u) * v;
}
/* where water meets land: the foam line, the dark line of the bank and the wet margin (the new look: a thin pale edge, a narrow margin) */
const FRINGE = 1.4, WFOAM = NEWLOOK ? 0.525 : 0.57, WBANK = NEWLOOK ? 0.475 : 0.455, WSAND = NEWLOOK ? 0.41 : 0.36;
/* the new look's ground at a pixel that is not water, field or way: the sward of MEAD, earth showing through it in specks where it is
   grazed or trodden bare, and grey stony ground where the land is rock, edged in a scatter rather than a line */
function meadowAt(p, pxx, py, b, g, m, T, n, n2, jn) {
  const d1 = (n2 & 15) / 16 - 0.47, d2 = (n2 >> 4) / 16 - 0.47, bl = blot[((py >> 1) & (NT - 1)) * NT | (pxx >> 1) & (NT - 1)], tf = tuft[p], fr = T < 0 ? 1 : 0, si = fr ? 4 : seasonStep(T, d1);
  if (fr && tf === 1) return C.frost;
  if (g < 0.13 && ((n * 7 + n2) & 255) < (0.13 - g) * 700) return n2 > 140 ? C.earthB : C.earthA;
  let w = (m - 0.42) * 9 + (bFe[b] - 0.75) * 3 + (bl > 170 ? 0.8 : bl < 86 ? -0.8 : 0) + d1; w = w < 0 ? 0 : w > 7 ? 7 : w | 0;
  let e = (0.3 - g) * 26 + jn * 2 + d2; e = e < 0 ? 0 : e > 7 ? 7 : e | 0;
  let s = (bT[b] - 0.3) * 6 + d1; s = s < 0 ? 0 : s > 3 ? 3 : s | 0;
  const t = tf === 1 ? 4 : tf === 2 ? 0 : n < 36 ? 0 : n < 100 ? 1 : n < 196 ? 2 : n < 242 ? 3 : 4;
  if (gWarm && g > 0.5 && m > 0.35 && n2 === 7) return n < 64 ? C.flowerW : n < 128 ? C.flowerY : n < 192 ? C.flowerP : C.flowerR;
  const c = MEAD[((((si * 4 + s) * 8 + e) * 8 + w) * 5) + t], rk = bRk[b];
  if (rk < 0.22) return c;
  /* stony ground: the sward thinned to grey, as much as there is rock, in the same fine grain */
  const q = Math.min(0.72, (rk - 0.22) * 1.6), st = t < 2 ? C.stone2 : t > 3 ? C.stone3 : C.stone1;
  return (0xff000000 | ((((c >>> 16) & 255) * (1 - q) + ((st >>> 16) & 255) * q) << 16) | ((((c >>> 8) & 255) * (1 - q) + ((st >>> 8) & 255) * q) << 8) | ((c & 255) * (1 - q) + (st & 255) * q)) >>> 0;
}
function colorAt0(pxx, py) {
  const p = ((py & (NT - 1)) * NT) | (pxx & (NT - 1)), v = (py - OY) / (TH / 2), u = (pxx - OX) / (TW / 2), fx = (u + v) / 2, fy = (v - u) / 2;
  if (fx < 0 || fy < 0) return 0;
  if (fx >= N || fy >= N) {                                                    // the cut edge of the land
    if (NEWLOOK) return 0;   /* the new look has no cut edge: the land goes on beyond it (drawBeyond) */
    const d = Math.max(fx - N, fy - N) * TH; if (fx - CLIFF / TH >= N || fy - CLIFF / TH >= N || fx - d / TH < 0 || fy - d / TH < 0) return 0;
    const n = noise[p]; return d < 3 ? C.clGrass : d > CLIFF - 2 ? C.clEdge : d < 12 ? (n > 200 ? C.cl2 : C.cl1) : d < 26 ? (n > 190 ? C.cl3 : C.cl2) : (n > 180 ? C.cl4 : C.cl3);
  }
  const ci = (fy | 0) * N + (fx | 0), b = (((fy * 8) | 0) - cby) * CB + (((fx * 8) | 0) - cbx), n = noise[p], n2 = noise2[p], jn = (n - 128) / 255;
  const w = bWt[b] + jn * 0.06, T = cellT[ci]; let col;
  if (w > 0.5) {
    if (T < -3) col = n2 > 248 ? C.iceCrack : n > 170 ? C.ice2 : C.ice;
    else { /* clean bands by depth, a broken ripple line off the shore, and strokes of light on open water */
      const w0 = bWt[b], wv = wave[p];
      col = w < WFOAM ? C.foam : w0 > 0.88 ? C.deep : w0 > 0.7 ? C.mid : C.shal;
      if (w >= WFOAM) { if (w0 > 0.63 && w0 < 0.655 && blot[p] > 96) col = C.glint;
        else if (wv === 2 && w0 > 0.7) col = mulc(col, 0.93); } }   /* the strokes of light themselves move: drawFlow */
    if (bS[b] * 3 > 0.6 && T < -3 && n > 110) col = C.snow;
    return col;
  }
  if (w > WBANK) return C.bankLine;
  const m = bM[b] + jn * 0.18, g = bG[b];
  col = NEWLOOK ? meadowAt(p, pxx, py, b, g, m, T, n, n2, jn) : m < 0.28 ? (n2 > 215 ? C.dry2 : C.dry1) : m < 0.78 ? (n2 > 215 ? C.earth2 : C.earth1) : m < 1.08 ? (n2 > 215 ? C.wet2 : C.wet1) : (n2 > 150 ? C.puddle2 : C.puddle);
  if (w > WSAND) col = m > 0.85 ? (n2 < 36 ? C.sandWet2 : C.sandWet) : (n2 > 228 ? C.sandPeb : n2 < 24 ? C.sandWet : C.sand);
  else if (T0.ditch && T0.ditch[ci] && (((pxx + py * 2) >> 2) & 3) === 1) col = n2 > 160 ? C.puddle2 : C.puddle;   /* a ditch, water running in its cut (F7) */
  else if (W.field[ci]) {
    if (NEWLOOK) col = fieldCol(pxx, py, fx, fy, ci, g, n, n2, jn);
    else {
    const row = ((pxx + py * 2) >> 2) & 3; col = row === 0 ? C.furrow : C.tilled;
    if (row !== 0 && g * 1.5 + jn * 0.4 > 0.35) col = gRipe > 0.8 ? C.crop3 : gRipe > 0.45 ? C.crop2 : gRipe > 0 ? C.crop1 : C.stubble;
    }
  } else if (!NEWLOOK && g * 1.6 + jn * 0.22 > 0.3 && m < 1.12) {
    const patch = bFe[b] + jn * 0.08 > 0.72;
    if (T < 0) col = patch ? C.froB : C.froA; else if (m < 0.3) col = patch ? C.dryB : C.dryA; else if (m > 0.8 && g > 0.5) col = patch ? C.lushB : C.lushA; else col = patch ? C.gB : C.gA;
    if (bT[b] + jn * 0.2 > 0.5) col = patch ? C.shadeB : C.shadeA;
    /* tone in soft patches, then tufts: a lit blade or two with the dark at their foot */
    { const bl = blot[((py >> 1) & (NT - 1)) * NT | (pxx >> 1) & (NT - 1)], tf = tuft[p]; if (bl > 168) col = mulc(col, 1.05); else if (bl < 88) col = mulc(col, 0.95);
      if (tf === 1) col = T < 0 ? C.frost : mulc(col, 1.17); else if (tf === 2) col = mulc(col, 0.84); }
    /* Phase 3: subtle hillside stone-scree flecks where rock is exposed, grounding boulders into the slope */
    { const rk = bRk[b]; if (rk > 0.26) { const q = Math.min(0.62, (rk - 0.26) * 1.45); const st = n < 85 ? C.stone2 : n > 195 ? C.stone3 : C.stone1; col = (0xff000000 | ((((col >>> 16) & 255) * (1 - q) + ((st >>> 16) & 255) * q) << 16) | ((((col >>> 8) & 255) * (1 - q) + ((st >>> 8) & 255) * q) << 8) | ((col & 255) * (1 - q) + (st & 255) * q)) >>> 0; } }
    if (gWarm && g > 0.5 && m > 0.35 && n2 === 7) col = n < 64 ? C.flowerW : n < 128 ? C.flowerY : n < 192 ? C.flowerP : C.flowerR;
  }
  /* Phase 3: warm fallen-leaf litter under deciduous woods during autumn */
  if (gFall && !W.field[ci] && w <= WSAND && bT[b] > 0.36 && bFe[b] >= 0.63 && T > 0 && T < 13 && (n2 === 19 || n2 === 73 || (T < 9 && n2 === 141))) col = n < 150 ? C.leafG : C.leafR;
  /* a quarry pit: stepped terraces down to its floor, deeper the more stone has been taken */
  { const pd = W.pit ? W.pit[ci] : 0;
    if (pd > 0.04) { const e = Math.max(Math.abs(fx % 1 - 0.5), Math.abs(fy % 1 - 0.5)) * 2, inner = 1 - e; if (inner < 0.12 + 0.5 * pd) { const lv = Math.floor(inner / 0.12); col = e > 0.92 ? C.pitRim : lv <= 0 ? C.pitRim : lv === 1 ? C.pit1 : lv === 2 ? C.pit2 : pd > 0.7 && lv >= 4 ? C.pitFloor : C.pit3; } } }
  /* the yard of a building and the floor under it */
  { const lm = lotMask[ci];
    if (!NEWLOOK) { if (lm === 2) col = n2 > 200 ? C.yard2 : C.floor; else if (lm === 1) col = n2 > 215 ? C.yard2 : C.yard1; }
    /* the look test: the floor only under the building itself, a worn patch before the door, the rest of the yard left as meadow */
    else if (lm === 2) { const e = Math.max(Math.abs(fx % 1 - 0.5), Math.abs(fy % 1 - 0.5)) * 2; if (e < 0.72 + jn * 0.35) col = n2 > 200 ? C.yard2 : C.floor; }
    else if (lm >= 3) { const a = lm === 3 ? fy % 1 : fx % 1, s = Math.abs((lm === 3 ? fx % 1 : fy % 1) - 0.5); if (a < 0.78 + jn * 0.3 && s < 0.2 + jn * 0.16 + (0.78 - a) * 0.22) col = n2 > 205 ? C.path2 : a > 0.62 ? C.pathEdge : C.path1; } }
  // footpaths worn by people, and the trodden ground of the camp
  if (!W.field[ci]) {
    let worn = bTr[b] + jn * 0.16;
    if (campOn) { const dc = Math.hypot(fx - camp.x, fy - camp.y) / campR(); if (dc < 0.75) worn = Math.max(worn, 1.05 - dc * 0.7 + jn * 0.25); }
    if (worn > 0.62) col = n2 > 205 ? C.path2 : C.path1; else if (worn > 0.48 && n2 > 120) col = C.pathEdge;
  }
  // made streets: a beaten track while it is a hamlet, gravel when it is a village, stone setts when it is a town
  const rd = bRd[b] + jn * 0.1;
  if (rd > 0.4) {
    const lv = T0.pave;
    if (rd < 0.48) col = lv >= 2 ? C.kerb : C.pathEdge;
    else if (lv >= 3) {
      const v6 = fy * 5 + fx * 5, u6 = fx * 5 - fy * 5, row = Math.floor(v6), uu = u6 + (row & 1) * 0.5, pick = (hash(Math.floor(uu), row) * 3) | 0;
      col = (uu - Math.floor(uu) < 0.16 || v6 - row < 0.2) ? C.mortar : pick === 0 ? C.cob1 : pick === 1 ? C.cob2 : C.cob3;
    }
    else if (lv >= 2) col = n2 > 200 ? C.grav2 : n2 > 90 ? C.grav1 : C.grav3;
    else col = n2 > 205 ? C.path2 : C.path1;
  }
  const sc = bSc[b] * 1.3 + jn * 0.35; if (sc > 0.45 && n2 < clamp(sc, 0, 1) * 255) col = n > 242 && sc > 1 ? C.ember : n > 120 ? C.ash : C.ash2;
  const s = bS[b];
  if (s > 0.012) { if (s * 4.5 + jn * 0.5 > 0.42) col = NEWLOOK && W.field[ci] && lotMask[ci] === 0 ? fieldSnow(pxx, py, fx, fy, ci, g, n, n2, jn) : n2 > 240 ? C.snow3 : n2 > 190 ? C.snow2 : C.snow; else if (n2 > 220) col = C.frost; }
  if (bF[b] + jn * 0.2 > 0.45) col = n2 > 128 ? C.floodA : C.floodB;
  return col;
}
// a full repaint runs a strip at a time into the shared pixels, then crossfades over the old picture
let paint = null, groundWanted = true;
let waterSeen = 0;
/* what a chunk's picture depends on, coarsely: if none of it has moved since the chunk was last painted, it is left alone */
function chunkSig(ch) {
  let h = (gRipe * 8 | 0) * 7 + (gWarm ? 3 : 0) + (campOn ? 5 : 0) + T0.pave * 11 + (gFall ? 19 : 0) + (NEWLOOK ? gPhase * 17 : 0);
  if (NEWLOOK) h = h * 31 + gTurn * 3 + (gFall ? 1 : 0);   /* the new look's grass turns with the season */
  /* what grows and lies on the ground: the chunk's average of each, in steps of 1/24; things that are or are not there
     (ways, fields, pits, water): tile by tile */
  const soft = [W.grass, W.snow, W.soil, W.tree, W.flood, scar, trail], hard = [roadF, waterF, W.field, W.known, lotMask, T0.ditch || waterF], sum = new Float64Array(soft.length + 1);
  let n = 0;
  for (let y = ch.j * CT; y < Math.min(N, (ch.j + 1) * CT + 1); y++) for (let x = ch.i * CT; x < Math.min(N, (ch.i + 1) * CT + 1); x++) {
    const i = y * N + x; n++;
    for (let f = 0; f < soft.length; f++) sum[f] += soft[f][i];
    sum[soft.length] += cellT[i] < -3 ? 0 : cellT[i] < 0 ? 0.5 : 1;
    for (let f = 0; f < hard.length; f++) if (hard[f][i] > 0.5) h = (h * 31 + i * 7 + f) | 0;
    if (W.pit && W.pit[i] > 0.04) h = (h * 31 + i * 13 + Math.round(W.pit[i] * 6)) | 0;
  }
  for (let f = 0; f < sum.length; f++) h = (h * 31 + Math.round(sum[f] / n * 24)) | 0;
  return h;
}
let chunkRepaints = 0, chunkSkips = 0;
function startPaint() {
  /* a pit that filled into a pond changes the water itself */
  if ((S.stat && S.stat.ponds || 0) !== waterSeen) { waterSeen = S.stat.ponds; for (let i = 0; i < N * N; i++) waterF[i] = W.water[i]; }
  for (let i = 0; i < N * N; i++) roadF[i] = T0.road[i];
  syncLots(); if (NEWLOOK) syncFieldDir();
  cbFor = null;   /* the smoothed fields are taken afresh, chunk by chunk, as each is painted */
  for (let i = 0; i < N * N; i++) cellT[i] = W.tempAt(i);
  groundState(); gFall = !W.daysLengthen(); if (NEWLOOK) { gTurn = seasonStep(S.air, 0); beyondCheck(); }
  for (const ch of chunks) { const sig = chunkSig(ch); if (!ch.painted || sig !== ch.sig) { ch.stale = true; ch.sig = sig; chunkRepaints++; } else chunkSkips++; }
  paint = { ch: null, row: 0 };
  groundWanted = false;
}
const chunkKnown = ch => { if (SHOW_ALL) return true; for (let y = Math.max(0, ch.j * CT - 1); y < Math.min(N, (ch.j + 1) * CT + 1); y++) for (let x = Math.max(0, ch.i * CT - 1); x < Math.min(N, (ch.i + 1) * CT + 1); x++) if (W.known[y * N + x]) return true; return false; };
const chunkVisible = ch => { const z = cam.z, vw = cv.width / z, vh = cv.height / z; return ch.ox < cam.x + vw && ch.ox + CW > cam.x && ch.oy < cam.y + vh && ch.oy + CHT > cam.y; };
/* paint some rows of the next stale chunk, those in view first; a finished chunk crossfades from its old picture */
function paintSome(rows, all) {
  while (rows > 0 && paint) {
    /* a chunk where nothing has been seen has no picture at all */
    for (const c of chunks) if (c.stale && !chunkKnown(c)) { c.stale = false; if (c.cv) { c.cv = null; c.ctx = null; c.painted = false; if (c.fade) { fadePool.push(c.fade.from); c.fade = null; } } }
    if (!paint.ch) {
      /* the chunk in view that has waited longest goes first, so at a fast speed none is left showing an old season while others are repainted again and again */
      let best = null; for (const c of chunks) if (c.stale && (all || chunkVisible(c)) && (!best || (c.paintedAt || 0) < (best.paintedAt || 0))) best = c;
      paint.ch = best; paint.row = 0; if (!paint.ch) { paint = null; return; } }   /* stale chunks out of view wait until they are seen */
    const ch = paint.ch, end = Math.min(CHT, paint.row + rows);
    paintChunkRect(ch, 0, paint.row, CW, end); rows -= end - paint.row; paint.row = end;
    if (end >= CHT) {
      if (!ch.cv) { ch.cv = mkC(CW, CHT); ch.ctx = ch.cv.getContext('2d'); }
      if (ch.painted && !all) { const from = fadePool.pop() || (chunks.filter(c => c.fade).length < 4 ? mkC(CW, CHT) : null); if (from) { const fc = from.getContext('2d'); fc.clearRect(0, 0, CW, CHT); fc.drawImage(ch.cv, 0, 0); if (ch.fade) fadePool.push(ch.fade.from); ch.fade = { t: now, from }; } }
      ch.ctx.putImageData(scratch, 0, 0); ch.painted = true; ch.stale = false; ch.paintedAt = now; paint.ch = null;
    }
  }
}
/* THE LAND BEYOND (the new look): past the edge of the map the land goes on, mirrored from the land just inside it, and fades into a
   haze. It is painted small (a pixel to BEY world pixels), a few rows a frame, whenever the land at large has turned (frost, snow, the
   leaves), and drawn enlarged and smoothed behind the ground: one picture a frame, and none while the view is all on the land */
const BEY = 16, BEY_D = 18, BM = 900, BW = Math.ceil((WW + 2 * BM) / BEY), BH = Math.ceil((WH + 2 * BM) / BEY), BEY_SKY = [196, 206, 203];
const BEY_FOREST = { green: [58, 80, 48], pine: [44, 66, 46], autumn: [140, 108, 56], bare: [104, 94, 78], snow: [222, 228, 236] };
let bey = null, beyOld = null, beyPool = null, beyFadeT = -1e9, beyBuild = null, beySig = NaN, beyHaze = [150, 164, 140], beyHazeOld = [150, 164, 140], beyHazeCss = 'rgb(150,164,140)';
const beyTone = NEWLOOK ? new Uint8Array(N * N * 3) : null;
/* the look of each tile seen from far off (its ground, trees, snow), and a coarse mark of the season over the whole land: when that
   mark moves, the land beyond is painted again */
function beyondCheck() {
  const falling = !W.daysLengthen(), Q = Math.max(1, (N * N) >> 4); let frz = 0, sno = 0, awk = 0, sr = 0, sg = 0, sb = 0, ne = 0;
  for (let i = 0; i < N * N; i++) {
    const T = cellT[i], x = i % N, y = (i / N) | 0; let r, g, b;
    if (W.water[i]) { const c = T < -3 ? C.ice : C.mid; r = c & 255; g = (c >>> 8) & 255; b = (c >>> 16) & 255; }
    else {
      const si = T < 0 ? 4 : seasonStep(T, 0), w = clamp(((W.soil[i] - 0.42) * 9 + (W.fert[i] - 0.75) * 3) | 0, 0, 7), e = clamp(((0.3 - W.grass[i]) * 26) | 0, 0, 7), c = MEAD[((si * 32 + e) * 8 + w) * 5 + 2];
      r = c & 255; g = (c >>> 8) & 255; b = (c >>> 16) & 255;
      const tr = clamp((W.tree[i] - 0.15) * 1.6, 0, 1);
      if (tr > 0) { const awake = W.warmSum[i] > 0, F = W.snow[i] > 0.08 ? BEY_FOREST.snow : W.fert[i] < 0.63 ? BEY_FOREST.pine : awake || (T > 2.5 && !falling) ? BEY_FOREST.green : T > 2.5 ? BEY_FOREST.autumn : BEY_FOREST.bare;
        const tn = F === BEY_FOREST.green && falling ? clamp((14 - T) / 10, 0, 1) : 0, Au = BEY_FOREST.autumn;   /* the leaves turning, as treeLook has them */
        r += (F[0] + (Au[0] - F[0]) * tn - r) * tr; g += (F[1] + (Au[1] - F[1]) * tn - g) * tr; b += (F[2] + (Au[2] - F[2]) * tn - b) * tr; if (awake) awk++; }
      const sn = clamp(W.snow[i] * 4.5, 0, 1); if (sn > 0) { r += (238 - r) * sn; g += (242 - g) * sn; b += (247 - b) * sn; }
    }
    beyTone[i * 3] = r; beyTone[i * 3 + 1] = g; beyTone[i * 3 + 2] = b;
    if (T < 0) frz++; if (W.snow[i] > 0.08) sno++;
    if (x === 0 || y === 0 || x === N - 1 || y === N - 1) { sr += r; sg += g; sb += b; ne++; }
  }
  const sig = (((((frz / Q) | 0) * 31 + ((sno / Q) | 0)) * 31 + ((awk / Q) | 0)) * 8 + (falling ? 4 : 0) + gTurn) * 8 + (falling ? clamp((14 - S.air) / 10 * 6, 0, 6) | 0 : 0);
  /* a picture being made is finished first (at a fast speed the mark may move every step); the next look after it starts another */
  if ((sig === beySig && bey) || beyBuild) return;
  beySig = sig;
  const haze = [sr / ne * 0.55 + BEY_SKY[0] * 0.45, sg / ne * 0.55 + BEY_SKY[1] * 0.45, sb / ne * 0.55 + BEY_SKY[2] * 0.45].map(Math.round);
  /* seen from far off the land loses its detail: its tones are smoothed over a few tiles */
  const tone = new Float32Array(N * N * 3), tmp = new Float32Array(N * N * 3), R2 = 2;
  for (let pass = 0; pass < 2; pass++) { const src = pass ? tmp : beyTone, dst = pass ? tone : tmp;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 3; c++) { let sum = 0, n = 0;
      for (let k = -R2; k <= R2; k++) { const xx = pass ? x : x + k, yy = pass ? y + k : y; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; sum += src[(yy * N + xx) * 3 + c]; n++; }
      dst[(y * N + x) * 3 + c] = sum / n; } }
  const cvB = beyPool || mkC(BW, BH); beyPool = null;
  beyBuild = { cv: cvB, img: cvB.getContext('2d').createImageData(BW, BH), row: 0, haze, tone };
  beyBuild.px = new Uint32Array(beyBuild.img.data.buffer);
  if (!bey) beyondRows(1e9);   /* the first picture is made at once */
}
function beyondRows(budgetMs) {
  const B = beyBuild; if (!B) return; const t0 = performance.now(), hz = B.haze, tn = B.tone, px = B.px;
  while (B.row < BH) {
    const ay = B.row++, wy = -BM + (ay + 0.5) * BEY;
    for (let ax = 0; ax < BW; ax++) {
      const wx = -BM + (ax + 0.5) * BEY, u = (wx - OX) / (TW / 2), v = (wy - OY) / (TH / 2), fx = (u + v) / 2, fy = (v - u) / 2;
      const ox = fx < 0 ? -fx : fx > N ? fx - N : 0, oy = fy < 0 ? -fy : fy > N ? fy - N : 0, d = Math.sqrt(ox * ox + oy * oy);
      const k = d <= 0 ? 0 : d >= BEY_D ? 1 : 0.05 + 0.95 * ease(d / BEY_D);
      let r = hz[0], g = hz[1], b = hz[2];
      if (k < 1) { /* the land just inside the edge, mirrored out, read smoothly between tiles, with a little grain, then into the haze */
        const mx = clamp((fx < 0 ? -fx : fx >= N ? 2 * N - fx : fx) - 0.5, 0, N - 1.001), my = clamp((fy < 0 ? -fy : fy >= N ? 2 * N - fy : fy) - 0.5, 0, N - 1.001), x0 = mx | 0, y0 = my | 0, ux = mx - x0, uy = my - y0;
        const t00 = (y0 * N + x0) * 3, t10 = t00 + 3, t01 = t00 + N * 3, t11 = t01 + 3, gr = 0.96 + noise[((ay & (NT - 1)) * NT) | (ax & (NT - 1))] / 255 * 0.08;
        const lr = ((tn[t00] * (1 - ux) + tn[t10] * ux) * (1 - uy) + (tn[t01] * (1 - ux) + tn[t11] * ux) * uy) * gr, lg = ((tn[t00 + 1] * (1 - ux) + tn[t10 + 1] * ux) * (1 - uy) + (tn[t01 + 1] * (1 - ux) + tn[t11 + 1] * ux) * uy) * gr, lb = ((tn[t00 + 2] * (1 - ux) + tn[t10 + 2] * ux) * (1 - uy) + (tn[t01 + 2] * (1 - ux) + tn[t11 + 2] * ux) * uy) * gr;
        r = Math.min(255, lr + (r - lr) * k); g = Math.min(255, lg + (g - lg) * k); b = Math.min(255, lb + (b - lb) * k); }
      px[ay * BW + ax] = (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
    }
    if ((ay & 7) === 7 && performance.now() - t0 > budgetMs) return;
  }
  B.cv.getContext('2d').putImageData(B.img, 0, 0);
  if (bey) { if (beyOld) beyPool = beyOld; beyOld = bey; beyFadeT = now; beyHazeOld = beyHaze; }
  bey = B.cv; beyHaze = B.haze; beyHazeCss = 'rgb(' + beyHaze.join(',') + ')'; beyBuild = null;
}
/* the haze, and over it the land beyond, crossfading into its newest picture */
function drawBeyond(cx, z) {
  if (beyBuild) beyondRows(2);
  let fk = 1; if (beyOld) { fk = ease(clamp((now - beyFadeT) / 2600, 0, 1)); if (fk >= 1) { beyPool = beyOld; beyOld = null; } }
  cx.fillStyle = fk < 1 ? 'rgb(' + beyHaze.map((c, k) => Math.round(beyHazeOld[k] + (c - beyHazeOld[k]) * fk)).join(',') + ')' : beyHazeCss; cx.fillRect(0, 0, cv.width, cv.height);
  if (!bey) return;
  /* the picture is drawn only where it shows: for each edge of the land, the part of the view in the band of land beyond that edge
     (outside it the haze is the plain fill, inside it the ground covers it), as the box round that part */
  const vw = cv.width / z, vh = cv.height / z, hx = N * TW / 2, hy = N * TH / 2, ym = OY + hy;
  let drawn = false;
  for (let e = 0; e < 4; e++) {
    const su = e & 1 ? 1 : -1, sv = e & 2 ? 1 : -1, a = su / hx, b = sv / hy, c = 1 + su * OX / hx + sv * ym / hy;   /* beyond this edge: a x + b y > c */
    beyPoly[0] = cam.x; beyPoly[1] = cam.y; beyPoly[2] = cam.x + vw; beyPoly[3] = cam.y; beyPoly[4] = cam.x + vw; beyPoly[5] = cam.y + vh; beyPoly[6] = cam.x; beyPoly[7] = cam.y + vh;
    let n = clipHalf(beyPoly, 4, -a, -b, -c, beyPoly2); if (n < 3) continue;
    n = clipHalf(beyPoly2, n, a, b, c + 2 * (BEY_D + 1) / N, beyPoly); if (n < 3) continue;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let k = 0; k < n; k++) { const px = beyPoly[2 * k], py = beyPoly[2 * k + 1]; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
    x0 = Math.max(-BM, x0 - BEY); y0 = Math.max(-BM, y0 - BEY); x1 = Math.min(BW * BEY - BM, x1 + BEY); y1 = Math.min(BH * BEY - BM, y1 + BEY); if (x1 <= x0 || y1 <= y0) continue;
    if (!drawn) { cx.setTransform(z, 0, 0, z, -Math.round(cam.x * z), -Math.round(cam.y * z)); cx.imageSmoothingEnabled = true; drawn = true; }
    const sx = (x0 + BM) / BEY, sy = (y0 + BM) / BEY, sw = (x1 - x0) / BEY, sh = (y1 - y0) / BEY;
    if (beyOld) { cx.drawImage(beyOld, sx, sy, sw, sh, x0, y0, x1 - x0, y1 - y0); cx.globalAlpha = fk; }
    cx.drawImage(bey, sx, sy, sw, sh, x0, y0, x1 - x0, y1 - y0); cx.globalAlpha = 1;
  }
  if (drawn) cx.setTransform(1, 0, 0, 1, 0, 0);
}
/* a convex polygon (n points as x, y pairs) cut to the side where a x + b y <= c; the points go into dst, their number is returned */
const beyPoly = new Float64Array(24), beyPoly2 = new Float64Array(24);
function clipHalf(src, n, a, b, c, dst) {
  let m = 0;
  for (let k = 0; k < n; k++) {
    const x1 = src[2 * k], y1 = src[2 * k + 1], k2 = (k + 1) % n, x2 = src[2 * k2], y2 = src[2 * k2 + 1], d1 = a * x1 + b * y1 - c, d2 = a * x2 + b * y2 - c;
    if (d1 <= 0) { dst[m++] = x1; dst[m++] = y1; }
    if ((d1 < 0 && d2 > 0) || (d1 > 0 && d2 < 0)) { const t = d1 / (d1 - d2); dst[m++] = x1 + (x2 - x1) * t; dst[m++] = y1 + (y2 - y1) * t; }
  }
  return m / 2;
}
function drawGround(cx) {
  for (const ch of chunks) {
    if (!ch.cv || !chunkVisible(ch)) continue;
    if (ch.fade) {
      const k = clamp((now - ch.fade.t) / 2600, 0, 1);
      cx.drawImage(ch.fade.from, ch.ox, ch.oy); cx.globalAlpha = ease(k); cx.drawImage(ch.cv, ch.ox, ch.oy); cx.globalAlpha = 1;
      if (k >= 1) { fadePool.push(ch.fade.from); ch.fade = null; }
    } else cx.drawImage(ch.cv, ch.ox, ch.oy);
  }
}
/* THE GROUND MOVES. Light runs down the rivers the way they fall (toward where the water leaves the land); on still water it
   only drifts. The wind goes through the grass in waves. Drawn over the painted ground each frame, in whole pixels and in
   steps of about a tenth of a second, so it stays pixel art */
const flowX = new Float32Array(N * N), flowY = new Float32Array(N * N); let flowSeen = -1;
function syncFlow() {
  const dist = new Int32Array(N * N).fill(-1), q = [];
  for (let i = 0; i < N * N; i++) { const x = i % N, y = (i / N) | 0; if (W.water[i] && (x === 0 || y === 0 || x === N - 1 || y === N - 1)) { dist[i] = 0; q.push(i); } }
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % N; for (const j of [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N]) if (j >= 0 && j < N * N && W.water[j] && dist[j] < 0) { dist[j] = dist[i] + 1; q.push(j); } }
  for (let i = 0; i < N * N; i++) { flowX[i] = flowY[i] = 0; if (dist[i] < 0) continue; const x = i % N, y = (i / N) | 0; let vx = 0, vy = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) { vx += dx; vy += dy; continue; } const j = ny * N + nx; if (dist[j] < 0) continue; const d = dist[i] - dist[j]; vx += dx * d; vy += dy * d; }
    const l = Math.hypot(vx, vy); if (l > 0.01) { flowX[i] = vx / l; flowY[i] = vy / l; } }
}
/* the light on moving water and the wind in the grass: in the new look quieter, the strokes on the water a pale teal, the gusts faint */
const GUST_NEW = ['rgba(214,224,170,.14)', 'rgba(214,224,170,.2)', 'rgba(214,224,170,.26)', 'rgba(214,224,170,.32)'];
const FLOW_HI = NEWLOOK ? 'rgba(186,212,204,.55)' : 'rgba(232,248,244,.8)', FLOW_LO = NEWLOOK ? 'rgba(160,192,186,.32)' : 'rgba(200,236,232,.45)', FLOW_UNDER = NEWLOOK ? 'rgba(160,192,186,.28)' : 'rgba(200,236,232,.4)';
function drawFlow(cx, vis) {
  if (slowMs > 40 || cam.z / dpr < 0.35) return;   /* a device that cannot keep up, or a view from far off, does without the moving ground */
  const far = cam.z / dpr < 0.9, GUST = NEWLOOK ? GUST_NEW : ['rgba(240,250,180,.35)', 'rgba(240,250,180,.5)', 'rgba(240,250,180,.65)', 'rgba(240,250,180,.8)'];
  if (flowSeen !== waterSeen) { syncFlow(); flowSeen = waterSeen; }
  const z = cam.z, tq = Math.floor(now / 110) * 110, wet = S.precip > 0, road = T0.road;
  let x0 = N, x1 = 0, y0 = N, y1 = 0;
  for (const [px, py] of [[cam.x, cam.y], [cam.x + cv.width / z, cam.y], [cam.x, cam.y + cv.height / z], [cam.x + cv.width / z, cam.y + cv.height / z]]) {
    const u = (px - OX) / (TW / 2), v = (py - OY) / (TH / 2), fx = (u + v) / 2, fy = (v - u) / 2; x0 = Math.min(x0, fx); x1 = Math.max(x1, fx); y0 = Math.min(y0, fy); y1 = Math.max(y1, fy); }
  x0 = clamp(Math.floor(x0) - 1, 0, N - 1); x1 = clamp(Math.ceil(x1) + 1, 0, N - 1); y0 = clamp(Math.floor(y0) - 1, 0, N - 1); y1 = clamp(Math.ceil(y1) + 1, 0, N - 1);
  const gt = tq * (wet ? 0.0021 : 0.0012);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * N + x; if (!vis(isoX(x + 0.5, y + 0.5), isoY(x + 0.5, y + 0.5))) continue;
    if (W.water[i]) {
      if (crossing[i] || cellT[i] < -3) continue; const fx = flowX[i], fy = flowY[i], moving = fx !== 0 || fy !== 0;
      for (let k = 0; k < (far ? 2 : 5); k++) { const h = hash(i, k + 11); if (h > (moving ? 0.8 : 0.45)) continue;
        const p = (tq * (moving ? 0.00042 : 0.00013) + h * 7.3) % 1, a = Math.sin(p * Math.PI); if (a < 0.3) continue;
        const span = moving ? 1.7 : 0.5, tx = x + 0.5 + (hash(i, k + 3) - 0.5) * 0.8 + (moving ? fx : 0.7) * (p - 0.5) * span, ty = y + 0.5 + (hash(k + 5, i) - 0.5) * 0.8 + (moving ? fy : -0.7) * (p - 0.5) * span;
        if (tx < 0 || ty < 0 || tx >= N || ty >= N || !waterF[(ty | 0) * N + (tx | 0)]) continue;
        cx.fillStyle = a > 0.8 ? FLOW_HI : FLOW_LO; { const px = Math.round(isoX(tx, ty)), py = Math.round(isoY(tx, ty)), len = moving ? (a > 0.8 ? 8 : 5) : 4; cx.fillRect(px - (len >> 1), py, len, 1); if (moving && a > 0.8) { cx.fillStyle = FLOW_UNDER; cx.fillRect(px - 1, py + 1, len - 3, 1); } } }
    } else if (W.grass[i] > 0.45 && !W.field[i] && !lotMask[i] && !road[i] && W.snow[i] < 0.02 && cellT[i] >= 0 && W.tree[i] < 0.5) {
      /* a gust is a band that travels; where it passes, blades catch the light and lean */
      const g = Math.sin(x * 0.42 + y * 0.23 - gt + Math.sin(y * 0.11 + gt * 0.31) * 1.6); if (g < 0.5) continue; const s = (g - 0.5) * 2;
      cx.fillStyle = GUST[Math.min(3, (s * 4) | 0)];
      for (let k = 0; k < (far ? 2 : 6); k++) { const tx = x + hash(i, k + 21), ty = y + hash(k + 27, i), px = Math.round(isoX(tx, ty)), py = Math.round(isoY(tx, ty)); cx.fillRect(px, py - 1, 1, 2); cx.fillRect(px + 1, py - 3, 1, 2); if (s > 0.6) cx.fillRect(px + 2, py - 3, 1, 1); }
    }
  }
}
// touch up only the ground a power is working on, right away
function repaintCells(x0, y0, x1, y1) {
  x0 = clamp(x0 | 0, 0, N - 1); y0 = clamp(y0 | 0, 0, N - 1); x1 = clamp(x1 | 0, 0, N - 1); y1 = clamp(y1 | 0, 0, N - 1);
  const bx0 = (x0 - 1) * 8, by0 = (y0 - 1) * 8, bx1 = (x1 + 2) * 8, by1 = (y1 + 2) * 8;
  cbFor = null;   /* every chunk this touches takes its smoothed fields afresh */
  if (NEWLOOK) syncFieldDir();
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cellT[y * N + x] = W.tempAt(y * N + x);
  groundState();
  /* the new look: near the near edges, the land mirrored past them (colorAt) is touched up with it */
  const fe = NEWLOOK && (x1 >= N - 3 || y1 >= N - 3) ? 48 : 0,
    pxa = clamp(Math.floor(isoX(x0, y1 + 1)) - fe, 0, WW - 1),
    pxb = clamp(Math.ceil(isoX(x1 + 1, y0)) + fe, 0, WW - 1),
    pya = clamp(Math.floor(isoY(x0, y0)), 0, WH - 1),
    pyb = clamp(Math.ceil(isoY(x1 + 1, y1 + 1)) + fe, 0, WH - 1);
  for (const ch of chunks) {
    if (!ch.cv) continue;
    const x0c = Math.max(0, pxa - ch.ox), y0c = Math.max(0, pya - ch.oy), x1c = Math.min(CW, pxb + 1 - ch.ox), y1c = Math.min(CHT, pyb + 1 - ch.oy);
    if (x1c <= x0c || y1c <= y0c) continue;
    paintChunkRect(ch, x0c, y0c, x1c, y1c);
    ch.ctx.putImageData(scratch, 0, 0, x0c, y0c, x1c - x0c, y1c - y0c);
    if (ch.fade) ch.fade.from.getContext('2d').putImageData(scratch, 0, 0, x0c, y0c, x1c - x0c, y1c - y0c);
  }
}

// ================================================================== things standing on the ground: they grow, fade and crossfade
const nearWater = new Uint8Array(N * N);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  if (W.water[y * N + x]) continue;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < N && ny < N && W.water[ny * N + nx]) nearWater[y * N + x] = 1;
  }
}
const STAGES = 8, stageCache = new Map();
function stageImg(src, stage) {
  if (stage >= STAGES - 1) return src;
  let m = stageCache.get(src);
  if (!m) stageCache.set(src, m = []);
  return m[stage] || (m[stage] = A.shrink(src, 0.3 + 0.7 * stage / (STAGES - 1)));
}
function treeLook(i, T, awake, snowy, falling) {
  const h1 = hash(i, 11), pine = W.fert[i] < 0.63;
  if (pine) {
    const pi = (h1 * A.pines.length) | 0, P = A.pines[pi].big;
    return { base: 'p' + pi, state: scar[i] > 0.6 ? 'burnt' : snowy ? 'snow' : 'green', img: scar[i] > 0.6 ? P.burnt : snowy ? P.snow : P.green };
  }
  const ti = (h1 * A.trees.length) | 0, L = A.trees[ti].big, fr = W.fruit[i] > 0.12 && hash(i, 12) < 0.7; let st;
  if (scar[i] > 0.6) st = 'burnt';
  /* the new look: only about one leafy tree in five is of a kind that flowers, and it is in flower for a shorter spell of warmth */
  else if (awake) st = fr ? 'fruit' : W.soil[i] < 0.26 ? 'dry' : L.blossom && (NEWLOOK ? W.warmSum[i] < 0.6 && hash(i, 14) < 0.22 : W.warmSum[i] < 1.2) ? 'blossom' : 'green';   // in flower between waking and setting fruit
  else if (T > 2.5 && falling) st = fr ? 'goldFruit' : hash(i, 13) < 0.4 ? 'red' : 'gold';
  else if (T > 2.5) st = snowy ? 'snow' : 'green';
  else st = snowy ? 'bareSnow' : 'bare';
  /* the new look: as the days shorten and cool below 14 degrees, more and more of the leafy trees turn, each at its own point, all by 4 */
  if (NEWLOOK && (st === 'green' || st === 'fruit') && falling && hash(i, 15) < (14 - T) / 10) st = st === 'fruit' ? 'goldFruit' : hash(i, 13) < 0.4 ? 'red' : 'gold';
  return { base: 'l' + ti, state: st, img: L[st] };
}
/* the season of a leafy plant that is not a tree (bush, tall grass), read from the same causes as treeLook: awake after warmth, dry
   soil, cold with the days shortening, frost */
function leafState(i, T, falling) {
  if (NEWLOOK && falling && W.warmSum[i] > 0 && W.soil[i] >= 0.26 && hash(i, 15) < (14 - T) / 10) return hash(i, 13) < 0.4 ? 'red' : 'gold';   /* turning, as the trees do */
  if (W.warmSum[i] > 0) return W.soil[i] < 0.26 ? 'dry' : W.warmSum[i] < 1.2 ? 'spring' : 'plain';
  if (T > 2.5) return falling ? (hash(i, 13) < 0.4 ? 'red' : 'gold') : 'plain';
  return 'frost';
}
const props = new Map();
/* FLOWERS, drawn here in code. The four herbs people learn to use each have their own plant, so a healer's meadow can be told at a glance; five wild flowers
   grow with them, each on the ground it likes. Each kind is three or four stems with their heads, in two drawings: standing, and leaning as the wind passes */
const FLOWERS = (() => { const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const SPEC = {
    meadowsweet: { stem: '#5f8a3c', h: [6, 7, 5], head: (p, x, y) => { p(x - 1, y, 3, 2, '#f6efc8'); p(x, y - 1, 2, 1, '#fffbe6'); p(x - 2, y + 1, 1, 1, '#e3d9a6'); p(x + 2, y + 1, 1, 1, '#e3d9a6'); } },
    yarrow:      { stem: '#6f9448', h: [5, 5, 4], head: (p, x, y) => { p(x - 2, y, 5, 1, '#f3d6dd'); p(x - 1, y - 1, 3, 1, '#fff0f3'); p(x, y, 1, 1, '#d98fa4'); } },
    gentian:     { stem: '#4f7f3a', h: [3, 4, 3], head: (p, x, y) => { p(x, y - 1, 2, 3, '#3f5fd0'); p(x, y - 2, 1, 1, '#6f8cf0'); p(x + 1, y + 1, 1, 1, '#2b3f9a'); } },
    garlic:      { stem: '#4f8a44', h: [4, 5, 4], leaf: true, head: (p, x, y) => { p(x, y, 1, 1, '#ffffff'); p(x - 1, y - 1, 1, 1, '#f1f6ea'); p(x + 1, y - 1, 1, 1, '#f1f6ea'); p(x - 1, y + 1, 1, 1, '#dfe8d4'); p(x + 1, y + 1, 1, 1, '#dfe8d4'); } },
    poppy:       { stem: '#5f8a3c', h: [5, 4, 6], head: (p, x, y) => { p(x - 1, y - 1, 3, 3, '#d8402c'); p(x, y, 1, 1, '#2a1a16'); p(x - 1, y - 1, 1, 1, '#f06a4c'); } },
    daisy:       { stem: '#6f9448', h: [3, 4, 3], head: (p, x, y) => { p(x - 1, y, 3, 1, '#ffffff'); p(x, y - 1, 1, 3, '#ffffff'); p(x, y, 1, 1, '#f2c53a'); } },
    bluebell:    { stem: '#4f7f3a', h: [4, 5, 4], head: (p, x, y) => { p(x, y, 2, 2, '#7a5fd0'); p(x + 1, y + 2, 1, 1, '#5a43a8'); p(x + 2, y + 1, 1, 2, '#9a82e6'); } },
    buttercup:   { stem: '#6f9448', h: [3, 3, 2], head: (p, x, y) => { p(x, y - 1, 2, 2, '#f7d83a'); p(x, y - 1, 1, 1, '#fff08a'); } },
    heather:     { stem: '#6a5a3c', h: [4, 5, 4], head: (p, x, y) => { p(x, y - 2, 1, 4, '#b06ac0'); p(x + 1, y - 1, 1, 2, '#8a4a9c'); p(x - 1, y, 1, 1, '#c98ad6'); } } };
  const out = {}; for (const k in SPEC) { const S0 = SPEC[k]; out[k] = [0, 1].map(lean => { /* drawn small and doubled, so a flower's dots are the size of every other drawing's */
      const c0 = mk(13, 11), g = c0.getContext('2d'), p = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
      S0.h.forEach((h, n) => { const bx = 2 + n * 4 + (n % 2 ? 0 : 0), base = 10; for (let q = 0; q < h; q++) p(bx + (lean && q > h * 0.45 ? (q > h * 0.75 ? 2 : 1) : 0), base - q, 1, 1, q < 2 ? '#3f6a30' : S0.stem);
        if (S0.leaf) { p(bx - 1, base - 2, 1, 3, '#3f7a3a'); p(bx + 1, base - 1, 1, 2, '#5fa050'); }
        S0.head(p, bx + (lean ? 2 : 0), base - h); });
      if (NEWLOOK) return c0;   /* the new look: flowers at their true size, small beside a person */
      const c = mk(26, 22), g2 = c.getContext('2d'); g2.imageSmoothingEnabled = false; g2.drawImage(c0, 0, 0, 26, 22); return c; }); }
  return out; })();
/* where each flower grows: the herbs where the land put them, the wild ones by the ground (and only on some tiles) */
function flowerAt(i, x, y, tr, h0) { const hk = W.herb ? W.herb[i] : 0; if (hk) return ['', 'meadowsweet', 'yarrow', 'gentian', 'garlic'][hk];
  if (W.grass[i] < 0.3 || W.rock[i] > 0.15) return ''; const r = hash(i, 13), meadow = hash((x >> 2) * 7 + 1, (y >> 2) + 5) < 0.3; if (r > (NEWLOOK ? (meadow ? 0.25 : 0.012) : meadow ? 0.45 : 0.03)) return '';   /* in drifts: thick in some meadows, a few anywhere */ const H = W.height[i], wet = W.bank[i];
  return H >= 4.5 && tr < 0.3 ? 'heather' : tr > 0.25 ? 'bluebell' : wet > 0.4 ? 'buttercup' : W.fert[i] < 0.6 ? 'poppy' : 'daisy'; }
/* the wind: gusts pass over the land in bands (the same that light the grass); a place is in a gust when this is over a half */
function gustAt(x, y) { const gt = Math.floor(now / 110) * 110 * (S.precip > 0 ? 0.0021 : 0.0012); return Math.sin(x * 0.42 + y * 0.23 - gt + Math.sin(y * 0.11 + gt * 0.31) * 1.6); }
/* the tiles on screen, with a margin */
let propBox = null, propSmall = true, propTrees = true;
function viewTiles(m) { const z = cam.z; let x0 = N, x1 = 0, y0 = N, y1 = 0;
  for (const [px, py] of [[cam.x, cam.y], [cam.x + cv.width / z, cam.y], [cam.x, cam.y + cv.height / z], [cam.x + cv.width / z, cam.y + cv.height / z]]) { const u = (px - OX) / (TW / 2), v = (py - OY) / (TH / 2), fx = (u + v) / 2, fy = (v - u) / 2; x0 = Math.min(x0, fx); x1 = Math.max(x1, fx); y0 = Math.min(y0, fy); y1 = Math.max(y1, fy); }
  return { x0: clamp(Math.floor(x0) - m, 0, N - 1), x1: clamp(Math.ceil(x1) + m, 0, N - 1), y0: clamp(Math.floor(y0) - m, 0, N - 1), y1: clamp(Math.ceil(y1) + m, 0, N - 1) }; }
/* the band being watched follows the view: the nearest fire with people to the middle of the screen, looked for about twice a second */
let watchN = 0;
function watchFollowsView() { if (!S.tribes || S.tribes.length < 2 || (++watchN % 30) || cam.z / dpr < 0.45) return; const b = viewTiles(0), cx0 = (b.x0 + b.x1) / 2, cy0 = (b.y0 + b.y1) / 2; let best = -1, bd = 1e9;
  S.tribes.forEach((B, k) => { if (!B.pop0) return; const d = Math.hypot(B.x - cx0, B.y - cy0); if (d < bd) { bd = d; best = k; } }); if (best < 0 || S.tribes[best] === T0) return;
  T0 = W.watch(best); camp.x = T0.x + 0.5; camp.y = T0.y + 0.5; fire.x = camp.x + 0.55; fire.y = camp.y + 0.15; store.x = camp.x - 0.45; store.y = camp.y + 0.35; groundState(); reconcile(); startPaint(); say('Watching ' + (T0.name || 'the first people') + '.'); }
/* when the view has moved off what was last set out, or the zoom has crossed where small things appear, the scenery is set out again at once (no fading in) */
function propsFollowView() { if (!propBox) return; const b = viewTiles(1); W.setFocus((b.x0 + b.x1) >> 1, (b.y0 + b.y1) >> 1, Math.max(b.x1 - b.x0, b.y1 - b.y0) / 2 + 4); const small = cam.z / dpr >= 0.55, trees = cam.z / dpr >= 0.3;
  const edge = (lo, hi, v0, v1) => (v0 < lo && lo > 0) || (v1 > hi && hi < N - 1);
  if (small !== propSmall || trees !== propTrees || edge(propBox.x0, propBox.x1, b.x0, b.x1) || edge(propBox.y0, propBox.y1, b.y0, b.y1)) { const before = new Set(props.keys()); reconcile(); for (const [k, p] of props) { if (!before.has(k)) p.born = -1e9; else if (p.die === now) props.delete(k); } } }
function wantProps() {
  const SITES = allSites(), built = new Set(); for (const q of SITES) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) built.add((q.y + dy) * N + q.x + dx);   /* the ground a building stands on */
  const FN = campOn ? allFence() : null;
  /* ground free for something to be set on: dry, no building's lot (other than the one named), no fence, road, field or standing tree */
  const clearAt = (fx, fy, own, onWay) => { const tx = Math.floor(fx), ty = Math.floor(fy), t = ty * N + tx; if (tx < 0 || ty < 0 || tx >= N || ty >= N || W.water[t] || (T0.road[t] && !onWay) || W.field[t] || (FN && FN[t]) || W.tree[t] > 0.3) return false;
    for (const q of SITES) if (q !== own && !q.upon && Math.abs(q.x - tx) <= 1 && Math.abs(q.y - ty) <= 1) return false; return true; };
  /* a thing wanted at a place is put there if the ground is free, else on the nearest free ground within a tile and a half, else not at all */
  const used = new Set(), tileOf = (fx, fy) => Math.floor(fy) * N + Math.floor(fx);   /* tiles something made already stands on: one thing to a tile */
  const setNear = (key, o) => { for (const [dx, dy] of [[0, 0], [0.9, 0], [0, 0.9], [-0.9, 0], [0, -0.9], [0.9, 0.9], [-0.9, 0.9], [0.9, -0.9], [-0.9, -0.9], [1.5, 0], [0, 1.5], [-1.5, 0], [0, -1.5]]) if (clearAt(o.x + dx, o.y + dy, null, true) && !used.has(tileOf(o.x + dx, o.y + dy))) { used.add(tileOf(o.x + dx, o.y + dy)); o.x += dx; o.y += dy; want.set(key, o); return true; } return false; };
  const want = new Map(), falling = !W.daysLengthen(), cR = campR(), ripe = T0.sown && T0.cropWarm > 0 ? clamp(T0.cropWarm / 5.6, 0, 1) : 0;
  /* only the land in view (and a margin round it) is given its trees, bushes and stones; seen from far off, the small things are left out */
  const B = propBox = viewTiles(8), small = cam.z / dpr >= 0.55, treesToo = cam.z / dpr >= 0.3; propSmall = small; propTrees = treesToo;
  for (let y = B.y0; y <= B.y1; y++) for (let x = B.x0; x <= B.x1; x++) {
    const i = y * N + x;
    if (W.water[i]) {
      /* Phase 6: animated cascading waterfalls where a narrow flowing river/stream descends sharply over a step (never across open lakes) */
      if (treesToo && A.waterfallX && A.waterfallY && W.tempAt(i) > -2 && W.height && x > 0 && y > 0 && x < N - 1 && y < N - 1) {
        const hi = W.height[i], dxDrop = W.water[i + 1] ? hi - W.height[i + 1] : 0, dyDrop = W.water[i + N] ? hi - W.height[i + N] : 0;
        const riverY = dyDrop >= 0.60 && (!W.water[i - 1] || !W.water[i + 1]) && (!W.water[i + N - 1] || !W.water[i + N + 1]);
        const riverX = dxDrop >= 0.60 && (!W.water[i - N] || !W.water[i + N]) && (!W.water[i + 1 - N] || !W.water[i + 1 + N]);
        if (riverY || riverX) {
          const alongY = riverY && (!riverX || dyDrop >= dxDrop), frames = alongY ? A.waterfallX : A.waterfallY;
          want.set('wf' + i, { kind: 'waterfall', i, x: x + (alongY ? 0.5 : 0.92), y: y + (alongY ? 0.92 : 0.5), base: 'wf' + alongY, img: frames[0], frames, dy: 14 });
        }
      }
      /* Phase 3: floating water lilies on calm warm shallow river/pond edges */
      if (small && A.lily && W.tempAt(i) > 8 && W.snow[i] < 0.04 && hash(i, 41) < 0.11) {
        const edge = (x > 0 && !W.water[i - 1]) || (x < N - 1 && !W.water[i + 1]) || (y > 0 && !W.water[i - N]) || (y < N - 1 && !W.water[i + N]);
        if (edge) want.set('ly' + i, { kind: 'lily', i, x: x + 0.35 + hash(i, 42) * 0.3, y: y + 0.35 + hash(i, 43) * 0.3, base: 'ly' + (i & 1), img: A.lily[(hash(i, 44) * A.lily.length) | 0], dy: 2 });
      }
      continue;
    }
    const tr = W.tree[i], h0 = hash(i, 1), jx = (hash(i, 2) - 0.5) * 0.5, jy = (hash(i, 3) - 0.5) * 0.5, T = W.tempAt(i), snowy = W.snow[i] > 0.08;
    const inCamp = campOn && Math.hypot(x + 0.5 - camp.x, y + 0.5 - camp.y) < cR, px = x + 0.5 + jx, py = y + 0.5 + jy;
    const lag = hash(i, 9) * 0.1;                                          // each spot sprouts and fills out at its own pace
    /* Phase 6: mountain crags & alpine peaks on high rocky slopes above the valley floor */
    if (treesToo && A.crags && A.crags.length && !inCamp && !W.field[i] && !T0.road[i] && !built.has(i) && tr < 0.22 && W.height[i] >= 5.6 && W.rock[i] >= 0.22 && hash(i, 54) < (W.height[i] >= 7.2 ? 0.34 : 0.18)) {
      const ci2 = W.height[i] >= 7.0 && A.crags.length >= 3 ? 2 : ((hash(i, 55) * Math.min(2, A.crags.length)) | 0);
      const Cg = A.crags[ci2], st = snowy ? 'snow' : 'plain';
      want.set('cg' + i, { kind: 'crag', i, x: px, y: py, base: 'cg' + ci2 + st, img: Cg[st], dy: 6 }); continue;
    }
    /* Phase 6: stratified isometric cliff-step rock ledges along steep terrain drop-offs */
    if (treesToo && A.ledgeX && A.ledgeY && !inCamp && !W.field[i] && !T0.road[i] && !built.has(i) && tr < 0.3) {
      const hi = W.height[i], dY = (y < N - 1 && !W.water[i + N]) ? hi - W.height[i + N] : 0, dX = (x < N - 1 && !W.water[i + 1]) ? hi - W.height[i + 1] : 0;
      if (dY >= 1.15 || dX >= 1.15) {
        const useX = dY >= dX, img = useX ? (snowy ? A.ledgeXSnow : A.ledgeX) : (snowy ? A.ledgeYSnow : A.ledgeY);
        want.set('ld' + i, { kind: 'ledge', i, x: x + (useX ? 0.5 : 0.92), y: y + (useX ? 0.92 : 0.5), base: 'ld' + useX + snowy, img, dy: 10 });
      }
    }
    if (treesToo && tr >= 0.06 + lag && !inCamp && !W.field[i] && !T0.road[i] && h0 < (tr < 0.42 ? 0.5 : 0.42 + tr * 0.4)) {
      const lk = treeLook(i, T, W.warmSum[i] > 0, snowy, falling), stage = Math.round(clamp((tr - 0.06 - lag) / (0.45 + lag * 2), 0, 1) * (STAGES - 1));
      want.set('t' + i, { kind: 'tree', i, x: px, y: py, base: lk.base + lk.state, stage, img: stageImg(lk.img, stage), dy: 0 }); continue;
    }
    /* what is sown comes up on the field, as far on as the season's warmth has brought it; each plant a little ahead or behind its neighbours */
    if (W.field[i] && A.crop && ripe > 0 && !snowy && !(NEWLOOK && !(W.crop && W.crop[i]))) {   /* the new look paints grain into the ground */
      const r = clamp(ripe + (hash(i, 11) - 0.5) * 0.12, 0, 1), k = r < 0.2 ? 0 : r < 0.45 ? 1 : r < 0.8 ? 2 : 3, isGrain = !(W.crop && W.crop[i]) && A.grainCrop;   /* grain as stalks, greens as the leafy plant */
      const img = isGrain ? A.grainCrop[k] : k === 2 && W.soil[i] < 0.26 && A.cropDry ? A.cropDry : A.crop[k];
      want.set('c' + i, { kind: 'crop', i, x: x + 0.5 + jx * 0.3, y: y + 0.5 + jy * 0.3, base: 'c' + k + (img === A.cropDry) + (isGrain ? 'g' : 'v'), img, dy: 3 });
    }
    if (inCamp || W.field[i] || T0.road[i] || built.has(i)) continue;   /* no bush or rock drawn on a field, a made road or under a building */
    if (!small) continue;
    /* nor on a fence, in a yard, or (a bush being wide) hard against a fence, a field, a road or a building */
    if ((FN && FN[i]) || lotMask[i]) continue;
    const crowded = [i - 1, i + 1, i - N, i + N].some(j => j >= 0 && j < N * N && ((FN && FN[j]) || W.field[j] || T0.road[j] || built.has(j)));
    /* flowers & distinct medicinal herbs, while the ground is neither frozen nor under snow */
    if (!snowy && T > 2) { const fk = flowerAt(i, x, y, tr, h0); if (fk) { const F = (A.herbs && A.herbs[fk]) || FLOWERS[fk]; for (let n = 0, nf = NEWLOOK && !(W.herb && W.herb[i]) ? 1 : 2; n < nf; n++) want.set('fl' + i + '.' + n, { kind: 'flower', i, x: x + 0.2 + hash(i, 31 + n) * 0.6, y: y + 0.2 + hash(n + 37, i) * 0.6, base: 'fl' + fk, img: F[0], lean: F[1], dy: 2 }); continue; } }
    if (!crowded && ((tr >= 0.04 && h0 > 0.78) || (h0 > 0.972 && W.grass[i] > 0.3))) {
      const B = A.bush[(hash(i, 4) * A.bush.length) | 0], ls = snowy ? 'snow' : leafState(i, T, falling), berry = !snowy && ls !== 'frost' && (W.fruit[i] > 0.08 || (W.warmSum[i] > 1.2 && W.warmSum[i] < 7.6 && hash(i, 5) < 0.4));
      /* berries sit on whatever colour the leaves have turned */
      const st = berry ? (ls === 'gold' || ls === 'red' ? ls + 'Berry' : 'berry') : ls;
      want.set('b' + i, { kind: 'bush', i, x: px, y: py, base: 'b' + st, img: B[st] || (berry ? B.berry : B.plain), dy: 4 });
    }
    else if ((W.rock[i] > 0.2 && hash(i, 7) < (NEWLOOK ? 0.06 + W.rock[i] * 0.22 : 0.25 + W.rock[i] * 0.5)) || (h0 < 0.02 && W.fert[i] < 0.75)) {
      /* the look test: in the new look rocks are about 0.6 of their size, and of the scattered ones only some show */
      if (NEWLOOK && hash(i, 9) < (W.rock[i] > 0.6 ? 0.25 : 0.5)) continue;
      const Rk = A.rock[(hash(i, 6) * A.rock.length) | 0], st = snowy ? 'snow' : (nearWater[i] || W.soil[i] > 0.9) && Rk.wet ? 'wet' : 'plain';
      want.set('r' + i, { kind: 'rock', i, x: px, y: py, base: 'r' + st, img: NEWLOOK ? shrunkPic(Rk[st], 0.6) : Rk[st], dy: NEWLOOK ? 2 : 4 });
    }
    else if (nearWater[i] && h0 > 0.38 && h0 < 0.64 && T > -4) {
      if (A.reedSet) {
        const R = A.reedSet[(hash(i, 45) * A.reedSet.length) | 0], rs = snowy ? 'snow' : T < 1 ? 'frost' : (falling && T < 13) ? 'gold' : 'plain';
        want.set('d' + i, { kind: 'reeds', i, x: x + 0.5 + jx * 0.6, y: y + 0.5, base: 'd' + rs, img: R[rs] || R.plain, dy: 4 });
      } else want.set('d' + i, { kind: 'reeds', i, x: x + 0.5 + jx * 0.6, y: y + 0.5, base: 'd', img: A.reeds, dy: 2 });
    }
    /* Phase 3: fallen mossy logs in mature woodland interiors */
    else if (A.logs && !crowded && tr > 0.34 && hash(i, 46) < 0.055) {
      const L = A.logs[(hash(i, 47) * A.logs.length) | 0], st = snowy ? 'snow' : 'plain';
      want.set('lg' + i, { kind: 'log', i, x: px, y: py, base: 'lg' + st, img: L[st], dy: 3 });
    }
    /* Phase 3: shaded woodland ferns on moist forest floors */
    else if (A.fern && !crowded && !snowy && T > 1 && tr > 0.10 && W.soil[i] > 0.42 && hash(i, 48) < 0.16) {
      const F = A.fern[(hash(i, 49) * A.fern.length) | 0], st = leafState(i, T, falling);
      want.set('fn' + i, { kind: 'fern', i, x: px, y: py, base: 'fn' + st, img: F[st] || F.plain, dy: 3 });
    }
    /* Phase 5: woodland mushroom clusters on damp shaded mature woodland floors (flush in autumn) */
    else if (A.mushrooms && !crowded && !snowy && T > 2 && tr > 0.28 && W.soil[i] > 0.46 && hash(i, 52) < (falling ? 0.08 : 0.03)) {
      const mk = (hash(i, 53) * A.mushrooms.length) | 0;
      want.set('ms' + i, { kind: 'mush', i, x: px, y: py, base: 'ms' + mk, img: A.mushrooms[mk], dy: 2 });
    }
    /* tall grass where the grass has grown long and nothing has grazed it down */
    else if (A.tuft && !crowded && W.grass[i] > 0.6 && hash(i, 8) < (W.grass[i] - 0.6) * 0.8) {
      const G = A.tuft[(hash(i, 10) * A.tuft.length) | 0], st = snowy ? 'snow' : leafState(i, T, falling);
      want.set('g' + i, { kind: 'grass', i, x: px, y: py, base: 'g' + st, img: G[st] || G.plain, dy: 4 });
    }
  }
  for (const h of S.homes.values()) {
    const snowy = W.snow[h.y * N + h.x] > 0.08;
    want.set('h' + h.id, { kind: h.kind,
      home: h,
      x: h.x + 0.5,
      y: h.y + 0.5,
      base: h.kind + snowy,
      img: h.kind === 'den' ? (snowy ? A.denSnow : A.den) : (snowy ? A.burrowSnow : A.burrow),
      dy: h.kind === 'den' ? 10 : 6 });
  }
  const piles = campOn ? Math.min(6, Math.ceil(T0.store / 7)) : 0;
  for (let k = 0; k < piles; k++) want.set('k' + k, { kind: 'basket', x: store.x + (k % 3) * 0.22 - 0.2, y: store.y + ((k / 3) | 0) * 0.25, base: 'k', img: A.basket, dy: 6 });
  // the fence, as far as it has been driven; a gate wherever a street goes through
  /* every stake that stands, old line and new: a stretch runs along x where its neighbours do; a gate wherever a street goes through */
  if (campOn && FN) {
    const F = FN;
    for (let c = 0; c < N * N; c++) {
      if (!F[c]) continue; const fx = c % N, fy = (c / N) | 0, alongX = (fx > 0 && F[c - 1]) || (fx < N - 1 && F[c + 1]), gate = T0.road[c], sn = W.snow[c] > 0.08;
      const img = gate ? (alongX ? (sn && A.gateXSnow ? A.gateXSnow : A.gateX) : (sn && A.gateYSnow ? A.gateYSnow : A.gateY)) : (alongX ? (sn && A.fenceXSnow ? A.fenceXSnow : A.fenceX) : (sn && A.fenceYSnow ? A.fenceYSnow : A.fenceY));
      want.set('f' + c, { kind: 'fence', i: c, x: fx + 0.5, y: fy + 0.5, base: 'f' + alongX + gate + sn, img, dy: 14 });
    }
  }
  /* What households make of their own place and the things of their life, each where something calls for it, set out round the
     house on a few fixed spots: in front of it and out beyond its sides, never behind it or under its walls (a house is drawn
     standing up from its tile, so whatever is behind or beside it would be hidden or drawn into its walls). First the garden,
     then the firewood, a carved bench, the planter, then the rest; a spot on water, a street, a field or another building is passed over. */
  if (campOn) {
    const P = A.prop || {}, folkBy = new Map(), autumn = !W.daysLengthen() && S.air > -2, taken = new Set();
    for (const q of SITES) taken.add(q.y * N + q.x);
    for (const b of S.agents) if (b.alive && b.d.people && b.house) { let f = folkBy.get(b.house); if (!f) folkBy.set(b.house, f = { n: 0, small: 0, baby: 0, elder: 0, jobs: new Set(), likes: new Set(), herbs: 0 }); f.n++; if (b.age < 2) f.baby++; else if (b.age < b.d.mature) f.small++; if (b.age > 46) f.elder++; if (b.job) f.jobs.add(b.job); for (const k of b.likes || []) f.likes.add(k); if (b.skill && b.skill.gather > 1.3) f.herbs++; }
    const SPOTS = [[1.25, 1.25], [1.45, 0.5], [0.5, 1.45], [1.4, -0.45], [-0.45, 1.4]];   /* all on the household's own lot: the tile beyond is the way between lots */
    for (const q of SITES) {
      if (q.upon || !(W.BUILDINGS[q.kind] || {}).room || !(q.was || q.stage >= W.DWELL[q.kind].stages)) continue;
      const f = folkBy.get(q.id), L = q.larder || 0, n = Math.max(1, f ? f.n : 1), items = [];
      if ((q.garden || 0) > 0.15) items.push({ key: 'gd', kind: 'garden', base: 'gd' + q.id, img: A.garden[Math.min(2, Math.floor(q.garden * 3))], dy: 6 });
      if ((q.fuel || 0) >= 1.2 && P.firewood_stack) items.push({ key: 'wp', kind: 'woodpile', base: 'wpb', img: P.firewood_stack, dy: 4 });
      else if ((q.fuel || 0) > 0.2) items.push({ key: 'wp', kind: 'woodpile', base: 'wp', img: A.woodpile[Math.min(2, Math.floor(q.fuel))], dy: 3 });
      if ((q.carved || 0) > 0.2) items.push({ key: 'bn', kind: 'bench', base: 'bn' + q.id, img: q.carved > 0.6 ? A.benchCarved : A.bench, dy: 4 });
      if ((q.garden || 0) > 0.3 && P.planter) items.push({ key: 'pl', kind: 'prop', base: 'pl', img: (q.garden || 0) > 0.7 && P.bench_flowers ? P.bench_flowers : P.planter, dy: 4 });
      /* furniture is made, not found: nothing is kept round a tent but a fire's wood; joinery (table, crates, coop, racks) wants a timber roof to keep it under,
         and what is cut true or turned (barrels, a rocking chair, a loom, a workbench, hives, a barrow) wants the tools to cut it */
      if (f && q.kind !== 'tent' && A.prop) { const tools = !!(T0.skills && T0.skills.tools), house = q.kind === 'house' || q.kind === 'longhouse', want2 = [];
        if (L > n * 1.5 && S.air > 10 && P.table_bench) want2.push('table_bench');
        if (f.small && P.toy_horse) want2.push('toy_horse');
        if (f.baby && P.laundry_tub) want2.push('laundry_tub'); else if (f.small + f.baby >= 2 && P.washing_line) want2.push('washing_line');
        if (f.elder && tools && P.rocking_chair) want2.push('rocking_chair');
        if (L > n * 2.5 && tools && P.barrels) want2.push('barrels'); else if (L > n * 1.5 && (f.jobs.has('farmer') || f.jobs.has('fisher') || (q.fields || 0) > 0) && P.crates) want2.push('crates');
        if ((q.fields || 0) > 0 && autumn && P[q.id % 2 ? 'pumpkins' : 'wheat_sheaves']) want2.push(q.id % 2 ? 'pumpkins' : 'wheat_sheaves');
        if ((q.fields || 0) >= 9 && (f.jobs.has('farmer') || autumn) && T0.skills && T0.skills.farm && P.haystack) want2.push('haystack');
        if ((q.fields || 0) > 0 && L > n && P.coop) want2.push('coop');
        if (f.likes.has('gardens') && (q.garden || 0) > 0.5 && tools && P.beehives) want2.push('beehives');
        if (f.likes.has('gardens') && P.potted_plants) want2.push('potted_plants');
        if ((q.carved || 0) > 0.4 && tools && P.woodworking_bench) want2.push('woodworking_bench');
        if ((q.woven || 0) > 0.3 && tools && house && P.loom) want2.push('loom');
        if (f.jobs.has('fisher') && P.fish_rack) want2.push('fish_rack');
        if (f.jobs.has('builder') && tools && T0.skills.wheel && P.wheelbarrow) want2.push('wheelbarrow');
        if (f.jobs.has('woodcutter') && P.chopping_block) want2.push('chopping_block');
        if (f.herbs && P.herb_drying) want2.push('herb_drying');
        want2.forEach((k, i) => items.push({ key: 'hp' + i, kind: 'prop', base: 'hp' + k, img: P[k], dy: 4 })); }
      let si = 0;
      for (const it of items) {
        while (si < SPOTS.length) { const [ox, oy] = SPOTS[si], tx = Math.floor(q.x + 0.5 + ox), ty = Math.floor(q.y + 0.5 + oy), t = ty * N + tx;
          if (clearAt(q.x + 0.5 + ox, q.y + 0.5 + oy, q) && !used.has(t)) { used.add(t); break; } si++; }
        if (si >= SPOTS.length) break;
        const [ox, oy] = SPOTS[si++]; want.set(it.key + q.id, { kind: it.kind, x: q.x + 0.5 + ox, y: q.y + 0.5 + oy, base: it.base, img: it.img, dy: it.dy });
      }
    }
  }
  if (campOn && A.prop) {
    const P = A.prop;
    /* by the fire and the store: market stalls once there is a market (H4), a spit once there have been hunts, the music corner where music is played, a signpost once streets meet there, a trough for tame beasts */
    /* H4: once there is coin, the four lots round the fire are the market, a stall on each */
    if (T0.market && P.stall_red) [[-2, -2, 'stall_red'], [2, -2, 'stall_green'], [-2, 2, 'stall_green'], [2, 2, 'stall_red']].forEach(([dx, dy, k], n) => { const x = T0.market.x + dx, y = T0.market.y + dy; if (x < 0 || y < 0 || x >= N || y >= N) return; /* a stall stands on its market lot while the lot is open; once something is built there the stall is gone (the shop is the house itself) */ const o = { kind: 'prop', x: x + 0.5, y: y + 0.5, base: 'mk' + k, img: P[k] || P.stall_red, dy: 4 }; if (clearAt(o.x, o.y) && !used.has(tileOf(o.x, o.y))) { used.add(tileOf(o.x, o.y)); want.set('mk' + n, o); } });
    if ((T0.hunts || 0) > 0 && P.cooking_spit) setNear('spit', { kind: 'prop', x: fire.x + 0.95, y: fire.y + 0.7, base: 'spit', img: P.cooking_spit, dy: 3 });
    if (S.musicT && S.tickNo - S.musicT < 48 && P.music_corner) setNear('musicc', { kind: 'prop', x: fire.x - 1.2, y: fire.y + 0.9, base: 'mc', img: P.music_corner, dy: 3 });
    { let rd = 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x = T0.x + dx, y = T0.y + dy; if (x >= 0 && y >= 0 && x < N && y < N && T0.road[y * N + x]) rd++; } if (rd > 4 && P.signpost) setNear('sign', { kind: 'prop', x: camp.x - 1.6, y: camp.y - 1.4, base: 'sign', img: P.signpost, dy: 3 }); }
    /* food left out for the one who watches: by the shrine if there is one, else by the fire */
    if ((T0.offer || 0) > 0.1) { const sh = T0.sites.find(q => q.kind === 'shrine' && q.stage > 0); setNear('offer', { kind: 'prop', x: sh ? sh.x + 0.5 + 1.2 : fire.x - 1.0, y: sh ? sh.y + 0.5 + 1.2 : fire.y - 0.9, base: 'offer', img: P.potted_plants || A.basket, dy: 4 }); if (T0.offer > 1) setNear('offer2', { kind: 'basket', x: sh ? sh.x + 0.5 + 1.5 : fire.x - 1.3, y: sh ? sh.y + 0.5 + 0.9 : fire.y - 0.6, base: 'offer2', img: A.basket, dy: 6 }); }
    if (S.agents.some(b => b.alive && b.tame) && P.trough) setNear('trough', { kind: 'prop', x: camp.x - 1.4, y: camp.y + 1.8, base: 'trough', img: P.trough, dy: 3 });
    /* lanterns on paved crossings of the lattice */
    if (T0.pave >= 2 && P.lantern) for (let m = -8; m <= 8; m++) for (let k = -8; k <= 8; k++) { const x = T0.x + k * W.PITCH, y = T0.y + m * W.PITCH; if (x < 0 || y < 0 || x >= N || y >= N || !T0.road[y * N + x] || (k + m) % 2) continue; want.set('ln' + x + ',' + y, { kind: 'prop', x: x + 0.85, y: y + 0.85, base: 'ln', img: P.lantern, dy: 3 }); }
    /* scarecrows in the middle of field lots */
    if (P.scarecrow) for (let m = -8; m <= 8; m++) for (let k = -8; k <= 8; k++) { const x = T0.x + k * W.PITCH + 2, y = T0.y + m * W.PITCH + 2; if (x < 0 || y < 0 || x >= N || y >= N || !W.field[y * N + x] || (k * 7 + m * 3) % 3) continue; want.set('sc' + x + ',' + y, { kind: 'prop', x: x + 0.5, y: y + 0.5, base: 'sc', img: P.scarecrow, dy: 3 }); }
    /* stumps left by felling: freshly cut pale-ringed stumps mixed with older mossy mushroom stumps */
    if (P.stump_mushrooms || P.stump_fresh) { const stList = (S.stumps || []).slice(-40); for (let si = 0; si < stList.length; si++) { const j = stList[si]; if (W.tree[j] > 0.05 || W.field[j] || T0.road[j] || lotMask[j] || (W.owner && W.owner[j]) || W.water[j] || !clearAt(j % N, (j / N) | 0)) continue; const fresh = P.stump_fresh && (si >= stList.length - 12 || j % 3 !== 0); want.set('st' + j, { kind: 'prop', x: (j % N) + 0.5, y: ((j / N) | 0) + 0.5, base: fresh ? 'stf' : 'st', img: fresh ? P.stump_fresh : (P.stump_mushrooms || P.stump_fresh), dy: 3 }); } }
    /* Phase 2 causal Wood Age village structures: midden, smokehouse drying rack, fishing pier, wolf-ward watch beacon, timber log yard */
    if (A.struct) {
      const stImg = (k, tx, ty) => { const j = Math.floor(ty) * N + Math.floor(tx), sn = j >= 0 && j < N * N && W.snow[j] > 0.08; return (sn && A.structSnow && A.structSnow[k]) ? A.structSnow[k] : A.struct[k]; };
      if (T0.skills && T0.skills.midden && A.struct.midden) {
        const mx = clamp(camp.x + 3.4, 2, N - 3), my = clamp(camp.y - 2.6, 2, N - 3);
        setNear('midden', { kind: 'prop', x: mx, y: my, base: 'midden', img: stImg('midden', mx, my), dy: 4 });
      }
      if (T0.skills && T0.skills.fire && !T0.skills.smoke && ((T0.hunts || 0) >= 2 || (T0.store || 0) >= 4) && A.struct.smoke_rack) {
        const sx = clamp(fire.x - 1.8, 2, N - 3), sy = clamp(fire.y - 1.2, 2, N - 3);
        setNear('smokerack', { kind: 'prop', x: sx, y: sy, base: 'smokerack', img: stImg('smoke_rack', sx, sy), dy: 4 });
      }
      if (((T0.skills && T0.skills.palisade) || (T0.need && T0.need.danger > 0.5)) && A.struct.watch_fire) {
        const wx2 = clamp(camp.x - 3.2, 2, N - 3), wy2 = clamp(camp.y + 2.6, 2, N - 3);
        setNear('watchfire', { kind: 'prop', x: wx2, y: wy2, base: 'watchfire', img: stImg('watch_fire', wx2, wy2), dy: 4 });
      }
      if ((T0.wood || 0) >= 4 && A.struct.log_yard) {
        const lx = clamp(store.x - 1.8, 2, N - 3), ly = clamp(store.y + 1.6, 2, N - 3);
        setNear('logyard', { kind: 'prop', x: lx, y: ly, base: 'logyard', img: stImg('log_yard', lx, ly), dy: 4 });
      }
      if (A.struct.pier && S.agents.some(b => b.alive && b.job === 'fisher')) {
        let best = null, bd = 1e9;
        for (let dy = -12; dy <= 12; dy++) for (let dx = -12; dx <= 12; dx++) {
          const px2 = (camp.x | 0) + dx, py2 = (camp.y | 0) + dy;
          if (px2 < 2 || py2 < 2 || px2 >= N - 2 || py2 >= N - 2) continue;
          const ti = py2 * N + px2;
          if (W.water[ti] || !nearWater[ti] || !clearAt(px2 + 0.5, py2 + 0.5, null, false) || used.has(ti)) continue;
          const d2 = dx * dx + dy * dy; if (d2 < bd) { bd = d2; best = [px2, py2]; }
        }
        if (best) { used.add(best[1] * N + best[0]); want.set('pier', { kind: 'prop', x: best[0] + 0.5, y: best[1] + 0.5, base: 'pier', img: stImg('pier', best[0], best[1]), dy: 6 }); }
      }
    }
    /* Phase 4 & bigger-matrix knacks: every learned knack shows as a physical thing in camp, on the bank, or by the fields */
    if (A.knack && T0.skills) {
      const sk = T0.skills;
      const knImg = (k, tx, ty) => { const j = Math.floor(ty) * N + Math.floor(tx), sn = j >= 0 && j < N * N && W.snow[j] > 0.08; return (sn && A.knackSnow && A.knackSnow[k]) ? A.knackSnow[k] : A.knack[k]; };
      const putKn = (id, k, ax, ay, dy) => {
        if (!A.knack[k]) return;
        const x0 = clamp(ax, 2, N - 3), y0 = clamp(ay, 2, N - 3);
        if (setNear('kn_' + id, { kind: 'prop', x: x0, y: y0, base: 'kn_' + k, img: knImg(k, x0, y0), dy: dy || 4 })) return;
        for (let rad = 2; rad <= 5; rad++) for (let oy = -rad; oy <= rad; oy++) for (let ox = -rad; ox <= rad; ox++) {
          if (Math.abs(ox) !== rad && Math.abs(oy) !== rad) continue;
          const tx = Math.floor(x0) + ox, ty = Math.floor(y0) + oy, ti = ty * N + tx;
          if (tx < 2 || ty < 2 || tx >= N - 2 || ty >= N - 2 || used.has(ti) || !clearAt(tx + 0.5, ty + 0.5, null, true)) continue;
          used.add(ti); want.set('kn_' + id, { kind: 'prop', x: tx + 0.5, y: ty + 0.5, base: 'kn_' + k, img: knImg(k, tx, ty), dy: dy || 4 }); return;
        }
      };
      const putBank = (id, k) => {
        if (!A.knack[k]) return;
        let best = null, bd = 1e9;
        for (let dy = -13; dy <= 13; dy++) for (let dx = -13; dx <= 13; dx++) {
          const px2 = (camp.x | 0) + dx, py2 = (camp.y | 0) + dy;
          if (px2 < 2 || py2 < 2 || px2 >= N - 2 || py2 >= N - 2) continue;
          const ti = py2 * N + px2;
          if (W.water[ti] || !nearWater[ti] || !clearAt(px2 + 0.5, py2 + 0.5, null, false) || used.has(ti)) continue;
          const d2 = dx * dx + dy * dy; if (d2 < bd) { bd = d2; best = [px2, py2]; }
        }
        if (best) { used.add(best[1] * N + best[0]); want.set('kn_' + id, { kind: 'prop', x: best[0] + 0.5, y: best[1] + 0.5, base: 'kn_' + k, img: knImg(k, best[0], best[1]), dy: 4 }); }
      };
      /* Hearth & fire knacks */
      if (sk.oven) putKn('oven', 'oven', fire.x + 1.5, fire.y - 1.1);
      if (sk.tar) putKn('tar', 'tar', fire.x - 1.5, fire.y - 1.6);
      if (sk.smoke) putKn('smoke', 'smoke', fire.x - 1.9, fire.y - 0.5);
      if (sk.flake) putKn('flake', 'flake', fire.x + 1.6, fire.y + 1.5);
      /* Camp, storage, craft & clothing knacks */
      if (sk.pits) putKn('pits', 'pits', store.x - 1.5, store.y - 1.3);
      if (sk.store && !sk.granary) putKn('cache', 'store', store.x + 1.3, store.y + 1.6);
      if (sk.cord) putKn('cord', 'cord', store.x - 2.3, store.y + 0.3);
      if (sk.quern) putKn('quern', 'quern', store.x + 1.5, store.y - 1.4);
      if (sk.clothes) putKn('tanning', 'clothes', camp.x + 2.4, camp.y + 1.2);
      if (sk.needle) putKn('needle', 'needle', camp.x + 1.7, camp.y + 2.1);
      if (sk.capes) putKn('capes', 'capes', camp.x - 2.4, camp.y - 1.5);
      if (sk.daub) putKn('daub', 'daub', camp.x + 2.7, camp.y - 1.4);
      if (sk.gather) putKn('gather', 'gather', store.x + 0.4, store.y + 2.2);
      /* Hunting & trapping knacks */
      if (sk.bow) putKn('bow', 'bow', camp.x - 2.5, camp.y + 1.9);
      if (sk.thrower) putKn('thrower', 'thrower', camp.x + 2.6, camp.y + 2.4);
      if (sk.harenets) putKn('harenets', 'harenets', camp.x - 3.6, camp.y - 2.2);
      /* Riverbank fishing & curing knacks */
      if (sk.nets) putBank('nets', 'nets');
      if (sk.harpoons) putBank('harpoons', 'harpoons');
      if (sk.ferment) putBank('ferment', 'ferment');
      /* Harvest sickle: beside a sown field if one exists, otherwise by the store */
      if (sk.sickle) {
        let fx2 = store.x + 2.1, fy2 = store.y + 0.4;
        for (let dy = -10; dy <= 10; dy++) {
          let found = false;
          for (let dx = -10; dx <= 10; dx++) {
            const tx = (camp.x | 0) + dx, ty = (camp.y | 0) + dy;
            if (tx >= 2 && ty >= 2 && tx < N - 2 && ty < N - 2 && W.field[ty * N + tx]) { fx2 = tx + 1.2; fy2 = ty + 0.5; found = true; break; }
          }
          if (found) break;
        }
        putKn('sickle', 'sickle', fx2, fy2);
      }
    }
  }
  /* once there has been music by the fire, there are logs to sit on round it */
  if (campOn && S.musicT) for (let k = 0; k < 3; k++) { const ang = k * 2.1 + 0.5; setNear('ls' + k, { kind: 'seat', x: fire.x + Math.cos(ang) * 1.1, y: fire.y + Math.sin(ang) * 0.9, base: 'ls', img: A.logSeat, dy: 2 }); }
  /* bridges: every one finished, and the one being laid as far as its timber goes */
  if (campOn) {
    const byKey = new Map(W.fords().map(f => [f.key, f]));
    /* n tiles decked, the rest of the span standing on bare piles; a bridge is begun from its own bank outward */
    const lay = (f, n, fromB) => { for (let k = 0; k < f.tiles.length; k++) { const t = f.tiles[fromB ? f.tiles.length - 1 - k : k], deck = k < n, sn = W.snow[t] > 0.08; const img = deck ? (f.horiz ? (sn && A.bridgeXSnow ? A.bridgeXSnow : A.bridgeX) : (sn && A.bridgeYSnow ? A.bridgeYSnow : A.bridgeY)) : (f.horiz ? A.bridgePilesX : A.bridgePilesY); want.set('b' + t, { kind: 'bridge', x: t % N + 0.5, y: ((t / N) | 0) + 0.5, base: 'b' + f.horiz + deck + sn, img, dy: 32 }); } };
    for (const key in T0.bridged) { const f = byKey.get(key); if (f) lay(f, f.tiles.length); }
    const b = T0.bridge; if (b && !b.done && b.wood > 0) { const f = byKey.get(b.key); if (f) lay(f, Math.floor(f.tiles.length * b.wood / b.need), b.ax !== f.ax || b.ay !== f.ay); }
  }
  /* what lies on the ground to be taken: meat where an animal fell, logs where a tree came down, broken stone */
  for (const p of S.piles || []) { const im = A.item[p.kind === 'wood' ? 'log' : p.kind], n = Math.min(6, Math.ceil(p.amt / 1.5)); for (let k = 0; k < n; k++) want.set('p' + p.kind + p.x + ',' + p.y + ':' + k, { kind: 'pile', x: p.x + 0.3 + (k % 3) * 0.16, y: p.y + 0.4 + ((k / 3) | 0) * 0.12, base: 'p' + p.kind, img: im, dy: 3 }); }
  const logs = campOn ? Math.min(6, Math.ceil(T0.wood / 2)) : 0;
  for (let k = 0; k < logs; k++) want.set('w' + k, { kind: 'logs', x: store.x - 0.3 + (k % 3) * 0.14, y: store.y + 0.45 + ((k / 3) | 0) * 0.12, base: 'w', img: A.item.log, dy: 2 });
  if (campOn && T0.carts && A.cart && ![...actors.values()].some(q => q.step && q.step.cart)) setNear('cart', { kind: 'cart', x: store.x - 0.7, y: store.y + 0.8, base: 'cart', img: A.cart, dy: 3 });
  if (campOn && T0.skills.fire) want.set('ring', { kind: 'ring', x: fire.x, y: fire.y, base: 'ring', img: A.ring, dy: 4 });
  /* nothing wild is drawn where something made has been set down */
  { const WILD = { bush: 1, rock: 1, reeds: 1, grass: 1, flower: 1, fern: 1, log: 1, lily: 1, mush: 1, crag: 1, ledge: 1 }, busy = new Set(); for (const o of want.values()) if (!WILD[o.kind] && o.kind !== 'tree' && o.kind !== 'crop') busy.add(Math.floor(o.y) * N + Math.floor(o.x));
    for (const [k, o] of want) if (WILD[o.kind] && busy.has(o.i)) want.delete(k); }
  return want;
}
function reconcile() {
  const want = wantProps();
  for (const [k, w] of want) {
    const p = props.get(k);
    if (!p) { props.set(k, Object.assign(w, { born: now, die: 0, swap: 0, prev: null, pop: 0 })); continue; }
    if (p.die) { p.die = 0; p.born = now - 400; }
    p.x = w.x; p.y = w.y; p.home = w.home;
    if (p.img !== w.img) {
      if (p.base === w.base) { if (w.stage !== p.stage) p.pop = now; p.img = w.img; }   // grew a size: a little bounce
      else { p.prev = p.img; p.img = w.img; p.swap = now; }                                // changed colour or state: a slow crossfade
      p.base = w.base; p.stage = w.stage;
    }
  }
  for (const [k, p] of props) if (!want.has(k) && !p.die) p.die = now;
}

// dwellings go up in front of you, a stage at a time: a cleared plot with pegs, a frame, then walls and roof.
// What stands where, of what kind and how far along is the engine's business (tribe.sites); this only shows it.
const huts = [];
function syncHuts() {
  const sites = campOn ? allSites() : [];
  for (let k = 0; k < sites.length; k++) {
    const st = sites[k], n = W.DWELL[st.kind].stages, tp = 0.05 + 0.95 * Math.min(1, (st.stage + (st.part || 0)) / n); let h = huts[k];
    if (!h || h.die || h.id !== st.id) h = huts[k] = { k, id: st.id, x: st.x + 0.5, y: st.y + 0.5, p: tp, born: now, die: 0, kind: st.kind };
    if (h.kind !== st.kind || tp < h.p - 0.02) {
      if (!st.was && tp < h.p - 0.02) burst(h.x, h.y, 'debris', 16);
      h.p = Math.min(h.p, tp);
      if (h.kind !== st.kind) h.p = 0.05;
    }   // washed out, or being rebuilt as something better
    if (!st.lifted) { h.x = st.x + 0.5; h.y = st.y + 0.5; }
    h.kind = st.kind; h.lit = st.lit; h.was = st.was; h.lake = st.lake; h.target = tp; h.upon = st.upon || 0;
    /* I1: a floor built upon a house is drawn as part of it; the house below counts its floors, the finished ones and one being built */
    h.floors = 1 + sites.filter(u => u.upon === st.id && u.stage >= W.DWELL[u.kind].stages).length; h.floorUp = sites.some(u => u.upon === st.id && u.stage < W.DWELL[u.kind].stages); h.live = !!(W.BUILDINGS[st.kind] || { room: 1 }).room && (!!st.was || st.stage >= n);
    const K = W.DWELL[st.kind]; h.wood = st.wood - st.stage * K.wood; h.stone = st.stone - st.stage * K.stone;   // lying on the plot, not yet built in
  }
  for (let k = sites.length; k < huts.length; k++) if (huts[k] && !huts[k].die) { huts[k].die = now; burst(huts[k].x, huts[k].y, 'debris', 16); }
}
/* a house of several floors: its own drawing with the wall band (the middle of the picture, between the eaves and the footing)
   repeated once for every floor above the first */
const storeyCache = new Map(); let storeyIds = new WeakMap(), storeyN = 0;
function storeyed(im, floors) {
  if (floors <= 1) return im; let id = storeyIds.get(im); if (!id) storeyIds.set(im, id = ++storeyN); const key = id + ':' + floors; let c = storeyCache.get(key); if (c) return c;
  const H = im.height, top = Math.round(H * 0.69), band = Math.round(H * 0.2), add = band * (floors - 1);   /* the roof ends at about 0.69 of the drawing; the walls run below it */ c = mkC(im.width, H + add); const x = c.getContext('2d');
  x.drawImage(im, 0, top, im.width, H - top, 0, top + add, im.width, H - top);                         /* the ground floor and footing */
  for (let k = 0; k < floors - 1; k++) x.drawImage(im, 0, top, im.width, band, 0, top + add - band * (k + 1), im.width, band);   /* a band of wall for each floor above */
  x.drawImage(im, 0, 0, im.width, top, 0, 0, im.width, top);                                          /* the roof on top */
  storeyCache.set(key, c); return c;
}
const mirrors = new WeakMap();
function mirrorOf(im) { let m = mirrors.get(im); if (!m) { m = mkC(im.width, im.height); const x = m.getContext('2d'); x.translate(im.width, 0); x.scale(-1, 1); x.drawImage(im, 0, 0); mirrors.set(im, m); } return m; }
/* houses, huts, lakehouses and tents vary by id in both classic and new look */
const dwellVar = (kind, lake, id) => { if (A.houseArch && A.houseArch[kind]) return A.houseArch[kind]; if (id === undefined) return null; const V = lake && kind === 'house' ? A.houseLakeVar : lake ? null : kind === 'house' ? A.houseVar : kind === 'hut' ? A.hutVar : kind === 'tent' ? A.tentVar : null; return V ? V[((id * 7 + 3) >>> 0) % V.length] : null; };
const dwellImg = (kind, lake, snowy, id) => { const v = dwellVar(kind, lake, id); if (v) return snowy ? v.snow : v.img; return A[kind + (lake && (kind === 'hut' || kind === 'house') ? 'Lake' : '') + (snowy ? 'Snow' : '')] || A.hut; };
// well-trodden ways: from the fire to every door, to the well, and down to the nearest water
let waterSpot = null;
function wearPaths() {
  return;   /* the engine keeps the ways now (W.tread on the lattice); nothing is drawn across the lots */
  if (!campOn) return;
  const tread = (x0, y0, x1, y1) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3);
    for (let k = 0; k <= n; k++) {
      const x = lerp(x0, x1, k / n) | 0, y = lerp(y0, y1, k / n) | 0;
      if (x >= 0 && y >= 0 && x < N && y < N && !W.water[y * N + x]) trail[y * N + x] = Math.max(trail[y * N + x], 0.95);
    }
  };
  for (const h of huts) if (h && !h.die && h.p > 0.3) { const d = door(h); tread(fire.x, fire.y, d.x, d.y); }
  if (!waterSpot) {
    let bd = 1e9;
    for (let i = 0; i < N * N; i++) if (nearWater[i]) {
      const d = Math.hypot((i % N) + 0.5 - camp.x, ((i / N) | 0) + 0.5 - camp.y);
      if (d < bd) {
        bd = d;
        waterSpot = { x: (i % N) + 0.5, y: ((i / N) | 0) + 0.5 };
      }
    }
  }
  const well = huts.find(h => h && h.kind === 'well' && h.p >= 1);
  if (waterSpot && !well && huts.some(h => h && h.live)) tread(fire.x, fire.y, waterSpot.x, waterSpot.y);   // once there is a well, the long walk to the water is given up
}
const graves = [], relics = [];

// ================================================================== particles and small life
const parts = [];
const PCOL = { grass: ['#8fbf52', '#6da247'], fruit: ['#d8402f', '#f2c14e'], chips: ['#c9a779', '#8a6a48'], dirt: ['#8f6f4b', '#6e5238'], splash: ['#cfe9e4', '#9fd3d0'], dust: ['#d8c48a', '#bfa878'],
  sparkle: ['#e9ffb0', '#b6f07a', '#fff6c0'],
  heat: ['#ffd27a', '#ffb24a'],
  steam: ['#f4f7fb', '#e3ebf5'],
  smoke: ['#a09a93', '#b9b3aa', '#cdc7be'],
  blood: ['#a8352c', '#7a2620'],
  debris: ['#a8853f', '#6a4c30', '#c9a85a'],
  leafG: ['#d09a34', '#b9552c', '#e6b94a'], petal: ['#fbf4e2', '#e08fb8'], drop: ['#8fc4ea'], snow: ['#ffffff'], ember: ['#ffd95a', '#f08a2c'], heart: ['#e0507a'], zz: ['#e8ecff'] };
function spawn(kind, wx, wy, o) {
  if (parts.length > 700) return;
  const c = PCOL[kind] || ['#fff'];
  parts.push(Object.assign({ kind, x: wx, y: wy, vx: 0, vy: 0, g: 0, life: 0, max: 1200, col: c[(Math.random() * c.length) | 0], s: 1 }, o));
}
function burst(cx0, cy0, kind, n, o) {
  const wx = isoX(cx0, cy0), wy = isoY(cx0, cy0);
  for (let k = 0; k < n; k++) {
    const a = Math.random() * 6.28, sp = Math.random();
    if (kind === 'sparkle') spawn(kind, wx + Math.cos(a) * 40 * sp, wy + Math.sin(a) * 20 * sp, { vy: -0.012 - Math.random() * 0.02,
      max: 900 + Math.random() * 600,
      s: Math.random() < 0.5 ? 2 : 1,
      tw: 1 });
    else if (kind === 'steam' || kind === 'smoke') spawn(kind, wx + (Math.random() - 0.5) * 30, wy - Math.random() * 6, { vy: -0.015 - Math.random() * 0.01,
      vx: (Math.random() - 0.3) * 0.006,
      max: 1600 + Math.random() * 900,
      s: 2 });
    else if (kind === 'heat') spawn(kind, wx + Math.cos(a) * 50 * sp, wy + Math.sin(a) * 25 * sp, { vy: -0.02 - Math.random() * 0.02, max: 700 + Math.random() * 500 });
    else spawn(kind, wx + (Math.random() - 0.5) * 10, wy - 4 - Math.random() * 8, Object.assign({ vx: (Math.random() - 0.5) * 0.07,
      vy: -0.05 - Math.random() * 0.06,
      g: 0.00018,
      max: 700 + Math.random() * 500,
      floor: wy + Math.random() * 6 }, o));
  }
}
const ripples = [];   // rings on water: fish, rain, things dropped in
const flock = { list: [], next: 9000 }, flies = [];
let clouds = []; for (let k = 0; k < 5; k++) clouds.push({ x: Math.random() * WW, y: OY + Math.random() * N * TH, r: 180 + Math.random() * 160, sp: 0.004 + Math.random() * 0.004 });

// ================================================================== creatures: each has a short plan for the coming step of time
const actors = new Map();
/* E3/E4 check: just before each step, how far each creature is drawn from where the simulation has it (people and animals apart) */
const drift = { people: { n: 0, far: 0, max: 0, ex: '' }, animals: { n: 0, far: 0, max: 0, ex: '' } };
let midTick = false;
function driftNote() {
  for (const r of actors.values()) { if (r.dead || !r.a.alive || r.pose === 'hidden' || r.pose === 'carried' || r.a.hidden) continue;
    const d = Math.hypot(r.x - (r.a.x + 0.5), r.y - (r.a.y + 0.5)), o = r.a.d.people ? drift.people : drift.animals; o.n++;
    if (d > 1.5) { o.far++; if (!o.ex) o.ex = r.a.sp + ' ' + r.id + ' drawn ' + d.toFixed(1) + ' tiles off, doing ' + (r.a.act && r.a.act.k); } if (d > o.max) o.max = d; }
}
const lookOf0 = a => A.look[a.d.look || a.sp] || (A.look[a.sp] = A.generic(a.d));
/* the look test, true scale: in the new look animals are drawn at about 0.6 of their size (rabbits and the smallest a
   little more, so they do not vanish) and people at 0.85, so a cow is a small thing beside a house. Each look is shrunk
   once, the first time it is wanted, and kept; shadows, the hand's reach and the held pose all read the shrunk size. */
const scaledLooks = new WeakMap();
const scaleOf = a => a.d.people ? 0.85 : a.d.mass < 1 ? 0.7 : 0.6;
const lookOf = !NEWLOOK ? lookOf0 : a => {
  const L = lookOf0(a); let m = scaledLooks.get(L); if (m) return m;
  const f = scaleOf(a); m = shrunkDeep(L, f);
  if (L.make) { const made = new WeakMap(); m.make = (b, st) => { const v = L.make(b, st); let o = made.get(v); if (!o) made.set(v, o = shrunkDeep(v, f)); return o; }; }
  scaledLooks.set(L, m); return m;
};
const jit = (id, k) => (((id * (k ? 53 : 37)) % 11) - 5) * 0.055;
const endOf = a => ({ x: a.x + 0.5 + jit(a.id, 0), y: a.y + 0.5 + jit(a.id, 1) });
const kind = a => a.d.people ? 'person' : a.d.mass < 1 ? 'small' : a.d.eats.meat ? 'hunter' : 'grazer';
const SPEED = { person: { walk: 0.62, run: 1.7 }, small: { walk: 0.75, run: 2.6 }, grazer: { walk: 0.42, run: 2.3 }, hunter: { walk: 0.8, run: 2.8 } };
const STEPS = { person: 3.6, small: 2.2, grazer: 2.6, hunter: 2.8 };   // leg swings per cell walked: the feet keep pace with the ground
const BODY = { person: 0.17, small: 0.1, grazer: 0.26, hunter: 0.22 };
function newRec(a, x, y, o) {
  const r = Object.assign({ id: a.id, a, x, y, face: a.id % 2 ? 'r' : 'l', odo: 0, plan: null, si: 0, bub: '', bubT: -1e9, ox: 0, oy: 0, alpha: 1, born: now, dead: null, hidden: false, scale: 1 }, o);
  actors.set(a.id, r);
  return r;
}
const recOf = id => actors.get(id);

// water-free routes: straight when the way is clear, otherwise around the water cell by cell
function clear(x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d * 4);
  for (let k = 1; k <= n; k++) {
    const t = k / n;
    if (isWater(lerp(x0, x1, t), lerp(y0, y1, t))) return false;
  }
  return true;
}
function route(x0, y0, x1, y1) {
  if (clear(x0, y0, x1, y1)) return [{ x: x1, y: y1 }];
  /* the way is the simulation's (E1): over land and bridges, roads quicker; if the far side cannot be reached, as near as this side allows */
  const cl = v => clamp(v | 0, 0, N - 1), rt = W.route(cl(x0), cl(y0), cl(x1), cl(y1));
  if (!rt.reached) { const end = rt.tiles.length ? rt.tiles[rt.tiles.length - 1] : cl(y0) * N + cl(x0); x1 = (end % N) + 0.5; y1 = ((end / N) | 0) + 0.5; if (!rt.tiles.length) return [{ x: x0, y: y0 }]; }
  const cellsP = rt.tiles;
  const pts = []; let ax = x0, ay = y0;
  for (let k = 0; k < cellsP.length; k++) {
    const c = cellsP[k], px = (c % N) + 0.5, py = ((c / N) | 0) + 0.5, nx = k + 1 < cellsP.length ? (cellsP[k + 1] % N) + 0.5 : x1, ny = k + 1 < cellsP.length ? ((cellsP[k + 1] / N) | 0) + 0.5 : y1;
    if (!clear(ax, ay, nx, ny)) {
      pts.push({ x: px, y: py });
      ax = px;
      ay = py;
    }
  }
  pts.push({ x: x1, y: y1 }); return pts;
}
// a plan: moves and pauses laid out over the step (u runs 0 to 1)
const BOUND = 1.4;
class Plan {
  constructor(r) { this.r = r; this.steps = []; this.u = 0; this.x = r.x; this.y = r.y; }
  // people keep to the ways between lots: out to the nearest way, along the ways, and in at the other end
  /* E3: a person goes only where the simulation has them; once bound, anything asked farther than BOUND from where the step
     leaves them is drawn at the edge of that reach instead of on an invented trip */
  go(x, y, sp, pose, o) {
    if (this.bound) { const b = this.bound, d = Math.hypot(x - b.x, y - b.y); if (d > BOUND) { x = b.x + (x - b.x) * BOUND / d; y = b.y + (y - b.y) * BOUND / d; if (isWater(x, y)) { x = b.x; y = b.y; } } }
    for (const p of route(this.x, this.y, x, y)) {
    const d = Math.hypot(p.x - this.x, p.y - this.y);
    if (d < 0.02) continue;
    const du = d / (sp * TS);
    this.steps.push(Object.assign({ t: 'm', u0: this.u, u1: this.u + du, x1: p.x, y1: p.y, pose: pose || 'walk' }, o));
    this.u += du;
    this.x = p.x;
    this.y = p.y;
  }
  return this; }
  /* along tiles the simulation walked this step, tile centre to tile centre, with no way-finding of its own */
  path(tiles, sp, pose, o) {
    for (let k = 1; k < tiles.length; k++) { const t = tiles[k], px = (t % N) + 0.5 + jit(this.r.id, 0) * 0.5, py = ((t / N) | 0) + 0.5 + jit(this.r.id, 1) * 0.5, d = Math.hypot(px - this.x, py - this.y);
      if (d < 0.02) continue; const du = d / (sp * TS); this.steps.push(Object.assign({ t: 'm', u0: this.u, u1: this.u + du, x1: px, y1: py, pose: pose || 'walk' }, o)); this.u += du; this.x = px; this.y = py; }
    return this; }
  wait(du, pose, o) { if (du > 0) { this.steps.push(Object.assign({ t: 's', u0: this.u, u1: this.u + du, pose: pose || 'idle' }, o)); this.u += du; } return this; }
  until(u, pose, o) { return this.wait(u - this.u, pose, o); }
  follow(du, id, o) {
  this.steps.push(Object.assign({ t: 'f', u0: this.u, u1: this.u + du, id, pose: 'walk' }, this.bound ? { bx: this.bound.x, by: this.bound.y } : {}, o));
  this.u += du;
  const m = recOf(id);
  if (m) {
    this.x = m.x;
    this.y = m.y;
  }
  return this;
}
  squeeze(upto) { if (this.u > upto) { const f = upto / this.u; for (const s of this.steps) { s.u0 *= f; s.u1 *= f; } this.u = upto; } return this; }
  done(pose, o) { this.squeeze(1); if (this.u < 1) this.wait(1 - this.u, pose, o); this.r.plan = this.steps; this.r.si = -1; return this; }
}
const near = (x, y, r) => {
  for (let k = 0; k < 12; k++) {
    const a = Math.random() * 6.28, d = Math.random() * r, px = clamp(x + Math.cos(a) * d, 0.3, N - 0.3), py = clamp(y + Math.sin(a) * d, 0.3, N - 0.3);
    if (!isWater(px, py)) return { x: px, y: py };
  }
  /* nothing dry close by: look further out, ring by ring, so nothing is ever set down in the water */
  for (let rr = Math.max(1, r); rr < 12; rr += 0.5) for (let k = 0; k < 16; k++) { const a = k * 0.3927 + rr, px = clamp(x + Math.cos(a) * rr, 0.3, N - 0.3), py = clamp(y + Math.sin(a) * rr, 0.3, N - 0.3); if (!isWater(px, py)) return { x: px, y: py }; }
  return { x, y };
};
// where to stand to work a spot: in front of a tree, or on the bank beside a piece of water
function standBy(x, y, from) {
  const cx0 = x + 0.5, cy0 = y + 0.5;
  if (!W.water[y * N + x]) return { x: cx0 + 0.32 + R(-0.1, 0.1), y: cy0 + 0.32 + R(-0.1, 0.1), lx: cx0, ly: cy0 };
  let best = null, bd = 1e9;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= N || ny >= N || W.water[ny * N + nx]) continue;
    const d = Math.hypot(nx + 0.5 - from.x, ny + 0.5 - from.y);
    if (d < bd) {
      bd = d;
      best = { x: nx + 0.5 - dx * 0.38, y: ny + 0.5 - dy * 0.38, lx: cx0, ly: cy0 };
    }
  }
  return best || { x: from.x, y: from.y, lx: cx0, ly: cy0 };
}
const hutOf = r => huts.length ? huts[(r.id * 7) % huts.length] : null;
const door = h => ({ x: h.x + 0.42, y: h.y + 0.42 });

// ---- people
function planPerson(r, phase, pi) {
  const a = r.a, act = a.act || { k: 'idle' }, P = new Plan(r), end = endOf(a), evening = phase === 2, young = a.age < a.d.mature, sp = young ? 0.7 : a.age > 46 ? 0.5 : SPEED.person.walk;
  r.carriedBy = 0;
  if (r.pose === 'hidden') {                                         // waking up: out of the hut door, one by one
    if (act.k === 'sleep') { P.done('hidden', r.step && r.step.hut ? { hut: r.step.hut } : {}); return; }
    P.wait(R(0.01, 0.12), 'hidden'); P.wait(0.03, 'emerge');
  }
  /* the way the simulation walked them this step comes first, then whatever they do there, kept close to where the step left them */
  { const tr = W.trailOf ? W.trailOf(a.id) : null;
    if (tr && tr.length > 1) { const carry = act.k === 'carryhome' || act.k === 'drop'; P.path(tr, act.k === 'flee' ? SPEED.person.run : carry ? sp * 0.85 : sp, carry ? 'carry' : 'walk', carry ? { item: act.item || 'basket' } : undefined); P.squeeze(0.7); }
    if (act.k !== 'baby') P.bound = { x: a.x + 0.5, y: a.y + 0.5 }; }
  const home = () => {
    const h = huts.filter(q => q && q.live && !q.die), q = h.find(x => x.id === a.house) || (h.length ? h[(r.id * 7) % h.length] : null); /* their own house if they have one */
    if (q) {
      P.go(door(q).x, door(q).y, sp);
      P.wait(0.03, 'enter', { hut: q.k + 1 });
      P.done('hidden', { hut: q.k + 1 });
    } else {
      const s = seat(pi);
      P.go(s.x, s.y, sp);
      P.done('lie', { zz: 1 });
    }
  };
  switch (act.k) {
    case 'sleep': return home();
    case 'baby': {
      let mom = a.mom && recOf(a.mom);
      if (mom && mom.id % 2 === 0) {
        let bd = 1e9;
        for (const o of actors.values()) if (!o.dead && o.a.d.people && o.a.age >= 16 && o.id % 2 === 1) {
          const d = Math.hypot(o.x - r.x, o.y - r.y);
          if (d < bd) {
            bd = d;
            mom = o;
          }
        }
      }   // the one who carries the baby
      if (mom && !mom.dead && mom.a.age >= mom.a.d.mature) { r.carriedBy = mom.id; P.done('carried'); return; }
      const s = seat(pi + 3); P.go(s.x, s.y, 0.3, 'crawl'); P.done('sit', { lx: fire.x, ly: fire.y }); return;
    }
    case 'play': {
      const pals = [...actors.values()].filter(o => o !== r && !o.dead && o.a.d.people && o.a.age >= 2 && o.a.age < o.a.d.mature);
      if (pals.length && Math.random() < 0.55) { const o = pals[(Math.random() * pals.length) | 0]; P.follow(0.45, o.id, { gap: 0.35, sp: 1.1, pose: 'run', playful: 1 }); }
      for (let k = 0; k < 4 && P.u < 0.85; k++) { const q = near(camp.x, camp.y, 2.4); P.go(q.x, q.y, 0.9, 'hop'); P.wait(R(0.05, 0.12), Math.random() < 0.4 ? 'sit' : 'idle', { play: 1 }); }
      break;
    }
    case 'gather': {
      const st = standBy(act.x, act.y, r);
      P.go(st.x, st.y, sp); P.wait(R(0.5, 0.7), 'work', { fx: act.fruit ? 'fruit' : 'grass', lx: st.lx, ly: st.ly });   /* the load goes home on the next step (E2) */
      break;
    }
    case 'fish': {
      const st = standBy(act.x, act.y, r);
      P.go(st.x, st.y, sp); P.wait(R(0.5, 0.7), 'fish', { lx: st.lx, ly: st.ly, catch: act.got > 0.02 });   /* home with the catch on the next step (E2) */
      break;
    }
    case 'hunt': {
      const tg = recOf(act.id);
      if (act.kill && tg) {
        const sx = act.x + 0.5, sy = act.y + 0.5;
        P.wait(0.05, 'look', { at: act.id });
        P.go(sx, sy, SPEED.person.run, 'run', { killMark: 1 });
        P.wait(0.08, 'work', { fx: 'blood', lx: sx, ly: sy });
        P.go(store.x + 0.3, store.y + 0.15, sp * 0.8, 'carry', { item: 'meat' });
        P.wait(0.04, 'work', { drop: 1 });
      }
      else if (tg) { P.wait(0.05, 'look', { at: act.id }); P.go(lerp(P.x, tg.x, 0.8), lerp(P.y, tg.y, 0.8), SPEED.person.run, 'run'); P.wait(0.08, 'look', { at: act.id }); }
      P.go(end.x, end.y, sp); break;
    }
    case 'chop': {                                                    // fell timber, shoulder it, carry it to the plot
      const tx = act.j % N, ty = (act.j / N) | 0, st = standBy(tx, ty, r), h = huts.find(q => q && q.id === act.site), to = h ? { x: h.x + 0.55, y: h.y + 0.3 } : store;
      P.go(st.x, st.y, sp); P.wait(0.2, 'work', { fx: 'chips', lx: st.lx, ly: st.ly, shake: act.j });
      P.go(to.x, to.y, sp * 0.8, 'carry', { item: 'log' }); P.wait(0.04, 'work', { drop: 1 }); break;
    }
    case 'quarry': {                                                  // break stone where it shows, or pick cobbles at the water's edge
      const tx = act.j % N, ty = (act.j / N) | 0, st = standBy(tx, ty, r), h = huts.find(q => q && q.id === act.site), to = h ? { x: h.x + 0.55, y: h.y + 0.3 } : store;
      P.go(st.x, st.y, sp); P.wait(0.22, 'work', { fx: 'dust', lx: st.lx, ly: st.ly });
      P.go(to.x, to.y, sp * 0.7, 'carry', { item: 'stone' }); P.wait(0.04, 'work', { drop: 1 }); break;
    }
    case 'market': { const m = T0.market || camp, sx = m.x + 0.5 + (pi % 2 ? 1.6 : -1.6), sy = m.y + 0.5 + ((pi >> 1) % 2 ? 1.6 : -1.6); P.go(sx, sy, sp); P.wait(0.5, 'idle', { chat: 1, lx: sx, ly: sy }); break; }   // at a stall, trading
    case 'dig': { const tx = act.j % N + 0.5, ty = ((act.j / N) | 0) + 0.5; P.go(tx + 0.3, ty + 0.3, sp); P.wait(0.5, 'work', { fx: 'dirt', lx: tx, ly: ty }); break; }   // digging the ditch a tile further
    case 'craft': { const tx = act.j % N + 0.5, ty = ((act.j / N) | 0) + 0.5; P.go(tx + 0.4, ty + 0.4, sp); P.wait(0.6, 'work', { fx: act.at === 'kiln' ? 'dust' : 'hammer', lx: tx, ly: ty }); break; }   // a day at the kiln, the anvil or the bench
    case 'walkto': P.go(act.x + 0.5, act.y + 0.5, sp); break;                               // on the way out: as far as the simulation has them
    case 'carryhome': P.go(act.x + 0.5, act.y + 0.5, sp * 0.85, 'carry', { item: act.item || 'basket' }); break;   // on the way back with a load: fish, a basket, logs, stone, sticks
    case 'drop': P.go(act.x + 0.5, act.y + 0.5, sp * 0.85, 'carry', { item: act.item || 'log' }); P.wait(0.05, 'work', { drop: 1 }); break;   // the load set down at the plot or the hearth
    case 'home': { const mine = huts.find(q => q && q.live && !q.die && q.id === a.house); const to = mine ? door(mine) : store; P.go(to.x, to.y, sp); P.wait(0.04, 'work', { drop: 1 }); break; }
    case 'fetch': {                                                   // out to what lies on the ground, and back with it
      const mine = huts.find(q => q && q.live && !q.die && q.id === a.house), to = act.item === 'meat' || act.item === 'sticks' ? (mine ? door(mine) : store) : store;
      P.go(act.x + 0.5, act.y + 0.5, sp); P.wait(0.08, 'work', { lx: act.x + 0.5, ly: act.y + 0.5 });
      P.go(to.x, to.y, sp * 0.8, 'carry', { item: act.item }); P.wait(0.04, 'work', { drop: 1 }); break;
    }
    case 'bridgework': {                                              // a log from the pile carried to the bridge end, and laid
      P.go(store.x - 0.3, store.y + 0.45, sp); P.wait(0.03, 'work');
      P.go(act.x + 0.5, act.y + 0.5, sp * 0.8, 'carry', { item: 'log' }); P.wait(0.12, 'work', { fx: 'hammer', lx: act.x + 0.5, ly: act.y + 0.5 }); break;
    }
    case 'haul': {                                                    // timber or stone from the camp's pile to the plot
      const h = huts.find(q => q && q.id === act.site); P.go(store.x - 0.3, store.y + 0.45, sp); P.wait(0.03, 'work');
      if (h) { P.go(h.x + 0.55, h.y + 0.3, sp * 0.8, 'carry', { item: act.item || 'log' }); P.wait(0.04, 'work', { drop: 1 }); } break;
    }
    case 'build': {
      const h = huts.find(q => q && q.id === act.site);
      if (h) { P.go(h.x + 0.55, h.y + 0.3, sp); P.done('work', { fx: 'hammer', site: h.k, lx: h.x, ly: h.y }); return; }
      break;
    }
    case 'flee': { r.bub = 'afraid'; r.bubT = now; P.go(end.x, end.y, SPEED.person.run, 'run'); P.done('look', { at: act.id }); return; }
    case 'patrol':
    {
      const p1 = near(camp.x, camp.y, campR() + 1.5), p2 = near(camp.x, camp.y, campR() + 1.5);
      P.go(p1.x, p1.y, sp);
      P.wait(0.12, 'look');
      P.go(p2.x, p2.y, sp);
      P.wait(0.1, 'look');
      break;
    }
    case 'fence':
    {
      const fx0 = act.j % N + 0.5, fy0 = ((act.j / N) | 0) + 0.5;
      P.go(store.x - 0.3, store.y + 0.45, sp);
      P.go(fx0, fy0 + 0.3, sp * 0.8, 'carry', { item: 'log' });
      P.done('work', { fx: 'hammer', lx: fx0, ly: fy0 });
      return;
    }
    case 'shelter': home(); return;
    case 'music': case 'story': { const s = seat(pi); P.go(s.x, s.y, sp); r.bub = act.k === 'story' ? 'story' : 'music'; r.bubT = now + R(0, 900); P.done('sit'); return; }   // an evening by the fire with what they love
    case 'dance': { const s = seat(pi + 3); P.go(s.x, s.y, sp); r.bub = 'dance'; r.bubT = now + R(0, 900); for (let k = 0; k < 4; k++) P.go(s.x + R(-0.3, 0.3), s.y + R(-0.3, 0.3), sp * 1.2, 'hop'); P.done('idle'); return; }
    case 'garden': { const mine = huts.find(q => q && q.live && !q.die && q.id === a.house), at = mine ? { x: mine.x + 1.0, y: mine.y + 0.5 } : { x: end.x, y: end.y }; P.go(at.x, at.y, sp); r.bub = 'garden'; r.bubT = now + R(0, 900); P.wait(0.6, 'work', { fx: 'grass', lx: at.x + 0.3, ly: at.y }); P.done('idle'); return; }
    case 'weave': { const mine = huts.find(q => q && q.live && !q.die && q.id === a.house), at = mine ? { x: mine.x - 0.6, y: mine.y + 0.4 } : { x: end.x, y: end.y }; P.go(at.x, at.y, sp); r.bub = 'carve'; r.bubT = now + R(0, 900); P.done('sit'); return; }
    case 'carve': { const mine = huts.find(q => q && q.live && !q.die && q.id === a.house), at = mine ? { x: mine.x + 0.2, y: mine.y + 1.1 } : { x: end.x, y: end.y }; P.go(at.x, at.y, sp); r.bub = 'carve'; r.bubT = now + R(0, 900); P.wait(0.6, 'sit', { fx: 'chips', lx: at.x, ly: at.y }); P.done('sit'); return; }
    case 'watch': { const s = seat(pi); P.go(s.x, s.y, sp); P.done('sit'); return; }   // the night watch, awake by the fire
    case 'mourn': { const s = act.x !== undefined && (act.x !== T0.x || act.y !== T0.y) ? { x: act.x + 0.5 + R(-0.6, 0.6), y: act.y + 1.1 + R(-0.2, 0.3) } : seat(pi); r.bub = 'grief'; r.bubT = now + 800; P.go(s.x, s.y, sp * 0.7); P.done('sit'); return; }   // by the fire, or at the shrine once there is one                                    // foul weather: indoors
    case 'guard': { const tg = recOf(act.id); if (tg) { P.go(tg.x, tg.y, SPEED.person.run, 'run', { killMark: 1 }); P.wait(0.1, 'work', { fx: 'blood', at: act.id }); } break; }
    default: {   // nothing worth fetching this time: firewood, the fields, a chat by the fire
      if (a.wood >= 0) {
        const tx = a.wood % N, ty = (a.wood / N) | 0, st = standBy(tx, ty, r);
        P.go(st.x, st.y, sp);
        P.wait(0.08, 'work', { fx: 'chips', lx: st.lx, ly: st.ly });
        /* firewood goes to their own hearth if they have a roof, to the common fire if not */
        const mine = huts.find(q => q && q.live && !q.die && q.id === a.house), to = mine ? door(mine) : { x: fire.x - 0.3, y: fire.y + 0.2 };
        P.go(to.x, to.y, sp, 'carry', { item: 'sticks' });
        P.wait(0.04, 'work', { drop: 1 });
        if (act.k === 'wood') return;
      }
      const fields = []; if (T0.sown) for (let y = Math.max(0, a.y - 2); y <= Math.min(N - 1, a.y + 2); y++) for (let x = Math.max(0, a.x - 2); x <= Math.min(N - 1, a.x + 2); x++) if (W.field[y * N + x]) fields.push(y * N + x);   /* a field where they stand, not one across the valley */
      if (fields.length && Math.random() < 0.7) {
        const f = fields[(Math.random() * fields.length) | 0], fx0 = f % N + 0.5, fy0 = ((f / N) | 0) + 0.5;
        P.go(fx0, fy0, sp);
        P.wait(0.22, 'work', { fx: 'dirt', lx: fx0 + 0.3, ly: fy0 + 0.3 });
        P.go(fx0 + R(-0.4, 0.4), fy0 + R(-0.4, 0.4), 0.3);
        P.wait(0.18, 'work', { fx: 'dirt' });
      }
      else { const s = seat(pi); P.go(s.x, s.y, sp); P.wait(0.4, 'sit', { chat: 1, lx: fire.x, ly: fire.y }); }
    }
  }
  if (evening) { P.squeeze(0.6); const s = seat(pi); P.go(s.x, s.y, sp); P.done('sit', { chat: 1, lx: fire.x, ly: fire.y }); return; }
  if (act.k === 'play') { P.done('idle', { play: 1 }); return; }
  P.go(end.x, end.y, sp); P.done('idle');
}

// ---- animals
function planAnimal(r) {
  const a = r.a, act = a.act || { k: 'idle' }, k = kind(a), V = SPEED[k], P = new Plan(r), end = endOf(a), hop = k === 'small' ? 'hop' : 'walk';
  if (r.pose === 'hidden') { if (a.hidden) { P.done('hidden'); return; } P.wait(R(0, 0.1), 'hidden'); P.wait(0.03, 'emerge'); }
  const homeAt = id => { const h = S.homes.get(id); return h ? { x: h.x + 0.5, y: h.y + 0.5 } : null; };
  /* E4: the way the simulation moved it this step first, then whatever it does there, kept close to where it now is */
  { const tr = W.trailOf ? W.trailOf(a.id) : null; if (tr && tr.length > 1) { const run = act.k === 'flee' || act.k === 'chase' || act.k === 'hide' || act.k === 'kill'; P.path(tr, run ? V.run : V.walk, run ? 'run' : hop); P.squeeze(0.6); }
    P.bound = { x: a.x + 0.5, y: a.y + 0.5 }; }
  switch (act.k) {
    case 'graze': {
      const legs = k === 'small' ? 3 : 2;
      for (let s = 1; s <= legs; s++) {
        const t = s / legs, q = { x: lerp(r.x, end.x, t) + (s < legs ? R(-0.3, 0.3) : 0), y: lerp(r.y, end.y, t) + (s < legs ? R(-0.3, 0.3) : 0) };
        if (!isWater(q.x, q.y)) P.go(q.x, q.y, V.walk * (k === 'small' ? 1 : 0.8), hop);
        P.wait(R(0.12, 0.25), act.wary && Math.random() < 0.5 ? 'look' : 'graze', { at: act.wary });
      }
      P.done('graze'); return;
    }
    case 'rest': case 'sleep': P.wait(R(0, 0.08), 'graze'); P.go(end.x, end.y, V.walk, hop); P.wait(0.04, 'idle'); P.done('lie', { zz: act.k === 'sleep' && Math.random() < 0.6 }); return;
    case 'follow': { const m = recOf(act.id); if (m) { P.follow(1, act.id, { gap: 0.32 + (a.id % 3) * 0.12, sp: V.walk * 1.6, pose: hop, playful: 1 }); P.done('idle'); return; } break; }
    case 'flee': {
      const th = recOf(act.id); P.wait(R(0.01, 0.05), 'look', { at: act.id });
      const h = act.home && homeAt(act.home);
      if (h) { P.go(h.x, h.y, V.run, 'run'); P.wait(0.03, 'enter'); P.done('hidden'); return; }
      P.go(end.x, end.y, V.run, 'run'); P.done('look', { at: th ? act.id : 0 }); return;
    }
    case 'hide': case 'den': case 'home': {
      const h = homeAt(a.home) || end; P.go(h.x, h.y, act.k === 'hide' ? V.run : V.walk, act.k === 'hide' ? 'run' : hop);
      if (a.hidden) { P.wait(0.03, 'enter'); P.done('hidden'); } else P.done('idle'); return;
    }
    case 'cart': {                                                    // the tame beast draws the cart out to the work and back with the load
      const tx = act.j % N, ty = (act.j / N) | 0, st = standBy(tx, ty, r);
      P.go(st.x, st.y, V.walk * 1.4, 'walk', { cart: 1 });
      P.wait(0.18, 'idle', { cart: 1 });
      P.go(store.x - 0.7, store.y + 0.8, V.walk * 1.2, 'walk', { cart: 1 });
      P.done('idle', { cart: 1 });
      return;
    }
    case 'watch': P.go(end.x, end.y, V.walk, hop); P.done('look', { at: 0 }); return;   // head up while the herd eats
    case 'stalk': P.wait(R(0.02, 0.1), 'look', { at: act.id }); P.go(end.x, end.y, V.walk * 0.45, 'creep', { at: act.id }); P.done('look', { at: act.id }); return;
    case 'chase': P.wait(R(0.04, 0.12), 'look', { at: act.id }); P.go(end.x, end.y, V.run, 'run'); P.wait(0.06, 'idle'); P.done('look', { at: act.id }); return;
    case 'kill': { const sx = act.x + 0.5, sy = act.y + 0.5; P.wait(R(0.05, 0.12), 'look', { at: act.id }); P.go(sx, sy, V.run, 'run', { killMark: 1 }); P.done('feed', { lx: sx, ly: sy }); return; }
    case 'feed': { const sx = act.x + 0.5 + jit(a.id, 0) * 2, sy = act.y + 0.5 + jit(a.id, 1) * 2; P.go(sx, sy, V.walk * 1.3, 'walk'); P.done('feed', { lx: act.x + 0.5, ly: act.y + 0.5 }); return; }
    case 'prowl':
    {
      const m = { x: lerp(r.x, end.x, 0.5) + R(-0.5, 0.5), y: lerp(r.y, end.y, 0.5) + R(-0.5, 0.5) };
      if (!isWater(m.x, m.y)) P.go(m.x, m.y, V.walk);
      P.wait(0.1, 'graze');
      P.go(end.x, end.y, V.walk);
      P.done('look');
      return;
    }
  }
  P.go(end.x, end.y, V.walk, hop); P.done('idle');
}
// the hunted see it coming: they look up, bolt, and either get away or are caught where the hunter catches them
function preyReacts() {
  for (const h of actors.values()) {
    if (h.dead || !h.a.act) continue; const act = h.a.act, prey = act.id && recOf(act.id); if (!prey || prey.dead && prey.dead.by !== h.id) continue;
    if ((act.k === 'kill' || (act.k === 'hunt' && act.kill) || act.k === 'guard') && prey.dead) {
      const ks = h.plan && h.plan.filter(q => q.killMark).pop(),
        P = new Plan(prey),
        sx = act.x !== undefined ? act.x + 0.5 : prey.x,
        sy = act.y !== undefined ? act.y + 0.5 : prey.y,
        at = ks ? ks.u1 : 0.4;
      P.wait(Math.max(0, at - 0.25), 'graze');
      P.wait(0.03, 'look', { at: h.id });
      P.go(sx + R(-0.2, 0.2), sy + R(-0.2, 0.2), SPEED[kind(prey.a)].run, 'run');
      P.squeeze(at);
      P.until(at, 'look', { at: h.id });
      P.done('dead');
      prey.dead.u = at; prey.dead.shown = false;
    } else if ((act.k === 'chase' || act.k === 'hunt') && !prey.dead && prey.plan) {
      const P = new Plan(prey), away = { x: prey.x + Math.sign(prey.x - h.x || 1) * 1.6, y: prey.y + Math.sign(prey.y - h.y || 1) * 1.6 }, e = endOf(prey.a), safe = isWater(away.x, away.y) ? e : away;
      P.wait(R(0.04, 0.1), 'graze');
      P.wait(0.03, 'look', { at: h.id });
      P.go(safe.x, safe.y, SPEED[kind(prey.a)].run, 'run');
      P.wait(0.08, 'look', { at: h.id });
      P.go(e.x, e.y, SPEED[kind(prey.a)].walk);
      P.done('look', { at: h.id });
      if (Math.random() < 0.5) say2(prey, 'afraid');
    }
  }
}
/* one who is leaving the valley walks on towards the edge of the land a step's worth at a time, the grown carrying a bundle,
   and is let go once past the edge (or after a few steps, if no way out is found) */
function planLeave(r) {
  const L = r.leave; L.n++;
  if (r.x < -0.5 || r.y < -0.5 || r.x > N + 0.5 || r.y > N + 0.5 || L.n > 8) { actors.delete(r.id); return; }
  const grown = r.a.age >= r.a.d.mature, P = new Plan(r), o = grown ? { item: 'sticks' } : {};
  P.go(clamp(L.x, 0, N - 0.01), clamp(L.y, 0, N - 0.01), SPEED.person.walk, grown ? 'carry' : 'walk', o);
  { const d = Math.hypot(L.x - P.x, L.y - P.y); if (d > 0.02) { const du = d / (SPEED.person.walk * TS); P.steps.push(Object.assign({ t: 'm', u0: P.u, u1: P.u + du, x1: L.x, y1: L.y, pose: grown ? 'carry' : 'walk' }, o)); P.u += du; } }
  /* only what fits in this step: the rest of the way is walked in the next */
  const steps = []; for (const st of P.steps) { if (st.u0 >= 1) break; if (st.u1 > 1 && st.t === 'm') { const k = (1 - st.u0) / (st.u1 - st.u0), x0 = steps.length ? steps[steps.length - 1].x1 : r.x, y0 = steps.length ? steps[steps.length - 1].y1 : r.y;
      steps.push(Object.assign({}, st, { u1: 1, x1: x0 + (st.x1 - x0) * k, y1: y0 + (st.y1 - y0) * k })); break; } steps.push(st); }
  r.plan = steps; r.si = -1;
}
function planDeath(r) {
  const d = r.dead, P = new Plan(r); if (d.u !== undefined && !d.instant) return;   // a hunt already laid out the end
  d.u = d.instant ? tickFrac : R(0.05, 0.25);
  if (d.instant) { r.plan = [{ t: 's', u0: 0, u1: 1, pose: 'dead' }]; r.si = -1; return; }
  P.wait(d.u, d.why === 'old age' || d.why === 'hunger' || d.why === 'cold and hunger' ? 'lie' : 'idle'); P.done('dead');
}

// ================================================================== events from the engine, turned into things you can see
/* WHAT THE FIRE SHOWS: the picture of the thing just taught, for the few moments it stands in the flames */
let visionFx = null; const raisedFx = [];
function visionImg(f) { if (f.what === 'bridge') return A.item.log; if (f.what === 'fence') return A.item.log; if (f.what) return dwellImg(f.what, false, false); return (A.knack && A.knack[f.k]) || null; }
function say2(r, b) { if (now - r.bubT > 6000) { r.bub = b; r.bubT = now + Math.random() * 600; } }
const pops = [];
function takeEvents(instant) {
  for (const f of S.fx.splice(0)) {
    if (f.kind === 'death') {
      const r = recOf(f.id); if (!r) continue; r.dead = { why: f.why, by: f.by, t: gameMs, instant: !!instant };
      if (instant) { r.dead.u = tickFrac; r.dead.shown = true; r.dead.t = gameMs; if (f.why === 'struck') burst(r.x, r.y, 'smoke', 6); }
      if (W.SPECIES[f.sp].people) {
        const g = near(camp.x - 2.6, camp.y - 1.6, 1.2); graves.push({ x: g.x, y: g.y, born: now }); if (graves.length > 14) graves.shift();
        for (const o of actors.values()) if (o !== r && !o.dead && o.a.d.people && Math.hypot(o.x - r.x, o.y - r.y) < 6) { o.bub = 'grief'; o.bubT = now + 1200 + Math.random() * 3000; }
      }
    } else if (f.kind === 'harvest') {   /* a household's harvest rises from its fields */
      if (pops.length < 40) pops.push({ x: f.x + 0.5, y: f.y + 0.5, t: now + Math.random() * 600, grain: Math.round(f.grain), veg: Math.round(f.veg) });
    } else if (f.kind === 'birth') {
      const a = S.byId.get(f.id), m = f.mom && recOf(f.mom); if (!a) continue;
      const r = newRec(a, m ? m.x + R(-0.15, 0.15) : a.x + 0.5, m ? m.y + R(-0.1, 0.15) : a.y + 0.5, { born: now, newborn: 1, alpha: 0 });
      if (m && (a.d.people || Math.random() < 0.5)) {
        m.bub = 'love';
        m.bubT = now + 400;
      }
      if (a.d.people) for (const o of actors.values()) if (o.a.d.people && !o.dead && o !== m && Math.random() < 0.6) {
        o.bub = 'love';
        o.bubT = now + 1500 + Math.random() * 3000;
      }
    } else if (f.kind === 'leave') {   /* gone from the valley: no body, no grave. They take up a bundle and walk off by the nearest edge of the land */
      const r = recOf(f.id); if (!r) continue; if (instant) { actors.delete(f.id); continue; }
      const ex = r.x < N - r.x ? -1.5 : N + 1.5, ey = r.y < N - r.y ? -1.5 : N + 1.5;
      r.leave = Math.min(r.x, N - r.x) < Math.min(r.y, N - r.y) ? { x: ex, y: r.y, n: 0 } : { x: r.x, y: ey, n: 0 }; r.pose = r.a.age < r.a.d.mature ? 'walk' : 'carry';
    } else if (f.kind === 'pair') {   /* two have become a couple: a heart over each, so the news can be matched to faces */
      for (const id of [f.a, f.b]) { const r = recOf(id); if (r && !r.dead) { r.bub = 'love'; r.bubT = now + Math.random() * 400; } }
    } else if (f.kind === 'hut' && f.id) {   /* A BUILDING STANDS: a ring of gold, sparks, a bright sound, those near raise their arms, and it is said whose it is */
      if (!instant || now - tappedT < 1500) { const wx = isoX(f.x + 0.5, f.y + 0.5), wy = isoY(f.x + 0.5, f.y + 0.5); ripples.push({ x: wx, y: wy, t: now, gold: 1 }); setTimeout(() => ripples.push({ x: wx, y: wy, t: now, gold: 1 }), 350);
        if (speed || instant) { burst(f.x + 0.5, f.y + 0.5, 'sparkle', 22); burst(f.x + 0.5, f.y + 0.5, 'dust', 10); } raisedFx.push({ x: f.x + 0.5, y: f.y + 0.5, t: now, up: !!f.from });
        for (const r of actors.values()) if (r.a.d.people && !r.dead && (Math.hypot(r.x - f.x, r.y - f.y) < 5 || r.a.house === f.id)) { r.bub = r.a.house === f.id ? 'love' : 'play'; r.bubT = now + Math.random() * 700; r.cheer = now + Math.random() * 600; }
        try { if (window.EdenSound && speed <= 16) EdenSound.cue('bright'); } catch (e) { /* no sound */ }
        if (!f.first && speed <= 16) { const kw = kindA(f.what); say(f.from ? (f.who ? L.t('%1 has a better roof: the %2 is rebuilt as %3.', f.who, L.t(KIND_WORD[f.from] || f.from), kw) : L.t('A better roof: the %1 is rebuilt as %2.', L.t(KIND_WORD[f.from] || f.from), kw)) : f.who ? L.t('Built: %1 stands, for %2.', kw, f.who) : L.t('Built: %1 stands.', kw)); } }
      refreshHints();
    } else if (f.kind === 'vision') {   /* an idea shown by the hand is seen in the fire: the flames rise, the thing stands in them a moment, those by the fire look up */
      visionFx = { t: now, k: f.k, what: f.what, acts: f.acts, id: f.id, img: visionImg(f) }; burst(fire.x, fire.y, 'ember', 26); burst(fire.x, fire.y, 'sparkle', 10);
      for (const r of actors.values()) if (r.a.d.people && !r.dead && Math.hypot(r.x - camp.x, r.y - camp.y) < 4) { r.bub = 'hand'; r.bubT = now + Math.random() * 700; r.cheer = now + 500 + Math.random() * 600; }
      glide = { wx: isoX(fire.x, fire.y), wy: isoY(fire.x, fire.y) - 34, z: clamp(Math.max(cam.z, dpr * 2.2), minZ(), maxZ()) };
    } else if (f.kind === 'begun') {   /* the one who saw it has taken ground and begun: the view follows them there once the fire has been looked at */
      const go = () => { if (act || held || heldThing) return; glide = { wx: isoX(f.x + 0.5, f.y + 0.5), wy: isoY(f.x + 0.5, f.y + 0.5) - 20, z: clamp(Math.max(cam.z, dpr * 2.2), minZ(), maxZ()) }; ripples.push({ x: isoX(f.x + 0.5, f.y + 0.5), y: isoY(f.x + 0.5, f.y + 0.5), t: now, gold: 1 }); const r = recOf(f.id); if (r && !r.dead) { r.bub = 'hand'; r.bubT = now; } };
      const wait = visionFx ? Math.max(0, visionFx.t + 3400 - now) : 0; if (wait > 0) setTimeout(go, wait); else go();
    } else if (f.kind === 'visionDone') {   /* it stands: a ring of gold, and those near raise their arms */
      ripples.push({ x: isoX(f.x + 0.5, f.y + 0.5), y: isoY(f.x + 0.5, f.y + 0.5), t: now, gold: 1 }); if (speed) burst(f.x + 0.5, f.y + 0.5, 'sparkle', 16);
      for (const r of actors.values()) if (r.a.d.people && !r.dead && Math.hypot(r.x - f.x, r.y - f.y) < 5) { r.bub = 'play'; r.bubT = now + Math.random() * 600; r.cheer = now + Math.random() * 500; }
    } else if (f.kind === 'plea') {   /* someone has asked the hand for something, was answered, or gave up hoping */
      const r = recOf(f.id); if (r && !r.dead) { r.bub = f.how === 'heard' ? 'love' : f.how === 'lapsed' ? 'grief' : 'hand'; r.bubT = now + (instant ? 0 : Math.random() * 500);
        if (f.how === 'heard') { r.cheer = now + 300; if (speed) burst(r.x, r.y, 'sparkle', 12); ripples.push({ x: isoX(r.x, r.y), y: isoY(r.x, r.y), t: now, gold: 1 }); } }
      if (f.how === 'asked') { const b = document.getElementById('bFire'); if (b) { b.classList.remove('turn'); void b.offsetWidth; b.classList.add('turn'); } }
    } else if (f.kind === 'arrive') {
      const a = S.byId.get(f.id); if (!a) continue; const ex = a.x < N / 2 ? -0.4 : N + 0.4; newRec(a, ex, a.y + 0.5, { born: now, arrive: 1, alpha: 0 });
    }
  }
}
/* the valley is kept once a game year, and whenever the game is put away (the page hidden or closed), with the hour it was kept: the time away is counted from then */
function saveNow() { if (window.EDEN_NOSAVE || DARKQ) return; try { localStorage.setItem('eden.save', W.save()); localStorage.setItem('eden.savedAt', String(Date.now())); } catch (e) { /* storage full or off: play on unsaved */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && !document.body.classList.contains('intro')) saveNow(); });
addEventListener('pagehide', () => { if (!document.body.classList.contains('intro')) saveNow(); });
function onTick() {
  syncCrossings();
  /* the year and the season, from how high the sun stands */
  { const el = document.getElementById('when'); if (el) { const ph = (((S.cal - 0.08) % 1) + 1) % 1, sn = ph < 0.125 || ph >= 0.875 ? 'winter' : ph < 0.375 ? 'spring' : ph < 0.625 ? 'summer' : 'autumn', txt = L.t('Year %1', Math.floor(S.cal)) + ' \u00b7 ' + L.t(sn);
    if (el.textContent !== txt) { const turn = !!el.dataset.season && el.dataset.season !== sn && speed > 0 && speed <= 16; el.textContent = txt; el.dataset.season = sn; if (turn) { el.classList.remove('turn'); void el.offsetWidth; el.classList.add('turn'); } } } }
  /* newcomers to an emptied valley may camp somewhere else: the fixed places of the camp follow the fire */
  if (camp.x !== T0.x + 0.5 || camp.y !== T0.y + 0.5) { camp.x = T0.x + 0.5; camp.y = T0.y + 0.5; fire.x = camp.x + 0.55; fire.y = camp.y + 0.15; store.x = camp.x - 0.45; store.y = camp.y + 0.35; }
  if (W.YK === 1 ? S.tickNo % W.TPY === 0 : S.newYear) saveNow();   /* autosave once a game year */
  takeEvents(false); syncHuts();
  /* the dead are shown falling for a while on screen; when steps run faster than the screen (a long jump, a slow device) they are let go after a few steps all the same */
  for (const [id, r] of actors) if (r.dead) { if (r.dead.tick === undefined) r.dead.tick = S.tickNo; else if (S.tickNo - r.dead.tick > 3) actors.delete(id); }
  for (const a of S.agents) { if (!a.alive) continue; let r = recOf(a.id); if (!r) { const e = endOf(a); r = newRec(a, e.x, e.y, { alpha: 0 }); } r.a = a; }
  const phase = S.tickNo % DAY;
  /* seats round the fire go out by friendship (G1): each person beside the one they are closest to, so friends sit together */
  const seatOf = new Map(); { const folk = S.agents.filter(a => a.alive && a.d.people), best = a => { let b = 0, v = 0.5; for (const id in a.ties || {}) if (a.ties[id] > v) { v = a.ties[id]; b = +id; } return b; };
    const keyOf = new Map(); for (const a of folk) { const f = best(a); keyOf.set(a.id, f ? Math.min(a.id, f) : a.id); }   /* worked out once each, not in every comparison */
    folk.sort((p, q) => keyOf.get(p.id) - keyOf.get(q.id) || p.id - q.id).forEach((a, k) => seatOf.set(a.id, k)); }
  for (const r of actors.values()) {
    if (r.dead) { if (r.dead.shown) continue; planDeath(r); continue; }
    if (r.leave) { planLeave(r); continue; }
    if (r.held) continue;
    if (r.a.d.people) planPerson(r, phase, seatOf.has(r.a.id) ? seatOf.get(r.a.id) : 0); else planAnimal(r);
  }
  preyReacts();
  wearPaths();
  for (let i = 0; i < N * N; i++) { trail[i] *= 0.992; if (W.burn[i] > 0) scar[i] = 1; else if (scar[i] > 0) scar[i] = Math.max(0, scar[i] - 0.012 - W.grass[i] * 0.02); }
  reconcile(); chronicle(); groundWanted = true;
}

// ---- moving along the plan, every frame
function stepAt(r, u, dts) {
  const pl = r.plan; if (!pl || !pl.length) return null;
  const enter = i => { const s = pl[i]; s.x0 = r.x; s.y0 = r.y; };
  if (r.si < 0) { r.si = 0; enter(0); }
  while (r.si < pl.length - 1 && u >= pl[r.si].u1) { const s = pl[r.si]; if (s.t === 'm') { r.odo += Math.hypot(s.x1 - r.x, s.y1 - r.y); r.x = s.x1; r.y = s.y1; } r.si++; enter(r.si); }
  const s = pl[r.si], k = clamp((u - s.u0) / Math.max(1e-6, s.u1 - s.u0), 0, 1);
  if (s.t === 'm') {
    const first = r.si === 0 || pl[r.si - 1].t !== 'm', last = r.si === pl.length - 1 || pl[r.si + 1].t !== 'm';
    const kk = first && last ? ease(k) : first ? k * k * (2 - k) * 0.5 + k * 0.5 : last ? 1 - (1 - k) * (1 - k) * 0.5 - (1 - k) * 0.5 : k;
    const nx = lerp(s.x0, s.x1, kk), ny = lerp(s.y0, s.y1, kk); r.vx = nx - r.x; r.vy = ny - r.y; r.odo += Math.hypot(r.vx, r.vy); r.x = nx; r.y = ny;
    r.spd = Math.hypot(s.x1 - s.x0, s.y1 - s.y0) / Math.max(0.05, (s.u1 - s.u0) * TS);
  } else if (s.t === 'f') {
    const m = recOf(s.id); r.vx = r.vy = 0;
    if (m && !m.dead) {
      const ang = (r.id % 7) * 0.9 + (s.playful ? Math.sin(gameMs / 900 + r.id) * 0.8 : 0);
      let tx = m.x + Math.cos(ang) * s.gap, ty = m.y + Math.sin(ang) * s.gap * 0.8;
      /* following, but no farther than the simulation lets them stray from their own place (E3, E4) */
      if (s.bx !== undefined) { const bd = Math.hypot(tx - s.bx, ty - s.by); if (bd > BOUND) { tx = s.bx + (tx - s.bx) * BOUND / bd; ty = s.by + (ty - s.by) * BOUND / bd; } }
      const d = Math.hypot(tx - r.x, ty - r.y);
      if (d > 0.06 && !isWater(tx, ty)) {
        const step = Math.min(d, (d > 0.6 ? s.sp * 1.5 : s.sp) * dts);
        r.vx = (tx - r.x) / d * step;
        r.vy = (ty - r.y) / d * step;
        r.x += r.vx;
        r.y += r.vy;
        r.odo += step;
        r.spd = step / Math.max(1e-3, dts);
      } else r.spd = 0;
    }
  } else { r.vx = r.vy = 0; r.spd = 0; }
  return s;
}

// ================================================================== camera and touch
/* how finely the picture is drawn: never more than twice the screen's own points, and less when frames come slowly (pixel art
   loses little by it). The view stays where it is: the zoom is carried over */
let dprCap = 2, slowMs = 16, slowN = 0, fastN = 0, lastDprT = 0;
function resize() { const old = dpr; dpr = Math.max(1, Math.min(dprCap, window.devicePixelRatio || 1)); if (old !== dpr && cv.width) { const k = dpr / old; cam.z *= k; cam.x /= 1; }
  if (typeof deckPlace === 'function') deckPlace(); cv.width = Math.round((cv.clientWidth || innerWidth) * dpr); cv.height = Math.round((cv.clientHeight || innerHeight) * dpr); clampCam(); }
/* the view carried gently to a place (the one who asks), until it is there or the player takes hold of it */
const HOLD_MS = 380, HOLD_SLACK = 9;   /* how long a touch must be kept still to take hold, and how far a finger may wander meanwhile */
let glide = null;
function glideStep(dtMs) { if (!glide) return; const k = 1 - Math.pow(0.004, dtMs / 1000), cxw = cam.x + cv.width / cam.z / 2, cyw = cam.y + cv.height / cam.z / 2, nx = cxw + (glide.wx - cxw) * k, ny = cyw + (glide.wy - cyw) * k; cam.z += (glide.z - cam.z) * k;
  cam.x = nx - cv.width / cam.z / 2; cam.y = ny - cv.height / cam.z / 2; clampCam(); if (Math.abs(glide.wx - nx) < 0.5 && Math.abs(glide.wy - ny) < 0.5 && Math.abs(glide.z - cam.z) < 0.01) glide = null; }
function paceCheck(dtMs) { slowMs = slowMs * 0.95 + dtMs * 0.05;
  if (slowMs > 30) { fastN = 0; if (++slowN > 90 && dprCap > 1 && (window.devicePixelRatio || 1) > 1) { const cxw = cam.x + cv.width / cam.z / 2, cyw = cam.y + cv.height / cam.z / 2; dprCap = Math.max(1, Math.min(dprCap, window.devicePixelRatio || 1) - 0.5); slowN = 0; lastDprT = now; resize(); cam.x = cxw - cv.width / cam.z / 2; cam.y = cyw - cv.height / cam.z / 2; clampCam(); } }
  else { slowN = 0; if (slowMs < 13 && dprCap < 2 && now - lastDprT > 30000 && ++fastN > 900) { const cxw = cam.x + cv.width / cam.z / 2, cyw = cam.y + cv.height / cam.z / 2; dprCap = Math.min(2, dprCap + 0.5); fastN = 0; lastDprT = now; resize(); cam.x = cxw - cv.width / cam.z / 2; cam.y = cyw - cv.height / cam.z / 2; clampCam(); } } }
const minZ = () => Math.min(cv.width / WW, cv.height / WH) * 0.96, maxZ = () => 5 * dpr;
let kBox = null, kBoxT = -1;
function knownBox() {
  if (SHOW_ALL) return { x0: 0, y0: 0, x1: N - 1, y1: N - 1 };
  if (kBox && kBoxT === S.tickNo) return kBox;
  let x0 = N, y0 = N, x1 = -1, y1 = -1; for (let i = 0; i < N * N; i++) if (W.known[i]) { const x = i % N, y = (i / N) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) { x0 = x1 = T0.x; y0 = y1 = T0.y; }
  kBoxT = S.tickNo; return (kBox = { x0, y0, x1, y1 });
}
/* the new look keeps the middle of the view over the land, within the smallest diamond from which each corner of the land just comes
   into view (its tips are where the view's side reaches the land's corner): the land fills the frame wherever it can, the land beyond
   shows only toward the corners and edges, and every part of the land can still be brought into sight */
function clampOnLand(vw, vh) {
  const hx = N * TW / 2, hy = N * TH / 2, ym = OY + hy, ax = vw / 2 / hx, ay = vh / 2 / hy, lu = 1 - ax, lv = 1 - ay;
  let u = lu > 0 ? (cam.x + vw / 2 - OX) / hx / lu : 0, v = lv > 0 ? (cam.y + vh / 2 - ym) / hy / lv : 0;
  const a = Math.abs(u), b = Math.abs(v);
  if (a + b > 1) { const sh = (a + b - 1) / 2; let a2 = a - sh, b2 = b - sh; if (a2 < 0) { a2 = 0; b2 = 1; } else if (b2 < 0) { b2 = 0; a2 = 1; } u = Math.sign(u) * a2; v = Math.sign(v) * b2; }
  cam.x = OX + (lu > 0 ? u * lu : 0) * hx - vw / 2; cam.y = ym + (lv > 0 ? v * lv : 0) * hy - vh / 2;
}
function clampCam() {
  cam.z = clamp(cam.z, minZ(), maxZ());
  const vw = cv.width / cam.z, vh = cv.height / cam.z;
  if (NEWLOOK) { clampOnLand(vw, vh); return; }
  /* the camera keeps to the land that has been seen */
  const kb = knownBox(), x0 = isoX(kb.x0, kb.y1 + 1), x1 = isoX(kb.x1 + 1, kb.y0), y0 = isoY(kb.x0, kb.y0) - 60, y1 = isoY(kb.x1 + 1, kb.y1 + 1) + CLIFF;
  cam.x = vw >= x1 - x0 ? (x0 + x1 - vw) / 2 : clamp(cam.x, x0 - vw * 0.3, x1 - vw * 0.7);
  cam.y = vh >= y1 - y0 ? (y0 + y1 - vh) / 2 : clamp(cam.y, y0 - vh * 0.3, y1 - vh * 0.7);
}
const toWorld = (sx, sy) => ({ x: cam.x + sx * dpr / cam.z, y: cam.y + sy * dpr / cam.z });
const toCell = (sx, sy) => { const w = toWorld(sx, sy), c = cellAt(w.x, w.y); return { x: clamp(c.x, 0, N - 0.01), y: clamp(c.y, 0, N - 0.01), wx: w.x, wy: w.y }; };
function zoomAt(sx, sy, f) { const w = toWorld(sx, sy); cam.z = clamp(cam.z * f, minZ(), maxZ()); cam.x = w.x - sx * dpr / cam.z; cam.y = w.y - sy * dpr / cam.z; clampCam(); }
const ptrs = new Map(); let pinch = null, held = null, heldThing = null, act = null, lastStrike = 0, bolt = null;
function actorAt(w) {
  let best = null, bd = 26;
  for (const r of actors.values()) {
    if (r.dead || r.hidden || r.carriedBy || r.pose === 'hidden') continue;
    const sp = lookOf(r.a).grown[0], d = Math.hypot(isoX(r.x, r.y) - w.x, isoY(r.x, r.y) - sp.h * 0.4 - w.y);
    if (d < bd) {
      bd = d;
      best = r;
    }
  }
  return best;
}
/* the hand lifts what is at a place: asks the simulation for it, and remembers its picture to carry */
function liftAt(c, w, ground) {
  const inb = (x, y) => x >= 0 && y >= 0 && x < N && y < N, T = S.tribe;
  for (let d = 0; d <= 2; d++) { const x = (c.x | 0) + d, y = (c.y | 0) + d; if (!inb(x, y)) continue; const i = y * N + x;
    const tall = W.tree[i] > 0.1 || T.sites.some(q => !q.upon && Math.abs(q.x - x) <= 1 && Math.abs(q.y - y) <= 1);
    const low = W.burn[i] > 0 || (S.piles || []).some(p => p.x === x && p.y === y) || (S.popPeople && Math.abs(x - T.x) <= 1 && Math.abs(y - T.y) <= 1);
    const bare = W.water[i] || (W.rock && W.rock[i] >= 0.15);
    if (!(tall || (d === 0 && (low || (ground && bare))))) continue;
    const pr = props.get('t' + i), img = pr ? pr.img : null, h = W.G.pick(x, y); if (!h) continue;
    heldThing = { h, img, wx: w.x, wy: w.y, cx: x, cy: y };
    say({ fire: 'Fire.', water: 'Water, cupped in the hand.', tree: 'A tree, roots and all.', site: L.t('Lifted off its ground: %1.', kindA(h.kind || 'building')), pile: { meat: 'Meat.', wood: 'Logs.', stone: 'A stone.' }[h.kind] }[h.k] || '', false, true);
    if (h.k === 'tree' || h.k === 'pile') repaintCells(x - 2, y - 2, x + 2, y + 2);
    if (h.k === 'tree') props.delete('t' + i);   /* the tree is in the hand now, not left standing as a ghost */
    reconcile(); return true; }
  return false;
}
cv.addEventListener('pointerdown', e => {
  glide = null;
  if (paused) return; cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) { const [p, q] = [...ptrs.values()]; pinch = { d: Math.hypot(p.x - q.x, p.y - q.y), mx: (p.x + q.x) / 2, my: (p.y + q.y) / 2 }; if (held) dropHeld(); act = null; return; }
  const w = toWorld(e.clientX, e.clientY);
  if (tool === 'hand') {
    /* THE HAND TAKES HOLD ONLY WHEN HELD. A touch that moves is the view being moved, and lifts nothing. A touch kept still for a moment takes hold of
       what is under it: a ring closes round the place while it does, and the thing is marked. A touch on a person, let go at once, only shows who they are */
    const r = actorAt(w);
    act = { id: e.pointerId, x: e.clientX, y: e.clientY, pan: true, cand: r || null, moved: false, t0: now, x0: e.clientX, y0: e.clientY };
  }
  else if (tool === 'strike') {
    if (now - lastStrike > 600) {
      lastStrike = now;
      const c = toCell(e.clientX, e.clientY), r = actorAt(w);
      /* the bolt hits the creature under the pointer, wherever the simulation has it; else the tile */
      if (r && !r.dead) W.G.strike(r.a.x, r.a.y, r.a.id); else W.G.strike(c.x | 0, c.y | 0);
      bolt = { x: w.x, y: w.y, t: now, seed: (Math.random() * 99) | 0 };
      takeEvents(true);
      scatterFrom(c.x, c.y, 4);
      burst(c.x, c.y, 'smoke', 10);
      burst(c.x, c.y, 'ember', 12);
      for (let i = 0; i < N * N; i++) if (W.burn[i] > 0) scar[i] = 1;
      reconcile();
      repaintCells(c.x - 2, c.y - 2, c.x + 2, c.y + 2);
    }
  }
  else act = { id: e.pointerId, x: e.clientX, y: e.clientY, acc: 0, t: 0 };
});
cv.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId); if (!p) return; const ox = p.x, oy = p.y; p.x = e.clientX; p.y = e.clientY;
  if (ptrs.size >= 2 && pinch) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    cam.x -= (mx - pinch.mx) * dpr / cam.z;
    cam.y -= (my - pinch.my) * dpr / cam.z;
    zoomAt(mx, my, d / Math.max(1, pinch.d));
    pinch = { d, mx, my };
    return;
  }
  if (!act || act.id !== e.pointerId) return; act.x = p.x; act.y = p.y;
  /* a finger carried over the panel (below, or at the side) still sets things on the ground that can be seen: the last row or column of the view */
  const px = Math.min(p.x, (cv.clientWidth || innerWidth) - 1), py = Math.min(p.y, (cv.clientHeight || innerHeight) - 1);
  if (held) { const c = toCell(px, Math.min(p.y + 10, (cv.clientHeight || innerHeight) - 1)); held.x = c.x; held.y = c.y; }
  else if (heldThing) { const w2 = toWorld(px, py); heldThing.wx = w2.x; heldThing.wy = w2.y; if (heldThing.h.k === 'site') { const c2 = toCell(px, py), hu = huts.find(q => q && q.id === heldThing.h.id); if (hu) { hu.x = c2.x; hu.y = c2.y; } } }
  else if (act.pan) { if (!act.moved && Math.hypot(p.x - act.x0, p.y - act.y0) < HOLD_SLACK) return;   /* a finger is never quite still: this much is not yet moving the view */
    if (!act.moved) { act.moved = true; cam.x -= (p.x - act.x0) * dpr / cam.z; cam.y -= (p.y - act.y0) * dpr / cam.z; } else { cam.x -= (p.x - ox) * dpr / cam.z; cam.y -= (p.y - oy) * dpr / cam.z; } clampCam(); }
});
function dropHeld() {
  const r = held; held = null; if (!r) return; r.held = false; r.a.held = false;
  if (isWater(r.x, r.y)) { const q = near(r.x, r.y, 2); r.x = q.x; r.y = q.y; ripples.push({ x: isoX(r.x, r.y), y: isoY(r.x, r.y), t: now }); }
  { const res = W.G.setDown(r.a, clamp(r.x | 0, 0, N - 1), clamp(r.y | 0, 0, N - 1)); if (res === 'penned') say(L.t('Set down in the pen: it is kept with the herd now.'), false, true); } burst(r.x, r.y, 'dust', 6); showSeen();
  // a moment to get its bearings, then it carries on from where it was put
  const P = new Plan(r), u = tickFrac; P.wait(u, 'idle'); P.wait(0.04, 'hop'); P.wait(0.06, 'look'); r.plan = null;
  if (r.a.d.people) { P.go(camp.x + R(-1, 1), camp.y + R(-1, 1), SPEED.person.walk); } else { const e = endOf(r.a); P.go(e.x, e.y, SPEED[kind(r.a)].walk); }
  P.done('idle'); r.si = -1; for (const s of r.plan) if (s.u1 <= u) { s.u0 = s.u1 = u; }
}
/* THE HAND HELPS. A touch let go at once (not held, not moved) on something that is not a person: the hand does there what one of the people would do,
   sooner. The simulation says what came of it (W.G.tend); here it is only shown. A thing drawn tall (a house going up, a fruit tree) is found from
   the tiles its picture covers, as when it is lifted */
const kindA = k => { const w = L.t(KIND_WORD[k] || k); return L.pt ? w : (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w; };   /* English wants an article before the kind; the Portuguese words carry their own */
const KIND_WORD = { tent: 'shelter', aframe: 'lodge', hut: 'hut', pithouse: 'pit house', longhouse: 'longhouse', house: 'house', bridge: 'bridge', fence: 'fence', masonsyard: "mason's yard", smithy: 'smithy', limekiln: 'lime kiln', church: 'church', well: 'well', storehouse: 'storehouse', granary: 'granary', kiln: 'kiln', workshop: 'workshop', pen: 'pen', healerhouse: "healer's house", tallyhouse: 'tally house', dairy: 'dairy', hall: 'hall', shrine: 'shrine', longhouse: 'longhouse', pithouse: 'pit house', aframe: 'shelter' };
function tapAt(e) {
  const w = toWorld(e.clientX, e.clientY), c = toCell(e.clientX, e.clientY), r = actorAt(w), T = S.tribe; let res = null;
  /* a person squarely under the finger is only looked at; one merely standing near a building does not keep the touch from it */
  /* (someone at work on a building yields to it: a touch on a builder at the plot is a touch on the plot) */
  const onPerson = r && !r.dead && r.a.d.people, atWork = onPerson && r.a.act && (r.a.act.k === 'build' || r.a.act.k === 'haul') && r.a.act.site, squarely = onPerson && !atWork && Math.hypot(isoX(r.x, r.y) - w.x, isoY(r.x, r.y) - 11 - w.y) < 8;
  if (squarely) { tappedT = now; return typeof openPerson === 'function' ? openPerson(r.a) : false; }
  /* the flame itself, unless the touch is squarely on someone sitting by it: what is asked at the fire */
  if (S.popPeople && typeof openFire === 'function' && Math.hypot(w.x - isoX(fire.x, fire.y), w.y - (isoY(fire.x, fire.y) - 8)) < 15) { tappedT = now; return openFire(); }
  if (r && !r.dead && !r.hidden && !onPerson) res = W.G.tend(0, 0, r.a.id);
  else for (let d = 0; d <= 2 && !res; d++) { const x = (c.x | 0) + d, y = (c.y | 0) + d; if (x < 0 || y < 0 || x >= N || y >= N) continue; const i = y * N + x;
    const site = S.tribes.some(B => B.sites.some(q => W.BUILDINGS[q.kind] && q.kind !== 'fence' && !q.upon && Math.abs(q.x - x) <= 1 && Math.abs(q.y - y) <= 1));   /* going up (to be helped) or standing (to be looked at) */
    const fireAt = S.popPeople && Math.abs(x - T.x) <= 1 && Math.abs(y - T.y) <= 1;
    if (!(site || (W.fruit[i] > 0.1 && (d === 0 || W.tree[i] > 0.1)) || (d === 0 && (W.burn[i] > 0 || W.field[i] || fireAt)))) continue;
    res = W.G.tend(x, y); }
  if (!res) return false;
  return tended(res);
}
function tended(res) {
  const x = res.x + 0.5, y = res.y + 0.5, n1 = v => v >= 10 ? Math.round(v) : Math.round(v * 10) / 10, kw = L.t(KIND_WORD[res.kind] || res.kind || 'building'), hut = res.id ? huts.find(q => q && q.id === res.id) : null;
  if (res.k === 'fire') return typeof openFire === 'function' ? openFire() : false;
  if (res.k === 'site') { tappedT = now; return typeof openSite === 'function' ? openSite(res.id) : false; }
  const pop = (item, n) => { if (pops.length < 40) pops.push({ x, y, t: now, item, n: '+' + n1(n) }); };
  switch (res.k) {
    case 'pick': pop('basket', res.amt); burst(x, y, 'sparkle', 4); say(res.home ? L.t('Picked, and set down at the door of those who asked.') : L.t('Picked, and set down in the store by the fire.'), false, true); break;
    case 'reap': if (pops.length < 40) pops.push({ x, y, t: now, grain: n1(res.grain), veg: n1(res.veg) }); burst(x, y, 'dust', 5); say(L.t('Reaped before the frost or the deer could have it: it is in their larder.'), false, true); break;
    case 'green': say(L.t('The crop is not ripe enough to cut yet.'), false, true); break;
    case 'bare': say(L.t('Nothing left standing on this lot.'), false, true); break;
    case 'milk': pop('basket', res.amt); say(L.t('Milked: a pail for the store. It will not keep long.'), false, true); break;
    case 'dry': say(L.t('She has been milked today.'), false, true); break;
    case 'thin': say(L.t('She is too thin to give milk.'), false, true); break;
    case 'shoo': scatterFrom(x, y, 2.5); burst(x, y, 'dust', 6); say(res.pred ? L.t('Sent running, away from the houses.') : L.t('Startled: it runs for cover.'), false, true); break;
    case 'doused': burst(x, y, 'smoke', 8); say(L.t('The fire is beaten out.'), false, true); break;
    case 'cleared': burst(x, y, 'dust', 10); say(L.t('The trees on the plot are down: timber for the build.'), false, true); break;
    case 'wants': { if (typeof openSite === 'function') openSite(res.id, true); const w = Math.ceil(res.wood - 1e-6), st = Math.ceil(res.stone - 1e-6);
      say(L.t('The %1 wants %2 before it can go higher. Hold a pile of it, or a tree, and set it down here.', kw, [w > 0 ? L.t(w === 1 ? '%1 log' : '%1 logs', w) : '', st > 0 ? L.t(st === 1 ? '%1 stone' : '%1 stones', st) : ''].filter(Boolean).join(L.t(' and '))), false, true); if (hut) hut.wantT = now; break; }
    case 'build': if (hut) hut.workedAt = now; burst(x, y, 'dust', 4); say(L.t('The %1 goes up under your hand.', kw), false, true); break;
    case 'stage': if (hut) hut.workedAt = now; burst(x, y, 'dust', 8); say(L.t('The %1 is a stage higher.', kw), false, true); break;
    case 'raised': syncHuts(); { const h2 = huts.find(q => q && q.id === res.id); if (h2) h2.workedAt = now; } say(L.t('The %1 stands.', kw), false, true); break;
    default: return false;
  }
  try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) { /* no matter */ }
  syncHuts(); takeEvents(true); reconcile(); repaintCells((x | 0) - 2, (y | 0) - 2, (x | 0) + 2, (y | 0) + 2); showSeen(); lastTap = -1e9; tappedT = now;
  return true;
}
let tappedT = -1e9;
const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (act && act.id === e.pointerId) { if (held) dropHeld(); if (heldThing) dropThing(e);
    else if (e.type === 'pointerup' && tool === 'hand' && act.pan && !act.moved && !paused && now - act.t0 < HOLD_MS) { if (!tapAt(e) && hideCard) hideCard(); }   /* a touch that found nothing to do puts an open card away */
    act = null; } };
/* those who saw the hand just now show what they made of it: a heart for a want answered, fear for harm, the hand for a wonder */
function showSeen() { let w = 0; for (const r of actors.values()) { const a = r.a; if (!a.d.people || r.dead || a.sawT !== S.tickNo || !a.sawHow) continue; const b = a.sawHow === 'gift' ? 'love' : a.sawHow === 'harm' ? 'afraid' : 'hand'; a.sawHow = ''; if (b === 'hand' && w++ >= 5) continue; r.bub = b; r.bubT = now + Math.random() * 500; } }
function dropThing(e) {
  const ht = heldThing; heldThing = null; const c = toCell(Math.min(e.clientX, (cv.clientWidth || innerWidth) - 1), Math.min(e.clientY, (cv.clientHeight || innerHeight) - 1)), x = clamp(c.x | 0, 0, N - 1), y = clamp(c.y | 0, 0, N - 1), res = W.G.drop(ht.h, x, y);
  const SAY = { store: 'Set down by the fire: it is the village\'s now.', spark: 'Stone on stone: a spark, and the dry grass has caught.', fire: 'Fire, set down.', out: 'The fire is out in the water.', doused: 'The water has put the fire out.',
    wet: 'Water on the ground.', tree: 'The tree stands where it was put.', logs: 'The tree has come down as logs.', site: 'Set down on the nearest free lot.', back: 'There is no free lot there: it is back where it stood.',
    laid: L.t('Laid on the plot: it is in the build now.'), stage: L.t('Laid, and put up: the building is a stage higher.'), raised: L.t('The last of it is up. It stands.'), beside: L.t('The plot has enough of that for now: it lies beside it.'), bridged: L.t('The last log is laid. The bridge is open.'),
    ground: L.t('Set down on the ground: it lies there for whoever fetches it.'),
    rebuild: L.t('Set down at their door: they know a better roof, and have begun to rebuild this one. Touch it to help put it up.'),
    larder: L.t('Set down at their door: it is in their larder.'), hearth: L.t('Set down at their door: split for their hearth.') };
  if (SAY[res]) say(SAY[res], false, true);
  if (res === 'spark' || res === 'fire') { burst(c.x, c.y, 'ember', 12); burst(c.x, c.y, 'smoke', 8); scatterFrom(c.x, c.y, 3); for (let i = 0; i < N * N; i++) if (W.burn[i] > 0) scar[i] = 1; }
  else if (res === 'wet' || res === 'doused') burst(c.x, c.y, 'splash', 8, { vy: -0.03, max: 350 }); else if (res === 'out' || res === 'water') ripples.push({ x: isoX(c.x, c.y), y: isoY(c.x, c.y), t: now });
  else burst(c.x, c.y, 'dust', 6);
  if (res === 'site' || res === 'back') { syncLots(); syncHuts(); startPaint(); }
  if (res === 'laid' || res === 'stage' || res === 'raised' || res === 'rebuild') { syncHuts(); if (res === 'rebuild') { burst(c.x, c.y, 'sparkle', 10); ripples.push({ x: isoX(c.x, c.y), y: isoY(c.x, c.y), t: now, gold: 1 }); refreshHints(); } for (const q of huts) if (q && Math.abs(q.x - x) <= 1.6 && Math.abs(q.y - y) <= 1.6) q.workedAt = now; }
  if (res === 'bridged') { syncCrossings(); startPaint(); }
  takeEvents(true); reconcile(); repaintCells(x - 3, y - 3, x + 3, y + 3); showSeen();
  for (const p of props.values()) if (p.born === now) { p.born = now - 1100; p.pop = now; }   /* set down whole, with a small bounce, not faded in */
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.15 : 0.87); }, { passive: false });
let lastTap = 0; cv.addEventListener('click', e => { if (now - tappedT < 500) { lastTap = -1e9; return; } if (now - lastTap < 320 && tool === 'hand') zoomAt(e.clientX, e.clientY, 1.8); lastTap = now; });   /* a touch that helped is not half of a double touch to come closer */
// creatures near a sudden blow run from it
function scatterFrom(x, y, rad) {
  for (const r of actors.values()) {
    if (r.dead || r.held || r.hidden || r.carriedBy) continue; const d = Math.hypot(r.x - x, r.y - y); if (d > rad || d < 0.01) continue;
    const P = new Plan(r), u = tickFrac, fx0 = r.x + (r.x - x) / d * 1.8, fy0 = r.y + (r.y - y) / d * 1.8, q = isWater(fx0, fy0) ? near(r.x, r.y, 1.5) : { x: fx0, y: fy0 }, k = kind(r.a);
    P.wait(u, 'idle'); P.go(q.x, q.y, SPEED[k].run, 'run'); P.wait(0.1, 'look'); if (!r.a.d.people) { const e = endOf(r.a); P.go(e.x, e.y, SPEED[k].walk); } P.done('idle');
    for (const s of r.plan) if (s.u1 <= u) s.u0 = s.u1 = u; r.si = -1; r.bub = 'afraid'; r.bubT = now;
  }
}
// the powers: each one pushes the engine at the touched place, and the ground answers at once
function usePower(dtMs) {
  if (act && tool === 'hand' && act.pan && !act.moved && !held && !heldThing && now - act.t0 > HOLD_MS) {
    const r = act.cand && !act.cand.dead && act.cand.a.alive ? act.cand : null;
    if (r) { held = r; r.held = true; r.a.held = true; r.bub = 'afraid'; r.bubT = now; const c = toCell(act.x, act.y + 10); held.x = c.x; held.y = c.y; { const who = W.describe(r.a); if (who) { if (r.a.d.people) showWho(r.a, who); else say(who, false, true); } } act.pan = false; }
    else if (liftAt(toCell(act.x, act.y), toWorld(act.x, act.y), true)) act.pan = false; else act.t0 = 1e15;
    if (!act.pan) { act.tookT = now; try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) { /* no matter */ } } }
  if (!act || tool === 'hand' || tool === 'strike') return; act.acc += dtMs; act.t += dtMs; if (act.acc < 120) return;
  const frac = act.acc / 2500; act.acc = 0; const c = toCell(act.x, act.y), x = c.x | 0, y = c.y | 0, cold = W.tempAt(y * N + x) < 0;
  if (tool === 'rain') {
    W.G.rain(x, y, 2, 0.2 * frac);
    if (!cold) for (let k = 0; k < 3; k++) {
      const q = { x: c.x + R(-2.3, 2.3), y: c.y + R(-2.3, 2.3) };
      if (isWater(q.x, q.y)) ripples.push({ x: isoX(q.x, q.y), y: isoY(q.x, q.y), t: now, small: 1 }); else burst(q.x, q.y, 'splash', 2, { vy: -0.03, max: 350 });
    }
  }
  else if (tool === 'sun') {
    const hadSnow = W.snow[y * N + x] > 0.02;
    W.G.sun(x, y, 2, 7 * frac);
    burst(c.x + R(-1.5, 1.5), c.y + R(-1.5, 1.5), 'heat', 3);
    if (hadSnow) burst(c.x + R(-1.5, 1.5), c.y + R(-1.5, 1.5), 'steam', 2);
  }
  else if (tool === 'grow') {
    W.G.grow(x, y, 2, 0.12 * frac);
    burst(c.x + R(-1.8, 1.8), c.y + R(-1.8, 1.8), 'sparkle', 4);
    if (Math.random() < 0.5) burst(c.x + R(-1.5, 1.5), c.y + R(-1.5, 1.5), 'petal', 1);
  }
  repaintCells(x - 3, y - 3, x + 3, y + 3); reconcile();
  // those under the touch notice it
  for (const r of actors.values()) {
    if (r.dead || r.hidden || r.carriedBy || Math.hypot(r.x - c.x, r.y - c.y) > 2.6 || Math.random() > 0.08) continue; const T = W.tempAt((r.y | 0) * N + (r.x | 0));
    if (tool === 'rain') say2(r, cold ? 'cold' : 'wet');
    else if (tool === 'sun') say2(r, T > 30 ? 'hot' : T < r.a.d.comfort + 6 ? 'warm' : 'fed');
    else if (tool === 'grow' && r.a.d.people) say2(r, 'play');
  }
}

// ================================================================== chronicle: a few words when something big happens
/* Tight-cropped, cached 1:1 pixel-art thumbnail URLs for ideas & knacks (used in Town panel, Chronicle rows, and discovery banners) */
const iconCache = new WeakMap();
function iconUrl(im) {
  if (!im || !im.width || !im.height) return '';
  let u = iconCache.get(im); if (u !== undefined) return u;
  u = '';
  try {
    const w = im.width, h = im.height, tc = mkC(w, h), tx = tc.getContext('2d', { willReadFrequently: true });
    tx.drawImage(im, 0, 0);
    const d = tx.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 16) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 >= x0) {
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1, sz = Math.max(bw, bh) + 2;
      const oc = mkC(sz, sz), ox = oc.getContext('2d');
      ox.imageSmoothingEnabled = false;
      ox.drawImage(tc, x0, y0, bw, bh, Math.floor((sz - bw) / 2), Math.floor((sz - bh) / 2), bw, bh);
      u = oc.toDataURL();
    }
  } catch (e) { u = ''; }
  iconCache.set(im, u); return u;
}
function ideaSprite(k) {
  if (!k) return null;
  if (A.knack && A.knack[k]) return A.knack[k];
  const m = {
    fire: A.fire && A.fire[0], nightfire: (A.struct && A.struct.watch_fire) || (A.fire && A.fire[0]),
    tent: A.tent, hut: A.hut, house: A.house, masonry: A.masonsyard || A.house,
    farm: A.grainCrop && A.grainCrop[3], plough: A.workshop, pottery: A.kiln, granary: A.granary,
    well: A.well, spring: A.well, irrigation: (A.grainCrop && A.grainCrop[2]) || A.well,
    palisade: A.fenceX, wheel: A.cart, tools: A.smithy || A.workshop,
    medicine: A.healerhouse, writing: A.tallyhouse, council: A.hall, cheese: A.dairy,
    rites: A.shrine, bridge: A.bridgeX, midden: (A.struct && A.struct.midden) || A.grave,
    concrete: A.limekiln || A.masonsyard, herd: A.pen,
    fish: (A.struct && A.struct.pier) || (A.knack && A.knack.nets),
    hunt: A.knack && A.knack.thrower, grave: A.grave,
    herb: A.fern && A.fern[0] && A.fern[0].plain
  };
  return m[k] || null;
}
function ideaIcon(k) { return iconUrl(ideaSprite(k)); }
const CHRON_MATCH = [
  ['cord', /twist cord/], ['tar', /people have tar/], ['daub', /woven rods, drying hard/],
  ['clothes', /Hides cut to the body/], ['capes', /twined into capes/], ['needle', /bored through at one end: a needle/],
  ['harenets', /strung across the runs/], ['nets', /knotted into a net/], ['harpoons', /barbed points and set on shafts/],
  ['quern', /between a flat stone and a round one/], ['oven', /buried with the food in a pit/],
  ['sickle', /Flint blades set in a curved haft/], ['thrower', /antler hook to throw the spear/],
  ['bow', /springy stave strung with cord/], ['pits', /sealed with earth\. (?:Grain|They keep)/],
  ['ferment', /wrapped in skins, and left to sour/], ['smoke', /smoke their food/], ['store', /people have a cache/],
  ['flake', /make sharp stones/], ['gather', /dig for food/], ['grave', /bury their dead/],
  ['tent', /shelters of branches/], ['fish', /the people fish\./], ['spring', /drink from running water/],
  ['nightfire', /keep a fire through the night/], ['fire', /[Tt]he people have fire\.|taken fire for themselves/],
  ['hunt', /the people hunt\./], ['hut', /learned to build huts|have built huts/],
  ['house', /build in timber|bigger house/], ['masonry', /^Masonry\./], ['farm', /begun to sow|learned to sow/],
  ['plough', /^Plough\./], ['pottery', /^Pottery\./], ['granary', /^Granary\./],
  ['well', /dig a well|have a well/], ['irrigation', /^Irrigation\./], ['palisade', /^Palisade\./],
  ['wheel', /built a cart/], ['tools', /^Tools\./], ['medicine', /^Medicine\./],
  ['writing', /^Writing\.|Notches cut along a bone/], ['council', /will meet, and one they all trust/],
  ['cheese', /^Cheese\./], ['rites', /keep their dead|keep the dead|burial ground/],
  ['bridge', /^Bridge\.|lashed together with cord and laid across/], ['midden', /carry their waste away/],
  ['concrete', /^Concrete\./], ['herb', /found a use for something that grows near/]
];
function chronKey(t) {
  if (!t) return '';
  for (let i = 0; i < CHRON_MATCH.length; i++) if (CHRON_MATCH[i][1].test(t)) return CHRON_MATCH[i][0];
  return '';
}
function setBanner(el, text, k) {
  const src = k ? ideaIcon(k) : '';
  el.classList.toggle('hasIcon', !!src);
  if (src) {
    const img = document.createElement('img'); img.className = 'uiIcon'; img.src = src; img.alt = '';
    const sp = document.createElement('span'); sp.textContent = text;
    el.replaceChildren(img, sp);
  } else el.textContent = text;
}
const say = (() => {
  const el = document.getElementById('news'), q = []; let h = 0, at = -1e9, cur = null;
  const next = () => { clearTimeout(h); cur = q.shift(); if (!cur) { el.style.opacity = 0; h = 0; return; }
    setBanner(el, cur.t, cur.k || (cur.first ? chronKey(cur.t) : '')); el.classList.toggle('first', !!cur.first); el.style.opacity = 1; at = Date.now(); h = setTimeout(next, cur.first ? 9000 : 6500); };
  /* one line at a time, each long enough to read; three wait at most, the oldest gives way; what the hand does is said at once */
  return (t, first, urgent, k) => { if (!t) return; if (urgent) q.length = 0; else if (q.length > 2) q.shift(); q.push({ t, first, k });
    if (!h || urgent) return next(); clearTimeout(h); h = setTimeout(next, Math.max(0, at + (cur && cur.first ? 5000 : 2800) - Date.now())); };
})();
let logSeen = 0, hadPeople = true, hadFlood = false;
function chronicle() {
  while (logSeen < S.log.length) { const e = S.log[logSeen++]; if (e.band === undefined || e.band === -1 || e.band === (S.watch || 0)) say(e.text, e.first); }   /* the news of the band being watched, and of what passes between bands */
  if (hadPeople && !S.popPeople) say('The valley is empty of people.'); hadPeople = S.popPeople > 0;
  const fl = W.flood[T0.y * N + T0.x]; if (fl && !hadFlood && S.popPeople) say('The water has reached the camp.'); hadFlood = !!fl;
}

// ================================================================== drawing
const draws = [];
const put = (im, wx, wy, extra) => { const d = Object.assign({ y: wy, img: im, x: Math.round(wx - im.width / 2), top: Math.round(wy - im.height) }, extra); draws.push(d); return d; };
function lightAt(tod) { // 0 = full day, 1 = full night; tod runs over one day of DAY steps
  if (tod < 0.06) return 1 - tod / 0.06; if (tod < 0.6) return 0; if (tod < 0.76) return (tod - 0.6) / 0.16; if (tod < 0.94) return 1; return 1 - (tod - 0.94) / 0.12;
}
/* ---- the new look: shadows cast by one sun ----
   The sun stands low over the upper left of the screen, so everything that stands throws its shadow to the right and a little
   toward the viewer, as in the reference pictures. A shadow is worked out once for each picture (castOf) and kept. Each row of
   the picture's outline is taken as a slice through a round body (a crown, a back, a roof), so its shadow is an ellipse as wide
   as the slice and half as deep, moved along the ground by the slice's height. The shadows of a frame are drawn into one layer
   at full strength, so that two which overlap read as one shade, and the layer is laid over the ground once, multiplied: a
   shadow deepens green grass to a darker green and turns white snow blue grey. */
const SUN_RUN = 1.2, SUN_DROP = 0.2, SUN_THICK = 0.25, SUN_TINT = 'rgb(104,122,168)', SUN_STRENGTH = 0.64;
const CAST_S = NEWLOOK || DARKQ ? 1 : 0, CAST_B = NEWLOOK || DARKQ ? 2 : 0;   /* a thing that stands on its foot; a building, on its ground plan */
const CASTS = { tree: 1, bush: 1, rock: 1, crag: 1, ledge: 1, fence: 1, basket: 1, woodpile: 1, bench: 1, prop: 1, pile: 1, logs: 1, cart: 1, seat: 1, den: 1 };
let castS = new WeakMap(), castB = new WeakMap(), castDue = 0, shC = null;   /* shadows made, by picture; the layer of a frame's shadows */
/* the shadows are kept side by side on a few large sheets, so that a frame's hundreds of them are drawn from one or two pictures */
const SHEET = 1024; let sheet = null, sheetX = 0, sheetY = 0, sheetRow = 0, sheets = 0;
function sheetSlot(w, h) {
  if (w > SHEET || h > SHEET) return null;
  if (sheet && sheetX + w > SHEET) { sheetX = 0; sheetY += sheetRow; sheetRow = 0; }
  if (!sheet || sheetY + h > SHEET) {
    /* when many sheets have filled (people come and go, each with their own pictures), all shadows are made afresh */
    if (++sheets > 4) { sheets = 1; castS = new WeakMap(); castB = new WeakMap(); }
    sheet = mkC(SHEET, SHEET); sheet.x = sheet.getContext('2d'); sheet.x.globalCompositeOperation = 'lighter'; sheet.x.globalAlpha = 1 / 9; sheetX = sheetY = sheetRow = 0;
  }
  const r = { a: sheet, sx: sheetX, sy: sheetY }; sheetX += w; if (h > sheetRow) sheetRow = h; return r;
}
/* the shadow of a picture: null while it waits its turn to be made, false for a picture that casts none */
function castOf(im, bld) {
  const M = bld ? castB : castS; let c = M.get(im); if (c !== undefined) return c;
  if (performance.now() > castDue) return null;   /* a few new shadows a frame; the rest wait for the next one */
  c = false; const w = im.width, h = im.height;
  if (w > 0 && h > 0 && w * h <= 262144) {
    const t = mkC(w, h), tx = t.getContext('2d', { willReadFrequently: true }); tx.drawImage(im, 0, 0);
    const a = tx.getImageData(0, 0, w, h).data; let yb = -1;
    for (let y = h - 1; y >= 0 && yb < 0; y--) for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 100) { yb = y; break; }
    if (yb >= 0) {
      /* a building stands on a diamond whose middle is about a fifth of its width above its front corner, and its roof is drawn
         higher than it stands because the back of it is further off: its shadow is measured from that middle, and shorter; the slices
         below that middle (its walls) are kept narrow, so that no shadow shows on their sunlit side */
      const g0 = bld ? yb + 0.5 - w * 0.21 : yb + 0.5, hk = bld ? 0.6 : 1, E = [];
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let y = 0; y <= yb; y++) { const row = y * w * 4; for (let x = 0; x < w; x++) { if (a[row + x * 4 + 3] <= 100) continue; let e = x; while (e + 1 < w && a[row + (e + 1) * 4 + 3] > 100) e++;
        const hh = Math.max(0, g0 - y - 0.5) * hk, sw = e - x + 1, ex = (x + e + 1) / 2 + SUN_RUN * hh, ey = g0 + SUN_DROP * hh, rx = sw / 2 + 0.3, ry = Math.max(0.7, sw * (bld && !hh ? 0.19 : SUN_THICK));
        E.push(ex, ey, rx, ry); if (ex - rx < x0) x0 = ex - rx; if (ex + rx > x1) x1 = ex + rx; if (ey - ry < y0) y0 = ey - ry; if (ey + ry > y1) y1 = ey + ry; x = e; } }
      const P = 2, cw = Math.ceil(x1 - x0) + P * 2, ch = Math.ceil(y1 - y0) + P * 2, s = mkC(cw, ch), sx = s.getContext('2d');
      sx.fillStyle = SUN_TINT; sx.beginPath();
      for (let k = 0; k < E.length; k += 4) { const ex = E[k] - x0 + P, ey = E[k + 1] - y0 + P; sx.moveTo(ex + E[k + 2], ey); sx.ellipse(ex, ey, E[k + 2], E[k + 3], 0, 0, 6.2832); }
      sx.fill();
      /* softened at the edge: a three by three blur, summed so that the middle stays whole */
      const r = sheetSlot(cw, ch);
      if (r) { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) r.a.x.drawImage(s, r.sx + dx * 0.7, r.sy + dy * 0.7);
        c = { a: r.a, sx: r.sx, sy: r.sy, w: cw, h: ch, ox: x0 - P - w / 2, oy: y0 - P - h, id: ++castN }; }
    }
  }
  M.set(im, c); return c;
}
/* the shadows of what does not move (trees, stones, buildings, props) are drawn into a layer of their own and kept while the view,
   the light and those things stay as they were; the shadows of creatures, and of what the hand holds, are added on a copy of it,
   again only when one of them has moved */
let stC = null, stKey = '', stSig = NaN, dySig = NaN, castN = 0, castK = 0, castT = 0;
const layerOf = (c, lw, lh) => { if (!c) c = mkC(lw, lh); else if (c.width !== lw || c.height !== lh) { c.width = lw; c.height = lh; } if (!c.x) c.x = c.getContext('2d'); return c; };
const castSum = (sum, c, d) => (Math.imul(sum, 31) + c.id * 7919 + d.x * 131 + d.y * 17 + (d.alpha === undefined ? 64 : (d.alpha * 64) | 0) + (d.build === undefined ? 0 : (d.build * 256) | 0) + (d.grow === undefined ? 0 : (d.grow * 128) | 0) + (d.shadow && d.shadow.lifted ? 5 : 0)) | 0;
/* a longer shadow (low sun) is drawn out to the right from its sunlit edge, which stays at the foot of what casts it */
function castOne(X, d, c, len) {
  const ax = d.x + d.img.width / 2, g = (d.grow !== undefined ? d.grow : 1) * (d.build !== undefined ? Math.max(0.15, clamp((d.build - 0.36) / 0.64, 0, 1)) : 1);
  X.globalAlpha = (d.alpha === undefined ? 1 : d.alpha) * (d.shadow && d.shadow.lifted ? 0.55 : 1); X.drawImage(c.a, c.sx, c.sy, c.w, c.h, ax + c.ox * g, d.y + c.oy * g, c.w * g * len, c.h * g);
}
function castShadows(z, tod) {
  /* none at night, weaker while it rains or snows; the strength eases from one weather to the next */
  const night = DARKQ ? darkNow(tod) : lightAt(tod), want = SUN_STRENGTH * (1 - night) * (S.precip > 0 ? 0.5 : 1);
  castK = castT ? castK + (want - castK) * Math.min(1, Math.max(0, now - castT) / 1500) : want; castT = now; const k = castK; if (k < 0.02) return;
  /* the low sun of winter and of the ends of the day draws them out; as the light goes at dusk and dawn they fade */
  const len = Math.round((1 + 0.5 * (1 - W.sunHeight())) * (1 + 1.6 * night) * 40) / 40;
  /* the layer is as fine as the screen when seen from afar, coarser when zoomed in (shadows are soft) */
  const kk = Math.max(1, Math.min(4, Math.floor(z / 1.1))), lw = Math.ceil(cv.width / kk), lh = Math.ceil(cv.height / kk);
  const s = z / kk, ox = -Math.round(cam.x * z) / kk, oy = -Math.round(cam.y * z) / kk;
  const vx0 = cam.x - 260, vx1 = cam.x + cv.width / z + 20, vy0 = cam.y - 60, vy1 = cam.y + cv.height / z + 40;
  castDue = performance.now() + 4;
  /* running sums over the shadows in view say whether the kept layers still hold */
  let sig = 0, dsig = 0, dyn = 0, miss = false, held = null;
  for (let n = 0; n < draws.length; n++) { const d = draws[n], m = d.cast; if (!m) continue; d.cs = null;
    const ax = d.x + d.img.width / 2, ay = d.y; if (ax < vx0 || ax > vx1 || ay < vy0 || ay > vy1) continue;
    if (d.alpha !== undefined && d.alpha < 0.02) continue;
    const c = castOf(d.img, m === 2); if (!c) { if (c === null) miss = true; continue; } d.cs = c;
    if (d.shadow) { dyn++; dsig = castSum(dsig, c, d); } else sig = castSum(sig, c, d);
  }
  /* what the hand holds throws its shadow on the ground under it */
  if (heldThing) { const ht = heldThing, im = ht.h.k === 'tree' ? ht.img : ht.h.k === 'pile' ? A.item[ht.h.kind === 'wood' ? 'log' : ht.h.kind] : null, c = im ? castOf(im, false) : null;
    if (c) { held = { x: Math.round(ht.wx), y: Math.round(ht.wy), c }; dsig = (Math.imul(dsig, 31) + c.id * 7919 + held.x * 131 + held.y * 17) | 0; } }
  const key = lw + ',' + lh + ',' + s + ',' + ox + ',' + oy + ',' + len;
  let fresh = false;
  if (sig !== stSig || key !== stKey) {
    stC = layerOf(stC, lw, lh); const X = stC.x;
    X.setTransform(1, 0, 0, 1, 0, 0); X.globalAlpha = 1; X.clearRect(0, 0, lw, lh);
    X.setTransform(s, 0, 0, s, ox, oy); X.imageSmoothingEnabled = true;
    for (let n = 0; n < draws.length; n++) { const d = draws[n]; if (d.cs && !d.shadow) castOne(X, d, d.cs, len); }
    stSig = miss ? NaN : sig; stKey = key; fresh = true; dySig = NaN;
  }
  let L = stC;
  if (dyn || held) {
    if (fresh || dsig !== dySig || !shC || shC.width !== lw || shC.height !== lh) {
      shC = layerOf(shC, lw, lh); const X = shC.x;
      X.setTransform(1, 0, 0, 1, 0, 0); X.globalAlpha = 1; X.globalCompositeOperation = 'copy'; X.drawImage(stC, 0, 0); X.globalCompositeOperation = 'source-over';
      X.setTransform(s, 0, 0, s, ox, oy); X.imageSmoothingEnabled = true;
      for (let n = 0; n < draws.length; n++) { const d = draws[n]; if (d.cs && d.shadow) castOne(X, d, d.cs, len); }
      if (held) { const c = held.c; X.globalAlpha = 0.6; X.drawImage(c.a, c.sx, c.sy, c.w, c.h, held.x + c.ox, held.y + 20 + c.oy, c.w * len, c.h); }
      dySig = miss ? NaN : dsig;
    }
    L = shC;
  }
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalCompositeOperation = 'multiply'; cx.globalAlpha = k; cx.imageSmoothingEnabled = kk > 1;
  if (kk > 1) cx.drawImage(L, 0, 0, lw * kk, lh * kk); else cx.drawImage(L, 0, 0);
  cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1; cx.imageSmoothingEnabled = false; cx.setTransform(z, 0, 0, z, -Math.round(cam.x * z), -Math.round(cam.y * z));
}
function frame(t) {
  requestAnimationFrame(frame); const dtMs = Math.min(250, t - now); now = t;
  paceCheck(dtMs);
  glideStep(dtMs);
  propsFollowView(); watchFollowsView();
  const dts = paused ? 0 : dtMs * speed / 1000;
  if (!paused) {
    usePower(dtMs); gameMs += dtMs * speed; tickFrac += dtMs * speed / TICK_MS;
    /* a slow frame catches up on the steps it missed, a few at a time, so fast speeds stay fast on a slow device */
    /* with several bands a step is taken a band at a time, and no more of it in one frame than a few thousandths of a second allow */
    { const t0 = performance.now(); for (let n = 0; tickFrac >= 1 && n < 24; n++) { if (!midTick) { driftNote(); midTick = true; } if (!W.tickSlice()) { if (performance.now() - t0 > 10) break; continue; } midTick = false; tickFrac -= 1; onTick(); if (performance.now() - t0 > 14) break; } }
    if (tickFrac >= 1) tickFrac = 0.99;
  }
  if (!paint && groundWanted) startPaint();
  /* the ground gets a slice of each frame's time, more when the days run fast, in strips of rows */
  if (paint) { const t0 = performance.now(), budget = (speed > 1 || act ? 9 : 4) * (slowMs > 30 ? 0.3 : 1); do paintSome(6); while (paint && performance.now() - t0 < budget); }
  const z = cam.z, u = tickFrac, tod = ((S.tickNo % DAY) + u) / DAY, dark = DARKQ ? darkNow(tod) : lightAt(tod) * (speed >= 8 ? 0.5 : 1);
  cx.setTransform(1, 0, 0, 1, 0, 0);
  if (NEWLOOK) drawBeyond(cx, z);
  else { const sky = cx.createLinearGradient(0, 0, 0, cv.height); sky.addColorStop(0, '#31504f'); sky.addColorStop(1, '#1d3136'); cx.fillStyle = sky; cx.fillRect(0, 0, cv.width, cv.height); }
  cx.imageSmoothingEnabled = false; cx.setTransform(z, 0, 0, z, -Math.round(cam.x * z), -Math.round(cam.y * z));
  // ground, crossfading into its newest picture
  drawGround(cx);
  const vw = cv.width / z, vh = cv.height / z, vx0 = cam.x - (NEWLOOK ? 170 : 80), vx1 = cam.x + vw + 80, vy0 = cam.y - 20, vy1 = cam.y + vh + 150;
  const vis = (wx, wy) => wx > vx0 && wx < vx1 && wy > vy0 && wy < vy1;
  drawFlow(cx, vis);
  // cloud shadows drifting over the land
  const cloudy = S.precip > 0 ? 0.16 : 0.07;
  for (const c of clouds) {
    c.x += c.sp * dtMs * (speed || 0) * (paused ? 0 : 1) * 3;
    if (c.x - c.r > WW) {
      c.x = -c.r;
      c.y = OY + Math.random() * N * TH;
    }
    cx.globalAlpha = cloudy;
    cx.drawImage(A.shadowBlob, c.x - c.r, c.y - c.r * 0.5, c.r * 2, c.r);
  }
  cx.globalAlpha = 1;
  // ripples on the water
  for (let k = ripples.length - 1; k >= 0; k--) {
    const r = ripples[k], age = (now - r.t) / (r.gold ? 1800 : r.small ? 600 : 1300);
    if (age > 1) {
      ripples.splice(k, 1);
      continue;
    }
    cx.strokeStyle = r.gold ? 'rgba(255,217,90,' + (0.9 * (1 - age)).toFixed(2) + ')' : 'rgba(230,248,250,' + (0.7 * (1 - age)).toFixed(2) + ')';
    cx.lineWidth = r.gold ? 2 : 1;
    const rr = r.gold ? 4 + 30 * ease(Math.max(0, age)) : 3 + age * (r.small ? 7 : 16);
    cx.beginPath();
    cx.ellipse(r.x, r.y, Math.max(0.1, rr), Math.max(0.1, rr) * 0.5, 0, 0, 6.3);
    cx.stroke();
  }
  draws.length = 0;
  // ---- standing things
  for (const [key, p] of props) {
    const wx = isoX(p.x, p.y), wy = isoY(p.x, p.y) + (p.dy || 0); if (!vis(wx, wy)) continue;
    let al = clamp((now - p.born) / 1100, 0, 1); if (p.die) { al = Math.min(al, 1 - (now - p.die) / 1600); if (al <= 0) { props.delete(key); continue; } }
    al *= knownAt(p.x, p.y); if (al < 0.02) continue;
    const pImg = p.kind === 'waterfall' && p.frames ? p.frames[(((t / 145) | 0) + p.i) % p.frames.length] : (p.kind === 'flower' && p.lean && gustAt(p.x, p.y) > 0.5 ? p.lean : p.img);
    const d = put(pImg, wx, wy, { alpha: al < 1 ? al : undefined,
      sway: p.kind === 'tree' ? p.i : -1,
      tree: p.kind === 'tree',
      prev: p.prev && now - p.swap < 2400 ? p.prev : null,
      swapK: clamp((now - p.swap) / 2400, 0, 1) });
    if (NEWLOOK) d.cast = CASTS[p.kind] || 0;
    if (p.kind === 'waterfall' && dts > 0 && Math.random() < dts * 2.4) spawn('splash', wx + R(-6, 6), wy - 4, { vx: R(-0.006, 0.006), vy: -0.014, max: 650, s: 1 });
    if (p.kind === 'tree' && W.burn[p.i] > 0) put(A.flame[(((t / 140) | 0) + p.i) % 2], wx, wy - 6);
    if (p.pop && now - p.pop < 380) d.pop = (now - p.pop) / 380;
    if (p.home && p.kind === 'den') d.eyes = { x: wx, y: wy - 18, home: p.home.id };
    if (p.home && p.kind === 'burrow') d.peek = { x: wx, y: wy - 12, home: p.home.id };
    if (p.kind === 'tree' && dts > 0 && Math.random() < dts * 0.05) {
      const st = p.base.slice(2);
      if (st === 'gold' || st === 'red' || st === 'goldFruit') spawn('leafG', wx + R(-30, 30), wy - R(50, 90), { vx: R(-0.01, 0.01), vy: 0.012, max: 4200, floor: wy + R(-4, 8), leaf: 1 });
    }
  }
  // the camp: houses going up, the fire, graves
  syncHuts();
  /* who is at work on which house, and who is tucked away in which burrow, den or house: counted once a frame, not once a house */
  const workingOn = new Set(), hidHome = new Map(), hidHomeGrazer = new Map(), hidHut = new Map();
  for (const r of actors.values()) { if (r.step && r.step.pose === 'work' && r.step.site !== undefined) workingOn.add(r.step.site);
    if (r.pose === 'hidden') { const h = r.a.home; if (h) { hidHome.set(h, (hidHome.get(h) || 0) + 1); if (!r.a.d.eats.meat) hidHomeGrazer.set(h, (hidHomeGrazer.get(h) || 0) + 1); } if (r.step && r.step.hut) hidHut.set(r.step.hut, (hidHut.get(r.step.hut) || 0) + 1); } }
  for (let k = 0; k < huts.length; k++) {
    const h = huts[k]; if (!h) continue; const wx = isoX(h.x, h.y), wy = isoY(h.x, h.y) + 20;
    let al = 1; if (h.die) { al = 1 - (now - h.die) / 2500; if (al <= 0) { huts[k] = null; continue; } }
    const working = workingOn.has(h.k);
    if (working) h.workedAt = now;
    /* it rises only under someone's hands: while a builder is at it, and for a few moments after they put down their tools */
    const pWas = h.p;
    if (h.p < h.target && dts > 0 && (working || now - (h.workedAt || -1e9) < 6000)) h.p = Math.min(h.target, h.p + dts * (working ? 1 / 10 : 1 / 30));
    /* a roof finished: it settles with a bounce and a puff of dust, and those who built it raise their arms */
    if (pWas < 1 && h.p >= 1) { h.doneT = now; burst(h.x, h.y, 'dust', 14); for (const r of actors.values()) if (r.a.d.people && !r.dead && Math.hypot(r.x - h.x, r.y - h.y) < 3) { r.bub = 'play'; r.bubT = now + Math.random() * 400; r.cheer = now; } }
    const snowy = W.snow[(h.y | 0) * N + (h.x | 0)] > 0.08;
    /* a house turns its door toward the fire and the way its people walk: the drawing has the door on its left, so a house
       with the fire off to its right on screen is drawn mirrored (straight below the fire, half each way) */
    const toFire = (camp.x - camp.y) - (h.x - h.y), flip = toFire > 0.5 || (Math.abs(toFire) <= 0.5 && h.id % 2 === 1), face = im => flip ? mirrorOf(im) : im;
    if (h.upon) continue;   /* drawn with the house it stands on */
    if (h.was && h.p < 1) put(face(storeyed(dwellImg(h.was, h.lake, snowy, h.id), h.floors || 1)), wx, wy, { scaf: h.p, alpha: al < 1 ? al : undefined, hut: h, cast: CAST_B, flip, snowy });   // lived in while it is rebuilt around them
    else { const d = put(face(storeyed(dwellImg(h.kind, h.lake, snowy, h.id), (h.floors || 1) + (h.floorUp ? 1 : 0))), wx, wy, { build: h.p < 1 ? h.p : undefined, scaf: h.floorUp ? 0.6 : undefined, alpha: al < 1 ? al : undefined, hut: h, cast: h.p < 0.34 ? undefined : CAST_B, flip, snowy, pop: h.doneT && now - h.doneT < 450 ? (now - h.doneT) / 450 : undefined });
      /* a hearth burning inside: smoke from the chimney, or up through a hut's roof, or from a firing kiln / smithy / limekiln / council hall */
      if ((h.kind === 'house' || h.kind === 'hut' || h.kind === 'pithouse' || h.kind === 'longhouse' || h.kind === 'aframe') && !h.lake && h.p >= 1 && S.tickNo - (h.lit ?? -9) <= 1 && dts > 0 && Math.random() < dts * 1.6 && vis(wx, wy)) { const k2 = h.kind === 'house' ? 0.8 : 0.5; spawn('smoke', d.x + (flip ? 1 - k2 : k2) * d.img.width + R(-1, 1), d.top + 4, { vy: -0.014, vx: 0.005, max: 3400, s: 2, grow: 5 }); }
      if ((h.kind === 'kiln' || h.kind === 'hall' || h.kind === 'smithy' || h.kind === 'limekiln') && h.p >= 1 && dts > 0 && Math.random() < dts * (h.kind === 'hall' ? 0.9 : 2.2) && vis(wx, wy)) { spawn('smoke', d.x + d.img.width * 0.5 + R(-2, 2), d.top + 3, { vy: -0.015, vx: 0.005, max: 3200, s: 2, grow: 5 }); }
      /* windows lit at night where people are home (including lakehouses and village chapel) */
      h.win = null;
      if ((h.kind === 'house' || (A.houseArch && A.houseArch[h.kind])) && h.p >= 1 && (h.floors || 1) === 1 && !h.floorUp && A.houseLit) { const hv = dwellVar(h.kind, h.lake, h.id), L = hv ? (snowy ? hv.snowLit : hv.lit) : (h.lake ? null : snowy ? A.houseSnowLit : A.houseLit); if (L) { h.win = { x: d.x + (flip ? 0.19 : 0.81) * d.img.width, y: d.top + 0.64 * d.img.height }; d.lit = h.sleepers && dark > 0.1 ? (flip ? mirrorOf(L) : L) : null; } }
      else if (h.kind === 'church' && h.p >= 1 && A.churchLit && dark > 0.1) { const L = snowy ? A.churchSnowLit : A.churchLit; d.lit = flip ? mirrorOf(L) : L; } }
  }
  for (let k = huts.length - 1; k >= 0 && !huts[k]; k--) huts.pop();
  for (const g of graves) { const wx = isoX(g.x, g.y), wy = isoY(g.x, g.y); if (vis(wx, wy)) put(A.grave, wx, wy + 4, { alpha: clamp((now - g.born) / 3000, 0, 1), cast: CAST_S }); }
  /* the fires of the other bands: a ring of stones, and a flame while theirs is lit */
  if (S.tribes && S.tribes.length > 1) for (const B of S.tribes) { if (B === T0 || !B.skills.fire) continue; const wx = isoX(B.x + 1.05, B.y + 0.65), wy = isoY(B.x + 1.05, B.y + 0.65); if (!vis(wx, wy)) continue; put(A.ring, wx, wy + 4); if (S.t - (B.fireT || -9) < 0.12 || dark > 0.2) put(A.fire[((t / 170) | 0) % 2], wx, wy + 2); }
  const fireLit = campOn && T0.skills.fire && (S.t - (T0.fireT || -9) < 0.12 || (dark > 0.2 && (T0.skills.nightfire || W.opt.kit !== 'none')));   /* a band that knows nothing keeps no fire through the night until shown */
  if (fireLit) {
    const wx = isoX(fire.x, fire.y), wy = isoY(fire.x, fire.y);
    put(A.fire[((t / 170) | 0) % 2], wx, wy + 2);
    if (dts > 0 && Math.random() < dts * 3) spawn('smoke', wx + R(-2, 2), wy - 14, { vy: -0.016, vx: 0.005, max: 3200, s: 2, grow: 5 });
    if (dts > 0 && Math.random() < dts * 1.2) spawn('ember', wx + R(-3, 3), wy - 10, { vy: -0.03, vx: R(-0.005, 0.005), max: 900 });
  }
  /* a fire that is out: ash in the ring, and for a few days after it burned two embers that blink and a thread of smoke */
  else if (campOn && T0.skills.fire) { const wx = isoX(fire.x, fire.y), wy = isoY(fire.x, fire.y), warm = S.t - (T0.fireT || -9) < 0.5; put(A.ash[warm ? 1 + (((t / 650) | 0) % 2) : 0], wx, wy + 1); if (warm && dts > 0 && Math.random() < dts * 0.5) spawn('smoke', wx + R(-2, 2), wy - 6, { vy: -0.01, vx: 0.004, max: 2600, s: 1, grow: 3 }); }
  // ---- creatures
  const u2 = paused ? u : u;
  for (const r of actors.values()) {
    if (r.held) { r.pose = 'held'; } else { const s = stepAt(r, u2, dts); r.step = s; r.pose = s ? s.pose : 'idle'; }
    if (r.carriedBy) { const m = recOf(r.carriedBy); if (m && !m.dead) { r.x = m.x; r.y = m.y; r.pose = m.pose === 'hidden' ? 'hidden' : 'carried'; } else { r.carriedBy = 0; r.pose = 'sit'; } }
  }
  // keep out of each other's way: bodies push gently apart
  const bins = new Map();
  /* from far off bodies are under a pixel: no pushing apart (speed check, 2026-11-29) */
  if (cam.z / dpr >= 0.35) for (const r of actors.values()) {
    if (r.dead && r.dead.shown || r.pose === 'hidden' || r.pose === 'carried' || r.held) continue;
    const key = ((r.y + r.oy) | 0) * N + ((r.x + r.ox) | 0);
    let b = bins.get(key);
    if (!b) bins.set(key, b = []);
    b.push(r);
  }
  for (const r of actors.values()) {
    r.ox *= 0.985; r.oy *= 0.985; if (!bins.size) break; if (r.dead && r.dead.shown || r.pose === 'hidden' || r.pose === 'carried' || r.held) continue;
    { const wx = isoX(r.x, r.y), wy = isoY(r.x, r.y); if (wx < vx0 || wx > vx1 || wy < vy0 || wy > vy1) continue; }   /* only those on screen are nudged apart */
    const bx0 = (r.x + r.ox) | 0, by0 = (r.y + r.oy) | 0, rr = BODY[kind(r.a)];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const b = bins.get((by0 + dy) * N + bx0 + dx);
      if (!b) continue;
      /* in a crowd, a body feels only the nearest few round it: ten from each tile is enough to keep apart */
      for (let bi = 0, bn = Math.min(b.length, 10); bi < bn; bi++) { const o = b[(bi + (r.id % b.length)) % b.length];
        if (o === r) continue;
        const ddx = (r.x + r.ox) - (o.x + o.ox), ddy = (r.y + r.oy) - (o.y + o.oy), d = Math.hypot(ddx, ddy), m = rr + BODY[kind(o.a)];
        if (d < m && d > 1e-4) {
          const push = (m - d) * 0.12;
          r.ox += ddx / d * push;
          r.oy += ddy / d * push;
        }
      }
    }
    r.ox = clamp(r.ox, -0.8, 0.8); r.oy = clamp(r.oy, -0.8, 0.8);
  }
  const babies = new Map(); for (const r of actors.values()) if (r.pose === 'carried') babies.set(r.carriedBy, r);
  for (const [id, r] of actors) {
    const a = r.a, pose = r.pose;
    if (r.dead) {
      if (!r.dead.shown && u >= (r.dead.u || 0)) {
        r.dead.shown = true;
        r.dead.t = gameMs;
        if (r.dead.why === 'eaten' || r.dead.why === 'hunted' || r.dead.why === 'killed by people') burst(r.x, r.y, 'blood', 5);
        if (r.dead.why === 'drowned') ripples.push({ x: isoX(r.x, r.y), y: isoY(r.x, r.y), t: now });
      }
      if (r.dead.shown) {
        const age = gameMs - r.dead.t, big = a.d.mass > 2, life = r.dead.why === 'eaten' ? 50000 : r.dead.why === 'struck' && !a.d.people ? 900 : 30000;
        if (age > life) {
          actors.delete(id);
          if (big) relics.push({ x: r.x, y: r.y, t: gameMs });
          continue;
        }
        r.alpha = clamp(1 - (age - life * 0.6) / (life * 0.4), 0, 1);
      }
    } else if (r.alpha < 1) r.alpha = Math.min(1, r.alpha + dtMs / 1500);
    if (pose === 'hidden' || pose === 'carried') continue;
    const x = r.x + r.ox, y = r.y + r.oy, wx = isoX(x, y), wy = isoY(x, y); if (!vis(wx, wy)) continue;
    if (cam.z / dpr < 0.2 && !a.d.people) { put(FAR_DOT, wx, wy); continue; }   /* from very far a beast is a dot, not a drawing under a pixel */
    const L = lookOf(a), dd = a.d, k = kind(a); let set = L.grown;
    if (dd.people) { if (a.age < 2 && L.baby) set = null; else if (a.age < SMALL && L.tot) set = L.tot; else if (a.age < dd.mature) set = L.young; else if (L.old && a.age > 46) set = L.old; }
    else if (a.age < dd.mature * 0.75) set = L.young;
    if (!set) { const b = L.baby[a.id % L.baby.length]; put(b, wx, wy, { shadow: { x: wx, y: wy, w: b.width }, person: dd.people, cast: CAST_S, alpha: r.alpha < 1 ? r.alpha : undefined }); continue; }
    // people drawn from sheets are put together one by one from their own looks; otherwise one of the built-in variants is picked
    const sp = dd.people && L.make ? L.make(a, set === L.tot ? 'tot' : set === L.young ? 'young' : set === L.old ? 'old' : 'grown')
      : set[(dd.people && a.fem !== undefined && (set === L.grown || set === L.old) ? ((a.id % 6) * 2 + (a.fem ? 1 : 0)) : a.id) % set.length]; let face = r.face;
    const s = r.step; let look = null;
    if (s && s.at) { const o = recOf(s.at); if (o) look = o; } else if (s && s.lx !== undefined) look = { x: s.lx, y: s.ly };
    if (Math.abs(r.vx - r.vy) > 0.0005 && (pose === 'walk' || pose === 'run' || pose === 'hop' || pose === 'carry' || pose === 'creep' || pose === 'crawl')) face = (r.vx - r.vy) > 0 ? 'r' : 'l';
    else if (look) { const ddx = (look.x - look.y) - (r.x - r.y); if (Math.abs(ddx) > 0.05) face = ddx > 0 ? 'r' : 'l'; }
    r.face = face;
    let im = sp[face][0], lift = 0, sq = 0, extra = {};
    const moving = r.spd > 0.05 && (pose === 'walk' || pose === 'run' || pose === 'hop' || pose === 'carry' || pose === 'creep' || pose === 'crawl' || (s && s.t === 'f'));
    const nf = sp.r.length, fr = moving ? ((r.odo * STEPS[k] * (nf / 2) * (pose === 'run' ? 0.8 : 1)) | 0) % nf : 0;   // sheets may carry more than two walking frames
    switch (pose) {
      case 'walk': case 'run': case 'creep':
      im = sp[face][fr];
      if (pose === 'run' && k !== 'person') lift = fr ? 1 : 0;
      if (moving && k === 'small') lift = Math.round(Math.abs(Math.sin(r.odo * Math.PI * 2.2)) * 3);
      break;
      case 'hop':
      im = sp[face][fr];
      if (moving) lift = Math.round(Math.abs(Math.sin(r.odo * Math.PI * (k === 'person' ? 1.6 : 2.2))) * (k === 'person' ? 4 : 3));
      else if (s && s.t === 's' && s.u1 - s.u0 < 0.06) lift = Math.round(Math.abs(Math.sin(gameMs / 120)) * 3);
      break;
      case 'carry': im = sp.up ? (fr && sp.upB ? sp.upB[face] : sp.up[face]) : sp[face][fr]; extra.item = s && s.item; break;
      case 'graze':
      if (sp.graze) im = sp.graze[face][Math.sin(gameMs / 420 + id) > 0.35 ? 1 : 0]; else {
        im = sp[face][0];
        sq = Math.sin(gameMs / 420 + id) > 0.35 ? 1 : 0;
      }
      if (dts > 0 && Math.random() < dts * 0.5) spawn('grass', wx + (face === 'r' ? 1 : -1) * sp.w * 0.35, wy - 3, { vy: -0.02, vx: R(-0.01, 0.01), g: 0.0001, max: 500, floor: wy });
      break;
      case 'feed':
      if (sp.graze) im = sp.graze[face][Math.sin(gameMs / 260 + id) > 0 ? 1 : 0]; else {
        im = sp[face][0];
        sq = Math.sin(gameMs / 260 + id) > 0 ? 1 : 0;
      }
      if (dts > 0 && Math.random() < dts * 0.6) spawn('blood', wx + (face === 'r' ? 1 : -1) * sp.w * 0.4, wy - 3, { vy: -0.02, g: 0.0002, max: 400, floor: wy });
      break;
      case 'lie': case 'dead':
      im = sp.lie ? sp.lie[face] : sp.sit ? sp.sit[face] : sp[face][0];
      if (pose === 'lie' && s && s.zz && dts > 0 && Math.random() < dts * 0.35) spawn('zz', wx + 6, wy - im.height, { vy: -0.012, vx: 0.006, max: 1800, z: 1 });
      break;
      case 'sit':
      im = sp.sit ? sp.sit[face] : sp.lie ? sp.lie[face] : sp[face][0];
      if (s && s.zz && dts > 0 && Math.random() < dts * 0.35) spawn('zz', wx + 6, wy - im.height, { vy: -0.012, vx: 0.006, max: 1800, z: 1 });
      if (s && s.chat && Math.random() < dts * 0.04) say2(r, 'chat');
      if (s && s.play && Math.random() < dts * 0.05) say2(r, 'play');
      break;
      case 'work': {
        const ph = ((gameMs / 380 + id) | 0) % 2; im = ph && sp.up ? sp.up[face] : sp[face][0]; if (!sp.up) sq = ph;
        const fx = s && s.fx;
        if (fx && ph && dts > 0 && Math.random() < dts * 3) {
          const lx = s.lx !== undefined ? isoX(s.lx, s.ly) : wx, ly = s.lx !== undefined ? isoY(s.lx, s.ly) : wy;
          spawn(fx === 'hammer' ? 'chips' : fx, lerp(wx, lx, 0.6) + R(-4, 4), (fx === 'fruit' ? ly - 40 : lerp(wy, ly, 0.6)) - R(2, 10), { vx: R(-0.03, 0.03),
            vy: fx === 'fruit' ? 0.01 : -0.05,
            g: 0.00022,
            max: 700,
            floor: wy });
        }
        if (s && s.shake !== undefined) { const p = props.get('t' + s.shake); if (p) p.pop = now - 200; }
        break;
      }
      case 'fish': im = sp[face][0]; extra.rod = { face, catch: s && s.catch, id }; break;
      case 'look': case 'idle': im = sp[face][0];
        /* standing about: a breath, and now and then a glance the other way, on the clock of the room, not of the days */
        if (k === 'person') { if (!look && (now / 1000 + id * 1.37) % 9 > 7.7) im = sp[face === 'r' ? 'l' : 'r'][0]; if ((now / 1700 + id * 0.29) % 1 < 0.25) sq = 1; }
        break;
      case 'enter': { const k2 = s ? clamp((u - s.u0) / Math.max(1e-4, s.u1 - s.u0), 0, 1) : 1; extra.alpha = 1 - k2; sq = Math.round(k2 * im.height * 0.5); break; }
      case 'emerge': { const k2 = s ? clamp((u - s.u0) / Math.max(1e-4, s.u1 - s.u0), 0, 1) : 1; extra.alpha = k2; sq = Math.round((1 - k2) * im.height * 0.5); break; }
      case 'held': im = sp[face][((now / 90) | 0) % 2]; lift = 16; break;
      case 'crawl': im = sp.sit ? sp.sit[face] : im; lift = moving ? (((r.odo * 6) | 0) % 2) : 0; break;
      default: im = sp[face][0];
    }
    if (S.ask && id === S.ask.id && sp.up && !moving) im = sp.up[face];   /* the one who asks stands with arms raised */
    if (r.cheer && now >= r.cheer && now - r.cheer < 1600 && sp.up && !moving) im = sp.up[face];   /* arms raised: an idea taken, a roof finished */
    // the newborn and the newly arrived ease into view
    let al = r.alpha; if (r.newborn) { const k2 = clamp((now - r.born) / 1400, 0, 1); if (k2 >= 1) r.newborn = 0; extra.grow = 0.45 + 0.55 * ease(k2); }
    /* children grow a little every year, not only when they move up to the next size of sprite */
    { const ag = r.a.age, dd = r.a.d; if (dd.people && ag >= 2 && ag < dd.mature) extra.grow = (extra.grow || 1) * (ag < SMALL ? 0.8 + 0.2 * (ag - 2) / (SMALL - 2) : 0.8 + 0.2 * (ag - SMALL) / (dd.mature - SMALL)); }
    if (extra.alpha !== undefined) al = Math.min(al, extra.alpha);
    al *= knownAt(r.x, r.y); if (al < 0.02) continue;
    if (s && s.cart && A.cart) extra.cart = face;
    /* Phase 6: wearable capes/fitted winter coats and held tools driven by T0.skills, weather, and task */
    if (dd.people && a.age >= dd.mature && A.gear && pose !== 'lie' && pose !== 'dead' && pose !== 'crawl' && pose !== 'held' && pose !== 'sit') {
      const sk = T0.skills || {}, ci = clamp((y | 0), 0, N - 1) * N + clamp((x | 0), 0, N - 1), locT = W.tempAt ? W.tempAt(ci) : S.air;
      if (sk.clothes && A.gear.coat && (locT < 11 || S.air < 11)) extra.wear = { k: 'coat', face };
      else if (sk.capes && A.gear.cape && (locT < 16 || S.precip > 0)) extra.wear = { k: 'cape', face };
      if (!extra.item && !babies.has(id)) {
        let gk = '';
        if (a.job === 'hunter' || pose === 'creep' || (s && (s.fx === 'hunt' || s.hunt))) gk = sk.bow ? 'bow' : (sk.thrower || sk.hunt) ? 'spear' : '';
        else if (pose === 'fish' || a.job === 'fisher') gk = sk.harpoons ? 'harpoon' : '';
        else if (a.job === 'farmer' || W.field[ci]) gk = sk.sickle ? 'sickle' : '';
        else if (a.job === 'gatherer' || (s && s.fx === 'dig')) gk = sk.gather ? 'stick' : '';
        if (gk && A.gear[gk]) extra.gear = { k: gk, face };
      }
    }
    const d = put(im, wx, wy - lift, Object.assign(extra, { y: wy,
      shadow: { x: wx,
        y: wy,
        w: sp.w,
        lifted: lift > 4 },
      person: dd.people,
      cast: CAST_S,
      alpha: al < 1 ? al : undefined,
      sq,
      bub: now - r.bubT < 4200 && now >= r.bubT ? r.bub : '',
      want: r.a.d.people && !r.a.held ? (pleaIds.has(r.a.id) ? 'hand' : W.wantOf(r.a)) : '',
      bx: wx,
      dead: pose === 'dead' }));
    if (babies.has(id)) {
      const b = L.baby ? L.baby[babies.get(id).a.id % L.baby.length] : null;
      if (b) d.baby = { img: b, x: wx + (face === 'r' ? -9 : 9) - b.width / 2, y: wy - im.height * 0.55 - lift - (pose === 'sit' ? -6 : 0) };
    }
    if (dd.people && moving && dts > 0) { const ci = (y | 0) * N + (x | 0); if (ci >= 0 && ci < N * N) trail[ci] = Math.min(1.2, trail[ci] + dts * 0.012); }
  }
  for (let k = relics.length - 1; k >= 0; k--) {
    const r = relics[k], age = gameMs - r.t;
    if (age > 240000) {
      relics.splice(k, 1);
      continue;
    }
    put(A.bones, isoX(r.x, r.y), isoY(r.x, r.y) + 2, { alpha: clamp(1 - (age - 200000) / 40000, 0, 1), y: isoY(r.x, r.y) - 6 });
  }
  // a crown that hides a creature turns glassy, so nothing is lost in the woods
  /* in the new look only a person behind it does that, and only seen from near: from afar the woods stay whole, with no haze over them */
  if (z / dpr > (NEWLOOK ? 1.2 : 0.5)) {
    const live = draws.filter(d => d.shadow && (!NEWLOOK || d.person));
    for (const d of draws) if (d.tree) {
      const x0 = d.x + 6, x1 = d.x + d.img.width - 6, y0 = d.top + 4, y1 = d.y - 14;
      for (const a of live) if (a.y < d.y && a.shadow.x > x0 && a.shadow.x < x1 && a.y > y0 && a.top < y1) {
        d.alpha = Math.min(d.alpha === undefined ? 1 : d.alpha, 0.38);
        break;
      }
    }
  }
  /* the new look: the shadows of everything standing, laid on the ground in one pass before anything stands on it */
  if (NEWLOOK) castShadows(z, tod);
  if (DARKQ) { darkProps(t, fireLit, vis); darkCasters(dark); }
  draws.sort((p, q) => p.y - q.y);
  const wind = S.precip > 0 ? 2 : 1;
  const GEAR_OFF = { cape: [2, 13], coat: [2, 13], bow: [12, 12], spear: [12, 7], harpoon: [12, 7], sickle: [15, 16], stick: [14, 17] };
  for (const d of draws) {
    if (d.shadow && !d.dead && !NEWLOOK && cam.z / dpr >= 0.35) {
      cx.fillStyle = d.shadow.lifted ? 'rgba(20,30,20,.2)' : 'rgba(20,30,20,.34)';
      const sw = Math.round(d.shadow.w * 0.62), x0 = Math.round(d.shadow.x - sw / 2), y0 = Math.round(d.shadow.y);
      cx.globalAlpha = d.alpha === undefined ? 1 : d.alpha;
      /* three rows that do not overlap: a flat oval, no darker in the middle than at the rim */
      cx.fillRect(x0 + 2, y0 - 3, sw - 4, 1); cx.fillRect(x0, y0 - 2, sw, 3); cx.fillRect(x0 + 2, y0 + 1, sw - 4, 1);
      cx.globalAlpha = 1;
    }
    const al = d.alpha === undefined ? 1 : d.alpha, im = d.img, w = im.width, h = im.height;
    if (d.prev) { cx.globalAlpha = al; drawSway(d.prev, d, wind); cx.globalAlpha = al * ease(d.swapK); drawSway(im, d, wind); cx.globalAlpha = 1; }
    else if (d.build !== undefined) drawBuilding(d);
    else if (d.scaf !== undefined) { cx.globalAlpha = al; cx.drawImage(d.img, d.x, d.top); drawScaffold(d); cx.globalAlpha = 1; }
    else {
      cx.globalAlpha = al;
      if (d.dead) d.img = greyOf(im);
      if (d.grow !== undefined) { const gw = Math.round(w * d.grow), gh = Math.round(h * d.grow); cx.drawImage(im, Math.round(d.x + (w - gw) / 2), d.top + h - gh, gw, gh); }
      else if (d.pop !== undefined) {
        const e = Math.sin(d.pop * Math.PI) * 0.08, gw = Math.round(w * (1 + e)), gh = Math.round(h * (1 - e));
        cx.drawImage(im, Math.round(d.x + (w - gw) / 2), d.top + h - gh, gw, gh);
      }
      else if (d.sq) cx.drawImage(im, 0, 0, w, h - d.sq, d.x, d.top + d.sq, w, h - d.sq);
      else if (d.sway >= 0) drawSway(im, d, wind);
      else cx.drawImage(d.img, d.x, d.top);
      if (d.lit) { cx.globalAlpha = al * Math.min(1, dark * 1.4); cx.drawImage(d.lit, d.x, d.top); }
      if (d.wear && A.gear && A.gear[d.wear.k]) {
        const gi = A.gear[d.wear.k][d.wear.face], of = GEAR_OFF[d.wear.k], sc = Math.min(1, h / 42), bw = 28 * sc, bx0 = d.x + (w - bw) / 2;
        const gw = Math.round(gi.width * sc), gh = Math.round(gi.height * sc), gx = d.wear.face === 'r' ? Math.round(bx0 + of[0] * sc) : Math.round(bx0 + bw - of[0] * sc - gw);
        cx.globalAlpha = al; cx.drawImage(gi, gx, Math.round(d.top + of[1] * sc + (d.sq || 0)), gw, gh);
      }
      if (d.gear && A.gear && A.gear[d.gear.k]) {
        const gi = A.gear[d.gear.k][d.gear.face], of = GEAR_OFF[d.gear.k], sc = Math.min(1, h / 42), bw = 28 * sc, bx0 = d.x + (w - bw) / 2;
        const gw = Math.round(gi.width * sc), gh = Math.round(gi.height * sc), gx = d.gear.face === 'r' ? Math.round(bx0 + of[0] * sc) : Math.round(bx0 + bw - of[0] * sc - gw);
        cx.globalAlpha = al; cx.drawImage(gi, gx, Math.round(d.top + of[1] * sc + (d.sq || 0)), gw, gh);
      }
      cx.globalAlpha = 1;
    }
    if (d.lk) darkRim(d, wind, dark);
    if (d.cart) { const ci = d.cart === 'r' ? A.cart : A.cartL; cx.drawImage(ci, d.cart === 'r' ? d.x - ci.width + 6 : d.x + w - 6, d.top + h - ci.height + 2); }
    if (d.item) { const it = A.item[d.item]; if (it) cx.drawImage(it, Math.round(d.x + w / 2 - it.width / 2), d.top - it.height + 3); }
    if (d.baby) cx.drawImage(d.baby.img, Math.round(d.baby.x), Math.round(d.baby.y));
    if (d.rod) drawRod(d);
    if (d.peek) {
      let n = 0;
      n += hidHomeGrazer.get(d.peek.home) || 0;
      if (n && ((t / 2200 + d.peek.home) | 0) % 3 !== 0) cx.drawImage(A.peek, Math.round(d.peek.x - A.peek.width / 2), Math.round(d.peek.y - A.peek.height + 3));
    }
    if (d.eyes) {
      let n = 0;
      n += hidHome.get(d.eyes.home) || 0;
      if (n) {
        cx.fillStyle = '#f2d24a';
        const blink = ((t / 3100) | 0) % 5 === 0;
        if (!blink) for (let q = 0; q < Math.min(3, n); q++) {
          const ex = Math.round(d.eyes.x - 6 + q * 6), ey = Math.round(d.eyes.y + (q % 2) * 3);
          cx.fillRect(ex, ey, 1, 1);
          cx.fillRect(ex + 3, ey, 1, 1);
        }
      }
    }
    if (d.hut) {
      let n = 0;
      n += hidHut.get(d.hut.k + 1) || 0;
      d.hut.sleepers = n;
      if (n && dts > 0 && Math.random() < dts * 0.4) spawn('zz', d.x + w * 0.7, d.top + 8, { vy: -0.012, vx: 0.006, max: 2000, z: 1 });
    }
  }
  // ---- particles
  for (let k = parts.length - 1; k >= 0; k--) {
    const p = parts[k]; p.life += dts * 1000; if (p.life > p.max) { parts.splice(k, 1); continue; }
    const st = dts * 1000; p.vy += p.g * st; p.x += p.vx * st; p.y += p.vy * st;
    if (p.leaf) p.x += Math.sin(p.life / 300) * 0.3;
    if (p.floor !== undefined && p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vx *= 0.5; p.vy = 0; p.g = 0; }
    const fade = 1 - p.life / p.max; cx.globalAlpha = clamp(fade * 1.5, 0, 1);
    if (p.z) { cx.fillStyle = '#e8ecff'; const zx = Math.round(p.x), zy = Math.round(p.y); cx.fillRect(zx, zy, 3, 1); cx.fillRect(zx + 1, zy + 1, 1, 1); cx.fillRect(zx, zy + 2, 3, 1); }
    else if (p.grow) { const sz = p.s + Math.round(p.grow * p.life / p.max); cx.globalAlpha *= 0.65; cx.fillStyle = p.col; cx.fillRect(Math.round(p.x - sz / 2), Math.round(p.y - sz / 2), sz, sz); }   /* a puff that swells as it fades */
    else { cx.fillStyle = p.col; cx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); }
  }
  cx.globalAlpha = 1;
  // ---- small life: fish jumping, butterflies by day, fireflies by summer night, birds crossing
  if (dts > 0) {
    if (Math.random() < dts * 0.5) {
      for (let tries = 0; tries < 8; tries++) {
        const i = (Math.random() * N * N) | 0;
        if (W.water[i] && W.fish[i] > 0.3 && W.tempAt(i) > -3) {
          const x = i % N + Math.random(), y = ((i / N) | 0) + Math.random(), wx = isoX(x, y), wy = isoY(x, y);
          if (!vis(wx, wy)) continue;
          spawn('splash', wx, wy - 2, { vx: R(-0.02, 0.02), vy: -0.09, g: 0.0004, max: 520, floor: wy, s: 2, col: '#6f9db8' });
          setTimeout(() => ripples.push({ x: wx, y: wy, t: now }), 450);
          break;
        }
      }
    }
    /* rain rings on open water: a few drops land in view, at the pace the rain falls on screen */
    if (S.precip > 0 && S.sky !== 'snow' && ripples.length < 40) for (let q = 0; q < 3; q++) { if (Math.random() > dtMs / 90) continue; const rx = cam.x + Math.random() * vw, ry = cam.y + Math.random() * vh, c = cellAt(rx, ry), i = (c.y | 0) * N + (c.x | 0); if (c.x >= 0 && c.y >= 0 && c.x < N && c.y < N && W.water[i] && W.tempAt(i) > 0) ripples.push({ x: rx, y: ry, t: now, small: 1 }); }
    const warmDay = S.air > 12 && dark < 0.3, summerNight = S.air > 13 && dark > 0.6;
    while (flies.length < (warmDay ? 7 : summerNight ? 14 : 0)) {
      const q = near(camp.x + R(-8, 8), camp.y + R(-8, 8), 2);
      flies.push({ x: isoX(q.x, q.y), y: isoY(q.x, q.y) - R(6, 20), a: Math.random() * 6, kind: warmDay ? 'b' : 'f', col: ['#fbf4e2', '#f3d24f', '#e08fb8', '#9fd3f0'][(Math.random() * 4) | 0] });
    }
    if (!warmDay && !summerNight) flies.length = 0;
    flock.next -= dts * 1000;
    if (flock.next < 0 && dark < 0.5) {
      flock.next = R(25000, 60000);
      const y0 = cam.y + R(0, vh * 0.6), dir = Math.random() < 0.5 ? 1 : -1;
      flock.list = [];
      for (let k = 0; k < 3 + ((Math.random() * 4) | 0); k++) flock.list.push({ x: (dir > 0 ? cam.x - 40 : cam.x + vw + 40) - dir * k * 14, y: y0 + Math.abs(k - 2) * 8 + k * 3, dir });
    }
  }
  for (const f of flies) {
    if (dts > 0) { f.a += R(-0.4, 0.4); f.x += Math.cos(f.a) * dts * 14; f.y += Math.sin(f.a) * dts * 7; }
    if (f.kind === 'b') {
      cx.fillStyle = f.col;
      const w = ((now / 120) | 0) % 2;
      cx.fillRect(Math.round(f.x) - 1 - w, Math.round(f.y), 1 + w, 2);
      cx.fillRect(Math.round(f.x) + 1, Math.round(f.y), 1 + w, 2);
    }
    else { const g = 0.5 + 0.5 * Math.sin(now / 400 + f.a * 9); cx.fillStyle = 'rgba(230,255,140,' + g.toFixed(2) + ')'; cx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1); }
  }
  for (const b of flock.list) {
    if (dts > 0) b.x += b.dir * dts * 30;
    const wf = ((now / 200 + b.x) | 0) % 2;
    cx.fillStyle = '#3a3340';
    const bx = Math.round(b.x), by = Math.round(b.y);
    cx.fillRect(bx - 2, by - wf, 2, 1);
    cx.fillRect(bx, by, 1, 1);
    cx.fillRect(bx + 1, by - wf, 2, 1);
    cx.fillStyle = 'rgba(20,30,20,.12)';
    cx.fillRect(bx - 1, by + 60, 3, 1);
  }
  // ---- thoughts, above everything; hidden when far away so the valley stays calm
  if (z / dpr > 0.42) { let shown = 0; for (const d of draws) if (d.bub && A.bubble[d.bub] && shown++ < 24) cx.drawImage(A.bubble[d.bub], Math.round(d.bx - 13), d.top - 30, 26, 28); }
  /* what each person wants most, as a small sign over their head: it stays for as long as the want does */
  if (z / dpr > 0.7) { let shown = 0; for (const d of draws) if (!d.bub && d.want && A.bubble[d.want] && shown++ < 80) { cx.drawImage(A.bubble[d.want], Math.round(d.bx - 8), d.top - 19, 16, 17);
      if (readySigns.has(d.want)) { cx.save(); cx.strokeStyle = 'rgba(246,209,107,' + (0.6 + 0.35 * Math.sin(now / 220)).toFixed(2) + ')'; cx.lineWidth = 1.6; cx.beginPath(); cx.arc(Math.round(d.bx), d.top - 11, 11.5, 0, 6.3); cx.stroke(); cx.restore(); } } }
  /* harvest: what each household brought in, rising from its fields and fading */
  for (let k = pops.length - 1; k >= 0; k--) { const p = pops[k], age = (now - p.t) / 3000; if (age > 1) { pops.splice(k, 1); continue; } if (age < 0) continue;
    const wx = isoX(p.x, p.y), wy = isoY(p.x, p.y) - 10 - age * 26; cx.globalAlpha = age < 0.75 ? 1 : (1 - age) * 4;
    const parts = []; if (p.grain > 0) parts.push(['grain', p.grain]); if (p.veg > 0) parts.push(['veg', p.veg]); if (p.item) parts.push([p.item, p.n]);
    parts.forEach(([g, n], i) => { const im = g === 'grain' ? (A.grainCrop && A.grainCrop[3]) : g === 'veg' ? (A.crop && A.crop[2]) : A.item[g], ox = (i - (parts.length - 1) / 2) * 24; if (typeof n === 'number') n = '+' + n; else { cx.font = 'bold 8px monospace'; cx.lineWidth = 2; cx.strokeStyle = '#2a1c16'; cx.fillStyle = '#fff3c4'; if (im) cx.drawImage(im, Math.round(wx + ox - 14), Math.round(wy - 12)); cx.strokeText(n, Math.round(wx + ox + 1), Math.round(wy)); cx.fillText(n, Math.round(wx + ox + 1), Math.round(wy)); return; }
      if (im) cx.drawImage(im, Math.round(wx + ox - 14), Math.round(wy - 12), 14, 14 * im.height / im.width);
      cx.font = 'bold 8px monospace'; cx.lineWidth = 2; cx.strokeStyle = '#2a1c16'; cx.fillStyle = g === 'grain' ? '#f6d16b' : '#b8e07a'; cx.strokeText(n, Math.round(wx + ox + 1), Math.round(wy)); cx.fillText(n, Math.round(wx + ox + 1), Math.round(wy)); });
    cx.globalAlpha = 1; }
  /* WHAT CAN BE TOUCHED. Seen from near enough, a small sign bobs over each building the hand could do something for: logs or a stone where a plot
     wants them, a hammer-stroke of gold where it only wants hands, an arrow where a roof could be rebuilt as a better one. The building whose card
     is open has a ring round its foot. Fruit and crops that could be picked glint now and then */
  if (z / dpr > 0.55 && !paused) { let shown = 0; const bob = Math.sin(now / 260) * 2.5;
    for (const d of draws) { if (!d.hut || d.hut.upon || shown > 40) continue; const hk = hints.get(d.hut.id); if (!hk) continue; shown++; const mx = Math.round(d.x + d.img.width / 2), my = Math.round(d.top - 9 + bob);
      cx.save(); cx.globalAlpha = 0.95; cx.fillStyle = 'rgba(42,28,22,.78)'; cx.beginPath(); cx.arc(mx, my, 8.5, 0, 6.3); cx.fill(); cx.strokeStyle = '#f6d16b'; cx.lineWidth = 1.2; cx.stroke();
      if (hk === 'log' || hk === 'stone') { const im = A.item[hk]; cx.drawImage(im, Math.round(mx - im.width / 2), Math.round(my - im.height / 2)); }
      else { cx.strokeStyle = cx.fillStyle = '#f6d16b'; cx.lineWidth = 2; cx.lineCap = 'round'; cx.beginPath(); if (hk === 'up') { cx.moveTo(mx - 4, my + 1); cx.lineTo(mx, my - 4); cx.lineTo(mx + 4, my + 1); cx.moveTo(mx, my - 3.5); cx.lineTo(mx, my + 4.5); } else { cx.moveTo(mx - 3.5, my + 3.5); cx.lineTo(mx + 2, my - 2); cx.moveTo(mx, my - 4.5); cx.lineTo(mx + 4.5, my); } cx.stroke(); }
      cx.restore(); }
    if (glints.length && dts > 0 && Math.random() < dts * 5) { const gI = glints[(Math.random() * glints.length) | 0], gx = gI % N + 0.5, gy = ((gI / N) | 0) + 0.5; if (vis(isoX(gx, gy), isoY(gx, gy))) spawn('sparkle', isoX(gx, gy) + R(-6, 6), isoY(gx, gy) - (W.tree[gI] > 0.3 ? 22 : 6) + R(-5, 5), { vy: -0.008, max: 700 }); } }
  if (chosen) { const hu = huts.find(q => q && q.id === chosen); if (hu) { const wx = isoX(hu.x, hu.y), wy = isoY(hu.x, hu.y) + 20, k = 0.5 + 0.5 * Math.sin(now / 240); cx.save(); cx.strokeStyle = 'rgba(246,209,107,' + (0.55 + 0.4 * k).toFixed(2) + ')'; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(wx, wy - 14, 46 + k * 3, 23 + k * 1.5, 0, 0, 6.3); cx.stroke(); cx.restore(); } }
  for (let k = raisedFx.length - 1; k >= 0; k--) { const f = raisedFx[k], age = (now - f.t) / 2600; if (age > 1) { raisedFx.splice(k, 1); continue; } const wx = isoX(f.x, f.y), wy = isoY(f.x, f.y) - 46 - age * 30, a = age < 0.7 ? 1 : (1 - age) / 0.3;
    cx.save(); cx.globalAlpha = a; cx.translate(wx, wy); cx.rotate(age * 1.2); cx.fillStyle = '#ffe9a6'; cx.strokeStyle = '#2a1c16'; cx.lineWidth = 1.5; cx.beginPath(); for (let q = 0; q < 10; q++) { const rr = q % 2 ? 3.2 : 8 * (0.6 + 0.4 * Math.min(1, age * 6)), an = q * Math.PI / 5 - Math.PI / 2; cx[q ? 'lineTo' : 'moveTo'](Math.cos(an) * rr, Math.sin(an) * rr); } cx.closePath(); cx.stroke(); cx.fill(); cx.restore(); }
  /* what the fire shows: a glow that swells over the fire, and the thing itself rising in it and fading */
  if (visionFx) { const age = (now - visionFx.t) / 3600; if (age > 1) visionFx = null; else { const wx = isoX(fire.x, fire.y), wy = isoY(fire.x, fire.y), im = visionFx.img, a = age < 0.12 ? age / 0.12 : age > 0.75 ? (1 - age) * 4 : 1, up = 1 - Math.pow(1 - Math.min(1, age * 1.8), 2), R0 = 44 + 8 * Math.sin(now / 110);
      cx.save(); cx.globalCompositeOperation = 'lighter'; const g = cx.createRadialGradient(wx, wy - 22, 2, wx, wy - 22, R0); g.addColorStop(0, 'rgba(255,220,130,' + (0.6 * a).toFixed(3) + ')'); g.addColorStop(0.5, 'rgba(255,150,60,' + (0.28 * a).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,120,40,0)'); cx.fillStyle = g; cx.fillRect(wx - R0, wy - 22 - R0, R0 * 2, R0 * 2); cx.restore();
      if (im) { const k = Math.min(1, 44 / Math.max(im.width, im.height)), w = Math.max(8, Math.round(im.width * k)), h = Math.max(6, Math.round(im.height * k)), x0 = Math.round(wx - w / 2), y0 = Math.round(wy - 34 - up * 34 - h);
        cx.save(); cx.globalAlpha = 0.92 * a; cx.drawImage(im, x0, y0, w, h); cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = 0.35 * a * (0.7 + 0.3 * Math.sin(now / 80)); cx.drawImage(im, x0, y0, w, h); cx.restore(); } } }
  // ---- the touch of a power
  if (act && tool !== 'hand' && tool !== 'strike') {
    const c = toCell(act.x, act.y), wx = c.wx, wy = c.wy, cold = W.tempAt((c.y | 0) * N + (c.x | 0)) < 0;
    if (tool === 'rain') {
      cx.fillStyle = cold ? '#f6f9fc' : '#8fc4ea';
      for (let q = 0; q < 60; q++) {
        const a2 = hash(q, 3) * 6.28, r = Math.sqrt(hash(q, 4)) * 140, yy = ((t / (cold ? 14 : 3.5) + hash(q, 6) * 120) % 120);
        cx.fillRect(Math.round(wx + Math.cos(a2) * r), Math.round(wy - 120 + yy + Math.sin(a2) * r * 0.5), cold ? 2 : 1, cold ? 2 : 6);
      }
      const cl = cold ? A.cloud : A.cloudDark;
      cx.drawImage(cl, Math.round(wx - cl.width), Math.round(wy - 150 + Math.sin(t / 700) * 2), cl.width * 2, cl.height * 2);
      cx.globalAlpha = 0.12;
      cx.drawImage(A.shadowBlob, wx - 140, wy - 70, 280, 140);
      cx.globalAlpha = 1;
    }
    else if (tool === 'sun') {
      const pulse = 1 + Math.sin(t / 300) * 0.05;
      for (let r = 150; r > 30; r -= 30) {
        cx.fillStyle = 'rgba(255,214,90,' + (0.05 + (150 - r) * 0.0009) + ')';
        cx.beginPath();
        cx.ellipse(wx, wy, r * pulse, r * 0.5 * pulse, 0, 0, 6.3);
        cx.fill();
      }
      cx.strokeStyle = 'rgba(255,230,140,.35)';
      cx.lineWidth = 2;
      for (let q = 0; q < 8; q++) {
        const a2 = q / 8 * 6.28 + t / 2000;
        cx.beginPath();
        cx.moveTo(wx + Math.cos(a2) * 40, wy - 140 + Math.sin(a2) * 40);
        cx.lineTo(wx + Math.cos(a2) * 150, wy + Math.sin(a2) * 70);
        cx.stroke();
      }
    }
    else if (tool === 'grow') { cx.strokeStyle = 'rgba(214,245,166,.5)'; cx.lineWidth = 1; cx.beginPath(); cx.ellipse(wx, wy, 140, 70, 0, 0, 6.3); cx.stroke(); }
  }
  /* the hand's ring: it closes while a touch is kept still, round the place and round what would be lifted; once something is held, a small ring stays under it */
  if (act && tool === 'hand') { const w2 = toWorld(act.x, act.y), k = (now - act.t0) / HOLD_MS;
    if (act.pan && !act.moved && act.t0 < 1e14 && k > 0.2 && k <= 1) { const c2 = toCell(act.x, act.y), r2 = act.cand, mx = r2 ? isoX(r2.x, r2.y) : isoX((c2.x | 0) + 0.5, (c2.y | 0) + 0.5), my = r2 ? isoY(r2.x, r2.y) : isoY((c2.x | 0) + 0.5, (c2.y | 0) + 0.5);
      cx.lineWidth = 1.5; cx.strokeStyle = 'rgba(40,30,20,.55)'; cx.beginPath(); cx.arc(w2.x, w2.y, 11, 0, 6.2832); cx.stroke();
      cx.strokeStyle = '#ffd95a'; cx.lineWidth = 2; cx.beginPath(); cx.arc(w2.x, w2.y, 11, -1.5708, -1.5708 + 6.2832 * Math.min(1, (k - 0.2) / 0.8)); cx.stroke();
      cx.strokeStyle = 'rgba(255,217,90,' + (0.35 + 0.5 * k).toFixed(2) + ')'; cx.lineWidth = 1.5; cx.beginPath(); cx.ellipse(mx, my, r2 ? 9 : TW / 2 - 4, r2 ? 4.5 : TH / 2 - 2, 0, 0, 6.2832); cx.stroke(); }
    else if ((held || heldThing) && !act.pan) { const pop = clamp(1 - (now - (act.tookT || 0)) / 260, 0, 1); cx.strokeStyle = 'rgba(255,217,90,.9)'; cx.lineWidth = 1.5 + pop * 2; cx.beginPath(); cx.ellipse(w2.x, w2.y + 4, 8 + pop * 8, 4 + pop * 4, 0, 0, 6.2832); cx.stroke(); } }
  /* where a carried thing will land: a tile outline round the finger */
  if (heldThing && act && heldThing.h.k !== 'site') { const c3 = toCell(act.x, Math.min(act.y, (cv.clientHeight || innerHeight) - 1)), lx = isoX((c3.x | 0) + 0.5, (c3.y | 0) + 0.5), ly = isoY((c3.x | 0) + 0.5, (c3.y | 0) + 0.5);
    cx.strokeStyle = 'rgba(255,217,90,' + (0.45 + 0.25 * Math.sin(now / 160)).toFixed(2) + ')'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(lx, ly - TH / 2); cx.lineTo(lx + TW / 2, ly); cx.lineTo(lx, ly + TH / 2); cx.lineTo(lx - TW / 2, ly); cx.closePath(); cx.stroke(); }
  if (heldThing) { const ht = heldThing, hx = Math.round(ht.wx), hy = Math.round(ht.wy);
    if (ht.h.k === 'pile') { const im = A.item[ht.h.kind === 'wood' ? 'log' : ht.h.kind]; for (let k = 0; k < 3; k++) cx.drawImage(im, Math.round(hx - im.width / 2 + (k - 1) * 4), hy - 18 - k * 3); }
    else if (ht.h.k === 'tree' && ht.img) cx.drawImage(ht.img, Math.round(hx - ht.img.width / 2), hy - ht.img.height + 4);
    else if (ht.h.k === 'fire') { const f = Math.floor(t / 90) % 3; cx.fillStyle = '#e8622c'; cx.fillRect(hx - 3, hy - 14 - f, 6, 8 + f); cx.fillStyle = '#ffb347'; cx.fillRect(hx - 2, hy - 12 - f, 4, 6 + f); cx.fillStyle = '#fff3b0'; cx.fillRect(hx - 1, hy - 9, 2, 3); cx.fillStyle = '#5a3a22'; cx.fillRect(hx - 1, hy - 6, 2, 8); }
    else if (ht.h.k === 'water') { cx.fillStyle = '#4f93a3'; cx.fillRect(hx - 4, hy - 12, 8, 5); cx.fillRect(hx - 3, hy - 13, 6, 7); cx.fillStyle = '#cfe9e4'; cx.fillRect(hx - 2, hy - 12, 2, 1); } }
  if (bolt) {
    const age = now - bolt.t;
    if (age > 300) bolt = null; else {
      cx.strokeStyle = age < 100 ? '#fffbe0' : '#ffd95a';
      cx.lineWidth = age < 100 ? 4 : 2;
      cx.beginPath();
      let bx = bolt.x + 40, by = cam.y - 10;
      cx.moveTo(bx, by);
      const st = 10;
      for (let q = 1; q <= st; q++) {
        const ty = by + (bolt.y - by) * q / st, tx = q === st ? bolt.x : bolt.x + 40 * (1 - q / st) + (hash(q, bolt.seed) - 0.5) * 46;
        cx.lineTo(tx, ty);
      }
      cx.stroke();
    }
  }
  // ---- light: dusk, night and dawn, with the warm lights of the camp on top
  cx.setTransform(1, 0, 0, 1, 0, 0);
  const sunH = W.sunHeight(), dim = (1 - sunH) * 0.08 + (S.precip > 0 ? 0.06 : 0); if (dim > 0.01) { cx.fillStyle = 'rgba(40,60,110,' + dim.toFixed(3) + ')'; cx.fillRect(0, 0, cv.width, cv.height); }
  const duskGlow = tod > 0.55 && tod < 0.78 ? Math.sin((tod - 0.55) / 0.23 * Math.PI) : tod > 0.92 || tod < 0.06 ? Math.sin(((tod + 0.08) % 1) / 0.14 * Math.PI) * 0.7 : 0;
  if (duskGlow > 0.01) { cx.fillStyle = 'rgba(255,140,70,' + (duskGlow * 0.13 * (speed >= 8 ? 0.5 : 1)).toFixed(3) + ')'; cx.fillRect(0, 0, cv.width, cv.height); }
  if (DARKQ) darkLayer(z, t, dark);
  else if (dark > 0.01) {
    cx.fillStyle = 'rgba(18,26,62,' + (dark * 0.46).toFixed(3) + ')'; cx.fillRect(0, 0, cv.width, cv.height);
    cx.globalCompositeOperation = 'lighter'; const sx = wx => (wx - cam.x) * z, sy = wy => (wy - cam.y) * z;
    if (fireLit) {
      const r = (70 + Math.sin(t / 150) * 4) * z, fx = sx(isoX(fire.x, fire.y)), fy = sy(isoY(fire.x, fire.y)) - 6 * z;
      cx.globalAlpha = dark * 0.55;
      cx.drawImage(A.glow, fx - r, fy - r * 0.6, r * 2, r * 1.2);
    }
    for (const h of huts) if (h && h.p >= 1 && h.sleepers) {
      const r = 26 * z, hx = sx(isoX(h.x, h.y)), hy = sy(isoY(h.x, h.y)) - 4 * z;
      cx.globalAlpha = dark * 0.5;
      cx.drawImage(A.glow, hx - r, hy - r * 0.6, r * 2, r * 1.2);
      if (h.win) { const r2 = 9 * z; cx.globalAlpha = dark * 0.7; cx.drawImage(A.glow, sx(h.win.x) - r2, sy(h.win.y) - r2, r2 * 2, r2 * 2); }
    }
    cx.globalAlpha = dark; for (const f of flies) if (f.kind === 'f') { const r = 5 * z; cx.drawImage(A.glow, sx(f.x) - r, sy(f.y) - r, r * 2, r * 2); }
    cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
  }
  if (S.air > 24) { cx.fillStyle = 'rgba(255,170,60,' + clamp((S.air - 24) * 0.012, 0, 0.14).toFixed(3) + ')'; cx.fillRect(0, 0, cv.width, cv.height); }
  if (bolt && now - bolt.t < 80) { cx.fillStyle = 'rgba(255,255,230,.3)'; cx.fillRect(0, 0, cv.width, cv.height); }
  if (S.precip > 0 && !paused) {
    const snowing = S.sky === 'snow', n = snowing ? 60 : 70, uu = Math.max(1, Math.round(dpr * 1.2)); cx.fillStyle = snowing ? 'rgba(250,252,255,.85)' : 'rgba(170,205,235,.55)';
    for (let q = 0; q < n; q++) {
      const fall = snowing ? 0.04 : 0.6,
        yy = ((t * fall * dpr + hash(q, 21) * cv.height * 2) % (cv.height + 40)) - 20,
        xx = (hash(q, 22) * cv.width + (snowing ? Math.sin(t / 900 + q) * 14 * dpr : -yy * 0.16) + cv.width) % cv.width;
      cx.fillRect(xx | 0, yy | 0, uu, snowing ? uu : uu * 5);
    }
  }
}
// the fallen are drawn in faded colours; made once per sprite
const greys = new WeakMap();
function greyOf(im) {
  let g = greys.get(im);
  if (g) return g;
  g = mkC(im.width, im.height);
  const x = g.getContext('2d');
  x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, g.width, g.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    const l = (a[i] * 0.3 + a[i + 1] * 0.55 + a[i + 2] * 0.15);
    a[i] = (a[i] * 0.4 + l * 0.6) * 0.78;
    a[i + 1] = (a[i + 1] * 0.4 + l * 0.6) * 0.78;
    a[i + 2] = (a[i + 2] * 0.4 + l * 0.6) * 0.8;
  }
  x.putImageData(d, 0, 0);
  greys.set(im, g);
  return g;
}
// trees sway: the crown moves a pixel in the wind while the trunk stays put
/* ---- the dark test (?dark=1). Night is drawn as a stepped, dithered layer over the picture; fires and torches cut
   warm islands into it; what stands near a light gets a warm rim on the side that faces it and throws a shadow away
   from it. Nothing here is known to the simulation: the torches are scenery. */
const DARK = { always: true, mine: [], lights: [], layer: null, g: null, ms: 0 };
const darkNow = tod => DARK.always ? 1 : lightAt(tod);
const TORCH = (() => { const mk = f => { const c = mkC(7, 21), g = c.getContext('2d'), px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  px('#3a2616', 3, 9, 2, 12); px('#5c3d22', 3, 9, 1, 12); px('#2a1a10', 2, 8, 4, 2); px('#6b4a2a', 2, 8, 3, 1);
  if (f === 0) { px('#e8612c', 2, 3, 4, 5); px('#e8612c', 3, 1, 2, 2); px('#ffb347', 2, 4, 3, 4); px('#ffb347', 3, 2, 1, 2); px('#fff1a8', 3, 5, 1, 3); }
  else { px('#e8612c', 1, 4, 4, 4); px('#e8612c', 2, 2, 2, 2); px('#e8612c', 3, 0, 1, 2); px('#ffb347', 2, 4, 3, 4); px('#ffb347', 3, 3, 1, 1); px('#fff1a8', 3, 6, 1, 2); }
  return c; }; return [mk(0), mk(1)]; })();
/* the lights: the fire at the heart of the place, which sets how far the village is lit; a torch before each roof and
   along the made ways, which carry that light outward; windows where people are home; and torches the player set */
let roadT = -1; const roadTorch = [];
function darkProps(t, fireLit, vis) {
  const Ls = DARK.lights; Ls.length = 0;
  const add = (x, y, r, kind) => { const wx = isoX(x, y), wy = isoY(x, y); Ls.push({ wx, wy, r, kind, x, y }); if (kind === 'torch' && vis(wx, wy)) put(TORCH[((t / 150 + x * 7) | 0) % 2], wx, wy + 2); };
  if (fireLit) add(fire.x, fire.y, 380, 'fire');
  if (S.tribes && S.tribes.length > 1) for (const B of S.tribes) if (B !== T0 && B.skills.fire) add(B.x + 1.05, B.y + 0.65, 380, 'fire');
  let n = 0, many = 0; for (const h of huts) if (h && h.p >= 1) many++;
  for (const h of huts) if (h && h.p >= 1) { if (many <= 10 || n++ % 2 === 0) add(h.x + 1.25, h.y + 0.55, 200, 'torch'); if (h.win && h.sleepers) Ls.push({ wx: h.win.x, wy: h.win.y + 12, r: 90, kind: 'win' }); }
  /* along the ways: looked for again each step of time, never two within three tiles */
  if (roadT !== S.tickNo) { roadT = S.tickNo; roadTorch.length = 0; const R = 16;
    for (let y = Math.max(1, T0.y - R); y <= Math.min(N - 2, T0.y + R); y++) for (let x = Math.max(1, T0.x - R); x <= Math.min(N - 2, T0.x + R); x++) {
      if (!T0.road[y * N + x] || (x + y * 3) % 4 || roadTorch.length > 18) continue; let near = false;
      for (const L of Ls) if (L.kind && L.x !== undefined && Math.hypot(L.x - x, L.y - y) < 3) near = true;
      for (const q of roadTorch) if (Math.hypot(q.x - x, q.y - y) < 3.2) near = true;
      if (!near) roadTorch.push({ x: x + 0.5 + (T0.road[y * N + x + 1] ? 0 : 0.42), y: y + 0.5 + (T0.road[y * N + x + 1] ? 0.42 : 0) }); } }
  for (const q of roadTorch) add(q.x, q.y, 185, 'torch');
  for (const m of DARK.mine) add(m.x, m.y, 220, 'torch');
}
const darkSil = new WeakMap(), darkRims = new WeakMap();
/* a picture as one flat colour: black for what blocks the light, white for what takes it */
function silOf(im, white) { let m = darkSil.get(im); if (!m) darkSil.set(im, m = [null, null]); const k = white ? 1 : 0; if (!m[k]) { const c = m[k] = mkC(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = white ? '#fff' : '#000'; g.fillRect(0, 0, c.width, c.height); } return m[k]; }
/* the edge of a picture on one side (and a fainter line along its top), in the colour of firelight */
function rimOf(im, side) {
  let m = darkRims.get(im); if (!m) darkRims.set(im, m = {}); if (m[side]) return m[side];
  const w = im.width, h = im.height, c = mkC(w, h), g = c.getContext('2d'); g.drawImage(im, 0, 0);
  let src; try { src = g.getImageData(0, 0, w, h); } catch (e) { g.clearRect(0, 0, w, h); return m[side] = c; }
  const a = src.data, out = g.createImageData(w, h), o = out.data, solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 60;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!solid(x, y)) continue;
    const edge = !solid(x - side, y), top = !solid(x, y - 1) && (side < 0 ? x < w * 0.6 : x > w * 0.4), in2 = !edge && !solid(x - side * 2, y);
    const k = edge ? 255 : top ? 150 : in2 ? 110 : 0; if (!k) continue; const i = (y * w + x) * 4; o[i] = 255; o[i + 1] = 206; o[i + 2] = 124; o[i + 3] = k; }
  g.putImageData(out, 0, 0); return m[side] = c;
}
/* how light falls off from a flame: the same curve for the ground (a gradient) and for what stands on it */
const FALL = [[0, 1], [0.1, 0.82], [0.25, 0.58], [0.45, 0.36], [0.7, 0.15], [1, 0]];
const fallAt = f => { for (let i = 1; i < FALL.length; i++) if (f <= FALL[i][0]) { const a = FALL[i - 1], b = FALL[i]; return a[1] + (b[1] - a[1]) * (f - a[0]) / (b[0] - a[0]); } return 0; };
/* each thing that stands is sorted to the lights it is near: how strongly it is lit, from which side, and whether it stands before the flame (seen from its dark side) */
function darkCasters(dark) {
  const Ls = DARK.lights; for (const L of Ls) L.cast = [];
  if (!Ls.length || dark < 0.05) return;
  for (const d of draws) { if (!(d.cast || d.shadow) || !d.img || (d.alpha !== undefined && d.alpha < 0.3) || (d.build !== undefined && d.build < 1)) continue;
    const w = d.img.width, h = d.img.height, ax = d.x + w / 2, ay = d.y; let best = 0, side = 0;
    for (const L of Ls) { const dx = ax - L.wx, dy = ay - L.wy; if (dx - w / 2 > L.r || dx + w / 2 < -L.r || dy > L.r * 0.5 + h || dy < -L.r * 0.5) continue;
      const dist = Math.hypot(dx, dy * 2), k = Math.max(0, 1 - dist / L.r), ux = dist > 0.01 ? dx / dist : 0, uy = dist > 0.01 ? dy * 2 / dist : 0;
      L.cast.push({ d, k, ux, uy, dist, ax, ay, w, h }); if (k > best) { best = k; side = dx > 3 ? 1 : dx < -3 ? -1 : 0; } }
    if (best > 0.03) { d.lk = Math.min(1, fallAt(1 - best) * 1.5) * dark; d.lside = side; }
  }
}
function darkRim(d, wind, dark) {
  if ((d.build !== undefined && d.build < 1) || (d.grow !== undefined && d.grow < 0.98) || d.sq || d.pop !== undefined) return;
  const al = (d.alpha === undefined ? 1 : d.alpha) * d.lk;
  const one = (side, k) => { cx.globalAlpha = al * k; const r = rimOf(d.img, side); if (d.sway >= 0) drawSway(r, d, wind); else cx.drawImage(r, d.x, d.top); };
  /* a thing standing to the right of a light is lit on its left */
  if (d.lside > 0) one(-1, 1); else if (d.lside < 0) one(1, 1); else { one(1, 0.6); one(-1, 0.6); }
  cx.globalAlpha = 1;
}
/* the night itself. Each light is drawn alone: its pool on the ground, then, from the back of the picture to the front,
   the shadow each thing throws away from it and that thing lit as a whole by how near it stands. The lights are added
   up and the sum is cut into steps with a dithered edge: the dark laid over the picture, the warmth added to it. */
const NB = 7;
const DARK_STEPS = [[3, 5, 18, 0.9], [9, 9, 32, 0.76], [24, 15, 44, 0.6], [52, 24, 44, 0.44], [96, 42, 34, 0.3], [150, 70, 32, 0.18], [210, 110, 44, 0.09], [255, 150, 60, 0.04]];
const WARM_STEPS = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [8, 3, 0], [18, 8, 0], [30, 15, 2], [46, 26, 6]];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
let darkOne = null, darkWarm = null, darkMs = 0, warmData = null;
/* pictures read back every frame are kept in memory, not on the graphics card */
const readC = (c, w, h) => { if (!c) { c = mkC(w, h); c.x = c.getContext('2d', { willReadFrequently: true }); } else if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c; };
/* the light is worked out afresh about fifteen times a second (a flame flutters no faster), over a little more ground than is seen, and kept between */
function darkLayer(z, t, dark) {
  if (dark < 0.01) return; const t0 = performance.now(), G = DARK.g, vw0 = cv.width / z, vh0 = cv.height / z;
  if (!G || G.z !== z || G.dark !== dark || t - G.t > 85 || cam.x < G.ox || cam.y < G.oy || cam.x + vw0 > G.ox + G.lw * G.q || cam.y + vh0 > G.oy + G.lh * G.q) darkWork(z, t, dark);
  const g = DARK.g, dx0 = g.ox * z - Math.round(cam.x * z), dy0 = g.oy * z - Math.round(cam.y * z), fl = (t / 110) | 0;
  cx.imageSmoothingEnabled = false; cx.drawImage(DARK.layer, dx0, dy0, g.lw * g.q * z, g.lh * g.q * z);
  cx.globalCompositeOperation = 'lighter'; cx.drawImage(darkWarm, dx0, dy0, g.lw * g.q * z, g.lh * g.q * z);
  darkFlames(z, t, dark, fl);
  darkMs += (performance.now() - t0 - darkMs) * 0.05; DARK.ms = darkMs;
}
function darkWork(z, t, dark) {
  const PAD = 40, vw = cv.width / z + PAD * 2, vh = cv.height / z + PAD * 2, q = Math.max(1, Math.ceil(Math.sqrt(vw * vh / 260000)));
  const ox = Math.floor((cam.x - PAD) / q) * q, oy = Math.floor((cam.y - PAD) / q) * q, lw = Math.ceil(vw / q) + 2, lh = Math.ceil(vh / q) + 2, fl = (t / 110) | 0;
  DARK.g = { z, t, dark, ox, oy, q, lw, lh };
  const c = DARK.layer = readC(DARK.layer, lw, lh), X = c.x; X.setTransform(1, 0, 0, 1, 0, 0); X.globalAlpha = 1; X.globalCompositeOperation = 'source-over'; X.fillStyle = '#000'; X.fillRect(0, 0, lw, lh);
  const TOP = 150; let n = 0;
  for (const L of DARK.lights) { n++;
    /* a flame is never still: the fire breathes slowly and flutters, a torch flutters more */
    const fire = L.kind === 'fire', flut = (hash(fl, n) - 0.5) * (fire ? 0.05 : 0.09) + (fire ? Math.sin(t / 900 + n) * 0.03 : 0), r = L.r * (1 + flut), power = (fire ? 1 : L.kind === 'win' ? 0.55 : 0.8) * (1 + flut * 1.6);
    const rx = Math.floor((L.wx - r) / q) * q, ry = Math.floor((L.wy - r * 0.5 - TOP) / q) * q, tw = Math.ceil(2 * r / q) + 2, th = Math.ceil((r + TOP) / q) + 2;
    if (rx > ox + lw * q || ry > oy + lh * q || rx + tw * q < ox || ry + th * q < oy) continue;
    const T = (darkOne = readC(darkOne, Math.max(tw, darkOne ? darkOne.width : 0), Math.max(th, darkOne ? darkOne.height : 0))).x;
    T.setTransform(1, 0, 0, 1, 0, 0); T.globalAlpha = 1; T.globalCompositeOperation = 'source-over'; T.imageSmoothingEnabled = false; T.fillStyle = '#000'; T.fillRect(0, 0, tw, th);
    T.setTransform(1 / q, 0, 0, 0.5 / q, (L.wx - rx) / q, (L.wy - ry) / q); const g = T.createRadialGradient(0, 0, 0, 0, 0, r);
    for (const st of FALL) { const v = Math.round(st[1] * 255); g.addColorStop(st[0], 'rgb(' + v + ',' + v + ',' + v + ')'); } T.fillStyle = g; T.fillRect(-r, -r, r * 2, r * 2);
    const list = L.cast || []; list.sort((a, b) => a.ay - b.ay);
    for (const o of list) { const d = o.d, gk = d.grow !== undefined ? d.grow : 1;
      if (o.k > 0.02 && o.dist > 6 && o.h >= 6) {
        /* its shadow: the thing laid flat on the ground, away from the flame, longer the further off it stands */
        const len = (1.1 + 2.2 * (1 - o.k)) * gk;
        T.setTransform(1 / q, 0, 0, 1 / q, -rx / q, -ry / q); T.transform(-o.uy * gk, o.ux * 0.5 * gk, -o.ux * len, -o.uy * len * 0.5, o.ax, o.ay);
        T.globalAlpha = 0.86 * (d.alpha === undefined ? 1 : d.alpha); T.drawImage(silOf(d.img, false), -o.w / 2, -o.h); }
      /* itself: one light over the whole of it, less when the flame is behind it (the viewer sees its dark side) */
      const face = clamp(0.8 - 0.42 * o.uy, 0.42, 1.12), lv = Math.min(1, Math.round(fallAt(1 - o.k) * face * NB) / NB);
      T.setTransform(1 / q, 0, 0, 1 / q, -rx / q, -ry / q); const dw = Math.round(o.w * gk), dh = Math.round(o.h * gk), px = Math.round(d.x + (o.w - dw) / 2), py = d.top + o.h - dh;
      T.globalAlpha = 1; T.drawImage(silOf(d.img, false), px, py, dw, dh); if (lv > 0) { T.globalAlpha = lv; T.drawImage(silOf(d.img, true), px, py, dw, dh); } }
    X.globalCompositeOperation = 'lighter'; X.globalAlpha = Math.min(1, power); X.drawImage(darkOne, 0, 0, tw, th, (rx - ox) / q, (ry - oy) / q, tw, th);
  }
  X.globalAlpha = 1; X.globalCompositeOperation = 'source-over';
  const im = X.getImageData(0, 0, lw, lh), a = im.data, gx = ox / q, gy = oy / q, P = DARK_STEPS, Wm = WARM_STEPS;
  darkWarm = readC(darkWarm, lw, lh); if (!warmData || warmData.width !== lw || warmData.height !== lh) warmData = darkWarm.x.createImageData(lw, lh); const wi = warmData, b = wi.data;
  for (let y = 0, i = 0; y < lh; y++) { const by = ((y + gy) & 3) * 4; for (let x = 0; x < lw; x++, i += 4) {
    const v = a[i] / 255 * NB + (BAYER[by + ((x + gx) & 3)] - 7.5) / 16 * 0.5, k = v < 0.5 ? 0 : v >= NB - 0.5 ? NB : (v + 0.5) | 0, s = P[k], m = Wm[k];
    a[i] = s[0]; a[i + 1] = s[1]; a[i + 2] = s[2]; a[i + 3] = s[3] * dark * 255;
    if (k > 3) { b[i] = m[0]; b[i + 1] = m[1]; b[i + 2] = m[2]; b[i + 3] = 255 * dark; } else b[i + 3] = 0; } }
  X.putImageData(im, 0, 0); darkWarm.x.putImageData(wi, 0, 0);
}
/* the hot heart of each flame, and sparks going up from the fires */
function darkFlames(z, t, dark, fl) {
  for (const L of DARK.lights) { if (L.kind === 'win') continue; const fire = L.kind === 'fire', r = (fire ? 34 : 15) * z * (1 + (hash(fl, L.wx | 0) - 0.5) * 0.2), fx = (L.wx - cam.x) * z, fy = (L.wy - cam.y) * z - (fire ? 8 : 15) * z;
    cx.globalAlpha = (fire ? 0.6 : 0.45) * dark; cx.drawImage(A.glow, fx - r, fy - r, r * 2, r * 2);
    if (fire) { cx.globalAlpha = dark; for (let e = 0; e < 7; e++) { const life = ((t / (1400 + e * 190) + hash(e, 9)) % 1), ex = L.wx + (hash(e, (t / (1400 + e * 190) + hash(e, 9)) | 0) - 0.5) * 16 + Math.sin(life * 6 + e) * 3, ey = L.wy - 8 - life * 46;
      cx.fillStyle = life < 0.5 ? '#ffd27a' : '#e8612c'; if (life < 0.85) cx.fillRect(Math.round((ex - cam.x) * z), Math.round((ey - cam.y) * z), Math.ceil(z), Math.ceil(z)); } } }
  cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
}
/* the test's own two buttons and keys: a torch set (or taken up) at the middle of the view or under the pointer; the dark held, or the days as they are */
if (DARKQ) {
  let mx = -1, my = -1; cv.addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; });
  const torchAt = (sx, sy) => { const w = toWorld(sx, sy), c = cellAt(w.x, w.y), k = DARK.mine.findIndex(m => Math.hypot(m.x - c.x, m.y - c.y) < 0.8); if (k >= 0) DARK.mine.splice(k, 1); else DARK.mine.push({ x: c.x, y: c.y }); };
  const bar = document.createElement('div'); bar.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:50;display:flex;gap:6px;font:12px system-ui,sans-serif';
  const mkB = (txt, fn) => { const b = document.createElement('button'); b.textContent = txt; b.style.cssText = 'padding:6px 10px;border-radius:8px;border:1px solid #6b5a3a;background:#241c12;color:#f3d9a0'; b.onclick = fn; bar.appendChild(b); return b; };
  mkB('Torch here', () => { const r = cv.getBoundingClientRect(); torchAt(r.left + r.width / 2, r.top + r.height / 2); });
  const bd = mkB('Dark: always', () => { DARK.always = !DARK.always; bd.textContent = DARK.always ? 'Dark: always' : 'Dark: at night'; });
  document.body.appendChild(bar);
  addEventListener('keydown', e => { if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === 't' && mx >= 0) torchAt(mx, my); else if (e.key === 'n') bd.onclick(); });
  window.EdenDark = DARK;
}
function drawSway(im, d, wind) {
  if (d.sway < 0) { cx.drawImage(im, d.x, d.top); return; }
  const w = im.width, h = im.height, cut = Math.round(h * 0.62), off = Math.round(Math.sin(now / 1500 + d.sway * 1.7) * wind * 0.8);
  cx.drawImage(im, 0, cut, w, h - cut, d.x, d.top + cut, w, h - cut); cx.drawImage(im, 0, 0, w, cut, d.x + off, d.top, w, cut);
}
/* Phase 2: buildings go up through 3 true isometric construction phases: staked footings -> timber framing -> walls & half-roof -> finished */
const BUILD_ARCH = { tent: 'tent', hut: 'hut', granary: 'granary', pen: 'pen', well: 'round', kiln: 'round', shrine: 'round' };
function drawBuilding(d) {
  const im = d.img, w = im.width, h = im.height, p = d.build, al = d.alpha === undefined ? 1 : d.alpha, cxp = Math.round(d.x + w / 2), base = d.top + h - 2;
  cx.globalAlpha = al;
  const kind = d.hut ? d.hut.kind : 'house', arch = BUILD_ARCH[kind] || 'house';
  const set = A.build && ((d.snowy && A.buildSnow && A.buildSnow[arch]) || A.build[arch]);
  if (set && set.length === 3) {
    const ph = p < 0.34 ? 0 : p < 0.68 ? 1 : 2;
    let bi = set[ph];
    if (d.flip) bi = mirrorOf(bi);
    /* scale the phase sprite cleanly to match the target building's footprint width */
    const sc = clamp(w / set[2].width, 0.72, 1.38), dw = Math.round(bi.width * sc), dh = Math.round(bi.height * sc);
    cx.drawImage(bi, Math.round(cxp - dw / 2), Math.round(base - dh), dw, dh);
    drawPiles(d, Math.round(cxp + dw * 0.28), Math.round(base - 4));
    cx.globalAlpha = 1;
    return;
  }
  /* fallback when PNG sheets are not loaded */
  const fw = Math.round(w * 0.4), fh = fw >> 1, cy0 = base - fh, C4 = [[cxp, cy0 - fh], [cxp + fw, cy0], [cxp, cy0 + fh], [cxp - fw, cy0]];
  cx.fillStyle = '#a5825a'; cx.beginPath(); cx.moveTo(C4[0][0], C4[0][1]); for (const q of C4) cx.lineTo(q[0], q[1]); cx.closePath(); cx.fill();
  cx.strokeStyle = '#6e5137'; cx.lineWidth = 1; cx.stroke();
  cx.fillStyle = '#5a3f2a'; for (const q of C4) cx.fillRect(q[0] - 1, q[1] - 5, 2, 6);
  const k1 = clamp((p - 0.06) / 0.28, 0, 1), k2 = clamp((p - 0.36) / 0.64, 0, 1), ph = Math.round(h * 0.4 * Math.min(1, k1 * 1.4));
  if (k1 > 0 && k2 < 0.75) {
    cx.fillStyle = '#8a6a48'; for (const q of C4) cx.fillRect(q[0] - 1, q[1] - ph, 3, ph);
    if (k1 > 0.72) { cx.strokeStyle = '#6e5137'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(C4[3][0], C4[3][1] - ph); cx.lineTo(C4[0][0], C4[0][1] - ph); cx.lineTo(C4[1][0], C4[1][1] - ph); cx.lineTo(C4[2][0], C4[2][1] - ph); cx.closePath(); cx.stroke(); }
  }
  const sh = Math.round(h * k2); if (sh > 0) cx.drawImage(im, 0, h - sh, w, sh, d.x, d.top + h - sh, w, sh);
  drawPiles(d, cxp + fw - 6, cy0 + fh - 4);
  cx.globalAlpha = 1;
}
// timber and stone waiting on the plot
function drawPiles(d, px, py) {
  const logs = d.hut ? Math.min(4, Math.ceil(d.hut.wood || 0)) : 0, stones = d.hut ? Math.min(4, Math.ceil(d.hut.stone || 0)) : 0;
  for (let q = 0; q < logs; q++) cx.drawImage(A.item.log, px + (q % 2) * 4, py - (q >> 1) * 3);
  for (let q = 0; q < stones; q++) cx.drawImage(A.item.stone, px - 12 - (q % 2) * 5, py + 1 - (q >> 1) * 3);
}
// a dwelling being rebuilt or raised a storey: isometric timber scaffold poles, cross-bracing and plank walkways
function drawScaffold(d) {
  const w = d.img.width, h = d.img.height, base = d.top + h - 3, top = Math.round(base - h * 0.84 * Math.max(0.18, d.scaf));
  const x0 = Math.round(d.x + 4), x1 = Math.round(d.x + w * 0.5), x2 = Math.round(d.x + w - 5);
  const y0 = base - Math.round(w * 0.14), y1 = base, y2 = base - Math.round(w * 0.14);
  const poles = [[x0, y0], [x1, y1], [x2, y2]];
  /* upright scaffold poles with dark outline */
  for (const [px, py] of poles) { cx.fillStyle = '#261a16'; cx.fillRect(px - 1, top, 4, py - top); cx.fillStyle = '#7e5638'; cx.fillRect(px, top + 1, 2, py - top - 1); }
  /* isometric plank walkways & diagonal cross-braces wrapping both front faces */
  cx.lineWidth = 2;
  for (let off = 10; y1 - off > top + 2; off += 13) {
    cx.strokeStyle = '#3d271e'; cx.beginPath(); cx.moveTo(x0, y0 - off + 1); cx.lineTo(x1, y1 - off + 1); cx.lineTo(x2, y2 - off + 1); cx.stroke();
    cx.strokeStyle = '#c89c68'; cx.beginPath(); cx.moveTo(x0, y0 - off); cx.lineTo(x1, y1 - off); cx.lineTo(x2, y2 - off); cx.stroke();
  }
  cx.lineWidth = 1; cx.strokeStyle = '#684329';
  cx.beginPath(); cx.moveTo(x0, y0 - 4); cx.lineTo(x1, top + 4); cx.moveTo(x1, y1 - 4); cx.lineTo(x2, top + 4); cx.stroke();
  drawPiles(d, x2 - 6, y2 - 2);
}
// a fishing rod and line out to a bobbing float; now and then a fish comes up on it
function drawRod(d) {
  const dir = d.rod.face === 'r' ? 1 : -1,
    hx = Math.round(d.x + d.img.width / 2 + dir * 8),
    hy = d.top + 18,
    tx = hx + dir * 16,
    ty = d.top + 2,
    fx = hx + dir * 30,
    fy = d.y + 4 + Math.round(Math.sin(now / 500 + d.rod.id) * 1);
  cx.strokeStyle = '#7a5a3a'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(hx, hy); cx.lineTo(tx, ty); cx.stroke();
  cx.strokeStyle = 'rgba(240,240,230,.7)'; cx.beginPath(); cx.moveTo(tx, ty); cx.quadraticCurveTo(tx + dir * 8, fy - 6, fx, fy); cx.stroke();
  const tug = d.rod.catch && ((now / 2600 + d.rod.id) | 0) % 3 === 0; cx.fillStyle = '#d8402f'; cx.fillRect(fx - 1, fy - (tug ? 0 : 1), 2, 2);
  if (tug && Math.random() < 0.04) { spawn('splash', fx, fy, { vx: R(-0.02, 0.02), vy: -0.06, g: 0.0003, max: 400, floor: fy }); ripples.push({ x: fx, y: fy, t: now, small: 1 }); }
}

// ================================================================== the few controls there are
const tools = document.getElementById('tools');
/* one power only: the hand. There is nothing to choose between, so no buttons are shown */
for (const [id, label] of []) {
  const b = document.createElement('button');
  b.className = 'tool' + (id === tool ? ' sel' : '');
  b.dataset.t = id;
  const c = document.createElement('canvas');
  c.width = 12;
  c.height = 12;
  c.getContext('2d').drawImage(A.tool[id], 0, 0);
  b.appendChild(c);
  b.appendChild(document.createTextNode(label));
  b.onclick = () => { tool = id; for (const q of tools.children) q.classList.toggle('sel', q.dataset.t === id); }; tools.appendChild(b);
}
const bS2 = document.getElementById('bSpeed'), SPEEDS = [1, 4, 16, 48, 0];
const speedLabel = () => { bS2.textContent = speed === 0 ? 'II' : speed + 'x'; bS2.classList.toggle('on', speed === 0); };
bS2.onclick = () => { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; speedLabel(); };
{
  const el = document.getElementById('lands');
  if (el) for (const k in W.LANDS) {
    const b = document.createElement('button');
    b.className = 'btn land' + (k === W.land ? ' sel' : '');
    b.textContent = k;
    b.onclick = () => {
      try {
        localStorage.setItem('eden.land', k);
      } catch (e) { /* ignore */ }
      if (window.EDEN_EMBED) {
        location.reload();
        return;
      }
      const q = new URLSearchParams(location.search);
      q.set('land', k);
      location.search = q.toString();
    };
    el.appendChild(b);
  }
  /* how many bands begin: one, or several far apart on the same land */
  if (el) { const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:6px;align-items:center;margin-top:8px;flex-wrap:wrap'; row.innerHTML = '<b style="font-size:14px">Bands of people:</b>';
    for (const n of [1, 2, 3, 4]) { const b = document.createElement('button'); b.className = 'btn land' + (n === (S.tribes ? Math.max(1, S.tribes.filter(B => !B.from && B.from !== 0).length) : 1) ? ' sel' : ''); b.textContent = String(n);
      b.onclick = () => { try { localStorage.setItem('eden.bands', String(n)); } catch (e) { /* ignore */ } if (window.EDEN_EMBED) { location.reload(); return; } const q = new URLSearchParams(location.search); q.set('bands', String(n)); q.set('fresh', '1'); location.search = q.toString(); }; row.appendChild(b); }
    el.parentNode.insertBefore(row, el.nextSibling); }
  /* the language of the panel: English or Portuguese, kept on this device */
  if (el) { const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:6px;align-items:center;margin-top:8px;flex-wrap:wrap'; row.innerHTML = '<b style="font-size:14px">' + (L.pt ? 'Idioma:' : 'Language:') + '</b>';
    for (const [k, label] of [['en', 'English'], ['pt', 'Português']]) { const b = document.createElement('button'); b.className = 'btn land' + (k === (L.pt ? 'pt' : 'en') ? ' sel' : ''); b.style.textTransform = 'none'; b.textContent = label;
      b.onclick = () => { try { localStorage.setItem('eden.lang', k); if (localStorage.getItem('eden.save')) sessionStorage.setItem('eden.continue', '1'); } catch (e) { /* ignore */ } const q = new URLSearchParams(location.search); q.set('lang', k); location.search = q.toString(); }; row.appendChild(b); }
    el.parentNode.appendChild(row); }
  /* how the valley is drawn: the classic look, or the new one (shadows, calm colours, true scale); kept on this device */
  if (el) { const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:6px;align-items:center;margin-top:8px;flex-wrap:wrap'; row.innerHTML = '<b style="font-size:14px">Look:</b>';
    for (const [k, label] of [['classic', 'classic'], ['new', 'new']]) { const b = document.createElement('button'); b.className = 'btn land' + (k === (NEWLOOK ? 'new' : 'classic') ? ' sel' : ''); b.style.textTransform = 'none'; b.textContent = label;
      b.onclick = () => { try { localStorage.setItem('eden.look', k); if (localStorage.getItem('eden.save')) sessionStorage.setItem('eden.continue', '1'); } catch (e) { /* ignore */ } const q = new URLSearchParams(location.search); q.set('look', k); location.search = q.toString(); }; row.appendChild(b); }
    el.parentNode.appendChild(row); }
  /* how they learn: only what the player shows them, or also on their own (the idle game) */
  if (el) { const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:6px;align-items:center;margin-top:8px;flex-wrap:wrap'; row.innerHTML = '<b style="font-size:14px">They learn:</b>';
    for (const [k, label] of [['hand', 'only what you show them'], ['idle', 'on their own too']]) { const b = document.createElement('button'); b.className = 'btn land' + (k === (W.opt && W.opt.invent === 'hand' ? 'hand' : (W.opt ? 'idle' : inventQ)) ? ' sel' : ''); b.style.textTransform = 'none'; b.textContent = label;
      b.onclick = () => { try { localStorage.setItem('eden.invent', k); } catch (e) { /* ignore */ } if (window.EDEN_EMBED) { location.reload(); return; } const q = new URLSearchParams(location.search); q.set('invent', k); q.set('fresh', '1'); location.search = q.toString(); }; row.appendChild(b); }
    el.parentNode.insertBefore(row, el.nextSibling.nextSibling); }
}
// A FACE for each person, drawn feature by feature from how they are made (their looks): the shape of the head, skin, hair and its style, eyes,
// brow, nose, mouth, a beard, the grey and lines of age, and what they feel just now. A child has each feature from one parent or the other.
const FACE = { skin: [[238, 200, 164], [218, 172, 132], [190, 140, 102], [154, 108, 78], [116, 80, 60]], hair: [[58, 42, 36], [96, 64, 42], [146, 96, 50], [200, 166, 90], [156, 66, 42], [34, 32, 38]],
  top: [[172, 62, 52], [198, 152, 72], [72, 104, 152], [98, 130, 76], [204, 192, 164], [124, 88, 62], [122, 72, 112], [72, 132, 126], [178, 98, 58], [132, 132, 130]], eye: [[74, 50, 34], [40, 30, 26], [72, 110, 160], [84, 128, 84], [110, 116, 124]] };
function drawFace(c, a) {
  const L = a.looks || {}, g = c.getContext('2d'), U = Math.floor(Math.min(c.width / 20, c.height / 25)), ox = Math.floor((c.width - 20 * U) / 2), oy = c.height - 25 * U; g.clearRect(0, 0, c.width, c.height);
  const col = (r, k) => 'rgb(' + r.map(v => Math.max(0, Math.min(255, Math.round(v * (k || 1))))).join(',') + ')', px = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(ox + x * U, oy + y * U, w * U, h * U); };
  const old = a.age > 46, kid = a.age < 8, sk = FACE.skin[(L.skin || 0) % 5], hr = old ? [186, 186, 180] : FACE.hair[(L.hair || 0) % 6], S1 = col(sk), S2 = col(sk, 0.86), S3 = col(sk, 0.72), H1 = col(hr), H2 = col(hr, 0.75), INK = '#2a1e18';
  const head = kid ? 0 : (L.head || 0), rows = head === 0 ? [8, 10, 12, 12, 12, 12, 12, 12, 12, 12, 10, 10, 8, 6] : head === 1 ? [8, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 8, 8, 6] : [10, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 10, 8], top = 5;
  /* hair behind: long for most women, cropped for most men, by their style */
  const long = a.fem ? (L.style || 0) !== 2 : (L.style || 0) === 0; if (long) px(3, top - 1, 14, a.fem ? 17 : 11, H2);
  /* neck and shoulders in their own colour of cloth */
  px(8, top + 13, 4, 3, S2); px(3, top + 16, 14, 4, col(FACE.top[(L.top || 0) % 10])); px(5, top + 15, 10, 1, col(FACE.top[(L.top || 0) % 10], 0.85)); px(9, top + 15, 2, 2, S2);
  /* the head, row by row, lit from the left; ears */
  rows.forEach((w, k) => { const x = 10 - w / 2; px(x, top + k, w, 1, S1); px(x + w - 2, top + k, 2, 1, S2); }); px(10 - rows[6] / 2 - 1, top + 6, 1, 3, S2); px(10 + rows[6] / 2, top + 6, 1, 3, S3);
  /* hair on top: full, a fringe, or thin on an old man */
  const bald = old && !a.fem && (L.style || 0) === 1; if (!bald) { px(10 - rows[0] / 2, top - 2, rows[0], 2, H1); px(10 - rows[1] / 2, top, rows[1], (L.style || 0) === 1 ? 3 : 2, H1); px(10 - rows[2] / 2, top + 1, 2, 4, H1); px(10 + rows[2] / 2 - 2, top + 1, 2, 4, H2); } else { px(10 - rows[2] / 2, top + 1, 1, 4, H1); px(10 + rows[2] / 2 - 1, top + 1, 1, 4, H2); }
  /* eyes: nearer or wider, bigger on a child; the brow thin or heavy */
  const gap = (L.gap || 0) ? 3 : 2, ey = top + 6, ex1 = 10 - gap - 2, ex2 = 10 + gap, ew = 2, eh = kid ? 2 : 1, grief = a.grief > 0.3, glad = (a.joy || 0) > 0.7 && !grief;
  for (const ex of [ex1, ex2]) { px(ex, ey, ew, eh, '#f4f1e8'); px(ex + (ex === ex1 ? 1 : 0), ey, 1, eh, col(FACE.eye[(L.eyes || 0) % 5])); px(ex, ey - 2 + (grief && ex === ex1 ? 0 : 0), ew + ((L.brow || 0) ? 1 : 0) - (ex === ex2 && (L.brow || 0) ? 0 : 0), (L.brow || 0) ? 1 : 1, (L.brow || 0) ? H2 : col(hr, 0.9)); }
  if (grief) { px(ex1 + 2, ey - 3, 1, 1, H2); px(ex2 - 1, ey - 3, 1, 1, H2); }
  /* the nose: short, long or broad */
  const nz = L.nose || 0; px(9, ey + 1, 1, nz === 1 ? 4 : 3, S2); px(9, ey + (nz === 1 ? 4 : 3), nz === 2 ? 3 : 2, 1, S3);
  /* the mouth: narrow, wide or full; turned by what they feel */
  const mw = [3, 5, 4][L.mouth || 0], my = top + 11, mx = 10 - Math.floor(mw / 2); px(mx, my, mw, 1, '#8a4a40'); if ((L.mouth || 0) === 2) px(mx + 1, my + 1, mw - 2, 1, col(sk, 0.8)); if (glad) { px(mx - 1, my - 1, 1, 1, '#8a4a40'); px(mx + mw, my - 1, 1, 1, '#8a4a40'); } else if (grief) { px(mx - 1, my + 1, 1, 1, '#8a4a40'); px(mx + mw, my + 1, 1, 1, '#8a4a40'); }
  /* a beard on a grown man who wears one; the lines of age */
  if (!a.fem && !kid && a.age >= 12 && L.beard) { px(10 - rows[11] / 2, top + 11 + (L.beard > 1 ? -1 : 1), rows[11], L.beard > 1 ? 4 : 2, H1); px(mx, my, mw, 1, '#7a3f38'); if (L.beard > 1) { px(10 - rows[9] / 2, top + 8, 1, 3, H1); px(10 + rows[9] / 2 - 1, top + 8, 1, 3, H2); } }
  if (old) { px(ex1 - 1, ey + 2, 1, 1, S3); px(ex2 + 2, ey + 2, 1, 1, S3); px(7, top + 3, 6, 1, S2); }
  /* a dark line round the chin and jaw so the face stands off the cloth */
  px(10 - rows[13] / 2, top + 14, rows[13], 1, S3);
}
/* who it is, when a person is lifted or touched: their face beside what is known of them, for a few moments */
const whoBox = document.createElement('div'); whoBox.style.cssText = 'display:none;position:fixed;left:calc(8px + env(safe-area-inset-left, 0px));top:calc(48px + env(safe-area-inset-top));width:min(72vw, calc(100vw - var(--deckw, 0px) - 16px), 300px);box-sizing:border-box;background:var(--paper);color:var(--ink);border:2px solid var(--line);border-radius:7px;padding:8px;z-index:4;box-shadow:0 3px 0 rgba(59,43,31,.5);font-size:12px;line-height:1.3;pointer-events:none';
whoBox.innerHTML = '<div style="display:flex;gap:8px;align-items:flex-start"><canvas width="60" height="75" style="width:60px;height:75px;image-rendering:pixelated;flex:none;background:rgba(0,0,0,.08);border-radius:5px"></canvas><div class="whoText"></div></div>'; document.body.appendChild(whoBox); let whoT = 0;
function showWho(a, text) { if (!a || !a.d.people) return; { const p = W.G.pleas().find(q => q.who === a.id); if (p) text += ' ' + L.t('Has asked at the fire:') + ' \u201c' + p.say + '\u201d'; } drawFace(whoBox.querySelector('canvas'), a); whoBox.querySelector('.whoText').textContent = text; whoBox.style.display = 'block'; clearTimeout(whoT); whoT = setTimeout(() => { whoBox.style.display = 'none'; }, 9000); }
// THE FIRST QUESTION: when someone asks who is there, their face comes up with their words, and the player may answer with a name
{ const box = document.createElement('div'); box.id = 'ask';
  box.style.cssText = 'display:none;position:fixed;left:calc((100vw - var(--deckw, 0px)) / 2);transform:translateX(-50%);bottom:calc(var(--deck, 0px) + 14px + env(safe-area-inset-bottom));width:min(calc((100vw - var(--deckw, 0px)) * .92), 400px);box-sizing:border-box;background:var(--paper);color:var(--ink);border:3px solid var(--line);border-radius:9px;padding:12px;z-index:6;box-shadow:0 5px 0 rgba(59,43,31,.5);font-size:14px';
  box.innerHTML = '<div style="display:flex;gap:12px;align-items:center"><canvas id="askFace" width="80" height="100" style="width:96px;height:120px;image-rendering:pixelated;flex:none;background:rgba(0,0,0,.08);border-radius:6px"></canvas><div><b id="askWho"></b><p id="askSay" style="margin:6px 0 0;line-height:1.35"></p></div></div>'
    + '<div style="display:flex;gap:6px;margin-top:10px"><input id="askIn" maxlength="24" placeholder="A name" autocomplete="off" style="flex:1;min-width:0;font:inherit;padding:7px;border:2px solid var(--line);border-radius:6px;background:#fffdf2;color:var(--ink)"><button class="btn" id="askGo">Answer</button><button class="btn" id="askNo">Say nothing</button></div>';
  document.body.appendChild(box); let shownFor = 0, passed = 0;
  const inp = box.querySelector('#askIn'), hide = () => { box.style.display = 'none'; shownFor = 0; };
  const answer = () => { const v = inp.value.trim(); if (!v || !S.ask) return; W.G.answer(v); inp.value = ''; hide(); takeEvents(true); };
  box.querySelector('#askGo').onclick = answer; inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') answer(); });
  box.querySelector('#askNo').onclick = () => { passed = S.ask ? S.ask.id : 0; hide(); };   /* they go on waiting, and in the end find a word of their own */
  setInterval(() => { const q = S.ask; if (!q) { if (shownFor) hide(); return; } if (shownFor === q.id || passed === q.id || paused) return; const a = S.agents.find(b => b.id === q.id); if (!a || !a.alive) return;
    shownFor = q.id; const L = lookOf0(a), sp = L.make ? L.make(a, a.age > 46 ? 'old' : 'grown') : L.grown[a.id % L.grown.length], im = sp.r[0];
    drawFace(box.querySelector('#askFace'), a);
    box.querySelector('#askWho').textContent = a.name + ', ' + Math.floor(a.age);
    /* a later question: their words and the answers they offer come with it; the name box gives way to buttons */
    const row = box.querySelector('#askIn').parentNode; for (const old of row.querySelectorAll('.askOpt')) old.remove();
    const nameQ = q.kind === 'name'; inp.style.display = nameQ ? '' : 'none'; box.querySelector('#askGo').style.display = nameQ ? '' : 'none';
    if (!nameQ) for (const [k, label] of q.options) { const b = document.createElement('button'); b.className = 'btn askOpt'; b.textContent = label; b.style.flex = '1'; b.onclick = () => { W.G.answer(k); hide(); takeEvents(true); }; row.insertBefore(b, box.querySelector('#askNo')); }
    box.querySelector('#askSay').textContent = !nameQ ? q.say : q.fear ? 'Things move that no hand of ours has touched, and we have been hurt by it. What are you? What are we to call you?' : 'Someone is there. I have seen what you do. Who are you? What shall we call you?';
    box.style.display = 'block';
    /* lifted above the panel below, but never past the top of the screen: where it does not fit it lies over the panel */
    { const room = innerHeight - box.offsetHeight - 8; box.style.bottom = 'max(14px, min(calc(var(--deck, 0px) + 14px + env(safe-area-inset-bottom)), ' + Math.max(14, room) + 'px))'; }
    /* the view goes to the one who asks */
    const r = recOf(a.id), wx = isoX(r ? r.x : a.x + 0.5, r ? r.y : a.y + 0.5), wy = isoY(r ? r.x : a.x + 0.5, r ? r.y : a.y + 0.5); glide = { wx, wy: wy - 30, z: clamp(Math.max(cam.z, dpr * 2.2), minZ(), maxZ()) }; }, 700); }
// SHOWING THEM SOMETHING. One small piece used on every card: what they feel (those that can be answered now in red, those the card is about
// first), and, once a want is chosen, what they have to put with it. The pair is judged by the simulation exactly as the panel's pairs were
// (deckTry -> W.G.combine). When something is learned the card is put away, so the fire's showing of it can be seen
const WANT_OF_SIGN = { hungry: ['hunger', 'meat', 'far'], cold: ['cold', 'dark'], ill: ['sick', 'ill'], grief: ['loss'], afraid: ['danger'], hot: [] };
const WANT_OF_KIND = { storehouse: ['spoil'], granary: ['spoil'], kiln: ['spoil'], dairy: ['spoil'], well: ['water'], pen: ['meat', 'toil', 'hunger'], workshop: ['toil'], healerhouse: ['sick', 'ill', 'loss'], shrine: ['loss'], hall: ['order', 'reckon'], tallyhouse: ['reckon'] }, WANT_OF_HOME = ['cold', 'crowd', 'dark', 'spoil'];
function teachWidget(focus, onLearned) {
  const mk = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e; };
  const root = mk('div', 'margin-top:8px;padding-top:8px;border-top:1px solid rgba(59,43,31,.25)'), msg = mk('div', 'display:none;margin:6px 0 2px;padding:5px 8px;border-left:4px solid #8a7a5a;border-radius:4px;background:rgba(0,0,0,.07);font-size:12.5px;line-height:1.3');
  let sel = null, key = '';
  const draw = force => { const c = W.combos(), rank = q => (focus && focus.includes(q.k) ? -100 : 0) + (q.ready ? 0 : q.coming ? 30 : q.waiting ? 20 : 10) - (q.at ? Math.min(1, q.v / q.at) : 0);
    const needs = c.needs.filter(q => !q.answered && (!q.coming || q.trusted || (focus && focus.includes(q.k)))).sort((p, q) => rank(p) - rank(q)).slice(0, 6);
    if (sel && !needs.some(q => q.k === sel)) sel = null;
    const live = c.haves.filter(h => h.open > 0), spent = c.haves.filter(h => !(h.open > 0)), k2 = needs.map(q => q.k + (q.ready ? '!' : '') + (q.coming ? '~' : '')).join(',') + '|' + sel + '|' + (sel ? live.map(h => h.k).join(',') + '/' + spent.length : '');
    if (!force && k2 === key) return; key = k2; const m = msg.parentNode === root ? msg : null; root.textContent = '';
    root.appendChild(mk('b', 'display:block;margin-bottom:5px', L.t('Show them something')));
    if (!needs.length) { root.appendChild(mk('p', 'margin:2px 0;opacity:.75', L.t('Nothing weighs on them just now.'))); root.appendChild(msg); return; }
    root.appendChild(mk('div', 'font-size:11px;opacity:.7;margin-bottom:3px', L.t('They feel') + (c.mode === 'hand' ? '' : ' · ' + L.t('They also work things out alone'))));
    const row = mk('div', 'display:flex;flex-wrap:wrap;gap:6px'); for (const q of needs) { const b = mk('button', '', L.need(q.k, (q.coming ? 'soon: ' : '') + q.word)); b.className = 'card' + (q.ready ? ' ready' : '') + (q.coming ? ' coming' + (q.trusted ? '' : ' locked') : '') + (q.waiting && !q.ready && !q.coming ? ' waiting' : '') + (sel === q.k ? ' sel' : ''); b.dataset.k = q.k;
      b.onclick = () => { sel = sel === q.k ? null : q.k; msg.style.display = 'none'; draw(true); }; row.appendChild(b); } root.appendChild(row);
    if (sel) { root.appendChild(mk('div', 'font-size:11px;opacity:.7;margin:7px 0 3px', L.t('They have: tap one to put it to that')));
      const r2 = mk('div', 'display:flex;flex-wrap:wrap;gap:6px'); for (const h of live.concat(spent)) { const b = mk('button', '', L.have(h.k, h.word)); b.className = 'card' + (h.open > 0 ? '' : ' spent'); b.dataset.k = h.k;
        b.onclick = () => { const need = sel, out = deckTry(need, h.k); msg.textContent = out.say; msg.style.display = 'block'; msg.style.borderLeftColor = out.r.ok ? '#f2c14e' : '#b8453a'; sel = out.r.ok ? null : need; draw(true);
          if (out.r.ok) { say(out.say, true, true); refreshReady(); if (onLearned) setTimeout(onLearned, 700); } }; r2.appendChild(b); } root.appendChild(r2); }
    else if (needs.some(q => q.ready)) root.appendChild(mk('div', 'font-size:11.5px;opacity:.75;margin-top:5px', L.t('A red one can be answered now: tap it, then something they have.')));
    root.appendChild(msg); };
  draw(true); return { el: root, draw };
}
/* which wants can be answered just now (for the flame button, the signs over heads and the guide line) */
let readyNeeds = new Set(), readySigns = new Set(), guideT = 0; const guideSeen = new Set();
function refreshReady() { const c = W.combos(), rd = c.needs.filter(q => q.ready); readyNeeds = new Set(rd.map(q => q.k)); readySigns = new Set(Object.keys(WANT_OF_SIGN).filter(sg => WANT_OF_SIGN[sg].some(k => readyNeeds.has(k))));
  /* the guide, with the panel put away: a want that can be answered for the first time is said once (and fast time slows, so it is not missed); until they have been shown anything, the way to do it is said now and then */
  if (DECK_ON || paused || !S.popPeople) return; const shownAny = !!(T0.shown && T0.shown.length), fresh = rd.find(q => !guideSeen.has(q.k));
  if (fresh && (c.mode === 'hand' || !shownAny) && Date.now() - guideT > 5000) { guideSeen.add(fresh.k); guideT = Date.now(); say(L.t('They feel %1, and something they have could answer it. Tap one of them, a building or the fire, and show them.', L.needWord(fresh.k, fresh.word)), true); if (c.mode === 'hand' && speed > 4) { speed = 4; speedLabel(); } }
  else if (rd.length && !shownAny && Date.now() - guideT > 25000) { guideT = Date.now(); say(L.t('Tap a person, a building or the fire. Choose what they feel, then something they have.'), true); } }
setInterval(() => { if (!paused) refreshReady(); }, 1500);
// WHAT CAN BE TOUCHED, worked out a little more than once a second from the world as it is: for each building, the sign to show over it (none
// when the hand has nothing to do there); and the tiles of fruit and ripe crop near the fire, to glint
const hints = new Map(); let glints = [], chosen = 0, openSite = null, openPerson = null, hideCard = null;
function refreshHints() { hints.clear(); const T = T0; if (!S.popPeople) { glints = []; return; }
  for (const q of T.sites) { if (q.upon || q.lifted) continue; const o = W.G.site(q.id); if (!o) continue;
    if (!o.raised) hints.set(q.id, o.lackWood > 1e-6 ? 'log' : o.lackStone > 1e-6 ? 'stone' : 'work'); else if (o.next && o.nextState !== 'floor') hints.set(q.id, 'up'); }
  const g = [], r = 16, ripe = T.sown && !T.resting && T.cropWarm > 5.6 * 0.7; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = T.x + dx, y = T.y + dy; if (x < 0 || y < 0 || x >= N || y >= N) continue; const i = y * N + x; if (W.water[i]) continue; if ((W.fruit[i] > 0.3 && !W.field[i]) || (ripe && W.field[i] && W.grass[i] > 0.2)) g.push(i); }
  glints = g; }
setInterval(() => { if (!paused) refreshHints(); }, 1300);
// A BUILDING'S CARD: a touch on a building shows what it is, who lives or works there, what it holds, how far along it is, and what it could become
{ const box = document.createElement('div'); box.id = 'siteBox';
  box.style.cssText = 'display:none;position:fixed;left:calc(8px + env(safe-area-inset-left, 0px));top:calc(48px + env(safe-area-inset-top));width:min(78vw, calc(100vw - var(--deckw, 0px) - 16px), 330px);max-height:min(56vh, calc(100vh - var(--deck, 0px) - 70px));overflow:auto;box-sizing:border-box;background:var(--paper);color:var(--ink);border:2px solid var(--line);border-radius:8px;padding:9px 11px;z-index:5;box-shadow:0 3px 0 rgba(59,43,31,.5);font-size:12.5px;line-height:1.35';
  document.body.appendChild(box); let timer = 0, teach = null;
  const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e; };
  const hide = () => { box.style.display = 'none'; chosen = 0; clearInterval(timer); teach = null; }; hideCard = hide; const kw = k => L.t(KIND_WORD[k] || k), cap = w => w.charAt(0).toUpperCase() + w.slice(1);
  const FOODW = { grain: 'grain', meat: 'meat', fish: 'fish', fruit: 'fruit and roots', veg: 'greens', milk: 'milk', cheese: 'cheese' };
  const needWord = k => /^big:/.test(k) ? L.t('%1 living under this roof', k.slice(4)) : L.idea(k, (W.KNACKS && W.KNACKS[k] && W.KNACKS[k].word) || k);
  const fill = id => { const o = W.G.site(id); if (!o) { hide(); return; } box.textContent = '';
    const head = el('div', 'display:flex;align-items:center;gap:8px;margin-bottom:4px'); head.appendChild(el('b', 'flex:1;font-size:14px', cap(kw(o.kind)) + (o.floors > 1 ? ' · ' + L.t('%1 floors', o.floors) : ''))); const x = el('button', '', '×'); x.className = 'btn'; x.onclick = hide; head.appendChild(x); box.appendChild(head);
    const p = (t, dim) => box.appendChild(el('p', 'margin:3px 0' + (dim ? ';opacity:.75' : ''), t));
    if (!o.raised) { p(o.was ? L.t('Being rebuilt from %1: stage %2 of %3. They live in it meanwhile.', kindA(o.was), o.stage + 1, o.stages) : L.t('Going up: stage %1 of %2.', o.stage + 1, o.stages) + (o.forName ? ' ' + L.t('It is for %1.', o.forName) : ''));
      const w = Math.ceil(o.lackWood - 1e-6), st = Math.ceil(o.lackStone - 1e-6), wants = [w > 0 ? L.t(w === 1 ? '%1 log' : '%1 logs', w) : '', st > 0 ? L.t(st === 1 ? '%1 stone' : '%1 stones', st) : ''].filter(Boolean).join(L.t(' and '));
      p(wants ? L.t('It wants %1 before it can go higher. Hold a pile of it, or a whole tree, and set it down here.', wants) : L.t('What it needs is on the plot. Touch it to put your strength to it.')); }
    if (o.home) { if (o.people.length) p(L.t('Lives here: %1.', o.people.slice(0, 6).map(b => b.name + ' (' + b.age + ')').join(', ') + (o.people.length > 6 ? ' +' + (o.people.length - 6) : '')) + (o.holds ? ' ' + L.t('Room for %1.', o.holds) : '')); else if (o.raised) p(L.t('Nobody lives here now.'));
      if (o.people.length) { const fs = Object.keys(o.food).map(k => o.food[k] + ' ' + L.t(FOODW[k] || k)).join(', '); p(L.t('Larder: %1', fs || L.t('empty')) + (o.short ? ' · ' + L.t('short of food') : '') + ' · ' + L.t('firewood: %1', o.fuel) + (o.cold > 0.12 ? ' · ' + L.t('they have felt the cold here') : ''), true); }
      if (o.next) p({ ready: L.t('They mean to rebuild it as %1 when hands are free. Set logs or a tree at the door to begin it now.', kindA(o.next)), content: L.t('They know how to build %1, but are warm enough here not to bother. Set logs or a tree at the door and they will begin.', kindA(o.next)), hungry: L.t('They would rebuild it as %1, but must see to food first. Set logs or a tree at the door to begin it for them.', kindA(o.next)), floor: L.t('They know how to build %1, but another household lives on the floor above.', kindA(o.next)) }[o.nextState] || '');
      if (o.later) p(o.next ? L.t('After that: %1. Wanting for it: %2.', kindA(o.later), o.laterNeeds.map(needWord).join(', ')) : L.t('It could become %1. Wanting for it: %2.', kindA(o.later), o.laterNeeds.map(needWord).join(', ')), true);
      else if (o.raised && !o.next) p(L.t('This is the best roof they can build in this age.'), true); }
    else if (o.raised) { if (o.work) p(o.workers.length ? L.t('Works here: %1.', o.workers.slice(0, 5).join(', ')) : L.t('Nobody works here yet.')); if (o.makes) p(L.t('Makes: %1.', L.t(o.makes)), true); }
    if (teach && o.raised) { teach.draw(); box.appendChild(teach.el); } };
  openSite = (id, quiet) => { if (quiet && box.style.display !== 'block') { chosen = id; clearInterval(timer); timer = setInterval(() => { chosen = 0; clearInterval(timer); }, 2500); return true; }
    { const o0 = W.G.site(id); teach = !DECK_ON && o0 && o0.raised ? teachWidget(o0.home ? WANT_OF_HOME : WANT_OF_KIND[o0.kind] || [], hide) : null; } chosen = id; fill(id); box.style.display = 'block'; whoBox.style.display = 'none'; clearInterval(timer); timer = setInterval(() => { if (box.style.display === 'block' && !paused) fill(id); }, 1500); return true; };
  /* A PERSON'S CARD: a touch squarely on someone shows their face, what is known of them, what they have asked at the fire, what they feel just now, and
     the same way of showing them something */
  openPerson = a => { if (!a || !a.alive || !a.d.people) return false; chosen = 0; clearInterval(timer); box.textContent = ''; whoBox.style.display = 'none';
    const head = el('div', 'display:flex;gap:9px;align-items:flex-start'), face = el('canvas', 'width:60px;height:75px;image-rendering:pixelated;flex:none;background:rgba(0,0,0,.08);border-radius:5px'); face.width = 60; face.height = 75; drawFace(face, a);
    const body = el('div', 'flex:1;min-width:0'); body.appendChild(el('p', 'margin:0', W.describe(a) || a.name)); const x = el('button', '', '×'); x.className = 'btn'; x.onclick = hide; head.appendChild(face); head.appendChild(body); head.appendChild(x); box.appendChild(head);
    const pl = W.G.pleas().find(q => q.who === a.id); if (pl) box.appendChild(el('p', 'margin:6px 0 0', L.t('Has asked at the fire:') + ' “' + pl.say + '”'));
    const sign = W.wantOf(a), SIGNW = { hungry: 'hungry', cold: 'cold', ill: 'ill', grief: 'grieving', afraid: 'afraid', hot: 'too hot' }; if (sign && SIGNW[sign]) box.appendChild(el('p', 'margin:6px 0 0;opacity:.8', L.t('Just now: %1.', L.t(SIGNW[sign]))));
    if (!DECK_ON) { teach = teachWidget(WANT_OF_SIGN[sign] || [], hide); box.appendChild(teach.el); timer = setInterval(() => { if (box.style.display === 'block' && teach && !paused) { if (!a.alive) hide(); else teach.draw(); } }, 1500); }
    box.style.display = 'block'; return true; };
}
const PLEA_HOW = { home: 'Hold them, and set them down at their own door.', drive: 'Touch the beast to send it running, or hold it and set it down far away.', food: 'Hold meat and set it at their door, or touch fruit where it hangs: it goes to them.', wood: 'Hold logs, or a whole tree, and set them at their door.',
  build: 'Set logs or stone on the plot, then touch it to put it up.', beast: 'Hold a deer or a cow and set it down at the pen.', pet: 'Hold a rabbit and set it down beside the child.', tree: 'Hold a tree and set it down by their door.' };
let fireChores = null;
// AT THE FIRE: what is asked of the hand just now. A touch on the fire, or the flame button at the top, opens it: each one who asks, their face, their
// words, how long they will go on hoping, and a way to be shown where the trouble is. Nothing is listed that nobody asked (W.G.pleas)
let openFire = null, pleaIds = new Set();
{ const box = document.createElement('div'); box.id = 'fireBox';
  box.style.cssText = 'display:none;position:fixed;left:calc((100vw - var(--deckw, 0px)) / 2);transform:translateX(-50%);bottom:calc(var(--deck, 0px) + 14px + env(safe-area-inset-bottom));width:min(calc((100vw - var(--deckw, 0px)) * .94), 420px);max-height:min(62vh, calc(100vh - var(--deck, 0px) - 80px));overflow:auto;box-sizing:border-box;background:var(--paper);color:var(--ink);border:3px solid var(--line);border-radius:9px;padding:10px 12px;z-index:5;box-shadow:0 5px 0 rgba(59,43,31,.5);font-size:13px;line-height:1.35';
  document.body.appendChild(box);
  const btn = document.createElement('button'); btn.className = 'btn'; btn.id = 'bFire'; btn.title = 'What is asked at the fire'; btn.textContent = '\u{1F525}';
  { const side = document.getElementById('side'), know = document.getElementById('bKnow'); if (side) side.insertBefore(btn, know ? know.nextSibling : null); }
  let shown = false, sig = '', fireTeach = null;
  const goTo = (x, y) => { glide = { wx: isoX(x + 0.5, y + 0.5), wy: isoY(x + 0.5, y + 0.5) - 20, z: clamp(Math.max(cam.z, dpr * 2), minZ(), maxZ()) }; setTimeout(() => ripples.push({ x: isoX(x + 0.5, y + 0.5), y: isoY(x + 0.5, y + 0.5), t: now, gold: 1 }), 500); };
  const hide = () => { shown = false; box.style.display = 'none'; };
  /* WORK A HAND COULD DO: what stands waiting near the fire just now, read from the world (nothing is made up): each kind once, with the nearest place of it */
  const chores = () => { const T = T0, out = [], d2 = (x, y) => Math.max(Math.abs(x - T.x), Math.abs(y - T.y)), add = (k, n, x, y, text) => out.push({ k, n, x, y, text });
    if (!S.popPeople) return out;
    { let n = 0, bx = 0, by = 0, bd = 1e9, w = 0, st = 0; for (const q of T.sites) { const K = W.BUILDINGS[q.kind]; if (!K || q.kind === 'fence' || q.stage >= K.stages.length) continue; n++; const d = d2(q.x, q.y); if (d < bd) { bd = d; bx = q.x; by = q.y; } }
      if (n) add('build', n, bx, by, L.t(n === 1 ? '%1 building going up: set logs or stone on it, then touch it' : '%1 buildings going up: set logs or stone on one, then touch it', n)); }
    if (T.bridge && !T.bridge.done) add('bridge', 1, T.bridge.ax, T.bridge.ay, L.t('A bridge is being laid: set logs on the ford'));
    if (T.sown && !T.resting && T.cropWarm > 5.6 * 0.7) { let n = 0, bx = 0, by = 0, bd = 1e9; for (let i = 0; i < N * N; i++) if (W.field[i] && W.grass[i] > 0.2) { n++; const d = d2(i % N, (i / N) | 0); if (d < bd) { bd = d; bx = i % N; by = (i / N) | 0; } }
      if (n) add('reap', n, bx, by, L.t('The crop is nearly ripe on %1 tiles: touch a lot to reap it before frost or deer have it', n)); }
    { let n = 0, bx = 0, by = 0, bd = 1e9; const r = 16; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = T.x + dx, y = T.y + dy; if (x < 0 || y < 0 || x >= N || y >= N) continue; const i = y * N + x; if (W.water[i] || !(W.fruit[i] > 0.3) || W.field[i]) continue; n++; const d = Math.max(Math.abs(dx), Math.abs(dy)); if (d < bd) { bd = d; bx = x; by = y; } }
      if (n) add('pick', n, bx, by, L.t('Fruit hangs on %1 tiles near the fire: touch it to pick it for them', n)); }
    { const day = Math.floor(S.tickNo / DAY); let n = 0, c = null; for (const a of S.agents) if (a.alive && a.tame && a.sp === 'cow' && a.age >= a.d.mature && a.e > 0.4 && a.milkT !== day) { n++; c = c || a; } if (n) add('milk', n, c.x, c.y, L.t(n === 1 ? '%1 cow not milked today: touch her' : '%1 cows not milked today: touch one', n)); }
    { let w = null, bd = 9; for (const a of S.agents) { if (!a.alive || a.tame || a.d.people || !a.d.eats.meat || a.d.mass <= 3 || a.hidden) continue; const d = d2(a.x, a.y); if (d < bd) { bd = d; w = a; } } if (w) add('drive', 1, w.x, w.y, L.t('A beast of prey is close to the houses: touch it to send it running')); }
    { let n = 0, bx = 0, by = 0; const r = 12; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = T.x + dx, y = T.y + dy; if (x < 0 || y < 0 || x >= N || y >= N) continue; if (W.burn[y * N + x] > 0) { n++; bx = x; by = y; } } if (n) add('douse', n, bx, by, L.t('Fire is burning near the houses: touch it to beat it out')); }
    return out; }; fireChores = chores;
  const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e; };
  const fill = () => { const ps = W.G.pleas(); sig = ps.map(p => p.id + ':' + Math.ceil(p.left)).join(',') + '|' + Math.floor(S.tickNo / 2); box.textContent = '';
    const head = el('div', 'display:flex;align-items:center;gap:8px;margin-bottom:6px'); head.appendChild(el('b', 'flex:1;font-size:14px', L.t('At the fire')));
    const x = el('button', '', '×'); x.className = 'btn'; x.onclick = hide; head.appendChild(x); box.appendChild(head);
    if (fireTeach) { fireTeach.draw(); fireTeach.el.style.borderTop = 'none'; fireTeach.el.style.marginTop = '0'; fireTeach.el.style.paddingTop = '0'; box.appendChild(fireTeach.el); box.appendChild(el('p', 'margin:10px 0 2px;padding-top:8px;border-top:1px solid rgba(59,43,31,.25)')).appendChild(el('b', '', L.t('Asked of you'))); }
    if (!ps.length) { box.appendChild(el('p', 'margin:4px 0 2px', L.t('Nobody is asking for anything just now.')));
      box.appendChild(el('p', 'margin:4px 0 2px;opacity:.75', L.t('Those who believe someone is there, and do not fear it, come here to ask when their own means have failed. Help them, and more will believe.'))); }
    for (const p of ps) { const a = S.byId ? S.byId.get(p.who) : S.agents.find(b => b.id === p.who); if (!a) continue;
      const row = el('div', 'display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-top:1px solid rgba(59,43,31,.25)'), face = el('canvas', 'width:48px;height:60px;image-rendering:pixelated;flex:none;background:rgba(0,0,0,.08);border-radius:5px'); face.width = 60; face.height = 75; drawFace(face, a);
      const body = el('div', 'flex:1;min-width:0'), d = Math.max(1, Math.ceil(p.left));
      body.appendChild(el('b', '', a.name + ', ' + Math.floor(a.age))); body.appendChild(el('span', 'opacity:.65', ' · ' + (p.helped ? L.t('helped, not yet enough') + ' · ' : '') + L.t(d === 1 ? 'hopes for %1 more day' : 'hopes for %1 more days', d)));
      body.appendChild(el('p', 'margin:3px 0', '“' + p.say + '”')); body.appendChild(el('p', 'margin:3px 0;opacity:.75;font-size:12px', L.t(PLEA_HOW[p.want] || '')));
      const go = el('button', 'margin-top:2px', L.t('Show me')); go.className = 'btn'; go.onclick = () => { const q = W.G.pleas().find(o => o.id === p.id) || p; hide(); goTo(q.x, q.y); }; body.appendChild(go);
      row.appendChild(face); row.appendChild(body); box.appendChild(row); }
    const cs = chores(); box.appendChild(el('p', 'margin:8px 0 2px;padding-top:8px;border-top:1px solid rgba(59,43,31,.25)')).appendChild(el('b', '', L.t('Work a hand could do')));
    if (!cs.length) box.appendChild(el('p', 'margin:2px 0;opacity:.75', L.t('Nothing is waiting just now. They manage on their own.')));
    for (const c of cs) { const row = el('div', 'display:flex;gap:8px;align-items:center;padding:4px 0'); row.appendChild(el('span', 'flex:1', c.text)); const go = el('button', '', L.t('Show me')); go.className = 'btn'; go.onclick = () => { hide(); goTo(c.x, c.y); }; row.appendChild(go); box.appendChild(row); }
    { const ids = W.ideas(); box.appendChild(el('p', 'margin:8px 0 0;opacity:.6;font-size:12px', L.t('%1 of %2 ideas known', ids.filter(q => q.known).length, ids.length) + ' · ' + L.t('They would do all of this work themselves, later. What you show them is seen here, in the fire.'))); } };
  openFire = fromButton => { if (shown && fromButton) { hide(); return true; } if (hideCard) hideCard(); shown = true; fireTeach = DECK_ON ? null : teachWidget(null, hide); fill(); box.style.display = 'block'; if (fromButton) goTo(T0.x, T0.y); return true; };
  btn.onclick = () => openFire(true);
  setInterval(() => { const ps = W.G.pleas(), n = ps.length; pleaIds = new Set(ps.map(p => p.who)); const txt = '\u{1F525}' + (n ? ' ' + n : '') + (readyNeeds.size && !DECK_ON ? ' ❗' : ''); if (btn.textContent !== txt) { btn.textContent = txt; btn.classList.toggle('on', n > 0 || (readyNeeds.size > 0 && !DECK_ON)); }
    if (shown && sig !== 'away' && sig !== ps.map(p => p.id + ':' + Math.ceil(p.left)).join(',') + '|' + Math.floor(S.tickNo / 2)) fill(); }, 700);
  /* WHILE YOU WERE AWAY: what passed while the game was shut, told once when it is carried on */
  if (away) { const tellAway = () => { const a = away; away = null; shown = true; box.textContent = '';
      const head = el('div', 'display:flex;align-items:center;gap:8px;margin-bottom:6px'); head.appendChild(el('b', 'flex:1;font-size:14px', L.t('While you were away'))); const x = el('button', '', '\u00d7'); x.className = 'btn'; x.onclick = hide; head.appendChild(x); box.appendChild(head);
      const d = Math.round(a.days), lines = [L.t(d === 1 ? '%1 day passed in the valley.' : '%1 days passed in the valley.', d)];
      if (a.born) lines.push(L.t(a.born === 1 ? '%1 child was born.' : '%1 children were born.', a.born)); if (a.died) lines.push(L.t(a.died === 1 ? '%1 person died.' : '%1 people died.', a.died)); if (a.roofs > 0) lines.push(L.t(a.roofs === 1 ? '%1 new roof stands.' : '%1 new roofs stand.', a.roofs));
      box.appendChild(el('p', 'margin:4px 0', lines.join(' '))); for (const t of a.told) box.appendChild(el('p', 'margin:4px 0;opacity:.8', t));
      const cs = chores(), ps = W.G.pleas(); if (ps.length) box.appendChild(el('p', 'margin:6px 0 2px', L.t(ps.length === 1 ? '%1 person is asking for you at the fire.' : '%1 people are asking for you at the fire.', ps.length)));
      if (cs.length) { box.appendChild(el('p', 'margin:8px 0 2px')).appendChild(el('b', '', L.t('Waiting for your hand'))); for (const c of cs) { const row = el('div', 'display:flex;gap:8px;align-items:center;padding:4px 0'); row.appendChild(el('span', 'flex:1', c.text)); const go = el('button', '', L.t('Show me')); go.className = 'btn'; go.onclick = () => { hide(); goTo(c.x, c.y); }; row.appendChild(go); box.appendChild(row); } }
      sig = 'away'; box.style.display = 'block'; };
    const iv = setInterval(() => { if (!paused && !document.body.classList.contains('intro')) { clearInterval(iv); setTimeout(tellAway, 600); } }, 300); } }
// what the place has become and what its people know: a panel that opens from the corner
{ const el = document.getElementById('know'), btn = document.getElementById('bKnow');
  const fill = () => {
    const names = ['A camp', 'A hamlet', 'A village', 'A town'], jobs = {};
    let grown = 0;
    for (const a of S.agents) if (a.alive && a.d.people) {
      if (a.age >= a.d.mature) grown++;
      if (a.job) jobs[a.job] = (jobs[a.job] || 0) + 1;
    }
    const ideas = W.ideas(), known = ideas.filter(q => q.known).map(q => ({ k: q.k, w: W.KNACKS && W.KNACKS[q.k] && !W.IDEAS[q.k] ? W.KNACKS[q.k].word : q.k })).concat(T0.skills.herd ? [{ k: 'herd', w: 'herd' }] : []);
    const knTag = (k, w) => { const src = ideaIcon(k), lbl = (L.pt ? L.idea(k, w) : w).replace(/[<>&]/g, ''); return '<span class="knChip">' + (src ? '<img class="uiIcon" src="' + src + '" alt="">' : '') + '<span>' + lbl + '</span></span>'; };
    const chrLine = e => { const ck = chronKey(e.text), src = ck ? ideaIcon(ck) : ''; return '<span class="chrRow">' + (src ? '<img class="uiIcon" src="' + src + '" alt="">' : '') + '<span class="chrTxt"><span style="opacity:.65">Year ' + Math.floor(e.t) + '.</span> ' + e.text.replace(/[<>&]/g, '') + '</span></span>'; };
    const WANT = Object.assign({ cold: 'cold',
      hunger: 'hunger',
      spoil: 'food rotting',
      water: 'water far off',
      danger: 'wolves',
      flood: 'floods',
      toil: 'heavy loads',
      crowd: 'no roof',
      loss: 'deaths',
      reckon: 'too much to keep track of',
      cross: 'rivers to wade',
      sick: 'fever',
      order: 'quarrels unsettled' }, W.NEED_WORD || {});
    const felt = Object.keys(T0.need).filter(k => T0.need[k] > 0.15).sort((p, q) => T0.need[q] - T0.need[p]);
    const bar = v => '<span style="display:inline-block;width:74px;height:6px;margin-right:6px;background:rgba(59,43,31,.18);border-radius:2px;vertical-align:middle;overflow:hidden"><span style="display:block;height:100%;width:' + Math.round(Math.min(1, v / 3) * 100) + '%;background:#b8453a"></span></span>';
    const near = ideas.filter(q => q.can).sort((p, q) => (T0.need[q.need] / q.at) - (T0.need[p.need] / p.at)).slice(0, 4);
    el.innerHTML = '<b>' + names[T0.level] + ' of ' + S.popPeople + '</b>, year ' + Math.floor(S.cal) + '<br>' + T0.huts + ' roofs' + (T0.wall ? (T0.wall.done
        ? ', fenced' : ', fence going up') : '') + (T0.carts ? ', ' + T0.carts + ' cart' + (T0.carts > 1 ? 's' : '') : '')
      + '<p><b>What weighs on them</b><br>' + (felt.length ? felt.map(k => bar(T0.need[k]) + WANT[k]).join('<br>') : 'nothing much: a good season') + '</p>'
      + (() => { const f = T0.foodLast || {}, src = [['grain', 'the fields, grain'], ['veg', 'the fields, greens'], ['fruit', 'gathered'], ['fish', 'fished'], ['meat', 'hunted']], tot = src.reduce((p, [k]) => p + (f[k] || 0), 0); if (!tot) return '';
          return '<p><b>Food last year</b> (' + (tot / Math.max(1, S.popPeople)).toFixed(1) + ' a head)<br>' + src.filter(([k]) => f[k] > 0.5).map(([k, w]) => Math.round(100 * f[k] / tot) + '% ' + w).join('<br>') + '</p>'; })()
      /* the ledger: everything the place has, counted */
      + (() => { const L = W.ledger(), cap = k => k.charAt(0).toUpperCase() + k.slice(1), NAME = { all: 'all', inStore: 'of it in the common store', veg: 'greens', fruit: 'fruit and roots', mournedAtShrine: 'times mourned at the shrine', meadowsweet: 'meadowsweet (fever)', yarrow: 'yarrow (births)', gentian: 'gentian (sick children)', garlic: 'wild garlic (the gut)', haveSeenTheHand: 'have seen the hand', richest: 'the fullest larder', poorest: 'the emptiest', tight: 'who hold tight to theirs', halfHeldBy: 'roofs holding half of it', ofRoofs: 'of', offerings: 'food left out', believe: 'believe someone is there', trusting: 'of them, trusting', fearful: 'of them, fearful',
            grieving: 'grieving now', ways: 'tiles of worn way', fields: 'field tiles', fenced: 'fenced', healerhouse: "healer's house", tallyhouse: 'tally house', born: 'born here', died: 'died', left: 'left the valley', cow: 'cattle', deer: 'deer', rabbit: 'rabbits', wolf: 'wolves' };
          const row = (t, o) => { const ks = Object.keys(o).filter(k => o[k] > 0); return ks.length ? '<tr><td style="vertical-align:top;padding-right:8px"><b>' + t + '</b></td><td>' + ks.map(k => (NAME[k] || k) + ' <b>' + o[k] + '</b>').join(', ') + '</td></tr>' : ''; };
          return '<p><b>Ledger</b></p><table style="border-collapse:collapse;font-size:inherit">' + row('People', L.people) + row('Homes', L.homes) + row('Buildings', L.buildings) + row('Being built', L.building) + row('Food', L.food) + row('Goods', L.goods)
            + row('Food a head, by roof', L.wealth || {}) + row('Know herbs', L.herbs || {}) + (L.bands && L.bands.length ? '<tr><td style="vertical-align:top;padding-right:8px"><b>Other peoples</b></td><td>' + L.bands.map(b => b.name.replace(/[<>&]/g, '') + ': <b>' + b.people + '</b>, ' + b.dist + ' tiles off, ' + b.feeling + (b.wed ? ', ' + b.wed + ' married across' : '') + (b.raids ? ', ' + b.raids + ' raids' : '')).join('<br>') + '</td></tr>' : '') + row('Kept beasts', L.beasts) + row('Wild', L.wild) + row('Land', L.land) + row(L.godName ? 'Faith in ' + L.godName.replace(/[<>&]/g, '') : 'Faith', L.faith) + (L.counsel && L.counsel.length ? '<tr><td style="vertical-align:top;padding-right:8px"><b>Counsel</b></td><td>' + L.counsel.map(k => ({ spare: 'leave the young trees', cut: 'cut what is needed', apart: 'live further apart', nothing: 'no answer to the fever', high: 'keep to high ground', stay: 'stay by the water' }[k] || k)).join(', ') + '</td></tr>' : '') + '</table>'; })()
      /* the chronicle: the firsts of this people, and what has passed between peoples, newest last */
      + (() => { const ev = S.log.filter(e => (e.first && e.band === (S.watch || 0)) || e.band === -1).slice(-14); if (!ev.length) return ''; return '<p><b>Chronicle</b>' + ev.map(chrLine).join('') + '</p>'; })()
      + '<p><b>Trades</b><br>' + (Object.keys(jobs).length ? Object.keys(jobs).map(k => jobs[k] + ' ' + k + (jobs[k] > 1 ? 's' : '')).join(', ') : 'none: every hand is needed for food') + '</p>'
      /* F6: every place of work standing, and who works there */
      + (() => { const wp = W.workplaces ? W.workplaces() : []; if (!wp.length) return ''; const nm = l => l.length > 3 ? l.slice(0, 3).join(', ') + ' and ' + (l.length - 3) + ' more' : l.join(', ');
          return '<p><b>Places of work</b><br>' + wp.map(w => (w.job ? w.place + ' (' + w.job + 's)' : 'the ' + w.place) + ': ' + (w.workers.length ? nm(w.workers) : '<i>nobody</i>')).join('<br>') + '</p>'; })()
      + '<p><b>Worked out so far</b>' + (known.length ? '<span class="knList">' + known.map(q => knTag(q.k, q.w)).join('') + '</span>' : '<br>only what they came with') + '</p>'
      + (near.length && !(W.opt && W.opt.invent === 'hand') ? '<p><b>Would come, if the want grew</b>' + near.map(q => { const src = ideaIcon(q.k); return '<span class="chrRow">' + (src ? '<img class="uiIcon" style="width:18px;height:18px" src="' + src + '" alt="">' : '') + '<span class="chrTxt">' + q.k + ' (from ' + WANT[q.need] + ', ' + Math.min(99, Math.round(100 * T0.need[q.need] / q.at)) + '%)</span></span>'; }).join('') + '</p>' : '');
  };
  if (el && btn) {
    btn.onclick = () => {
      const open = el.style.display !== 'block';
      el.style.display = open ? 'block' : 'none';
      btn.classList.toggle('on', open); document.body.classList.toggle('knowOpen', open);
      if (open) fill();
    };
    setInterval(() => {
      if (el.style.display === 'block') fill();
    }, 1500);
  } }
// THE PANEL: what the people feel and what they have, put together by the player (the hand's ideas). On a folding screen held half shut it fills
// the lower half, below the fold; on a phone held upright it takes the lower third; on a screen held on its side (a phone turned over, a wide window)
// it stands at the right, full height, so the view keeps its whole height; it can be put away with the button at the top
const deckEl = document.getElementById('deck');
{ const tb = document.getElementById('bKnow'); if (tb && L.pt) tb.textContent = L.t('Town'); }
{ const labs = document.querySelectorAll('.dLab'); if (labs[0]) labs[0].textContent = L.t('They feel'); if (labs[1]) labs[1].textContent = L.t('They have'); }
/* THE PANEL IS PUT AWAY FOR NOW (the owner's wish, 2026-11-30): a want and a thing are put together on the card of a person, of a building, or at the fire,
   so there is one way of doing things. ?deck=1 in the address brings the panel back as it was */
const DECK_ON = qs.get('deck') === '1';
let deckHidden = !DECK_ON; { const b0 = document.getElementById('bDeck'); if (b0 && !DECK_ON) b0.style.display = 'none'; }
let deckSel = null, deckMsgT = 0, deckFirstT = 0, deckTick = -1, deckMore = false; const deckSeenRed = new Set(), deckV0 = {}, deckV1 = {}; const deckMiss = {};   /* wrong tries on each want, for a hint after three */
function deckPlace() {
  const H = innerHeight, Wd = innerWidth; let h = 0, w = 0, fold = false;
  if (deckEl && !deckHidden) {
    let segs = null;
    try { segs = (window.viewport && window.viewport.segments) || (window.getWindowSegments && window.getWindowSegments()) || null; } catch (e) { segs = null; }
    const split = !!(segs && segs.length >= 2), folded = !!(navigator.devicePosture && navigator.devicePosture.type === 'folded');
    /* two parts of the screen one above the other: the fold is where the first ends */
    if (split && segs.length === 2 && segs[1].top >= segs[0].bottom - 2 && segs[1].top > H * 0.25) { h = Math.round(H - segs[1].top); fold = true; }
    else if (!split && folded && H > Wd * 0.55) { h = Math.round(H / 2); fold = true; }
    else if (H > Wd * 1.15) h = clamp(Math.round(H * 0.36), 190, 380);
    /* held on its side with no fold reported: the panel stands at the right, and the view beside it keeps the whole height */
    else if (Wd > H * 1.15 && !split && !folded) w = clamp(Math.round(Wd * 0.32), 250, 360);
    else h = clamp(Math.round(H * 0.3), 176, 230);
  }
  const side = w > 0;
  if (deckEl) { deckEl.classList.toggle('on', h > 0 || side); deckEl.classList.toggle('fold', fold); deckEl.classList.toggle('side', side); deckEl.classList.toggle('slim', !side && h < 300); deckEl.style.height = side ? '' : h + 'px'; deckEl.style.width = side ? w + 'px' : ''; }
  /* the view fills what the panel leaves (fixed to the edges in the page's style), so a size read too early after a turn or a fold never leaves a band */
  cv.style.width = ''; cv.style.height = '';
  document.documentElement.style.setProperty('--deck', h + 'px'); document.documentElement.style.setProperty('--deckw', w + 'px');
}
function deckSay(text, how, k) { const m = document.getElementById('dMsg'); if (!m) return; m.className = ''; void m.offsetWidth; m.className = how || ''; setBanner(m, text, k); deckMsgT = Date.now(); }
function deckTry(need, have) {
  chronicle();   /* older news out first, so the line of this idea can be kept out of the news below */
  const r = W.G.combine(need, have); deckSel = null;
  /* the cards answer under the thumb: a nod for yes, a shake for no, the bar flickers when the want is not yet strong enough */
  const kick = (sel, cls) => { const b = document.querySelector(sel); if (!b) return; b.classList.remove(cls); void b.offsetWidth; b.classList.add(cls); setTimeout(() => b.classList.remove(cls), 1400); }, how = r.ok ? 'yes' : r.weak ? 'weak' : 'nope';
  kick('#dNeeds .card[data-k="' + need + '"]', how); if (how !== 'weak') kick('#dHaves .card[data-k="' + have + '"]', how);
  if (!r.ok && !r.weak) deckMiss[need] = (deckMiss[need] || 0) + 1; else if (r.ok) deckMiss[need] = 0;
  /* three wrong tries on a want that can be answered now: the people's eyes say what they are thinking of */
  let say = r.say || 'Nothing comes of it.';
  if (L.pt) say = r.ok ? L.t('Learned: %1!', L.idea(r.k)) : r.weak ? L.t('Not felt yet: %1. Help them more, and the most trusting will learn ahead.', L.needWord(need, '')) : r.known ? L.t('They know that already.') : r.early ? L.t('Not yet: something must come first.') : r.beyond ? L.t('That belongs to an age after wood.') : L.t('Nothing comes of it.');
  if (!r.ok && !r.weak && deckMiss[need] >= 3) { const q = W.combos().needs.find(o => o.k === need && o.ready); if (q) { const h = W.combos().haves.find(o => o.k === q.hint); if (h) say += L.t(' They keep looking at the %1.', L.have(h.k, h.word.replace(/^an? /, ''))); } }
  if (r.ok) { logSeen = S.log.length; takeEvents(true); }   /* the fire's showing is taken first, so the line can say whether they will try it */
  if (r.ok && L.pt && visionFx && now - visionFx.t < 200 && visionFx.what) say += ' ' + L.t(visionFx.acts ? 'They saw it in the fire, and will not wait to try it.' : 'They saw it in the fire, and fear what showed it.');
  deckSay(say, r.ok ? 'ok' : 'no', r.ok ? r.k : '');
  if (r.ok) { logSeen = S.log.length; takeEvents(true); showSeen(); const rec = recOf(r.id), x = rec ? rec.x : r.x + 0.5, y = rec ? rec.y : r.y + 0.5; if (!(visionFx && now - visionFx.t < 200)) glide = { wx: isoX(x, y), wy: isoY(x, y) - 30, z: clamp(Math.max(cam.z, dpr * 1.8), minZ(), maxZ()) };
    /* where the idea took hold: a ring of gold on the ground as the view arrives, a few sparks, arms raised */
    setTimeout(() => ripples.push({ x: isoX(x, y), y: isoY(x, y), t: now, gold: 1 }), 400); if (speed) burst(x, y, 'sparkle', 14); if (rec) rec.cheer = now + 400;
    try { navigator.vibrate && navigator.vibrate(30); } catch (e) { /* none */ } }
  deckFill();
  return { r, say };
}
function deckFill() {
  if (!deckEl || deckHidden) return;
  const c = W.combos(), nEl = document.getElementById('dNeeds'), hEl = document.getElementById('dHaves');
  if (deckSel && !(deckSel.kind === 'need' ? c.needs : c.haves).some(q => q.k === deckSel.k)) deckSel = null;
  /* the cards are kept and only brought up to date, so a tap is never lost to a card being made again under the finger */
  const sync = (el, kind, list) => {
    const keys = list.map(q => q.k).join(',');
    if (el.dataset.keys !== keys) { const had = el.dataset.keys === undefined ? null : new Set(el.dataset.keys.split(',')); el.dataset.keys = keys; el.replaceChildren(...list.map(q => { const b = document.createElement('button'); b.className = 'card' + (had && !had.has(q.k) ? ' new' : ''); b.dataset.k = q.k;
      b.textContent = kind === 'need' ? L.need(q.k, q.word) : L.have(q.k, q.word);
      if (kind === 'need') { const i = document.createElement('i'); i.appendChild(document.createElement('b')); b.appendChild(i); }
      b.onclick = () => deckTap(kind, b.dataset.k, b.textContent); return b; }));
      if (!list.length && kind === 'need') el.replaceChildren(Object.assign(document.createElement('span'), { textContent: L.t('Nothing weighs on them just now.'), style: 'font-size:12px;opacity:.7;padding-top:8px' })); }
    for (const b of el.querySelectorAll('.card')) { const q = list.find(o => o.k === b.dataset.k); if (!q) continue;
      b.classList.toggle('ready', !!q.ready); b.classList.toggle('coming', !!q.coming); b.classList.toggle('locked', !!q.coming && !q.trusted); b.classList.toggle('waiting', !!q.waiting && !q.ready && !q.coming); b.classList.toggle('done', !!q.answered); b.classList.toggle('sel', !!(deckSel && deckSel.kind === kind && deckSel.k === q.k));
      const f = b.querySelector('i b'); if (f) { f.parentNode.style.display = q.answered ? 'none' : ''; f.style.width = Math.round(100 * Math.min(1, q.at ? q.v / q.at : 0)) + '%'; } } };
  /* the guided game shows at most four wants: those that can be answered now first, then the nearest, then those that must wait */
  /* wants not felt yet that could be answered now: shown as 'Soon' cards, two when someone trusts the hand enough to learn ahead, else one, locked */
  const soon = c.needs.filter(q => q.coming), trust = soon.some(q => q.trusted), ahead = (trust ? soon.slice(0, 2) : soon.slice(0, 1)).map(q => Object.assign({}, q, { word: 'soon: ' + q.word }));
  let needs = c.needs.filter(q => !q.coming); if (c.mode === 'hand') needs = needs.filter(q => !q.answered).map((q, i) => [q, (q.ready ? 0 : q.waiting ? 2 : 1) * 10 - (q.at ? q.v / q.at : 0) + i * 1e-6]).sort((p, q) => p[1] - q[1]).slice(0, 4).map(o => o[0]);
  /* bars that move between steps: each want is drawn on toward where it is heading, but never full before it can be answered */
  if (S.tickNo !== deckTick) { deckTick = S.tickNo; for (const q of c.needs) { deckV0[q.k] = deckV1[q.k] === undefined ? q.v : deckV1[q.k]; deckV1[q.k] = q.v; } }
  needs = needs.map(q => { const v0 = deckV0[q.k] === undefined ? q.v : deckV0[q.k], v = q.v + Math.max(0, q.v - v0) * clamp(tickFrac, 0, 1); return Object.assign({}, q, { v: q.ready ? q.v : Math.min(v, q.at * 0.99) }); });
  needs = needs.concat(ahead);
  sync(nEl, 'need', needs); haveFill(hEl, c);
  for (const b of nEl.querySelectorAll('.card')) { const q = needs.find(o => o.k === b.dataset.k); if (q && b.firstChild && b.firstChild.nodeType === 3) b.firstChild.nodeValue = L.need(q.k, q.word); }
  const known = W.ideas().filter(q => q.known).length, all = W.ideas().length, roofs = T0.huts || 0;
  document.getElementById('dStat').textContent = L.t('Year %1', Math.floor(S.cal)) + ' · ' + L.t('%1 people', S.popPeople) + ' · ' + L.t(roofs === 1 ? '%1 roof' : '%1 roofs', roofs) + ' · ' + L.t('%1 of %2 ideas known', known, all) + (c.mode === 'hand' ? '' : ' · ' + L.t('They also work things out alone'));
  const ripe = c.needs.find(q => q.ready), cap = w => w.charAt(0).toUpperCase() + w.slice(1), thing = k => { const h = c.haves.find(o => o.k === k); return h ? h.word : k; };
  /* until they have been shown anything, the first answer is shown the way: the hook of the first minute */
  /* a want turning red for the first time: said once, with what they are seen doing; at 16x or 48x time slows to 4x so it is not missed */
  const fresh = c.mode === 'hand' && (T0.shown && T0.shown.length) ? c.needs.find(q => q.ready && !deckSeenRed.has(q.k)) : null;
  for (const q of c.needs) if (q.ready && !(T0.shown && T0.shown.length)) deckSeenRed.add(q.k);
  if (ripe && !(T0.shown && T0.shown.length) && !deckSel && (!deckFirstT || Date.now() - deckMsgT > 12000)) { deckFirstT = 1; deckSay((W.opt && W.opt.kit === 'none' ? L.t('They know nothing yet. ') : '') + L.t('Start here: tap \u201c%1\u201d, then \u201c%2\u201d.', L.need(ripe.k, ripe.word), L.have(ripe.hint, thing(ripe.hint)))); }
  else if (fresh && !deckSel && Date.now() - deckMsgT > 4500) { deckSeenRed.add(fresh.k); deckSay(L.t('New: %1. ', L.needWord(fresh.k, fresh.word)) + (fresh.look && !L.pt ? fresh.look : L.t('Something they have may help.'))); if (speed > 4) { speed = 4; speedLabel(); } }
  else if (c.mode === 'hand' && !ripe && !deckSel && Date.now() - deckMsgT > 15000) { const nx = needs.find(q => !q.waiting && q.at); if (nx) deckSay(L.t('Nothing pressing yet. Next: %1 (%2%).', L.needWord(nx.k, nx.word), Math.min(99, Math.floor(100 * nx.v / nx.at))) + (speed === 1 ? L.t(' Time can run faster: the 1x button.') : '')); }
  else if ((T0.shown && T0.shown.length) && /^They know nothing yet|^Start here|^Ainda não sabem nada|^Comece aqui/.test(document.getElementById('dMsg').textContent)) deckSay(ripe ? L.t('Ready now: %1. Tap it, then a thing they have.', L.needWord(ripe.k, ripe.word)) : L.t('They learn only what you show them. A red card can be answered now.'));   /* the first guide is gone once they have been shown something */
  else if (!document.getElementById('dMsg').textContent) deckSay(c.mode === 'hand' ? L.t('They learn only what you show them. Tap a want, then a thing they have. A red card can be answered now.') : L.t('They work things out alone, slowly. Showing them is quicker: tap a want, then a thing.'));
  /* after a while with nothing chosen, the line names the want that can be answered now */
  else if (!deckSel && Date.now() - deckMsgT > 15000 && ripe) deckSay(L.t('Ready now: %1. Tap it, then a thing they have.', L.needWord(ripe.k, ripe.word)) + ((deckMiss[ripe.k] || 0) >= 3 ? L.t(' They keep looking at the %1.', L.have(ripe.hint, thing(ripe.hint).replace(/^an? /, ''))) : ''));
}
/* THE THINGS ROW, kept readable as things multiply: grouped as from the land, from beasts and made, those with a use still open first; a thing with
   no open row left is folded behind a small 'more' card (tap to show them greyed, tap again to fold). Which want a thing answers is never said */
const HAVE_LAB = { land: 'Land', beasts: 'Beasts', made: 'Made' };
function haveList(c) {
  const live = c.haves.filter(h => h.open > 0), spent = c.haves.filter(h => !(h.open > 0)), out = [];
  for (const g of ['land', 'beasts', 'made']) { const hs = live.filter(h => (h.group || 'land') === g); if (hs.length) out.push({ lab: g }, ...hs); }
  if (spent.length) { out.push({ more: spent.length }); if (deckMore || (deckSel && deckSel.kind === 'have' && spent.some(h => h.k === deckSel.k))) out.push(...spent.map(h => Object.assign({}, h, { spent: true }))); }
  return out;
}
function haveFill(el, c) {
  const list = haveList(c), key = o => o.lab ? '#' + o.lab : o.more !== undefined ? '+' + o.more + (deckMore ? 'o' : '') : o.k + (o.spent ? '~' : ''), keys = list.map(key).join(',');
  if (el.dataset.keys !== keys) { const had = el.dataset.keys === undefined ? null : new Set(el.dataset.keys.split(',').map(k => k.replace(/~$/, ''))); el.dataset.keys = keys;
    el.replaceChildren(...list.map(o => {
      if (o.lab) return Object.assign(document.createElement('span'), { className: 'gLab', textContent: L.t(HAVE_LAB[o.lab] || o.lab) });
      const b = document.createElement('button');
      if (o.more !== undefined) { b.className = 'card more'; b.textContent = deckMore ? L.t('less') : '+' + o.more + ' ' + L.t('more'); b.title = 'Things with nothing left to show'; b.onclick = () => { deckMore = !deckMore; deckFill(); }; return b; }
      b.className = 'card' + (o.spent ? ' spent' : '') + (had && !had.has(o.k) ? ' new' : ''); b.dataset.k = o.k; b.textContent = L.have(o.k, o.word);
      b.onclick = () => deckTap('have', b.dataset.k, b.textContent); return b; })); }
  for (const b of el.querySelectorAll('.card[data-k]')) b.classList.toggle('sel', !!(deckSel && deckSel.kind === 'have' && deckSel.k === b.dataset.k));
}
function deckTap(kind, k, word) {
  if (deckSel && deckSel.kind !== kind) { deckTry(kind === 'need' ? k : deckSel.k, kind === 'have' ? k : deckSel.k); return; }
  deckSel = deckSel && deckSel.k === k ? null : { kind, k };
  if (deckSel) deckSay(kind === 'need' ? L.t('%1. Now tap something they have.', word) : L.t('The %1. Now tap a want to put it to.', word.replace(/^an? /, '')));
  deckFill();
}
{ const b = document.getElementById('bDeck'); if (b && DECK_ON) b.onclick = () => { deckHidden = !deckHidden; try { localStorage.setItem('eden.deck', deckHidden ? 'off' : 'on'); } catch (e) { /* ignore */ } deckPlace(); resize(); deckFill(); }; }
try { if (window.viewport && window.viewport.addEventListener) window.viewport.addEventListener('segmentschange', () => { deckPlace(); resize(); }); } catch (e) { /* none */ }
try { if (navigator.devicePosture) navigator.devicePosture.addEventListener('change', () => { deckPlace(); resize(); }); } catch (e) { /* none */ }
try { matchMedia('(vertical-viewport-segments: 2)').addEventListener('change', () => { deckPlace(); resize(); }); } catch (e) { /* none */ }
setInterval(deckFill, 600);
{ const b = document.getElementById('begin'), it = document.getElementById('intro'); b.disabled = false; b.textContent = 'Begin';
  b.onclick = () => { document.body.classList.remove('intro'); it.style.opacity = 0; it.style.pointerEvents = 'none'; paused = false; setTimeout(() => { it.style.display = 'none'; it.style.opacity = ''; it.style.pointerEvents = ''; }, 300); }; }
/* a small fire beside the title, lit once the valley is ready */
{ const h = document.querySelector('#card h1'), c = document.createElement('canvas'), g = c.getContext('2d'), it = document.getElementById('intro'); c.width = A.fire[0].width; c.height = A.fire[0].height; c.style.cssText = 'width:' + c.width * 2 + 'px;height:' + c.height * 2 + 'px;image-rendering:pixelated;margin-right:10px;vertical-align:-2px'; if (h) h.prepend(c); let k = -1;
  setInterval(() => { if (it.style.display === 'none') return; const n = ((Date.now() / 170) | 0) % 2; if (n !== k) { k = n; g.clearRect(0, 0, c.width, c.height); g.drawImage(A.fire[n], 0, 0); } }, 85); }
{ const c = document.getElementById('cont'); let has = false; try { has = !!localStorage.getItem('eden.save'); } catch (e) { /* no storage */ }
  if (c && has && !loaded) { c.style.display = 'block'; c.onclick = () => { try { sessionStorage.setItem('eden.continue', '1'); } catch (e) { /* ignore */ } location.reload(); }; } }
if (loaded) { const b = document.getElementById('begin'); if (b) b.textContent = 'Carry on'; }
document.getElementById('bHelp').onclick = () => { document.body.classList.add('intro'); document.getElementById('intro').style.display = 'flex'; paused = true; };
addEventListener('resize', resize); resize();
/* a phone turned or unfolded reports its new size a moment late: measure again shortly after, and whenever the visible area changes */
{ let t1 = 0, t2 = 0; const again = () => { clearTimeout(t1); clearTimeout(t2); t1 = setTimeout(resize, 150); t2 = setTimeout(resize, 600); };
  addEventListener('resize', again); addEventListener('orientationchange', again); try { if (window.visualViewport) visualViewport.addEventListener('resize', again); } catch (e) { /* none */ } }
cam.z = clamp(dpr * 1.1, minZ(), maxZ()); { const wx = isoX(camp.x, camp.y), wy = isoY(camp.x, camp.y); cam.x = wx - cv.width / cam.z / 2; cam.y = wy - 30 - cv.height / cam.z / 2; clampCam(); }
for (const a of S.agents) if (a.alive) { const e = endOf(a); newRec(a, e.x, e.y); }
huts.length = 0; onTick();
syncCrossings(); startPaint(); paintSome(1e9); for (const p of props.values()) p.born = -1e9;   /* only the ground in view is painted before Begin; the rest as it comes into view */
/* DO THE PARTS AGREE? Every way the player meets the game is checked against the simulation it stands on: a word and a picture for every building,
   want, thing and sign; an answer in the view for everything the hand's touch or setting-down can return; a way shown for every kind of ask; and,
   on a copy of the world as it is now, that each sign over a building and each line of waiting work leads to the thing it promises. Returns the
   list of what does not agree (empty when all is well). Run it in the console: EdenGame.audit() */
function audit() { const bad = [], B = W.BUILDINGS, src = tended.toString() + dropThing.toString(), need = Object.keys(W.NEED_WORD), SIGNS = ['hungry', 'cold', 'ill', 'grief', 'afraid', 'hot'];
  for (const k in B) { if (k === 'fence') continue; if (!KIND_WORD[k]) bad.push('no word for the building ' + k); else if (L.has && !L.has(KIND_WORD[k])) bad.push('no Portuguese for "' + KIND_WORD[k] + '"');
    if (k !== 'hut' && dwellImg(k, false, false) === A.hut) bad.push('no drawing of its own for the building ' + k); if (!visionImg({ k: '', what: k })) bad.push('nothing to show in the fire for ' + k);
    if (!B[k].room && !WANT_OF_KIND[k] && !['masonsyard', 'smithy', 'limekiln', 'church'].includes(k)) bad.push('the card of a ' + k + ' offers no want of its own'); }
  for (const k of W.LADDER) if (!B[k] || !B[k].holds) bad.push('the roof ' + k + ' says nothing of how many it holds');
  for (const k in WANT_OF_KIND) { if (!B[k]) bad.push('wants are listed for ' + k + ', which is no building'); for (const n of WANT_OF_KIND[k]) if (!W.NEED_WORD[n]) bad.push('the card of a ' + k + ' names the want ' + n + ', which is not one'); }
  for (const n of WANT_OF_HOME) if (!W.NEED_WORD[n]) bad.push('the card of a home names the want ' + n + ', which is not one');
  for (const sg of SIGNS) { if (!A.bubble[sg]) bad.push('no sign drawn for ' + sg); if (!WANT_OF_SIGN[sg]) bad.push('the sign ' + sg + ' leads to no want'); else for (const n of WANT_OF_SIGN[sg]) if (!W.NEED_WORD[n]) bad.push('the sign ' + sg + ' leads to the want ' + n + ', which is not one'); }
  for (const n of need) { if (L.hasIcon && !L.hasIcon('need', n)) bad.push('no picture for the want ' + n); if (L.hasWord && !L.hasWord('need', n)) bad.push('no Portuguese for the want ' + n); if (!W.RECIPES.some(r => r.need === n)) bad.push('the want ' + n + ' has no answer in the matrix'); }
  for (const h in W.HAVES) { if (L.hasIcon && !L.hasIcon('have', h)) bad.push('no picture for the thing ' + h); if (L.hasWord && !L.hasWord('have', h)) bad.push('no Portuguese for the thing ' + h); if (!W.RECIPES.some(r => r.have === h)) bad.push('the thing ' + h + ' is used by no row of the matrix'); }
  for (const r of W.RECIPES) { if (!W.NEED_WORD[r.need]) bad.push('a row answers the want ' + r.need + ', which is not one'); if (!W.HAVES[r.have]) bad.push('a row uses the thing ' + r.have + ', which is not one'); if (L.hasWord && !L.hasWord('idea', r.k)) bad.push('no Portuguese for the idea ' + r.k); }
  for (const k in B) for (const f of ['needsIdea', 'also', 'after']) { const id = B[k][f]; if (id && !W.RECIPES.some(r => r.k === id) && !(W.S.tribe.skills[id] !== undefined)) bad.push('the building ' + k + ' wants ' + id + ', which nothing teaches'); }
  for (const p of W.PLEA_KINDS) { if (!PLEA_HOW[p.want]) bad.push('no way shown to answer the ask ' + p.k); else if (L.has && !L.has(PLEA_HOW[p.want])) bad.push('no Portuguese for how to answer the ask ' + p.k); }
  for (const k of W.TEND_KINDS) if (!src.includes("'" + k + "'")) bad.push('a touch can come to "' + k + '" and the view has no answer to it');
  for (const k of W.DROP_KINDS) if (!src.includes(k + ':') && !src.includes("'" + k + "'")) bad.push('a thing set down can come to "' + k + '" and the view has no line for it');
  /* on a copy of the world as it stands: every sign and every line of waiting work is tried, and must lead where it says */
  try { const W2 = Eden.load(W.save()), T2 = W2.S.tribes[S.watch || 0] || W2.S.tribe; W2.watch && W2.watch(S.watch || 0); refreshHints();
    for (const q of T2.sites) { if (q.upon || q.kind === 'fence') continue; const o = W2.G.site(q.id); if (!o) { bad.push('no card for the ' + q.kind + ' at ' + q.x + ',' + q.y); continue; }
/* (a house's own count of its people is brought up to date once a step, so a family that has just moved in is not in it yet: the card counts the people themselves, and the two are not compared) */
      const hint = hints.get(q.id) || '', want = !o.raised ? (o.lackWood > 1e-6 ? 'log' : o.lackStone > 1e-6 ? 'stone' : 'work') : o.next && o.nextState !== 'floor' ? 'up' : ''; if (T2 === (W2.S.tribes[S.watch || 0] || W2.S.tribe) && hint !== want) bad.push('the sign over the ' + q.kind + ' at ' + q.x + ',' + q.y + ' is "' + hint + '", its card says "' + want + '"'); }
    for (const q of T2.sites.slice()) { if (q.upon || q.kind === 'fence' || q.lifted) continue; const o = W2.G.site(q.id); if (!o) continue; const atFire = Math.max(Math.abs(q.x - T2.x), Math.abs(q.y - T2.y)) <= 1;
      if (!o.raised) { const r = W2.G.tend(q.x, q.y), ok = r && (o.lackWood > 1e-6 || o.lackStone > 1e-6 ? /^(wants|cleared)$/ : /^(build|stage|raised|cleared)$/).test(r.k); if (!ok) bad.push('a touch on the ' + q.kind + ' going up at ' + q.x + ',' + q.y + ' gave ' + (r ? r.k : 'nothing')); }
      else { const r = W2.G.tend(q.x, q.y); if (!r || (r.k !== 'site' && !(atFire && r.k === 'fire'))) bad.push('a touch on the standing ' + q.kind + ' at ' + q.x + ',' + q.y + ' gave ' + (r ? r.k : 'nothing') + ', not its card');
        if (o.next && o.nextState !== 'floor' && !atFire && !(T2.pleas || []).some(p => p.want === 'wood' && p.home === q.id)) { const k0 = q.kind, d = W2.G.drop({ k: 'pile', kind: 'wood', amt: 1 }, q.x, q.y); if (d !== 'rebuild' || q.kind !== o.next) bad.push('logs at the door of the ' + k0 + ' at ' + q.x + ',' + q.y + ' gave "' + d + '" and a ' + q.kind + ', where its card promised a ' + o.next); } } }
    if (fireChores) { const W3 = Eden.load(W.save()); for (const c of fireChores()) { let r = null; if (c.k === 'milk' || c.k === 'drive') { const b = W3.S.agents.find(a => a.alive && a.x === c.x && a.y === c.y && !a.d.people && (c.k === 'milk' ? a.tame && a.sp === 'cow' : !!a.d.eats.meat)); r = b ? W3.G.tend(0, 0, b.id) : null; } else if (c.k === 'bridge') { r = { k: W3.G.drop({ k: 'pile', kind: 'wood', amt: 1 }, c.x, c.y) }; } else r = W3.G.tend(c.x, c.y);
        const want = { build: /^(wants|build|stage|raised|cleared)$/, bridge: /^(laid|bridged)$/, reap: /^reap$/, pick: /^pick$/, milk: /^milk$/, drive: /^shoo$/, douse: /^doused$/ }[c.k]; if (!r || !want.test(r.k)) bad.push('the waiting work "' + c.k + '" at ' + c.x + ',' + c.y + ' gave ' + (r ? r.k : 'nothing') + ' when tried'); } }
    for (const p of W.G.pleas()) { if (!S.byId.get(p.who)) bad.push('an ask by nobody'); if (!(p.x >= 0 && p.y >= 0 && p.x < N && p.y < N)) bad.push('the ask of ' + p.name + ' points nowhere'); }
  } catch (e) { bad.push('the check on a copy of the world threw: ' + (e && e.message)); }
  return bad; }
window.EdenGame = { audit, still: () => { glide = null; }, W, cam, actors, props, huts, isoX, isoY, lookOf, drawFace, setTool: t => {
    tool = t;
  }, start: () => {
    document.body.classList.remove('intro');
    document.getElementById('intro').style.display = 'none';
    paused = false;
  }, setSpeed: s => {
    speed = s; speedLabel();
  }, clampCam, sync: onTick, A, get tickFrac() {
    return tickFrac;
  }, set tickFrac(v) {
    tickFrac = v;
  }, parts, flies, scar, bSc, colorAt, repaintCells, chunks, drift: () => { const o = JSON.parse(JSON.stringify(drift)); for (const k in drift) drift[k] = { n: 0, far: 0, max: 0, ex: '' }; return o; }, paintCounts: () => ({ repaints: chunkRepaints, skips: chunkSkips }),
  groundBytes: () => chunks.reduce((t, c) => t + (c.cv ? CW * CHT * 4 : 0), 0) + fadePool.length * CW * CHT * 4 + CW * CHT * 4 + 10 * CB * CB * 4 + 2 * NT * NT + 4 * 4 * N * N,
  /* the ground as the chunks hold it, laid into one world-sized picture, and how many pixels differ from colorAt (a test) */
  groundCheck() { paint = null; startPaint(); paintSome(1e9, true); const c = mkC(WW, WH), x = c.getContext('2d'); for (const ch of chunks) if (ch.cv) x.drawImage(ch.cv, ch.ox, ch.oy); const d = new Uint32Array(x.getImageData(0, 0, WW, WH).data.buffer); let bad = 0, ex = ''; for (let py = 0; py < WH; py += 3) for (let pxx = 0; pxx < WW; pxx += 3) { const ck = chunkOfPixel(pxx, py); if (ck >= 0 && cbFor !== chunks[ck]) chunkFields(chunks[ck]); const want = colorAt(pxx, py) >>> 0, got = d[py * WW + pxx] >>> 0; if (want !== got && !(want === 0 && (got >>> 24) === 0)) { bad++; if (!ex) ex = pxx + ',' + py + ' want ' + want.toString(16) + ' got ' + got.toString(16); } } return { bad, ex }; } };
requestAnimationFrame(t => { now = t; frame(t); });
})();
