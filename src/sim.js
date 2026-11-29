// Eden: a small valley run by causes, not by outcomes.
//
// There is one outside driver: how high the sun stands over the year. Everything else follows.
//   sun height + local warmth      -> temperature of each piece of ground
//   clouds + temperature           -> rain or snow
//   snow + warmth                  -> meltwater -> wet soil and a rising river -> flood
//   warmth + soil water            -> plants grow, fruit sets, crops ripen
//   body size + what it eats       -> who can eat whom, who hides, who fears whom
// No rule below reads "winter", "summer" or the name of an animal.
(function (root) {

// ---- Living things are rows of traits. A new animal is a new row and nothing else.
// mass: adult body size.  eats: what it can digest.  social: alone | herd | pack | tribe.
// comfort: coldest air (deg C) it shrugs off.  chill: extra hunger per degree below that.
// warmBreed: air must be this warm before young are born.  lateLight: once the days are shortening, no more young
// are born when the sun stands lower than this (2 = only while days lengthen, 0 = any time).  home: the kind of shelter it keeps (burrow, den); it hides and warms itself there.
// sleepsBelow: sleeps through air colder than this.  territory: how much room one family needs.
const SPECIES = {
  rabbit: { mass: 0.6, eats: { grass: 1 }, social: 'alone', home: 'burrow',
    metab: 4.5, bite: 13, speed: 1, sense: 3, mature: 0.5, breedE: 0.84, litter: [2, 3], interval: 0.45, warmBreed: -4.5, lateLight: 0.86,
    life: 3.5, comfort: 0.5, chill: 0.108, wanders: true, start: 40 },
  deer: { mass: 4.5, eats: { grass: 1, browse: 0.6, fruit: 0.5 }, social: 'herd',
    metab: 2.2, bite: 5, speed: 1, sense: 4, mature: 1.5, breedE: 0.8, litter: [1, 1], interval: 0.8, warmBreed: -3, lateLight: 2,
    life: 11, comfort: -2, chill: 0.077, wanders: true, start: 22 },
  cow: { mass: 7, eats: { grass: 1, browse: 0.2 }, social: 'herd', crop: 0.1,
    metab: 1.3, bite: 6, speed: 1, sense: 4, mature: 2, breedE: 0.8, litter: [1, 1], interval: 1.0, warmBreed: -3, lateLight: 2,
    life: 18, comfort: -6, chill: 0.05, wanders: true, start: 10 },   /* cattle: slow, hardy, and they get more out of grass than a deer does */
  wolf: { mass: 6, eats: { meat: 1 }, social: 'pack', territory: 14, home: 'den',
    metab: 1.05, speed: 2, sense: 7, mature: 1.6, breedE: 0.85, litter: [2, 4], interval: 0.8, warmBreed: -5, lateLight: 2,
    life: 9, comfort: -4.7, chill: 0.062, wanders: true, start: 8 },
  human: { mass: 9, eats: { meat: 1, fish: 1, fruit: 1, seed: 1 }, social: 'tribe', people: true,
    metab: 2.2, speed: 1, sense: 6, mature: 8, breedE: 0.7, litter: [1, 1], interval: 3.0, warmBreed: -99, lateLight: 0,
    life: 52, comfort: 5.7, chill: 0.108, start: 2 }
};
// What people can do. Each skill is a small module; later eras add entries here.
const SKILLS = {
  gather: { known: true }, hunt: { known: true }, fish: { known: true }, tent: { known: true }, store: { known: true },
  hut: { known: false, learn: 'a winter spent under hides' }, house: { known: false, learn: 'a camp of huts, grown large' }, well: { known: false, learn: 'two roofs and many mouths' },
  fire: { known: false, learn: 'sees a tree burn' }, farm: { known: false, learn: 'sees plants made to grow beside the camp' },
  herd: { known: false, learn: 'a young animal caught alive' }, wheel: { known: false, learn: 'a tame beast and a made road' }
};

// Things people may work out for themselves. Why and when is not written here: see IDEAS inside create(), where each is tied
// to a want that has actually been felt and to the means lying at hand.
const TECHS = { midden: 1, bridge: 1, pottery: 1, palisade: 1, plough: 1, granary: 1, irrigation: 1, tools: 1, medicine: 1, masonry: 1, writing: 1, concrete: 1 };
const JOBS = { farmer: 'gather', hunter: 'hunt', fisher: 'fish', gatherer: 'gather', builder: 'build', woodcutter: 'build', mason: 'build', herder: 'gather', guard: 'hunt', smith: 'build', potter: 'build', wright: 'build', healer: 'gather', scribe: 'gather', elder: 'gather', dairymaid: 'gather' };
/* F6: every trade is work in a place: on the land, at the water, on the building plots, or in a building (named by its kind) */
const TRADE_JOBS = new Set(['smith', 'potter', 'wright', 'scribe', 'healer', 'builder', 'mason', 'herder']);
const JOB_PLACE = { farmer: 'the fields', hunter: 'the wild', fisher: 'the water', gatherer: 'the wild', builder: 'the plots', woodcutter: 'the woods', mason: 'the quarry', guard: 'the camp', herder: 'pen', smith: 'smithy', potter: 'kiln', wright: 'workshop', healer: 'healerhouse', scribe: 'tallyhouse', elder: 'hall', dairymaid: 'dairy' };
function create(seed, opt) {
  opt = opt || {};
  const SP = opt.species || SPECIES, HUMAN = Object.values(SP).find(d => d.people) || SPECIES.human;
  const N = opt.size || 40, TPY = 24;
  /* Two clocks (owner's choice, 2026-11-25): a tick is the same stretch of a life as ever (TPY ticks make a year of growing up,
     eating, working), but the sun goes round more slowly: one turn of the seasons takes YK times as many ticks. CAL is the
     ticks in one turn of the seasons at its slowest. S.t counts life-years; S.cal counts turns of the seasons (the year shown).
     The warm months are drawn out most: at midsummer the sun moves YK times slower than before, in deep winter WK times
     (opt.winterK, default 1: a winter as long as it always was). In between it goes by the height of the sun. */
  const SNARE_R = 12, SNARE_P = opt.snareP !== undefined ? opt.snareP : 0.05;   /* a line of snares within a short walk of the door, each beast in reach caught one morning in twenty */
  const CROWD = opt.crowdK !== undefined ? opt.crowdK : 1;   /* grass on a mother's ground for each unit of grazing need, at the least, before she bears young */
  const YK = Math.max(1, opt.yearK || 1), WK = Math.max(1, Math.min(YK, opt.winterK || 1)), CAL = TPY * YK;
  const stretchAt = ph => WK + (YK - WK) * (0.5 - 0.5 * Math.cos(2 * Math.PI * (ph - 0.08)));
  const QUARTER = c => Math.floor(((c % 1) + 1) % 1 * 4);
  let rs = (seed || 1) | 0;
  const rnd = () => { rs = (Math.imul(rs, 1103515245) + 12345) & 0x7fffffff; return rs / 0x7fffffff; };
  const R = (a, b) => a + rnd() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v, I = (x, y) => y * N + x;
  const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const F = () => new Float32Array(N * N);
  // the ground
  const water = new Uint8Array(N * N), fert = F(), bank = F(), cells = [];
  // what lies on it and in it
  const soil = F(), snow = F(), heat = F(), burn = F(), flood = new Uint8Array(N * N);
  const grass = F(), tree = F(), fruit = F(), fish = F(), warmSum = F(), field = new Uint8Array(N * N), crop = new Uint8Array(N * N);   /* crop: what a field is sown with, 0 grain, 1 greens */

  // The kind of country. Same rules everywhere; only the lie of the land differs: how much water, how much wood, how much stone, how cold.
  const LANDS = {
    /* shape: how the height is made (see below); riverA: how many tiles must drain through a tile for a stream to run there;
       lake: how deep a hollow must be, in levels, to hold a lake */
    valley:   { shape: 'trough', riverA: 70,  lake: 0.4, treeAt: 0.56, rockAt: 0.82, warm: 0,  fert: 0 },
    plains:   { shape: 'low',    riverA: 120, lake: 0.3, treeAt: 0.72, rockAt: 0.9,  warm: 1,  fert: 0.08 },
    forest:   { shape: 'rolling', riverA: 80, lake: 0.6, treeAt: 0.42, rockAt: 0.86, warm: 0,  fert: 0.05 },
    lakeland: { shape: 'basins', riverA: 70,  lake: 0.2, treeAt: 0.58, rockAt: 0.86, warm: 0,  fert: 0 },
    highland: { shape: 'high',   riverA: 90,  lake: 0.9,  treeAt: 0.6,  rockAt: 0.56, warm: -3, fert: -0.12 },
    /* a wide country that holds all of the above at once: low plains, wooded hills, basins and a mountain range. Where it is wooded, stony or
       poor varies from place to place (vary: true), and it grows colder with height */
    wide:     { shape: 'wide',   riverA: 110, lake: 0.35, treeAt: 0.58, rockAt: 0.86, warm: 0, fert: 0, vary: true }
  };
  const TREE_LINE = 7;
  const LAPSE = LANDS[opt.land] && LANDS[opt.land].vary ? 0.9 : 0;
  /* how much country there is, against the 40 x 40 the animal numbers were first set for: what counts as 'nearly gone' and
     how many wander in together scale with it (D5) */
  const AREA = (opt.size || 40) * (opt.size || 40) / 1600;
  /* D5 tuning (wander-in): a plant eater counts as nearly gone below 8 per 40x40 of land and then comes back in 60% of
     years; wolves come in 80% of years while prey per wolf is plentiful. Groups that wander in grow with the square root of AREA. */   /* levels above which it grows too cold for woods to close */
  const landKind = LANDS[opt.land] ? opt.land : 'valley', LAND = LANDS[landKind], rock = F();
  const noise = (x, y, s) => {
    const h = (a, b) => {
      let n = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(s, 982451653)) | 0;
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      n ^= n >>> 16;
      return (n >>> 0) / 4294967296;
    };
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return h(xi, yi) + (h(xi + 1, yi) - h(xi, yi)) * u + (h(xi, yi + 1) - h(xi, yi)) * v + (h(xi, yi) - h(xi + 1, yi) - h(xi, yi + 1) + h(xi + 1, yi + 1)) * u * v;
  };
  const sd = (seed || 1) * 7 + 3;
  // ---- the lie of the land. height is in levels (0 to about 8): neighbours one whole level apart are joined by a bank
  // that can be walked; two or more apart they meet at a cliff. It is made from noise at fixed wavelengths in tiles (48, 16
  // and 6), so a valley looks the same whatever the size of the map, shaped by the kind of country.
  const height = F(), flowTo = new Int32Array(N * N).fill(-1), accum = F(), filled = F();
  { const nz = (x, y, w, k) => noise(x / w, y / w, sd + k);
    /* every wide country has its lowland and its range: the big shape is stretched to run the whole way from one to the other */
    let bLo = 1, bHi = 0; if (LAND.shape === 'wide') for (let y = 0; y < N; y += 2) for (let x = 0; x < N; x += 2) { const b = nz(x, y, 120, 71) * 0.7 + nz(x, y, 60, 73) * 0.3; if (b < bLo) bLo = b; if (b > bHi) bHi = b; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let h = 3.0 * nz(x, y, 48, 31) + 1.5 * nz(x, y, 16, 37) + 0.6 * nz(x, y, 6, 41);
      if (LAND.shape === 'trough') { const cx = N / 2 + 9 * Math.sin(y / 15 + sd), p = nz(x, y, 12, 67); h = h * 0.7 + Math.min(Math.abs(x - cx), 18) * 0.2 + (p > 0.62 ? 2 : 0); }   /* a few rocky knolls */
      else if (LAND.shape === 'wide') { /* the big shape first: lowland, then hills, then a range; the smaller shapes ride on it, rougher the higher */
        const big = (nz(x, y, 120, 71) * 0.7 + nz(x, y, 60, 73) * 0.3 - bLo) / Math.max(0.05, bHi - bLo), up = Math.max(0, big - 0.42) / 0.58, rough = 0.75 + 1.1 * up;
        h = 0.6 + 11 * Math.pow(up, 1.5) + rough * (1.6 * nz(x, y, 28, 31) + 1.0 * nz(x, y, 12, 37) + 0.5 * nz(x, y, 6, 41)) + 1.6 * Math.max(0, 0.5 - big) * nz(x, y, 9, 53); }
      else if (LAND.shape === 'low') h = h * 0.5 + 0.5;
      else if (LAND.shape === 'basins') h = h * 0.7 + 2.2 * nz(x, y, 9, 53);
      else if (LAND.shape === 'high') { h = h * 1.5 + 1.5 + 2.4 * Math.abs(nz(x, y, 14, 59) - 0.5); const p = nz(x, y, 20, 61); h += p > 0.56 ? 2.5 : p > 0.52 ? (p - 0.52) * 62 : 0; }   /* plateaus with steep edges */
      height[I(x, y)] = Math.max(0, h);
    }
  }
  // ---- water by flow, not placement. Every tile drains to its lowest way out; hollows fill to the point where they spill
  // (priority-flood from the edge of the map, which is where all water leaves). Where the fill stands above the ground there
  // is a lake; where enough land drains through a tile, a stream, wider the more drains through it.
  const flowOrder = [];
  { const heap = [], key = filled, done = new Uint8Array(N * N);
    const push = i => { heap.push(i); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (key[heap[p]] <= key[i]) break; heap[k] = heap[p]; k = p; } heap[k] = i; };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; const km = () => (m === k ? key[last] : key[heap[m]]); if (l < heap.length && key[heap[l]] < km()) m = l; if (r < heap.length && key[heap[r]] < km()) m = r; if (m === k) break; heap[k] = heap[m]; k = m; } heap[k] = last; } return top; };
    for (let i = 0; i < N * N; i++) { const x = i % N, y = (i / N) | 0; if (x === 0 || y === 0 || x === N - 1 || y === N - 1) { filled[i] = height[i]; done[i] = 1; push(i); } }
    while (heap.length) {
      const c = pop(), x = c % N; flowOrder.push(c);
      for (const n of [x > 0 ? c - 1 : -1, x < N - 1 ? c + 1 : -1, c - N, c + N]) { if (n < 0 || n >= N * N || done[n]) continue; done[n] = 1; filled[n] = Math.max(height[n], filled[c] + 1e-4); flowTo[n] = c; push(n); }
    }
    for (let k = flowOrder.length - 1; k >= 0; k--) { const i = flowOrder[k]; accum[i] += 1; if (flowTo[i] >= 0) accum[flowTo[i]] += accum[i]; }
    for (let i = 0; i < N * N; i++) if (filled[i] - height[i] > LAND.lake || accum[i] >= LAND.riverA) water[i] = 1;
    /* a big stream spreads: its lowest side-neighbour is under water too */
    for (let i = 0; i < N * N; i++) if (water[i] && accum[i] >= LAND.riverA * 12) { const x = i % N; let b = -1, bh = 1e9; for (const n of [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N]) if (n >= 0 && n < N * N && !water[n] && height[n] < bh) { bh = height[n]; b = n; } if (b >= 0) water[b] = 2; }
    for (let i = 0; i < N * N; i++) if (water[i] === 2) water[i] = 1;
  }
  // ---- a way through: on any one piece of dry land, every tile can be reached by banks of one level, never only by
  // climbing a cliff. Where a cliff cuts the land in two, the lowest place on it is cut down to a bank (a fixed fix-up).
  { const L = i => Math.floor(height[i]), comp = new Int32Array(N * N);
    for (let round = 0; round < 400; round++) {
      comp.fill(-1); let nc = 0; const sizes = [];
      for (let i = 0; i < N * N; i++) { if (water[i] || comp[i] >= 0) continue; const st = [i]; comp[i] = nc; let sz = 0;
        while (st.length) { const c = st.pop(), x = c % N; sz++; for (const n of [x > 0 ? c - 1 : -1, x < N - 1 ? c + 1 : -1, c - N, c + N]) if (n >= 0 && n < N * N && !water[n] && comp[n] < 0 && Math.abs(L(n) - L(c)) <= 1) { comp[n] = nc; st.push(n); } }
        sizes.push(sz); nc++; }
      /* the smallest piece cut off by a cliff from a neighbour on the same dry land gets its lowest crossing cut down */
      let best = null, bd = 1e9;
      for (let c = 0; c < N * N; c++) { if (water[c]) continue; const x = c % N; for (const n of [x < N - 1 ? c + 1 : -1, c + N]) { if (n < 0 || n >= N * N || water[n] || comp[n] === comp[c]) continue; const d = Math.abs(L(n) - L(c)) * 1000 + Math.min(sizes[comp[c]], sizes[comp[n]]); if (d < bd) { bd = d; best = [c, n]; } } }
      if (!best) break;
      const [a, b] = best, hi = L(a) > L(b) ? a : b, lo = hi === a ? b : a; height[hi] = L(lo) + 1.5;
    }
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = I(x, y);
    /* steep and high ground shows bare stone; above the tree line it is too cold for woods */
    let slope = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < N && ny < N) slope = Math.max(slope, Math.abs(height[I(nx, ny)] - height[i])); }
    /* in a wide country the woods, the stone and the goodness of the soil differ from region to region */
    const wet = LAND.vary ? noise(x / 70, y / 70, sd + 81) : 0.5, hi = LAND.vary ? clamp((height[i] - 3) / 5, 0, 1) : 0;
    const L_rock = LAND.rockAt - (LAND.vary ? 0.3 * hi : 0), L_tree = LAND.treeAt - (LAND.vary ? 0.5 * (wet - 0.5) : 0), L_fert = LAND.fert + (LAND.vary ? 0.25 * (wet - 0.5) - 0.15 * hi : 0);
    const rn = noise(x / 5, y / 5, sd + 21), rockAt = L_rock - 0.3 * Math.max(0, slope - 0.5) - 0.05 * Math.max(0, height[i] - 6); rock[i] = !water[i] && rn > rockAt ? clamp((rn - rockAt) * 5, 0.2, 1) : 0;   // bare stone showing through
    fert[i] = clamp((0.45 + 0.75 * noise(x / 7, y / 7, sd) + L_fert) * (1 - 0.45 * rock[i]), 0.25, 1);
    const tn = noise(x / 6, y / 6, sd + 9);
    const treeAt = L_tree + 0.2 * Math.max(0, height[i] - TREE_LINE);
    tree[i] = water[i] || rock[i] > 0.5 ? 0 : tn > treeAt ? clamp((tn - treeAt + 0.06) * 3, 0, 0.95) : 0;
    grass[i] = water[i] ? 0 : 0.5 * fert[i]; fish[i] = water[i] ? 1 : 0; cells.push([]);
  }
  // how close each piece of ground lies to open water: it decides seepage and what floods first
  for (let i = 0; i < N * N; i++) {
    const x = i % N, y = (i / N) | 0; let d = 9;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      if (water[I(nx, ny)]) d = Math.min(d, Math.hypot(dx, dy));
    }
    bank[i] = clamp(1 - d / 5, 0, 1); soil[i] = 0.45 + 0.55 * bank[i];
  }
  /* HERBS. Four plants, each growing only on the ground it likes, so what grows within reach of a camp depends on where the camp is:
       meadowsweet in wet ground by water (eases fever), yarrow in dry open grass (stops bleeding at a birth), gentian on open heights (strengthens a
       sick child), wild garlic in the shade of woods (keeps the gut clean, so fewer fall ill). Where each stands is fixed when the land is made */
  const HERBS = [null, { k: 'meadowsweet', use: 'fever', says: 'meadowsweet for a fever' }, { k: 'yarrow', use: 'birth', says: 'yarrow for bleeding at a birth' }, { k: 'gentian', use: 'child', says: 'gentian root for a sick child' }, { k: 'garlic', use: 'gut', says: 'wild garlic against a foul gut' }];
  const herb = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) { if (water[i] || rock[i] > 0.15) continue; const h = ((Math.imul(i + 131 * sd, 2654435761) >>> 8) & 1023) / 1024;
    herb[i] = bank[i] > 0.35 && height[i] < 4 && h < 0.10 ? 1 : tree[i] < 0.15 && bank[i] < 0.25 && fert[i] < 0.8 && height[i] < 4.5 && h >= 0.10 && h < 0.17 ? 2 : height[i] >= 5 && tree[i] < 0.3 && h < 0.12 ? 3 : tree[i] > 0.45 && h < 0.10 ? 4 : 0; }

  // Water divides the land. Dry ground that can be walked to without wetting a foot is one mass. Where a river is narrow
  // enough to wade, the two banks face each other at a ford; a ford can only be waded while the river runs low, and only a
  // bridge, built because too many days went into wading, makes it a walk. Fish are caught from the bank, not from the
  // middle of a lake.
  const FORD_W = 4, FORD_MAX = 1.4, mass = new Int32Array(N * N).fill(-1); let fords = [], massSize = [];
  function findMasses() {
    mass.fill(-1); let n = 0; const st = []; massSize = [];
    for (let i = 0; i < N * N; i++) {
      if (water[i] || mass[i] >= 0) continue; mass[i] = n; st.push(i);
      let size = 0;
      while (st.length) { const j = st.pop(), x = j % N; size++; for (const k of [x > 0 ? j - 1 : -1, x < N - 1 ? j + 1 : -1, j - N, j + N]) if (k >= 0 && k < N * N && !water[k] && mass[k] < 0) { mass[k] = n; st.push(k); } }
      massSize.push(size); n++;
    }
    fords = [];
    for (const horiz of [true, false]) for (let a = 0; a < N; a++) {
      let b = 0;
      while (b < N) {
        if (!water[horiz ? I(b, a) : I(a, b)]) { b++; continue; }
        let e = b; while (e < N && water[horiz ? I(e, a) : I(a, e)]) e++;
        if (b > 0 && e < N && e - b <= FORD_W && a % 2 === 0) {   /* every other row is enough: neighbouring fords are near the same */
          const ax = horiz ? b - 1 : a, ay = horiz ? a : b - 1, bx = horiz ? e : a, by = horiz ? a : e, ma = mass[I(ax, ay)], mb = mass[I(bx, by)];
          /* a narrow place between two banks of the same ground (a river bend, an inlet) is kept too: the walk round may be long, and a bridge there is a short cut */
          if (ma >= 0 && mb >= 0) { const tiles = []; for (let k = b; k < e; k++) tiles.push(horiz ? I(k, a) : I(a, k)); fords.push({ key: ax + ',' + ay, ax, ay, bx, by, w: e - b, ma, mb, horiz, tiles, same: ma === mb }); }
        }
        b = e;
      }
    }
  }
  findMasses();
  // the mass a tile is reached from: its own, or for water, the bank it is fished from (the door's own bank if it has one)
  const reachMass = (x, y, m0) => {
    const j = I(x, y); if (!water[j]) return mass[j]; let other = -2;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const m = mass[I(nx, ny)]; if (m === m0) return m0; if (m >= 0) other = m; }
    return other;
  };
  // Households. A roof and the people under it are one unit: what they bring home goes into their own larder, they eat from
  // it, they feel their own cold and their own hunger, and the ground they sow is theirs. What is held in common (the store
  // by the fire) is only what households have put there because they had more than they could use, and what those without
  // a roof of their own live from.
  /* where a person lives: looked up through an index of the sites by id, checked on every hit against the list itself,
     and rebuilt whenever the list has changed under it (so it gives exactly what a search of the list would) */
  let hsArr = null; const hsAt = new Map();
  const hsBuild = arr => { hsArr = arr; hsAt.clear(); for (let k = arr.length - 1; k >= 0; k--) hsAt.set(arr[k].id, k); };
  const homeSite = a => { if (!a.house) return null; const arr = S.tribe.sites; if (arr !== hsArr) hsBuild(arr);
    let k = hsAt.get(a.house); if (k !== undefined && arr[k] && arr[k].id === a.house) return arr[k];
    hsBuild(arr); k = hsAt.get(a.house); return k !== undefined ? arr[k] : null; };
  /* F2. Goods. Food is of four kinds, each keeping for as long as it does (the share of it lost in a year, before any pot or
     granary); a larder or the common store holds its total as before, and beside it how much of each kind (mix). Food is
     marked with its kind where it comes in; what is taken out without a kind (eaten, given) comes out of every kind alike.
     The rest of the goods are kept where they always were: timber and stone in the settlement's piles, firewood at each
     hearth, tools as know-how (F4 makes them things). */
  const GOODS = {
    grain: { food: true, spoil: 0.12, says: 'grain' }, meat: { food: true, spoil: 0.6, says: 'meat' },
    fish: { food: true, spoil: 0.7, says: 'fish' }, fruit: { food: true, spoil: 0.4, says: 'fruit and roots' }, veg: { food: true, spoil: 0.3, says: 'greens and beans' }, milk: { food: true, spoil: 3.0, says: 'milk' }, cheese: { food: true, spoil: 0.1, says: 'cheese' },
    timber: { food: false, spoil: 0 }, stone: { food: false, spoil: 0 }, firewood: { food: false, spoil: 0 }, tools: { food: false, spoil: 0 }
  };
  const FOODS = ['grain', 'meat', 'fish', 'fruit', 'veg', 'milk', 'cheese'];
  /* the mix of what a holder (a household's site, field 'larder', or the settlement, field 'store') has, scaled to its total now */
  function mixOf(o, f) { const tot = Math.max(0, o[f] || 0); let m = o.mix; if (!m) m = o.mix = {}; for (const g of FOODS) if (!(m[g] >= 0)) m[g] = 0;   /* a kind added since (greens) starts at nothing */
    let sum = 0; for (const g of FOODS) sum += m[g]; if (tot <= 1e-9) { for (const g of FOODS) m[g] = 0; return m; }
    if (sum <= 1e-9) { m.fruit = tot; return m; }   /* food of no known kind (an old save, the first store) counts as gathered */
    const k = tot / sum; if (Math.abs(k - 1) > 1e-12) for (const g of FOODS) m[g] *= k; return m; }
  function addFood(o, f, kind, amt) { if (!(amt > 0)) return; const m = mixOf(o, f); o[f] = (o[f] || 0) + amt; m[kind] += amt; { const F = S.tribe.foodIn || (S.tribe.foodIn = {}); F[kind] = (F[kind] || 0) + amt; } }   /* every bit of food that comes in, by kind, for the year's tally */
  /* food moved from one holder to another goes as it is mixed */
  function moveFood(a, fa, b, fb, amt) { if (!(amt > 0)) return; const ma = mixOf(a, fa), mb = mixOf(b, fb), tot = Math.max(1e-9, a[fa]), k = Math.min(1, amt / tot);
    for (const g of FOODS) { const x = ma[g] * k; ma[g] -= x; mb[g] += x; } a[fa] -= amt; b[fb] = (b[fb] || 0) + amt; }
  const bring = (a, amt, kind) => { const h = homeSite(a); if (h) addFood(h, 'larder', kind || 'fruit', amt); else addFood(S.tribe, 'store', kind || 'fruit', amt); };
  const allFood = () => { let f = S.tribe.store; for (const q of S.tribe.sites) f += q.larder || 0; return f; };
  const owner = new Int32Array(N * N);
  // Quarries leave holes. rock is the stone still in the ground (about STONE_PER_TILE stone at 1); pit is how deep it has
  // been dug (0 to 1). A pit is neither a lot nor a field.
  const pit = new Float32Array(N * N), STONE_PER_TILE = 50;
  // Felling. A stand once begun is worked until it is down: cut marks it, and wood is taken from a begun stand before a new
  // one is started. What is left once a stand is nearly gone is cleared, so felling opens the ground.
  const REACH_W = 30;
  const BAND_REACH = opt.bandReach !== undefined ? opt.bandReach : 90;   /* fires further apart than this do not meet */
  const HEALER_REACH = 10;
  const IDEA_P = opt.ideaP !== undefined ? opt.ideaP : 0.1;   /* one mind's yearly chance of working out a thing whose want and means are there */
  const HERB_TRY = opt.herbTry !== undefined ? opt.herbTry : 0.02;   /* the chance that a grown person at home tries a herb growing near when there is sickness under the roof */
  const LOD = opt.lod !== undefined ? opt.lod : N > 128 ? 4 : 1, FAR = 40;
  const ASK_WAIT = 12;   /* steps the asker waits for an answer: three days */
  /* test lever: demog 'old' is the demography before sickness (no fever, no deaths at birth, children borne to 42 every 2.4 years), kept so that checks of what only a large place does can still reach one in a few decades */
  const OLD_DEMOG = opt.demog === 'old', FERTILE_TO = OLD_DEMOG ? 42 : 30, BIRTH_GAP = OLD_DEMOG ? 2.4 / 3.0 : 1; if (OLD_DEMOG) { opt.noSick = true; if (opt.sureIdeas === undefined) opt.sureIdeas = true; }
  const SICK_WILD = opt.sickWild !== undefined ? opt.sickWild : 8;
  const SICK_K = opt.sickK !== undefined ? opt.sickK : 0.0032, BIRTH_LOSS = opt.birthLoss !== undefined ? opt.birthLoss : 0.08, BIRTH_DEATH = 0.012;
  const cut = new Uint8Array(N * N), CHOP = 0.3, WOOD_PER_STAND = 4, FUEL_PER_WOOD = 4;   /* a full stand of trees on a tile is 4 timber, enough for two thirds of a house; a timber split for the hearth is 4 days' fires (planned on purpose) */
  const fellPace = a => 1 + (a.job === 'woodcutter' ? 0.5 : 0) + (hasTool(a) ? 0.3 : (S.tribe.skills.flake ? 0.15 : 0));   /* skill and an axe fell faster; a tree holds what it holds */   /* how much of a stand one day's felling takes (the owner asked for felling to clear ground sooner) */
  function fell(j, amt) { const t = Math.min(tree[j], amt); tree[j] -= t; cut[j] = 1; if (tree[j] < 0.08) { tree[j] = 0; cut[j] = 0; S.stumps.push(j); if (S.stumps.length > 160) S.stumps.shift(); } return t; }   /* a felled stand leaves a stump */
  /* where the next wood comes from: a begun stand in reach, else the nearest new one big enough to be worth starting */
  // Piles: what lies on the ground ready to be taken (meat from a body, logs, loose stone). People take from a pile in reach
  // before they hunt, fell or quarry for the same thing; meat rots and logs burn.
  function dropPile(x, y, kind, amt) { if (amt <= 0.01) return; const p = S.piles.find(q => q.x === x && q.y === y && q.kind === kind); if (p) p.amt += amt; else S.piles.push({ x, y, kind, amt }); }
  function pileFor(x, y, kind, a) {
    let best = null, bd = reachOf(a) * 2 + 0.01;
    for (const p of S.piles) { if (p.kind !== kind || p.amt <= 0.05) continue; const d = wayDist(x, y, p.x, p.y).d; if (d < bd) { bd = d; best = p; } }
    return best ? { p: best, d: bd } : null;
  }
  function takePile(pl, max) { const t = Math.min(pl.p.amt, max); pl.p.amt -= t; if (pl.p.amt <= 0.05) S.piles.splice(S.piles.indexOf(pl.p), 1); return t; }
  /* how far a person looks for standing timber is its own habit, apart from how far they look for food: it grows each time no
     tree is found within it and eases back when one is, up to what can be walked out and back with a load in a day */
  function standFor(x, y, a, minNew) { if (a.reachW === undefined) a.reachW = WALK * 2; const r = a.reachW; let j = nearestWay(x, y, q => cut[q] && tree[q] > 0, 0, r); if (S.tribe.counsel && S.tribe.counsel.spare) minNew = Math.max(minNew, 0.6);   /* counselled to leave the young trees standing */ if (j < 0) j = nearestWay(x, y, q => tree[q] >= minNew, 1.5, r);
    if (j < 0) { a.reachW = Math.min(REACH_W, r * 1.25 + 1);
      /* timber standing near as the crow flies but out of reach on foot, over the water or round a bend of it: the want of a way across is felt at the narrow place */
      if (S.tickNo % 4 === 0) { let t = -1; for (let q = 1; q <= r && t < 0; q++) for (let dy = -q; dy <= q && t < 0; dy++) for (let dx = -q; dx <= q; dx += (dy === -q || dy === q) ? 1 : 2 * q) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; if (tree[I(nx, ny)] >= minNew) { t = I(nx, ny); break; } }
        if (t >= 0) { const tx = t % N, ty = (t / N) | 0, w = wayDist(x, y, tx, ty); if (!isFinite(w.d)) { const wh = wayDist(x, y, tx, ty, true); if (wh.ford) wishCross(wh.ford, 1); } else { const f = shortcut(x, y, tx, ty, w.d); if (f) wishCross(f, (w.d - f.via) / 8); } } } }
    else a.reachW = Math.max(WALK * 2, r * 0.98); return j; }
  // What the settlement knows of the land: every tile one of its people has stood within sight of (less far under trees).
  // It is only a record of what was seen. Nothing in the simulation reads it to decide anything.
  const known = new Uint8Array(N * N), SIGHT = 5, SIGHT_WOOD = 3;
  const seenFrom = new Map();   /* where each one last looked from: looking again from the same spot adds nothing */
  function see(a) {
    const r = tree[I(a.x, a.y)] > 0.5 ? SIGHT_WOOD : SIGHT, at = I(a.x, a.y) * 8 + r;
    if (seenFrom.get(a.id) === at) return; seenFrom.set(a.id, at); if (seenFrom.size > 4 * S.agents.length + 100) seenFrom.clear();
    for (let y = Math.max(0, a.y - r); y <= Math.min(N - 1, a.y + r); y++) for (let x = Math.max(0, a.x - r); x <= Math.min(N - 1, a.x + r); x++) if ((x - a.x) * (x - a.x) + (y - a.y) * (y - a.y) <= r * r + r) known[I(x, y)] = 1;
  }
  // what is left on a lot when a dwelling is pulled down to be rebuilt, or taken by a flood
  const RUBBLE_STONE = 0.7, RUBBLE_WOOD = 0.3;                                // whose field a tile is (the id of the roof it belongs to)
  // Sound. Work, play, a crying child, a kill, a howl: each is a noise at a place, as loud as the thing that made it. It
  // carries a few tiles and fades with distance, a little faster through trees. Nothing is told what a noise means; each
  // creature does with it what its body would: the hungry hunter goes to look, the grazer and the fed hunter keep away
  // from the din of people, people who hear wolves at night remember it.
  let din = [], heardNow = [];
  const sound = (x, y, loud, kind) => { din.push({ x, y, l: loud, k: kind }); };
  function hear(a, want) {
    let best = null, bl = 0.25;
    for (const q of heardNow) { if (!want(q.k)) continue; const v = q.l - Math.hypot(q.x - a.x, q.y - a.y) * (0.32 + 0.12 * tree[I(a.x, a.y)]); if (v > bl) { bl = v; best = q; } }
    return best ? { x: best.x, y: best.y, l: bl, k: best.k } : null;
  }
  // Order. What gets built, where and when is left to wants and pulls; how it sits on the ground is not. Land is taken up in
  // lots: square plots PITCH tiles apart, with a strip between them left open as a way. A roof stands in the middle of a lot,
  // and people keep to the ways between lots when they go anywhere. So a place grows wherever its people need it to, but it
  // grows in rows and streets, the way real places do once more than a few families share the same ground.
  const PITCH = 4;
  const tread = F();
  const onWay = (x, y) => { const T = S.tribe; return ((x - T.x) % PITCH + PITCH) % PITCH === 0 || ((y - T.y) % PITCH + PITCH) % PITCH === 0; };
  const snapWay = (v, o) => o + Math.round((v - o) / PITCH) * PITCH;
  function stamp(x0, y0, x1, y1, w) {
    const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let k = 0; k <= n; k++) {
      const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n);
      if (x < 0 || y < 0 || x >= N || y >= N) continue;
      const i = I(x, y);
      if (water[i] && !bridgeTiles()[i]) return false;   /* feet stop at the water's edge: no way is worn on the far bank unless there is a bridge */
      if (!water[i]) tread[i] = Math.min(6, tread[i] + w);
    }
  }
  // The ground remembers feet. A trip goes out from the door to the nearest way, along the ways, and in at the other end;
  // every cell it crosses is worn a little, and unused ways grow over. Where the wear is deep there is a street.
  // A trip wears the ground where it goes: along the ways of the lattice where they lead straight there; where water stands
  // across them, along the way people really go round it or over a bridge (the route, remembered for a while per pair of
  // places), so no street runs into the water from both banks.
  const wornRoutes = new Map();
  function walk(x0, y0, x1, y1, w) {
    const T = S.tribe, vx = snapWay(x0, T.x), hy = snapWay(y1, T.y), legs = [[x0, y0, vx, y0, w * 0.4], [vx, y0, vx, hy, w], [vx, hy, x1, hy, w], [x1, hy, x1, y1, w * 0.4]];
    if (legs.every(l => dryLeg(l[0], l[1], l[2], l[3]))) { for (const l of legs) stamp(l[0], l[1], l[2], l[3], l[4]); return; }
    /* only a way to dry ground is looked for: to the water's edge where the trip ends at water */
    if (water[I(clamp(x1, 0, N - 1), clamp(y1, 0, N - 1))]) { const f = free(x1, y1); x1 = f[0]; y1 = f[1]; if (mass[I(x1, y1)] !== mass[I(clamp(x0, 0, N - 1), clamp(y0, 0, N - 1))]) return; }
    if (mass[I(clamp(x0, 0, N - 1), clamp(y0, 0, N - 1))] !== mass[I(clamp(x1, 0, N - 1), clamp(y1, 0, N - 1))] && !wayDist(x0, y0, x1, y1).bridged) return;   /* no way over: nothing to wear */
    const key = I(clamp(x0, 0, N - 1), clamp(y0, 0, N - 1)) * N * N + I(clamp(x1, 0, N - 1), clamp(y1, 0, N - 1)) + ':' + bridgeKeys + ':' + (T.roadGen || 0) + ':' + (S.stat.ponds || 0);   /* a remembered route is good only while the roads, bridges and water are as they were */
    let tiles = wornRoutes.get(key); if (!tiles) { const r = route(x0, y0, x1, y1); tiles = r.reached ? r.tiles : []; if (wornRoutes.size > 4000) wornRoutes.clear(); wornRoutes.set(key, tiles); }
    for (const t of tiles) if (!water[t]) tread[t] = Math.min(6, tread[t] + w);
  }
  function dryLeg(x0, y0, x1, y1) {
    const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))), br = bridgeTiles();
    for (let k = 0; k <= n; k++) { const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n); if (x < 0 || y < 0 || x >= N || y >= N) continue; const i = I(x, y); if (water[i] && !br[i]) return false; }
    return true;
  }

  // Distance costs working time. A trip goes the way walk() goes it (door, along the ways, in at the other end); its length
  // and how much of it lies on a made road decide how much of the day is left for the work itself:
  //   work done = day's work / (1 + d / (WALK * v)),  v = 1 on open ground, 1.5 on a made road, 2 with a cart.
  // WALK is the one tuning number (docs/LAND-AND-DENSITY.md, "Walking cost").
  const WALK = 6;
  // a hearth wants a little wood put by while the air is cold, and burns some each step it is lit
  const FUEL_KEEP = 1.5, FUEL_BURN = 0.3;
  // From one bank to the other only over a bridge: along the ways to it, across, and on. Without one the far bank cannot
  // be reached at all. 'wish' asks what it would cost if every narrow place had a bridge: what people imagine when they
  // look across at something they cannot get to.
  function wayDist(x0, y0, x1, y1, wish) {
    const m0 = mass[I(x0, y0)], m1 = reachMass(x1, y1, m0);
    if (m1 === -2) return { d: Infinity, road: 0 };
    if (m0 < 0 || m1 === m0) return m0 >= 0 && wetBetween(x0, y0, x1, y1) ? aroundDist(x0, y0, x1, y1) : flatDist(x0, y0, x1, y1);
    const T = S.tribe; let best = { d: Infinity, road: 0 };
    for (const f of fords) {
      const fwd = f.ma === m0 && f.mb === m1, back = f.mb === m0 && f.ma === m1; if (!fwd && !back) continue;
      const bridged = !!T.bridged[f.key]; if (!bridged && !wish) continue;
      const nx = fwd ? f.ax : f.bx, ny = fwd ? f.ay : f.by, fx = fwd ? f.bx : f.ax, fy = fwd ? f.by : f.ay;
      const a = flatDist(x0, y0, nx, ny), b = flatDist(fx, fy, x1, y1), d = a.d + f.w + 1 + b.d;
      if (d < best.d) best = { d, road: (a.road + b.road) / 2, ford: f, bridged };
    }
    return best;
  }
  /* E2: the same land can still have a bay or a river bend between two places; then the straight line is no measure,
     and the walk is what it is around the water (or over a bridge) */
  function wetBetween(x0, y0, x1, y1) { const br = bridgeTiles(), n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 1; i < n; i++) { const j = I(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n)); if (water[j] && !br[j]) return true; } return false; }
  /* a binary heap of (cost, tile) on flat typed arrays: the same comparisons, in the same order, as a heap of pairs, without
     making a small array for every entry */
  function tileHeap() { let K = new Float64Array(4096), J = new Int32Array(4096), n = 0;
    return { get size() { return n; }, clear() { n = 0; }, topK() { return K[0]; },
      push(k, j) { if (n === K.length) { const K2 = new Float64Array(n * 2), J2 = new Int32Array(n * 2); K2.set(K); J2.set(J); K = K2; J = J2; }
        let i = n++; K[i] = k; J[i] = j; while (i > 0) { const q = (i - 1) >> 1; if (K[q] <= K[i]) break; const tk = K[q], tj = J[q]; K[q] = K[i]; J[q] = J[i]; K[i] = tk; J[i] = tj; i = q; } },
      pop() { const top = J[0]; n--; if (n > 0) { K[0] = K[n]; J[0] = J[n]; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < n && K[l] < K[m]) m = l; if (r < n && K[r] < K[m]) m = r; if (m === i) break; const tk = K[m], tj = J[m]; K[m] = K[i]; J[m] = J[i]; K[i] = tk; J[i] = tj; i = m; } } return top; } }; }
  const WALK_HEAP = tileHeap(), ROUTE_HEAP = tileHeap(), WALK_OPEN = new Uint8Array(N * N);
  const WALK_OF = new WeakMap(), WALK_G = new Float64Array(N * N); let walkFields = new Map(), walkKey = '', walkTribe = null;   /* each band keeps its own remembered walks */
  function walkField(s0) { const br = bridgeTiles(), key = bridgeKeys + ':' + (S.stat ? S.stat.ponds : 0) + ':' + (S.tribe ? S.tribe.roadGen : 0);   /* the walk changes only when water, bridges or roads do */ if (S.tribe !== walkTribe) { let w = WALK_OF.get(S.tribe); if (!w) WALK_OF.set(S.tribe, w = { m: new Map(), key: '' }); walkFields = w.m; walkKey = w.key; walkTribe = S.tribe; } if (key !== walkKey) { walkFields.clear(); walkKey = key; WALK_OF.get(S.tribe).key = key; }
    let f = walkFields.get(s0); if (f) return f; f = WALK_G.fill(Infinity); f[s0] = 0; const T = S.tribe, heap = WALK_HEAP; heap.clear(); heap.push(0, s0);
    const open = WALK_OPEN, road = T.road; for (let j = 0; j < N * N; j++) open[j] = !water[j] || br[j] ? 1 : 0;
    while (heap.size) { const g = heap.topK(), c = heap.pop(); if (g > f[c]) continue; const cx = c % N, cy = (c - cx) / N;
      for (let dy = -1; dy <= 1; dy++) { const ny = cy + dy; if (ny < 0 || ny >= N) continue;
        for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = cx + dx; if (nx < 0 || nx >= N) continue;
          const j = ny * N + nx; if (!open[j] || (dx && dy && (!open[cy * N + nx] || !open[ny * N + cx]))) continue;
          const k = g + (dx && dy ? 1.41 : 1) * (road[j] ? 0.67 : 1); if (k < f[j]) { f[j] = k; heap.push(k, j); } } } }
    const keep = Float32Array.from(f); if (walkFields.size >= 512) { let k = 0; for (const key0 of walkFields.keys()) { walkFields.delete(key0); if (++k >= 256) break; } }   /* the oldest half goes, not all of them */ walkFields.set(s0, keep); return keep; }
  function aroundDist(x0, y0, x1, y1) { const flat = flatDist(x0, y0, x1, y1), w = walkField(I(x0, y0))[I(x1, y1)];
    return w > flat.d ? { d: isFinite(w) ? w : Infinity, road: flat.road, round: w > 1.5 * flat.d + 4 } : flat; }
  function flatDist(x0, y0, x1, y1) {
    const T = S.tribe, vx = snapWay(x0, T.x), hy = snapWay(y1, T.y);
    /* along the ways, or straight across open ground where that is shorter: rough ground costs half again as much per tile */
    const d = Math.min(Math.abs(x0 - vx) + Math.abs(y0 - hy) + Math.abs(x1 - vx) + Math.abs(y1 - hy), 1.5 * Math.hypot(x1 - x0, y1 - y0));
    /* how much of the long legs runs on made road: looked at in the middle of each */
    const cx = clamp(vx, 0, N - 1), cy = clamp(hy, 0, N - 1);
    const rd = (T.road[I(cx, clamp(Math.round((y0 + hy) / 2), 0, N - 1))] ? 1 : 0) + (T.road[I(clamp(Math.round((vx + x1) / 2), 0, N - 1), cy)] ? 1 : 0);
    return { d, road: rd / 2 };
  }
  const walkEff = (x0, y0, x1, y1, v) => { const w = wayDist(x0, y0, x1, y1); return 1 / (1 + w.d / (WALK * v * (1 + 0.5 * w.road))); };
  // a trip that went through a ford: the ford is remembered as used, and the wading is felt as toil (the want a bridge answers)
  function crossed(w, x0, y0, x1, y1, k) { if (!w || !w.round || !isFinite(w.d)) return; const f = shortcut(x0, y0, x1, y1, w.d); if (f) wishCross(f, (k || 1) * (w.d - f.via) / 8); }
  /* the narrow place on the same ground that would cut a walk round the water short: the one that makes the walk least,
     if that is well under the walk round */
  function shortcut(x0, y0, x1, y1, walked) { const br = bridgeTiles(); let best = null, bd = walked * 0.6;
    for (const f of fords) { if (!f.same || br[f.tiles[0]]) continue;
      const d = f.w + 1 + Math.min(Math.hypot(x0 - f.ax, y0 - f.ay) + Math.hypot(f.bx - x1, f.by - y1), Math.hypot(x0 - f.bx, y0 - f.by) + Math.hypot(f.ax - x1, f.ay - y1));
      if (d < bd) { bd = d; best = f; } }
    if (best) best.via = bd; return best; }
  // something better was seen across the water, out of reach: it is remembered at the narrow place it would be crossed,
  // and felt as the want of a way over (the want a bridge answers)
  function wishCross(f, k) { const T = S.tribe; T.fordUse[f.key] = (T.fordUse[f.key] || 0) + (k || 1); T.need.cross += 0.01 * (k || 1); S.stat.wishes++; }
  // Reach: how far a person is minded to go. It grows when a search comes back empty while the want is still felt, and
  // shrinks again once they are supplied. Its limit is physical: out and back before night, further on made roads or
  // with a cart.
  const REACH0 = 3;
  const reachOf = a => { if (a.reach === undefined) a.reach = WALK; return a.reach; };   /* a newcomer starts out looking as far as a day of walking makes worthwhile */
  const reachCap = () => { const T = S.tribe; return 12 * (T.pave > 1 ? 1.3 : 1) * (T.carts ? 1.5 : 1); };
  const stretch = a => { a.reach = Math.min(reachCap(), reachOf(a) * 1.25 + 0.5); };
  const settleBack = a => { a.reach = Math.max(REACH0, reachOf(a) * 0.96); };
  // where a person's working day starts and ends: the door of their own roof, or the fire for those without one
  const doorOf = a => { const h = homeSite(a); return h ? h : S.tribe; };
  // the nearest tile, along the ways, that answers a want; jitter adds a little chance so not everyone goes to the same one
  function nearestWay(x0, y0, ok, jitter, maxR) {
    let bj = -1, bd = maxR === undefined ? 1e9 : maxR + 0.01;
    const m0 = mass[I(x0, y0)];
    /* outward in rings from the start; a ring further out than the best found so far cannot hold anything nearer */
    for (let r = 0; r < N && r < bd; r++) for (let dy = -r; dy <= r; dy++) {
      const y = y0 + dy; if (y < 0 || y >= N) continue;
      const step = dy === -r || dy === r ? 1 : 2 * r;
      for (let dx = -r; dx <= r; dx += step || 1) {
        const x = x0 + dx; if (x < 0 || x >= N) continue; const j = I(x, y);
        if (!ok(j)) continue;
        if (Math.hypot(dx, dy) + (mass[j] !== m0 ? 3 : 0) >= bd) continue;    /* cannot beat the best already found */
        const dd = wayDist(x0, y0, x, y).d + (jitter ? rnd() * jitter : 0); if (dd < bd) { bd = dd; bj = j; }
      }
    }
    return bj;
  }
  // A settlement as it is when the first people arrive. The one place a settlement's fields are named, so a field added
  // here is reset wherever a settlement starts over.
  function newSettlement(x, y, bare) {
    const T = { x, y, store: 5, kidDied: 2, kidBorn: 5, huts: 0, wood: 0, stone: 0, roof: 0.7, level: 0, carts: 0, threat: 0,
      need: { cold: 0, hunger: 0, spoil: 0, water: 0, danger: 0, flood: 0, toil: 0, crowd: 0, loss: 0, reckon: 0, cross: 0, order: 0, sick: 0, meat: 0, dark: 0, far: 0, ill: 0, miss: 0 },
      hides: 0, bone: 0, hideCard: false, fibreT: -9,
      fordUse: {}, bridged: {}, bridge: null, rotYear: 0, tools: 0, pots: 0, cartsMade: 0, ore: 0, hay: 0, ditch: new Uint8Array(N * N), debts: {}, trades2: 0, tradesFailed: 0, swaps: {},
      plenty: 1, pave: 1, stoneWork: 0, floodSeen: false, got: { fish: 0, gather: 0, hunt: 0, farm: 0 }, eff: { fish: 0, gather: 0, hunt: 0, farm: 0 },
      rate: {}, wall: null, fence: null, streets: null, road: new Uint8Array(N * N), sites: [], skills: {}, dead: 0, born: 0,
      well: false, roofT: 0, trades: {}, party: null, kidsHungry: false, watchDay: -1, watcher: 0, noHunt: 0, hunts: 0, fireT: -9, fuel: 0, lit: -1, gaveTold: false,
      sown: false, resting: false, cropWarm: 0, lastCampT: -1e9, fields: 0, lastHarvest: 0, seenGrow: 0, lastGrowT: -9, waterAt: null, waterDist: null, pondTold: false, lotAcross: null, lotReach: 8, roadGen: 0, pleas: [], vision: null, visionQ: [] };
    for (const k in SKILLS) T.skills[k] = SKILLS[k].known;
    for (const k in TECHS) T.skills[k] = false;
    if (bare) for (const k in SKILLS) T.skills[k] = false; for (const k of opt.startWith || []) T.skills[k] = true;   /* what the founders bring with them (the game's people come knowing fire, as every band of our kind did) */
    return T;
  }
  const S = { t: opt.startT || 0, cal: opt.startT || 0, agents: [], pop: {}, tribe: newSettlement(0, 0, opt.kit === 'none'), log: [], deaths: {}, nextId: 1,
    rainY: 1,
    warmOff: LAND.warm,
    river: 1,
    air: 0,
    precip: 0,
    sky: 'clear',
    fx: [],
    emptyT: 0,
    homes: new Map(),
    tickNo: 0,
    night: false,
    dayK: 1,
    byId: new Map(),
    problems: [],
    piles: [], stumps: [],
    stat: { wishes: 0, ponds: 0, newTrips: 0, newN: 0, reTrips: 0, reN: 0, pitD: 0, pitN: 0, lotsRefused: 0, fireMeals: 0, starveD: 0, starveRef: 0, starveN: 0, forageD: 0, forageN: 0, timberD: 0, timberN: 0, stoneD: 0, stoneN: 0, fuelD: 0, fuelN: 0 },
    levers: { hold: {},
      banned: {} } };
  const DAY = opt.dayCycle || 0;   // ticks per day (0 = no day and night). Work that is skipped at night is done a little faster by day, so a year holds the same work.

  // ---------------------------------------------------------------- physics
  // The only thing given from outside: the height of the sun through the year.
  const sunHeight = () => 0.5 - 0.5 * Math.cos(2 * Math.PI * ((S.cal % 1) - 0.08));
  const daysLengthen = () => Math.sin(2 * Math.PI * ((S.cal % 1) - 0.08)) > 0;
  const airNow = () => -6 + 26 * sunHeight() + S.warmOff;
  // Temperature of one piece of ground: the air, plus any warmth lying on it, softened under trees, cooled by snow.
  function tempAt(i) {
    let t = S.air + heat[i]; if (LAPSE) t -= LAPSE * Math.max(0, height[i] - 3);   /* a wide country is colder the higher it stands */
    if (tree[i] > 0.4) t += t < 5 ? 1.5 : t > 24 ? -2 : 0;
    if (snow[i] > 0.15) t -= 1;
    return t;
  }
  const snowBlock = (i, mass) => Math.min(0.5, snow[i] * 0.8) * (mass < 1 ? 1 : 0.6);   // big animals can dig down to the grass
  const cover = i => clamp(tree[i] * 0.8 + grass[i] * 0.25, 0, 0.8);
  /* the ground people have built on, and three tiles round every building: the wild keep off it (rebuilt when the buildings change) */
  let builtMask = null, builtKey = '';
  const nearBuilt = i => { const T = S.tribe, key = T.sites.length + ':' + T.x + ',' + T.y; if (key !== builtKey) { builtKey = key; builtMask = new Uint8Array(N * N);
      for (const q of T.sites) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x = q.x + dx, y = q.y + dy; if (x >= 0 && y >= 0 && x < N && y < N) builtMask[y * N + x] = 1; } }
    return !!builtMask[i]; };
  /* where a frightened animal runs: of the places some steps off on the far side from what scared it, the one with most cover */
  function coverAway(a, fx, fy, r) {
    const ux = Math.sign(a.x - fx) || (rnd() < 0.5 ? 1 : -1), uy = Math.sign(a.y - fy) || (rnd() < 0.5 ? 1 : -1); let best = null, bv = -1;
    for (let k = 0; k < 8; k++) { const x = clamp(a.x + ux * (1 + ((rnd() * r) | 0)) + ((rnd() * 3) | 0) - 1, 0, N - 1), y = clamp(a.y + uy * (1 + ((rnd() * r) | 0)) + ((rnd() * 3) | 0) - 1, 0, N - 1), j = I(x, y);
      if (water[j]) continue; const v = cover(j) + Math.hypot(x - fx, y - fy) * 0.05; if (v > bv) { bv = v; best = { x, y }; } }
    return best || { x: a.x + ux * 3, y: a.y + uy * 3 };
  }

  function weather(dt) {
    S.air = airNow();
    // clouds come and go on their own; how much they carry is the valley's climate
    S.precip = rnd() < 0.6 ? S.rainY * R(0.6, 1.4) / (0.6 * TPY) : 0;
    S.sky = S.precip > 0 ? (S.air < 0 ? 'snow' : 'rain') : 'clear';
  }

  const FLOOD_AT = 1.8;
  const FISH_SWIM = 3;   /* how fast fish spread through open water, per year */
  // Open woodland fruits well; a closed canopy puts its strength into wood, not fruit.
  const yieldOf = t => 3.5 * t * (1.1 - t) * (1.1 - t) + 0.25 * t;
  function land(dt) {
    let runoff = 0, nLand = 0;
    for (let i = 0; i < N * N; i++) {
      if (heat[i]) heat[i] *= 1 - Math.min(1, 5 * dt);                // warmth and cold laid on the ground fade
      const T = tempAt(i);
      if (water[i]) {
        const lv = S.river;
        fish[i] = Math.max(0.01, Math.min(1, fish[i] + (1.6 * lv * fish[i] * (1 - fish[i]) + 0.02 - (lv < 0.6 ? (0.6 - lv) * 1.2 * fish[i] : 0)) * dt));
        /* fish swim: each water tile's stock drifts toward its neighbours', so a fished-out shore fills again from open water */
        { let sum = 0, n = 0; const x = i % N; for (const k of [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N]) if (k >= 0 && k < N * N && water[k]) { sum += fish[k]; n++; } if (n) fish[i] += (sum / n - fish[i]) * Math.min(1, FISH_SWIM * dt); }
        continue;
      }
      nLand++;
      // --- water: what falls becomes snow on cold ground, rain on warm ground
      let wetIn = 0;
      if (S.precip > 0) { if (T < 0) snow[i] += S.precip; else { wetIn += S.precip * 0.9; runoff += S.precip; } }
      else if (T < -1 && soil[i] > 0.3 && snow[i] < 0.04) snow[i] += 0.02 * dt * TPY * 0.25;   // hoarfrost: a thin white skin from the damp alone
      if (snow[i] > 0 && T > 0) { const melt = Math.min(snow[i], T * 1.0 * dt); snow[i] -= melt; wetIn += melt * 0.9; runoff += melt * 0.7; }
      const evap = 2.2 * (0.4 + Math.max(0, T) / 14) * (1 - 0.3 * tree[i]);
      soil[i] = clamp(soil[i] + wetIn + (10 * bank[i] * (1 - soil[i]) - evap * soil[i]) * dt, 0, 1.4);
      // --- the river leaves its bed when it is carrying too much
      flood[i] = (S.river > FLOOD_AT && bank[i] > 1 - (S.river - FLOOD_AT) * 0.6) || soil[i] > 1.3 ? 1 : 0;

      // --- fire
      if (burn[i] > 0) {
        burn[i] -= dt * 8; heat[i] += 6; tree[i] *= 1 - Math.min(1, 7 * dt); grass[i] = Math.min(grass[i], 0.05); fruit[i] = 0; snow[i] = 0;
        if (S.precip === 0 || T < 0) for (const j of [i - 1, i + 1, i - N, i + N]) {
          if (j < 0 || j >= N * N || water[j] || burn[j] > 0 || Math.abs((j % N) - (i % N)) > 1) continue;
          if ((tree[j] > 0.25 || grass[j] > 0.6) && snow[j] < 0.02 && rnd() < 0.55 * (1 - soil[j] / 0.8)) burn[j] = 1;
        }
        if (burn[i] <= 0) { burn[i] = 0; fert[i] = Math.min(1, fert[i] + 0.04); }   // ash feeds the ground
      }

      // --- plants: warmth and water decide, nothing else
      const m = clamp(soil[i], 0, 1.3), gf = clamp(T / 13, 0, 1) * (T > 30 ? Math.max(0, 1 - (T - 30) / 8) : 1);
      const dry = m < 0.25, logF = soil[i] > 1.05 ? Math.max(0.1, 1 - (soil[i] - 1.05) * 2.2) : 1;
      const K = field[i] ? fert[i] * 1.25 : fert[i] * (1 - 0.65 * tree[i]), g = grass[i];
      let ng = g;
      if (gf > 0) ng += 4.2 * gf * m * logF * g * (1 - g / Math.max(0.05, K)) * dt;
      else ng -= (snow[i] > 0.1 ? 0.3 : 0.5) * g * dt;                 // frost bites; a snow blanket protects
      if (dry && T > 0) ng -= (0.25 - m) * 3 * g * dt;
      if (T > 30) ng -= (T - 30) * 0.15 * g * dt;                      // scorched
      if (flood[i]) { ng -= 2.5 * g * dt; fruit[i] *= 1 - Math.min(1, 3 * dt); if (tree[i] > 0.02) tree[i] -= 0.12 * tree[i] * dt; }
      if (gf > 0 && ng < 0.04) ng += 0.05 * m * dt;
      grass[i] = clamp(ng, 0, 1);
      if (dry && T > 0 && tree[i] > 0.05) tree[i] -= (0.25 - m) * 0.25 * tree[i] * dt;
      if (gf > 0) {
        const t = tree[i], x = i % N; let nb = 0;
        if (x > 0) nb += tree[i - 1]; if (x < N - 1) nb += tree[i + 1]; if (i >= N) nb += tree[i - N]; if (i < N * N - N) nb += tree[i + N];
        tree[i] = clamp(t + (0.05 * t * (1 - t) + 0.006 * nb * (1 - t)) * gf * m * dt, 0, 1);
        if (field[i] || S.tribe.road[i]) tree[i] = Math.min(tree[i], 0.04);   /* seedlings on a sown field or a made road are trodden and weeded out */
      }
      // --- fruit: a tree counts the warmth since it last went dormant; frost sends it back to sleep
      if (T < 3) warmSum[i] = 0; else warmSum[i] += T * dt;
      if (T < 0) fruit[i] *= 1 - Math.min(1, 6 * dt);
      if (warmSum[i] > 1.2 && warmSum[i] < 7.6) fruit[i] = Math.min(tree[i] * 1.2, fruit[i] + yieldOf(tree[i]) * 3.2 * Math.min(1, m * 1.3) * logF * dt);
      else fruit[i] = Math.max(0, fruit[i] - fruit[i] * 1.5 * dt);
    }
    // the river answers to what ran off the land, slowly
    const inflow = (runoff / Math.max(1, nLand)) * TPY / 0.78;
    S.river += (inflow - S.river) * Math.min(1, dt / 0.5);
  }

  // ---------------------------------------------------------------- bodies
  const bodyOf = a => { const d = a.d; return a.age >= d.mature ? d.mass : d.mass * (0.35 + 0.65 * a.age / d.mature); };   // the young are small
  const plantEater = d => d.eats.grass || d.eats.browse || d.eats.fruit;
  const reach = d => d.social === 'pack' ? 1.6 : d.social === 'tribe' ? 1.2 : 0.95;          // together you can bring down more
  // Can this hunter make a meal of that body? Only size and appetite decide.
  const canTake = (h, p) => h.d.eats.meat && h.sp !== p.sp && bodyOf(p) <= h.d.mass * reach(h.d);
  const hideBonus = p => bodyOf(p) < 1 ? 0.4 : 0;                                           // small things vanish in the grass
  const mouth = d => d.crop !== undefined ? d.crop : clamp(0.04 + 0.036 * d.mass, 0.06, 0.25);   /* a kind may crop closer than its size says (cattle wrap their tongues round the grass) */                               // small mouths crop closer to the ground
  const gut = d => Math.max(1, d.mass * 0.9);

  function free(x, y) {
    for (let k = 0; k < 60; k++) { const nx = clamp(Math.round(x + R(-k / 4, k / 4)), 0, N - 1), ny = clamp(Math.round(y + R(-k / 4, k / 4)), 0, N - 1); if (!water[I(nx, ny)]) return [nx, ny]; }
    /* deep in the water: search outward in rings until dry ground is found */
    const cx = clamp(Math.round(x), 0, N - 1), cy = clamp(Math.round(y), 0, N - 1);
    for (let r = 1; r < N; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const nx = cx + dx, ny = cy + dy;
      if (nx >= 0 && ny >= 0 && nx < N && ny < N && !water[I(nx, ny)]) return [nx, ny];
    }
    return [cx, cy];
  }
  const GROUP = { herd: 6, pack: 4, alone: 5 };   /* how many start together (planned on purpose) */
  function placeGroups(sp, n) {
    const d = SP[sp], g = Math.max(1, Math.min(n, GROUP[d.social] || 4)), centres = [];
    for (let made = 0; made < n;) {
      let bx = -1, by = -1, bs = -1e9;
      for (let k = 0; k < 40; k++) {
        const x = R(3, N - 3) | 0, y = R(3, N - 3) | 0, i = I(x, y); if (water[i]) continue;
        let sc = (d.eats.grass ? grass[i] : 0) + (d.eats.fruit ? Math.min(1, fruit[i] + tree[i] * 0.3) * 0.5 : 0) + (d.eats.browse ? Math.min(0.6, tree[i]) * 0.5 : 0) + rnd() * 0.2;
        if (d.eats.meat) sc = rnd();
        /* well apart from the other groups of its kind: a pack's ground is its own */
        for (const c of centres) { const dd = Math.max(Math.abs(c[0] - x), Math.abs(c[1] - y)); if (dd < (d.territory || 8)) sc -= (d.territory ? 3 : 0.6) * (1 - dd / (d.territory || 8)); }
        if (sc > bs) { bs = sc; bx = x; by = y; }
      }
      if (bx < 0) { bx = R(0, N) | 0; by = R(0, N) | 0; }
      centres.push([bx, by]);
      const size = Math.min(g, n - made), grown = Math.max(1, Math.ceil(size * 0.6)); let mom = null, den = null;
      if (d.home === 'den') { den = { id: S.nextId++, sp, kind: 'den', x: bx, y: by, n: 0, emptyT: 0 }; S.homes.set(den.id, den); }
      for (let k = 0; k < size; k++) {
        const young = k >= grown, a = add(sp, bx + ((rnd() * 5) | 0) - 2, by + ((rnd() * 5) | 0) - 2, young ? R(0.1, d.mature * 0.9) : undefined);
        if (!young && !mom) mom = a; else if (young && mom) a.mom = mom.id;
        if (den) { a.home = den.id; den.n++; }
        made++;
      }
    }
  }
  function add(sp, x, y, age, e) {
    const d = SP[sp], p = free(x, y);
    const a = { id: S.nextId++,
      sp,
      d,
      x: p[0],
      y: p[1],
      e: e === undefined ? 0.7 : e,
      age: age === undefined ? R(d.mature, d.life * 0.6) : age,
      cd: R(0, d.interval),
      life: d.life * R(0.75, 1.15),
      alive: true,
      mood: '' };
    S.agents.push(a); S.byId.set(a.id, a); if (d.people) { a.band = S.tribe.band || 0; folkList = null; soul(a); folkList = null; } return a;
  }
  // Where newcomers to an empty valley make their camp: water close by, fruiting trees, good ground, and room to range on
  // foot without having to wade a river to reach it.
  function campSite(others) {
    let bx = N >> 1, by = N >> 1, best = -1e9; const apart = Math.max(24, N / 4);
    for (let k = 0; k < 200; k++) {
      const x = (R(4, N - 4)) | 0, y = (R(4, N - 4)) | 0, i = I(x, y); if (water[i]) continue; let w = 0, tr = 0;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const j = I(clamp(x + dx, 0, N - 1), clamp(y + dy, 0, N - 1)); w += water[j]; tr += yieldOf(tree[j]); }
      let sc = Math.min(w, 4) + Math.min(tr, 12) * 0.5 + fert[i] + Math.min(1, massSize[mass[i]] / 600) * 3;
      for (const q of S.homes.values()) if (q.kind === 'den' && Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) < 12) sc -= 30;   /* nobody pitches camp by a wolves' den */
      if (LAPSE) sc -= Math.max(0, height[i] - 3) * 1.5;   /* in a wide country nobody chooses the cold heights to camp on */
      if (others) for (const o of others) { const d = Math.max(Math.abs(o.x - x), Math.abs(o.y - y)); if (d < apart) sc -= (apart - d) * 2; }   /* a second band keeps well away from the first */
      if (sc > best) { best = sc; bx = x; by = y; }
    }
    return [bx, by];
  }
  // where a stranger walks in: the edge of the map, on land joined to the camp on foot or over a bridge
  function edgeOfReach() {
    const T = S.tribe, home = mass[I(T.x, T.y)];
    const joined = m => m === home || fords.some(f => T.bridged[f.key] && ((f.ma === home && f.mb === m) || (f.mb === home && f.ma === m)));
    /* first choice: somewhere at the edge of what the place knows, so they come out of the unknown */
    for (let k = 0; k < 60; k++) { const j = (rnd() * N * N) | 0, x = j % N, y = (j / N) | 0; if (!known[j] || water[j] || !joined(mass[j])) continue; if ((x > 0 && !known[j - 1]) || (x < N - 1 && !known[j + 1]) || (y > 0 && !known[j - N]) || (y < N - 1 && !known[j + N])) return [x, y]; }
    for (let k = 0; k < 40; k++) { const side = (rnd() * 4) | 0, t = R(2, N - 2) | 0, x = side === 0 ? 1 : side === 1 ? N - 2 : t, y = side === 2 ? 1 : side === 3 ? N - 2 : t; if (!water[I(x, y)] && joined(mass[I(x, y)])) return [x, y]; }
    return [T.x, T.y];
  }
  // ---------------------------------------------------------------- people are someone
  // Each person has a name, a sex, parents, perhaps a partner and a house, things they are good at, and people they miss.
  // What the camp does as a whole follows from what each of them wants: to eat, to be warm, to be with their own.
  const NAMES = { f: ['Mara', 'Ila', 'Suna', 'Edda', 'Wren', 'Tessa', 'Noor', 'Liv', 'Ansa', 'Runa', 'Yara', 'Hild', 'Oona', 'Brin', 'Sefa', 'Kaia', 'Dalla', 'Mirre', 'Thea', 'Ione'],
    m: ['Tor', 'Ben', 'Aron', 'Finn', 'Odo', 'Kell', 'Rasmus', 'Ivo', 'Bram', 'Leif', 'Soren', 'Hale', 'Emre', 'Jorn', 'Calder', 'Pell', 'Garth', 'Niko', 'Ulf', 'Davin'] };
  const CRAFTS = ['hunt', 'fish', 'gather', 'build'], CRAFT_NAME = { hunt: 'hunter', fish: 'fisher', gather: 'gatherer', build: 'builder' };
  /* the ages of a life (the owner asked for children to grow up sooner, 2026-11-22): small children stay by the fire until
     SMALL, are grown at GROWN (the species' mature age), and may pair off at WED */
  const GROWN = HUMAN.mature, SMALL = 4, WED = 10;
  let folkList = null;                                               // the living people, gathered once and reused until someone is born, arrives or dies
  /* the people of the band whose turn it is (S.tribe): on a land with one band, everyone */
  const folk = () => folkList || (folkList = S.agents.filter(b => b.alive && b.d.people && (b.band || 0) === (S.tribe.band || 0)));
  function nameFor(a) {
    const pool = NAMES[a.fem ? 'f' : 'm'], used = new Set(folk().filter(b => b !== a).map(b => b.name));
    let nm = pool[(rnd() * pool.length) | 0];
    for (let k = 0; k < pool.length && used.has(nm); k++) nm = pool[(pool.indexOf(nm) + 1) % pool.length];
    return nm;
  }
  function soul(a) {
    const others = folk().filter(b => b !== a);
    const single = a.age >= WED && others.length <= 1 ? others.find(b => b.age >= WED && !b.partner && b.fem !== undefined) : null;
    if (single) { a.fem = !single.fem; a.partner = single.id; single.partner = a.id; }   // those who arrive together are a couple already
    else a.fem = a.age >= WED && !others.length ? false : rnd() < 0.5;
    a.name = nameFor(a); a.partner = a.partner || 0; a.dad = a.dad || 0; a.house = 0; a.grief = 0; a.bond = {}; a.ties = {};
    a.likes = [LIKE_KEYS[(rnd() * LIKE_KEYS.length) | 0]]; if (rnd() < 0.4) { const k = LIKE_KEYS[(rnd() * LIKE_KEYS.length) | 0]; if (!a.likes.includes(k)) a.likes.push(k); } a.joy = 0.5;
    a.skill = {}; for (const k of CRAFTS) a.skill[k] = R(0.8, 1.1);
    // how they look: skin and hair come down from the parents, clothes are their own (the view turns these numbers into colours)
    a.looks = { skin: (rnd() * 5) | 0, hair: (rnd() * 6) | 0, top: (rnd() * 10) | 0, legs: (rnd() * 6) | 0 };
    /* and how they are made: height, build, and for a man how he wears his beard. These come from the person's number, not from chance drawn
       in the run, and a child has each from one parent or the other (below) */
    { const hh = k => ((Math.imul(a.id + 17, 2654435761) >>> (8 + k * 5)) & 31) / 32; a.looks.tall = hh(0) < 0.25 ? 0 : hh(0) < 0.75 ? 1 : 2; a.looks.build = hh(1) < 0.25 ? 0 : hh(1) < 0.75 ? 1 : 2; a.looks.beard = hh(2) < 0.4 ? 0 : hh(2) < 0.75 ? 1 : 2;
      /* the face: its shape, the eyes, the nose, the mouth and the brow, each one of a few kinds (the view draws them) */
      { const fh = k => (Math.imul(a.id * 7 + k * 131 + 3, 2246822519) >>> 11) & 255; a.looks.head = fh(1) % 3; a.looks.eyes = fh(2) % 5; a.looks.nose = fh(3) % 3; a.looks.mouth = fh(4) % 3; a.looks.brow = fh(5) % 2; a.looks.gap = fh(6) % 2; a.looks.style = fh(7) % 3; }
      /* how tightly they hold what is theirs (0: open-handed, 1: grasping): most people a little, a few a great deal. It comes down from a parent, and a hungry childhood adds to it */
      a.greed = Math.round(hh(3) * hh(3) * 70) / 100;
      /* and how curious they are (0 to 1): the curious try things, so they are the ones who find what a herb is good for */
      a.curious = Math.round(((Math.imul(a.id + 91, 2246822519) >>> 9) & 127) / 127 * 100) / 100; }
  }
  // What people love doing. Each person has one to three things they turn to on a fed, free evening; a child takes after a
  // parent more often than not, and a grown person comes to love what they do every day (the gatherer the garden, the
  // builder carving, the hunter the tale told after). Doing what they love, being fed, warm and with their own makes
  // them glad; hunger, cold and loss take it away. Gladness helps grief pass.
  const LIKES = {
    music:   { word: 'music',        where: 'fire', act: 'music', says: 'plays music by the fire' },
    singing: { word: 'singing',      where: 'fire', act: 'music', says: 'sings by the fire' },
    stories: { word: 'telling tales', where: 'fire', act: 'story', says: 'tells tales by the fire' },
    dancing: { word: 'dancing',      where: 'fire', act: 'dance', says: 'dances when there is music' },
    gardens: { word: 'gardening',    where: 'home', act: 'garden', says: 'tends a garden by the door' },
    carving: { word: 'carving',      where: 'home', act: 'carve', says: 'carves wood at the door' },
    weaving: { word: 'weaving',      where: 'home', act: 'weave', says: 'weaves cloth at the loom' }
  };
  const LIKE_KEYS = Object.keys(LIKES), LEARN = { gather: 'gardens', build: 'carving', hunt: 'stories', fish: 'singing' };
  function hobby(a, d) {
    const T = S.tribe, h = homeSite(a), musicNow = S.musicT >= S.tickNo - 1;
    let k = a.likes[(rnd() * a.likes.length) | 0]; if (k === 'dancing' && !musicNow) { const o = a.likes.find(q => q !== 'dancing'); if (!o) return false; k = o; }
    const L = LIKES[k];
    if (L.where === 'home') { if (!h) return false; a.x = h.x; a.y = h.y; if (k === 'gardens') h.garden = Math.min(1, (h.garden || 0) + 0.08); else if (k === 'weaving') h.woven = Math.min(1, (h.woven || 0) + 0.06); else h.carved = Math.min(1, (h.carved || 0) + 0.05); }
    else { if (!(mass[I(a.x, a.y)] === mass[I(T.x, T.y)] || route(a.x, a.y, T.x, T.y, a, 60).reached)) return false; a.x = T.x; a.y = T.y; if (L.act === 'music') { S.musicT = S.tickNo; sound(T.x, T.y, 2.5, 'play'); } }
    a.joy = Math.min(1, (a.joy || 0) + 0.12); a.act = { k: L.act, like: k }; S.stat.hobbies = (S.stat.hobbies || 0) + 1; return true;
  }
  const craftOf = a => { let b = 'gather'; for (const k of CRAFTS) if (a.skill[k] > a.skill[b]) b = k; return b; };
  const practise = (a, k, amt) => { a.skill[k] = Math.min(1.6, a.skill[k] + (amt || 0.004)); };
  const kin = (a, b) => a.id === b.mom || a.id === b.dad || b.id === a.mom || b.id === a.dad || (a.mom && a.mom === b.mom) || (a.dad && a.dad === b.dad);
  /* The size of family a person thinks right is learned at home: a child takes its mother's, moved a little toward what was
     seen while she raised it (how many children in the place died before they were grown). It changes over generations, not
     years: where children have lived for long, families grow small; a bad time for children makes them large again. The first
     people bring the norm of the world they came from (FIRST_NORM, planned on purpose). */
  const FIRST_NORM = 6;
  const normOf = a => a.norm === undefined ? FIRST_NORM : a.norm;
  const childrenOf = a => folk().filter(b => b.mom === a.id || b.dad === a.id);
  const tell = text => S.log.push({ t: S.t, text, band: S.tribe.band || 0 }), tellAll = text => S.log.push({ t: S.t, text, band: -1 }), tellFirst = text => S.log.push({ t: S.t, text, band: S.tribe.band || 0, first: true });   /* a first: kept for the chronicle */   /* news of one band, and news of what passes between bands */
  // a few words about one person, for whoever stops to look
  /* G1. Ties beyond kin: two people grow close by doing things together (one hunt, one building site, one fire to eat, sing,
     hear a story or mourn at) and drift apart slowly when they do not. A friend is someone a tie of 0.5 or more binds them to */
  const tieOf = (a, b) => (a.ties && a.ties[b.id]) || 0;
  const friend = (a, b) => tieOf(a, b) >= 0.5;
  const friendsOf = a => { if (!a.ties) return []; const out = []; for (const id in a.ties) { if (a.ties[id] < 0.5) continue; const b = S.byId.get(+id); if (b && b.alive) out.push(b); } return out.sort((p, q) => tieOf(a, q) - tieOf(a, p)).slice(0, 4); };
  /* G2. Grievances: a tie can go below nothing. A rival is someone it has gone to -0.5 or below with */
  const rival = (a, b) => tieOf(a, b) <= -0.5;
  const grudge = (a, b, v) => { if (!a || !b || a === b || !a.alive || !b.alive) return; if (!a.ties) a.ties = {}; a.ties[b.id] = Math.max(-2, (a.ties[b.id] || 0) - v); };
  /* G4. How varied a larder is: 0 when it holds one kind of food, 1 when all four alike; a varied one goes a little further */
  const variety = q => { const m = mixOf(q, 'larder'), t = q.larder || 0; if (t <= 0.01) return 0; let s2 = 0; for (const g of FOODS) s2 += (m[g] / t) * (m[g] / t); return Math.min(1, Math.max(0, (1 - s2) / 0.75)); };
  const nourish = q => 1 + 0.1 * variety(q) + (S.tribe.skills.quern && (mixOf(q, 'larder').grain > 0.1 || mixOf(q, 'larder').fruit > 0.3) ? 0.1 : 0) + (S.tribe.skills.oven && q.lit >= 0 && S.tickNo - q.lit <= 1 ? 0.05 : 0);   /* a grinding stone makes meal of grain and nuts go further; an earth oven cooks what is in a lit hearth's larder through */
  /* how much of all the food held in the place is meat */
  const meatShare = () => { const T = S.tribe; let m = mixOf(T, 'store').meat, t = T.store || 0; for (const q of T.sites) if (q.larder > 0) { m += mixOf(q, 'larder').meat; t += q.larder; } return t > 0 ? m / t : 0; };   /* a varied larder goes a little further; one kind alone is food as before */
  /* how much a household wants more of a kind (it has less than its share of a varied table), and what it can spare of one */
  const wantOf = (q, g) => { const t = q.larder || 0; if (t <= 0.01) return 0.25; return Math.max(0, 0.25 - mixOf(q, 'larder')[g] / t); };
  const spareOf = (q, g) => { const t = q.larder || 0; if (t < q.members * 0.5) return 0; const m = mixOf(q, 'larder'); return Math.max(0, m[g] - t * 0.3); };
  /* G4. Barter, of an evening: a household with plenty of one kind and short of another offers a swap to a neighbour who has the
     other to spare and wants the first. How much changes hands is set by how badly each wants what the other has; an offer
     that finds the food but no want for what is offered is a failed trade */
  /* H2. Prices, once a season: for each kind of food, what is wanted (a quarter of a year's eating for every mouth) against what is
     held in every larder and the store. A price moves half-way toward that each season, and is counted in coin when there is one */
  function prices() {
    const T = S.tribe, P = folk(); if (!P.length) return; if (!T.price) T.price = {}; for (const g of FOODS) if (!(T.price[g] > 0)) T.price[g] = 1;
    const held = {}; for (const g of FOODS) held[g] = 0; const m = mixOf(T, 'store'); for (const g of FOODS) held[g] += m[g];
    for (const q of T.sites) if (q.larder > 0) { const k = mixOf(q, 'larder'); for (const g of FOODS) held[g] += k[g]; }
    const want = P.length * 0.25;
    for (const g of FOODS) { const target = clamp(want / Math.max(0.2, held[g]), 0.05, 20); T.price[g] = T.price[g] * 0.5 + target * 0.5; }
    if (T.coin && T.price[T.coin] > 0) { const c = T.price[T.coin]; for (const g of FOODS) T.price[g] /= c; }
  }
  function barter(P) {
    const T = S.tribe, homes = T.sites.filter(q => isHome(q) && q.members > 0 && q.larder > 0.5);
    for (const h of homes) {
      let give = null, gv = 0;
      for (const g of FOODS) { const sp = spareOf(h, g); if (sp > gv) { gv = sp; give = g; } }
      if (!give || gv < 0.15) continue;
      /* each kind they are short of, the most wanted first, until someone near has it to spare and wants what they offer */
      let partner = null, get = null, wv = 0, failed = false;
      for (const g of FOODS.filter(k => k !== give && wantOf(h, k) >= 0.05).sort((p, q) => wantOf(h, q) - wantOf(h, p))) {
        let best = 0;
        for (const n of homes) { if (n === h || cheb(n, h) > PITCH * 2) continue; const has = spareOf(n, g); if (has < 0.15) continue;
          const theirWant = give === T.coin ? Math.max(0.05, wantOf(n, give)) : wantOf(n, give); if (theirWant < 0.03) { failed = true; continue; }   /* coin is taken whether it is wanted today or not (H1) */
          const v = Math.min(has, gv) * theirWant; if (v > best) { best = v; partner = n; } }
        if (partner) { get = g; wv = wantOf(h, g); break; }
      }
      if (!partner) { if (failed) { T.tradesFailed = (T.tradesFailed || 0) + 1; T.failYear = (T.failYear || 0) + 1; } continue; }
      /* the rate: what is given for one of what is got, as each wants the other's food */
      /* with prices, the rate is what the place pays for each (H2); without, how much more one side wants than the other */
      const rate = T.price ? clamp(T.price[get] / Math.max(0.01, T.price[give]), 0.25, 4) : clamp((wv + 0.02) / (wantOf(partner, give) + 0.02), 0.5, 2), gotAmt = Math.min(spareOf(partner, get), gv / rate, h.members * 0.8), gaveAmt = gotAmt * rate;
      if (!(gotAmt > 0.05)) continue;
      const mh = mixOf(h, 'larder'), mp = mixOf(partner, 'larder');
      mh[give] -= gaveAmt; h.larder -= gaveAmt; mp[give] += gaveAmt; partner.larder += gaveAmt;
      mp[get] -= gotAmt; partner.larder -= gotAmt; mh[get] += gotAmt; h.larder += gotAmt;
      { /* who trades with whom, for the record: a fishing household has a fisher or lives mostly on fish; a farming one has a farmer or fields */
        const fishing = q => P.some(b => b.house === q.id && b.job === 'fisher') || mixOf(q, 'larder').fish > q.larder * 0.4, farming = q => P.some(b => b.house === q.id && b.job === 'farmer') || (q.fields || 0) > 0;
        if ((give === 'fish' && get === 'grain' && fishing(h) && farming(partner)) || (give === 'grain' && get === 'fish' && farming(h) && fishing(partner))) T.fishForGrain = (T.fishForGrain || 0) + 1; }
      /* H4: where there is a market, the trade is made there: one grown person of each household goes */
      if (T.market) for (const q of [h, partner]) { const t = P.find(b => b.house === q.id && b.age >= GROWN && b.age <= 60 && !b.toMarket); if (t) t.toMarket = true; }
      T.trades2 = (T.trades2 || 0) + 1; if (!T.given) T.given = {}; T.given[give] = (T.given[give] || 0) + 1; const tk = give + '>' + get; if (!T.swaps) T.swaps = {}; T.swaps[tk] = (T.swaps[tk] || 0) + 1;
      if (!T.barterTold) { T.barterTold = true; const a = P.find(b => b.house === h.id && b.age >= WED), b = P.find(c => c.house === partner.id && c.age >= WED); if (a && b) tell(a.name + ' has traded ' + GOODS[give].says + ' for ' + GOODS[get].says + ' with ' + b.name + '\'s household. Each had too much of one and too little of the other.'); }
    }
  }
  function togetherness(P, dt) {
    const groups = new Map();
    for (const a of P) { const k = a.act && a.act.k; if (!k || a.age < SMALL) continue;
      const key = k === 'hunt' && a.act.id ? 'h' + a.act.id : (k === 'build' || k === 'haul' || k === 'chop') && a.act.site ? 'b' + a.act.site
        : (k === 'eat' || k === 'mourn' || k === 'music' || k === 'story' || k === 'dance' || k === 'watch' || k === 'shelter') ? 'f' + I(a.x, a.y) : k === 'craft' ? 'c' + a.act.j
        : k === 'play' ? 'p' : (k === 'gather' || k === 'fish' || k === 'wood' || k === 'quarry' || k === 'chop') ? 'w' + ((a.x >> 2) * 64 + (a.y >> 2)) : null;   /* working the same patch of ground counts too */
      if (!key) continue; let g = groups.get(key); if (!g) groups.set(key, g = []); g.push(a); }
    for (const g of groups.values()) if (g.length >= 2 && g.length <= 12) for (const a of g) for (const b of g) if (a !== b) { if (!a.ties) a.ties = {}; a.ties[b.id] = Math.min(2, (a.ties[b.id] || 0) + (rival(a, b) ? 0.02 : 0.06)); }   /* a grudge mends slowly, even side by side */
    /* ties fade: a year apart takes away a quarter of what was there; the dead and the gone are let go */
    if (S.tickNo % 4 === 0) for (const a of P) { if (!a.ties) { a.ties = {}; continue; } for (const id in a.ties) { const b = S.byId.get(+id); const fade = a.ties[id] < 0 && presiding() ? 0.5 : 0.25, v = a.ties[id] * (1 - fade * dt * 4); if (!b || !b.alive || Math.abs(v) < 0.02) delete a.ties[id]; else a.ties[id] = v; } }   /* an elder's hearing makes a grudge fade twice as fast */
  }
  function describe(a) {
    if (!a.d.people || !a.name) return '';
    const age = Math.floor(a.age), p = S.byId.get(a.partner), kids = childrenOf(a).map(b => b.name);
    const what = a.job && a.age >= GROWN && a.age <= 46 ? (/^[aeiou]/.test(a.job) ? 'an ' : 'a ') + a.job : a.age < 2 ? 'a baby' : a.age < SMALL ? 'a small child' : a.age < GROWN ? 'a child, learning to '
        + craftOf(a) : a.age > 46 ? 'an elder' : 'a ' + CRAFT_NAME[craftOf(a)];
    const glad = (a.joy || 0) > 0.7 && a.e > 0.6 && a.grief < 0.2;
    const mood = a.grief > 0.2 ? 'grieving' : glad && a.act && LIKES[a.act.like] ? 'happy, ' + (a.fem ? 'she ' : 'he ') + LIKES[a.act.like].says : glad ? 'happy' : a.mood === 'afraid' ? 'afraid' : a.e < 0.3 ? 'hungry' : a.mood === 'cold' ? 'cold' : a.e > 0.8 ? 'content' : 'getting by';
    const mom = S.byId.get(a.mom), dad = S.byId.get(a.dad), par = [mom, dad].filter(q => q && q.alive).map(q => q.name);
    const hh = homeSite(a),
      keeps = hh && hh.members ? ' The household of ' + hh.members + ' has ' + (hh.larder > hh.members * 1.5 ? 'a full larder' : hh.larder > hh.members * 0.5
          ? 'enough put by' : 'an empty larder') + (hh.fields ? ' and ' + hh.fields + ' field' + (hh.fields > 1 ? 's' : '') : '') + '.' : '';
    const fr = friendsOf(a).map(b => b.name), friends = fr.length ? ' Friends: ' + fr.join(', ') + '.' : '';
    const bored = hh && hh.larder > 0.5 && variety(hh) < 0.25 ? ' Tired of eating the same thing every day.' : '';
    const lore = a.know && Object.keys(a.know).length ? ' Knows ' + Object.keys(a.know).map(k => HERBS[HERB_USE[HERBS.find(q => q && q.k === k).use]].says).join(', ') + '.' : '';
    const wit = a.found && a.found.length ? ' Worked out ' + a.found.join(', ') + '.' : '';
    const deals = a.trader ? ' Carries goods between peoples.' : '';
    const cur = a.curious > 0.85 ? ' Curious about everything.' : '';
    const hold = (a.greed || 0) > 0.6 ? ' Holds tight to what is theirs.' : (a.greed || 0) < 0.05 && a.age >= GROWN ? ' Open-handed.' : '';
    const creed = !(a.faith > 0.25) ? '' : a.faith > 0.5 ? (a.trust > 0.2 ? ' Believes ' + (S.tribe.godName || 'someone') + ' watches over the place, and is glad of it.' : a.trust < -0.2 ? ' Believes ' + (S.tribe.godName || 'something') + ' watches the place, and fears it.' : ' Believes ' + (S.tribe.godName ? S.tribe.godName + ' is there.' : 'there is someone there.')) : ' Has seen things move that nobody touched.';
    return a.name + ', ' + age + ', ' + what + '. ' + (p && p.alive ? (a.fem ? 'Her' : 'His') + ' partner is ' + p.name + '. ' : a.age >= WED ? 'On ' + (a.fem ? 'her' : 'his') + ' own. ' : '')
      + (kids.length ? 'Children: ' + kids.join(', ') + '. ' : '') + (a.age < WED && par.length ? 'Child of ' + par.join(' and ') + '. ' : '') + 'Now: ' + mood + '.' + bored + friends + (a.likes && a.likes.length ? ' Loves ' + a.likes.map(k => LIKES[k].word).join(' and ') + '.' : '') + keeps + cur + wit + hold + deals + lore + creed;
  }
  // Once in each step the camp's ties are looked over: who has grown close, who needs a roof, who has no one to choose
  function society(dt) {
    const T = S.tribe, P = folk(); if (!P.length) return;
    togetherness(P, dt);
    if (YK === 1 ? S.tickNo % (TPY / 4) === 0 : S.newQuarter) prices();
    if (!DAY || S.tickNo % DAY === DAY - 2) barter(P);
    const evening = !DAY || S.tickNo % DAY === DAY - 2;
    T.kidsHungry = P.some(b => b.age < GROWN && b.e < 0.7);
    for (const q of T.sites) q.members = 0; for (const b of P) { const h = homeSite(b); if (h) h.members++; }
    // More than a household can eat before it spoils goes to the common store. A household gone short is helped first by
    // its own kin, if they have it to give.
    /* who lives under each roof, and the debts owed by each household, looked up once for the whole round */
    const byHouse = new Map(); for (const b of P) if (b.house) { let l = byHouse.get(b.house); if (!l) byHouse.set(b.house, l = []); l.push(b); }
    const inH = id => byHouse.get(id) || [];
    const greedOf = L => { let g = 0; for (const b of L) if (b.age >= GROWN && (b.greed || 0) > g) g = b.greed; return g; };
    const owes = new Map(); if (T.debts) for (const key in T.debts) { const from = +key.slice(0, key.indexOf('>')); let l = owes.get(from); if (!l) owes.set(from, l = []); l.push(key); }
    for (const q of T.sites) {
      if (!q.members) { if (q.larder > 0) moveFood(q, 'larder', T, 'store', q.larder); continue; }
      { const room = (BUILDINGS[q.was || q.kind] || {}).holds || 6;            // too many under one roof: the eldest grown child with no partner goes to make a place of their own
        if (q.members > room && S.tickNo % TPY === 5) {
          const out = P.filter(b => b.house === q.id && b.age >= WED + 1 && !b.partner && [b.mom, b.dad].some(id => {
            const par = id && S.byId.get(id);
            return par && par.alive && par.house === q.id;
          })).sort((x, y) => y.age - x.age)[0];
          if (out) {
            { const l = inH(q.id), k = l.indexOf(out); if (k >= 0) l.splice(k, 1); }
            out.house = 0;
            T.need.crowd += 1;
          }
        } }
      /* G3: what is owed is paid back first, out of plenty, before anything goes to the common store */
      if (q.larder > q.members * 1.8 && T.debts) for (const key of owes.get(q.id) || []) { const to = +key.slice(key.indexOf('>') + 1); const k = T.sites.find(h => h.id === to && h.members); if (!k) continue;
        const pay = Math.min(T.debts[key], (q.larder - q.members * 1.8) * 0.3); if (pay > 0.01) { moveFood(q, 'larder', k, 'larder', pay); T.debts[key] -= pay; T.repaid = (T.repaid || 0) + pay; } }
      /* what a household has beyond its need goes to the common store: later, and less of it, the tighter its people hold what is theirs */
      const gq = greedOf(inH(q.id));
      if (q.larder > q.members * 2.6 * (1 + 2 * gq)) { const give = (q.larder - q.members * 2.6 * (1 + 2 * gq)) * 0.3 * (1 - gq); moveFood(q, 'larder', T, 'store', give); }
      else if (q.larder < q.members * 0.25) {
        const mine = inH(q.id).slice(), full = k => k !== q && k.members && k.larder > k.members * 1.2 * (1 + greedOf(inH(k.id)));   /* a grasping house does not count itself full so soon */
        /* G3: kin first; failing kin, friends; never a stranger's household (the common store is for those) */
        const kinRoof = T.sites.find(k => full(k) && inH(k.id).some(b => mine.some(m => kin(m, b))))
          || T.sites.find(k => full(k) && inH(k.id).some(b => mine.some(m => friend(m, b) && friend(b, m))));
        if (!kinRoof && evening) {   /* nobody of their own gives: those living by a full larder that gives nothing are resented (G2) */
          for (const k of T.sites) if (k !== q && k.members && k.larder > k.members * 2 && cheb(k, q) <= PITCH * 1.5) for (const b of P) if (b.house === k.id && b.age >= WED) for (const m of mine) if (m.age >= WED) grudge(m, b, 0.08);
        }
        if (kinRoof) {
          const give = Math.min(kinRoof.larder - kinRoof.members * 1.0, q.members * 0.5);
          moveFood(kinRoof, 'larder', q, 'larder', give);
          /* remembered on both sides: a debt from the household that took to the one that gave */
          if (give > 0) { if (!T.debts) T.debts = {}; const key = q.id + '>' + kinRoof.id; if (!(key in T.debts)) { let l = owes.get(q.id); if (!l) owes.set(q.id, l = []); l.push(key); } T.debts[key] = (T.debts[key] || 0) + give; T.gifts = (T.gifts || 0) + 1;
            if (!mine.some(m => P.some(b => b.house === kinRoof.id && kin(m, b)))) T.friendGifts = (T.friendGifts || 0) + 1; }
          if (!T.gaveTold && give > 0.5) {
            T.gaveTold = true;
            const g = P.find(b => b.house === kinRoof.id && b.age >= WED), r = mine.find(b => b.age >= WED);
            if (g && r) tell(g.name + "'s household has sent food to " + r.name + "'s. One larder was empty, and they will not forget it.");
          }
        }
      }
    }
    { const wl = T.sites.find(q => q.kind === 'well' && raised(q));                     // every household walks to the fire and fetches its water, every day
      const inHouse = new Map(); for (const b of P) if (b.house) inHouse.set(b.house, (inHouse.get(b.house) || 0) + 1);
      for (const q of T.sites) if (live(q)) { const n = inHouse.get(q.id) || 0; if (!n) continue; walk(q.x, q.y, T.x, T.y, 0.02 * n); if (wl) walk(q.x, q.y, wl.x, wl.y, 0.012 * n); }
      if (!wl && T.waterAt) walk(T.x, T.y, T.waterAt % N, (T.waterAt / N) | 0, 0.01 * P.length);
      if (S.tickNo % 4 === 0) for (let i = 0; i < N * N; i++) if (tread[i] > 0) tread[i] *= 0.965; }
    for (const a of P) {
      if (a.grief > 0) a.grief = Math.max(0, a.grief - dt * 1.2 * (1 + (a.joy || 0)) * (holy() ? 1.6 : 1) * (1 + 0.6 * Math.max(0, (a.faith || 0) * (a.trust || 0))));   /* one who trusts that someone watches over them is the sooner comforted */
      /* the same food day after day wears on anyone */
      { const hm = homeSite(a); if (hm && hm.larder > 0.5 && variety(hm) < 0.25) a.joy = Math.max(0, (a.joy || 0) - dt * 0.4); }   /* the glad get over loss sooner; so do those with a shrine to mourn at */
      /* gladness: fed, warm and with their own it holds; hunger, cold and grief wear it down */
      { const pt = S.byId.get(a.partner); a.joy = clamp((a.joy || 0.5) * 0.97 + (a.e > 0.7 ? 0.012 : -0.02) + (a.mood === 'cold' ? -0.02 : 0) + (pt && pt.alive ? 0.006 : 0) - a.grief * 0.03, 0, 1); }
      if (a.partner) { const q = S.byId.get(a.partner); if (!q || !q.alive) a.partner = 0; }
      // the young learn by going along: a child picks up whatever its parents are doing
      if (a.age >= SMALL && a.age < GROWN) for (const id of [a.mom, a.dad]) {
        const q = id && S.byId.get(id);
        const k = q && q.alive && q.act && { hunt: 'hunt', fish: 'fish', gather: 'gather', build: 'build', chop: 'build', haul: 'build' }[q.act.k];
        if (k) practise(a, k, 0.006);
      }
    }
    // courting: two who are free, not kin, near in age and around the same fire of an evening grow close, and in time pair off
    if (evening) for (const a of P) {
      if (a.partner || a.age < WED || a.grief > 0.3 || !a.fem) continue;
      for (const b of P) {
        if (b.fem || b.partner || b.age < WED || b.grief > 0.3 || kin(a, b) || Math.abs(a.age - b.age) > 14 || cheb(doorOf(a), doorOf(b)) > 12) continue;   /* neighbours, not only those who happen to stand side by side */
        a.bond[b.id] = (a.bond[b.id] || 0) + R(0.05, 0.3); a.court = b.id; b.court = a.id;
        if (a.bond[b.id] >= 1) { a.partner = b.id; b.partner = a.id; a.court = b.court = 0; tell(a.name + ' and ' + b.name + ' have become a couple.');
          /* whoever else was courting her takes it hard, against the one she chose (G2) */
          for (const c of P) if (c !== b && !c.fem && c.court === a.id) { grudge(c, b, 0.8); grudge(b, c, 0.3); c.court = 0; if (!T.suitTold) { T.suitTold = true; tell(c.name + ' had hoped for ' + a.name + ' too. There is no warmth now between ' + c.name + ' and ' + b.name + '.'); } }
          {
            const withParents = q => !!q.house && [q.mom, q.dad].some(id => {
              const par = id && S.byId.get(id);
              return par && par.alive && par.house === q.house;
            });   /* a couple wants a roof of its own: whoever still lives with their parents leaves; if one already keeps house, the other moves in */
            const la = withParents(a), lb = withParents(b);
            if (la && (lb || !b.house)) a.house = 0;
            if (lb && (la || !a.house)) b.house = 0;
            if (la && !lb && b.house) a.house = b.house;
            if (lb && !la && a.house) b.house = a.house;
          }
          S.fx.push({ kind: 'pair', a: a.id, b: b.id }); }
        break;
      }
    }
    // a roof for every household: a couple, or one alone with children, claims a finished house that nobody has
    for (const a of P) {
      if (a.age < WED) {
        const par = S.byId.get(a.mom) || S.byId.get(a.dad);
        const live = [a.mom, a.dad].map(id => S.byId.get(id)).find(q => q && q.alive && q.house);
        a.house = live ? live.house : a.house;
        continue;
      }
      if (a.house && !T.sites.some(q => q.id === a.house && live(q))) a.house = 0;
      const q = S.byId.get(a.partner); if (!a.house && q && q.house) a.house = q.house;
      if (!a.house) {
        const free = T.sites.find(st => live(st) && !P.some(b => b.house === st.id));
        if (free) {
          a.house = free.id;
          if (q) q.house = free.id;
          tell((q ? a.name + ' and ' + q.name : a.name) + ' moved into a ' + (free.was || free.kind) + ' of their own.');
        }
      }
    }
    // no one to choose: when the grown and free have only kin around them, in time someone comes over the hills
    const held = S.levers.hold[P[0].sp];
    if (!opt.closed && S.tickNo % TPY === 0 && !(held !== undefined && P.length >= held)) {
      for (const a of P) {
        if (a.partner || a.age < WED || a.age > 40 || a.grief > 0.3) continue;
        if (P.some(b => b !== a && b.fem !== a.fem && !b.partner && b.age >= WED - 2 && !kin(a, b) && Math.abs(a.age - b.age) <= 14)) continue;
        if (rnd() < 0.45) { const [ex, ey] = edgeOfReach(), c = add(a.sp, ex, ey, clamp(a.age + R(-4, 4), WED + 1, 34), 0.9); c.fem = !a.fem; c.name = nameFor(c);
          S.fx.push({ kind: 'arrive', id: c.id, x: c.x, y: c.y }); tell('A stranger has come over the hills: ' + c.name + ', a ' + CRAFT_NAME[craftOf(c)] + '.'); break; }
      }
    }
  }
  // how many roofs are wanted: one for every roof lived in, and one for every couple or grown person who has none
  const households = () => {
    const T = S.tribe;
    let n = T.sites.filter(q => isHome(q) && q.members > 0).length;
    for (const a of folk()) if (a.age >= WED && !a.house && (!a.partner || a.fem)) n++;
    return Math.max(1, n);
  };

  /* the wild start in their groups, each where its kind would be: herds on good grazing, packs round a den well apart from each
     other, rabbits in warrens. A group is some grown ones and their young, who keep to their mothers. Not everywhere: the
     land between groups starts empty */
  for (const sp in SP) { const d = SP[sp]; if (d.people) continue; const n = opt[sp] === undefined ? Math.round((d.start || 0) * N * N / 1600) : opt[sp]; placeGroups(sp, n); }
  /* a new band of people at a place: its own fire, store, wants and knowledge; the ways and bridges of the land are everyone's */
  function newBand(x, y) { const B = newSettlement(x, y); B.band = S.tribes.length; B.road = S.tribes[0].road; B.bridged = S.tribes[0].bridged; B.fordUse = S.tribes[0].fordUse; S.tribes.push(B); return B; }
  S.tribes = [S.tribe]; S.tribe.band = 0;
  /* the founders: one band (as ever), or opt.bands of them, each at the best ground it can find well away from the others */
  for (let b = 0; b < Math.max(1, opt.bands || 1); b++) {
    const [bx, by] = campSite(b ? S.tribes : null); const B = b ? newBand(bx, by) : S.tribe;
    B.x = bx; B.y = by; S.tribe = B; folkList = null;
    for (const sp in SP) if (SP[sp].people) {
      const n = opt[sp] === undefined ? SP[sp].start : opt[sp];
      for (let k = 0; k < n; k++) add(sp, bx, by, 18 + k * 2, 1);
      if (opt.family) {
        const mom = S.agents[S.agents.length - 1];
        for (const c of [add(sp, bx, by, 5, 1), add(sp, bx, by, 0.9, 1)]) {
          c.mom = mom.id;
          c.dad = mom.partner;
        }
      }
    }
  }
  for (const B of S.tribes) { const lead = S.agents.find(a => a.d.people && (a.band || 0) === B.band); if (lead && !B.name) { let nm = lead.name + "'s people", k = nm, n = 2; while (S.tribes.some(o => o.name === k)) k = nm + ' the ' + ['', '', 'second', 'third', 'fourth', 'fifth'][Math.min(5, n++)]; B.name = k; } }
  /* the founders arrive with no roof over any household: they feel it from the first night (the want of a roof is otherwise
     reckoned at the turn of the year) */
  function arriveRoofless(B) { S.tribe = B; folkList = null; B.need.crowd = Math.max(B.need.crowd || 0, households() - B.sites.length); }
  for (const B of S.tribes) arriveRoofless(B);
  S.tribe = S.tribes[0]; folkList = null;
  /* one who leaves the valley for good: not a death, nobody grieves; the view lets them go */
  const leave = a => { if (!a.alive) return; a.alive = false; a.left = true; folkList = null; S.stat.left = (S.stat.left || 0) + 1; S.fx.push({ kind: 'leave', sp: a.sp, id: a.id, x: a.x, y: a.y }); };
  const die = (a, why, by) => {
    if (S.ask && S.ask.id === a.id) S.ask = null;
    if (!a.alive) return;
    a.alive = false;
    folkList = null;
    if (why === 'eaten' || why === 'hunted' || why === 'killed by people') sound(a.x, a.y, 4, 'kill');
    { const k = by && S.byId.get(by); S.fx.push({ kind: 'death', sp: a.sp, x: a.x, y: a.y, why, id: a.id, by: by || 0, kx: k ? k.x : -1, ky: k ? k.y : -1 }); }   /* where the killer stood when it struck */
    const k = a.sp + ':' + why;
    S.deaths[k] = (S.deaths[k] || 0) + 1;
    /* a beast killed by people leaves its skin and its bones to the band of whoever killed it: a big one a hide by its size (a deer 1, a cow 1.5), a small one a tenth */
    if (!a.d.people && (why === 'hunted' || why === 'snared' || why === 'slaughtered' || why === 'killed by people')) { const kb = by && S.byId.get(by), B = (kb && kb.d.people && S.tribes.find(X => X.band === (kb.band || 0))) || S.tribe, m = bodyOf(a), g = m >= 3 ? m / 4.5 : 0.1; B.hides = (B.hides || 0) + g; B.bone = (B.bone || 0) + g; }
    if (a.d.people && (why === 'hunger' || why === 'cold and hunger')) {
      /* where the starved lived, against where households live: is hunger worst at the edge? */
      const T = S.tribe, h = homeSite(a), homes = T.sites.filter(q => live(q) && q.members > 0);
      if (h && homes.length > 1) { S.stat.starveD += cheb(h, T); S.stat.starveRef += homes.reduce((p, q) => p + cheb(q, T), 0) / homes.length; S.stat.starveN++; }
    }
    if (a.d.people) {
      S.tribe.dead++;
      /* a child dead before it is grown: its parents remember it, and the place counts it against the children born */
      if (a.age < GROWN) { S.tribe.kidDied += 1; for (const pid of [a.mom, a.dad]) { const p = pid && S.byId.get(pid); if (p && p.alive) p.lostKids = (p.lostKids || 0) + 1; } }
      if (why === 'eaten') { S.tribe.threat += 2; { const k = by && S.byId.get(by); if (k) for (const b of folk()) if (b !== a && b.age >= b.d.mature && b.age <= 50 && (b.partner === a.id || kin(a, b) || friend(a, b))) { b.avenge = k.id; b.avengeT = S.t + 0.3; } } const w = S.tribe.watcher && S.byId.get(S.tribe.watcher); if (w && w !== a) for (const b of folk()) if (b !== w && (b.partner === a.id || kin(a, b))) grudge(b, w, 1.0); }   /* the one on watch is blamed (G2) */
      if (why === 'hunger' || why === 'cold and hunger') S.tribe.need.hunger += 0.4;
      if (why !== 'eaten' && why !== 'struck') S.tribe.need.loss += 1;
      if (a.name) { const near = folk().filter(b => b !== a && (b.partner === a.id || kin(a, b))); for (const b of near) { b.grief = S.tribe.skills.grave ? 0.8 : 1; if (b.partner === a.id) b.partner = 0; }
        const how = { 'old age': 'has died, full of years',
          eaten: 'was taken by a wolf',
          drowned: 'drowned in the flood',
          burned: 'died in the fire',
          struck: 'was struck down',
          hunger: 'starved',
          'cold and hunger': 'died of cold and hunger', fever: 'died of a fever', 'killed in a raid': 'was killed in a raid', childbirth: 'died in childbirth', 'at birth': 'did not live through the birth' }[why] || 'has died';
        tell(a.name + ' ' + how + '.' + (near.length ? ' ' + near.slice(0, 3).map(b => b.name).join(', ') + (near.length > 1 ? ' mourn.' : ' mourns.') : '')); }
    }
    // a kill is seen: those of its kind nearby stay wary of that kind of hunter for most of a year
    if (why === 'eaten' || why === 'hunted') { const k = by && S.byId.get(by); if (k) for (const b of S.agents) if (b.alive && b.sp === a.sp && cheb(b, a) <= 6) { b.fear = 1; b.fearSp = k.sp; } }
  };
  function nearest(a, r, ok) {
    let best = null, bd = r + 0.01;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = a.x + dx, y = a.y + dy; if (x < 0 || y < 0 || x >= N || y >= N) continue;
      for (const b of cells[I(x, y)]) { if (!b.alive || b === a || !ok(b)) continue; const d = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)); if (d < bd) { bd = d; best = b; } }   /* where it is now: the cells were filled at the start of the step, and it may have moved since */
    }
    return best;
  }
  // every living creature within r tiles that passes ok (from the per-tile lists, not the whole world)
  function around(a, r, ok) {
    const out = [];
    for (let y = Math.max(0, a.y - r); y <= Math.min(N - 1, a.y + r); y++) for (let x = Math.max(0, a.x - r); x <= Math.min(N - 1, a.x + r); x++) for (const b of cells[I(x, y)]) if (b.alive && b !== a && ok(b)) out.push(b);
    return out;
  }
  // the tiles under crop, gathered once each sowing (and after a load) rather than searched for every step
  let fieldList = null;
  /* the sown tiles of the band whose turn it is: with several bands, those belonging to its own households */
  const fieldTiles = () => { if (!fieldList) { fieldList = []; const mine = S.tribes.length > 1 ? new Set(S.tribe.sites.map(q => q.id)) : null; for (let i = 0; i < N * N; i++) if (field[i] && (!mine || mine.has(owner[i]))) fieldList.push(i); } return fieldList; };
  // like nearest, but each candidate's distance is shifted by a bias: a way to prefer the weak, the young, the unwary
  function nearestBy(a, r, ok, bias) {
    let best = null, bd = 1e9;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = a.x + dx, y = a.y + dy; if (x < 0 || y < 0 || x >= N || y >= N) continue;
      for (const b of cells[I(x, y)]) { if (!b.alive || b === a || !ok(b)) continue; const c = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)); if (c > r) continue; const d = c + bias(b); if (d < bd) { bd = d; best = b; } }
    }
    return best;
  }
  // what cannot be walked onto: water, and for anything on four legs that is not led, a closed fence met from the outside
  const within = a => { const w = S.tribe.wall; return !!w && a.x > w.x0 && a.x < w.x1 && a.y > w.y0 && a.y < w.y1; };
  const shut = (a, x, y) => { const i = I(x, y); if (water[i] && !bridgeTiles()[i]) return true; const T = S.tribe; return !!(T.fence && T.fence[i] && !a.d.people && !a.tame && (T.fence[i] === 2 || !within(a))); };
  /* E3: the tiles each person passed through in the last step, in order, for the view to walk them along. Kept beside the
     state, not in it: a save does not carry it, and nothing in the simulation reads it */
  const trails = new Map(); let trailA = null, trailNow = null;
  const trailStep = a => { if (a === trailA) { const t = I(a.x, a.y); if (trailNow[trailNow.length - 1] !== t) trailNow.push(t); } };
  function stepTo(a, tx, ty, n) {
    tx = clamp(tx, 0, N - 1); ty = clamp(ty, 0, N - 1);
    for (let k = 0; k < n; k++) {
      const dx = Math.sign(tx - a.x), dy = Math.sign(ty - a.y); if (!dx && !dy) { a.via = null; return; }
      /* a person who found the straight way shut by water goes round by the way they worked out, step by step, until there */
      if (a.via && a.via.g === I(tx, ty) && a.via.path.length) { const t = a.via.path.shift(); if (!shut(a, t % N, (t / N) | 0)) { a.x = t % N; a.y = (t / N) | 0; trailStep(a); continue; } a.via = null; }
      let nx = clamp(a.x + dx, 0, N - 1), ny = clamp(a.y + dy, 0, N - 1);
      if (a.d.people && (shut(a, nx, ny) || (nx !== a.x && ny !== a.y && (shut(a, nx, a.y) || shut(a, a.x, ny))))) {
        const rt = route(a.x, a.y, tx, ty, a, 240); if (rt.tiles && rt.tiles.length) { a.via = { g: I(tx, ty), path: rt.tiles.slice() }; if (a.via.path[0] === I(a.x, a.y)) a.via.path.shift(); if (a.via.path.length) { k--; continue; } }
      }
      if (shut(a, nx, ny)) {
        if (!shut(a, nx, a.y)) ny = a.y; else if (!shut(a, a.x, ny)) nx = a.x; else {
          nx = clamp(a.x + ((rnd() * 3) | 0) - 1, 0, N - 1);
          ny = clamp(a.y + ((rnd() * 3) | 0) - 1, 0, N - 1);
          if (shut(a, nx, ny)) return;
        }
      }
      /* no squeezing through the corner between two shut tiles: a diagonal step needs both sides open */
      if (nx !== a.x && ny !== a.y && (shut(a, nx, a.y) || shut(a, a.x, ny))) { if (!shut(a, nx, a.y)) ny = a.y; else if (!shut(a, a.x, ny)) nx = a.x; else return; }
      a.x = nx; a.y = ny; trailStep(a);
    }
  }
  // ---- routes (E1). The way a body actually goes from one tile to another: over dry ground and bridges, never over open
  // water, round a closed fence unless it is a person or led; a made road is quicker going. A* over tiles, diagonal steps only
  // where both sides are open. If the goal cannot be reached, the route goes to the reachable tile nearest it.
  let bridgeSet = null, bridgeKeys = -1;
  function bridgeTiles() { const T = S.tribe, k = Object.keys(T.bridged || {}).length; if (bridgeSet && k === bridgeKeys) return bridgeSet; bridgeSet = new Uint8Array(N * N); for (const f of fords) if (T.bridged[f.key]) for (const t of f.tiles) bridgeSet[t] = 1; bridgeKeys = k; return bridgeSet; }
  const ROUTE_G = new Float64Array(N * N), ROUTE_FROM = new Int32Array(N * N), ROUTE_SEEN = new Int32Array(N * N); let routeGen = 0;
  function route(x0, y0, x1, y1, a, maxCost) {
    const T = S.tribe, br = bridgeTiles(), s0 = I(clamp(x0, 0, N - 1), clamp(y0, 0, N - 1)), goal = I(clamp(x1, 0, N - 1), clamp(y1, 0, N - 1)), gx = goal % N, gy = (goal / N) | 0;
    const fenced = a && T.fence && !a.d.people && !a.tame && !within(a) ? T.fence : null, open = j => (!water[j] || br[j]) && !(fenced && fenced[j]);
    const hcost = j => { const dx = Math.abs(j % N - gx), dy = Math.abs(((j / N) | 0) - gy); return 0.67 * (Math.max(dx, dy) + 0.41 * Math.min(dx, dy)); };
    /* across open ground the way is simply straight: walked tile by tile, a diagonal step only where both sides are open */
    { let x = s0 % N, y = (s0 / N) | 0, ok = true, cost = 0; const line = [];
      while (x !== gx || y !== gy) { const dx = Math.sign(gx - x), dy = Math.sign(gy - y), sx = Math.abs(gx - x) * 2 >= Math.abs(gy - y) ? dx : 0, sy = Math.abs(gy - y) * 2 >= Math.abs(gx - x) ? dy : 0;
        const nx = x + sx, ny = y + sy, j = I(nx, ny); if (!open(j) || (sx && sy && (!open(I(nx, y)) || !open(I(x, ny))))) { ok = false; break; }
        cost += (sx && sy ? 1.41 : 1) * (T.road[j] ? 0.67 : 1); x = nx; y = ny; line.push(j); }
      if (ok) return { tiles: line, reached: true, cost }; }
    routeGen++; const heap = ROUTE_HEAP; heap.clear(); const push = (j, k) => heap.push(k, j);
    ROUTE_SEEN[s0] = routeGen; ROUTE_G[s0] = 0; ROUTE_FROM[s0] = -1; push(s0, hcost(s0));
    let best = s0, bh = hcost(s0), found = false;
    while (heap.size) {
      const fk = heap.topK(), c = heap.pop(); if (c === goal) { found = true; break; }
      if (maxCost !== undefined && fk > maxCost) break;   /* nothing left that could arrive within the cost asked for */
      const cx = c % N, cy = (c / N) | 0, h = hcost(c); if (h < bh) { bh = h; best = c; }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const j = I(nx, ny); if (!open(j) || (dx && dy && (!open(I(nx, cy)) || !open(I(cx, ny))))) continue;
        const g = ROUTE_G[c] + (dx && dy ? 1.41 : 1) * (T.road[j] ? 0.67 : onWay(nx, ny) ? 0.85 : 1);
        if (ROUTE_SEEN[j] === routeGen && ROUTE_G[j] <= g) continue;
        ROUTE_SEEN[j] = routeGen; ROUTE_G[j] = g; ROUTE_FROM[j] = c; push(j, g + hcost(j));
      }
    }
    const end = found ? goal : best, tiles = []; for (let c = end; c !== s0 && c >= 0; c = ROUTE_FROM[c]) tiles.push(c); tiles.reverse();
    return { tiles, reached: found, cost: found ? ROUTE_G[goal] : Infinity };
  }
  /* which pieces of ground hang together for a person (dry land and bridges; a diagonal step needs both sides open, so only
     side-by-side tiles join pieces): worked out at most once a step, and only when asked. reachable() says exactly what
     route(...).reached says for a person when no cost limit is set */
  const PIECE = new Int32Array(N * N), PIECE_Q = new Int32Array(N * N); let pieceTick = -1, pieceBr = null;
  function reachable(x0, y0, x1, y1) {
    const br = bridgeTiles(); if (pieceTick !== S.tickNo || pieceBr !== br) { pieceTick = S.tickNo; pieceBr = br; PIECE.fill(-1); let id = 0;
      for (let s0 = 0; s0 < N * N; s0++) { if (PIECE[s0] >= 0 || (water[s0] && !br[s0])) continue; let h = 0, t = 0; PIECE_Q[t++] = s0; PIECE[s0] = id;
        while (h < t) { const c = PIECE_Q[h++], cx = c % N; for (const j of [cx > 0 ? c - 1 : -1, cx < N - 1 ? c + 1 : -1, c >= N ? c - N : -1, c < N * N - N ? c + N : -1]) if (j >= 0 && PIECE[j] < 0 && (!water[j] || br[j])) { PIECE[j] = id; PIECE_Q[t++] = j; } }
        id++; } }
    const a = I(clamp(x0, 0, N - 1), clamp(y0, 0, N - 1)), b = I(clamp(x1, 0, N - 1), clamp(y1, 0, N - 1));
    if (a === b) return true; if (PIECE[b] < 0) return false; if (PIECE[a] >= 0) return PIECE[a] === PIECE[b];
    /* standing in the water: any open tile one step away will do (a diagonal step only where both sides are open) */
    const ax = a % N, ay = (a - ax) / N, op = j => PIECE[j] >= 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = ax + dx, ny = ay + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const j = ny * N + nx; if (!op(j) || (dx && dy && (!op(ay * N + nx) || !op(ny * N + ax)))) continue; if (PIECE[j] === PIECE[b]) return true; }
    return false; }
  const roam = (a, r, n) => stepTo(a, a.x + ((rnd() * (2 * r + 1)) | 0) - r, a.y + ((rnd() * (2 * r + 1)) | 0) - r, n);

  // ---- homes: an animal with a home trait keeps a burrow or den, shares it with its kind, and digs a new one when it is full or too far
  /* what the people have learned of wolves from meeting them (0 to 1): how they test the weak and the alone, and give way to a
     crowd and a fire. It is learned from every meeting and most from the dead */
  function learnWolf(k) { const T = S.tribe, was = T.lore || 0; T.lore = Math.min(1, was + k);
    if (was < 0.5 && T.lore >= 0.5) tell('The people know the wolf now: it tests the weak and the one alone, and gives way to a crowd. Two stand together against it, and the children are kept close.'); }
  /* a fight with a wolf, people with sticks and stones on one side: the more of them, the likelier it dies; while it lives it
     may kill one of them */
  function fightWolf(a, w, band) {
    const T = S.tribe, lore = T.lore || 0;
    const pKill = Math.min(0.85, 0.2 * band * (1 + 0.5 * lore) * (0.6 + 0.8 * a.skill.hunt)), pHurt = 0.35 * (1 - 0.5 * lore);
    if (rnd() < pKill) { die(w, 'killed by people', a.id); practise(a, 'hunt'); S.stat.drivenKilled = (S.stat.drivenKilled || 0) + 1; learnWolf(0.05); return; }
    w.fear = 1; w.fearSp = a.sp; S.stat.drivenOff = (S.stat.drivenOff || 0) + 1;
    if (rnd() < pHurt) { const near = around(w, 1, b => b.alive && b.d.people); const v = near.length ? near[(rnd() * near.length) | 0] : a; die(v, 'eaten', w.id); S.stat.fightDeaths = (S.stat.fightDeaths || 0) + 1; }
  }
  const PACK_MAX = 7;   /* wolves to a den; the grown young of a bigger pack go off to find ground of their own */
  function homeOf(a) {
    let h = a.home && S.homes.get(a.home); if (h) return h;
    let bd = a.d.home === 'den' ? 22 : 9;
    for (const q of S.homes.values()) {
      if (q.sp !== a.sp || q.n >= (a.d.home === 'den' ? PACK_MAX : 10)) continue;
      const d = Math.max(Math.abs(q.x - a.x), Math.abs(q.y - a.y));
      if (d < bd) {
        bd = d;
        h = q;
      }
    }
    /* a den is not dug where people live: the smell of the fire and the noise keep a pack off (a burrow is small enough not to care) */
    if (!h && a.d.home === 'den' && (Math.max(Math.abs(a.x - S.tribe.x), Math.abs(a.y - S.tribe.y)) < 12 || S.tribe.sites.some(q => Math.max(Math.abs(a.x - q.x), Math.abs(a.y - q.y)) < 8))) return null;
    /* nor a burrow in the middle of a village: the small ones dig out where the ground is quiet */
    if (!h && a.d.home !== 'den' && S.popPeople && (Math.hypot(a.x - S.tribe.x, a.y - S.tribe.y) < 8 || nearBuilt(I(a.x, a.y)))) return null;
    /* a young wolf that leaves a full pack digs its own den only off every other pack's ground */
    if (!h && a.d.home === 'den' && [...S.homes.values()].some(q => q.kind === 'den' && Math.max(Math.abs(q.x - a.x), Math.abs(q.y - a.y)) < (a.d.territory || 14))) { roam(a, 4, a.d.speed + 1); return null; }
    if (!h) { if (water[I(a.x, a.y)] || field[I(a.x, a.y)]) return null; h = { id: S.nextId++, sp: a.sp, kind: a.d.home, x: a.x, y: a.y, n: 0, emptyT: 0 }; S.homes.set(h.id, h); }
    a.home = h.id; h.n++; return h;
  }
  const atHome = (a, h) => a.x === h.x && a.y === h.y;
  // ---- eating plants: grass down to what the mouth can reach, fruit, young trees
  function forage(a, d, dt, anc, stay) {
    let got = 0; const need = Math.min((d.bite || 4) * dt * (d.social === 'herd' ? S.dayK : 1), 1.05 - a.e), sz = gut(d), fl = mouth(d);
    for (let q = 0; q < (sz > 1 ? 9 : 5) && got < need; q++) {
      const x = q ? clamp(a.x + ((rnd() * 3) | 0) - 1, 0, N - 1) : a.x, y = q ? clamp(a.y + ((rnd() * 3) | 0) - 1, 0, N - 1) : a.y, j = I(x, y); if (water[j]) continue;
      const onCrop = field[j] && !a.tame && S.tribe.sown && !S.tribe.resting;   /* a standing crop is food like any other: what is eaten of it is gone from the harvest */
      const open = 1 - snowBlock(j, d.mass);
      if (d.eats.grass) { const g = grass[j], cv = 1.2 / sz; if (g > fl) { const take = Math.min((need - got) / cv, (g - fl) * 0.5 * open); grass[j] -= take; got += take * cv;
        if (onCrop && take > 0) { const h = S.tribe.sites.find(q => q.id === owner[j]); const lost = take * FIELD_YIELD; S.stat.cropEaten = (S.stat.cropEaten || 0) + lost; if (h) h.raided = (h.raided || 0) + lost; } } }
      if (got < need && d.eats.fruit && fruit[j] > 0.02) { const cv = 1.5 / sz, take = Math.min((need - got) / cv, fruit[j] * 0.5); fruit[j] -= take; got += take * cv; }
      if (got < need && d.eats.browse && tree[j] > 0.02 && tree[j] < 0.5) { const cv = 3 / sz, take = Math.min((need - got) / cv, tree[j] * 0.25, 0.03); tree[j] -= take; got += take * cv; }
      /* in the woods: leaves and twigs of grown trees within reach, a little at a time, at a little cost to the tree */
      else if (got < need && d.eats.browse && tree[j] >= 0.5) { const take = Math.min(need - got, 0.015 * d.eats.browse); got += take; tree[j] -= take * 0.1; }
    }
    a.e += got;
    if (got < need * 0.7 && !stay) {                                  // not enough here: look further, but not far from home or the group
      let bx = a.x, by = a.y, bs = -1;
      for (let k = 0; k < 6; k++) {
        const x = clamp(a.x + ((rnd() * 7) | 0) - 3, 0, N - 1), y = clamp(a.y + ((rnd() * 7) | 0) - 3, 0, N - 1), j = I(x, y);
        if (water[j]) continue;
        let sc = (d.eats.grass ? grass[j] * (1 - snowBlock(j, d.mass)) : 0) + (d.eats.fruit ? fruit[j] : 0) + rnd() * 0.05;
        /* prey keep near cover, the more so once something has frightened them; browsers find food in the woods as well */
        if (!d.eats.meat && !a.tame) sc += cover(j) * (0.25 + (a.fear || 0) * 0.5) + (d.eats.browse ? Math.min(1, tree[j]) * 0.15 : 0);
        /* and the timid big ones keep away from where people live: the smell of smoke, the dogs, the noise */
        if (!d.eats.meat && !a.tame && S.popPeople) { const dc = Math.hypot(x - S.tribe.x, y - S.tribe.y), r0 = (10 + Math.sqrt(S.tribe.sites.length) * 2) * (d.mass >= 1 ? 1 : 0.6); if (dc < r0) sc -= (1 - dc / r0) * 0.8; if (nearBuilt(j)) sc -= 0.6; }   /* the small ones too, if less far; and none among the houses */
        if (anc) sc -= Math.max(0, Math.max(Math.abs(x - anc.x), Math.abs(y - anc.y)) - anc.r) * 0.02;
        if (sc > bs) {
          bs = sc;
          bx = x;
          by = y;
        }
      }
      stepTo(a, bx, by, d.speed + 1);
    }
    return got;
  }
  // ---- eating fish: only from the water's edge, and not through ice
  function fishing(a, d, dt) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = a.x + dx, y = a.y + dy; if (x < 0 || y < 0 || x >= N || y >= N) continue; const j = I(x, y);
      if (water[j] && fish[j] > 0.1 && tempAt(j) > -3) { const take = Math.min(fish[j] * 0.4, (1.1 - a.e) * d.mass / 3); fish[j] -= take; a.e += take * 3 / d.mass; return true; }
    }
    return false;
  }
  const herdSize = a => {
    let c = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const x = a.x + dx, y = a.y + dy;
      if (x < 0 || y < 0 || x >= N || y >= N) continue;
      for (const b of cells[I(x, y)]) if (b.alive && b !== a && b.sp === a.sp) c++;
    }
    return c;
  };
  const onHunt = b => b.act && (b.act.k === 'stalk' || b.act.k === 'chase' || b.act.k === 'hunt' || b.act.k === 'kill');
  // ---- eating meat: find a body small enough, close in, and try
  function hunt(a, d, dt) {
    const prey = nearestBy(a, d.sense, b => {
      if (b.hidden || !canTake(a, b)) return false;
      if (S.popPeople >= 3 && a.e > 0.3 && cheb(b, S.tribe) <= 3) return false; if (S.night && S.tribe.skills.nightfire && a.e > 0.15 && cheb(b, S.tribe) <= 3) return false;   // nothing hunts inside a peopled camp unless it is starving
      /* people are feared, not hunted: a wolf goes for a band of grown people only when starving, but for a child or someone
         alone once it is hungry */
      if (b.d.people && a.e > (b.age < b.d.mature || !nearest(b, 2, c => c.alive && c.sp === b.sp && c.age >= c.d.mature) ? 0.6 : 0.3)) return false;
      if (S.tribe.fence && within(b) && !within(a)) return false;                  // nor through a closed fence
      const j = I(b.x, b.y);
      if (bodyOf(b) > d.mass) {                                       // bigger than me: only when desperate, or when it is alone in thick cover
        if (!(a.e < 0.3 || (a.e < 0.65 && tree[j] > 0.55))) return false;
        if (nearest(b, 1, c => c.sp === b.sp)) return false;
      }
      // the young are guarded: not worth it while a grown one too big to fight stands beside them
      if (b.age < b.d.mature && nearest(b, 1, c => c.sp === b.sp && c.age >= c.d.mature && c.d.mass > d.mass)) return false;
      return rnd() > cover(j) * 1.1 + hideBonus(b);
    }, b => (b.age < b.d.mature || b.age > b.life * 0.8 || b.e < 0.4) ? -2 : 0);   // the young, the old and the starved are taken first
    if (!prey) return false;
    a.act = { k: cheb(prey, a) > 2 ? 'stalk' : 'chase', id: prey.id };
    stepTo(a, prey.x, prey.y, d.speed);
    if (cheb(prey, a) <= 1) {
      const j = I(prey.x, prey.y), pm = bodyOf(prey), together = d.social === 'pack' && nearest(a, 3, b => b.sp === a.sp) ? 1.6 : 1;
      const watched = prey.d.social === 'herd' && herdSize(prey) >= 2 ? (nearest(prey, 3, c => c.sp === prey.sp && (c.watch === S.tickNo - 1
          || c.watch === S.tickNo)) ? 0.35 : 0.55) : 1;                 // many eyes
      const p = 0.42 * (pm < 1 ? 0.72 : 1) * Math.pow(Math.min(1, d.mass / pm), 5) * together * watched * (1 - cover(j)) * TPY * dt * 1.6;
      let defend = 0; if (prey.d.people) { defend = around(prey, 2, b => b.alive && b.d.people && b !== prey && b.age >= b.d.mature).length; learnWolf(0.01); }
      if (prey.d.people && defend && rnd() < Math.min(0.85, 0.2 * defend * (1 + 0.5 * (S.tribe.lore || 0)))) { die(a, 'killed by people', prey.id); S.stat.drivenKilled = (S.stat.drivenKilled || 0) + 1; learnWolf(0.05); return true; }
      if (rnd() < p / (1 + 0.5 * defend)) {
        if (prey.d.people) learnWolf(0.1);
        die(prey, 'eaten', a.id); const meal = pm / d.mass; a.act = { k: 'kill', id: prey.id, x: prey.x, y: prey.y };
        const pk = d.social === 'pack' ? around(a, 5, b => b.sp === a.sp) : [];
        for (const b of pk) b.feedAt = { x: prey.x, y: prey.y };                    // the pack comes to the kill
        a.e = Math.min(1.25, a.e + meal * (pk.length ? 0.45 : 1)); for (const b of pk) b.e = Math.min(1.25, b.e + meal * 0.55 / pk.length);
      }
    }
    return true;
  }
  // where an animal's day is anchored: its home, or else the middle of its group
  function anchorOf(a, d, h) {
    if (h) return { x: h.x, y: h.y, r: d.home === 'den' ? 8 : 5 };
    if (d.social === 'herd' || d.social === 'pack') {
      let sx = 0, sy = 0, c = 0;
      for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
        const x = a.x + dx, y = a.y + dy;
        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        for (const b of cells[I(x, y)]) if (b.alive && b !== a && b.sp === a.sp) {
          sx += x;
          sy += y;
          c++;
        }
      }
      if (c) return { x: Math.round(sx / c), y: Math.round(sy / c), r: 1 };
      /* alone: it goes looking for others of its kind, as far as it can see and a little further */
      const o = nearest(a, d.sense * 3, b => b.sp === a.sp && b.alive); if (o) return { x: o.x, y: o.y, r: 2 };
    }
    return null;
  }
  const off = (a, p) => Math.max(Math.abs(a.x - p.x), Math.abs(a.y - p.y));
  // rest where it belongs: beside the burrow, in the den's lee, or lying in the middle of the herd
  function settle(a, d, anc, k) { if (anc && off(a, anc) > anc.r) stepTo(a, anc.x, anc.y, d.speed); a.act = { k, x: a.x, y: a.y }; }
  // ---- one behaviour for every animal; the traits decide which parts ever fire
  function animal(a, d, dt) {
    if (a.tame) {                                                    // raised among people: it keeps to the camp, is fed in hard times, and works
      const T = S.tribe; if (!S.popPeople) { a.tame = false; } else {
        /* F5: they keep to the pen if one stands, else to the camp; fed only by someone who herds them (the herder's work, at the pen),
           and with a herder they are led further out to graze */
        const pen = standing('pen'), home = pen || T, herded = !!pen && folk().some(b => b.job === 'herder');
        if (a.cart >= S.tickNo - 1 && !S.night) { a.act = { k: 'cart', j: a.cartJ }; return; }
        if (cheb(a, home) > (herded ? 10 : 3) || S.night) stepTo(a, home.x, home.y, 2);   /* a herded herd has the pasture round the pen */
        if (S.night) { a.act = { k: 'sleep', x: a.x, y: a.y }; return; }
        /* a tame beast going thin by the camp is given hay from the stack, pen or no pen: the people will not watch it starve */
        /* a beast going thin walks back to where it is fed, and there it is given hay from the stack, herder or none, pen or no pen: the people will not watch it starve */
        if (a.e < 0.5 && cheb(a, home) > 2) stepTo(a, home.x, home.y, 2);
        if (a.e < 0.5 && T.hay > 0 && cheb(a, home) <= 3) { const t = Math.min(T.hay, (0.85 - a.e) / 1.5); T.hay -= t; a.e += t * 1.5; }
        /* a herded beast moves on over the pasture to where the grass is; one kept by the camp stays put */
        if (a.e < 0.95) forage(a, d, dt, { x: home.x, y: home.y, r: herded ? 10 : 3 }, !herded); a.act = { k: 'graze', x: a.x, y: a.y }; return;
      }
    }
    // fear: whatever could eat it is fled from when close; from further off when it is plainly hunting and can be seen,
    // or when one of its kind was lately killed by that sort of hunter
    const onWatch = a.watch === S.tickNo - 1;                          // it spent the last while with its head up
    const threat = (d.eats.meat && a.e < 0.3) ? null : nearest(a, onWatch ? d.sense + 1 : Math.min(d.sense, 4), b => {
      if (b.hidden || !canTake(b, a) || b.d.mass <= bodyOf(a) * 0.8) return false;
      if (cheb(b, a) <= 2 || (a.fear > 0 && a.fearSp === b.sp)) return true;
      return onHunt(b) && (onWatch || rnd() > cover(I(b.x, b.y)));
    });
    const h = d.home ? homeOf(a) : null;
    if (!threat && d.social === 'herd') {                              // one startled deer starts the herd
      const m = nearest(a, 3, b => b.sp === a.sp && b.act && b.act.k === 'flee' && !b.act.alarm);
      if (m) { a.mood = 'afraid'; a.act = { k: 'flee', id: m.act.id, alarm: 1 }; stepTo(a, a.x + (a.x - m.act.fx) * 3, a.y + (a.y - m.act.fy) * 3, d.speed); return; }
    }
    // the din of people: anything big enough to be hunted, and any hunter with a full belly, keeps its distance from it.
    // A camp asleep is quiet, and then they come close.
    if (!threat && d.mass >= 1 && !a.held && (a.e > 0.6 || !d.eats.meat)) {
      const n = hear(a, k => k === 'work' || k === 'play' || k === 'cry' || k === 'alarm');
      if (n && n.l > 0.9 && a.e > 0.25) {
        a.mood = 'afraid';
        a.act = { k: 'flee', id: 0, alarm: 1 };
        { const c = coverAway(a, n.x, n.y, 4); stepTo(a, c.x, c.y, d.speed); }   /* away from the noise, toward cover */
        return;
      }
    }
    if (threat) {
      a.mood = 'afraid'; a.act = { k: 'flee', id: threat.id, fx: threat.x, fy: threat.y };
      // the very young of animals without a hole do not run: they drop where they stand and lie still, if there is anything to lie in
      if (!h && a.age < d.mature * 0.5 && cheb(threat, a) > 1 && cover(I(a.x, a.y)) > 0.3) { a.hidden = true; a.act.k = 'hide'; return; }
      if (h && Math.max(Math.abs(h.x - a.x), Math.abs(h.y - a.y)) <= 5) {
        stepTo(a, h.x, h.y, d.speed + 1);
        a.act.home = h.id;
        if (atHome(a, h)) {
          a.hidden = true;
          a.act.k = 'hide';
        }
        return;
      }   // bolt for the hole
      { const c = coverAway(a, threat.x, threat.y, 4); stepTo(a, c.x, c.y, d.speed); } return;   /* away, and into the thickest cover that way */
    }
    // a pack that made a kill comes to eat it
    if (a.feedAt) { const f = a.feedAt; a.feedAt = null; stepTo(a, f.x, f.y, d.speed + 1); a.act = { k: 'feed', x: f.x, y: f.y }; return; }
    // in bitter air a fed animal goes home and stays there
    if (h && a.e > 0.6 && tempAt(I(a.x, a.y)) < d.comfort - 1) {
      stepTo(a, h.x, h.y, d.speed);
      a.act = { k: 'home', home: h.id };
      if (atHome(a, h)) {
        a.hidden = true;
        a.mood = 'asleep';
        a.act.k = 'den';
      }
      return;
    }
    const anc = anchorOf(a, d, h);
    // the young keep close to their mother
    const mom = a.mom && a.age < d.mature * (d.social === 'herd' || d.social === 'pack' ? 1 : 0.5) ? S.byId.get(a.mom) : null;   /* in a herd or a pack, until grown */
    if (mom && mom.alive && !mom.hidden && cheb(mom, a) > 1) {
      stepTo(a, mom.x, mom.y, d.speed + 1);
      a.act = { k: 'follow', id: mom.id };
      if (plantEater(d) && a.e < 0.95) forage(a, d, dt, null, true);
      return;
    }
    if (d.social === 'pack' && h) {
      /* a pack hunts together: one that sees a packmate on the hunt nearby runs to it */
      if (a.e < 0.95 && !S.night) { const m = nearest(a, 8, b => b.sp === a.sp && b.home === a.home && b.act && (b.act.k === 'stalk' || b.act.k === 'chase' || b.act.k === 'kill')); if (m && cheb(m, a) > 1) { stepTo(a, m.act.x === undefined ? m.x : m.act.x, m.act.y === undefined ? m.y : m.act.y, d.speed + 1); a.act = { k: 'prowl', x: a.x, y: a.y, pack: m.id }; return; } }
      /* its own ground: well fed, it keeps off another pack's, and turns back toward its own den */
      if (a.e > 0.3) { const other = [...S.homes.values()].find(q => q.kind === 'den' && q.id !== h.id && Math.max(Math.abs(q.x - a.x), Math.abs(q.y - a.y)) < (d.territory || 14) * 0.6); if (other && Math.max(Math.abs(h.x - a.x), Math.abs(h.y - a.y)) > 4) { stepTo(a, h.x, h.y, d.speed); a.act = { k: 'prowl', x: a.x, y: a.y }; return; } }
      /* a grown young wolf of a pack grown too big goes off on its own to find ground and a mate */
      if (h.n > PACK_MAX - 1 && a.age >= d.mature && a.age < d.mature * 2 && a.e > 0.6 && rnd() < 0.1) { h.n--; a.home = 0; a.mom = 0; roam(a, 6, d.speed + 1); a.act = { k: 'prowl', x: a.x, y: a.y }; return; }
    }
    if (d.eats.meat && a.e < 0.8 && hunt(a, d, dt)) return;
    if (d.eats.fish && a.e < 0.85 && fishing(a, d, dt)) { a.act = { k: 'fish', x: a.x, y: a.y }; return; }
    if (plantEater(d)) {
      if (d.social === 'herd' && !S.night) {
        const here = I(a.x, a.y);
        // in the heat of the day a fed herd goes and lies in the shade
        if (a.e > 0.6 && tempAt(here) > 24 && tree[here] < 0.4) {
          let bj = -1, bd = 1e9;
          for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
            const x = a.x + dx, y = a.y + dy;
            if (x < 0 || y < 0 || x >= N || y >= N) continue;
            const j = I(x, y);
            if (water[j] || tree[j] < 0.4) continue;
            const dd = Math.hypot(dx, dy);
            if (dd < bd) {
              bd = dd;
              bj = j;
            }
          }
          if (bj >= 0) { stepTo(a, bj % N, (bj / N) | 0, d.speed); a.act = { k: 'rest', x: a.x, y: a.y, shade: 1 }; return; }
        }
        // while the others eat, one that has eaten stands with its head up; they take it in turns
        if (a.e > 0.7 && a.age >= d.mature && (a.id + S.tickNo) % 5 === 0 && herdSize(a) >= 2) { a.watch = S.tickNo; a.act = { k: 'watch', x: a.x, y: a.y }; return; }
      }
      if (S.night && d.social === 'herd') { settle(a, d, anc, 'sleep'); return; }   // herds sleep at night, lying close together; small grazers nibble on in the dark
      if (a.e < 0.95) {
        // a hunter on the move nearby: drift away from it while eating
        const eye = nearest(a, 4, b => canTake(b, a) && b.d.mass > bodyOf(a) * 0.8 && b.act && (b.act.k === 'stalk' || b.act.k === 'prowl'));
        if (eye) stepTo(a, a.x + Math.sign(a.x - eye.x), a.y + Math.sign(a.y - eye.y), 1);
        if (d.social === 'herd' && a.id % 3 === 0) sound(a.x, a.y, 0.9, 'herd');   /* a herd at graze can be heard, if not from far */
        forage(a, d, dt, anc, !!eye); a.act = { k: 'graze', x: a.x, y: a.y, wary: eye ? eye.id : 0 }; return;
      }
      settle(a, d, anc, 'rest'); return;
    }
    if (d.eats.meat && a.e < 0.8) {
      // nothing in sight: a hungry hunter goes toward whatever sounds like food. A kill, a herd, a crying child; and when it is
      // hungry enough, the noise of people at work. At night a hungry pack gives tongue, and is heard a long way off.
      const n = hear(a, k => k === 'kill' || k === 'herd' || k === 'cry' || (a.e < 0.45 && (k === 'work' || k === 'play')));
      if (S.night && d.social === 'pack' && a.e < 0.5 && rnd() < 0.15) sound(a.x, a.y, 5, 'howl');
      if (n) { stepTo(a, n.x, n.y, d.speed); a.act = { k: 'prowl', x: a.x, y: a.y, heard: n.k }; return; }
      roam(a, 3, d.speed); a.act = { k: 'prowl', x: a.x, y: a.y }; return;
    }
    settle(a, d, anc, S.night ? 'rest' : 'sleep');                           // a fed hunter sleeps through the day in the den's lee
  }

  // ---------------------------------------------------------------- people
  // Trips. Each working step of a grown member of a household is one trip, counted by where it went and how far, for the
  // year; last year's counts are what a household knows about its own days (phase I weighs where to live with them).
  const TRIP_OF = { gather: 'forage', fish: 'forage', hunt: 'hunt', chop: 'timber', quarry: 'stone', build: 'build', fence: 'build', wood: 'wood', eat: 'store', guard: 'guard', patrol: 'guard', market: 'market', craft: 'work', dig: 'fields' };
  function tally(a) {
    if (S.night || a.age < GROWN || a.age > 46 || !a.alive) return; const h = homeSite(a); if (!h) return;
    const k = a.act ? (a.act.k === 'haul' ? (a.act.item === 'stone' ? 'stone' : 'timber') : TRIP_OF[a.act.k] || 'home') : 'home';
    if (!h.trips) { h.trips = {}; h.tripD = {}; h.workDays = 0; }
    h.trips[k] = (h.trips[k] || 0) + 1; h.tripD[k] = (h.tripD[k] || 0) + (a.tripD || 0); h.workDays++;
  }
  // ---- trips (E2). Gathering and fishing are real journeys: out along the route, the work where the food is, and home
  // again with the load, which goes into the larder on arrival. A grown person walks PACE tiles in a step; what is left of
  // a step after walking is worked, and a step that ends at the door can start the next trip. So distance costs time
  // because it takes time, not by a factor.
  const PACE = 20;   /* tiles a grown person walks in a step: set so populations match the walking factor it replaces (E2) */
  function workAt(a, d, j, kind, budget) {
    const T = S.tribe;
    /* F4: a day at the kiln, the smithy or the workshop: pieces made as far as the day and the materials go */
    /* F5: a day at the pen: hay put by at harvest carried to the beasts that need it, or, failing hay, food from the store when there is plenty */
    /* a day at the dairy: milk from the store pressed into cheese, two of milk for one of cheese */
    if (kind === 'craft' && T.sites.some(h => I(h.x, h.y) === j && h.kind === 'dairy')) { const m = mixOf(T, 'store'), take = Math.min(m.milk, 3 * (0.6 + 0.4 * a.skill.gather));
      if (take > 0) { m.milk -= take; T.store -= take; addFood(T, 'store', 'cheese', take / 2); } a.act = { k: 'craft', j, at: 'dairy' }; return 0; }
    if (kind === 'craft' && T.sites.some(h => I(h.x, h.y) === j && h.kind === 'pen')) { let fed = 0;
      for (const b of S.agents) { if (!b.alive || !b.tame || cheb(b, { x: j % N, y: (j / N) | 0 }) > 6 || b.e >= 0.85) continue;
        const want = (0.85 - b.e) / 1.5; let got = Math.min(want, T.hay); T.hay -= got; if (got < want && T.store > S.popPeople * 2) { const s2 = Math.min(want - got, T.store - S.popPeople * 2);   /* the people's food only when there is plenty of it */ T.store -= s2; got += s2; }
        b.e += got * 1.5; fed += got; }
      /* and the grown cows are milked: a day's milk for the common store, sweet today and sour in a few days */
      let milk = 0; for (const b of S.agents) if (b.alive && b.tame && b.sp === 'cow' && b.age >= b.d.mature && b.e > 0.4 && b.milkT !== Math.floor(S.tickNo / (DAY || 1)) && cheb(b, { x: j % N, y: (j / N) | 0 }) <= 6) milk += 0.25;
      if (milk > 0) { addFood(T, 'store', 'milk', milk); T.milked = (T.milked || 0) + milk; if (!T.milkTold) { T.milkTold = true; tell(a.name + ' has milked the cows in the pen. There is milk in the store, and it will not keep.'); } }
      a.act = { k: 'craft', j, at: 'pen' }; sound(j % N, (j / N) | 0, 2, 'work'); return 0; }
    /* F7: a ditch dug a tile further from the well toward the fields */
    if (kind === 'market') { a.act = { k: 'market', x: a.x, y: a.y }; sound(a.x, a.y, 3, 'talk'); S.stat.marketTrips = (S.stat.marketTrips || 0) + 1; return 0; }
    if (kind === 'dig') { if (!water[j]) T.ditch[j] = 1; for (let k = 0; k < 2; k++) { const n2 = ditchNext(a); if (n2 < 0 || Math.max(Math.abs(n2 % N - a.x), Math.abs(((n2 / N) | 0) - a.y)) > 2) break; T.ditch[n2] = 1; }   /* a day's digging: a few tiles on from where they stand */
      a.act = { k: 'dig', j }; sound(j % N, (j / N) | 0, 2, 'work'); return 0; }
    if (kind === 'craft') { const q = T.sites.find(h => I(h.x, h.y) === j && raised(h)), K = q && BUILDINGS[q.kind]; if (q && K && !K.makes) { a.act = { k: 'craft', j, at: q.kind }; return 0; } if (!K || !K.makes) return 0;
      /* a day at the bench: what is left of it after the walk there, and the rest of the day's light */
      const day = budget + (DAY ? Math.max(0, DAY - 2 - S.tickNo % DAY) : 0);
      let n = day * (K.makes === 'carts' ? 0.2 : K.makes === 'tools' ? 0.6 : 1.2) * (0.6 + 0.4 * a.skill.build);
      for (const m in K.from) { const have = m === 'ore' ? T.ore : T.wood; n = Math.min(n, have / K.from[m]); }
      n = Math.max(0, n); for (const m in K.from) { if (m === 'ore') T.ore = Math.max(0, T.ore - n * K.from[m]); else T.wood = Math.max(0, T.wood - n * K.from[m]); }
      if (K.makes === 'tools') T.tools += n; else if (K.makes === 'pots') T.pots += n; else T.cartsMade += n;
      a.act = { k: 'craft', j, at: q.kind }; sound(j % N, (j / N) | 0, 3, 'work'); return 0; }
    if (kind === 'timber') { const ld = cartload(j), got = fell(j, Math.min(CHOP * budget * fellPace(a), 2 * ld / WOOD_PER_STAND)); a.act = { k: 'chop', j, site: 0 }; sound(j % N, (j / N) | 0, 3.5, 'work'); if (!T.carts) T.need.toil += 0.12; return got * WOOD_PER_STAND; }   /* what one can carry home: 2 timber, 4 with a cart */
    if (kind === 'fuel') { const per = 1 / (WOOD_PER_STAND * FUEL_PER_WOOD), got = fell(j, per * 2 * budget); a.act = { k: 'wood', j }; a.wood = j; return got / per; }   /* an armful of sticks: two days' fires */
    if (kind === 'stone') {
      const quarry = rock[j] >= 0.15, ld = cartload(j), brought = ((quarry ? 2 : 1) + (a.job === 'mason' ? 1 : 0) + (hasTool(a) ? 1 : 0)) * ld * budget * (quarry ? 1 - 0.5 * pit[j] : 1); if (quarry) T.ore += brought * 0.12;   /* a bright vein now and then in broken stone: ore for the smith */
      if (quarry) { const dug = Math.min(rock[j], brought / STONE_PER_TILE); rock[j] -= dug; pit[j] = Math.min(1, pit[j] + dug); S.stat.pitD += wayDist(T.x, T.y, j % N, (j / N) | 0, true).d; S.stat.pitN++; }
      a.act = { k: 'quarry', j, site: 0 }; sound(j % N, (j / N) | 0, 4, 'work'); T.stoneWork++; if (!T.carts) T.need.toil += 0.16; return brought;
    }
    const eff = TPY * (1 / TPY) * S.dayK * budget / (1 + tree[j] * tree[j] * 1.2);
    if (kind === 'fish') {
      let wj = j; if (!water[wj]) { const x = j % N, y = (j / N) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < N && ny < N && water[I(nx, ny)]) { wj = I(nx, ny); break; } } }
      const take = Math.min(fish[wj] * 0.5, 0.31 * eff * a.skill.fish * (a.job === 'fisher' ? 1.3 : 1) * fishK(T)) * (tempAt(wj) < -3 ? 0.65 : 1);
      practise(a, 'fish'); fish[wj] -= take; T.got.fish += take * 1.5; T.eff.fish++; a.act = { k: 'fish', x: wj % N, y: (wj / N) | 0, got: take }; return take * 1.5;
    }
    practise(a, 'gather');
    const tf = Math.min(fruit[j], 0.24 * eff * a.skill.gather * (a.job === 'gatherer' ? 1.3 : 1)); fruit[j] -= tf;
    const tg = Math.min(grass[j] * 0.3, 0.08 * eff * (T.skills.sickle ? 1.25 : 1)) * (1 - snowBlock(j, d.mass)); grass[j] -= tg;
    T.got.gather += tf * 1.6 + tg * 0.5; T.eff.gather++; a.act = { k: 'gather', x: j % N, y: (j / N) | 0, fruit: tf > 0.01 ? 1 : 0, got: tf * 1.6 + tg * 0.5 };
    return tf * 1.6 + tg * 0.5;
  }
  /* carry a trip on for one step with the time given; returns the time left once it is over (at the door), or -1 */
  const TRIP_ITEM = { fish: 'fish', plant: 'basket', timber: 'log', stone: 'stone', fuel: 'sticks' };
  /* what a trip brings is set down where it was going: food in the larder, timber and stone on the village's pile, firewood at the hearth */
  function deposit(a, tr) {
    const T = S.tribe;
    if (tr.kind === 'timber') { T.wood += tr.load; S.stat.woodBack = (S.stat.woodBack || 0) + tr.load; } else if (tr.kind === 'stone') T.stone += tr.load;
    else if (tr.kind === 'fuel') { const h = doorOf(a); h.fuel = (h.fuel || 0) + tr.load; }
    else if (tr.kind === 'craft' || tr.kind === 'dig' || tr.kind === 'market') { /* what was made or dug stays where it is */ }
    else { bring(a, tr.load, tr.kind === 'fish' ? 'fish' : 'fruit'); S.stat.forageD += tr.walked / 2; S.stat.forageN++; }
  }
  // Fetching timber, stone or firewood is a trip like any other: out along the route to the stand or the stone, the work
  // there, and back with the load to the plot or the hearth. (E2, the rest: the walking factor is gone from these too.)
  function startHaul(a, kind, j, home) {
    /* nobody sets out on a haul they cannot walk there and back before dark: night would only turn them home empty-handed.
       So the way is only looked for as far as could be walked today (a step costs at most 1.41) */
    const speed = PACE * (a.age >= GROWN && a.age <= 46 ? 1 : 0.6), left = DAY ? DAY - 1 - S.tickNo % DAY : 99;
    const rt = route(a.x, a.y, j % N, (j / N) | 0, a, left * speed * 1.41 + 1); if (!rt.reached) return false;
    if (rt.tiles.length + wayDist(j % N, (j / N) | 0, home.x, home.y).d > left * speed) { S.stat.haulTooFar = (S.stat.haulTooFar || 0) + 1; return false; }
    a.trip = { kind, j, phase: 'out', path: rt.tiles.slice(), back: [I(a.x, a.y)].concat(rt.tiles.slice(0, -1)).reverse(), load: 0, walked: 0, home: { x: home.x, y: home.y } };
    if (kind === 'timber') { S.stat.timberD += rt.tiles.length; S.stat.timberN++; } else if (kind === 'stone') { S.stat.stoneD += rt.tiles.length; S.stat.stoneN++; } else if (kind === 'fuel') { S.stat.fuelD += rt.tiles.length; S.stat.fuelN++; }
    for (const t of rt.tiles) if (!water[t]) tread[t] = Math.min(6, tread[t] + 0.04);
    runTrip(a, a.d, a.age >= GROWN && a.age <= 46 ? 1 : 0.6, 1); return true;
  }
  function runTrip(a, d, pace, budget) {
    const tr = a.trip, speed = PACE * pace;
    if (tr.phase !== 'work') {
      let steps = Math.floor(speed * budget + 1e-9), walked = 0;
      while (steps-- > 0 && tr.path.length) { const t = tr.path.shift(); a.x = t % N; a.y = (t / N) | 0; walked++; trailStep(a); }
      budget -= walked / speed; tr.walked += walked;
      if (tr.path.length) { a.act = { k: tr.phase === 'out' ? 'walkto' : 'carryhome', x: a.x, y: a.y, item: TRIP_ITEM[tr.kind] || 'basket' }; return -1; }
      if (tr.phase === 'back') { deposit(a, tr); a.trip = null; a.act = { k: tr.home ? 'drop' : 'home', x: a.x, y: a.y, item: TRIP_ITEM[tr.kind] }; return Math.max(0, budget); }
      tr.phase = 'work'; a.act = { k: 'walkto', x: a.x, y: a.y, item: TRIP_ITEM[tr.kind] || 'basket' };   /* there, with the work for the next step if no time is left */
    }
    if (budget > 0.02) { tr.load += workAt(a, d, tr.j, tr.kind, budget); const door = tr.home || doorOf(a); tr.phase = 'back';
      /* home the way they came, if they set out from the door; else by a route of its own */
      tr.path = tr.back && tr.back.length && tr.back[tr.back.length - 1] === I(door.x, door.y) ? tr.back : route(a.x, a.y, door.x, door.y, a).tiles; }
    return -1;
  }
  function person(a, d, dt) {
    a.wood = -1; a.tripD = 0; const T = S.tribe, dist = Math.max(Math.abs(a.x - T.x), Math.abs(a.y - T.y)), pop = S.pop[a.sp];
    /* the one who asked waits by the fire for an answer, for a few days, while not too hungry to wait */
    if (S.ask && S.ask.id === a.id) { if (S.tickNo - S.ask.since > ASK_WAIT) settleAsk(''); else if (a.e > 0.3) { if (dist > 1) stepTo(a, T.x, T.y, 3); a.act = { k: 'ask' }; return; } }
    // eating: from their own larder, at home. What is held in common by the fire is eaten only at the fire: someone whose
    // own larder is empty walks over to it, and that is their day. When there is little, the grown go short so the children eat.
    const hm = homeSite(a), mouths = hm ? hm.members || 1 : pop, short = a.age >= GROWN && T.kidsHungry && (hm ? (hm.larder || 0) < mouths * 0.5 : T.store < pop * 0.5);
    if (a.e < (short ? 0.4 : 0.85)) {
      let want = Math.min(1 - a.e, 0.5);
      if (hm && hm.larder > 0.05) { const t = Math.min(hm.larder, want), nv = nourish(hm); hm.larder -= t; a.e += t * nv; want -= t; }   /* a mixed larder feeds a little better than one kind alone (G4) */
      /* while the store is lower than at this time last year it is rationed: a meal from it fills only part way */
      if (T.storeShort && !(hm && hm.larder > want)) { want = Math.min(want, Math.max(0, 0.6 - a.e)); if (hm) hm.shortT = (hm.shortT || 0) + dt * 0.25; else a.shortT = (a.shortT || 0) + dt * 0.25; }   /* a rationed meal is remembered as a lean time */
      if (want > 0.05 && T.store > 0.05 && dist <= 2) { const t = Math.min(T.store, want); T.store -= t; a.e += t; }
      else if (want > 0.05 && a.e < 0.4 && T.store > want && a.age >= SMALL && !S.night) {
        /* however far: someone going hungry walks to where the food is, if there is a way there on foot */
        if (reachable(a.x, a.y, T.x, T.y)) { a.x = T.x; a.y = T.y; const t = Math.min(T.store, want); T.store -= t; a.e += t; a.act = { k: 'eat' }; S.stat.fireMeals++; return; }   /* only if there is a way to the fire */
      }
    }
    if (a.age < SMALL) { stepTo(a, T.x, T.y, 1); a.act = { k: S.night ? 'sleep' : a.age < 2 ? 'baby' : 'play' };
      if (a.age < 2 && (a.e < 0.5 || a.mood === 'cold')) sound(a.x, a.y, 3, 'cry');
      else if (!S.night && a.age >= 2) sound(a.x, a.y, 1.6, 'play');   /* a hungry or cold baby cries, day or night; children at play are not quiet */
      return; }
    if (a.trip) { if (S.night || a.age < SMALL) { deposit(a, a.trip); a.trip = null; } }   /* night overtakes a trip: they come home with what they have */
    if (S.night) {                                                       // nights are spent at the camp; one of the able sits up by the fire
      const hm = a.house && T.sites.find(q => q.id === a.house);      /* home is their own roof once they have one; the fire until then */
      { const h = hm || T; if (Math.max(Math.abs(a.x - h.x), Math.abs(a.y - h.y)) > 1 && (mass[I(a.x, a.y)] === mass[I(h.x, h.y)] || reachable(a.x, a.y, h.x, h.y))) { a.x = h.x; a.y = h.y; } }   /* home by dusk, wherever the day ended */
      const day = Math.floor(S.tickNo / (DAY || 1)); if (a.age >= WED && a.age <= 46 && a.e > 0.5 && T.watchDay !== day) { T.watchDay = day; T.watcher = a.id; }
      const onWatch = T.watcher === a.id && T.watchDay === day; a.act = { k: onWatch ? 'watch' : 'sleep' };
      if (onWatch) { const hw = hear(a, k => k === 'howl'); if (hw) T.threat += hw.l * 0.15; }   /* the one awake hears the pack, and says so in the morning */
      const w = nearest(a, onWatch ? 3 : 1, b => !b.hidden && canTake(b, a));
      if (w && a.e > 0.6 && rnd() < (onWatch ? 0.5 : 0.2) * TPY * dt) {
        die(w, 'killed by people', a.id);
        a.act = { k: 'guard', id: w.id };
      }
      return;
    }
    // people fear what can eat them: the young run for the camp, a few back away; enough together stand and fight
    const beast = nearest(a, 4, b => !b.hidden && canTake(b, a));
    if (beast) {
      let band = a.age >= d.mature ? 1 : 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const x = a.x + dx, y = a.y + dy;
        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        for (const b of cells[I(x, y)]) if (b.alive && b !== a && b.sp === a.sp && b.age >= d.mature) band++;
      }
      /* with nothing but sticks and stones a wolf is stronger than a person. Enough grown people together (three; two once they
         know the wolf's ways) go at it: it is killed or driven off, but it fights, and may kill one of them. Fewer back away
         and shout, and the grown within hearing come */
      const lore = T.lore || 0, enough = lore >= 0.5 ? 2 : 3;
      if (a.age >= d.mature && a.e > 0.4 && band >= enough) {
        stepTo(a, beast.x, beast.y, 2); sound(a.x, a.y, 5, 'alarm'); learnWolf(0.02);
        if (cheb(beast, a) <= 1) { fightWolf(a, beast, band); if (!a.alive) return; }
        else { beast.fear = 1; beast.fearSp = a.sp; S.stat.drivenOff = (S.stat.drivenOff || 0) + 1; }
        a.act = { k: 'guard', id: beast.id }; return;
      }
      if (a.age < d.mature || band < enough) {
        a.mood = 'afraid'; sound(a.x, a.y, 5, 'alarm');
        stepTo(a, dist > 1 ? T.x : a.x + (a.x - beast.x), dist > 1 ? T.y : a.y + (a.y - beast.y), 2);
        a.act = { k: 'flee', id: beast.id };
        return;
      }
    }
    /* a beast in the crop: anyone of the household old enough to run who sees it chases it off, and a grown one may kill it,
       which is meat. What they own they keep, as any creature does */
    if (a.age >= SMALL + 2 && a.e > 0.4 && !a.trip && a.house) {
      const r = nearest(a, 6, b => !b.hidden && !b.tame && !b.d.people && !b.d.eats.meat && b.d.mass >= 0.5 && field[I(b.x, b.y)] && owner[I(b.x, b.y)] === a.house);
      if (r) { stepTo(a, r.x, r.y, 3); r.fear = 1; r.fearSp = a.sp; S.stat.chased = (S.stat.chased || 0) + 1;
        /* a calf of the wild cattle caught in the crop is not killed but led home on a rope, to be raised */
        if (r.sp === 'cow' && r.age < r.d.mature * 0.6 && cheb(r, a) <= 1 && rnd() < 0.3) { r.tame = true; r.fear = 0; r.mom = 0; { const p = free(T.x, T.y); r.x = p[0]; r.y = p[1]; } S.stat.calves = (S.stat.calves || 0) + 1;
          if (!T.skills.herd) { T.skills.herd = true; tell(a.name + ' caught a wild calf in the crop and led it home on a rope. It will be raised among the people.'); } a.act = { k: 'guard', id: r.id }; return; }
        if (a.age >= GROWN && cheb(r, a) <= 1 && rnd() < 0.3 * (0.5 + a.skill.hunt) * (r.d.mass < 1 ? 1.5 : 1)) { dropPile(r.x, r.y, 'meat', bodyOf(r) * 0.9); die(r, 'hunted', a.id); practise(a, 'hunt'); S.stat.raidersKilled = (S.stat.raidersKilled || 0) + 1; }
        a.act = { k: 'guard', id: r.id }; return; }
    }
    /* a shout of alarm nearby: the grown who are fed and not far off go to it */
    if (a.age >= d.mature && a.age <= 50 && a.e > 0.5 && !a.trip) { const al = hear(a, k => k === 'alarm'); if (al && al.l > 0.4) { const w = nearest(a, 7, b => !b.hidden && b.d.eats.meat && !b.d.people && b.d.mass > 3); if (w) { stepTo(a, w.x, w.y, 3); w.fear = 1; w.fearSp = a.sp; a.act = { k: 'guard', id: w.id }; return; } } }
    /* kin of someone a beast has killed go after it, together, for a few days */
    if (a.avenge && a.age >= d.mature && a.e > 0.5 && !a.trip) { const w = S.byId.get(a.avenge); if (!w || !w.alive || S.t > a.avengeT) a.avenge = 0; else {
        let with2 = 1; for (const b of folk()) if (b !== a && b.avenge === w.id && cheb(b, a) <= 3) with2++;
        stepTo(a, w.x, w.y, 4); a.act = { k: 'guard', id: w.id };
        if (cheb(w, a) <= 1 && with2 >= ((T.lore || 0) >= 0.5 ? 2 : 3)) { fightWolf(a, w, with2); if (!w.alive) { S.stat.avenged = (S.stat.avenged || 0) + 1; for (const b of folk()) if (b.avenge === w.id) b.avenge = 0; } if (!a.alive) return; }
        return; } }
    a.act = { k: 'idle' };
    const grown = a.age >= d.mature, old = a.age > 46, able = grown && !old, pace = able ? 1 : 0.6;   // children help close to home; the old keep the camp
    /* someone out on a trip carries on with it; time left at the door goes to whatever comes next */
    let budget = 1;
    if (a.trip) { budget = runTrip(a, d, pace, 1); if (budget < 0.1) return; }
    /* a fed, free evening goes to what they love */
    /* an evening is free when the household has food put by for tomorrow, not only when this one has eaten */
    if (DAY && S.tickNo % DAY === DAY - 2 && !a.trip && a.e > 0.65 && (hm ? (hm.larder || 0) >= mouths * 1.2 : T.store >= pop * 1.2) && a.likes && a.likes.length && rnd() < 0.6 && hobby(a, d)) return;
    if (a.grief > 0.55 && a.e > 0.45 && rnd() < 0.6) { const sh = standing('church') || standing('shrine'), to = sh || T; stepTo(a, to.x, to.y, 2); a.act = { k: 'mourn', x: to.x, y: to.y }; if (sh && cheb(a, sh) <= 2) S.stat.rites = (S.stat.rites || 0) + 1; return; }   /* at the shrine, once there is one */   // the newly bereaved sit by the fire and do little
    // foul weather: with a roof, food in the store and nothing pressing, people stay in
    /* ...except a herder whose beasts are going thin in the pen: they go out to feed them whatever the weather */
    const beastsThin = a.job === 'herder' && S.agents.some(b => b.alive && b.tame && b.e < 0.6);
    if (T.huts > 0 && a.e > 0.6 && !beastsThin && (hm ? (hm.larder || 0) > mouths * 0.9 : T.store > pop * 1.1)) {
      const ct = tempAt(I(T.x, T.y)); if (ct < d.comfort - 9 || (S.precip > 0 && ct >= 0 && ct < 5)) { stepTo(a, T.x, T.y, 3); a.act = { k: 'shelter' }; return; }
    }
    const adults = S.adults[a.sp] || 0, campT = tempAt(I(T.x, T.y));
    // huts and firewood come out of the nearest trees
    // houses: a plot is chosen, timber is felled and carried to it, and the house goes up a stage at a time
    const trade = a.job && (a.job === 'builder' || a.job === 'woodcutter' || a.job === 'mason');
    /* the hungry look for food first; building, felling and hauling are for the fed */
    /* the chance to turn to building is weighed each step; someone away on trips weighs it on coming home, for all the steps away */
    const pBuild = Math.min(1, dt * 12 * a.skill.build * (!a.job ? 1 : trade ? 2.4 : 0.3) * (hasTool(a) ? 1.3 : 1)), away = Math.max(1, S.tickNo - (a.freeT || S.tickNo - 1)); a.freeT = S.tickNo;
    /* H4: someone whose household has a trade to make goes to the market by the fire */
    if (a.toMarket && !a.trip && able && T.market) { if (startHaul(a, 'market', I(T.market.x, T.market.y), doorOf(a))) { a.toMarket = false; return; } if (S.tickNo % (DAY || 1) === 0) a.toMarket = false; }
    /* a smith, potter or wright goes to the place where the trade is worked, while there is something to make it from */
    if (able && a.e > 0.5 && CRAFT_AT[a.job] && !a.trip) { const q = standing(CRAFT_AT[a.job]); if (q && startHaul(a, 'craft', I(q.x, q.y), doorOf(a))) { practise(a, 'build'); return; } }
    /* a farmer who knows irrigation and has the well to draw on digs the ditch on a tile further toward the household's dry fields */
    if (able && a.e > 0.6 && (a.job === 'farmer' || !a.job) && T.skills.irrigation && !a.trip && rnd() < 0.4) { const j = ditchNext(a); if (j >= 0 && startHaul(a, 'dig', j, doorOf(a))) return; }
    /* the one the fire showed something to goes to begin it, and keeps at it, before any other work (the hungry eat first, as ever) */
    if (T.vision && T.vision.id === a.id && grown && a.age <= 60 && !a.trip && a.e > 0.45) {   /* whoever could learn it can begin it, the old among them */ if (!T.vision.begun) visionBegin(a); if (T.vision && T.vision.begun && construct(a)) { practise(a, 'build'); return; } }
    /* a builder who has begun putting up a stage goes back to it the next step, until it stands */
    if (a.buildOn) { const q = T.sites.find(q => q.id === a.buildOn); if (able && a.e > 0.6 && !a.trip && q && !raised(q) && construct(a)) { practise(a, 'build'); return; } if (!q || raised(q)) a.buildOn = 0; }
    if (able && a.e > 0.6 && rnd() < 1 - Math.pow(1 - pBuild, away) && construct(a)) { practise(a, 'build'); return; }   /* building, felling and hauling take the day */
    // a guard keeps to the camp and its edges, fed from the store, and goes for whatever comes hunting
    if (a.job === 'guard' && a.e > 0.4) {
      const w = nearest(a, 4, b => !b.hidden && !b.d.people && b.d.eats.meat && b.d.mass > 3);
      if (w) {
        stepTo(a, w.x, w.y, 2);
        if (cheb(w, a) <= 1 && rnd() < 0.5 * a.skill.hunt * TPY * dt) {
          die(w, 'killed by people', a.id);
          practise(a, 'hunt');
        }
        a.act = { k: 'guard', id: w.id };
        return;
      }
      if (dist > 4) stepTo(a, T.x, T.y, 2); else roam(a, 2, 1); a.act = { k: 'patrol' }; return;
    }
    // firewood: each hearth is fed by its own household (the common fire by those with no roof). Wood is cut from the
    // nearest trees along the ways from the door, so the trees round the houses thin first, and a hearth far from any
    // wood gets less for a day's walking and burns low.
    { const hearth = doorOf(a);
      if (T.skills.fire && tempAt(I(hearth.x, hearth.y)) < d.comfort - 3 && (hearth.fuel || 0) < FUEL_KEEP && rnd() < dt * 8) {
        const lp = pileFor(hearth.x, hearth.y, 'wood', a);
        /* split from the timber stacked by the fire, for a hearth not far from it */
        /* nobody splits a house beam for kindling while a building stands waiting for timber */
        if (T.wood >= 0.25 && cheb(hearth, T) <= 12 && !T.sites.some(q => BUILDINGS[q.kind] && !raised(q) && q.wood < stageNeed(BUILDINGS[q.kind], q.stage, 'wood'))) { T.wood -= 0.25; hearth.fuel = (hearth.fuel || 0) + 0.25 * FUEL_PER_WOOD / (1 + cheb(hearth, T) / (WALK * pace)); a.act = { k: 'fetch', x: T.x, y: T.y, item: 'sticks' }; walk(hearth.x, hearth.y, T.x, T.y, 0.02); a.tripD = cheb(hearth, T); S.stat.fuelFromStack = (S.stat.fuelFromStack || 0) + 0.25; return; }
        if (lp) { const ef = 1 / (1 + lp.d / (WALK * pace)); hearth.fuel = (hearth.fuel || 0) + takePile(lp, 0.25) * FUEL_PER_WOOD * ef; a.act = { k: 'fetch', x: lp.p.x, y: lp.p.y, item: 'sticks' }; walk(hearth.x, hearth.y, lp.p.x, lp.p.y, 0.02); a.tripD = lp.d; return; }
        const j = standFor(hearth.x, hearth.y, a, 0.1);
        if (j < 0) stretch(a);
        if (j >= 0 && startHaul(a, 'fuel', j, hearth)) return;
      }
    }
    /* meat lying out in reach is fetched home first, by a grown member of a household short of food */
    if (grown && !S.night && allFood() < pop * 2) { const door0 = doorOf(a), pl = pileFor(door0.x, door0.y, 'meat', a);
      if (pl) { const ef = 1 / (1 + pl.d / (WALK * pace)), got = takePile(pl, 1.5 * ef + 0.2); bring(a, got, pl.p.kind === 'meat' ? 'meat' : 'fruit'); walk(door0.x, door0.y, pl.p.x, pl.p.y, 0.03); a.tripD = pl.d; a.act = { k: 'fetch', x: pl.p.x, y: pl.p.y, item: 'meat' }; T.got.hunt += got; return; } }
    // look for food: plants, fish, game, from their own door. Places near the door are looked at most; nothing is out of
    // bounds, but a far place has to be worth the walk. What is found is carried home.
    const door = doorOf(a), cands = []; let wishV = 0, wishF = null, bestV = 0, bx = a.x, by = a.y, kind = '', bestE = 1;
    for (let k = 0; k < 10; k++) {
      const far = -reachOf(a) * Math.log(1 - rnd() * 0.999), ang = rnd() * 6.2832;
      const x = clamp(Math.round(door.x + Math.cos(ang) * far), 0, N - 1),
        y = clamp(Math.round(door.y + Math.sin(ang) * far), 0, N - 1),
        j = I(x, y),
        dd = walkEff(door.x, door.y, x, y, pace);
      let v = 0, kd = '';
      if (water[j]) { if (T.skills.fish) { v = fish[j] * 1.1 * (tempAt(j) < -3 ? 0.65 : 1) * a.skill.fish * (a.job === 'fisher' ? 1.5 : 1) * fishK(T); kd = 'fish'; } }
      else { v = (fruit[j] * 1.6 + (T.skills.gather ? grass[j] * 0.12 * (1 - snowBlock(j, d.mass)) : 0)) * a.skill.gather * (a.job === 'gatherer' || a.job === 'farmer' ? 1.3 : 1); kd = 'plant'; }
      if (!dd && v > 0 && mass[I(door.x, door.y)] !== mass[j]) { const wh = wayDist(door.x, door.y, x, y, true); if (wh.ford) { const vh = v / (1 + wh.d / (WALK * pace)); if (vh > wishV) { wishV = vh; wishF = wh.ford; } } }
      v *= dd; if (v > 0) cands.push([v, x, y, kd]); if (v > bestV) { bestV = v; bx = x; by = y; kind = kd; bestE = dd; }
    }
    if (wishF && wishV > bestV * 1.3) wishCross(wishF);
    /* nothing worth the walk near enough, and still hungry: next time they look further. Fed, they keep closer to home */
    if (a.e < 0.6 && bestV < 0.06) { stretch(a); T.need.far += 1 / Math.max(1, S.popPeople); } else if (a.e > 0.8) settleBack(a);
    // the hunt: when the stores run low, the able go out together in the morning after the nearest big game.
    // One walks straight at it; the others swing wide and get beyond it, so that what runs from the first runs onto them.
    if (able && T.skills.hunt) {
      let P = T.party; if (P) { const q = S.byId.get(P.prey); if (!q || !q.alive || q.hidden || S.t > P.until || (!P.lean && P.day !== Math.floor(S.tickNo / (DAY || 1)))) { if (q && q.alive) T.need.miss = (T.need.miss || 0) + 0.5; P = T.party = null; } }   /* a lean-season party keeps after its game a second day */
      /* G6: and in the lean months, when the fields need no hands and there is hardly any meat in the place, the able go out for it */
      const meatWant = T.skills.farm && T.fields > 0 && (!T.sown || T.resting) && allFood() >= pop * 1.0 && meatShare() < 0.05;   /* from harvest to sowing the fields want no hands, and with bread enough put by they go for meat */
      if (!P && (allFood() < pop * 1.2 || a.job === 'hunter' || meatWant) && adults >= 2 && (!a.job || a.job === 'hunter' || (meatWant && !BUILDINGS[JOB_PLACE[a.job]])) && S.t > (T.noHunt || 0) && (!DAY || S.tickNo % DAY === 0)) {
        /* game keeps away from the place now (it fears people): a hunting party goes out a good way for it */
        const q = nearest({ x: T.x, y: T.y }, meatWant ? Math.min(N >> 1, Math.round(10 + Math.sqrt(T.sites.length) * 2) + 10) : Math.max(7, Math.round(reachOf(a) * 2)),   /* out past the ground the game keeps clear of */ b => !b.d.people && !b.tame && !b.hidden && bodyOf(b) >= 1 && canTake(a, b) && !(b.d.eats.meat && b.d.mass > d.mass * 0.5));
        T.noHunt = S.t + 6 * dt;                                       // a hunt, good or bad, and then other work for a day or two
        if (q) P = T.party = { prey: q.id, until: S.t + 3 * dt, day: Math.floor(S.tickNo / (DAY || 1)), ids: [], lean: meatWant }; if (P && meatWant) P.until = S.t + 8 * dt;
      }
      if (P && !P.ids.includes(a.id) && P.ids.length < 3 && a.e > 0.35 && (a.job ? a.job === 'hunter' || (P.lean && !BUILDINGS[JOB_PLACE[a.job]]) : P.ids.length < 2 || a.skill.hunt > 1)) P.ids.push(a.id);   /* in the lean months anyone goes, but those with a place to keep keep it */
      if (P && P.ids.includes(a.id)) {
        const q = S.byId.get(P.prey), k = P.ids.indexOf(a.id), ux = Math.sign(q.x - T.x) || 1, uy = Math.sign(q.y - T.y), side = k === 0 ? 0 : (k % 2 ? 2 : -2);
        const close = cheb(q, a) <= 2, tx = close || k === 0 ? q.x : q.x + ux * 2 - uy * side, ty = close || k === 0 ? q.y : q.y + uy * 2 + ux * side;
        stepTo(a, clamp(tx, 0, N - 1), clamp(ty, 0, N - 1), cheb(q, a) > 6 ? 6 : 3); a.act = { k: 'hunt', id: q.id, party: k + 1 };   /* a long walk out to the game, then the stalk */ practise(a, 'hunt'); T.eff.hunt++;   // hunters run their game down
        /* a calf of the wild cattle come upon on the hunt is caught and brought home alive, to be raised */
        { const calf = nearest(a, 2, b => b.sp === 'cow' && !b.tame && b.age < b.d.mature * 0.6); if (calf && rnd() < 0.3) { calf.tame = true; calf.fear = 0; { const p = free(T.x, T.y); calf.x = p[0]; calf.y = p[1]; } S.stat.calves = (S.stat.calves || 0) + 1;
          if (!T.skills.herd) { T.skills.herd = true; tell(a.name + ' came back from the hunt leading a wild calf on a rope. It will be raised among the people.'); } } }
        const reach = cheb(q, a); if (reach <= 2) {                      // within a spear's throw; surer from close in
          let near = 0; for (const id of P.ids) { const m = S.byId.get(id); if (m && m.alive && cheb(m, q) <= 3) near++; }
          const gm = bodyOf(q), p = (reach <= 1 ? 1 : 0.5) * a.skill.hunt * (0.3 + 0.2 * (near - 1)) * Math.min(1, 4.5 / gm) * (1 - 0.5 * cover(I(q.x, q.y))) * TPY * dt * S.dayK * huntK(T);
          if (rnd() < p) { die(q, 'hunted', a.id); { const sh = gm * 0.9 / P.ids.length; for (const id of P.ids) { const m = S.byId.get(id); if (m) bring(m, sh, 'meat'); } } T.got.hunt += gm * 0.9;
            {
              const orphan = S.agents.find(b => b.alive && b.mom === q.id && !b.d.people && b.age < b.d.mature * 0.6 && cheb(b,
                  q) <= 3);   /* the young one left standing by its dead mother is carried home */
              if (orphan) {
                orphan.tame = true;
                orphan.fear = 0;
                orphan.x = T.x;
                orphan.y = T.y;
                if (!T.skills.herd) {
                  T.skills.herd = true;
                  tell('The hunters brought a ' + (orphan.sp === 'cow' ? 'calf' : 'fawn') + ' home alive, its mother dead. The children will not let it be eaten.');
                }
              }
            }
            a.act = { k: 'hunt', id: q.id, kill: 1, x: q.x, y: q.y, party: k + 1 };
            T.party = null;
            T.hunts = (T.hunts || 0) + 1; }
        }
        return;
      }
    }
    // small game met by chance while out: anything small enough that is not itself a hunter of people-sized things
    const game = T.skills.hunt && (allFood() < pop * 1.2 || a.job === 'hunter') ? nearest(a, 5, b => !b.d.people && !b.tame && !b.hidden && canTake(a, b) && !(b.d.eats.meat
        && b.d.mass > d.mass * 0.5) && rnd() > cover(I(b.x, b.y)) * 1.25 + (bodyOf(b) < 1 ? 0.4 : 0.15)) : null;
    if (game && able && rnd() < 0.3) {
      if (a.act.k === 'idle' || a.act.k === 'home') a.act = { k: 'hunt', id: game.id };
      stepTo(a, game.x, game.y, 2);
      if (cheb(game, a) <= 1) {
        const gm = bodyOf(game), helpers = Math.min(3, adults - 1), p = (gm < 1 ? 0.22 : (0.07 + 0.05 * helpers) * Math.min(1, 4.5 / gm)) * (1 - 0.5 * cover(I(game.x, game.y))) * TPY * dt * S.dayK * (T.skills.bow ? 1.3 : 1);
        if (rnd() < p) {
          die(game, 'hunted', a.id);
          bring(a, gm * 0.9, 'meat');
          a.act = { k: 'hunt', id: game.id, kill: 1, x: game.x, y: game.y };
        }
      }
      return;
    }
    /* the best few places, in order: the first whose real way is not far longer than it looked is gone to */
    cands.sort((p, q) => q[0] - p[0]);
    for (const [, cx, cy, ck] of cands.slice(0, 3)) {
      const j = I(cx, cy);
      /* where to stand: the place itself, or for fish the bank beside the water on this side */
      let sj = j; if (water[j]) { sj = -1; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (nx >= 0 && ny >= 0 && nx < N && ny < N && !water[I(nx, ny)] && mass[I(nx, ny)] === mass[I(door.x, door.y)]) { sj = I(nx, ny); break; } } }
      if (sj < 0) continue;
      if (!reachable(a.x, a.y, sj % N, (sj / N) | 0)) continue;   /* on another piece of ground: no way there at all */
      const lim = 1.6 * Math.max(4, Math.hypot(a.x - sj % N, a.y - ((sj / N) | 0))) + 2, rt = route(a.x, a.y, sj % N, (sj / N) | 0, a, lim * 1.41);
      if (!rt.reached || rt.tiles.length > lim) continue;
      for (const t of rt.tiles) if (!water[t]) tread[t] = Math.min(6, tread[t] + 0.03);   /* the ground is worn where the trip really goes */
      { const w = wayDist(door.x, door.y, cx, cy); crossed(w, door.x, door.y, cx, cy); a.tripD = w.d; }
      a.trip = { kind: ck, j: sj, phase: 'out', path: rt.tiles.slice(), back: [I(a.x, a.y)].concat(rt.tiles.slice(0, -1)).reverse(), load: 0, walked: 0 }; runTrip(a, d, pace, budget); break;
    }
    // a strong camp drives off whatever would hunt it
    const w = a.e < 0.9 ? null : nearest(a, 2, b => !b.hidden && canTake(b, a));
    if (w && adults >= 3 && rnd() < 0.25 * TPY * dt) { die(w, 'killed by people', a.id); a.act = { k: 'guard', id: w.id }; }
  }
  // ---- building. A roof needs a plot, materials and work; nothing appears from nowhere.
  // What people can raise depends on what they have learned: hides over poles first, then a hut of timber and thatch, then a
  // house of timber on a stone footing. Each goes up a stage at a time, and each stage waits for its timber and stone to be
  // carried to the plot. A dwelling already lived in is rebuilt in place, around the people in it, when something better is known.
  /* F1. Every kind of thing people build, as data: its stages and what each needs carried to it, how much cold still gets in
     (roof), whether people sleep in it (room), the idea it needs, what it is rebuilt into once that is known, and how many
     lattice lots it takes. Behaviour reads these rows, not the kind's name. */
  const BUILDINGS = {
    /* THE LADDER OF ROOFS, lowest first: each is warmer and holds more than the one before. A household rebuilds its roof as the next one up that
       its people know how to raise (a step whose know-how is missing is passed over). also: a knack needed besides the idea (lashing poles wants
       cord; a sunk floor wants the knack of digging pits). big: a roof for a large household only (this many under it), whatever the weather */
    tent:  { lots: 1, stages: [{ wood: 2, stone: 0 }], roof: 0.52, room: true, needsIdea: null, next: 'aframe', holds: 4 },
    aframe: { lots: 1, stages: [{ wood: 3, stone: 0 }], roof: 0.47, room: true, needsIdea: null, also: 'cord', after: 'tent', next: 'hut', holds: 5 },   /* after: the knack of the roof below it (the shelter is a knack, not an idea) */
    hut:   { lots: 1, stages: [{ wood: 2, stone: 0 }, { wood: 2, stone: 0 }], roof: 0.4, room: true, needsIdea: 'hut', next: 'pithouse', holds: 6 },
    pithouse: { lots: 1, stages: [{ wood: 2, stone: 1 }, { wood: 2, stone: 1 }], roof: 0.35, room: true, needsIdea: 'hut', also: 'pits', next: 'house', holds: 7 },
    house: { lots: 1, stages: [{ wood: 2, stone: 1 }, { wood: 2, stone: 1 }, { wood: 2, stone: 1 }], roof: 0.3, room: true, needsIdea: 'house', next: 'longhouse', holds: 8 },
    longhouse: { lots: 1, stages: [{ wood: 3, stone: 1 }, { wood: 3, stone: 1 }, { wood: 3, stone: 1 }], roof: 0.28, room: true, needsIdea: 'house', big: 7, next: null, holds: 14 },
    well:  { lots: 1, stages: [{ wood: 1, stone: 2 }, { wood: 1, stone: 2 }], roof: 0.7, room: false, needsIdea: 'well', next: null, gives: 'water' },
    fence: { lots: 0, stages: [{ wood: 1, stone: 0 }], roof: 0.7, room: false, needsIdea: 'palisade', next: null },   /* per stake, driven where the lattice's edge runs */
    /* F3: the common store is kept in the best of these that stands; keeps is the share of each kind's rotting that still happens there */
    storehouse: { lots: 1, stages: [{ wood: 3, stone: 0 }, { wood: 2, stone: 1 }], roof: 0.7, room: false, needsIdea: 'pottery', next: null, keeps: { grain: 0.7, meat: 0.7, fish: 0.7, fruit: 0.7 } },
    granary:    { lots: 1, stages: [{ wood: 3, stone: 1 }, { wood: 3, stone: 1 }], roof: 0.7, room: false, needsIdea: 'granary', next: null, keeps: { grain: 0.35, meat: 0.7, fish: 0.7, fruit: 0.6 } },
    /* F4: where things are made. work is the trade that works there, makes the good, from what it is made of (per piece) */
    kiln:     { lots: 1, stages: [{ wood: 2, stone: 2 }, { wood: 1, stone: 2 }], roof: 0.7, room: false, needsIdea: 'pottery', next: null, work: 'potter', makes: 'pots',  from: { wood: 0.3 } },
    smithy:   { lots: 1, stages: [{ wood: 3, stone: 2 }, { wood: 2, stone: 2 }], roof: 0.7, room: false, needsIdea: 'tools',   next: null, work: 'smith',  makes: 'tools', from: { ore: 0.25, wood: 0.3 } },
    workshop: { lots: 1, stages: [{ wood: 4, stone: 0 }, { wood: 3, stone: 1 }], roof: 0.7, room: false, needsIdea: 'wheel',   next: null, work: 'wright', makes: 'carts', from: { wood: 4 } },
    /* F5: a pen of stakes where tame beasts are kept, brought in at night and fed in the lean months by whoever herds them */
    pen:      { lots: 1, stages: [{ wood: 3, stone: 0 }], roof: 0.7, room: false, needsIdea: 'herd', next: null, work: 'herder', keepsBeasts: true },
    /* F7: the last ideas that were switches become places. A mason's yard where stone is dressed (warmer walls, paved streets);
       a healer's house with its herb garden (longer lives, while a healer works there); a lime kiln (houses finished while it
       stands are set in concrete and stand the flood); a tally house where the marks are kept (the place no longer loses track) */
    masonsyard:  { lots: 1, stages: [{ wood: 2, stone: 3 }], roof: 0.7, room: false, needsIdea: 'masonry', next: null },
    healerhouse: { lots: 1, stages: [{ wood: 3, stone: 1 }, { wood: 2, stone: 1 }], roof: 0.7, room: false, needsIdea: 'medicine', next: null, work: 'healer' },
    limekiln:    { lots: 1, stages: [{ wood: 2, stone: 4 }], roof: 0.7, room: false, needsIdea: 'concrete', next: null },
    tallyhouse:  { lots: 1, stages: [{ wood: 3, stone: 1 }], roof: 0.7, room: false, needsIdea: 'writing', next: null, work: 'scribe' },
    /* the common life of the place: a hall where an elder (the mayor) hears quarrels and settles debts; a shrine of stones where the
       dead are mourned, and once masonry is known and it is too small, a church in its place */
    dairy:       { lots: 1, stages: [{ wood: 3, stone: 1 }], roof: 0.7, room: false, needsIdea: 'cheese', next: null, work: 'dairymaid' },
    hall:        { lots: 1, stages: [{ wood: 4, stone: 2 }, { wood: 4, stone: 2 }], roof: 0.7, room: false, needsIdea: 'council', next: null, work: 'elder' },
    shrine:      { lots: 1, stages: [{ wood: 1, stone: 3 }], roof: 0.7, room: false, needsIdea: 'rites', next: null },
    church:      { lots: 1, stages: [{ wood: 3, stone: 5 }, { wood: 3, stone: 5 }, { wood: 2, stone: 4 }], roof: 0.7, room: false, needsIdea: 'masonry', next: null }
  };
  const CRAFT_AT = {}; for (const k in BUILDINGS) if (BUILDINGS[k].work) CRAFT_AT[BUILDINGS[k].work] = k;   /* trade -> where it is worked */
  /* what must lie on the plot before stage n (counted from 0) can be finished: everything up to and including it */
  const stageNeed = (K, n, m) => { let t = 0; for (let k = 0; k <= Math.min(n, K.stages.length - 1); k++) t += K.stages[k][m] || 0; return t; };
  /* the older, flatter view of the same rows (per-stage wood and stone, and the stage count), for the view and the tests */
  const DWELL = {}; for (const k in BUILDINGS) if (k !== 'fence') { const K = BUILDINGS[k]; DWELL[k] = { stages: K.stages.length, wood: K.stages[0].wood, stone: K.stages[0].stone, roof: K.roof }; }
  /* the kinds people sleep under, best first, and the best of them this people knows how to raise */
  const ROOMS = Object.keys(BUILDINGS).filter(k => BUILDINGS[k].room).reverse();
  /* a site of a kind nobody knows how to build is a defect: it is reported once in S.problems and never counts as standing */
  const raised = q => {
    const K = BUILDINGS[q.kind];
    if (K && K.stages.length && q.kind !== 'fence') return q.stage >= K.stages.length;
    if (!S.problems.includes('unknown site kind ' + q.kind)) S.problems.push('unknown site kind ' + q.kind);
    return false;
  };
  const live = q => { const K = BUILDINGS[q.kind]; if (!K) return raised(q); return !!K.room && (!!q.was || raised(q)); };     // someone can sleep in it (an unknown kind is reported by raised())
  /* a home is anything people sleep under; a well or a store is common ground and work, not a roof (an unknown kind counts as a home) */
  const isHome = q => { const K = BUILDINGS[q.kind]; return !K || !!K.room; };
  /* F4: made things, each worn by use. A tool is in the hands of one grown worker (the longest in the place first); pots stand
     in one household each (the oldest roofs first). Without them, work goes at the old pace and food keeps as the roof lets it */
  const standing = kind => S.tribe.sites.find(q => q.kind === kind && raised(q)) || null;
  let toolT = -1, toolSet = null, potT = -1, potSet = null;
  const hasTool = a => { const T = S.tribe; if (!(T.tools >= 1)) return false; if (toolT !== S.tickNo) { toolT = S.tickNo; toolSet = new Set(folk().filter(b => b.age >= GROWN && b.age <= 46).sort((p, q) => p.id - q.id).slice(0, Math.floor(T.tools)).map(b => b.id)); } return toolSet.has(a.id); };
  const hasPots = q => { const T = S.tribe; if (!(T.pots >= 1)) return false; if (potT !== S.tickNo) { potT = S.tickNo; potSet = new Set(T.sites.filter(h => isHome(h) && h.members > 0).sort((p, r) => p.id - r.id).slice(0, Math.floor(T.pots)).map(h => h.id)); } return potSet.has(q.id); };
  /* F7 helpers: a healer at work; whether a ditch runs on or beside a tile */
  const healing = () => !!standing('healerhouse') && folk().some(b => b.job === 'healer');
  /* WHAT IS KNOWN OF HERBS is known by people, not by the place (a.know[herb] from 0 to 1). It is found by trying what grows near when someone at home
     is ill or a birth goes badly; it grows with use; it is passed on at home and to the healer; and it dies with those who hold it */
  const HERB_USE = {}; for (let k = 1; k < HERBS.length; k++) HERB_USE[HERBS[k].use] = k;
  const herbNear = (x, y, k, r) => { for (let dy = -r; dy <= r; dy++) { const yy = y + dy; if (yy < 0 || yy >= N) continue; for (let dx = -r; dx <= r; dx++) { const xx = x + dx; if (xx < 0 || xx >= N) continue; const j = yy * N + xx; if (herb[j] === k && !field[j] && !S.tribe.road[j]) return true; } } return false; };
  /* who under this roof (or, with a healer at work, the healer) knows the herb for a use best, where it can be had: growing within a walk of the door, or kept in the healer's garden */
  function cureFor(h, use) { const k = HERB_USE[use], name = HERBS[k].k, T = S.tribe; let best = null, lv = 0; const near = herbNear(h.x, h.y, k, 12), hh = healing() ? standing('healerhouse') : null, heals = !!hh && Math.max(Math.abs(hh.x - h.x), Math.abs(hh.y - h.y)) <= HEALER_REACH;   /* a healer tends those who live near enough to be carried there */
    for (const b of folk()) { const kn = b.know && b.know[name]; if (!kn) continue; const mine = h !== T ? b.house === h.id : !b.house; if ((mine && (near || heals)) || (heals && b.job === 'healer')) { if (kn > lv) { lv = kn; best = b; } } }
    return best ? { who: best, lv, name } : null; }
  function tryHerbs(h, uses) { const T = S.tribe; for (const use of uses) { const k = HERB_USE[use], name = HERBS[k].k; if (!herbNear(h.x, h.y, k, 10)) continue;
      for (const b of folk()) { if (b.age < GROWN || (h !== T ? b.house !== h.id : b.house) || (b.know && b.know[name]) || rnd() >= HERB_TRY * (0.4 + 1.8 * (b.curious === undefined ? 0.33 : b.curious))) continue; (b.know = b.know || {})[name] = 0.3; S.stat.herbsFound = (S.stat.herbsFound || 0) + 1;
        T.herbTold = T.herbTold || {}; if (!T.herbTold[name]) { T.herbTold[name] = true; tellFirst(b.name + ' has found a use for something that grows near: ' + HERBS[k].says + '.'); } break; } } }
  const used = c => { if (c) c.who.know[c.name] = Math.min(1, c.who.know[c.name] + 0.05); };
  const scribed = () => !!standing('tallyhouse') && folk().some(b => b.job === 'scribe');
  const presiding = () => !!standing('hall') && folk().some(b => b.job === 'elder');
  const holy = () => !!(standing('church') || standing('shrine'));
  const ditchBy = i => { const D = S.tribe.ditch; if (!D) return false; const x = i % N, y = (i / N) | 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {   /* the water seeps two tiles out from the cut */ const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < N && ny < N && D[ny * N + nx]) return true; } return false; };
  /* the next tile of ditch: from the well, or the end of the ditch nearest, one step toward the nearest of the household's
     fields that is dry and has no water running by it; never through water or on a building's own tile */
  function ditchNext(a) {
    const T = S.tribe, wl = T.sites.find(q => q.kind === 'well' && raised(q)); if (!wl || !a.house) return -1;
    let f = -1, fd = 1e9; for (const i of fieldTiles()) if (field[i] && owner[i] === a.house && soil[i] < 0.6 && !ditchBy(i)) { const d = Math.max(Math.abs(i % N - wl.x), Math.abs(((i / N) | 0) - wl.y)); if (d < fd) { fd = d; f = i; } }
    if (f < 0) return -1; const fx = f % N, fy = (f / N) | 0;
    let hx = wl.x, hy = wl.y, hd = Math.max(Math.abs(fx - hx), Math.abs(fy - hy));
    for (let i = 0; i < N * N; i++) if (T.ditch[i]) { const x = i % N, y = (i / N) | 0, d = Math.max(Math.abs(fx - x), Math.abs(fy - y)); if (d < hd) { hd = d; hx = x; hy = y; } }
    /* the next tile of the ditch: of the dry tiles round its end that are not crop, a building or ditch already, the one nearest the
       field; it goes round a field in its way rather than through it */
    let bj = -1, bd = hd;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const x = hx + dx, y = hy + dy; if (x < 0 || y < 0 || x >= N || y >= N) continue; const j = I(x, y);
      if (water[j] || T.ditch[j] || field[j] || T.sites.some(q => q.x === x && q.y === y)) continue; const d = Math.max(Math.abs(fx - x), Math.abs(fy - y)) + (dx && dy ? 0.01 : 0) + 0.3 * Math.hypot(fx - x, fy - y) / N; if (d < bd) { bd = d; bj = j; } }   /* always nearer the field: no wandering */
    return bj;
  }
  const knownKind = k => { const K = BUILDINGS[k], sk = S.tribe.skills; return !!K && (!K.needsIdea || !!sk[K.needsIdea]) && (!K.also || !!sk[K.also]) && (!K.after || !!sk[K.after]) && (k !== 'tent' || !!sk.tent); };
  /* a new roof is the best they know how to raise, the large-household kinds aside */
  const best = () => ROOMS.find(k => !BUILDINGS[k].big && knownKind(k));
  const NEXT = {}; for (const k in BUILDINGS) if (BUILDINGS[k].next) NEXT[k] = BUILDINGS[k].next;
  const LADDER = ROOMS.slice().reverse(), rankOf = k => LADDER.indexOf(k);
  /* the next roof up for this household: the nearest step above its own that its people know, and that suits its size */
  const nextOf = q => { for (let k = NEXT[q.kind]; k; k = NEXT[k]) { const K = BUILDINGS[k]; if (knownKind(k) && (!K.big || (q.members || 0) >= K.big)) return k; } return ''; };
  /* UPGRADES. A household rebuilds its own roof as the next one up when it has felt the cold under the old one (or, for a roof for many, when it
     is that many), can feed itself meanwhile, and nobody is living on a floor above. Each household sees to its own: several go up at once */
  const UP_COLD = 0.12;
  const canRebuild = q => !!q && isHome(q) && !q.upon && raised(q) && !q.lifted && !!nextOf(q) && !S.tribe.sites.some(u => u.upon === q.id);
  const wantsRebuild = q => { if (!canRebuild(q) || !(q.members > 0) || (q.larder || 0) < q.members * 0.6) return false; const K = BUILDINGS[nextOf(q)]; return K.big ? true : q.cold > UP_COLD; };
  function beginRebuild(q) { const T = S.tribe, k = nextOf(q); if (!k) return false; q.was = q.kind; q.kind = k; q.stage = 0; q.work = 0; q.part = 0; q.wood *= RUBBLE_WOOD; q.stone *= RUBBLE_STONE; q.qtrips = 0; q.lake = T.floodSeen && bank[I(q.x, q.y)] > 0.5; hsArr = null; S.stat.rebuilds = (S.stat.rebuilds || 0) + 1; return true; }
  // The plot. Close to the middle of the camp but not in it (the fire and the stores keep that), with room between it and the
  // next roof, on dry open ground for choice. The bank, where the first flood comes, is left alone, except by those who live
  // off the water: a fisher's household builds right at the edge, on posts, and the flood passes under.
  // The plot. Nobody lays a town out. A household building a roof weighs a handful of pulls and takes the best ground it can
  // find: near the fire and the others, with a door on a way people already walk but not in the middle of it, near its own
  // kin, near where its work is (water for a fisher, fields for a farmer, timber for those who work wood), on ground that is
  // dry, open and not somebody's crop, with a little elbow room. Low wet ground by the water is only feared once a flood
  // has been seen to take a roof; and only then does anyone think of raising a house on posts.
  /* the work of building a kind, in days of one person's work: felling and carrying each unit of timber (12), breaking and
     carrying each of stone (18), and raising each stage (20). A house of three stages is about 190 days */
  const buildWork = kind => { const K = BUILDINGS[kind]; let w = 0; for (const st of K.stages) w += 12 * (st.wood || 0) + 18 * (st.stone || 0) + 20; return w; };
  /* how many floors a house may have here: timber alone two, with a mason's yard four, with a lime kiln six (I2) */
  const floorCap = () => standing('limekiln') ? 6 : standing('masonsyard') ? 4 : 2;
  const floorsOf = q => 1 + S.tribe.sites.filter(u => u.upon === q.id).length;
  /* the days a year lost to walking from a door: the household's trips last year, each there and back at PACE tiles a step, to the
     centre (the fire, the store, the market, the building plots, the place of work) and to its own fields; stairs add to every trip */
  function walkYear(x, y, who, stairs) {
    const T = S.tribe, h = homeSite(who) || (who.mom && homeSite(S.byId.get(who.mom) || {})) || null, tr = (h && h.tripsLast) || { store: 40, build: 10 };
    const centre = (tr.store || 0) + (tr.market || 0) + (tr.build || 0) + (tr.guard || 0) + (tr.work || 0), fieldsT = tr.forage || 0;
    let fx = x, fy = y, nf = 0; if (h) { let sx = 0, sy = 0; for (const i of fieldTiles()) if (field[i] && owner[i] === h.id) { sx += i % N; sy += (i / N) | 0; nf++; } if (nf) { fx = sx / nf; fy = sy / nf; } }
    /* and out past the edge of the place for what grows wild, timber, stone and game: a door near the middle is far from all that */
    const outward = (tr.forage || 0) + (tr.timber || 0) + (tr.wood || 0) + (tr.stone || 0) + (tr.hunt || 0);
    let edge = 0; for (const q of T.sites) if (!q.upon) edge = Math.max(edge, Math.hypot(q.x - T.x, q.y - T.y)); edge += 4;
    const dc = Math.hypot(x - T.x, y - T.y) + stairs, df = (nf ? Math.hypot(x - fx, y - fy) : 0) + stairs, de = Math.max(0, edge - Math.hypot(x - T.x, y - T.y)) + stairs;
    return (centre * 2 * dc + fieldsT * 0.5 * 2 * df + outward * 2 * de) / PACE / Math.max(1, (DAY || 4) - 1);
  }
  function roofChoice(kind, who, freeI) {
    const T = S.tribe, P = folk(), H = 10;
    if (freeI < 0 && T.lotReach < N) return null;   /* no free lot in reach yet: look further first, as before; a floor only when the whole map has been looked over */
    const fx0 = freeI % N, fy0 = (freeI / N) | 0, terrace = freeI >= 0 && T.sites.some(q => !q.upon && isHome(q) && ((q.x === fx0 && Math.abs(q.y - fy0) === PITCH) || (q.y === fy0 && Math.abs(q.x - fx0) === PITCH)));
    const freeCost = freeI >= 0 ? buildWork(kind) * (terrace ? 0.85 : 1) / H + walkYear(fx0, fy0, who, 0) : Infinity;   /* a shared wall saves building (I5) */
    let best = null, bc = freeCost, rentOf = 0;
    for (const q of T.sites) { if (q.upon || !raised(q) || q.kind !== kind || !(kind === 'house' || kind === 'hut') || !q.members) continue;   /* a floor of the kind they would build anyway, at its cost */
      const own = q.id === who.house || P.some(b => b.house === q.id && kin(b, who));
      const fl = floorsOf(q); if (fl >= floorCap()) continue;
      const walkHere = walkYear(q.x, q.y, who, 1.5 * fl);
      if (own) { const c = buildWork(q.kind) * 1.6 / H + walkHere; if (c < bc && c < freeCost * 0.9) { bc = c; best = q; rentOf = 0; } continue; }   /* a roof of one's own is worth a little: a floor must be clearly cheaper */
      /* I3: above a stranger's roof, for rent. The owner builds if ten years of what the tenant would pay covers the building; the
         tenant pays half of what it saves against its next best option (the free lot), each year */
      const save = freeCost - walkHere, rent = save * 0.5;
      if (isFinite(save) && rent * H > buildWork(q.kind) * 1.6 && rent < bc - walkHere + 1e9 && walkHere + rent < bc) { bc = walkHere + rent; best = q; rentOf = rent; } }
    if (!best) return null;
    const s = { id: S.nextId++, x: best.x, y: best.y, kind: best.kind, stage: 0, wood: 0, stone: 0, larder: 0, members: 0, cold: 0, hunger: 0, fuel: 0, lit: -1, was: '', lake: best.lake, forId: who.id, upon: best.id, level: floorsOf(best), rent: rentOf, landlord: rentOf > 0 ? best.id : 0 };
    if (rentOf > 0 && !T.rentTold) { T.rentTold = true; tell(who.name + '\'s household will rent a floor above ' + (P.find(b => b.house === best.id && b.age >= WED) || { name: 'a neighbour' }).name + '\'s house, and pay for it every year.'); }
    T.sites.push(s); S.stat.storeys = (S.stat.storeys || 0) + 1;
    if (!T.storeyTold) { T.storeyTold = true; tell('No free ground near enough: ' + who.name + '\'s household is building a floor above ' + (P.find(b => b.house === best.id && b.age >= WED) || { name: 'their kin' }).name + '\'s.'); }
    return s;
  }
  const choosePlotFree = (kind, who) => choosePlot(kind, who, true);
  function choosePlot(kind, who, dry) {
    const T = S.tribe, well = !!(BUILDINGS[kind] && !BUILDINGS[kind].room), P = folk(), craft = who ? (who.job || craftOf(who)) : '';
    const kinHomes = who ? T.sites.filter(q => live(q) && P.some(b => b.house === q.id && kin(b, who))) : [];
    const friendHomes = who ? T.sites.filter(q => live(q) && !kinHomes.includes(q) && P.some(b => b.house === q.id && friend(who, b))) : [];
    const rivalHomes = who ? T.sites.filter(q => live(q) && P.some(b => b.house === q.id && (rival(who, b) || rival(b, who)))) : [];
    /* ground a household may take: common ground, or what is already its own or its kin's */
    const mayUse = new Set(kinHomes.map(q => q.id)); if (who && who.house) mayUse.add(who.house); { const pt = who && S.byId.get(who.partner); if (pt && pt.house) mayUse.add(pt.house); }
    /* how far out a lot is looked for: as far as the place has had to look before (it grows when no lot was found) */
    const homes = T.sites.filter(isHome), r = Math.min(Math.ceil(N / PITCH), Math.ceil(T.lotReach / PITCH));
    let bestI = -1, bs = -1e9, across = null;
    for (let m = -r; m < r; m++) for (let k = -r; k < r; k++) {
      const x = T.x + k * PITCH + 2, y = T.y + m * PITCH + 2; if (x < 2 || y < 2 || x >= N - 2 || y >= N - 2) continue;   // the middle of each lot
      const i = I(x, y); if (water[i]) continue;
      /* across water, a lot is as far as the way round by the ford or bridge; with no crossing at all it is out of reach */
      const dc = wayDist(T.x, T.y, x, y).d;   /* on the same ground too: round a river bend the walk is what counts, not the line across */
      if (!isFinite(dc)) { if (!across && !T.sites.some(q => q.x === x && q.y === y) && !water[i]) { const wh = wayDist(T.x, T.y, x, y, true); if (wh.ford) across = wh.ford; } continue; }
      if (T.sites.some(q => q.x === x && q.y === y)) continue;                                                // one roof to a lot, for now
      /* the lots round the fire are the market's (H4): only a household with a trade may build there, a shop below and its home above (I4) */
      const onMarket = T.market && Math.abs(x - T.market.x) <= PITCH && Math.abs(y - T.market.y) <= PITCH, trade = who && P.some(b => (b.house === who.house || b === who || b.id === who.partner) && TRADE_JOBS.has(b.job));
      if (onMarket && !(trade && !well)) continue;
      if (T.wall && T.wall.cells.includes(i)) continue;
      let wet = 0, timber = 0, crops = 0, way = 0, theirs = false;
      for (let ny = -1; ny <= 1; ny++) for (let nx = -1; nx <= 1; nx++) { const j = I(x + nx, y + ny); if (water[j]) wet++; timber += tree[j]; crops += field[j]; if ((owner[j] && !mayUse.has(owner[j])) || pit[j] > 0.1) theirs = true; }
      if (theirs) { S.stat.lotsRefused++; continue; }                                                                                    /* someone else's field or lot: not theirs to build on */
      if (wet > 2) continue;                                                                                  // not enough dry ground to stand a roof on
      for (const [ax, ay] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) way = Math.max(way, tread[I(clamp(x + ax, 0, N - 1), clamp(y + ay, 0, N - 1))]);
      let sc = rnd() * 0.3 - timber * 0.25 - rock[i] * 2 - Math.max(0, soil[i] - 0.9) * 3 - wet * 0.5;
      if (well && dc > Math.hypot(x - T.x, y - T.y) * 1.6 + 4) continue;   /* a common building is not put up across the water by a long way round: it waits for room or a bridge */
      if (well) { let d = 0; for (const q of homes) d += Math.hypot(q.x - x, q.y - y); sc -= homes.length ? d / homes.length : dc;  }   // where it is least far for everyone
      else {
        sc -= dc * 0.55; sc += Math.min(1.5, way) * 1.2;
        if (T.need.sick > 0.5) { let fo = 0; for (const u of T.sites) if (u.foul > 0.05) { const dx = u.x - x, dy = u.y - y; if (dx <= 9 && dx >= -9 && dy <= 9 && dy >= -9) fo += u.foul / (1 + (dx * dx + dy * dy) / 9); } sc -= fo * 0.08 * Math.min(3, T.need.sick) * (T.counsel && T.counsel.apart ? 2.5 : 1); }   /* where fever has killed, people build away from crowded, fouled ground */                                                      // near the fire and the others, on a way already walked
        sc -= bank[i] * (0.3 + T.need.flood * 1.5 + (T.floodSeen ? 1.2 : 0) + (T.counsel && T.counsel.high ? 1.5 : 0));
        if (craft === 'fisher' || craft === 'fish') sc += bank[i] * (T.floodSeen ? 2.8 : 2);
        if (craft === 'farmer') sc += crops * 0.5;
        if (craft === 'woodcutter' || craft === 'builder' || craft === 'build') sc += timber * 0.3;
        if (kinHomes.length) { let dk = 99; for (const q of kinHomes) dk = Math.min(dk, Math.hypot(q.x - x, q.y - y)); sc -= Math.min(dk, 12) * 0.2; }
      /* I5: a lot next to a standing house along the way (one lot over, in line) shares a wall with it: rows before height */
      if (!well && T.sites.some(q => !q.upon && isHome(q) && ((q.x === x && Math.abs(q.y - y) === PITCH) || (q.y === y && Math.abs(q.x - x) === PITCH)))) sc += 0.6;
      if (friendHomes.length) { let df = 99; for (const q of friendHomes) df = Math.min(df, Math.hypot(q.x - x, q.y - y)); sc -= Math.min(df, 12) * 0.2; }   /* near friends as near kin (G1) */
      if (rivalHomes.length) { let dr = 99; for (const q of rivalHomes) dr = Math.min(dr, Math.hypot(q.x - x, q.y - y)); if (dr < 10) sc -= (10 - dr) * 1.5; }   /* and well away from a rival's door (G2) */
      }
      if (sc > bs) { bs = sc; bestI = i; }
    }
    if (dry) return bestI;   /* only looking: the best free lot, nothing taken */
    T.lotAcross = bestI < 0 ? across : null;
    /* I1: where to put a roof, by one cost for every option: the build work spread over ten years, plus the work lost each year
       walking from that door, from the household's own trips last year (fire, store, market, plots, workplace: the centre;
       its fields). An upper storey on a kin's or one's own house costs 1.6 times the building, and its stairs add 1.5 tiles a floor */
    if (who && !well && BUILDINGS[kind] && BUILDINGS[kind].room) {
      const choice = roofChoice(kind, who, bestI); if (choice) return choice;
    }
    if (bestI < 0) return null;
    const s = { id: S.nextId++,
      x: bestI % N,
      y: (bestI / N) | 0,
      kind,
      stage: 0,
      wood: 0,
      stone: 0,
      larder: 0,
      members: 0,
      cold: 0,
      hunger: 0,
      fuel: 0,
      lit: -1,
      was: '',
      lake: !well && kind !== 'tent' && T.floodSeen && bank[bestI] > 0.5, forId: who ? who.id : 0 };
    if (T.market && Math.abs(s.x - T.market.x) <= PITCH && Math.abs(s.y - T.market.y) <= PITCH && BUILDINGS[kind].room) { s.shop = true; if (!T.shopTold) { T.shopTold = true; tell((who ? who.name + '\'s household' : 'A household') + ' is building on the market: a shop below, and their home above it.'); } }
    T.sites.push(s);
    for (let ny = -1; ny <= 1; ny++) for (let nx = -1; nx <= 1; nx++) {
      const j = I(s.x + nx, s.y + ny);
      if (water[j]) continue;
      field[j] = 0; owner[j] = well ? 0 : s.id;   /* the lot is the household's; a well stands on common ground */
    }   /* trees standing on the lot are felled by the builders before anything else (construct), and are their first timber */
    grass[bestI] = Math.min(grass[bestI], 0.08); fruit[bestI] = 0;
    return s;
  }
  const RAID_FENCE = 3;   /* food eaten from a household's fields by the wild before it fences them (planned on purpose) */
  /* the stakes a household's fields still want: every dry tile touching one of its field tiles that is not itself its field,
     another's field or a building */
  function hedgeGap(h) {
    const T = S.tribe, F = T.fence, mine = new Set(), out = [];
    for (const i of fieldTiles()) if (field[i] && owner[i] === h.id) mine.add(i);
    if (!mine.size) return null;
    const built = new Set(T.sites.map(q => I(q.x, q.y)));
    for (const i of mine) { const x = i % N, y = (i / N) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const j = I(nx, ny);
        if (mine.has(j) || water[j] || (field[j] && owner[j] !== h.id) || built.has(j) || (F && F[j]) || out.includes(j)) continue; out.push(j); } }
    return out.length ? out : null;
  }
  function plotFor(a) {
    const T = S.tribe, open = T.sites.filter(q => BUILDINGS[q.kind] && !raised(q));
    /* finish what is begun: a friend's or kinsman's house first (G1), else the first begun */
    /* a plot that could not be supplied today is left for today: other work goes on meanwhile */
    const today0 = Math.floor(S.tickNo / (DAY || 1)), can = open.filter(q => q.haulFail !== today0);
    if (a && T.vision && T.vision.begun) { const V = T.vision, v = S.byId.get(V.id), joins = a.id === V.id || (v && v.alive && (friend(a, v) || kin(a, v))) || (a.trust || 0) > 0.3;
      if (joins) { if (V.what === 'bridge') { if (T.bridge && !T.bridge.done) return T.bridge; } else if (V.what === 'fence') { if (T.wall && !T.wall.done) return T.wall; }
        else { const vs = can.find(q => q.id === V.site); if (vs) return vs; } } }
    /* their own roof before anyone else's: one already being rebuilt, or one that is now to be */
    if (a && a.house) { const mine = can.find(q => q.id === a.house); if (mine) return mine; const h = homeSite(a); if (h && wantsRebuild(h) && beginRebuild(h)) return h; }
    let s = a ? can.find(q => folk().some(b => b.house === q.id && b !== a && (friend(a, b) || kin(a, b)))) : null; if (!s) s = can[0]; if (s) return s;          // finish what is begun
    const homes = T.sites.filter(isHome);
    if (homes.length < households() && best()) {                                                  // a household without a roof
      const who = folk().find(a => a.age >= WED && !a.house && (!a.partner || a.fem));
      const lot = choosePlot(best(), who); if (lot) return lot;
      T.lotReach = Math.min(N, T.lotReach + PITCH / 4);   /* no lot in reach: look further next time */
      /* no lot to be had on this side: if there is free ground over the water, the want of a way across is felt where it would be crossed */
      if (T.lotAcross && S.tickNo % 4 === 0) wishCross(T.lotAcross, 2);
    }
    if (T.wall && !T.wall.done) return T.wall;                                          // the fence, once begun, before comforts
    /* a household that has watched the beasts eat its crop puts stakes round its fields; the one that lost most first */
    { const h = T.sites.filter(q => isHome(q) && q.members > 0 && (q.raided || 0) > RAID_FENCE && hedgeGap(q)).sort((p, q) => q.raided - p.raided)[0];
      if (h) { const cells = hedgeGap(h); h.hedge = { kind: 'hedge', id: -h.id, home: h.id, x: h.x, y: h.y, cells, n: 0, done: false }; h.raided = 0; return h.hedge; }
      const open = T.sites.find(q => q.hedge && !q.hedge.done); if (open) return open.hedge; }
    if (allFood() < S.popPeople * 1.0) return null;                                     // the rest is for when there is food enough to spare the hands
    if (T.bridge && !T.bridge.done) return T.bridge;
    if (T.skills.well && !T.sites.some(q => q.kind === 'well')) return choosePlot('well', null);
    /* food going bad that everyone has seen rot, and the know-how to keep it: a granary if they know one, else a storehouse of pots */
    { const want = T.skills.granary ? 'granary' : T.skills.pottery ? 'storehouse' : null;
      if (want && !T.sites.some(q => q.kind === want) && (T.rotYear || 0) > S.popPeople * 0.5) return choosePlot(want, null); }
    /* a place to make what is wanted and known how to make: pots while households keep food without them, tools while hands go
       without, a cart while a tame beast stands with nothing to draw */
    { const hands = folk().filter(b => b.age >= GROWN && b.age <= 46).length, beasts = S.agents.filter(b => b.alive && b.tame && b.age >= b.d.mature * 0.75).length, roofs = T.sites.filter(q => isHome(q) && q.members > 0).length;
      for (const [k, short] of [['pen', S.agents.some(b => b.alive && b.tame)], ['kiln', T.pots < roofs], ['smithy', T.tools < hands], ['workshop', T.cartsMade < beasts],
        ['masonsyard', T.sites.some(q => q.kind === 'house')], ['healerhouse', folk().some(b => b.age > 40)], ['limekiln', T.floodSeen && T.sites.some(q => q.kind === 'house')], ['tallyhouse', Object.keys(T.debts || {}).length > 8], ['dairy', mixOf(T, 'store').milk > 1], ['hall', true], ['shrine', T.dead > 0 && !T.sites.some(q => q.kind === 'church')],
        ['church', T.skills.masonry && T.sites.some(q => q.kind === 'shrine' && raised(q)) && folk().filter(b => b.grief > 0.2).length > 6]]) if (short && T.skills[BUILDINGS[k].needsIdea] && !T.sites.some(q => q.kind === k)) return choosePlot(k, null); }
    s = homes.filter(wantsRebuild).sort((p, q) => q.cold - p.cold)[0];   // something better is known: with nothing else to do, a free hand helps the household that has felt the cold most
    if (s && beginRebuild(s)) return s;
    return null;
  }
  // with a cart and a beast to draw it, one trip brings what took two
  function cartload(j) {
    const T = S.tribe; if (!T.carts) return 1;
    const dr = S.agents.find(b => b.alive && b.tame && b.age >= b.d.mature * 0.75 && !(b.cart >= S.tickNo)); if (!dr) return 1;
    dr.cart = S.tickNo; dr.cartJ = j; return 2;
  }
  /* logs or loose stone lying in reach are carried in before anyone fells or quarries */
  function fromPile(a, x, y, kind) {
    const lp = pileFor(x, y, kind, a); if (!lp) return false; const T = S.tribe, ef = 1 / (1 + lp.d / WALK), got = takePile(lp, 3 * ef + 0.5);
    if (kind === 'wood') T.wood += got; else T.stone += got;
    a.act = { k: 'fetch', x: lp.p.x, y: lp.p.y, item: kind === 'wood' ? 'log' : 'stone' }; walk(x, y, lp.p.x, lp.p.y, 0.05); a.tripD = lp.d; return true;
  }
  const STAGE_WORK = 1;   /* steps of one middling builder's work to put up a stage that needs nothing carried (planned on purpose) */
  /* a builder at work stands on the ground beside the plot, on the side nearest where they came from */
  function atPlot(a, s) {
    let bx = s.x, by = s.y, bd = 1e9;
    for (const [dx, dy] of [[1, 1], [1, 0], [0, 1], [-1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1]]) { const x = s.x + dx, y = s.y + dy; if (x < 0 || y < 0 || x >= N || y >= N || water[I(x, y)]) continue; const d = Math.abs(x - a.x) + Math.abs(y - a.y); if (d < bd) { bd = d; bx = x; by = y; } }
    if (bx !== a.x || by !== a.y) { walk(a.x, a.y, bx, by, 0.05); a.x = bx; a.y = by; }
  }
  /* a building has just come to stand: what is told of it, and what follows from it (the same whoever put up the last of it) */
  function raisedNow(s, by) {
    const T = S.tribe;
    const first = !T.sites.some(q => q !== s && q.kind === s.kind && raised(q)), rebuilt = s.was; s.was = '';
    /* quarry trips per stone dwelling: first raisings against raisings again after a flood */
    if (stageNeed(BUILDINGS[s.kind], 0, 'stone')) { if (s.flooded) { S.stat.reTrips += s.qtrips || 0; S.stat.reN++; } else if (!rebuilt) { S.stat.newTrips += s.qtrips || 0; S.stat.newN++; } }
    s.flooded = false; s.qtrips = 0; if (s.kind === 'house' && standing('limekiln')) s.concrete = true;   /* finished with lime from the kiln: set in concrete (F7) */
    if (s.kind === 'hall') tell('The hall is raised. Quarrels and debts are brought there now, to be heard and settled.');
    else if (s.kind === 'shrine') tell('A shrine of stones stands at the edge of the camp, where the dead are remembered.');
    else if (s.kind === 'church') { tell('The church is finished, stone on stone, larger than any house. The old shrine is taken down.'); for (const q of T.sites.filter(q => q.kind === 'shrine')) T.sites.splice(T.sites.indexOf(q), 1); }
    if (s.kind === 'granary') tell('The granary stands on its posts. Grain put up there will keep through the winter.'); else if (s.kind === 'storehouse') tell('A storehouse, its pots sealed with clay. What is put by in common keeps longer now.');
    if (s.kind === 'well') { T.well = true; tell('The people have dug a well. The fields need not wait for rain.'); }
    else if (first && isHome(s)) tell({ tent: 'A tent of hides is up: the first roof in the valley.',
      hut: 'The first hut stands, timber and thatch.',
      aframe: 'The first lodge stands: poles lashed together at the top with cord, and covered over.',
      pithouse: 'The first pit house: a floor dug knee-deep, and a low roof of poles and turf over it.',
      longhouse: 'The first longhouse stands: room under one roof for a whole kindred.',
      house: 'The first true house stands, timber on a footing of stone.' }[s.kind] + (s.lake ? ' It stands on posts at the water\'s edge.' : ''));
    /* a new roof, or a better one, gladdens those who live under it */
    let whose = ''; if (isHome(s)) for (const b of folk()) if (b.house === s.id || b.id === s.forId) { b.joy = Math.min(1, (b.joy === undefined ? 0.5 : b.joy) + 0.15); if (!whose && b.age >= GROWN) whose = b.name; }
    S.fx.push({ kind: 'hut', by, n: T.huts + (rebuilt ? 0 : 1), id: s.id, x: s.x, y: s.y, what: s.kind, from: rebuilt || '', who: whose, first });
  }
  function construct(a) {
    const T = S.tribe, s = plotFor(a); if (!s) return false;
    if (s === T.bridge) {                                             // timber carried to the ford and laid across it, a few planks at a time
      if (T.wood >= 1) { const c = Math.min(T.wood, s.need - s.wood); T.wood -= c; s.wood += c; a.act = { k: 'bridgework', x: s.ax, y: s.ay }; walk(T.x, T.y, s.ax, s.ay, 0.12); sound(s.ax, s.ay, 3, 'work'); }
      else {
        if (fromPile(a, s.ax, s.ay, 'wood')) return true;
        const bj = standFor(s.ax, s.ay, a, 0.3); if (bj < 0) { stretch(a); return false; }
        return startHaul(a, 'timber', bj, { x: s.ax, y: s.ay });
      }
      if (s.wood >= s.need) { s.done = true; T.bridged[s.key] = true; tell('A bridge of logs now crosses the water where people waded every day.'); }
      return true;
    }
    if (s.kind === 'hedge') {                                         // stakes round a household's fields, a few paces at a time
      if (T.wood < 1) { if (fromPile(a, s.x, s.y, 'wood')) return true; const bj = standFor(s.x, s.y, a, 0.3); if (bj < 0) { stretch(a); return false; } return startHaul(a, 'timber', bj, { x: s.x, y: s.y }); }
      T.wood -= 1; if (!T.fence) T.fence = new Uint8Array(N * N);
      let at = -1, put = 0; for (const c of s.cells) { if (T.fence[c]) continue; T.fence[c] = 2; if (at < 0) at = c; if (++put >= 4) break; }
      s.n = s.cells.filter(c => T.fence[c]).length; if (at < 0) at = s.cells[0]; a.act = { k: 'fence', j: at }; sound(at % N, (at / N) | 0, 3, 'work');
      if (s.n >= s.cells.length) { s.done = true; S.stat.hedges = (S.stat.hedges || 0) + 1; const h = T.sites.find(q => q.id === s.home);
        if (S.stat.hedges === 1) tell('Stakes now stand round ' + (h && folk().find(b => b.house === h.id) ? folk().find(b => b.house === h.id).name + '\'s' : 'a household\'s') + ' fields: the deer had been eating the crop.'); }
      return true;
    }
    if (s === T.wall) {                                               // stakes cut, carried and driven, a few paces of fence at a time
      if (T.wood < 1) {
        if (fromPile(a, T.x, T.y, 'wood')) return true;
        const bj = standFor(T.x, T.y, a, 0.3);
        if (bj < 0) { stretch(a); return false; }
        return startHaul(a, 'timber', bj, { x: T.x, y: T.y });
      }
      /* a few more stakes where the new line has none yet; stakes already standing on it are kept */
      T.wood -= 1; if (!T.fence) T.fence = new Uint8Array(N * N);
      let at = -1, put = 0; for (const c of s.cells) { if (T.fence[c]) continue; T.fence[c] = 1; if (at < 0) at = c; if (++put >= 4) break; }
      s.n = s.cells.filter(c => T.fence[c]).length; if (at < 0) at = s.cells[0]; a.act = { k: 'fence', j: at }; sound(at % N, (at / N) | 0, 3, 'work');
      if (s.n >= s.cells.length) {
        s.done = true;
        /* the new ring is closed: the old stakes now standing inside it are pulled up */
        const ring = new Set(s.cells); for (let i = 0; i < N * N; i++) if (T.fence[i] === 1 && !ring.has(i)) T.fence[i] = 0;
        tell(s.grown ? 'The fence has been carried out round the new houses.' : 'The fence is closed. Nothing on four legs comes in now unless it is led.');
      }
      return true;
    }
    /* trees standing on the plot come down first: felled where they stand, and the first timber for the build */
    if (s.kind !== 'tent' || opt.kit !== 'none') for (let ny = -1; ny <= 1; ny++) for (let nx = -1; nx <= 1; nx++) {
      const j = I(s.x + nx, s.y + ny); if (water[j] || tree[j] <= 0.05) continue;
      const got = fell(j, CHOP * fellPace(a));
      T.wood += got * WOOD_PER_STAND;
      a.act = { k: 'chop', j, site: s.id }; sound(s.x + nx, s.y + ny, 3.5, 'work'); return true;
    }
    const K = BUILDINGS[s.kind], needW = stageNeed(K, s.stage, 'wood') + (s.lake ? 2 : 0), needS = stageNeed(K, s.stage, 'stone');   // what must lie on the plot before the next stage; posts for a house over water
    /* a haul for this plot that could not be walked before dark this morning cannot be walked later the same day either */
    const today = Math.floor(S.tickNo / (DAY || 1)); if (s.haulFail === today && (s.wood < needW ? T.wood < 1 : T.stone < 1)) return false;
    if (s.wood < needW) {
      if (T.wood >= Math.min(1, needW - s.wood - 1e-9) && T.wood > 0.05) { const c = Math.min(T.wood, needW - s.wood); T.wood -= c; s.wood += c; a.act = { k: 'haul', site: s.id, item: 'log' }; walk(T.x, T.y, s.x, s.y, 0.12); return true; }
      /* fell the nearest standing timber along the ways; saplings are left to grow. The further it stands, the less is
         brought back in a day */
      if (fromPile(a, s.x, s.y, 'wood')) return true;
      const bj = standFor(s.x, s.y, a, 0.3);
      if (bj < 0) { s.haulFail = today; return false; }   /* no timber in reach today: other work goes on */
      if (startHaul(a, 'timber', bj, { x: s.x, y: s.y })) return true; s.haulFail = today; return false;
    }
    if (s.stone < needS) {
      if (T.stone >= Math.min(1, needS - s.stone - 1e-9) && T.stone > 0.05) { const c = Math.min(T.stone, needS - s.stone); T.stone -= c; s.stone += c; a.act = { k: 'haul', site: s.id, item: 'stone' }; return true; }
      /* break stone where it shows, or carry cobbles up from the water's edge: whichever costs the less walking for what it gives */
      if (fromPile(a, s.x, s.y, 'stone')) return true;
      /* the quarry: of all the stone showing on common ground, the one that gives most for a day's walk; a deep pit is harder
         to work (deeper and farther both make stone dearer) */
      let bq = -1, vq = 0;
      for (let j = 0; j < N * N; j++) { if (rock[j] < 0.15 || Math.hypot(j % N - s.x, ((j / N) | 0) - s.y) > reachOf(a) * 2 || field[j] || T.sites.some(q => !isHome(q) && Math.abs(q.x - j % N) <= 1 && Math.abs(q.y - ((j / N) | 0)) <= 1) || (owner[j] && T.sites.some(q => q.id === owner[j] && isHome(q)))) continue; const v = 2 * walkEff(s.x, s.y, j % N, (j / N) | 0, 1) * (1 - 0.5 * pit[j]); if (v > vq) { vq = v; bq = j; } }
      const bc = nearestWay(s.x, s.y, j => !water[j] && bank[j] >= 0.75, 0, reachOf(a) * 2), vc = bc < 0 ? 0 : walkEff(s.x, s.y, bc % N, (bc / N) | 0, 1);
      if (bq < 0 && bc < 0) { stretch(a); return false; }
      const bj = vq >= vc ? bq : bc, got = vq >= vc ? 2 : 1;
      s.qtrips = (s.qtrips || 0) + 1;
      if (startHaul(a, 'stone', bj, { x: s.x, y: s.y })) return true; s.haulFail = today; return false;
    }
    /* the materials are on the plot: now hands have to put them up. A stage takes work on the spot (STAGE_WORK steps for a
       middling builder, more for a stage with more in it); the builder stands at the plot while doing it, and nothing rises
       while nobody is there. The first stage is the footing: the ground levelled and the sill or stones laid */
    { const need = STAGE_WORK * (1 + 0.25 * ((K.stages[s.stage] || {}).wood || 0) + 0.35 * ((K.stages[s.stage] || {}).stone || 0)), hand = (0.6 + 0.8 * a.skill.build) * (hasTool(a) ? 1.3 : 1);
      atPlot(a, s); s.work = (s.work || 0) + hand;
      if (s.work < need) { s.part = Math.min(0.99, s.work / need); a.act = { k: 'build', site: s.id, stage: s.stage, part: s.part }; a.buildOn = s.id; sound(s.x, s.y, 3, 'work'); return true; }
      s.work = 0; s.part = 0; a.buildOn = 0; }
    s.stage++; a.act = { k: 'build', site: s.id, stage: s.stage, part: 0 }; sound(s.x, s.y, 3, 'work');
    /* H3: building someone else's house is paid work: the household it is for gives the builder's household half a ration a stage,
       in coin if there is coin, out of what it has to spare */
    { const mine = homeSite(a), forWho = s.forId && S.byId.get(s.forId), fh = forWho && forWho.alive && homeSite(forWho);
      /* who pays: the household living there; for a new house, the one it is being built for, from the roof they are under now; else the place, from the common store */
      const payer = s.members ? s : fh && fh !== mine ? fh : null, field = payer ? 'larder' : 'store', from = payer || T;
      if (isHome(s) && mine && mine !== s && mine !== payer && (from[field] || 0) > (payer ? payer.members * 0.5 : S.popPeople * 0.3)) { const pay = Math.min(0.5, from[field] - (payer ? payer.members * 0.5 : S.popPeople * 0.3));
        if (T.coin) { const m = mixOf(from, field), c = Math.min(pay, m[T.coin]); if (c > 0) { m[T.coin] -= c; from[field] -= c; addFood(mine, 'larder', T.coin, c); T.wages = (T.wages || 0) + c; } }
        else if (pay > 0) { moveFood(from, field, mine, 'larder', pay); T.wages = (T.wages || 0) + pay; } } }
    if (raised(s)) raisedNow(s, a.id);
    return true;
  }
  // The fence. Wolves among the houses once too often, and people who know how to set stakes, and it is begun: a ring round
  // every roof with a little room to spare. Water is left to be its own fence. When the place outgrows it, it is carried out further.
  function planWall() {
    const T = S.tribe, homes = T.sites; if (!homes.length) return;
    let x0 = T.x, y0 = T.y, x1 = T.x, y1 = T.y; for (const q of homes) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
    x0 = clamp(x0 - 3, 0, N - 1); y0 = clamp(y0 - 3, 0, N - 1); x1 = clamp(x1 + 3, 0, N - 1); y1 = clamp(y1 + 3, 0, N - 1);
    const old = T.wall; if (old && old.x0 <= x0 && old.y0 <= y0 && old.x1 >= x1 && old.y1 >= y1) return;
    const cells = [];
    for (let x = x0; x <= x1; x++) {
      cells.push(I(x, y0));
    }
    for (let y = y0 + 1; y <= y1; y++) cells.push(I(x1, y));
    for (let x = x1 - 1; x >= x0; x--) cells.push(I(x, y1));
    for (let y = y1 - 1; y > y0; y--) cells.push(I(x0, y));
    /* the old fence stays up while the new line is driven; stakes already on the new line count as done */
    T.wall = { x0, y0, x1, y1, cells: cells.filter(c => !water[c]), n: 0, done: false, grown: !!old }; if (T.fence) T.wall.n = T.wall.cells.filter(c => T.fence[c]).length;
    for (const c of T.wall.cells) field[c] = 0;
    if (!old) tell('Wolves among the houses once too often. The people are fencing the place round with stakes.');
  }
  // Trades. A camp of a few shares all the work. Once it is a hamlet there are enough hands for some to do one thing well, and
  // what the place is short of decides what they take up: mouths make farmers and fishers, plots make builders, wolves make guards.
  // Trades. While everyone must spend the day finding food, nobody can do anything else. When there is more in the store than
  // mouths need, some hands come free, and what the place most wants decides what they turn to: wolves make guards, families
  // without a roof make builders, hungry years make farmers. Nothing here asks how big the place is.
  function townLife() {
    const T = S.tribe, P = folk(); if (!P.length) return;
    T.threat *= 0.8; T.plenty = T.plenty * 0.6 + 0.4 * (allFood() / P.length);
    if (T.skills.palisade && (T.wall || T.threat >= 2)) planWall();
    const able = P.filter(a => a.age >= GROWN && a.age <= 46), n = able.length; for (const a of P) if (a.age > 46 || a.age < GROWN) a.job = '';
    const spare = Math.floor(n * clamp((T.plenty - 0.7) / 4, 0, 0.45));           // hands the food supply can free from getting food
    if (n < 3 || (spare < 1 && !able.some(a => a.job))) { for (const a of able) a.job = ''; placeJobs(able); yearlyTies(); return; }
    const N_ = T.need, unroofed = Math.max(0, households() - T.sites.filter(isHome).length), work = T.sites.some(q => !raised(q)) || (T.wall && !T.wall.done) || unroofed > 0;
    // wants, strongest first, each asking for hands
    const asks = [['guard', T.threat >= 1.5 ? Math.max(1, Math.round(T.threat / 4)) : 0, T.threat], ['builder', work ? 1 + Math.round(unroofed / 2) : 0, 1 + N_.crowd + N_.cold],
      ['woodcutter', work ? 1 + Math.round(unroofed / 4) : 0, N_.toil + N_.crowd * 0.5], ['mason', work && T.skills.house ? 1 : 0, N_.toil * 0.8]].sort((p, q) => q[2] - p[2]);
    const want = {}; let left = spare; for (const [job, k] of asks) { want[job] = Math.min(k, left); left -= want[job]; }
    // food work: people turn to whatever they have seen bring most home for a day's work. What has not been tried is given
    // a fair chance, and nothing is ever given up entirely, since a bad year for one thing is a good year for another.
    { const KEY = { farmer: 'farm', fisher: 'fish', hunter: 'hunt', gatherer: 'gather' }, R = T.rate;
      if (!T.rateLong) T.rateLong = {};
      for (const k in T.got) { if (T.eff[k] > 0) { const now = T.got[k] / T.eff[k]; R[k] = R[k] === undefined ? now : R[k] * 0.5 + now * 0.5; T.rateLong[k] = T.rateLong[k] === undefined ? now : T.rateLong[k] * 0.8 + now * 0.2; } T.got[k] = 0; T.eff[k] = 0; }
      /* H3: with prices, work is weighed by what it is expected to earn: what a day of it usually brings in (the long run, not one
         bad year) at what that food fetches now. A bad harvest makes grain dear, and the fields worth more hands next year */
      const GOOD = { farmer: 'grain', fisher: 'fish', hunter: 'meat', gatherer: 'fruit' }, earn = k => { const r = T.price ? T.rateLong[KEY[k]] : R[KEY[k]]; return r === undefined ? undefined : r * (T.price ? Math.min(4, T.price[GOOD[k]]) : 1); };
      const kinds = ['farmer', 'fisher', 'hunter', 'gatherer'].filter(k => k !== 'farmer' || T.skills.farm),
        seen = kinds.map(k => earn(k)).filter(v => v !== undefined),
        mean = seen.length ? seen.reduce((p, q) => p + q, 0) / seen.length : 1;
      const w = kinds.map(k => Math.max(0.2 * mean, earn(k) === undefined ? mean : earn(k)) + (k === 'farmer' ? N_.hunger * mean : 0)),
        tot = w.reduce((p, q) => p + q, 0) || 1,
        nFood = Math.max(0, n - (spare - left));
      kinds.forEach((k, q) => { want[k] = spare >= 1 ? Math.round(nFood * w[q] / tot) : 0; }); if (spare >= 1) want.gatherer = n; }
    const have = {}; for (const a of able) { if (a.job && BUILDINGS[JOB_PLACE[a.job]]) continue; /* the work of a place is placeJobs' to give and take */ if (a.job && (have[a.job] || 0) < (want[a.job] || 0)) have[a.job] = (have[a.job] || 0) + 1; else a.job = ''; }
    for (const job of ['guard', 'builder', 'woodcutter', 'mason', 'herder', 'smith', 'potter', 'wright', 'farmer', 'hunter', 'fisher', 'gatherer']) {
      while ((have[job] || 0) < (want[job] || 0)) {
        const free = able.filter(a => !a.job); if (!free.length) break;
        const pick = free.reduce((b, a) => a.skill[JOBS[job]] > b.skill[JOBS[job]] ? a : b); pick.job = job; have[job] = (have[job] || 0) + 1;
        T.trades = T.trades || {};
        if (!T.trades[job] && job !== 'gatherer') {
          T.trades[job] = true;
          tell(pick.name + { farmer: ' has given all ' + (pick.fem ? 'her' : 'his') + ' days to the fields: the first farmer.',
            hunter: ' leads the hunt now, and does little else.',
            fisher: ' is at the water every day: the first to live by fishing.',
            builder: ' has become a builder: there are families without a roof.',
            woodcutter: ' fells timber for the whole place now.',
            mason: ' has taken up stone: the first mason.',
            herder: ' keeps the pen now, and feeds the tame deer through the lean months.',
            smith: ' works at the smithy now: tools for every hand that needs one.',
            potter: ' fires pots at the kiln, for every household\'s larder.',
            wright: ' builds carts in the workshop.',
            guard: ' keeps watch with a spear by day as well as by night. The wolves have been in too often.' }[job]);
        }
      }
    }
    placeJobs(able);
    yearlyTies();
  }
  /* I3: once a year each rented floor's rent is weighed again (half of what the tenants save against the best free lot they could
     have now), and paid out of their larder to the owner's, in coin where there is coin; a rent no one would pay is zero */
  function rents() {
    const T = S.tribe, P = folk(); let tot = 0, n = 0;
    for (const u of T.sites) { if (!u.landlord || !u.members) continue; const land = T.sites.find(q => q.id === u.landlord && q.members); if (!land) { u.landlord = 0; u.rent = 0; continue; }
      const who = P.find(b => b.house === u.id && b.age >= WED); if (!who) continue;
      const free = choosePlotCost(u.kind, who), here = walkYear(u.x, u.y, who, 1.5 * (u.level || 1)); u.rent = isFinite(free) ? Math.max(0, (free - here) * 0.5) : (u.rent || 0);   /* with no free lot to compare against, the rent stands as it was */
      const pay = Math.min(u.rent * 0.1, Math.max(0, (u.larder || 0) - u.members * 0.5));   /* a day of rent is a tenth of a ration */
      if (pay > 0) { if (T.coin) { const m = mixOf(u, 'larder'), c = Math.min(pay, m[T.coin]); if (c > 0) { m[T.coin] -= c; u.larder -= c; addFood(land, 'larder', T.coin, c); } } else moveFood(u, 'larder', land, 'larder', pay); }
      tot += u.rent; n++; }
    T.rentMean = n ? tot / n : 0; (T.rentLog = T.rentLog || []).push([Math.floor(S.t), Math.round(T.rentMean * 100) / 100, n]); if (T.rentLog.length > 120) T.rentLog.shift();
  }
  /* the cost of the best free lot a household could take now, without taking it */
  function choosePlotCost(kind, who) { const keep = S.stat.lotsRefused, saveReach = S.tribe.lotReach, saveAcross = S.tribe.lotAcross, nid = S.nextId;
    const lot = choosePlotFree(kind, who); S.stat.lotsRefused = keep; S.tribe.lotReach = saveReach; S.tribe.lotAcross = saveAcross; S.nextId = nid;
    return lot < 0 ? Infinity : buildWork(kind) / 10 + walkYear(lot % N, (lot / N) | 0, who, 0); }
  /* once a year, whatever the work: quarrels come to a head (G2), and debts are forgiven a little (G3) */
  /* a young grazer whose mother is dead, straying near the camp, is taken in by the people and raised: so beasts are first tamed */
  function strays() {
    const T = S.tribe; if (!S.popPeople) return;
    for (const b of S.agents) { if (!b.alive || b.tame || b.d.people || b.d.eats.meat || b.d.mass < 3 || b.age >= b.d.mature * 0.6) continue;
      const mom = b.mom && S.byId.get(b.mom); if (mom && mom.alive) continue; if (Math.max(Math.abs(b.x - T.x), Math.abs(b.y - T.y)) > 8) continue;
      b.tame = true; b.fear = 0; S.stat.strays = (S.stat.strays || 0) + 1;
      if (!T.skills.herd) { T.skills.herd = true; tell('A ' + (b.sp === 'cow' ? 'calf' : 'fawn') + ' with no mother came wandering to the camp. The children fed it, and now it follows them about.'); } }
  }
  function yearlyTies() {
    const T = S.tribe;
    strays();
    quarrels(); rents();
    /* H1: when many trades fail for want of a match, the good most often handed over in trade is taken by everyone as payment:
       that good is coin. Failures are counted over about the last year */
    { const fy = T.failYear || 0; T.failRate = (T.failRate || 0) * 0.5 + fy * 0.5; T.failYear = 0;
      if (!T.coin && (T.trades2 || 0) > 30 && T.failRate > 15 && T.given) { let best = null, bv = 0; for (const g in T.given) if (T.given[g] > bv) { bv = T.given[g]; best = g; }
        if (best) { T.market = { x: T.x, y: T.y }; T.coin = best; T.coinAt = { trades: T.trades2, failRate: Math.round(T.failRate * 10) / 10, year: Math.floor(S.t) }; tell('Too many trades come to nothing. Now ' + GOODS[best].says + ' is taken by everyone as payment, whether they need it that day or not: it has become the measure of things. The open ground round the fire is kept for a market.'); } } }
    /* debts: a tenth forgiven each year; those of a household that is gone are gone with it */
    if (T.debts) for (const key in T.debts) { const [from, to] = key.split('>').map(Number); T.debts[key] *= presiding() ? 0.8 : 0.9; if (T.debts[key] < 0.05 || !T.sites.some(h => h.id === from) || !T.sites.some(h => h.id === to)) delete T.debts[key]; }
  }
  /* G2: a household that lives next door to a bitter rival, under a roof light enough to leave (a tent or a hut), gives it up and
     builds again somewhere away from them; once in ten years at most */
  function quarrels() {
    const T = S.tribe, P = folk();
    for (const q of T.sites.slice()) {
      if (!isHome(q) || !q.members || !raised(q) || (q.movedT !== undefined && S.t - q.movedT < 10)) continue;
      const mine = P.filter(b => b.house === q.id && b.age >= WED); let worst = null, wv = presiding() ? -1.2 : -0.6;   /* with an elder to hear it, only a worse quarrel drives a household out */
      for (const m of mine) for (const b of P) { if (b.house === q.id || !b.house) continue; const h = homeSite(b); if (!h || cheb(h, q) > PITCH + 1) continue; const v = tieOf(m, b); if (v < wv) { wv = v; worst = [m, b]; } }
      if (!worst) continue;
      const leaving = new Set(P.filter(m => m.house === q.id).map(m => m.id)); for (const m of P) if (m.house === q.id) m.house = 0;
      /* the roof they leave goes to someone with none, if there is anyone; else it is taken down for its timber */
      const roofless = P.find(b => !b.house && !leaving.has(b.id) && b.age >= WED && (!b.partner || b.fem));
      if (roofless) { roofless.house = q.id; const pt = S.byId.get(roofless.partner); if (pt && pt.alive) pt.house = q.id; for (const c of childrenOf(roofless)) if (c.alive && !c.house && c.age < WED) c.house = q.id; q.movedT = S.t; }
      else { const back = stageNeed(BUILDINGS[q.kind], BUILDINGS[q.kind].stages.length - 1, 'wood') * 0.5; T.wood += back; S.stat.woodBack = (S.stat.woodBack || 0) + back;   /* timber from a roof taken down, counted with what is carried home */ for (let j = 0; j < N * N; j++) if (owner[j] === q.id) owner[j] = 0; T.sites.splice(T.sites.indexOf(q), 1); for (const u of T.sites.filter(u => u.upon === q.id)) { for (const m of P) if (m.house === u.id) m.house = 0; T.sites.splice(T.sites.indexOf(u), 1); } }   /* the floors above come down with it */
      T.quarrelMoves = (T.quarrelMoves || 0) + 1;
      tell(worst[0].name + '\'s household has left its ' + q.kind + ' by ' + worst[1].name + '\'s door after too many hard words, and will build again away from them.' + (roofless ? ' ' + roofless.name + ' moves in.' : ''));
      return;   /* one leaving a year is enough to talk about */
    }
  }
  /* F6: the work of a place is taken up by someone when the place stands and what it is for is short (and there is something to
     make it from), by a grown person whose household is not going hungry; the one who has it keeps it while the work is short */
  function placeJobs(able) {
    const T = S.tribe, P = folk(), roofs = T.sites.filter(q => isHome(q) && q.members > 0).length, beasts = S.agents.filter(b => b.alive && b.tame && b.age >= b.d.mature * 0.75).length;
    const short = { dairymaid: mixOf(T, 'store').milk > 1, elder: true, scribe: Object.keys(T.debts || {}).length > 8, healer: P.some(b => b.age > 40), herder: S.agents.some(b => b.alive && b.tame), smith: T.tools < able.length && T.ore >= 0.25, potter: T.pots < roofs && T.wood >= 1, wright: T.cartsMade < beasts && T.wood >= 4 };
    const fed = a => { const h = homeSite(a); return h ? (h.larder || 0) >= h.members * 0.6 : T.store >= P.length * 0.6; };
    for (const job of ['dairymaid', 'elder', 'scribe', 'healer', 'herder', 'smith', 'potter', 'wright']) {
      const place = standing(JOB_PLACE[job]), holders = able.filter(a => a.job === job);
      /* a place's work is for when food is not short: a small or hungry place keeps its hands on food */
      if (!place || !short[job] || (T.plenty < 0.6 && job !== 'elder')) { for (const a of holders) a.job = ''; continue; }   /* a mayor is chosen whatever the larder */
      for (const a of holders.slice(1)) a.job = '';   /* one pair of hands to a place */
      if (holders.length || able.length < 4 || (T.plenty < 1 && job !== 'elder')) continue;
      const free = able.filter(a => (fed(a) || job === 'elder') && (!a.job || a.job === 'gatherer' || a.job === 'farmer' || a.job === 'fisher' || a.job === 'hunter')); if (!free.length) continue;
      /* the elder is whoever the most people trust; the other places take the handiest */
      const trust = a => Object.values(a.ties || {}).filter(v => v >= 0.5).length + (a.age > 40 ? 1 : 0);
      const pick = job === 'elder' ? free.reduce((b, a) => trust(a) > trust(b) ? a : b) : free.reduce((b, a) => a.skill.build > b.skill.build ? a : b); pick.job = job;
      T.trades = T.trades || {};
      if (!T.trades[job]) { T.trades[job] = true; tell(pick.name + { dairymaid: ' works the dairy now, turning the milk to cheese.', elder: ' has been chosen to speak for the place, and sits in the hall to hear its quarrels: the first mayor.', scribe: ' keeps the marks at the tally house now: who owes whom, and how much.', healer: ' keeps the healer\'s house now, and its garden of herbs.', herder: ' keeps the pen now, and feeds the tame deer through the lean months.', smith: ' works at the smithy now: tools for every hand that needs one.', potter: ' fires pots at the kiln, for every household\'s larder.', wright: ' builds carts in the workshop.' }[job]); }
    }
  }
  /* who works where, for the Town panel: every standing place of work and the names of those whose trade is there */
  /* the ledger: everything the place has, counted. It reads the state and changes nothing */
  function ledger() {
    const T = S.tribe, P = folk(), r1 = v => Math.round(v * 10) / 10, out = { people: {}, homes: {}, buildings: {}, building: {}, food: {}, goods: {}, beasts: {}, wild: {}, land: {}, faith: {} };
    out.people.all = P.length; out.people.men = P.filter(a => a.age >= WED && !a.fem).length; out.people.women = P.filter(a => a.age >= WED && a.fem).length;
    out.people.children = P.filter(a => a.age < WED).length; out.people.households = households(); out.people.born = T.born || 0; out.people.died = T.dead || 0; out.people.left = S.stat.left || 0;
    for (const q of T.sites) { if (q.gone || q.kind === 'fence') continue; const k = q.kind, to = raised(q) ? (isHome(q) ? out.homes : out.buildings) : out.building; to[k] = (to[k] || 0) + 1; }
    const tot = {}; for (const g of FOODS) tot[g] = 0;
    { const m = mixOf(T, 'store'); for (const g of FOODS) tot[g] += m[g]; }
    for (const q of T.sites) if ((q.larder || 0) > 0) { const m = mixOf(q, 'larder'); for (const g of FOODS) tot[g] += m[g]; }
    let all = 0; for (const g of FOODS) { out.food[g] = r1(tot[g]); all += tot[g]; } out.food.all = r1(all); out.food.inStore = r1(T.store || 0);
    let onSite = 0, stoneOn = 0; for (const q of T.sites) { onSite += q.wood || 0; stoneOn += q.stone || 0; }
    out.goods.timber = r1((T.wood || 0) + onSite); out.goods.stone = r1((T.stone || 0) + stoneOn); out.goods.firewood = r1(T.fuel || 0); out.goods.hay = r1(T.hay || 0);
    out.goods.pots = r1(T.pots || 0); out.goods.carts = T.carts || 0; if (!BEYOND.tools) { out.goods.tools = r1(T.tools || 0); out.goods.ore = r1(T.ore || 0); }
    for (const a of S.agents) { if (!a.alive || a.d.people) continue; const to = a.tame ? out.beasts : out.wild; to[a.sp] = (to[a.sp] || 0) + 1; }
    let fields = 0, roads = 0; for (let i = 0; i < N * N; i++) { if (field[i] > 0) fields++; if (T.road[i]) roads++; }
    out.land.fields = fields; out.land.ways = roads; out.land.bridges = Object.keys(T.bridged || {}).length; out.land.fenced = T.wall && T.wall.done ? 1 : 0;
    out.faith.shrines = T.sites.filter(q => (q.kind === 'shrine' || q.kind === 'church') && raised(q)).length; out.faith.mournedAtShrine = S.stat.rites || 0; out.faith.grieving = P.filter(a => a.grief > 0.2).length; out.faith.haveSeenTheHand = P.filter(a => a.saw > 0).length; out.faith.offerings = Math.round((T.offer || 0) * 10) / 10; out.godName = T.godName || ''; out.counsel = Object.keys(T.counsel || {}); out.faith.believe = P.filter(a => a.faith > 0.5).length; out.faith.trusting = P.filter(a => a.faith > 0.5 && a.trust > 0.2).length; out.faith.fearful = P.filter(a => a.faith > 0.5 && a.trust < -0.2).length;
    out.known = Object.keys(T.skills).filter(k => T.skills[k]); { const hs = T.sites.filter(q => isHome(q) && q.members > 0 && !q.gone).map(q => (q.larder || 0) / q.members).sort((a, b) => a - b), tot = hs.reduce((a, b) => a + b, 0); out.wealth = hs.length < 2 ? {} : { richest: r1(hs[hs.length - 1]), poorest: r1(hs[0]), tight: P.filter(a => a.age >= GROWN && a.greed > 0.5).length }; if (hs.length >= 4 && tot > 0) { let acc = 0, k = 0; for (let j = hs.length - 1; j >= 0 && acc < tot / 2; j--) { acc += hs[j]; k++; } out.wealth.halfHeldBy = k; out.wealth.ofRoofs = hs.length; } }
    out.band = bandName(T); out.bands = S.tribes.length < 2 ? [] : S.tribes.filter(B => B !== T && S.agents.some(a => a.alive && a.d.people && (a.band || 0) === B.band)).map(B => { const R = relOf(T.band, B.band), n = S.agents.filter(a => a.alive && a.d.people && (a.band || 0) === B.band).length; return { name: bandName(B), people: n, dist: Math.round(Math.hypot(B.x - T.x, B.y - T.y)), met: R.met > 0, feeling: !R.met ? 'unknown to each other' : R.v > 0.5 ? 'kin' : R.v > 0.15 ? 'friends' : R.v > -0.15 ? 'neighbours' : R.v > -0.5 ? 'wary' : 'enemies', raids: R.raids, wed: R.kin }; }); out.herbs = {}; for (let k = 1; k < HERBS.length; k++) { const n = P.filter(a => a.know && a.know[HERBS[k].k]).length; if (n) out.herbs[HERBS[k].k] = n; }
    return out;
  }
  function workplaces() {
    const T = S.tribe, P = folk(), out = [];
    for (const q of T.sites) { const K = BUILDINGS[q.kind]; if (!K || !K.work || !raised(q)) continue; out.push({ place: q.kind, x: q.x, y: q.y, workers: P.filter(a => a.job === K.work).map(a => a.name) }); }
    for (const job of ['farmer', 'fisher', 'hunter', 'woodcutter', 'mason', 'builder', 'guard']) { const w = P.filter(a => a.job === job).map(a => a.name); if (w.length) out.push({ place: JOB_PLACE[job], job, workers: w }); }
    return out;
  }
  // Ideas. Nothing is discovered because time has passed or because there are many people. A thing is worked out when the want
  // of it has been felt for long enough (cold nights, rotted stores, wolves among the houses, backs bent under loads) and when
  // what it takes is lying at hand. Each line: the want, how much of it, the means, and what is said when it comes.
  const made = (T, kind) => { const r = rankOf(kind); return T.sites.some(q => (q.kind === kind && raised(q)) || q.was === kind || (r >= 0 && ((rankOf(q.kind) > r && raised(q)) || rankOf(q.was) > r))); };   /* a better roof standing means the lesser was made on the way to it */
  const tameGrown = () => S.agents.some(b => b.alive && b.tame && b.age >= b.d.mature * 0.75);
  /* MATRIX STEP 1 AND 2: what lies at hand, read from the land by fixed counts (no chance in any of it, so asking never moves the random stream) */
  const oxGrown = () => S.agents.some(b => b.alive && b.tame && b.sp === 'cow' && b.age >= b.d.mature * 0.75);
  const hashAt = (i, salt) => (Math.imul(i + 131 * sd + 7919 * salt, 2654435761) >>> 8) & 1023;   /* the herb hash with its own salt: fixed when the land is made */
  const flintAt = i => rock[i] >= 0.5 && !water[i] && hashAt(i, 11) % 3 === 0;   /* one tile in three of bare outcrop (rock 0.5 or more, not scattered field stone) holds flint */
  const wildGrainAt = i => !water[i] && tree[i] < 0.3 && height[i] < 7 && fert[i] > 0.4 && hashAt(i, 23) % 3 === 0;   /* one open fertile tile in three, below the tree line, has wild grain (the design's level 5 and fertility 0.5 left highland with no farming at all) */
  const clayBedAt = i => hashAt(((i % N) >> 3) + 997 * (((i / N) | 0) >> 3), 37) % 2 === 0;   /* clay beds are patchy: one 8-by-8 stretch of shore in two */
  const wetEdge = i => { const x = i % N, y = (i / N) | 0; return (x > 0 && !!water[i - 1]) || (x < N - 1 && !!water[i + 1]) || (y > 0 && !!water[i - N]) || (y < N - 1 && !!water[i + N]); };
  /* the land round a fire is looked at once per band per step, however often the panel asks */
  const SCAN = new WeakMap();
  const scanned = (T, k, f) => { let o = SCAN.get(T); if (!o || o.t !== S.tickNo || o.x !== T.x || o.y !== T.y) { o = { t: S.tickNo, x: T.x, y: T.y }; SCAN.set(T, o); } return o[k] !== undefined ? o[k] : (o[k] = f()); };
  const barkLand = T => scanned(T, 'bark', () => nearOf(T, 10, i => tree[i] > 0.5) >= 6);
  const clayLand = T => scanned(T, 'clay', () => nearOf(T, 10, i => !water[i] && bank[i] > 0.6 && rock[i] < 0.1 && height[i] < 4 && clayBedAt(i)) >= 4);
  const reedLand = T => scanned(T, 'reeds', () => nearOf(T, 14, i => !water[i] && height[i] < 4 && (soil[i] > 0.9 || grass[i] > 0.2) && wetEdge(i)) >= 4);
  const flintLand = T => scanned(T, 'flint', () => nearOf(T, 24, flintAt) >= 1);
  const grainLand = T => scanned(T, 'grain', () => nearOf(T, 12, wildGrainAt) >= 4);
  const nutLand = T => scanned(T, 'nuts', () => nearOf(T, 14, i => fruit[i] > 0.1) >= 2);
  const fordNear = T => scanned(T, 'ford', () => fords.some(f => f.tiles.some(t => Math.max(Math.abs(t % N - T.x), Math.abs(((t / N) | 0) - T.y)) <= 16)));
  function fibreLand(T) { return scanned(T, 'fibre', () => nearOf(T, 12, i => !water[i] && grass[i] > 0.4) >= 6 || nearOf(T, 14, i => tree[i] > 0.2 && bank[i] > 0.3) >= 3); }   /* nettle and sedge in the grass, lime and willow bast by water */
  function fibreLately(T) { return S.t - (T.fibreT == null ? -9 : T.fibreT) < 1; }
  const waterIn = (T, r) => nearOf(T, r, i => water[i]) > 0;
  const grainPut = T => mixOf(T, 'store').grain > 0.2 || T.sites.some(q => (q.larder || 0) > 0 && mixOf(q, 'larder').grain > 0.2);
  const fishPut = T => mixOf(T, 'store').fish > 0.2;
  /* friendly bands within reach (goodwill over 0.1): what they have can be had by exchange. Read without making a record of the pair */
  const bandFriends = T => S.tribes.filter(B => { if (B === T || !B.pop0) return false; const R = S.rel && S.rel[Math.min(T.band || 0, B.band || 0) + ':' + Math.max(T.band || 0, B.band || 0)]; return !!R && R.v > 0.1 && Math.hypot(T.x - B.x, T.y - B.y) <= BAND_REACH; });
  /* the small effects of what was shown: each only while its knack is known, so a world never shown them runs exactly as before */
  function fishK(T) { return Math.max(T.skills.nets && fibreLately(T) ? 1.4 : 1, T.skills.harpoons ? 1.2 : 1); }   /* nets while fibre is at hand within the year, or barbed points; the better of the two */
  function huntK(T) { return Math.max(T.skills.bow ? 1.5 : 1, T.skills.thrower ? 1.25 : 1); }   /* a party's chance with a bow or a spear-thrower */
  function wearK(T) { return Math.min(T.skills.clothes && T.hideCard ? 0.8 : 1, T.skills.capes && fibreLately(T) ? 0.9 : 1); }   /* the cold out of doors in sewn hides or in capes */
  /* how far this world goes. 'wood': timber, thatch, clay and field stone; nothing of metal, dressed stone or burnt lime is
     worked out (so no smithy, mason's yard, lime kiln or church). Anything else: every idea below is open */
  const BEYOND = opt.age === 'wood' ? { tools: 1, masonry: 1, concrete: 1 } : {};
  const KNACKS = { tent: { word: 'a shelter of branches', via: 'tent' }, fish: { word: 'fishing', via: 'fishing' }, hunt: { word: 'the spear', via: 'hunting' }, gather: { word: 'the digging stick', via: 'roots' }, store: { word: 'a cache', via: 'cache' }, nightfire: { word: 'a fire kept through the night', via: 'hearth' }, flake: { word: 'sharp stones', via: 'cutting' }, spring: { word: 'drinking from running water', via: 'springs' }, smoke: { word: 'smoking food', via: 'smoking' }, grave: { word: 'graves', via: 'graves' },
    /* MATRIX STEP 1 AND 2 (docs/MATRIX.md section 8): new knacks, each one small effect, and each taught only by a row below, never worked out by the idle loop */
    cord: { word: 'cord', via: 'cordage', late: true }, tar: { word: 'birch tar', via: 'tarring', late: true },
    daub: { word: 'daub walls', via: 'daubing', late: true }, clothes: { word: 'fitted clothes', via: 'sewing', late: true }, capes: { word: 'capes', via: 'capes', late: true }, needle: { word: 'the needle', via: 'needles', late: true },
    nets: { word: 'nets', via: 'netting', late: true }, harpoons: { word: 'harpoons', via: 'harpoons', late: true }, quern: { word: 'the grinding stone', via: 'grinding', late: true }, oven: { word: 'the earth oven', via: 'ovens', late: true },
    sickle: { word: 'the sickle', via: 'reaping', late: true }, harenets: { word: 'hare nets', via: 'harenets', late: true }, thrower: { word: 'the spear-thrower', via: 'throwing', late: true }, bow: { word: 'the bow', via: 'archery', late: true },
    pits: { word: 'storage pits', via: 'pits', late: true }, ferment: { word: 'fermented fish', via: 'souring', late: true } };
  const IDEAS = {
    fire:       { need: 'cold',   at: 0.2, can: () => true, say: 'Cold enough to try anything: stone struck on stone over dry moss. The people have fire.' },
    hut:        { need: 'cold',   at: 0.4, can: T => made(T, 'tent'), say: 'Too many cold nights under hides, with timber all around. The people have learned to build huts.' },
    house:      { need: 'cold',   at: 0.75, can: T => made(T, 'hut'), say: 'Wind through the thatch, winter after winter. The people have learned to build in timber on a footing of stone.' },
    masonry:    { need: 'cold',   at: 0.6, can: T => T.skills.tools && made(T, 'house'), say: 'Masonry. With tools that cut it, stone is laid true and the winter stays outside.' },
    farm:       { need: 'hunger', at: 0.15, can: T => T.huts > 0, say: 'Hungry seasons, and grain spilled by the store coming up green. The people have begun to sow.' },
    plough:     { need: 'hunger',
      at: 0.3,
      can: T => T.skills.farm && tameGrown(),
      say: 'Plough. Still not enough from the fields, and a tame beast standing idle: now it drags a share through the ground.' },
    pottery:    { need: 'spoil',  at: 1.0, can: T => T.skills.fire, say: 'Pottery. Too much lost to damp and mice. Clay hardened by the fire keeps food dry.' },
    granary:    { need: 'spoil',
      at: 1.6,
      can: T => T.skills.farm && T.skills.pottery && (made(T, 'hut') || made(T, 'house')),
      say: 'Granary. Harvests rotting in a corner: the people have raised a store off the ground.' },
    well:       { need: 'water',  at: 0.45, can: T => T.huts > 0, say: 'So many buckets carried so far. The people mean to dig a well.' },
    irrigation: { need: 'water',  at: 1.0, can: T => T.skills.farm && T.well, say: 'Irrigation. Crops lost to dry weeks with water standing in the well: now it runs to the fields in ditches.' },
    palisade:   { need: 'danger', at: 2.0, can: T => T.skills.hut, say: 'Palisade. Wolves among the houses once too often: stakes can be set close enough to stop them.' },
    wheel:      { need: 'toil',   at: 0.5, can: () => tameGrown(), say: 'Every log carried on a shoulder, and a tame beast with nothing to pull. The people have built a cart.' },
    tools:      { need: 'toil',
      at: 0.7,
      can: T => T.skills.fire && T.stoneWork >= 8,
      say: 'Tools. Among the broken stone, some that ran bright in the fire: an axe that bites, a chisel that cuts.' },
    medicine:   { need: 'loss',   at: 2.0, can: () => folk().some(a => a.skill.gather > 1.2), say: 'Medicine. Too many buried. Those who know plants have learned which ones help.' },
    writing:    { need: 'reckon', at: 2.5, can: () => allFood() > S.popPeople, say: 'Writing. Too many households and too much in the store to hold in one head: marks are made for what is owed.' },
    council:    { need: 'order',  at: 2.0, can: () => folk().some(a => a.age >= WED && Object.values(a.ties || {}).filter(v => v >= 0.5).length >= 4), say: 'Too many quarrels left to fester, too many debts unpaid. The people will meet, and one they all trust will speak for the place.' },
    cheese:     { need: 'spoil',  at: 1.5, can: T => (T.milked || 0) > 20, say: 'Cheese. So much milk gone sour in the store. Pressed and salted, the curd keeps through the winter.' },
    rites:      { need: 'loss',   at: 1.2, can: T => T.skills.fire, say: 'So many buried. The people have begun to keep the dead: stones set up, a fire kept, the names said over.' },
    bridge:     { need: 'cross',  at: 1.2, can: T => T.skills.hut, say: 'Bridge. Too many days lost wading the ford, and the river too high to cross half the year. Logs can be laid across it.' },
    midden:     { need: 'sick',   at: 2.0, can: T => T.huts > 0, say: 'Too many children buried after a fever. The people have begun to carry their waste away from the houses, to a pit downwind.' },
    concrete:   { need: 'flood',  at: 3.0, can: T => T.skills.masonry && T.skills.fire, say: 'Concrete. The river took the houses again. Burnt lime, sand and stone set like rock, and stay.' }
  };
  /* F7: what each idea works through. Knowing it changes nothing by itself: it is the building, the made thing or the work on
     the ground named here that does. The tests hold every idea to a row of BUILDINGS or to one of the works (WORKS) */
  const WORKS = { midden: 'waste carried from every house to a pit away from the roofs', hearth: 'a fire laid and fed at a hearth', fields: 'sown field tiles', ditches: 'ditch tiles dug from the well', bridge: 'a bridge laid across a ford', fishing: 'fish caught in the shallows and brought home', hunting: 'game brought down with a pointed pole', roots: 'roots and greens dug from the ground', cache: 'food kept under stones or on poles, so it rots more slowly', cutting: 'poles and meat cut with an edge of struck stone', springs: 'water drunk where it runs, not from still pools', smoking: 'fish and meat hung in the smoke of the fire', graves: 'the dead laid in the earth',
    cordage: 'fibre twisted into cord', tarring: 'birch bark burnt down to tar for hafting', daubing: 'hut and house walls daubed with clay (roof 0.85 as cold)', sewing: 'hides sewn close with a needle (out of doors 0.8 as cold)',
    capes: 'capes of grass and bast (out of doors 0.9 as cold)', needles: 'needles of bone, for sewing', netting: 'nets set in the water (fish 1.4 times)', harpoons: 'barbed points for fish (fish 1.2 times)',
    grinding: 'grain and nuts ground on a stone (a larder feeds 0.1 more)', ovens: 'food cooked through in an earth oven (0.05 more from a lit hearth)', reaping: 'seed grass cut with a sickle (1.25 times; harvest 1.15)',
    harenets: 'nets across the hare runs (snares 1.6 times)', throwing: 'spears thrown with a spear-thrower (a party 1.25 times)', archery: 'darts shot from a bow (a party 1.5 times, a chance kill 1.3)',
    pits: 'grain and nuts sealed in pits in dry ground (rot 0.6 as fast in the store)', souring: 'fish soured in skins (rot 0.4 as fast in the store)' };
  const IDEA_VIA = { midden: 'midden', fire: 'hearth', hut: 'hut', house: 'house', masonry: 'masonsyard', farm: 'fields', plough: 'workshop', pottery: 'kiln', granary: 'granary', well: 'well',
    irrigation: 'ditches', palisade: 'fence', wheel: 'workshop', tools: 'smithy', medicine: 'healerhouse', writing: 'tallyhouse', bridge: 'bridge', concrete: 'limekiln', council: 'hall', rites: 'shrine', cheese: 'dairy' };
  /* THE HAND'S IDEAS (owner's design, 2026-11-28). The player may put a want the people feel together with a thing they have at hand. Where the
     pair fits a row below, and the want is felt as strongly and the means are there exactly as for an idea found alone (IDEAS[k].at and can), the
     idea comes to the most curious grown mind as if it had been shown: the player stands in for the mind that works it out. With opt.invent 'hand'
     nobody works anything out alone, so a place nobody shows anything to stays as it is. Each row may name its own want, its own strength (at) and its own means (can)
     where that differs from the idea's own (a bigger house from crowding as well as from cold). why: what is said when the means are not there yet */
  const NEED_WORD = { cold: 'the cold', hunger: 'hunger', spoil: 'food rotting', water: 'water carried far', danger: 'wolves', flood: 'floods', toil: 'heavy loads',
    crowd: 'too many under one roof', loss: 'the dead', reckon: 'too much to keep track of', cross: 'rivers to wade', sick: 'fever', order: 'quarrels', meat: 'no meat', dark: 'the dark', far: 'food far to find', ill: 'sickness', miss: 'empty hunts' };
  const nearOf = (T, r, f) => { let n = 0; area(T.x, T.y, r, i => { if (f(i)) n++; }); return n; };
  const HAVES = {
    wood:  { word: 'wood', has: T => (T.wood || 0) >= 1 || nearOf(T, 14, i => tree[i] > 0.5) >= 3 },
    stone: { word: 'stone', has: T => (T.stone || 0) >= 1 || nearOf(T, 16, i => rock[i] >= 0.15 && !water[i]) >= 2 || fordNear(T) },   /* river cobbles at a ford count */
    earth: { word: 'earth', has: () => true },
    water: { word: 'water', has: T => !!T.well || nearOf(T, 20, i => water[i]) > 0 },
    fire:  { word: 'fire', has: T => !!T.skills.fire },
    /* seed: grain put by, wild grain standing near (one open tile in three, by a fixed hash), or a friendly band that farms. Fruit is nuts now */
    seed:  { word: 'seed', has: T => grainPut(T) || grainLand(T) || bandFriends(T).some(B => !!B.skills.farm) },
    beast: { word: 'tame beast', card: 'a tame beast', has: () => tameGrown() },
    milk:  { word: 'milk', has: T => (T.milked || 0) > 0 },
    herbs: { word: 'herbs', has: () => folk().some(a => (a.know && Object.values(a.know).some(v => v > 0.3)) || (a.skill && a.skill.gather > 1.2)) },
    elder: { word: 'trusted elder', card: 'a trusted elder', has: () => folk().some(a => a.age >= WED && Object.values(a.ties || {}).filter(v => v >= 0.5).length >= 4) },
    /* MATRIX STEP 1 AND 2 */
    bark:  { word: 'bark', has: barkLand },   /* a real wood close by: 6 tiles of grown trees within 10 */
    clay:  { word: 'clay', has: clayLand },   /* stone-free low ground by open water, in a stretch of shore that holds clay */
    reeds: { word: 'reeds', has: reedLand },   /* wet or grassy low ground at the water's edge */
    fibre: { word: 'fibre', has: T => fibreLand(T) || fibreLately(T) },   /* stems cut in the warm months keep through the winter */
    nuts:  { word: 'nuts', has: T => mixOf(T, 'store').fruit > 0.5 || T.sites.some(q => (q.larder || 0) > 0 && mixOf(q, 'larder').fruit > 0.5) || nutLand(T) },   /* nuts, acorns and roots */
    flint: { word: 'flint', has: T => flintLand(T) || bandFriends(T).some(B => flintLand(B)) },   /* flint in the rock within 24, or from a friendly band that has it */
    hide:  { word: 'hides', has: T => !!T.hideCard },   /* skins from the kills, while they last */
    bone:  { word: 'bone', has: T => (T.bone || 0) >= 1 },
    cord:  { word: 'cord', has: T => !!T.skills.cord && (fibreLately(T) || fibreLand(T)) },   /* made: known, and fibre to make it from this year */
    tar:   { word: 'tar', has: T => !!T.skills.tar && !!T.skills.fire && barkLand(T) }   /* made: known, a fire, and bark to burn */
  };
  /* which row of the panel each thing sits in: from the land, from beasts, or made and kept by people */
  const HAVE_GROUP = { wood: 'land', bark: 'land', stone: 'land', flint: 'land', earth: 'land', clay: 'land', water: 'land', reeds: 'land', fibre: 'land', nuts: 'land', seed: 'land', herbs: 'land',
    hide: 'beasts', bone: 'beasts', beast: 'beasts', milk: 'beasts', fire: 'made', cord: 'made', tar: 'made', elder: 'made' };
  const NO_ROOF = 'Nobody here has a roof of their own yet: that comes first.';
  const RECIPES = [
    { need: 'crowd', have: 'wood', k: 'tent', at: 0.3, can: () => true, say: 'Nowhere to lie but the open ground, and branches all around. They begin to bend them over and tie them into a roof: the people make shelters of branches.' },
    { need: 'meat', have: 'water', look: 'They watch fish in the shallows.', k: 'fish', at: 0.12, can: () => true, say: 'Days of fruit and nothing else, and fish in the shallows. Caught by hand, they are good to eat: the people fish.' },
    { need: 'dark', have: 'wood', look: 'They huddle in the dark among dry sticks.', k: 'fire', at: 0.35, can: () => true, say: 'Night after night in the dark. A stick spun hard in a notch of dry wood smokes, and the moss catches: the people have fire.' },
    { need: 'dark', have: 'stone', k: 'fire', at: 0.35, can: () => true, say: 'Night after night in the dark. A firestone struck on flint throws a spark into dry moss: the people have fire.' },
    { need: 'dark', have: 'fire', look: 'Each night the embers die and the dark comes back.', k: 'nightfire', at: 0.35, can: T => !!T.skills.fire, say: 'The fire goes out each night, and the dark comes back. Fed with sticks until morning, it keeps the dark and the wolves away: the people keep a fire through the night.' },
    { need: 'meat', have: 'stone', look: 'They pull at a carcass with their fingers. Stones lie about.', k: 'flake', at: 0.2, can: () => true, say: 'Still no meat, and a carcass the wolves have left. A stone struck so it splits leaves an edge, and the edge cuts meat from the bone: the people make sharp stones.' },
    { need: 'ill', have: 'water', look: 'The sick drank from a still pool.', k: 'spring', at: 0.25, can: () => true, say: 'One after another they fall ill. They leave the still pools and drink where the water runs: the people drink from running water.' },
    { need: 'spoil', have: 'stone', look: 'Fruit lies rotting where it was dropped.', k: 'store', at: 0.15, can: () => true, say: 'Food left lying, gone soft and gnawed. Under heaped stones it keeps: the people have a cache.' },
    { need: 'spoil', have: 'wood', k: 'store', at: 0.15, can: () => true, say: 'Food left lying, gone soft and gnawed. On a platform of poles, out of reach, it keeps: the people have a cache.' },
    { need: 'spoil', have: 'fire', look: 'Fish hung near the fire smells of smoke and keeps longer.', k: 'smoke', at: 0.25, can: T => !!T.skills.store && !!T.skills.fire, say: 'Fish and meat gone bad even under the stones. Hung in the smoke of the fire, they dry and keep: the people smoke their food.', why: 'Smoke would keep food, but they have nowhere yet to keep food at all.' },
    { need: 'meat', have: 'wood', look: 'Deer watch them from the edge of the trees.', k: 'hunt', at: 0.3, can: T => !!T.skills.flake, say: 'Still too little meat, and deer on every side. A pole cut and scraped to a point with a sharp stone: the people hunt.' },
    { need: 'meat', have: 'wood', k: 'hunt', at: 0.3, can: T => !!T.skills.fire, say: 'Still too little meat, and deer on every side. A pole turned in the fire until its tip is black and hard: the people hunt.', why: 'A pointed pole wants an edge to cut it with or a fire to harden it in, and they have neither yet.' },
    { need: 'danger', have: 'wood', k: 'hunt', at: 0.3, can: T => !!T.skills.flake || !!T.skills.fire, say: 'Wolves at the edge of the camp. A pole worked to a hard point keeps them off and brings down game: the people hunt.', why: 'A pointed pole wants an edge to cut it with or a fire to harden it in, and they have neither yet.' },
    { need: 'loss', have: 'earth', look: 'They do not know what to do with the dead.', k: 'grave', at: 1, can: () => true, say: 'One of them lies still and does not wake. The earth is opened and closed over them: the people bury their dead.' },
    { need: 'far', have: 'wood', look: 'The fruit trees are bare, and the ground is soft.', k: 'gather', at: 0.1, can: () => true, say: 'The fruit is gone and the walks grow longer. A stick pushed into the soft ground turns up roots: the people dig for food.' },
    { need: 'hunger', have: 'wood', k: 'gather', at: 0.05, can: () => true, say: 'Hungry, and the fruit is gone. A stick pushed into the soft ground turns up roots: the people dig for food.' },
    { need: 'cold', have: 'stone', k: 'fire', say: 'Stone struck on stone over dry moss, as if someone had shown them. The people have fire.' },
    { need: 'cold', have: 'stone', k: 'house', why: 'They pile stones against the wind. A footing of stone wants timber walls on it, and nobody here has raised so much as a hut.' },
    { need: 'cold', have: 'stone', k: 'masonry' },
    { need: 'cold', have: 'wood', k: 'hut', why: 'They lean poles together, but they have never even pitched a tent to start from.' },
    { need: 'crowd', have: 'wood', k: 'hut', at: 0.8, can: T => made(T, 'tent') || (!!T.skills.tent && opt.kit !== 'none'), say: 'Too many under each roof, with timber all around. The people have learned to build huts.', why: opt.kit === 'none' ? 'The first shelter is still going up. When it stands, they will want better.' : 'They lean poles together, but they have never even pitched a tent to start from.' },
    { need: 'crowd', have: 'wood', k: 'house', at: 0.8, can: T => IDEAS.house.can(T) && (opt.kit !== 'none' || (!!T.skills.fire && !!T.skills.flake)), why: 'Too many under each roof, but nobody has ever raised a hut to build a bigger one from.' },
    { need: 'hunger', have: 'seed', k: 'farm', why: 'They look from the seed to the bare ground. A field wants someone who stays by it, under a roof of their own.' },
    { need: 'hunger', have: 'beast', k: 'plough', can: T => !!T.skills.farm && oxGrown(), why: T => !T.skills.farm ? 'The beast could pull, but there is no sown field for it to pull through.' : 'A share wants a grown ox to drag it, and there is none.' },
    /* nets before irrigation: the same pair, and nets come first in the age */
    { need: 'hunger', have: 'water', k: 'nets', at: 0.3, can: T => !!T.skills.cord, say: 'Cord knotted into a net and set across the water. It comes up full.', why: 'They watch the fish slip past their hands. Something knotted, to hold them, is wanting.' },
    { need: 'hunger', have: 'water', k: 'irrigation', at: 0.3, why: 'Water led to the crops wants fields to lead it to, and a well to draw it from.' },
    { need: 'spoil', have: 'clay', k: 'pottery', why: 'Clay would keep food dry if it were hardened, and they have no fire to harden it.' },
    { need: 'spoil', have: 'wood', k: 'granary', can: T => (made(T, 'hut') || made(T, 'house')) && grainPut(T), why: 'A store raised off the ground wants a roof of their own beside it and grain to put in it.' },
    { need: 'spoil', have: 'seed', k: 'granary', can: T => (made(T, 'hut') || made(T, 'house')) && grainPut(T), why: 'A store raised off the ground wants a roof of their own beside it and grain to put in it.' },
    { need: 'spoil', have: 'milk', k: 'cheese', can: T => (T.milked || 0) > 20 && ((T.pots || 0) > 0 || !!T.hideCard), say: 'Cheese. So much milk gone sour in the store. Pressed in a pot or a skin, the curd keeps through the winter.', why: 'Not yet enough milk goes sour for anyone to think of keeping it, or nothing to strain it through.' },
    { need: 'water', have: 'earth', k: 'well', why: NO_ROOF },
    { need: 'danger', have: 'wood', k: 'palisade', why: 'Stakes set close enough to stop a wolf want hands that have built a hut.' },
    { need: 'toil', have: 'beast', k: 'wheel' },
    { need: 'toil', have: 'stone', k: 'tools' },
    { need: 'loss', have: 'herbs', k: 'rites', say: 'Flowers and sweet herbs laid in the grave under the dead. The people have begun to keep their dead.', why: 'Without fire to keep by them, the dead are only buried.' },
    { need: 'sick', have: 'herbs', k: 'medicine', at: 1.5, why: 'Nobody knows the plants well enough yet to tell which ones help.' },
    { need: 'loss', have: 'stone', k: 'rites', why: 'Without fire to keep by the stones, the dead are only left.' },
    { need: 'loss', have: 'fire', k: 'rites' },
    { need: 'sick', have: 'earth', k: 'midden', why: NO_ROOF },
    { need: 'cross', have: 'wood', k: 'bridge', why: 'They look from the logs to the river. Nobody here has raised so much as a hut; laying timber over water is beyond them yet.' },
    { need: 'reckon', have: 'wood', k: 'writing', at: 1.0, why: 'Marks cut in a stick are for what is owed, and there is not yet so much in the store to keep count of.' },
    { need: 'order', have: 'elder', k: 'council', at: 1.2 },
    /* MATRIX STEP 1 (docs/MATRIX.md 8.1): more ways to what they already know */
    { need: 'cold', have: 'bark', k: 'hut', say: 'Bark peeled in sheets and laid over bent poles. The people have built huts.', why: 'They strip bark for a roof, but they have never even pitched a tent to start from.' },
    { need: 'cold', have: 'reeds', k: 'hut', say: 'Reeds cut by the armful and bound over a frame of poles. The people have built huts.', why: 'They cut reeds for a roof, but they have never even pitched a tent to start from.' },
    { need: 'cold', have: 'earth', k: 'hut', can: T => made(T, 'tent') && (HAVES.wood.has(T) || nearOf(T, 14, i => tree[i] > 0.2) >= 1 || HAVES.bone.has(T)), say: 'A floor dug down out of the wind, poles over it and turf on the poles. The people have built huts, half under the ground.', why: T => made(T, 'tent') ? 'A pit out of the wind wants poles or bones to roof it, and there are none to hand.' : 'They scrape at the ground, but they have never even pitched a tent to start from.' },
    { need: 'crowd', have: 'stone', k: 'house', at: 0.8, can: T => IDEAS.house.can(T) && (opt.kit !== 'none' || (!!T.skills.fire && !!T.skills.flake)), why: 'Too many under each roof, but nobody has ever raised a hut to build a bigger one from.' },
    { need: 'crowd', have: 'clay', k: 'house', at: 0.8, can: T => IDEAS.house.can(T) && HAVES.wood.has(T) && (opt.kit !== 'none' || (!!T.skills.fire && !!T.skills.flake)), say: 'Walls of woven rods daubed thick with clay, on a frame of posts: a bigger house.', why: T => made(T, 'hut') ? 'Clay makes a wall only over a frame of rods, and there is no timber here for one.' : 'Too many under each roof, but nobody has ever raised a hut to build a bigger one from.' },
    { need: 'water', have: 'stone', k: 'well', say: 'A shaft dug down to the water and lined with stones so it does not fall in. The people have a well.', why: NO_ROOF },
    { need: 'loss', have: 'elder', k: 'rites', say: 'The eldest says the names of the dead by the fire, and the others say them after. The people have begun to keep their dead.', why: 'Without fire to keep by them, the dead are only buried.' },
    { need: 'loss', have: 'earth', k: 'rites', say: 'The dead laid side by side in one place, with what was theirs. The people have a burial ground.', why: 'Without fire to keep by them, the dead are only buried.' },
    { need: 'sick', have: 'water', k: 'well', at: 1.5, why: NO_ROOF },
    { need: 'cross', have: 'cord', k: 'bridge', say: 'Logs lashed together with cord and laid across the ford.', why: 'They look from the cord to the river. Nobody here has raised so much as a hut; laying timber over water is beyond them yet.' },
    { need: 'reckon', have: 'bone', k: 'writing', at: 1.0, say: 'Notches cut along a bone, one for each thing owed.', why: 'Marks cut in a bone are for what is owed, and there is not yet so much in the store to keep count of.' },
    /* cord and tar: the matrix gives them to the founders; the guided game begins knowing nothing, so they are found early, from fibre and from bark */
    { need: 'cold', have: 'fibre', k: 'cord', at: 0.3, can: () => true, say: 'Nettle stems soaked and split, the strands rolled along the thigh until they hold: the people twist cord.' },
    { need: 'toil', have: 'fibre', k: 'cord', at: 0.3, can: () => true, say: 'Bast stripped from the willows and twisted into cord. A bundle tied is a bundle carried: the people twist cord.' },
    { need: 'toil', have: 'bark', k: 'tar', at: 0.3, can: T => !!T.skills.fire, say: 'Birch bark rolled tight and burnt under a stone. Black pitch runs from it and sets hard, and a blade set in it stays in its handle: the people have tar.', why: 'Bark gives up its pitch only to a fire, and they have none.' },
    { need: 'miss', have: 'bark', k: 'tar', at: 0.3, can: T => !!T.skills.fire, say: 'Birch bark burnt under a stone until black pitch runs. A point set in it no longer flies off the shaft: the people have tar.', why: 'Bark gives up its pitch only to a fire, and they have none.' },
    /* MATRIX STEP 2: warmth, food and hunting */
    { need: 'cold', have: 'clay', k: 'daub', at: 0.6, can: T => made(T, 'hut') && (HAVES.wood.has(T) || HAVES.reeds.has(T)), say: 'Wet clay pressed into walls of woven rods, drying hard. The draughts are gone.', why: T => made(T, 'hut') ? 'Clay wants a wall of woven rods or reeds to hold it, and there is nothing to weave.' : 'Clay would stop the wind in a wall, but there is no hut here to daub.' },
    { need: 'cold', have: 'hide', k: 'clothes', at: 0.55, can: T => !!T.skills.needle, say: 'Hides cut to the body and sewn close in layers. They can stay out in the cold for longer.', why: 'Hides tied on let the wind in. Something fine enough to sew them close is wanting.' },
    { need: 'cold', have: 'fibre', k: 'capes', at: 0.45, can: T => !!T.skills.cord, say: 'Grass and bast twined into capes and leggings. The rain runs off them.', why: 'Loose stems blow away. They would have to be twisted into cord first.' },
    { need: 'cold', have: 'cord', k: 'capes', at: 0.45, can: T => HAVES.fibre.has(T), say: 'Grass and bast twined into capes and leggings. The rain runs off them.', why: 'Cord alone covers nobody; it wants grass or bast to twine into it.' },
    { need: 'cold', have: 'bone', k: 'needle', at: 0.5, can: T => HAVES.flint.has(T) || HAVES.stone.has(T), say: 'A splinter of bone scraped to a point and bored through at one end: a needle.', why: 'A splinter of bone, and nothing hard enough to point it or bore it.' },
    { need: 'hunger', have: 'cord', k: 'nets', at: 0.3, can: T => waterIn(T, 20), say: 'Cord knotted into a net and set across the water. It comes up full.', why: 'Knotted cord would hold fish, if there were water near enough to fish.' },
    { need: 'hunger', have: 'fibre', k: 'nets', at: 0.3, can: T => !!T.skills.cord && waterIn(T, 20), say: 'Nettle fibre twisted and knotted into a net. It comes up full.', why: T => !T.skills.cord ? 'Loose stems will not hold a fish. They would have to be twisted into cord first.' : 'A net wants water near enough to set it in.' },
    { need: 'hunger', have: 'bone', k: 'harpoons', at: 0.3, can: T => waterIn(T, 20), say: 'Antler cut into barbed points and set on shafts. The fish that slip past the hand are speared.', why: 'A barbed point is for fish, and there is no water near enough to fish.' },
    { need: 'hunger', have: 'stone', k: 'quern', at: 0.4, can: T => HAVES.seed.has(T) || HAVES.nuts.has(T), say: 'Seed and roots rubbed between a flat stone and a round one: meal that goes further.', why: 'A flat stone and a round one, and nothing put by to grind between them.' },
    { need: 'hunger', have: 'nuts', k: 'quern', at: 0.4, can: T => HAVES.stone.has(T), say: 'Acorns and roots crushed between a flat stone and a round one: meal that goes further.', why: 'Acorns want crushing, and there is no stone to hand to crush them on.' },
    { need: 'hunger', have: 'flint', k: 'sickle', at: 0.4, can: T => HAVES.seed.has(T), say: 'Flint blades set in a curved haft. Seed grass falls to it in armfuls.', why: 'A sharp edge, and no stand of seed grass near enough to cut.' },
    { need: 'hunger', have: 'tar', k: 'sickle', at: 0.4, can: T => HAVES.flint.has(T) && HAVES.seed.has(T), say: 'Flint blades set in a curved haft with pitch. Seed grass falls to it in armfuls.', why: 'Glue to set blades in a haft wants flint to set, and seed grass to cut.' },
    { need: 'hunger', have: 'fire', k: 'oven', at: 0.25, can: T => !!T.skills.fire && (HAVES.stone.has(T) || HAVES.clay.has(T)), say: 'Stones heated in the fire and buried with the food in a pit. It comes out cooked through, and nothing burnt.', why: 'They have fire, but nothing to hold its heat round the food.' },
    { need: 'miss', have: 'cord', k: 'harenets', at: 0.3, can: () => true, say: 'Long nets of cord strung across the runs. Hares are driven into them, many at a time.' },
    { need: 'miss', have: 'bone', k: 'thrower', at: 0.45, can: () => true, say: 'An antler hook to throw the spear with. It flies twice as far.' },
    { need: 'miss', have: 'wood', k: 'bow', at: 0.7, can: T => !!T.skills.cord && (!!T.skills.tar || HAVES.flint.has(T)), say: 'A springy stave strung with cord, and darts tipped with flint. The dart flies before the beast hears it.', why: T => !T.skills.cord ? 'A springy stave would throw a dart, if there were cord to string it.' : 'A dart wants a point that stays on: flint, or pitch to set it.' },
    { need: 'spoil', have: 'earth', k: 'pits', at: 4, can: () => true, say: 'A pit dug in dry ground, lined with grass and sealed with earth. Grain and nuts keep.' },
    { need: 'spoil', have: 'bark', k: 'pits', at: 4, can: () => true, say: 'A pit lined with bark and sealed with earth. Grain and nuts keep.' },
    { need: 'spoil', have: 'nuts', k: 'pits', at: 4, can: () => true, say: 'Acorns and hazelnuts put down in a pit and sealed with earth. They keep through the winter.' },
    { need: 'spoil', have: 'hide', k: 'ferment', at: 4, can: fishPut, say: 'Fish packed into a pit wrapped in skins, and left to sour. It keeps for months.', why: 'Skins to wrap food in, and no catch of fish to keep.' },
    { need: 'flood', have: 'stone', k: 'concrete' }
  ];
  /* an idea becomes known: by a mind of the place (idle), or because the player showed it (by hand). The want it answers eases */
  function learn(k, best, eased, byHand) {
    const T = S.tribe, d = IDEAS[k];
    if (best) { T.foundBy = T.foundBy || {}; T.foundBy[k] = best.name; best.found = (best.found || []).concat([k]); }
    T.skills[k] = true; if (k === 'writing') T.writingDebts = Object.keys(T.debts || {}).length;   /* how much was owed when marks were first made, for the record */
    if (eased !== 'danger') T.need[eased] *= 0.5;
    if (byHand) { S.stat.shown = (S.stat.shown || 0) + 1; T.shown = (T.shown || []).concat([k]); }
    return T.foundBy && T.foundBy[k] ? (byHand ? ' It came to ' + T.foundBy[k] + ' all at once, as if someone had shown it.' : ' It was ' + T.foundBy[k] + ' who worked it out.') : '';
  }
  const curiousMind = () => { const minds = folk().filter(b => b.age >= GROWN && b.age <= 60); return minds.length ? minds.reduce((p, q) => (q.curious || 0) > (p.curious || 0) ? q : p) : null; };
  /* what the player may put together just now: the wants felt and the things at hand, for the panel */
  /* the player needs only that a want is felt (the card is shown): no waiting for it to grow. The idea's own strength (at) still paces
     the idle game, where people work things out alone. A want not felt yet can be taught ahead, but only to someone who trusts the hand */
  const FELT = 0.15, FORESEE = 0.75;
  const shownAt = r => Math.min(FELT, r.at || IDEAS[r.k].at);
  const believer = () => { let b = null; for (const a of folk()) if (a.age >= GROWN && a.age <= 60 && (a.faith || 0) >= FORESEE && (!b || a.faith > b.faith)) b = a; return b; };
  function combos() {
    const T = S.tribe, N_ = T.need, needs = [], has = {}, mind = S.popPeople > 0 && !!curiousMind();   /* nothing is ready without a grown mind to show it to */
    for (const k in HAVES) has[k] = HAVES[k].has(T);   /* each thing looked for once */
    for (const k in NEED_WORD) {
      const open = RECIPES.filter(r => r.need === k && !T.skills[r.k] && !BEYOND[r.k]), v = N_[k] || 0;
      const felt = v >= FELT || open.some(r => v >= shownAt(r));
      if (!felt) {   /* not felt yet: offered ahead when there is a way to answer it now, as a card that wants trust */
        const ahead = open.find(r => has[r.have] && (r.can ? r.can(T) : IDEAS[r.k].can(T)));
        if (ahead && mind) { const trusted = !!believer(); needs.push({ k, word: NEED_WORD[k], v: Math.round(v * 100) / 100, at: 0, ready: false, coming: true, trusted, hint: trusted ? ahead.have : '', look: '', waiting: !trusted, answered: false }); }
        continue;
      }
      /* the bar runs toward the nearest answer they could take now (the means there, the thing at hand); failing that, toward any answer */
      const can = open.filter(r => has[r.have] && (r.can ? r.can(T) : IDEAS[r.k].can(T))), pool = can.length ? can : open;
      const at = pool.length ? Math.min(...pool.map(r => r.at || IDEAS[r.k].at)) : 0, fit = can.find(r => v >= shownAt(r));
      needs.push({ k, word: k === 'crowd' && !T.sites.some(q => !q.gone && isHome(q)) ? 'no roof' : k === 'dark' && T.skills.fire ? 'the fire dies at night' : NEED_WORD[k], v: Math.round(v * 100) / 100, at, ready: !!fit && mind, hint: fit && mind ? fit.have : '', look: fit && mind ? fit.look || '' : '', waiting: (!can.length || !mind) && !!open.length, answered: !open.length });
    }
    needs.sort((p, q) => (p.coming ? 1 : 0) - (q.coming ? 1 : 0) || (q.at ? q.v / q.at : 0) - (p.at ? p.v / p.at : 0) || q.v - p.v);
    /* each thing with its group and how many rows still open use it (any want, felt or not): the panel puts things with a use first and folds the spent away, without saying which want a thing answers */
    const haves = Object.keys(HAVES).filter(k => has[k]).map(k => ({ k, word: HAVES[k].card || HAVES[k].word, group: HAVE_GROUP[k] || 'land', open: RECIPES.filter(r => r.have === k && !T.skills[r.k] && !BEYOND[r.k]).map(r => r.k).filter((x, i, a) => a.indexOf(x) === i).length }));
    return { needs, haves, mode: opt.invent === 'hand' ? 'hand' : 'idle' };
  }
  /* WHAT THE FIRE SHOWS. An idea the hand teaches is seen in the fire by the one who learns it. Where the idea is a thing that is built (a roof, a
     well, a granary, a bridge, a fence), one who does not fear the hand goes out to begin the first of it at once (by day; at first light if it
     is night): they take a lot as anyone would, and it is built from timber and stone carried to it, by them, their kin and friends, and those
     who trust the hand. Nothing is given: a place with no timber in reach gets no further than the plot. One who fears the hand learns the idea all
     the same and does nothing about it sooner than they would have. This first building does not wait for the usual cause of its kind (food to
     spare, pots wanted, a beast to pen): planned on purpose, the owner's design: what is taught should be seen to be tried */
  const VISION_WAIT = 20, VISION_WORD = { healerhouse: "healer's house", tallyhouse: 'tally house', fence: 'fence of stakes', tent: 'shelter' };
  const visionWord = w => VISION_WORD[w] || w;
  function visionWhat(k) {
    const T = S.tribe; if (k === 'bridge') return 'bridge'; if (k === 'palisade') return 'fence';
    if (BUILDINGS[k] && BUILDINGS[k].room && !BUILDINGS[k].needsIdea) return k;   /* the shelter: a knack named for the roof it makes */
    for (const b in BUILDINGS) { const K = BUILDINGS[b]; if (b === 'fence' || K.needsIdea !== k || K.big || (K.also && !T.skills[K.also])) continue; if (K.room || !T.sites.some(q => q.kind === b)) return b; }
    for (const b in BUILDINGS) { const K = BUILDINGS[b]; if (K.room && K.also === k && (!K.needsIdea || T.skills[K.needsIdea]) && (!K.after || T.skills[K.after])) return b; }   /* a knack that makes a roof possible (cord: the lodge; pits: the pit house) */
    return '';
  }
  function showVision(k, who) {
    const T = S.tribe, what = visionWhat(k), acts = !!what && (who.trust || 0) > -0.25;   /* weighed before the gift of the idea itself: only one the hand has harmed holds back */
    S.fx.push({ kind: 'vision', k, id: who.id, x: T.x, y: T.y, what, acts }); S.stat.visions = (S.stat.visions || 0) + 1;
    if (!what) return '';   /* an idea that is not a thing to build: seen in the fire, and nothing to begin. Whatever is being built goes on */
    if (!acts) return ' ' + who.name + ' saw it in the fire, and fears what showed it. It will be tried when it is wanted badly enough.';
    /* one thing at a time: shown while an earlier showing is still going up, it is begun when that one stands */
    const v = { k, id: who.id, name: who.name, since: S.tickNo, what, site: 0, begun: 0 }; S.stat.visionsToBuild = (S.stat.visionsToBuild || 0) + 1;
    if (T.vision) { if (!T.visionQ) T.visionQ = []; T.visionQ.push(v); return ' ' + who.name + ' saw it in the fire, and will try it as soon as the ' + visionWord(T.vision.what) + ' is up.'; }
    T.vision = v; return ' ' + who.name + ' saw it in the fire, and will not wait to try it.';
  }
  /* the one who saw it takes ground for it and begins. Returns true once there is something to build */
  function visionBegin(a) {
    const T = S.tribe, V = T.vision; if (!V || V.id !== a.id || V.begun) return false; let s = null;
    if (V.what === 'bridge') {
      if (!(T.bridge && !T.bridge.done)) { let bf = null, bu = -1e9; for (const f of fords) { if (T.bridged[f.key]) continue; const d = Math.hypot(f.ax - T.x, f.ay - T.y); if (d > 40) continue; const u = (T.fordUse[f.key] || 0) - d * 0.02; if (u > bu) { bu = u; bf = f; } }
        if (!bf) return false; const near = mass[I(bf.ax, bf.ay)] === mass[I(T.x, T.y)], ax = near ? bf.ax : bf.bx, ay = near ? bf.ay : bf.by;
        T.bridge = { key: bf.key, ax, ay, bx: near ? bf.bx : bf.ax, by: near ? bf.by : bf.ay, horiz: bf.horiz, tiles: bf.tiles.slice(), need: 3 * bf.w, wood: 0, done: false }; }
      V.begun = S.tickNo; V.x = T.bridge.ax; V.y = T.bridge.ay;
    } else if (V.what === 'fence') { if (!T.wall || T.wall.done) planWall(); if (!T.wall || T.wall.done) return false; V.begun = S.tickNo; V.x = T.x; V.y = T.y; }
    else { const K = BUILDINGS[V.what]; if (!K) { T.vision = null; return false; }
      if (K.room) { /* a better roof: their own is rebuilt first; with none of their own to rebuild, a plot is taken; else the coldest roof of the kind before it */
        const own = homeSite(a), fits = q => canRebuild(q) && nextOf(q) === V.what;
        const old = fits(own) ? own : own ? T.sites.filter(fits).sort((p, q) => (q.cold || 0) - (p.cold || 0))[0] : null;
        if (old) { s = old; beginRebuild(s); }
        else if (!own) s = choosePlot(V.what, a); }
      else s = choosePlot(V.what, null);
      if (!s) { if (!K.room || !homeSite(a)) T.lotReach = Math.min(N, T.lotReach + PITCH / 4); return false; }   /* no lot in reach: look further next time, as for any plot */ V.site = s.id; V.begun = S.tickNo; V.x = s.x; V.y = s.y; a.buildOn = s.id; }
    tell(a.name + ' has gone out to begin the ' + visionWord(V.what) + ' the fire showed.'); S.fx.push({ kind: 'begun', id: a.id, site: V.site, x: V.x, y: V.y, what: V.what });
    return true;
  }
  /* each step: a vision built is told and let go; one that found no ground or means in time is let go quietly */
  function visionStep() {
    const T = S.tribe; if (!T.vision && T.visionQ && T.visionQ.length) { T.vision = T.visionQ.shift(); T.vision.since = S.tickNo; }
    const V = T.vision; if (!V) return; const a = S.byId.get(V.id), s = V.site ? T.sites.find(q => q.id === V.site) : null;
    const done = V.begun && (V.what === 'bridge' ? !!T.bridged && Object.keys(T.bridged).length > 0 && (!T.bridge || T.bridge.done) : V.what === 'fence' ? !!(T.wall && T.wall.done) : !!s && raised(s));
    if (done) { S.stat.visionsBuilt = (S.stat.visionsBuilt || 0) + 1; tellFirst('The ' + visionWord(V.what) + ' the fire showed to ' + V.name + ' stands, ' + (d => d <= 1 ? 'a day' : d + ' days')(Math.max(1, Math.round((S.tickNo - V.since) / (DAY || 4)))) + ' after the showing.');
      if (a && a.alive) a.joy = Math.min(1, joyOf(a) + 0.2); S.fx.push({ kind: 'visionDone', id: V.id, site: V.site, x: V.x, y: V.y, what: V.what }); T.vision = null; return; }
    if (!a || !a.alive || (a.band || 0) !== (T.band || 0) || (V.site && !s) || (!V.begun && S.tickNo - V.since > VISION_WAIT * (DAY || 4))) T.vision = null;
  }
  /* the player puts a want and a thing together. Returns what came of it: ok and the idea, or a word on why not */
  function combine(need, have) {
    const T = S.tribe, H = HAVES[have], nw = NEED_WORD[need];
    if (!H || !nw) return { ok: false, say: '' };
    S.stat.tried = (S.stat.tried || 0) + 1;
    if (!S.popPeople) return { ok: false, say: 'There is nobody left to show it to.' };
    if (!H.has(T)) return { ok: false, say: 'There is no ' + H.word + ' at hand.' };
    const rs = RECIPES.filter(r => r.need === need && r.have === have);
    if (!rs.length) return { ok: false, say: 'They turn the ' + H.word + ' over in their hands, thinking of ' + nw + '. Nothing comes of it.' };
    const open = rs.filter(r => !T.skills[r.k]);
    if (!open.length) return { ok: false, known: true, say: 'They know that already: ' + rs.map(r => KNACKS[r.k] && !IDEAS[r.k] ? KNACKS[r.k].word : r.k).filter((w, i, a) => a.indexOf(w) === i).join(', ') + '.' };
    for (const r of open) {
      if (BEYOND[r.k] || !(r.can ? r.can(T) : IDEAS[r.k].can(T))) continue;
      if ((T.need[need] || 0) < shownAt(r)) {
        /* not felt yet: taught ahead only to one who trusts the hand enough to learn what nobody needs yet */
        const b = believer();
        if (!b) return { ok: false, weak: true, say: 'They do not feel ' + nw + ' yet, and nobody trusts you enough to learn what they do not need. Help them more, and the most trusting will listen.' };
        const said = (r.say || IDEAS[r.k].say) + ' Nobody felt the want yet: ' + b.name + ' took it on trust.' + showVision(r.k, b);
        learn(r.k, b, need, true); S.stat.foreseen = (S.stat.foreseen || 0) + 1; tellFirst(said); handSeen(b.x, b.y, a => a === b ? 'gift' : '', a => a === b);
        return { ok: true, k: r.k, who: b.name, id: b.id, x: b.x, y: b.y, say: said, ahead: true };
      }
      const who = curiousMind(); if (!who) return { ok: false, say: 'There is no grown mind to show it to.' };
      const said = (r.say || IDEAS[r.k].say) + learn(r.k, who, need, true) + showVision(r.k, who);
      tellFirst(said); handSeen(who.x, who.y, a => a === who ? 'gift' : '', a => a === who);
      return { ok: true, k: r.k, who: who.name, id: who.id, x: who.x, y: who.y, say: said };
    }
    const r = open.find(q => !BEYOND[q.k]);
    if (r) return { ok: false, early: true, say: (typeof r.why === 'function' ? r.why(T) : r.why) || 'They are not far enough along for that yet.' };
    return { ok: false, beyond: true, say: 'That belongs to an age after wood.' };
  }
  // the ground settling, year by year, whether or not anyone lives there
  function settlePits() {
    const T = S.tribe;
    /* worked-out pits: on wet ground the water comes up and a pond forms, with a few fish in time; elsewhere the hole is
       used for spoil and settles, over twenty years or so, into poor ground that can be built on */
    let pond = false;
    for (let j = 0; j < N * N; j++) {
      if (pit[j] <= 0.1 || rock[j] >= 0.15 || water[j]) continue;
      if (bank[j] > 0.4 || soil[j] > 0.95) {
        water[j] = 1; fish[j] = 0.02; grass[j] = 0; tree[j] = 0; fruit[j] = 0; field[j] = 0; owner[j] = 0; pond = true;
        for (const a of cells[j]) { const p = free(a.x, a.y); a.x = p[0]; a.y = p[1]; }
        if (!T.pondTold) { T.pondTold = true; tell('The old stone pit by the water has filled. It is a pond now.'); }
      } else { pit[j] = Math.max(0, pit[j] - 0.05); if (!pit[j] || pit[j] <= 0.1) fert[j] = Math.min(fert[j], 0.35); }
    }
    if (pond) { findMasses(); S.stat.ponds++; }
  }
  function reckonYear() {
    /* the year's food, by where it came from, kept for the Town panel and the tests; a new count begins */
    { const T0 = S.tribe; T0.foodLast = T0.foodIn || {}; T0.foodIn = {}; }   /* each band's own year of food */
    const T = S.tribe, N_ = T.need; if (!S.popPeople) return;
/* what was seen of the hand is told at home: each person's belief and trust move a little toward their household's; untended, belief fades slowly */
    { const P = folk(), by = new Map(); for (const a of P) if (a.house) { let g = by.get(a.house); if (!g) by.set(a.house, g = { f: 0, t: 0, n: 0 }); g.f += a.faith || 0; g.t += a.trust || 0; g.n++; }
      /* a household that believes leaves a little of its food out, by the shrine if there is one, else by the fire: thanks from those who trust, to turn harm aside from those who fear. It is food lost to them */
      T.offer = (T.offer || 0) * 0.4; for (const [id, g] of by) { if (g.f / g.n <= 0.5) continue; const q = T.sites.find(u => u.id === id); if (!q || !((q.larder || 0) > g.n * 1.5)) continue; const amt = 0.15 * g.n; mixOf(q, 'larder'); q.larder -= amt; mixOf(q, 'larder'); T.offer += amt; S.stat.offerings = (S.stat.offerings || 0) + 1;
        if (!T.offerTold) { T.offerTold = true; const b = P.find(c => c.house === id); tell((b ? b.name + '\'s household has' : 'A household has') + ' left food out ' + (standing('shrine') ? 'at the shrine' : 'by the fire') + ' for ' + (T.godName || 'whoever it is that watches') + '.'); } }
      for (const a of P) { const g = a.house && by.get(a.house); if (g && g.n > 1 && g.f > 0) { a.faith = (a.faith || 0) + 0.2 * (g.f / g.n - (a.faith || 0)); a.trust = (a.trust || 0) + 0.2 * (g.t / g.n - (a.trust || 0)); } if (a.faith) a.faith *= 0.98; } }
    /* what is known of herbs is shown at home to those old enough to learn it, and to the healer by those who bring their sick */
    { const P = folk(), top = new Map(), healer = healing() ? P.find(b => b.job === 'healer') : null;
      for (const b of P) if (b.know && b.house) for (const k in b.know) { const key = b.house + ':' + k; if (!(top.get(key) >= b.know[k])) top.set(key, b.know[k]); }
      for (const b of P) { if (b.age < GROWN || !b.house) continue; for (let k = 1; k < HERBS.length; k++) { const name = HERBS[k].k, t = top.get(b.house + ":" + name); if (t && !((b.know || {})[name] >= t * 0.6) && rnd() < 0.06) (b.know = b.know || {})[name] = t * 0.6; } }
      if (healer) for (const b of P) if (b.know && b !== healer) for (const k in b.know) if (!((healer.know || {})[k] >= b.know[k] * 0.8) && rnd() < 0.3) (healer.know = healer.know || {})[k] = b.know[k] * 0.8; }
    nextQuestion();
        T.kidDied *= 0.85; T.kidBorn *= 0.85;   /* what was seen of children living and dying fades over the years */
    // wants that are only seen over a year
    N_.crowd += Math.max(0, households() - T.sites.filter(isHome).length);
    if (T.waterDist == null) {
      let bd = 99;
      for (let i = 0; i < N * N; i++) if (water[i]) {
        const dd = Math.hypot((i % N) - T.x, ((i / N) | 0) - T.y);
        if (dd < bd) {
          bd = dd;
          T.waterAt = i;
        }
      }
      T.waterDist = bd;
    }
    // a way is a way once it is worn deep; it stays one until it has all but grown over. Whatever grew on it is cut back.
    T.roadGen = (T.roadGen || 0) + 1;
    for (let i = 0; i < N * N; i++) {
      const on = onWay(i % N, (i / N) | 0) && tread[i] > (T.road[i] ? 0.25 : 0.7) && !water[i];
      if (on && !T.road[i] && tree[i] > 0) tree[i] = Math.min(tree[i], 0.05);   /* seedlings trodden down; nothing to carry off */
      T.road[i] = on ? 1 : 0;
      if (on) field[i] = 0;
    }
    N_.water += Math.max(0, T.waterDist - 2) * 0.12 * Math.min(4, S.popPeople / 5) * (T.well ? 0.2 : 1);   // every bucket, carried that far, for every mouth
    /* G5: too much to keep track of is what is owed between households, not how many there are; a scribe at the tally house keeps the marks */
    const openDebts = Object.keys(T.debts || {}).length;
    N_.reckon += Math.max(0, openDebts - 8) * 0.05 * (scribed() ? 0 : 1);
    /* the want of order: grudges held, households driven out by quarrels, debts left unpaid; an elder in the hall answers it */
    { let grudges = 0; for (const a of folk()) for (const id in a.ties || {}) if (a.ties[id] <= -0.5) grudges++;
      N_.order += (grudges * 0.05 + (T.quarrelMoves || 0) * 0.3 + Math.max(0, openDebts - 15) * 0.02) * (presiding() ? 0.2 : 1); T.quarrelMoves = 0; }
    N_.danger = T.threat;
    if (!opt.noIdeas && opt.invent !== 'hand') for (const k in IDEAS) {
      const d = IDEAS[k];
      if (T.skills[k] || BEYOND[k] || N_[d.need] < d.at || !d.can(T)) continue;
      /* the want and the means only make it possible: somebody has to work it out. Each year each grown mind has its chance, the curious a better one, so a
         large place finds things sooner than a small one and no two places find them in the same year */
      { const minds = folk().filter(b => b.age >= GROWN && b.age <= 60); if (!minds.length) continue; const best = minds.reduce((p, q) => (q.curious || 0) > (p.curious || 0) ? q : p);
        if (!opt.sureIdeas && rnd() >= Math.min(0.7, IDEA_P * Math.sqrt(minds.length) * (0.5 + (best.curious === undefined ? 0.5 : best.curious)))) continue;
        tellFirst(d.say + learn(k, best, d.need, false)); }
      break;
    }   // one thing at a time; an answer eases the want
    /* the autumn slaughter: a kept herd is only as big as its pasture round the pen and the hay put by can carry through
       the winter; the rest, the oldest first, go to the store as meat */
    { const kept = S.agents.filter(b => b.alive && b.tame && !b.d.people && b.d.eats.grass); if (kept.length) {
        const home = standing('pen') || T, r = 10; let food = T.hay || 0;
        for (let y = Math.max(0, home.y - r); y <= Math.min(N - 1, home.y + r); y++) for (let x = Math.max(0, home.x - r); x <= Math.min(N - 1, home.x + r); x++) { const j = I(x, y); if (!water[j] && !field[j]) food += grass[j]; }
        let need = 0; for (const b of kept) need += bodyOf(b) * b.d.metab;
        if (need > food / CROWD) { kept.sort((p, q) => q.age - p.age); let cut = 0;
          for (const b of kept) { if (need <= food / CROWD) break; need -= bodyOf(b) * b.d.metab; addFood(T, 'store', 'meat', bodyOf(b) * 0.9); die(b, 'slaughtered'); cut++; }
          S.stat.slaughtered = (S.stat.slaughtered || 0) + cut; } } }
    /* every day of the year each household walks between its door and the fire; where that walk goes far round the water,
       the want of a way over is felt at the narrow place that would cut it short */
    for (const q of T.sites) { if (!live(q) || !isHome(q) || q.upon) continue; const k = S.agents.filter(b => b.alive && b.d.people && b.house === q.id).length; if (!k) continue;
      crossed(wayDist(T.x, T.y, q.x, q.y), T.x, T.y, q.x, q.y, k * 2); }
    /* a bridge is laid where the wading was worst this year, while the want of one is still felt */
    /* a bridge begun where few now feel the want of one is left, and its timber carried to the place most wanted, when that want is three times as great */
    let moved = 0; if (T.bridge && !T.bridge.done) { const mine = T.fordUse[T.bridge.key] || 0; let top = 0; for (const f of fords) if (!T.bridged[f.key]) top = Math.max(top, T.fordUse[f.key] || 0); if (top > 3 * mine + 1) { moved = T.bridge.wood; T.bridge = null; } }
    if (T.skills.bridge && !(T.bridge && !T.bridge.done) && (moved > 0 || N_.cross >= IDEAS.bridge.at * 0.5)) {
      let bf = null, bu = 0; for (const f of fords) { const u = T.fordUse[f.key] || 0; if (!T.bridged[f.key] && u > bu) { bu = u; bf = f; } }
      if (bf) { const near = mass[I(bf.ax, bf.ay)] === mass[I(T.x, T.y)], ax = near ? bf.ax : bf.bx, ay = near ? bf.ay : bf.by;
        T.bridge = { key: bf.key, ax, ay, bx: near ? bf.bx : bf.ax, by: near ? bf.by : bf.ay, horiz: bf.horiz, tiles: bf.tiles.slice(), need: 3 * bf.w, wood: moved, done: false }; N_.cross *= 0.5; }
    }
    T.fordUse = {};
    for (const a of folk()) if (a.age >= GROWN && a.likes && a.likes.length < 3 && rnd() < 0.08) { const k = LEARN[craftOf(a)]; if (k && !a.likes.includes(k)) { a.likes.push(k); if (rnd() < 0.3) tell(a.name + ' has come to love ' + LIKES[k].word + '.'); } }
    for (const q of T.sites) { q.tripsLast = q.trips || {}; q.tripDLast = q.tripD || {}; q.workDaysLast = q.workDays || 0; q.trips = {}; q.tripD = {}; q.workDays = 0; }

    for (const k in N_) if (k !== 'danger') N_[k] *= 0.85;
    for (const q of T.sites) { q.cold *= 0.85; q.hunger *= 0.85; }                                 // what is no longer felt is forgotten
    // names for what the place has become: said, never used to decide anything
    const homes = T.sites.filter(live), houses = homes.filter(q => rankOf(q.kind) >= rankOf('house') && raised(q)).length;
    const lvl = houses >= 8 && S.popPeople >= 30 ? 3 : houses >= 2 && T.well ? 2 : homes.some(q => (q.was || q.kind) !== 'tent') ? 1 : 0;
    if (lvl > T.level) tell(['', 'The camp has become a hamlet, strung along a beaten track.', 'The hamlet has become a village.', 'The village has become a town.'][lvl]); T.level = lvl;
    const beasts = S.agents.filter(b => b.alive && b.tame && b.age >= b.d.mature * 0.75).length;
    T.carts = T.skills.wheel ? Math.min(Math.floor(T.cartsMade + 1e-9), beasts) : 0;   /* a cart is a made thing, and needs a beast to draw it (F4) */
    const pave = standing('masonsyard') ? 3 : T.carts ? 2 : 1;   /* streets set with stone dressed at the mason's yard (F7) */
    if (pave > T.pave) tell(pave === 3 ? 'With masons in the place, the streets are being set with stone.' : 'Cart wheels cut the track to mud: the people are laying gravel.');
    T.pave = Math.max(T.pave, pave);
  }
  // Fields. Sown once the ground is warm, reaped when the crop has had its warmth, or in a hurry when frost comes. Every
  // field belongs to a roof: the household clears the best ground near its own door, as much as its hands can work and its
  // mouths need, and what grows there goes into its own larder.
  const FIELD_YIELD = 7.8;   /* food a sown tile gives at a full harvest, per unit of growth on it */
  const cropBoost = T => (T.carts ? 1.3 : 1) * (T.skills.plough && standing('workshop') && S.agents.some(b => b.alive && b.tame) ? 1.4 : 1) * (T.skills.sickle ? 1.15 : 1);
  function farm(dt) {
    const T = S.tribe, pop = S.popPeople; if (!T.skills.farm || !pop) return;
    const ct = tempAt(I(T.x, T.y));
    if (!T.sown && ct > 4 && ((ct > T.lastCampT && daysLengthen() && T.sownYear !== Math.floor(S.cal)) || (YK > 1 && T.againYear === Math.floor(S.cal)))) {   /* in spring; again in a long summer once a crop is in */
      T.againYear = -1;   /* sown once a year, in spring as the days lengthen: one crop a year, not a second cut down by frost */
      T.sownYear = Math.floor(S.cal);
      const P = folk(), homes = T.sites.filter(q => live(q) && q.members > 0), ids = new Set(homes.map(q => q.id)), leaving = []; let total = 0;
      { const others = S.tribes.length > 1 ? new Set() : null; if (others) for (const B of S.tribes) if (B !== T) for (const q of B.sites) others.add(q.id);   /* another band's fields are not this band's to give back to the grass */
        for (let i = 0; i < N * N; i++) if (field[i] && !ids.has(owner[i]) && !(others && others.has(owner[i]))) { field[i] = 0; owner[i] = 0; } }      // nobody's any more: it goes back to grass
      for (const h of homes) {
        const mine = P.filter(b => b.house === h.id), hands = mine.filter(b => b.age >= GROWN && b.age <= 60).length, farmers = mine.filter(b => b.job === 'farmer').length;
        /* H3: when grain is dear against the other foods, a household puts more of its hands to the fields; when it is cheap, fewer */
        const dear = T.price ? clamp(Math.sqrt(T.price.grain / Math.max(0.05, (T.price.fish + T.price.fruit) / 2)), 0.7, 1.6) : 1;
        /* a household that went hungry over the last year, or sees the common store emptier than a year ago, sows more ground
           this spring; one that went a whole year without either lets a little go again. Never more than its hands can work. */
        h.raided = (h.raided || 0) * 0.5;   /* the beasts in last year's crop are half forgotten by the next sowing */
        const sh = h.shortT || 0; { h.sowK = clamp((h.sowK || 1) * (sh > 0.05 ? 1 + Math.min(0.5, sh) : T.storeFalling ? 1.15 : 0.95), 1, 3); h.shortT = 0; }
        const want = Math.min(hands * 6 + farmers * 3, Math.round((hands * 2 + farmers * 1.5 + mine.length * 0.7) * dear * 0.5 * h.sowK)); let have = 0;   /* half the ground it took before: a tile now gives three times as much */
        for (let k = 0; k < N * N; k++) if (field[k] && owner[k] === h.id) have++;
        /* Fields are laid out like houses: a household takes whole lots of the lattice next to its own (the middle 3 x 3 of
           each lot, with the ways round it left open), the nearest and best ground first, as many as its hands and mouths
           need. A lot is free if nobody lives on it, nobody else holds it, and it is dry ground on this bank. */
        const lots = [];
        for (let m = -4; m <= 4 && have < want; m++) for (let k = -4; k <= 4; k++) {
          const cx = snapWay(h.x, T.x) + 2 + k * PITCH, cy = snapWay(h.y, T.y) + 2 + m * PITCH; if (cx < 1 || cy < 1 || cx >= N - 1 || cy >= N - 1) continue;
          if (T.sites.some(q => Math.abs(q.x - cx) <= 1 && Math.abs(q.y - cy) <= 1)) continue;
          let ok = 0, fe = 0, mine2 = 0, theirs = false;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const t = I(cx + dx, cy + dy); if (owner[t] && owner[t] !== h.id) theirs = true; if (field[t] && owner[t] === h.id) mine2++; if (water[t] || pit[t] > 0.1 || rock[t] > 0.4 || tree[t] > 0.3 || mass[t] !== mass[I(h.x, h.y)] || (T.wall && T.wall.cells.includes(t))) continue; ok++; fe += fert[t]; }
          let wet = false; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (water[I(cx + dx, cy + dy)]) wet = true;
          if (theirs || wet || ok < 6 || mine2 >= ok) continue;   /* a field is laid on ground dry all across: not round a pool or a bend of the stream */
          lots.push([cx, cy, Math.hypot(cx - h.x, cy - h.y) * 0.22 - fe / ok]);
        }
        lots.sort((p, q) => p[2] - q[2]);
        /* what to sow on each new lot: whichever of grain and greens the household has less of, then the other, lot by lot */
        const hm = mixOf(h, 'larder'); let gv = 0, vv = 0; for (let t = 0; t < N * N; t++) if (field[t] && owner[t] === h.id) { if (crop[t]) vv++; else gv++; }
        let sowVeg = (hm.veg + vv < hm.grain + gv) ? 0 : 1;   /* flipped before the first lot: the first new lot is of what it has less of, in the larder and the ground together */
        for (const [cx, cy] of lots) {
          if (have >= want) break; sowVeg = 1 - sowVeg;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const t = I(cx + dx, cy + dy); if (field[t] || water[t] || (T.ditch && T.ditch[t]) || pit[t] > 0.1 || rock[t] > 0.4 || tree[t] > 0.3 || mass[t] !== mass[I(h.x, h.y)] || (T.wall && T.wall.cells.includes(t))) continue;
            if (tree[t] > 0.05) dropPile(cx + dx, cy + dy, 'wood', tree[t] * WOOD_PER_STAND);   /* the trees cleared for the field lie as logs */
            field[t] = 1; owner[t] = h.id; crop[t] = sowVeg; tree[t] = 0; grass[t] = Math.max(grass[t], 0.15); have++; }
        }
        h.fields = have; total += have;
        /* not half the ground it needs to be had near its door, and a lean year behind it: the household goes to find land of its own */
        if (want > 0 && have < want * 0.5 && sh > 0.05) leaving.push(h);   /* not half the ground it needs, and hungry: it goes */
      }
      /* a couple with no roof of their own who went short over the year go too, with their small children */
      const goers = [];
      for (const h of leaving) for (const b of P) if (b.house === h.id) goers.push(b);
      for (const a of P) {
        if (a.house || a.age < WED || !a.partner || !a.fem) continue;
        const q = S.byId.get(a.partner); if (!q || !q.alive || q.house || (a.shortT || 0) + (q.shortT || 0) <= 0.05) continue;
        goers.push(a, q); for (const b of P) if (!b.house && b.age < GROWN && (b.mom === a.id || b.dad === q.id)) goers.push(b);
      }
      /* parents who go take their small children with them, wherever the children are */
      { const ids = new Set(goers.map(b => b.id)); for (const b of P) if (!ids.has(b.id) && b.age < GROWN && !b.partner && (ids.has(b.mom) || ids.has(b.dad))) { goers.push(b); ids.add(b.id); } }
      for (const b of P) { if (b.age < GROWN && (b.shortT || 0) > 0.05) b.greed = Math.min(1, (b.greed || 0) + 0.15);   /* a child who went hungry this year will hold tighter to what it has */ b.shortT = 0; }
      if (goers.length) { const set = [...new Set(goers)], n = set.length; S.stat.leftYears = (S.stat.leftYears || 0) + 1;
        /* on a wide land they need not leave it: with free ground a long walk from every fire, they make a fire of their own there, taking what they know and what they can carry */
        let site = null; if (N > 128 && S.tribes.length < 8 && set.filter(b => b.age >= WED).length >= 2) { const [sx, sy] = campSite(S.tribes), far = Math.min(...S.tribes.map(o => Math.max(Math.abs(o.x - sx), Math.abs(o.y - sy)))); if (far >= 30) site = [sx, sy]; }
        if (site) { const B = newBand(site[0], site[1]); for (const k in T.skills) B.skills[k] = T.skills[k]; B.godName = T.godName; B.from = T.band; let carried = T.store * 0.5 * n / Math.max(1, P.length); T.store -= carried; mixOf(T, 'store'); for (const h of leaving) { carried += (h.larder || 0) * 0.8; h.larder = 0; } B.store = carried; B.wood = Math.min(T.wood, 4); T.wood -= B.wood;   /* their share of the common store, what was in their own larders, and a few timbers */ if (carried > 0) mixOf(B, 'store');
          const lead = set.filter(b => b.age >= WED).sort((p, q) => q.age - p.age)[0]; B.name = uniqueName(lead.name + "'s people"); S.stat.founded = (S.stat.founded || 0) + 1;
          for (const b of set) { b.band = B.band; b.house = 0; b.job = ''; b.trip = null; const f = free(site[0], site[1]); b.x = f[0]; b.y = f[1]; }
          { const R = relOf(T.band, B.band); R.v = 0.5; R.kin = n; }   /* they parted as kin */
          folkList = null; tellFirst(n + ' people, led by ' + lead.name + ', have left to make a fire of their own ' + Math.round(Math.hypot(site[0] - T.x, site[1] - T.y)) + ' tiles away: there was no ground to sow near the village.'); }
        else { for (const b of set) leave(b);
        tell(n + ' people have left the valley to find land of their own: there was no ground to sow near the village and the store was running low.'); } }
      T.fields = total; T.sown = true; T.cropWarm = 0; fieldList = null;
    }
    if (T.sown) {
      T.cropWarm += Math.max(0, ct) * dt;
      const ripe = T.cropWarm > 5.6, frost = ct < 0;
      if ((ripe || frost) && !T.resting) {   /* fields resting after the harvest are not harvested again by the first frost */
        let dry = 0, nf = 0, got = 0; const by = new Map(T.sites.map(q => [q.id, q])), P = folk(), harvested = new Map(), gotK = { grain: 0, veg: 0 };
        const boost = cropBoost(T);   /* the share is made at the workshop (F7) */
        for (const i of fieldTiles()) if (field[i]) {
          nf++; if (soil[i] < 0.32) dry++;
          /* a sown tile gives three times what it did: one pair of hands on its fields grows more than it eats */
          const h = by.get(owner[i]), kind = crop[i] ? 'veg' : 'grain'; let y = flood[i] ? 0 : Math.max(0, grass[i] - 0.1) * FIELD_YIELD * (ripe ? 1 : 0.5) * boost * (crop[i] ? 0.9 : 1); grass[i] = Math.min(grass[i], 0.1);
          if (h) {
            if (h.farmer === undefined || h.farmerT !== S.tickNo) {
              h.farmer = P.some(b => b.house === h.id && b.job === 'farmer');
              h.farmerT = S.tickNo;
            }
            if (h.farmer) y *= 1.3;
            addFood(h, 'larder', kind, y);
            const hv = harvested.get(h.id) || { x: 0, y: 0, n: 0, grain: 0, veg: 0 }; hv.x += i % N; hv.y += (i / N) | 0; hv.n++; hv[kind] += y; harvested.set(h.id, hv);
          } else addFood(T, 'store', kind, y);
          got += y; if (kind === 'grain') T.hay += y * 0.3;   /* the straw is put by for the beasts (F5) */
          gotK[kind] += y;
        }
        /* each household's harvest is seen coming in from its fields, and the year's is told */
        for (const [id, hv] of harvested) S.fx.push({ kind: 'harvest', id, x: hv.x / hv.n, y: hv.y / hv.n, grain: hv.grain, veg: hv.veg });
        if (nf) tell('Harvest: ' + Math.round(gotK.grain) + ' grain and ' + Math.round(gotK.veg) + ' greens from ' + nf + ' sown tiles' + (frost && !ripe ? ', cut short by frost' : '') + '.');
        T.harvestLog = (T.harvestLog || []).concat([[Math.floor(S.cal), Math.round(gotK.grain), Math.round(gotK.veg), nf]]).slice(-50);
        if (nf && dry / nf > 0.3) T.need.water += 1.5;
        T.lastHarvest = got; T.got.farm += got; T.eff.farm += Math.max(4, P.filter(b => b.job === 'farmer').length * TPY * 0.5); T.sown = false; T.resting = true; T.lastHarvestRipe = ripe;
      }
    }
    if (T.resting) { T.sown = true; T.cropWarm = -1e9; if (ct < 2) { T.resting = false; T.sown = false; }
      /* a long summer (yearK above 1): reaped while the sun still stands high and the ground is warm, the fields are sown again */
      else if (YK > 1 && T.lastHarvestRipe && sunHeight() > 0.62 && ct > 8) { T.resting = false; T.sown = false; T.againYear = Math.floor(S.cal); } }   // nothing is sown again until the cold has passed
    T.lastCampT = ct;
  }

  // Starting over in the same place: the settlement object is kept (the view holds it) but every field is a fresh one's,
  // and what the old place left on the ground (ways, fields, who owned them) is gone.
  function resettle(T) {
    const [x, y] = campSite(), fresh = newSettlement(x, y, opt.kit === 'none' && !T.band);
    for (const k of Object.keys(T)) delete T[k];
    Object.assign(T, fresh);
    tread.fill(0); owner.fill(0); field.fill(0); known.fill(0); seenFrom.clear();   /* newcomers know nothing of the place */
  }
  // ---------------------------------------------------------------- one step of time
  /* BETWEEN BANDS. Bands whose fires are within three days' walk of each other meet. What passes between them follows from what each has and lacks and from
     what has already happened between them (S.rel: v from -1, enemies, to 1, kin): young people marry across, food of the kinds each has most of is exchanged,
     ways of doing things are seen and copied, a hungry band begrudges the other its hunting, and a starving band beside a full store may raid it. A raid is
     answered. Nothing is decided by counting years: only by nearness, want and memory */
  const relOf = (a, b) => { const k = Math.min(a, b) + ':' + Math.max(a, b); S.rel = S.rel || {}; return S.rel[k] || (S.rel[k] = { v: 0, met: 0, kin: 0, raids: 0 }); };
  const bandName = B => B.name || 'the first people';
  /* the band whose fire is nearest a place (of those with people; else the one being watched) */
  const bandAt = (x, y) => { if (S.tribes.length < 2) return S.tribe; let best = null, bd = 1e9; for (const B of S.tribes) { if (!B.pop0) continue; const d = Math.max(Math.abs(B.x - x), Math.abs(B.y - y)); if (d < bd) { bd = d; best = B; } } return best || S.tribe; };
  const uniqueName = nm => { let k = nm, n = 2; while (S.tribes.some(B => B.name === k)) k = nm + ' the ' + ['', '', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'][Math.min(8, n++)]; return k; };
  function inBand(B, fn) { const keep = S.tribe; S.tribe = B; folkList = null; fieldList = null; try { return fn(); } finally { S.tribe = keep; folkList = null; fieldList = null; } }
  function betweenBands() { const all = S.tribes, P = all.map(B => S.agents.filter(a => a.alive && a.d.people && (a.band || 0) === B.band));
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const A = all[i], B = all[j], pa = P[i], pb = P[j]; if (!pa.length || !pb.length) continue;
      const d = Math.hypot(A.x - B.x, A.y - B.y), c = clamp((BAND_REACH - d) / (BAND_REACH * 0.66), 0, 1); if (c <= 0) continue; const R = relOf(A.band, B.band);
      if (!R.met) tellAll('People from ' + bandName(A) + ' and ' + bandName(B) + ' have met, ' + Math.round(d) + ' tiles between their fires.'); R.met += c;
      const grown = q => q.filter(a => a.age >= GROWN && a.age <= 46), ga = grown(pa), gb = grown(pb), per = (T, n) => T.store / Math.max(1, n);
      /* marriage across: one without a match at home finds one at the other fire, and one of the two moves */
      if (R.v > -0.3 && rnd() < 0.6 * c) { const single = q => q.filter(a => !a.partner && a.age >= WED && a.age <= 40 && !(a.grief > 0.3)); const sa = single(pa), sb = single(pb); let pair = null;
        for (const a of sa) { const b = sb.find(b => b.fem !== a.fem && Math.abs(a.age - b.age) <= 14 && !kin(a, b)); if (b) { pair = [a, b]; break; } }
        if (pair) { const [a, b] = pair, mover = rnd() < 0.5 ? a : b, to = mover === a ? B : A, stay = mover === a ? b : a; a.partner = b.id; b.partner = a.id; mover.band = to.band; mover.house = stay.house || 0; mover.job = ''; mover.trip = null; const f = free(to.x, to.y); mover.x = f[0]; mover.y = f[1];
          R.v = Math.min(1, R.v + 0.15); R.kin++; S.stat.crossWed = (S.stat.crossWed || 0) + 1; tellAll(mover.name + ' of ' + bandName(mover === a ? A : B) + ' has gone to live with ' + stay.name + ' among ' + bandName(to) + '.'); } }
      /* exchange: each gives of the food it has most of against the other */
      if (R.v > -0.2 && A.store > 2 && B.store > 2) { const ma = mixOf(A, 'store'), mb = mixOf(B, 'store'); let ga2 = '', gb2 = '', da = 0, db = 0; for (const g of FOODS) { const x = ma[g] / A.store - mb[g] / B.store; if (x > da) { da = x; ga2 = g; } if (-x > db) { db = -x; gb2 = g; } }
        if (ga2 && gb2 && da > 0.1 && db > 0.1) { const q = Math.min(c * 0.1 * Math.min(A.store, B.store), ma[ga2] * 0.5, mb[gb2] * 0.5); if (q > 0.2) { ma[ga2] -= q; mb[ga2] += q; mb[gb2] -= q; ma[gb2] += q; R.v = Math.min(1, R.v + 0.03 * c); R.traded = (R.traded || 0) + q; S.stat.bandTrades = (S.stat.bandTrades || 0) + 1;
              /* someone carries it. In each band the house that holds tightest to its own, if it has hands for the walk, does the carrying and keeps a tenth of what comes in:
                 that is how dealing between peoples makes a house rich */
              for (const [X, px, g] of [[A, pa, gb2], [B, pb, ga2]]) { let best = null, bg = 0.2; for (const h of X.sites) { if (!(h.members > 0) || h.upon) continue; let gr = 0, hands = 0; for (const b of px) if (b.house === h.id && b.age >= GROWN && b.age <= 46) { hands++; if ((b.greed || 0) > gr) gr = b.greed; } if (hands && gr > bg) { bg = gr; best = h; } }
                if (best) { const cut = q * 0.1, m = mixOf(X, 'store'), take = Math.min(cut, m[g]); if (take > 0.01) { m[g] -= take; X.store -= take; inBand(X, () => addFood(best, 'larder', g, take)); best.dealt = (best.dealt || 0) + take; S.stat.traderCuts = (S.stat.traderCuts || 0) + 1; for (const b of px) if (b.house === best.id && b.age >= GROWN) b.trader = true;
                    if (!X.traderTold && best.dealt > 3) { X.traderTold = true; const b = px.find(b => b.house === best.id && b.age >= GROWN); if (b) tellAll(b.name + "'s house among " + bandName(X) + ' carries what is exchanged with ' + bandName(X === A ? B : A) + ', and keeps a share of it.'); } } } }
            if (!R.tradeTold) { R.tradeTold = true; tellAll(bandName(A) + ' and ' + bandName(B) + ' have begun to exchange: ' + GOODS[ga2].says + ' for ' + GOODS[gb2].says + '.'); } } } }
      /* what one does and the other does not is seen and, among friends, taken up; a knower of herbs shows one of the others */
      if (R.v > 0.1) { for (const [X, Y] of [[A, B], [B, A]]) for (const k in X.skills) if (X.skills[k] && !Y.skills[k] && !BEYOND[k] && rnd() < 0.15 * c) { Y.skills[k] = true; S.stat.ideasPassed = (S.stat.ideasPassed || 0) + 1; tellAll(bandName(Y) + ' have learned ' + k + ' from ' + bandName(X) + '.'); break; }
        for (const [px, py] of [[pa, gb], [pb, ga]]) { const kn = px.find(a => a.know && Object.keys(a.know).length); if (kn && py.length && rnd() < 0.2 * c) { const to = py[(rnd() * py.length) | 0], k = Object.keys(kn.know)[0]; if (!((to.know || {})[k] >= kn.know[k] * 0.5)) { (to.know = to.know || {})[k] = kn.know[k] * 0.5; S.stat.herbsPassed = (S.stat.herbsPassed || 0) + 1; } } } }
      /* a hungry band begrudges the other the ground they both hunt */
      for (const [X, n] of [[A, pa.length], [B, pb.length]]) if (X.need.hunger > 0.5 || per(X, n) < 0.3) R.v = Math.max(-1, R.v - 0.08 * c);
      /* a raid: the starving on the full, where they are not friends; or the wronged paying it back */
      for (const [X, Y, px, py, gx, gy] of [[A, B, pa, pb, ga, gb], [B, A, pb, pa, gb, ga]]) { const starving = per(X, px.length) < 0.25 && X.need.hunger > 0.6, grudge = R.v < -0.5 && R.wronged === X.band && rnd() < 0.35 / (1 + R.raids * 0.5);   /* each raid already made leaves less heart for another */
        if (!(c > 0.25 && gx.length >= 3 && R.v < 0.3 && (starving || grudge) && per(Y, py.length) > (grudge ? 0.3 : 0.9) && R.raidT !== Math.floor(S.t))) continue;
        const take = Math.min(Y.store * 0.4, px.length * 1.5); moveFood(Y, 'store', X, 'store', take); R.raidT = Math.floor(S.t); R.raids++; R.wronged = Y.band; R.v = Math.max(-1, R.v - 0.6); Y.threat += 3; S.stat.raids = (S.stat.raids || 0) + 1;
        const fallen = []; if (gy.length && rnd() < 0.4) { const v = gy[(rnd() * gy.length) | 0]; inBand(Y, () => die(v, 'killed in a raid')); fallen.push(v.name); } if (rnd() < 0.3 + (gy.length > gx.length ? 0.2 : 0)) { const v = gx[(rnd() * gx.length) | 0]; inBand(X, () => die(v, 'killed in a raid')); fallen.push(v.name); }
        tellAll((grudge ? bandName(X) + ' have come back on ' + bandName(Y) + ' for what was done to them' : 'With nothing left to eat, ' + bandName(X) + ' have raided the store of ' + bandName(Y)) + ', and carried off ' + Math.round(take) + ' of food.' + (fallen.length ? ' ' + fallen.join(' and ') + (fallen.length > 1 ? ' were' : ' was') + ' killed.' : '')); break; }
      /* old wrongs fade where nothing new is done */
      if (R.v < 0 && R.raidT !== Math.floor(S.t)) R.v = Math.min(0, R.v + 0.03); } }
  /* SEVERAL BANDS. A land may hold more than one band of people (S.tribes), each with its own fire, store, wants, knowledge and beliefs. The world
     takes its step once; then each band takes its turn as S.tribe, and everything that says "the settlement" means that band. With one band this is
     the step as it always was */
  /* a step may be taken a band at a time (tickSlice: true when the step is complete), so that a device drawing between the turns never waits on all of them at once */
  let sliceK = 0;
  /* between steps the people counted are those of the band being watched */
  const countWatched = () => { let n = 0, g = 0; for (const a of S.agents) if (a.alive && a.d.people && (a.band || 0) === (S.tribe.band || 0)) { n++; if (a.age >= a.d.mature) g++; } S.popPeople = n; for (const sp in SP) if (SP[sp].people) { S.pop[sp] = n; S.adults[sp] = g; } };
  function tickSlice() { const all = S.tribes; if (all.length === 1) { tickBand(true); return true; }
    const watch = () => { S.tribe = all[Math.min(all.length - 1, S.watch || 0)]; folkList = null; fieldList = null; countWatched(); };
    S.tribe = all[sliceK]; folkList = null; fieldList = null; tickBand(sliceK === 0); sliceK++;
    if (sliceK < all.length) { watch(); return false; }
    sliceK = 0; if (S.tickNo % TPY === 7) betweenBands();
    watch(); let n = 0; for (const a of S.agents) if (a.alive && a.d.people) n++; S.popAll = n; return true; }
  function tick() { while (!tickSlice()); }
  function tickBand(world) {
    const dt = 1 / TPY; if (world) { heardNow = din; din = []; S.din = heardNow;
    trails.clear(); S.t += dt; { const q0 = QUARTER(S.cal), y0 = Math.floor(S.cal); S.cal += 1 / (TPY * stretchAt(S.cal % 1)); S.newQuarter = QUARTER(S.cal) !== q0; S.newYear = Math.floor(S.cal) !== y0; } S.tickNo++; S.night = DAY ? S.tickNo % DAY === DAY - 1 : false; S.dayK = DAY ? (S.night ? 0 : DAY / (DAY - 1)) : 1; weather(dt); land(dt);
    for (let k = S.piles.length - 1; k >= 0; k--) { const p = S.piles[k], i = I(p.x, p.y); if (p.kind === 'meat') p.amt *= 1 - Math.min(1, 2.5 * dt); if (p.kind === 'wood' && burn[i] > 0) p.amt = 0; if (p.amt <= 0.05 || water[i]) S.piles.splice(k, 1); }   /* meat rots in a few months; logs burn */
    for (const q of S.homes.values()) q.n = 0;
    for (const L of cells) L.length = 0; S.pop = {}; for (const sp in SP) S.pop[sp] = 0; S.popPeople = 0;
    S.adults = {};
    for (const a of S.agents) if (a.alive) { cells[I(a.x, a.y)].push(a); S.pop[a.sp]++; if (a.age >= a.d.mature) S.adults[a.sp] = (S.adults[a.sp] || 0) + 1; if (a.d.people) S.popPeople++; const q = a.home && S.homes.get(a.home); if (q) q.n++; else a.home = 0; }
    for (const q of S.homes.values()) { if (q.n) q.emptyT = 0; else if ((q.emptyT += dt) > 2 || flood[I(q.x, q.y)]) S.homes.delete(q.id); } }
    /* with several bands, the people counted are this band's */
    if (S.tribes.length > 1) { let n = 0, g = 0; for (const a of S.agents) if (a.alive && a.d.people && (a.band || 0) === S.tribe.band) { n++; if (a.age >= a.d.mature) g++; } S.popPeople = n; for (const sp in SP) if (SP[sp].people) { S.pop[sp] = n; S.adults[sp] = g; } }
    S.tribe.pop0 = S.popPeople > 0;
    const T = S.tribe, born = [], campI = I(T.x, T.y), lengthening = daysLengthen(), sunH = sunHeight();
    /* the common store at this time last year: people see whether the granary is fuller or emptier than a year ago */
    const slotY = YK === 1 ? S.tickNo % TPY : Math.floor((S.cal % 1) * TPY); if (!T.storeRing) T.storeRing = []; const storeYearAgo = T.storeRing[slotY]; T.storeRing[slotY] = T.store; T.storeFalling = T.store < storeYearAgo;
    /* less than about a year's food for everyone in the store, and less than a year ago: it has to be rationed */
    T.storeShort = !!T.skills.farm && T.storeFalling && T.store < 2.2 * S.popPeople;   /* only a granary that must last until the next harvest is rationed, not a camp's day of gathering */
    /* a full store is plenty to raise a child on only while it is not running down: a store eaten into year on year is not counted on */
    const storePlenty = n => T.store >= 1.1 * n + 1 && !(T.store < storeYearAgo);
    {
      /* what rots is seen rotting, in every larder: each kind of food at its own pace (F2). The common store keeps as well as
         the best storehouse or granary standing lets it (F3); no pot or granary helps from a distance */
      const keeps = {}; for (const g of FOODS) keeps[g] = 1;
      for (const q of T.sites) { const K = BUILDINGS[q.kind]; if (K && K.keeps && raised(q)) for (const g of FOODS) keeps[g] = Math.min(keeps[g], K.keeps[g] !== undefined ? K.keeps[g] : K.keeps.fruit); }
      /* storage pits keep grain and nuts in dry ground; fish soured in a pit wrapped in skins keeps while there are skins to wrap it in (each only once shown) */
      if (T.skills.pits && soil[campI] <= 0.95) { keeps.grain = Math.min(keeps.grain, 0.6); keeps.fruit = Math.min(keeps.fruit, 0.6); }
      if (T.skills.ferment && T.hideCard) keeps.fish = Math.min(keeps.fish, 0.4);
      /* skins rot unworked (40% a year), bone keeps (5%); the hides card shows at 1 and stays until below 0.5, so it does not blink */
      T.hides = (T.hides || 0) * (1 - 0.4 * dt); T.bone = (T.bone || 0) * (1 - 0.05 * dt); T.hideCard = T.hides >= 1 || (!!T.hideCard && T.hides >= 0.5);
      const rot = (o, f, k, by) => { if (!(o[f] > 0)) return 0; const m = mixOf(o, f); let l = 0; for (const g of FOODS) { const x = m[g] * GOODS[g].spoil * k * (by ? by[g] : 1) * (T.skills.smoke && (g === 'meat' || g === 'fish') ? 0.6 : 1) * dt; m[g] -= x; l += x; } o[f] = Math.max(0, o[f] - l); return l; };
      let lost = rot(T, 'store', T.skills.store ? 1 : 1.5, keeps);
      for (const q of T.sites) lost += rot(q, 'larder', ((q.was || q.kind) === 'tent' ? 1 : 0.75) * (hasPots(q) ? 0.7 : 1));   /* fired pots in the house keep it longer (F4) */
      /* what is made wears out with use: tools in about four years, pots break, carts give way */
      T.tools = Math.max(0, T.tools - T.tools * 0.25 * dt); T.pots = Math.max(0, T.pots - T.pots * 0.1 * dt); T.cartsMade = Math.max(0, T.cartsMade - T.cartsMade * 0.08 * dt); T.hay = Math.max(0, T.hay - T.hay * 0.3 * dt);
      T.rotYear = (T.rotYear || 0) * (1 - dt) + lost;   /* what has rotted over about the last year, seen by everyone */
      if (S.popPeople) T.need.spoil += lost / S.popPeople;
      if (S.popPeople && !(T.skills.fish && T.skills.hunt)) { let m = 0, t = 0; const add = (o, f) => { if (!(o[f] > 0)) return; const x = o.mix || {}; let all = 0; for (const g in x) all += x[g]; if (all > 0) m += o[f] * ((x.meat || 0) + (x.fish || 0)) / all; t += o[f]; }; add(T, 'store'); for (const q of T.sites) add(q, 'larder'); if (t <= 0 || m < 0.3 * t) T.need.meat += dt; }
      if (opt.invent === 'hand') T.need.danger = Math.max(T.need.danger, T.threat);
      if (S.night && S.popPeople && !(T.skills.fire && (T.skills.nightfire || opt.kit !== 'none'))) { let r = 0; for (const a of folk()) if (!a.house) r++; T.need.dark += 0.1 + 0.1 * r / S.popPeople + Math.min(0.1, T.threat * 0.05); }
    }
    if (flood[campI]) { T.store *= 1 - Math.min(1, 2.5 * dt); T.need.flood += dt * 2; }
    /* a store under the flood or the fire is lost, and the food kept there rots as it did before (F3) */
    for (const w of T.sites) { const K = BUILDINGS[w.kind]; if (K && K.keeps && w.stage > 0 && (flood[I(w.x, w.y)] || burn[I(w.x, w.y)] > 0.5)) { w.stage = 0; w.wood = 0; w.stone = 0; tell('The ' + w.kind + ' is lost to the ' + (flood[I(w.x, w.y)] ? 'flood' : 'fire') + '. What it kept will rot again.'); } }
    /* fire under a building of timber takes it: what was wood is gone, what was in it is gone, and it may leap to the next roof
       in dry weather. Wells, shrines and the like, more stone than wood, stand */
    for (const w of T.sites) { const K = BUILDINGS[w.kind]; if (!K || K.keeps || w.upon || !(w.stage > 0 || w.was) || !(burn[I(w.x, w.y)] > 0.5) || stageNeed(K, 9, 'stone') > stageNeed(K, 9, 'wood') || rnd() >= 0.5) continue;
      tell('Fire has taken a ' + (w.was || w.kind) + '.'); w.was = ''; w.stage = 0; w.part = 0; w.wood = 0; w.stone *= RUBBLE_STONE; w.larder = 0; w.fuel = 0; S.stat.burned = (S.stat.burned || 0) + 1;
      for (const u of T.sites) if (u.upon === w.id) { u.stage = 0; u.wood = 0; u.larder = 0; }
      if (S.precip === 0) for (const u of T.sites) if (u !== w && !u.upon && Math.abs(u.x - w.x) <= PITCH && Math.abs(u.y - w.y) <= PITCH && !water[I(u.x, u.y)] && rnd() < 0.35) burn[I(u.x, u.y)] = 1; }
    for (const w of T.sites) if (live(w) && flood[I(w.x, w.y)] && !w.lake && !(w.concrete && w.kind === 'house' && !w.was) && rnd() < 3 * dt) {
      T.need.flood += 3;
      tell('The flood has taken a ' + (w.was || w.kind) + '.' + (T.floodSeen ? '' : ' Nobody will build so low again without thinking.'));
      T.floodSeen = true;
      T.floodT = S.t;
      w.was = '';
      w.stage = 0;
      /* what the water leaves: most of the stone and some of the timber lie where the house stood */
      w.wood *= RUBBLE_WOOD;
      w.stone *= RUBBLE_STONE; w.flooded = true; w.qtrips = 0; }
    if (!T.skills.fire && S.popPeople) {
      for (let dy = -6; dy <= 6 && !T.skills.fire; dy++) for (let dx = -6; dx <= 6; dx++) {
        const x = T.x + dx, y = T.y + dy;
        if (x >= 0 && y >= 0 && x < N && y < N && burn[I(x, y)] > 0) {
          T.skills.fire = true;
          S.log.push({ t: S.t, text: 'The people have taken fire for themselves.' });
          break;
        }
      }
    }
    farm(dt); society(dt);
    {
      const lv = T.sites.filter(live);
      T.huts = lv.length;
      T.roof = lv.length ? lv.reduce((q, w) => q + ((BUILDINGS[w.was || w.kind] || {}).roof || 0.7) * (T.skills.daub && rankOf(w.was || w.kind) >= rankOf('hut') ? 0.85 : 1), 0) / lv.length - (standing('masonsyard') ? 0.05 : 0) : 0.7;   /* walls of dressed stone, while the yard stands */
      if (S.tickNo % TPY === 3) {
        reckonYear(); settlePits();
        townLife();
      }
    }
    /* hearths burn what their households carried home, while the air at the door is cold */
    if (T.skills.fire) for (const h of [T].concat(T.sites.filter(q => live(q) && q.members > 0))) {
      if (!(h.fuel > 0) || tempAt(I(h.x, h.y)) >= HUMAN.comfort - 3) continue;
      h.fuel = Math.max(0, h.fuel - FUEL_BURN); h.lit = S.tickNo; T.fireT = S.t;
    }
    /* carried from the well, a bucket at a time; and where a ditch runs beside a field, the water runs to it (F7) */
    if (T.well && S.popPeople) for (const i of fieldTiles()) if (field[i]) { const wet = ditchBy(i) ? 0.7 : 0.45; if (soil[i] < wet) soil[i] = wet; }
    /* snares: each morning a household that has hands for it (anyone from eight years up) walks its line of snares set at
       the runs and burrows within a short walk of its door, and takes what was caught. Small game near the houses is meat
       for the pot, and fewer mouths at the crops */
    /* SICKNESS. People foul the ground they live on, and what many households foul close together makes them ill: the youngest
       first. Each roof's foulness follows how many live under it and is washed out in time (faster in rain); what a household
       is exposed to is its own and its neighbours', falling off with distance. Clean water from a well keeps some of it out; a
       healer at work saves some of the sick. Nothing here counts the people of the place: one house alone is nearly safe, and
       a hundred spread wide are safer than thirty packed in rows and floors */
    if (S.popPeople && !opt.noSick && (!DAY || S.tickNo % DAY === 0)) {
      const roofs = T.sites.filter(q => !q.gone && isHome(q)), wash = S.precip > 0 ? 0.55 : 0.75, at = new Map();
      { let n0 = 0; for (const a of folk()) if (!a.house) n0++; T.foul = (T.foul || 0) * wash + n0 * (1 - wash); }
      const carried = T.skills.midden ? 0.6 : 1;   /* waste carried off to a pit: less of it lies about the house */
      for (const q of roofs) q.foul = (q.foul || 0) * wash + (q.members || 0) * (1 - wash) * carried;
      const well = standing('well') ? 0.7 : 1, heal = healing() ? 0.85 : 1;   /* a healer's care alone helps a little; what the healer knows of herbs helps much more (cureFor) */
      /* SICK_WILD: what the wild gives everyone anywhere (bad water, parasites, a chill): the share of sickness that no spreading out escapes */
      const expo = (x, y) => { let e = SICK_WILD * (T.skills.spring ? 0.6 : 1) / well + (T.foul || 0) / (1 + ((x - T.x) * (x - T.x) + (y - T.y) * (y - T.y)) / 9); for (const u of roofs) { if (!(u.foul > 0.05)) continue; const dx = u.x - x, dy = u.y - y; if (dx > 9 || dx < -9 || dy > 9 || dy < -9) continue; e += u.foul / (1 + (dx * dx + dy * dy) / 9); } return e * well; };
      for (const a of folk().slice()) {
        if (a.immuneT > S.t) continue; const h = homeSite(a) || T; let e = at.get(h); if (e === undefined) { e = expo(h.x, h.y); at.set(h, e); if (h !== T) h.expo = e; }
        const susc = a.age < 2 ? 3 : a.age < 6 ? 2 : a.age < GROWN ? 1 : a.age > 46 ? 1.2 : 0.6;
        const gut = cureFor(h, 'gut'); if (rnd() >= e * SICK_K * susc * (gut ? 1 - 0.25 * gut.lv : 1)) continue;
        a.illT = S.tickNo; if (opt.kit === 'none') T.need.ill += 1 / Math.max(1, S.popPeople); a.e = Math.max(0.05, a.e - 0.15); a.immuneT = S.t + 3; S.stat.ill = (S.stat.ill || 0) + 1;
        /* someone ill under the roof: those at home try what grows near; what is already known is used, and saves some */
        tryHerbs(h, ['fever', 'gut', a.age < GROWN ? 'child' : 'fever']);
        const fev = cureFor(h, 'fever'), kid = a.age < GROWN ? cureFor(h, 'child') : null; used(fev); used(kid); used(gut);
        const dies = (a.age < 2 ? 0.35 : a.age < 6 ? 0.2 : a.age < GROWN ? 0.08 : a.age > 46 ? 0.25 : 0.05) * (a.e < 0.45 ? 1.6 : 1) * heal * (fev ? 1 - 0.5 * fev.lv : 1) * (kid ? 1 - 0.3 * kid.lv : 1);
        if (fev || kid) S.stat.treated = (S.stat.treated || 0) + 1;
        if (rnd() < dies) { T.need.sick += 1; die(a, 'fever'); }
      }
    }
    /* each morning that fibre stands within reach is remembered: what is made of it (nets, capes, hare nets) counts as at hand for a year after */
    if (S.popPeople && (!DAY || S.tickNo % DAY === 0) && fibreLand(T)) T.fibreT = S.t;
    const snareP = SNARE_P * (T.skills.harenets && fibreLately(T) ? 1.6 : 1);
    if (S.popPeople && T.skills.hunt && (!DAY || S.tickNo % DAY === 0)) for (const h of T.sites) { if (!live(h) || !isHome(h) || h.upon || !(h.members > 0)) continue;
      if (!folk().some(b => b.house === h.id && b.age >= 8 && b.age <= 60 && b.e > 0.3)) continue;
      for (const r of around(h, SNARE_R, b => !b.tame && b.d.mass < 1 && !b.d.people && !b.d.eats.meat)) if (rnd() < snareP) { const m = bodyOf(r) * 0.9; die(r, 'snared'); addFood(h, 'larder', 'meat', m); S.stat.snared = (S.stat.snared || 0) + 1; }   /* the snare line is a morning's chore, not a hunter's trade: it is not counted toward what hunting pays */ }
    /* FAR-OFF BEASTS. On a wide land most wild beasts are a long way from anyone. Those more than FAR tiles from every fire and from where
       the player is looking live in coarser steps: one step in every LOD, each LOD times as long. Nothing else about them changes.
       On a map of the old size (128 a side or less) every beast is stepped every time, as before */
    const nearFire = a => { for (const B of S.tribes) if ((B.pop0 || B === T) && Math.max(Math.abs(a.x - B.x), Math.abs(a.y - B.y)) <= FAR) return S.tribes.length > 1 || S.popPeople > 0; return false; };
    const dt0 = dt, fx0 = S.focus ? S.focus.x : -999, fy0 = S.focus ? S.focus.y : -999, fr0 = S.focus ? S.focus.r : 0;
    for (const a of S.agents) {
      if (a.d.people ? (a.band || 0) !== (T.band || 0) : !world) continue;   /* people in their own band's turn; beasts with the world's */
      if (LOD > 1 && a.alive && !a.d.people && !a.tame && !a.held && (S.tickNo + a.id) % LOD && !nearFire(a) && Math.max(Math.abs(a.x - fx0), Math.abs(a.y - fy0)) > fr0) continue;
      { const coarse = LOD > 1 && a.alive && !a.d.people && !a.tame && !a.held && !nearFire(a) && Math.max(Math.abs(a.x - fx0), Math.abs(a.y - fy0)) > fr0, dt = coarse ? dt0 * LOD : dt0;
      if (!a.alive) continue; const d = a.d, i = I(a.x, a.y), Tc = tempAt(i); if (a.fear > 0) a.fear -= dt * 1.4;
      if (S.popPeople && !d.people && d.eats.meat && d.mass > 3 && cheb(a, T) <= 4 && !a.hidden) T.threat += dt * 3; /* a hunter in among the houses is remembered */
      a.age += dt;
      a.cd -= d.people ? dt : dt / stretchAt(S.cal % 1);   /* a beast's litters follow the seasons, not the length of a life: a long summer is not more summers */
      a.mood = '';
      a.act = null;
      const wasHidden = a.hidden;
      a.hidden = false;
      // --- warmth: a body loses heat to cold air, faster when wet, slower under cover
      let shelter = tree[i] > 0.4 ? 0.6 : 1;
      if (wasHidden) shelter *= 0.4;
      if (d.people) {
        const hm = a.house && T.sites.find(q => q.id === a.house),
          home = Math.max(Math.abs(a.x - T.x), Math.abs(a.y - T.y)) <= 2 || (!!hm && Math.max(Math.abs(a.x - hm.x), Math.abs(a.y - hm.y)) <= 1);
        const atCamp = Math.max(Math.abs(a.x - T.x), Math.abs(a.y - T.y)) <= 2, hearth = hm && !atCamp ? hm : T;
        shelter = home ? (T.huts * 4 >= S.pop[a.sp] ? T.roof : 0.7) * (T.skills.fire && hearth.lit === S.tickNo ? 0.5 : 1) : wearK(T);
      }
      const soaked = S.precip > 0 && Tc >= 0 && shelter > 0.5 ? 1.5 : 1;         // cold rain is worse than dry cold
      if (d.people && a.e < 0.35) { const hm = homeSite(a); if (hm) hm.hunger += dt / Math.max(1, hm.members); }
      if (d.people && a.e < 0.35) T.need.hunger += dt / S.popPeople;   /* wants are what one person feels, on average: a big camp is not colder than a small one */
      const cold = Math.max(0, d.comfort - Tc) * d.chill * shelter * soaked, hot = Tc > 32 ? (Tc - 32) * 0.08 : 0;
      if (d.people && cold > 0.1) { T.need.cold += cold * dt / S.popPeople; const hm = homeSite(a); if (hm) hm.cold += cold * dt / Math.max(1, hm.members); }
      const asleep = d.sleepsBelow !== undefined && Tc < d.sleepsBelow;                    // some bodies sleep the cold away
      a.e -= d.metab * dt / (d.people && a.age < GROWN ? 2.5 : 1) * (asleep ? 0.12 : 1 + cold + hot);
      if (cold > 0.4) a.mood = 'cold'; else if (hot > 0.2) a.mood = 'hot';
      if (a.age > a.life * (d.people && healing() ? 1.15 : 1)) { die(a, 'old age'); continue; }   /* a healer at work in the healer's house (F7) */
      if (flood[i]) { a.e -= 1.2 * dt; if (rnd() < 0.6 * dt) { die(a, 'drowned'); continue; } roam(a, 3, 2); }
      if (burn[i] > 0) { if (rnd() < 0.5) { die(a, 'burned'); continue; } a.e -= 0.1; roam(a, 3, 3); }
      const e0 = a.e;
      if (asleep) a.mood = 'asleep'; else if (a.held) a.mood = 'afraid'; else if (d.people) { trailA = a; trailNow = [I(a.x, a.y)]; person(a, d, dt); trailA = null;
        /* a move made in one jump (home by dusk, to the fire to eat) is filled in along the way it would be walked */
        /* worked out only when the view asks for this trail (trailOf): nothing in the simulation reads it */
        { const last = trailNow[trailNow.length - 1], here = I(a.x, a.y); if (last !== here) trailNow.toFill = [last, here, a]; }
        trails.set(a.id, trailNow); tally(a); if (a.alive) see(a); } else if (coarse) { /* far off, a beast's life is taken in outline: a grazer finds its living and bears young only while its own kind are not thick on the ground around it;
           a hunter lives while there is prey within reach, taking one now and then, and goes hungry where there is none */
          if (d.eats.meat) { const prey = nearest(a, 8, b => !b.d.people && !b.d.eats.meat && b.d.mass <= d.mass * 3); if (prey) { a.e = Math.max(a.e, 0.9); if (rnd() < dt * 2.5 / Math.max(0.6, prey.d.mass)) die(prey, 'eaten', a.id); } else a.e -= dt * 1.2; if (rnd() < 0.5) roam(a, 4, 2); }
          else { a.e = Math.max(a.e, 0.9); a.thick = around(a, 5, b => b.sp === a.sp).length >= (d.mass < 1 ? 3 : 5); if (rnd() < 0.5) roam(a, 2, 1); } }
        else { trailA = a; trailNow = [I(a.x, a.y)]; animal(a, d, dt); trailA = null; const here = I(a.x, a.y); if (trailNow[trailNow.length - 1] !== here) trailNow.push(here); trails.set(a.id, trailNow); }
      if (!a.mood) a.mood = a.e < 0.3 ? 'hungry' : a.e > e0 + 0.02 ? 'fed' : '';
      /* a household remembers going hungry: it is what makes it sow more next spring */
      if (d.people && a.alive && a.e < 0.3 && a.house) { const h = homeSite(a); if (h) h.shortT = (h.shortT || 0) + dt; }
      if (a.alive && a.e <= 0) { die(a, Tc < d.comfort ? 'cold and hunger' : 'hunger'); continue; }
      // --- young are born to a well-fed mother when the air is warm enough for them
      if (a.alive && a.age >= d.mature && a.cd <= 0 && a.e > d.breedE && Tc >= d.warmBreed && (lengthening || sunH >= (d.lateLight || 0))) {
        if (d.people) {
          {
            const hm = homeSite(a);
            if (!a.fem || a.age < WED || a.age > FERTILE_TO || !(hm ? (hm.larder || 0) >= 0.9 * (hm.members || 2) + 0.5 || storePlenty(S.pop[a.sp]) : storePlenty(S.pop[a.sp]))) continue;
          }
          const q = S.byId.get(a.partner);
          if (!q || !q.alive || (a.house ? q.house !== a.house : cheb(q, a) > 3)) continue;   /* a couple under one roof (they are not side by side all day) */
          const kids = childrenOf(a); if (kids.filter(c => c.age < GROWN).length >= 3) continue;
          /* how many children a couple has: as many as a family had where the mother grew up (her norm, below), one more for
             each child of theirs that died, and one more while their fields are more than their hands can work */
          { const hm = homeSite(a), grownIn = hm ? folk().filter(b => b.house === hm.id && b.age >= GROWN && b.age <= 60).length : 2;
            const want = normOf(a) + Math.min(3, (a.lostKids || 0)) + (hm && (hm.fields || 0) > 5 * Math.max(1, grownIn) ? 1 : 0); a.wantKids = want;
            if (kids.length >= want) continue; }
        }   // a household can carry only so many small children at once
        else {
          if (coarse && a.thick) continue;
          if (!nearest(a, 7, b => b.sp === a.sp && b.age >= d.mature)) continue;
          if (d.territory) { const c = around(a, d.territory * 2, b => b.sp === a.sp).length + 1; if (c > d.territory) continue; }
          /* a grazing mother bears young only where the grass around her will feed them as well as the mouths already there:
             her ground is as wide as a beast of her size ranges (rabbit 3 tiles, deer 8, cattle 10) */
          if (d.eats.grass && !d.eats.meat && !a.tame) { const r = Math.round(3.9 * Math.sqrt(d.mass)); let food = 0;
            for (let y = Math.max(0, a.y - r); y <= Math.min(N - 1, a.y + r); y++) for (let x = Math.max(0, a.x - r); x <= Math.min(N - 1, a.x + r); x++) { const j = I(x, y); if (!water[j]) food += grass[j]; }
            let mouths = d.mass * d.metab * (1 + d.litter[1]); for (const b of around(a, r, b => !b.tame && !b.d.people && b.d.eats.grass && !b.d.eats.meat)) mouths += bodyOf(b) * b.d.metab;
            if (food < CROWD * mouths) continue; }
        }
        const n = d.litter[0] + ((rnd() * (d.litter[1] - d.litter[0] + 1)) | 0); a.e -= 0.25 + 0.08 * n; a.cd = d.interval * (d.people ? 0.85 * BIRTH_GAP : 1) * R(0.85, 1.2);
        for (let k = 0; k < n; k++) born.push([a.sp, a.x, a.y, a.home, a.id]); if (d.people) S.tribe.kidBorn += n;
      }
    } }
    /* test levers (G.hold, G.ban): no young beyond a held number, none at all of a banned kind */
    for (const b of born) {
      const cap = S.levers.hold[b[0]];
      if (S.levers.banned[b[0]] || (cap !== undefined && (SP[b[0]].people ? folk().length : S.pop[b[0]]) >= cap)) continue;
      const c = add(b[0], b[1], b[2], 0, 0.55);
      c.mom = b[4];
      if (SP[b[0]].people) { const mm = S.byId.get(b[4]), T2 = S.tribe, loss = T2.kidDied / (T2.kidBorn + 1); c.norm = clamp(normOf(mm || {}) * 0.8 + 0.2 * ((T2.skills.farm ? 3 : 2) + 8 * loss + Math.min(3, (mm && mm.lostKids) || 0)), 1.5, 9);   /* where the ground is farmed, children are hands: one more */ }
      /* birth is dangerous: some children do not live through it, fewer where the mother is strong; now and then it takes the mother */
      if (SP[b[0]].people && !opt.noSick) { const mm0 = S.byId.get(b[4]), weak = mm0 && mm0.e < 0.5 ? 2 : 1;
        const hb = mm0 ? homeSite(mm0) || S.tribe : S.tribe, yar = cureFor(hb, 'birth'); used(yar);
        if (mm0 && mm0.alive && rnd() < BIRTH_DEATH * weak * (yar ? 1 - 0.6 * yar.lv : 1)) { die(mm0, 'childbirth'); tryHerbs(hb, ['birth']); }
        else if (weak > 1) tryHerbs(hb, ['birth']);
        if (rnd() < BIRTH_LOSS * weak) { S.tribe.born++; die(c, 'at birth'); continue; } }
      {
        const mm = S.byId.get(b[4]);
        if (mm && mm.tame) c.tame = true;
      }
      if (c.d.people) {
        const m = S.byId.get(b[4]), f = m && S.byId.get(m.partner);
        c.dad = f ? f.id : 0;
        if (m) {
          c.looks.skin = (f && rnd() < 0.5 ? f : m).looks.skin;
          c.looks.hair = (f && rnd() < 0.5 ? f : m).looks.hair;
          { const src = f && (c.id & 8) ? f : m; if (src.greed !== undefined && (Math.imul(c.id + 5, 40503) & 7) !== 0) c.greed = src.greed; }
          ['tall', 'build', 'beard', 'head', 'eyes', 'nose', 'mouth', 'brow', 'gap'].forEach((k, n) => { const src = f && ((c.id >> n) & 1) ? f : m; if (src.looks[k] !== undefined && (Math.imul(c.id + n, 40503) & 7) !== 0) c.looks[k] = src.looks[k]; });   /* one time in eight a child goes its own way */
        }
        /* a child takes after a parent in what it loves, more often than not */
      { const par = [m, f].filter(Boolean), src = par.length && rnd() < 0.65 ? par[(rnd() * par.length) | 0] : null; if (src && src.likes && src.likes.length) c.likes = [src.likes[(rnd() * src.likes.length) | 0]]; }
      for (const k of CRAFTS) c.skill[k] = clamp(((m ? m.skill[k] : 1) + (f ? f.skill[k] : 1)) / 2 * 0.3 + R(0.6, 0.8), 0.6, 1.2);
        if (m) tell(m.name + (f ? ' and ' + f.name : '') + ' have a ' + (c.fem ? 'daughter' : 'son') + ', ' + c.name + '.');
      }
      if (b[3] && S.homes.has(b[3])) c.home = b[3];
      S.fx.push({ kind: 'birth', sp: b[0], x: c.x, y: c.y, id: c.id, mom: b[4] });
      if (SP[b[0]].people) T.born++;
    }
    pleaStep(); visionStep();
    if (S.fx.length > 200) S.fx.splice(0, S.fx.length - 200);
    if (!world) return;
    // an empty valley does not stay empty of people for ever: after a few years, strangers find it
    if (opt.resettle && S.tribes.length === 1) {
      if (S.popPeople) S.emptyT = 0; else {
        S.emptyT += dt;
        if (S.emptyT > 3) {
          S.emptyT = 0;
          resettle(T);
          for (const sp in SP) if (SP[sp].people) for (let k = 0; k < 2; k++) {
            const c = add(sp, T.x, T.y, 18 + k * 2, 1);
            S.fx.push({ kind: 'arrive', id: c.id, x: c.x, y: c.y });
          }
          S.fx.push({ kind: 'settlers', x: T.x, y: T.y });
          arriveRoofless(T);   /* they too come with no roof over them */
          S.log.push({ t: S.t, text: 'Two strangers have come over the hills.' });
        }
      }
    }
    if (S.agents.length > 400 && Math.floor(S.t * TPY) % 12 === 0) { S.agents = S.agents.filter(a => a.alive); S.byId.clear(); for (const a of S.agents) S.byId.set(a.id, a); }
    // the valley is not the whole world: now and then animals wander in over the hills.
    // Plant eaters come when their kind is nearly gone; hunters come when there is plenty to hunt.
    if (!opt.closed && Math.floor(S.t * TPY) % TPY === 0) {
      for (const sp in SP) {
        const d = SP[sp]; if (!d.wanders) continue; let come = false;
        if (d.eats.meat && !plantEater(d)) {
          let game = 0;
          for (const q in SP) if (!SP[q].people && !SP[q].eats.meat && SP[q].mass <= d.mass * reach(d)) game += S.pop[q] * SP[q].mass;
          come = game / (S.pop[sp] + 1) > 6 * d.mass && S.pop[sp] < 16 * AREA && rnd() < 0.8;
        }
        else come = S.pop[sp] < 8 * AREA && rnd() < 0.6;
        if (S.levers.banned[sp]) come = false;
        if (come) {
          const ex = rnd() < 0.5 ? 1 : N - 2, ey = R(2, N - 2);
          for (let k = 0; k < Math.round((d.mass < 1 ? 4 : 2) * Math.sqrt(AREA)); k++) {
            const c = add(sp, ex, ey, d.mature * 1.2, 0.9);
            S.fx.push({ kind: 'arrive', id: c.id, x: c.x, y: c.y });
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------- the god's hand
  // Each power does one physical thing. Whether that helps depends on the state of the world it lands on.
  const area = (x, y, r, fn) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      fn(I(nx, ny));
    }
  };
  /* those near enough to see the hand at work remember it */
  function sawHand(x, y) { S.stat.hand = (S.stat.hand || 0) + 1; for (const a of folk()) if (Math.max(Math.abs(a.x - x), Math.abs(a.y - y)) <= 8) a.saw = (a.saw || 0) + 1; }
  /* WHAT THEY MAKE OF IT. Someone who sees the hand do a thing comes to believe there is someone there (a.faith, 0 to 1), a
     little for a wonder, more when it touched their own life. Whether they trust that someone (a.trust, -1 to 1) follows what
     it did to them: a want of theirs answered, or harm done to them and theirs. how(a) says which, for each person near:
     'gift', 'harm', or nothing (a wonder only). Nobody believes anything in a world the hand never touches */
  function handSeen(x, y, how, also) { for (const a of folk()) { if (Math.max(Math.abs(a.x - x), Math.abs(a.y - y)) > 8 && !(also && also(a))) continue; const h = how ? how(a) : ''; a.faith = a.faith || 0; a.trust = a.trust || 0;
      if (h === 'gift') { a.faith += 0.25 * (1 - a.faith); a.trust = Math.min(1, a.trust + 0.25); S.stat.gifts = (S.stat.gifts || 0) + 1; }
      else if (h === 'harm') { a.faith += 0.25 * (1 - a.faith); a.trust = Math.max(-1, a.trust - 0.35); S.stat.harms = (S.stat.harms || 0) + 1; }
      else a.faith += 0.06 * (1 - a.faith);
      a.sawT = S.tickNo; a.sawHow = h || 'wonder'; }
    /* THE FIRST QUESTION. The first grown person to be nearly sure someone is there goes to the fire, looks up and asks who. They wait a few days
       for an answer (G.answer); given none, they find a word of their own */
    const T = S.tribe; if (!T.godName && !S.ask) { let who = null; for (const a of folk()) if (a.age >= GROWN && a.faith >= 0.8 && a.sawT === S.tickNo && (!who || a.faith > who.faith)) who = a;
      if (who) { S.ask = { id: who.id, kind: 'name', since: S.tickNo, fear: who.trust < -0.2 }; tell(who.name + ' has gone to the fire and stands looking up. ' + (who.fem ? 'She' : 'He') + ' is asking who is there.'); } } }
  /* LATER QUESTIONS. Once the one who watches has a name, a believer brings it the trouble that weighs most on the place, when there is one, and asks
     what to do. The answer is counsel, not command: it becomes one more weight in choices the people already make (T.counsel). Silence teaches them to ask less often */
  const QUESTIONS = {
    timber: { say: n => 'The trees near us are nearly gone, ' + n + '. Should we leave the young ones standing, and walk further for the old?', options: [['spare', 'Leave the young trees'], ['cut', 'Cut what you need']] },
    sick: { say: n => 'The fever has taken our children, ' + n + '. What should we do?', options: [['apart', 'Live further apart'], ['nothing', 'I do not know']] },
    flood: { say: n => 'The river has taken a house, ' + n + '. Do we build by the water again, or keep to the high ground?', options: [['high', 'Keep to high ground'], ['stay', 'Stay by the water']] } };
  function nextQuestion() { const T = S.tribe; if (!T.godName || S.ask || !S.popPeople) return; T.asked = T.asked || {}; if (S.t < (T.askT || 0) + 3 + 3 * (T.askSilent || 0)) return;
    let near = 0; for (let dy = -12; dy <= 12; dy++) for (let dx = -12; dx <= 12; dx++) { const x = T.x + dx, y = T.y + dy; if (x >= 0 && y >= 0 && x < N && y < N && tree[I(x, y)] >= 0.3) near++; } if (T.treesNear0 === undefined || near > T.treesNear0) T.treesNear0 = near;
    const kind = !T.asked.flood && T.floodT > S.t - 1.5 ? 'flood' : !T.asked.sick && T.need.sick >= 3 ? 'sick' : !T.asked.timber && T.treesNear0 >= 10 && near < T.treesNear0 * 0.3 ? 'timber' : ''; if (!kind) return;
    let who = null; for (const a of folk()) if (a.age >= GROWN && a.faith > 0.5 && (!who || a.faith > who.faith)) who = a; if (!who) return;
    S.ask = { id: who.id, kind, since: S.tickNo, say: QUESTIONS[kind].say(T.godName), options: QUESTIONS[kind].options }; T.asked[kind] = true; T.askT = S.t;
    tell(who.name + ' has gone to the fire to ask ' + T.godName + ' what is to be done.'); }
  function settleAsk(text) { const T = S.tribe, q = S.ask; if (!q) return ''; const a = S.byId.get(q.id);
    if (q.kind !== 'name') { S.ask = null; const opt = (q.options.find(o => o[0] === text) || [])[0]; T.counsel = T.counsel || {};
      if (!opt) { T.askSilent = (T.askSilent || 0) + 1; for (const b of folk()) if (b.faith > 0.5) b.trust = Math.max(-1, (b.trust || 0) - 0.05); tell((a ? a.name : 'Someone') + ' waited by the fire and ' + T.godName + ' did not answer. The people will decide for themselves.'); return ''; }
      T.counsel[opt] = true; T.askSilent = 0; if (a && a.alive) a.trust = Math.min(1, (a.trust || 0) + 0.1);
      tell({ spare: T.godName + ' has said to leave the young trees standing. Those who trust will walk further for timber.', cut: T.godName + ' has said to cut what is needed.', apart: T.godName + ' has said to live further apart. New houses will keep away from crowded ground.',
        nothing: T.godName + ' does not know what to do about the fever.', high: T.godName + ' has said to keep to the high ground.', stay: T.godName + ' has said to stay by the water.' }[opt]); return opt; }
    S.ask = null; const name = String(text || '').replace(/[<>&"]/g, '').trim().slice(0, 24), given = !!name; T.godName = name || 'the Hand'; T.godBy = a ? a.name : ''; T.godT = S.t;
    if (given) { if (a && a.alive) { a.faith = 1; a.trust = Math.min(1, (a.trust || 0) + 0.2); } for (const b of folk()) b.faith = (b.faith || 0) + 0.1 * (1 - (b.faith || 0));
      tellFirst((a ? a.name : 'Someone') + ' was answered. The one who watches is called ' + T.godName + ', and the name will be said at every fire.'); }
    else tell((a ? a.name : 'Someone') + ' waited by the fire and no answer came. ' + (a ? (a.fem ? 'She' : 'He') : 'They') + ' calls the one who moves things ' + T.godName + '.');
    return T.godName; }


  /* THE HAND AT A BUILDING. What a plot still wants before its next stage, and the hand's own strength put to it: one touch is one
     step of a middling builder's work (HAND_WORK, planned on purpose). Nothing rises without its timber and stone on the plot */
  /* the household that has asked the hand for a thing (a plea, below), if any has */
  const pleaHome = want => { const T = S.tribe, p = (T.pleas || []).find(q => q.want === want && q.home); return p ? T.sites.find(q => q.id === p.home) || null : null; };
  const HAND_WORK = 1, REAP_FROM = 0.7;   /* a lot may be reaped by the hand once its crop is seven tenths of the way to ripe */
  const buildSite = (x, y) => S.tribe.sites.find(q => BUILDINGS[q.kind] && q.kind !== 'fence' && !raised(q) && !q.lifted && Math.abs(q.x - x) <= 1 && Math.abs(q.y - y) <= 1) || null;
  const siteLack = s => { const K = BUILDINGS[s.kind]; return { wood: Math.max(0, stageNeed(K, s.stage, 'wood') + (s.lake ? 2 : 0) - s.wood), stone: Math.max(0, stageNeed(K, s.stage, 'stone') - s.stone) }; };
  const theirs = s => a => a.house === s.id || a.id === s.forId;
  function handWork(s) {
    const T = S.tribe, K = BUILDINGS[s.kind], L = siteLack(s);
    /* trees standing on the plot come down first, as they do under a builder's axe: the first timber for the build */
    { let got = 0; for (let ny = -1; ny <= 1; ny++) for (let nx = -1; nx <= 1; nx++) { const j = I(s.x + nx, s.y + ny); if (water[j] || tree[j] <= 0.05) continue; got += tree[j] * WOOD_PER_STAND; tree[j] = 0; fruit[j] = 0; cut[j] = 1; }
      if (got > 0) { const put = Math.min(got, L.wood); s.wood += put; T.wood += got - put; handSeen(s.x, s.y); return { k: 'cleared', kind: s.kind, id: s.id, x: s.x, y: s.y }; } }
    if (L.wood > 1e-6 || L.stone > 1e-6) return { k: 'wants', kind: s.kind, id: s.id, wood: L.wood, stone: L.stone, x: s.x, y: s.y };
    const st = K.stages[s.stage] || {}, need = STAGE_WORK * (1 + 0.25 * (st.wood || 0) + 0.35 * (st.stone || 0)); s.work = (s.work || 0) + HAND_WORK; s.handT = S.tickNo; sound(s.x, s.y, 3, 'work');
    S.stat.handBuilt = (S.stat.handBuilt || 0) + 1; for (const p of T.pleas || []) if (p.site === s.id) p.hand = S.tickNo;
    if (s.work < need) { s.part = Math.min(0.99, s.work / need); handSeen(s.x, s.y); return { k: 'build', kind: s.kind, id: s.id, part: s.part, x: s.x, y: s.y }; }
    s.work = 0; s.part = 0; s.stage++; const up = raised(s); if (up) raisedNow(s, 0);
    handSeen(s.x, s.y, a => theirs(s)(a) ? 'gift' : '', theirs(s));   /* their own roof a stage nearer: a gift to those it is for */
    pleaCheck(); return { k: up ? 'raised' : 'stage', kind: s.kind, id: s.id, stage: s.stage, x: s.x, y: s.y };
  }
  /* timber or stone set down on a plot goes into the build, as much as the next stage wants; what is over lies beside it for the builders */
  function handSupply(s, kind, amt, x, y) {
    const L = siteLack(s), put = Math.max(0, Math.min(amt, L[kind])); s[kind] += put; s.haulFail = -1; S.stat.handHauled = (S.stat.handHauled || 0) + put;
    if (amt - put > 0.01) { const f = free(x, y); dropPile(f[0], f[1], kind, amt - put); }
    if (put <= 0) { handSeen(x, y); return 'beside'; } for (const p of S.tribe.pleas || []) if (p.site === s.id) p.hand = S.tickNo;
    const L2 = siteLack(s); if (L2.wood > 1e-6 || L2.stone > 1e-6) { handSeen(x, y); return 'laid'; }
    const r = handWork(s); return r.k === 'raised' ? 'raised' : r.k === 'stage' ? 'stage' : 'laid';
  }
  /* ASKS AT THE FIRE. Someone who believes there is a hand, and does not fear it, asks it for help when a trouble of their own is one their
     own means have not met. Nothing here is a list of errands: each row below names a KIND of trouble and reads it from the person's own life
     (who is dear to them, what their house lacks, what they are building, what they long for). The row says why they ask (why: the cause, or
     nothing), when it is over whoever ended it (met), and their words. An ask does not change what anyone does: they go on helping themselves,
     and most asks end without the hand. One the hand had a part in is remembered as answered (trust), one that outlasts their patience as unheard
     (they ask less often). At most PLEA_MAX stand open in a band, one new one a day, the surest believer first. Planned on purpose: the numbers */
  const PLEA_MAX = 3, PLEA_FAITH = 0.5, PLEA_REST = 6;   /* open at once; belief needed to ask; days before the same person asks again (longer for each ask left unheard) */
  const joyOf = a => a.joy === undefined ? 0.5 : a.joy, siteOf = (T, id) => T.sites.find(q => q.id === id) || null;
  const treeBy = h => { let n = 0; area(h.x, h.y, 2, j => { if (tree[j] > 0.3) n++; }); return n > 0; };
  const prowler = d => { let w = null, bd = 7; for (const b of S.agents) { if (!b.alive || b.tame || b.d.people || !b.d.eats.meat || b.d.mass <= 3 || b.hidden || b.held) continue; const c = cheb(b, d); if (c < bd) { bd = c; w = b; } } return w; };
  const PLEAS = {
    /* someone dear has not come home: everyone is at their own door by dusk unless there is no way back on foot (water between, a ford drowned, a bridge burned),
       so a child or a partner still far from the door and the fire at nightfall is cut off */
    lost: { wait: 3, want: 'home', night: true,
      why(a, h, T) { const d = h || T; for (const b of folk()) { if (b === a || b.held || b.age < 1 || !((b.age < GROWN && (b.mom === a.id || b.dad === a.id)) || a.partner === b.id)) continue; if (cheb(b, d) > 6 && cheb(b, T) > 6) return { about: b.id, home: h ? h.id : 0, x: b.x, y: b.y }; } return null; },
      met(p, T) { const b = S.byId.get(p.about); if (!b || !b.alive) return true; p.x = b.x; p.y = b.y; return cheb(b, siteOf(T, p.home) || T) <= 2 || cheb(b, T) <= 2; },
      say(p, a) { const b = S.byId.get(p.about); return b ? (a.partner === b.id ? 'My ' + (b.fem ? 'wife ' : 'man ') : 'My ' + (b.fem ? 'girl ' : 'boy ')) + b.name + ' is out in the dark and cannot come home. Bring ' + (b.fem ? 'her' : 'him') + ' back to our door.' : ''; },
      thanks(p, a) { const b = S.byId.get(p.about); return (b ? b.name : 'The one who was missed') + ' was set down at the door, out of the dark. ' + a.name + ' had asked for it at the fire.'; } },
    /* a beast of prey among the houses (by day the people see to it themselves; by night they are asleep, and this is asked at nightfall too) */
    drive: { wait: 2, want: 'drive', one: true, night: 'both',
      why(a, h, T) { const w = prowler(h || T); return w ? { about: w.id, home: h ? h.id : 0, x: w.x, y: w.y, sp: w.sp } : null; },
      met(p, T) { const w = S.byId.get(p.about); if (!w || !w.alive) return true; p.x = w.x; p.y = w.y; return cheb(w, siteOf(T, p.home) || T) > 7; },
      say(p) { return 'A ' + (p.sp || 'beast') + ' is among the houses, and the children are out. Send it away.'; },
      thanks(p, a) { return 'The ' + (p.sp || 'beast') + ' that came among the houses was sent running. ' + a.name + ' had asked for it at the fire.'; } },
    /* nothing in the house and nothing by the fire, and someone under that roof going hungry */
    food: { wait: 6, want: 'food',
      why(a, h, T) { if (!h || !(h.members > 0) || (h.larder || 0) >= 0.5 * h.members || T.store >= 0.5) return null; return folk().some(b => b.house === h.id && b.e < 0.4) ? { home: h.id, x: h.x, y: h.y } : null; },
      met(p, T) { const h = siteOf(T, p.home); return !h || !(h.members > 0) || (h.larder || 0) >= h.members; },
      say() { return 'There is nothing left in our house and nothing by the fire, and we are hungry. Leave food at our door.'; },
      thanks(p, a) { return 'Food was left at ' + a.name + '\'s door when the house had none. ' + (a.fem ? 'She' : 'He') + ' had asked for it at the fire.'; } },
    /* a cold hearth with nothing to burn, and someone under that roof cold */
    wood: { wait: 4, want: 'wood',
      why(a, h, T) { if (!h || !T.skills.fire || (h.fuel || 0) >= FUEL_BURN || tempAt(I(h.x, h.y)) >= HUMAN.comfort - 3) return null; return folk().some(b => b.house === h.id && b.mood === 'cold') ? { home: h.id, x: h.x, y: h.y } : null; },
      met(p, T) { const h = siteOf(T, p.home); return !h || (h.fuel || 0) >= FUEL_KEEP * 0.5 || tempAt(I(h.x, h.y)) >= HUMAN.comfort - 3; },
      say() { return 'Our hearth is cold and there is nothing to burn. Leave logs at our door.'; },
      thanks(p, a) { return 'Logs were left at ' + a.name + '\'s door for a cold hearth. ' + (a.fem ? 'She' : 'He') + ' had asked for them at the fire.'; } },
    /* what they are building stands unfinished: no timber or stone could be brought to it, or the cold has come before the roof */
    build: { wait: 12, want: 'build',
      why(a, h, T) { const day = Math.floor(S.tickNo / (DAY || 1)), s = T.sites.find(q => BUILDINGS[q.kind] && q.kind !== 'fence' && !raised(q) && (q.forId === a.id || (a.house && q.id === a.house) || (T.vision && T.vision.site === q.id && T.vision.id === a.id)) && (q.haulFail >= day - 1 || a.mood === 'cold'));
        if (!s) return null; const L = siteLack(s); return { site: s.id, x: s.x, y: s.y, thing: s.kind, short: L.wood > 0 ? 'timber' : L.stone > 0 ? 'stone' : '' }; },
      met(p, T) { const s = siteOf(T, p.site); return !s || raised(s); },
      say(p) { return 'Our ' + p.thing + ' stands half built' + (p.short ? ', and there is no ' + p.short + ' we can reach' : ', and the cold is here') + '. Help us raise it.'; },
      thanks(p, a) { return 'The ' + p.thing + ' ' + a.name + ' could not finish stands now. ' + (a.fem ? 'She' : 'He') + ' had asked for help at the fire.'; } },
    /* the pen stands empty: the one who keeps the beasts (or, with no herder, anyone) asks for a beast to keep */
    beast: { wait: 30, want: 'beast', one: true,
      why(a, h, T) { const pen = standing('pen'); if (!pen || S.agents.some(b => b.alive && b.tame)) return null; if (a.job !== 'herder' && folk().some(b => b.job === 'herder')) return null; return { site: pen.id, x: pen.x, y: pen.y }; },
      met() { return !standing('pen') || S.agents.some(b => b.alive && b.tame); },
      say() { return 'The pen stands empty. Bring us a beast to keep in it.'; },
      thanks(p, a) { return 'A beast stands in the pen that was empty. ' + a.name + ' had asked for one at the fire.'; } },
    /* a wish, not a need. An unhappy child wishes for a small creature of its own */
    pet: { wait: 20, want: 'pet', child: true,
      why(a, h) { return joyOf(a) < 0.3 ? { home: h ? h.id : 0, x: a.x, y: a.y } : null; },
      met(p, T, a) { p.x = a.x; p.y = a.y; return !!p.hand || joyOf(a) >= 0.6 || a.age >= GROWN; },
      say() { return 'I wish I had a small creature of my own to look after.'; },
      thanks(p, a) { return 'A small creature was set down beside ' + a.name + ', who had wished for one. ' + (a.fem ? 'She' : 'He') + ' will not let it out of sight.'; } },
    /* one who loves a garden, and is low, wishes for a tree by the door */
    tree: { wait: 20, want: 'tree',
      why(a, h) { return h && a.likes && a.likes.includes('gardens') && joyOf(a) < 0.35 && !treeBy(h) ? { home: h.id, x: h.x, y: h.y } : null; },
      met(p, T) { const h = siteOf(T, p.home); return !h || treeBy(h); },
      say() { return 'I wish a tree stood by my door, to sit under and to tend.'; },
      thanks(p, a) { return 'A tree stands by ' + a.name + '\'s door now. ' + (a.fem ? 'She' : 'He') + ' had wished for one.'; } }
  };
  const PLEA_ORDER = ['lost', 'drive', 'food', 'wood', 'build', 'beast', 'pet', 'tree'];
  /* an ask the hand had a part in, now over: remembered by the one who asked and by their house */
  function pleaHeard(p, a, R) {
    const mine = b => b === a || (a.house && b.house === a.house);
    a.unheard = 0; a.heard = (a.heard || 0) + 1; S.stat.pleasHeard = (S.stat.pleasHeard || 0) + 1;
    handSeen(a.x, a.y, b => mine(b) ? 'gift' : '', mine); a.trust = Math.min(1, (a.trust || 0) + 0.15); a.joy = Math.min(1, joyOf(a) + 0.2);
    tell(R.thanks(p, a)); S.fx.push({ kind: 'plea', how: 'heard', id: a.id, x: a.x, y: a.y });
  }
  function pleaCheck() {
    const T = S.tribe, open = T.pleas; if (!open || !open.length) return;
    for (let k = open.length - 1; k >= 0; k--) { const p = open[k], a = S.byId.get(p.who), R = PLEAS[p.kind];
      if (!a || !a.alive || !R || (a.band || 0) !== (T.band || 0)) { open.splice(k, 1); continue; }
      if (R.met(p, T, a)) { open.splice(k, 1); if (p.hand) pleaHeard(p, a, R); else S.stat.pleasSelf = (S.stat.pleasSelf || 0) + 1; continue; }
      if (S.tickNo - p.since > R.wait * (DAY || 4)) { open.splice(k, 1); a.unheard = (a.unheard || 0) + 1; a.trust = Math.max(-1, (a.trust || 0) - 0.03); S.stat.pleasLapsed = (S.stat.pleasLapsed || 0) + 1; S.fx.push({ kind: 'plea', how: 'lapsed', id: a.id, x: a.x, y: a.y }); } }
  }
  /* the hand did something that bears on an ask: it is marked, and looked at again at once */
  function handFor(test) { const open = S.tribe.pleas; if (!open || !open.length) return; let any = false; for (const p of open) if (test(p)) { p.hand = S.tickNo; any = true; } if (any) pleaCheck(); }
  function pleaStep() {
    const T = S.tribe; if (!T.pleas) T.pleas = []; const open = T.pleas;
    if (!S.popPeople) { if (open.length) open.length = 0; return; }
    if (open.length) pleaCheck();
    /* new asks are weighed once a day at first light, and at nightfall for someone missed */
    const ph = DAY ? S.tickNo % DAY : 0; if (open.length >= PLEA_MAX || (ph !== 0 && !S.night)) return;
    const able = folk().filter(a => (a.faith || 0) >= PLEA_FAITH && (a.trust || 0) > -0.2 && a.age >= SMALL && !a.held && !(S.ask && S.ask.id === a.id) && S.tickNo - (a.pleaTick === undefined ? -1e9 : a.pleaTick) >= (DAY || 4) * PLEA_REST * (1 + (a.unheard || 0)) && !open.some(p => p.who === a.id));
    if (!able.length) return; able.sort((p, q) => (q.faith || 0) - (p.faith || 0) || p.id - q.id);
    for (const kind of PLEA_ORDER) { const R = PLEAS[kind]; if (S.night ? !R.night : R.night === true) continue; if (R.one && open.some(p => p.kind === kind)) continue;
      for (const a of able) { if (R.child ? a.age >= GROWN : a.age < GROWN) continue; const h = homeSite(a);
        if (open.some(p => p.kind === kind && (p.home || 0) === (h ? h.id : -1))) continue;   /* one ask of a kind from a house */
        const why = R.why(a, h, T); if (!why) continue; if (why.about && open.some(p => p.about === why.about)) continue;
        const p = Object.assign({ id: S.nextId++, who: a.id, kind, want: R.want, since: S.tickNo, hand: 0, home: 0, site: 0, about: 0 }, why); open.push(p); a.pleaTick = S.tickNo; S.stat.pleas = (S.stat.pleas || 0) + 1;
        tell(a.name + ' has come to the fire to ask' + (T.godName ? ' ' + T.godName : '') + ': "' + R.say(p, a) + '"'); S.fx.push({ kind: 'plea', how: 'asked', id: a.id, x: a.x, y: a.y }); return; } }
  }
  const G = {
    /* put a creature down at a place (tests and scenarios): returns it */
    place(sp, x, y, age, e) { return add(sp, x, y, age === undefined ? SP[sp].mature : age, e === undefined ? 0.8 : e); },
    // water from the sky: snow on frozen ground, rain on warm ground, and it cools what it falls on
    rain(x, y, r, amt) {
      let n = 0;
      area(x, y, r, i => {
        n++;
        if (water[i]) return;
        if (tempAt(i) < 0) snow[i] += amt; else soil[i] = Math.min(1.4, soil[i] + amt);
        heat[i] -= 3 * amt;
        if (burn[i] > 0) burn[i] = 0;
      });
      S.river += amt * n / (N * N) * (tempAt(I(clamp(x, 0, N - 1), clamp(y, 0, N - 1))) < 0 ? 0 : 2.5);
    },
    // warmth from the sky
    sun(x, y, r, deg) { area(x, y, r, i => { heat[i] = Math.min(22, heat[i] + deg); }); },
    // a push to whatever is able to grow: it does little on frozen or parched ground
    grow(x, y, r, amt) {
      const T = S.tribe;
      if (S.popPeople && Math.max(Math.abs(x - T.x), Math.abs(y - T.y)) <= 5 && r <= 6) {
        if (S.t - (T.lastGrowT || -9) > 0.12) {
          T.seenGrow = (T.seenGrow || 0) + 1;
          T.lastGrowT = S.t;
        }
        if (T.seenGrow >= 3 && !T.skills.farm) {
          T.skills.farm = true;
          S.log.push({ t: S.t, text: 'The people have learned to sow.' });
        }
      }
      area(x, y, r, i => {
        if (water[i]) return;
        const k = amt * clamp(tempAt(i) / 8, 0.05, 1) * clamp(soil[i] / 0.3, 0.2, 1);
        grass[i] = Math.min(1, grass[i] + k);
        tree[i] = Math.min(1, tree[i] + k * 0.5);
        fruit[i] = Math.min(1.2, fruit[i] + k * tree[i]);
      });
    },
    // fire and force on one spot: kills what stands there, and sets light to anything dry enough to burn
    // what it breaks is left lying there: an animal's body as meat, a tree as logs, bare rock as loose stone; only dry grass
    // with nothing standing on it catches fire
    strike(x, y, id) {
      /* whatever stands on the tile now (or the one creature aimed at, wherever it is) */
      const aimed = id ? S.byId.get(id) : null; if (aimed && aimed.alive) { x = aimed.x; y = aimed.y; }
      const i = I(x, y), hit = S.agents.filter(a => a.alive && ((a.x === x && a.y === y) || a === aimed));
      for (const a of hit) { if (!a.d.people) dropPile(a.x, a.y, 'meat', bodyOf(a) * 0.9); die(a, 'struck'); }
      for (const q of [...S.homes.values()]) if (q.x === x && q.y === y) { S.homes.delete(q.id); for (const a of S.agents) if (a.home === q.id) a.home = 0; }   /* a den or burrow struck is broken; its keepers must find or dig another */
      if (!water[i] && tree[i] > 0.1) { dropPile(x, y, 'wood', tree[i] * WOOD_PER_STAND); tree[i] = 0; fruit[i] = 0; cut[i] = 0; }
      else if (!water[i] && rock[i] >= 0.15) { const dug = Math.min(rock[i], 0.06); rock[i] -= dug; pit[i] = Math.min(1, pit[i] + dug); dropPile(x, y, 'stone', dug * STONE_PER_TILE); }
      else if (!water[i] && snow[i] < 0.05 && soil[i] < 0.9 && grass[i] > 0.5) burn[i] = 1;
      heat[i] += 4; },
    // the hand moves a pile: set down by the fire it goes into the common store (meat), the timber or the stone; anywhere
    // else it lies where it is put, to be fetched
    movePile(x, y, kind, tx, ty) {
      const p = S.piles.find(q => q.x === x && q.y === y && q.kind === kind); if (!p) return '';
      S.piles.splice(S.piles.indexOf(p), 1); const T = S.tribe;
      if (S.popPeople && Math.max(Math.abs(tx - T.x), Math.abs(ty - T.y)) <= 2) { if (kind === 'meat') addFood(T, 'store', 'meat', p.amt); else if (kind === 'wood') T.wood += p.amt; else T.stone += p.amt; return 'store'; }
      const f = free(tx, ty); dropPile(f[0], f[1], kind, p.amt); return 'ground';
    },
    /* THE HAND. The one power: lift a thing and set it down again. It makes nothing happen itself: a stone set down on stone
       strikes a spark, fire set down burns what will burn, water wets and puts out, a tree stands where it is put, a house is
       set on the nearest free lot. People who are near see it done (a.saw), which is where knowing of the hand begins */
    /* the hand's ideas: a felt want put together with a thing at hand, in the band being watched */
    combine(need, have) { return inBand(S.tribes[S.watch || 0] || S.tribe, () => combine(need, have)); },
    pick(x, y) { return inBand(bandAt(x, y), () => G.pick0(x, y)); }, drop(h, x, y) { return inBand(h && h.k === 'site' ? S.tribes.find(B => B.sites.some(q => q.id === h.id)) || bandAt(x, y) : bandAt(x, y), () => G.drop0(h, x, y)); }, setDown(b, x, y) { return inBand(b.d.people ? S.tribes[b.band || 0] : bandAt(x, y), () => G.setDown0(b, x, y)); },
    /* THE HAND HELPS. A touch, not a hold: at that place the hand does what one of the people would do there themselves, sooner.
       It picks fruit that hangs, reaps a lot that is nearly ripe, milks a cow, puts its strength to a house half built, beats out
       a fire and sends a wild beast running. Nothing is made from nothing: what is picked is gone from the bough, what is reaped
       is gone from the harvest. Returns what was done ({ k, ... }), or null when there was nothing there to do */
    tend(x, y, id) { const b = id ? S.byId.get(id) : null, c = b && b.alive ? b : null; return inBand(c && c.d.people ? S.tribes[c.band || 0] : bandAt(c ? c.x : x, c ? c.y : y), () => G.tend0(c ? c.x : x, c ? c.y : y, c)); },
    tend0(x, y, b) {
      x = clamp(x | 0, 0, N - 1); y = clamp(y | 0, 0, N - 1); const T = S.tribe, i = I(x, y), day = Math.floor(S.tickNo / (DAY || 1)), folks = S.popPeople > 0;
      if (b && b.d.people) return null;   /* a person touched is only looked at (the view says who they are, and what they have asked) */
      if (b && !b.d.people) {
        if (b.tame) {
          if (!folks || b.sp !== 'cow' || b.age < b.d.mature) return null;
          if (b.milkT === day) return { k: 'dry', x: b.x, y: b.y }; if (!(b.e > 0.4)) return { k: 'thin', x: b.x, y: b.y };
          b.milkT = day; addFood(T, 'store', 'milk', 0.25); T.milked = (T.milked || 0) + 0.25; S.stat.handMilked = (S.stat.handMilked || 0) + 0.25; sawHand(b.x, b.y);
          handSeen(T.x, T.y, a => a.e < 0.45 ? 'gift' : ''); return { k: 'milk', amt: 0.25, x: b.x, y: b.y };
        }
        /* a wild beast, startled: it runs for cover, away from the fire. A beast of prey sent off from among the people, or a grazer out of the crop, is help to those it troubled */
        const pred = !!b.d.eats.meat && b.d.mass > 3, j = I(b.x, b.y), crop0 = field[j] && T.sown && !T.resting ? owner[j] : 0, ox = b.x, oy = b.y, c = coverAway(b, folks ? T.x : b.x + 1, folks ? T.y : b.y + 1, 6);
        b.fear = 1; b.fearSp = 'human'; b.mood = 'afraid'; b.hidden = false; b.act = { k: 'flee', id: 0, alarm: 1 }; stepTo(b, c.x, c.y, b.d.speed + 2); S.stat.shooed = (S.stat.shooed || 0) + 1; sawHand(ox, oy);
        handFor(p => p.about === b.id);
        if (folks) handSeen(ox, oy, a => pred ? (Math.max(Math.abs(a.x - ox), Math.abs(a.y - oy)) <= 6 ? 'gift' : '') : crop0 && a.house === crop0 ? 'gift' : '', a => !pred && crop0 && a.house === crop0);
        return { k: 'shoo', sp: b.sp, pred, x: ox, y: oy };
      }
      if (burn[i] > 0) { burn[i] = 0; sawHand(x, y); if (folks) handSeen(x, y, a => Math.max(Math.abs(a.x - x), Math.abs(a.y - y)) <= 5 ? 'gift' : ''); return { k: 'doused', x, y }; }
      if (!folks) return null;
      if (x === T.x && y === T.y) return { k: 'fire', x, y };
      { const s = buildSite(x, y); if (s) { sawHand(x, y); return handWork(s); } }
      /* (a crop or fruit beside the fire is still a crop or fruit: the fire's own ground is asked last) */
      { const st = T.sites.find(q => BUILDINGS[q.kind] && q.kind !== 'fence' && !q.upon && raised(q) && q.x === x && q.y === y); if (st) return { k: 'site', id: st.id, kind: st.kind, x: st.x, y: st.y }; }   /* the building's own middle is the building, whatever grows under it */
      if (field[i] && T.sown && !T.resting) {
        if (!(T.cropWarm > 5.6 * REAP_FROM)) return { k: 'green', x, y };
        /* the lot round the touched tile, as far as it is the same household's: reaped a little short of ripe gives a little less */
        const own = owner[i], h = T.sites.find(q => q.id === own) || null, k = Math.min(1, T.cropWarm / 5.6), boost = cropBoost(T), was = h ? (h.larder || 0) < (h.members || 1) : T.store < S.popPeople * 0.5, gk = { grain: 0, veg: 0 }; let got = 0;
        area(x, y, 1, j => { if (!field[j] || owner[j] !== own || grass[j] <= 0.12) return; const kind = crop[j] ? 'veg' : 'grain', yv = flood[j] ? 0 : (grass[j] - 0.1) * FIELD_YIELD * k * boost * (crop[j] ? 0.9 : 1); grass[j] = 0.1;
          if (h) addFood(h, 'larder', kind, yv); else addFood(T, 'store', kind, yv); if (kind === 'grain') T.hay += yv * 0.3; gk[kind] += yv; got += yv; });
        if (got <= 0.01) return { k: 'bare', x, y };
        T.got.farm += got; S.stat.handReaped = (S.stat.handReaped || 0) + got; sawHand(x, y);
        handSeen(x, y, a => was && h && a.house === h.id ? 'gift' : '', a => !!h && a.house === h.id); if (h) handFor(p => p.want === 'food' && p.home === h.id); return { k: 'reap', amt: got, grain: gk.grain, veg: gk.veg, home: h ? h.id : 0, x, y };
      }
      if (!water[i] && fruit[i] > 0.1) {
        /* what hangs on this one tile, worth what a gatherer makes of it; it goes to the house that asked for food, if one has, else to the common store by the fire */
        const amt = fruit[i] * 1.6; fruit[i] = 0; const to = pleaHome('food'); if (to) addFood(to, 'larder', 'fruit', amt); else addFood(T, 'store', 'fruit', amt);
        T.got.gather += amt; S.stat.handPicked = (S.stat.handPicked || 0) + amt; sawHand(x, y);
        handSeen(to ? to.x : T.x, to ? to.y : T.y, a => (to ? a.house === to.id : a.e < 0.45) ? 'gift' : '', a => !!to && a.house === to.id); if (to) handFor(p => p.want === 'food' && p.home === to.id); return { k: 'pick', amt, home: to ? to.id : 0, x, y };
      }
      /* (fruit hanging on a building's own lot is still fruit: the building is looked at when the touch is on nothing else) */
      { const st = T.sites.find(q => BUILDINGS[q.kind] && q.kind !== 'fence' && !q.upon && raised(q) && Math.abs(q.x - x) <= 1 && Math.abs(q.y - y) <= 1); if (st) return { k: 'site', id: st.id, kind: st.kind, x: st.x, y: st.y }; }   /* a standing building is only looked at */
      if (Math.max(Math.abs(x - T.x), Math.abs(y - T.y)) <= 1) return { k: 'fire', x: T.x, y: T.y };
      return null;
    },
    pick0(x, y) {
      x = clamp(x | 0, 0, N - 1); y = clamp(y | 0, 0, N - 1); const i = I(x, y), T = S.tribe;
      if (burn[i] > 0) { burn[i] = 0; sawHand(x, y); return { k: 'fire' }; }
      if (S.popPeople && Math.max(Math.abs(x - T.x), Math.abs(y - T.y)) <= 1 && T.skills.fire && T.lit >= 0 && S.tickNo - T.lit <= Math.max(2, (DAY || 1) * 2)) { sawHand(x, y); return { k: 'fire' }; }   /* a brand from the camp's fire; the fire stays */
      const p = S.piles.find(q => q.x === x && q.y === y); if (p) { S.piles.splice(S.piles.indexOf(p), 1); sawHand(x, y); return { k: 'pile', kind: p.kind, amt: p.amt }; }
      const q = S.popPeople ? T.sites.find(u => !u.upon && Math.abs(u.x - x) <= 1 && Math.abs(u.y - y) <= 1) : null; if (q) { q.lifted = true; sawHand(x, y); return { k: 'site', id: q.id, kind: q.kind }; }
      if (!water[i] && tree[i] > 0.1) { const h = { k: 'tree', amt: tree[i], fruit: fruit[i] }; tree[i] = 0; fruit[i] = 0; cut[i] = 0; sawHand(x, y); return h; }
      if (!water[i] && rock[i] >= 0.15) { const dug = Math.min(rock[i], 0.06); rock[i] -= dug; pit[i] = Math.min(1, pit[i] + dug); sawHand(x, y); return { k: 'pile', kind: 'stone', amt: dug * STONE_PER_TILE }; }
      if (water[i]) { sawHand(x, y); return { k: 'water' }; }
      return null;
    },
/* a creature set down: a cold person put by a fire or at their own door is helped; anyone else lifted is frightened; a beast of
       prey set down among people is harm to them; a small beast set down by a child is a gift to the child */
    setDown0(b, x, y) { const p = free(clamp(x | 0, 0, N - 1), clamp(y | 0, 0, N - 1)), T = S.tribe, was = { cold: b.mood === 'cold' || tempAt(I(b.x, b.y)) < HUMAN.comfort - 3 }; b.x = p[0]; b.y = p[1]; sawHand(b.x, b.y);
      const fireNear = S.popPeople && T.skills.fire && T.lit >= 0 && S.tickNo - T.lit <= Math.max(2, (DAY || 1) * 2) && cheb(b, T) <= 2, hm = b.d.people ? homeSite(b) : null, atDoor = hm && cheb(b, hm) <= 1;
      /* a grazing beast set down at the pen, where herding is known: it is kept. That is a gift to whoever keeps the beasts, and to all if the pen stood empty */
      if (!b.d.people && !b.tame && !b.d.eats.meat && b.d.mass >= 3 && S.popPeople) { const pen = standing('pen'); if (pen && cheb(b, pen) <= 2) { const empty = !S.agents.some(q => q.alive && q.tame && q !== b);
          b.tame = true; b.fear = 0; b.mom = 0; b.hidden = false; S.stat.penned = (S.stat.penned || 0) + 1; if (!T.pennedTold) { T.pennedTold = true; tell('A ' + (b.sp === 'cow' ? 'cow' : b.sp) + ' was set down in the pen by no hand of theirs. It is kept with the others now.'); }
          handSeen(b.x, b.y, a => a.job === 'herder' || (empty && cheb(a, pen) <= 6) ? 'gift' : '', a => a.job === 'herder'); handFor(p => p.want === 'beast'); return 'penned'; } }
      /* one who was missed, set down at their own door or by the fire, is helped like one brought in from the cold */
      const missed = b.d.people && (T.pleas || []).some(p => p.kind === 'lost' && p.about === b.id), helped = (was.cold || missed) && (fireNear || atDoor);
      handSeen(b.x, b.y, a => { if (b.d.people) return a === b ? (helped ? 'gift' : 'harm') : (a.partner === b.id || kin(a, b)) && !helped ? 'harm' : '';
        if (b.d.eats.meat && b.d.mass > 3) return cheb(a, b) <= 5 ? 'harm' : '';
        if (b.d.mass < 1 && a.age < GROWN && cheb(a, b) <= 2) { a.joy = Math.min(1, (a.joy || 0) + 0.5); return 'gift'; }
        if (!b.d.eats.meat && a.e < 0.45 && cheb(a, b) <= 3) return 'gift';
        return ''; });
      handFor(p => p.about === b.id || (p.kind === 'pet' && !b.d.people && b.d.mass < 1 && !b.d.eats.meat && cheb(S.byId.get(p.who) || { x: -99, y: -99 }, b) <= 2)); },
    answer(text) { return settleAsk(text); },
    /* WHAT A BUILDING IS, for the card shown when it is touched: who lives or works there, what it holds, how far along it is, and what it could
       become (the next roof up, and what stands between them and it). Reads only; changes nothing */
    site(id) { const B = S.tribes.find(b => b.sites.some(q => q.id === id)); if (!B) return null; return inBand(B, () => { const T = S.tribe, q = T.sites.find(u => u.id === id), K = BUILDINGS[q.kind]; if (!K) return null;
      const P = folk(), up = raised(q), home = isHome(q), L = up ? { wood: 0, stone: 0 } : siteLack(q), food = {}; if (home && (q.larder || 0) > 0.05) { const m = mixOf(q, 'larder'); for (const g of FOODS) if (m[g] > 0.05) food[g] = Math.round(m[g] * 10) / 10; }
      const o = { id, kind: q.kind, was: q.was || '', raised: up, stage: q.stage, stages: K.stages.length, part: q.part || 0, lackWood: L.wood, lackStone: L.stone, home, x: q.x, y: q.y,
        people: P.filter(b => b.house === id || T.sites.some(u => u.upon === id && b.house === u.id)).sort((a, b) => b.age - a.age).map(b => ({ id: b.id, name: b.name, age: Math.floor(b.age) })), holds: K.holds || 0, floors: 1 + T.sites.filter(u => u.upon === id && raised(u)).length,
        larder: Math.round((q.larder || 0) * 10) / 10, food, fuel: Math.round((q.fuel || 0) * 10) / 10, cold: q.cold || 0, short: home && q.members > 0 && (q.larder || 0) < q.members * 0.6,
        work: K.work || '', workers: K.work ? P.filter(b => b.job === K.work).map(b => b.name) : [], makes: K.makes || '', forName: (() => { const f = q.forId && S.byId.get(q.forId); return f && f.alive ? f.name : ''; })(), next: '', nextState: '', later: '', laterNeeds: [] };
      if (home && (up || q.was)) { const nk = up ? nextOf(q) : '';
        if (nk) { o.next = nk; o.nextState = !canRebuild(q) ? 'floor' : BUILDINGS[nk].big || q.cold > UP_COLD ? ((q.larder || 0) >= (q.members || 0) * 0.6 ? 'ready' : 'hungry') : 'content'; }
        /* the step after that they cannot take yet, and what is wanting for it */
        for (let k = NEXT[up ? q.kind : q.kind]; k; k = NEXT[k]) { const N2 = BUILDINGS[k]; if (k === nk) continue; if (knownKind(k)) { if (N2.big && (q.members || 0) < N2.big) { o.later = k; o.laterNeeds = ['big:' + N2.big]; break; } continue; }
          o.later = k; if (N2.needsIdea && !T.skills[N2.needsIdea]) o.laterNeeds.push(N2.needsIdea); if (N2.after && !T.skills[N2.after]) o.laterNeeds.push(N2.after); if (N2.also && !T.skills[N2.also]) o.laterNeeds.push(N2.also); break; } }
      return o; }); },
    /* what is asked at the fire just now, in the band being watched: who, their words, where the trouble is, and how many days they will go on hoping */
    pleas() { return inBand(S.tribes[S.watch || 0] || S.tribe, () => (S.tribe.pleas || []).map(p => { const a = S.byId.get(p.who), R = PLEAS[p.kind]; if (!a || !R) return null;
      return { id: p.id, who: a.id, name: a.name, kind: p.kind, want: p.want, say: R.say(p, a), x: p.x, y: p.y, left: Math.max(0, R.wait - (S.tickNo - p.since) / (DAY || 4)), about: p.about || 0, site: p.site || 0, home: p.home || 0, helped: !!p.hand }; }).filter(Boolean)); },
        drop0(h, x, y) {
      if (!h) return ''; x = clamp(x | 0, 0, N - 1); y = clamp(y | 0, 0, N - 1); const i = I(x, y), T = S.tribe, atCamp = S.popPeople && Math.max(Math.abs(x - T.x), Math.abs(y - T.y)) <= 2;
      sawHand(x, y);
      const cold = a => a.mood === 'cold', near = (a, r) => Math.max(Math.abs(a.x - x), Math.abs(a.y - y)) <= r, onSite = T.sites.find(q => !q.upon && Math.abs(q.x - x) <= 1 && Math.abs(q.y - y) <= 1);
      if (h.k === 'fire') { if (water[i]) { handSeen(x, y); return 'out'; } burn[i] = 1; heat[i] += 4; if (atCamp && T.fuel > 0) T.lit = S.tickNo;
        /* fire on someone's roof is harm to that household; fire brought to the cold, with no roof under it, is a gift to them */
        handSeen(x, y, a => onSite && BUILDINGS[onSite.kind] && (a.house === onSite.id || !isHome(onSite)) ? 'harm' : !onSite && cold(a) && near(a, 4) ? 'gift' : ''); return 'fire'; }
      if (h.k === 'water') { if (water[i]) return 'water'; const was = burn[i] > 0; G.rain(x, y, 1, 0.25); handSeen(x, y, a => was && near(a, 5) ? 'gift' : ''); return was ? 'doused' : 'wet'; }
      /* timber or stone (or a whole tree) set down on a plot being built goes into the build; set on the ford where a bridge is being laid, into the bridge */
      { const kind = h.k === 'tree' ? 'wood' : h.k === 'pile' ? h.kind : '', amt = h.k === 'tree' ? h.amt * WOOD_PER_STAND : h.amt;
        if ((kind === 'wood' || kind === 'stone') && S.popPeople) { const bs = buildSite(x, y); if (bs) return handSupply(bs, kind, amt, x, y);
          /* set at the door of a roof whose people know a better one: the rebuilding is begun with it (unless that house has asked for firewood: then it is fuel) */
          { const up = Math.max(Math.abs(x - T.x), Math.abs(y - T.y)) > 1 ? T.sites.find(q => canRebuild(q) && Math.abs(q.x - x) <= 1 && Math.abs(q.y - y) <= 1) : null;
            if (up && !(T.pleas || []).some(p => p.want === 'wood' && p.home === up.id) && beginRebuild(up)) { S.stat.handRebuilds = (S.stat.handRebuilds || 0) + 1; handSupply(up, kind, amt, x, y); handSeen(x, y, a => a.house === up.id ? 'gift' : '', a => a.house === up.id); return 'rebuild'; } }
          const br = T.bridge; if (kind === 'wood' && br && !br.done && (Math.max(Math.abs(br.ax - x), Math.abs(br.ay - y)) <= 1 || br.tiles.includes(i))) { const put = Math.min(amt, br.need - br.wood); br.wood += put; if (amt - put > 0.01) T.wood += amt - put; S.stat.handHauled = (S.stat.handHauled || 0) + put;
            if (br.wood >= br.need) { br.done = true; T.bridged[br.key] = true; tell('A bridge of logs now crosses the water where people waded every day.'); handSeen(x, y, a => near(a, 8) ? 'gift' : ''); return 'bridged'; } handSeen(x, y); return 'laid'; } } }
      if (h.k === 'pile') {
        /* food or firewood set down at a door is that household's: meat into its larder, logs split for its hearth. To a house short of it, a gift */
        { const door = S.popPeople && Math.max(Math.abs(x - T.x), Math.abs(y - T.y)) > 1 ? T.sites.find(q => isHome(q) && live(q) && q.members > 0 && !q.upon && Math.abs(q.x - x) <= 1 && Math.abs(q.y - y) <= 1) : null;
          if (door && h.kind === 'meat') { const short = (door.larder || 0) < door.members * 0.6; addFood(door, 'larder', 'meat', h.amt); handSeen(x, y, a => a.house === door.id && (short || a.e < 0.45) ? 'gift' : '', a => a.house === door.id); handFor(p => p.want === 'food' && p.home === door.id); return 'larder'; }
          if (door && h.kind === 'wood') { const short = (door.fuel || 0) < FUEL_KEEP; door.fuel = (door.fuel || 0) + h.amt * FUEL_PER_WOOD; handSeen(x, y, a => a.house === door.id && (short && T.skills.fire || cold(a)) ? 'gift' : '', a => a.house === door.id); handFor(p => p.want === 'wood' && p.home === door.id); return 'hearth'; } }
        /* stone on stone: a spark, and whatever is dry beside it catches */
        let spark = false;
        if (h.kind === 'stone' && !water[i] && (rock[i] >= 0.15 || S.piles.some(q => q.kind === 'stone' && Math.abs(q.x - x) <= 1 && Math.abs(q.y - y) <= 1))) {
          let best = -1, bd = 0.3; area(x, y, 1, j => { if (!water[j] && snow[j] < 0.05 && soil[j] < 0.9 && grass[j] > bd) { bd = grass[j]; best = j; } });
          if (best >= 0) { burn[best] = 1; spark = true; } }
        /* meat brought to the hungry, or wood to the cold, is a gift to them; anything else set down is a wonder */
        const gift = a => (h.kind === 'meat' && a.e < 0.45 && (atCamp || near(a, 3))) || (h.kind === 'wood' && cold(a) && (atCamp || near(a, 3))) ? 'gift' : '';
        if (atCamp && !spark) { if (h.kind === 'meat') addFood(T, 'store', 'meat', h.amt); else if (h.kind === 'wood') T.wood += h.amt; else T.stone += h.amt; handSeen(x, y, gift); return 'store'; }
        const f = free(x, y); dropPile(f[0], f[1], h.kind, h.amt); handSeen(x, y, spark ? null : gift); return spark ? 'spark' : 'ground';
      }
      if (h.k === 'tree') {
        handSeen(x, y);
        if (water[i]) { const f = free(x, y); dropPile(f[0], f[1], 'wood', h.amt * WOOD_PER_STAND); return 'logs'; }   /* a tree set down in the water is driftwood */
        let j = -1; const ok = t => !water[t] && tree[t] <= 0.1 && !T.sites.some(q => Math.abs(q.x - (t % N)) <= 1 && Math.abs(q.y - ((t / N) | 0)) <= 1);
        for (let r = 0; r < 6 && j < 0; r++) area(x, y, r, t => { if (j < 0 && ok(t)) j = t; });
        if (j < 0) { dropPile(x, y, 'wood', h.amt * WOOD_PER_STAND); return 'logs'; }
        tree[j] = h.amt; fruit[j] = h.fruit || 0; field[j] = 0; handFor(p => { const hh = p.kind === 'tree' ? siteOf(T, p.home) : null; return !!hh && Math.max(Math.abs(hh.x - j % N), Math.abs(hh.y - ((j / N) | 0))) <= 2; }); return 'tree';
      }
      if (h.k === 'site') {
        const q = T.sites.find(u => u.id === h.id); if (!q) return ''; q.lifted = false;
        handSeen(x, y, a => a.house === q.id ? 'harm' : '', a => a.house === q.id);   /* their own roof taken up and set down elsewhere */
        /* set on the nearest free lot of the lattice: the hand chooses where, the lattice how it sits */
        const k0 = Math.round((x - T.x - 2) / PITCH), m0 = Math.round((y - T.y - 2) / PITCH); let bx = -1, by = -1, bd = 1e9;
        for (let m = m0 - 3; m <= m0 + 3; m++) for (let k = k0 - 3; k <= k0 + 3; k++) { const lx = T.x + k * PITCH + 2, ly = T.y + m * PITCH + 2; if (lx < 2 || ly < 2 || lx >= N - 2 || ly >= N - 2 || water[I(lx, ly)]) continue;
          if (T.sites.some(u => u !== q && u.upon !== q.id && u.x === lx && u.y === ly)) continue; const d = Math.hypot(lx - x, ly - y); if (d < bd) { bd = d; bx = lx; by = ly; } }
        if (bx < 0 || (bx === q.x && by === q.y)) return 'back';
        for (let j = 0; j < N * N; j++) if (owner[j] === q.id) owner[j] = 0;
        for (const u of T.sites) if (u.upon === q.id) { u.x = bx; u.y = by; }
        q.x = bx; q.y = by; const common = !BUILDINGS[q.kind] || !BUILDINGS[q.kind].room;
        for (let ny = -1; ny <= 1; ny++) for (let nx = -1; nx <= 1; nx++) { const j = I(bx + nx, by + ny); if (water[j]) continue; field[j] = 0; if (!common && !owner[j]) owner[j] = q.id; if (tree[j] > 0.1 && !nx && !ny) { dropPile(bx, by, 'wood', tree[j] * WOOD_PER_STAND); tree[j] = 0; } }
        hsArr = null; S.stat.handMoved = (S.stat.handMoved || 0) + 1;
        return 'site';
      }
      return '';
    },
    // test levers
    ruin(kind) { for (const q of S.tribe.sites) if (q.kind === kind) { q.stage = 0; q.wood = 0; q.stone = 0; } },   /* scenario lever: the store burns down */
    cull(sp, frac) { for (const a of S.agents) if (a.alive && a.sp === sp && rnd() < frac) die(a, 'struck'); },
    feed(sp, amt) { for (const a of S.agents) if (a.alive && a.sp === sp) a.e = Math.min(1.2, a.e + amt); },
    give(amt) { addFood(S.tribe, 'store', 'grain', amt); },
    climate(f) { S.rainY = f; }, drought(f) { S.rainY = f; }, warm(deg) { S.warmOff = deg; },
    teach(skill) { S.tribe.skills[skill] = true; },
    // scenario levers: hold a kind at a number (no births or arrivals beyond it), ban a kind outright, fell every tree
    // within r tiles of a point, take away all bare stone
    hold(sp, n) { S.levers.hold[sp] = n; },
    ban(sp) { S.levers.banned[sp] = true; for (const a of S.agents) if (a.alive && a.sp === sp) die(a, 'struck'); },
    fell(x, y, r) { area(x, y, r, i => { tree[i] = 0; fruit[i] = 0; }); },
    noStone() { rock.fill(0); }
  };
  const stats = () => {
    let g = 0, t = 0, n = 0, sn = 0, so = 0, fl = 0;
    for (let i = 0; i < N * N; i++) if (!water[i]) {
      g += grass[i];
      t += tree[i];
      sn += snow[i];
      so += soil[i];
      fl += flood[i];
      n++;
    }
    return { grass: g / n, tree: t / n, snow: sn / n, soil: so / n, flood: fl / n, store: S.tribe.store, huts: S.tribe.huts, air: S.air, river: S.river };
  };
  // ---------------------------------------------------------------- save and load
  // The world is plain data: the land arrays, S, the random stream and the noises still in the air. Typed arrays travel as
  // base64, Maps as their entries, and a creature names its species row instead of holding it.
  const FIELDS = { cut, height, known, pit, water, fert, bank, soil, snow, heat, burn, flood, grass, tree, fruit, fish, warmSum, field, rock, tread, owner, crop, herb };
  const b64 = ta => {
    const u = new Uint8Array(ta.buffer, ta.byteOffset, ta.byteLength);
    let str = '';
    for (let i = 0; i < u.length; i += 0x8000) str += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(str);
  };
  const unb64 = (str, Type) => { const bin = atob(str), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Type(u.buffer); };
  const TYPES = { Float32Array, Uint8Array, Int32Array };
  function pack(key, v) {
    if (key === 'd' && v && this.sp && v === SP[this.sp]) return undefined;
    if (key === 'byId' && v instanceof Map) return undefined;   /* the same creatures as S.agents: rebuilt from them on restore */
    if (ArrayBuffer.isView(v)) return { __ta: v.constructor.name, b: b64(v) };
    if (v instanceof Map) return { __map: [...v.entries()] };
    return v;
  }
  function unpack(key, v) {
    if (v && typeof v === 'object' && v.__ta) return unb64(v.b, TYPES[v.__ta]);
    if (v && typeof v === 'object' && v.__map) return new Map(v.__map);
    return v;
  }
  function save() {
    const o = {}; for (const k in opt) if (k !== 'species' && typeof opt[k] !== 'function') o[k] = opt[k];
    return JSON.stringify({ v: 1, seed, opt: o, N, rs, din, heardNow, fields: FIELDS, S }, pack);
  }
  function restore(json) {
    const o = typeof json === 'string' ? JSON.parse(json, unpack) : json;
    if (o.N !== N) throw new Error('save is for a ' + o.N + ' map, this world is ' + N);
    for (const k in FIELDS) if (o.fields[k]) FIELDS[k].set(o.fields[k]); findMasses();   /* ponds dug since the world began are part of the water now */
    rs = o.rs; din = o.din; heardNow = o.heardNow;
    for (const k of Object.keys(S)) delete S[k];
    Object.assign(S, o.S); S.din = heardNow; if (S.cal === undefined) S.cal = S.t;
    /* the bands: the one being watched is S.tribe again, and what they share (ways, bridges) is one thing again, not a copy each */
    if (!S.tribes || !S.tribes.length) { S.tribes = [S.tribe]; S.tribe.band = 0; } else { S.tribe = S.tribes[Math.min(S.tribes.length - 1, S.watch || 0)]; for (const B of S.tribes) { B.road = S.tribes[0].road; B.bridged = S.tribes[0].bridged; B.fordUse = S.tribes[0].fordUse; } }
    /* a save from an older version lacks the settlement fields added since: they take a fresh settlement's defaults */
    { const fresh = newSettlement(S.tribe.x, S.tribe.y); for (const k in fresh) if (!(k in S.tribe)) S.tribe[k] = fresh[k]; for (const k in fresh.need) if (!(k in S.tribe.need)) S.tribe.need[k] = 0;
      if (!S.piles) S.piles = []; if (!S.stumps) S.stumps = [];
      for (const a of S.agents) if (SP[a.sp] && SP[a.sp].people && !a.likes) { a.likes = [LIKE_KEYS[a.id % LIKE_KEYS.length]]; a.joy = 0.5; }   /* people from an older save love something too */
      if (!S.stat) S.stat = {}; for (const k of ['wishes', 'ponds', 'newTrips', 'newN', 'reTrips', 'reN', 'pitD', 'pitN', 'lotsRefused', 'fireMeals', 'starveD', 'starveRef', 'starveN', 'forageD', 'forageN', 'timberD', 'timberN', 'stoneD', 'stoneN', 'fuelD', 'fuelN']) if (!(k in S.stat)) S.stat[k] = 0;
      for (const q of S.tribe.sites) { if (q.fuel === undefined) q.fuel = 0; if (q.lit === undefined) q.lit = -1; } }
    S.byId = new Map(); for (const a of S.agents) { a.d = SP[a.sp]; S.byId.set(a.id, a); }
    folkList = null; fieldList = null;
  }
  tick();
  return { S,
    N,
    TPY,
    CAL,
    YK,
    tick,
    G,
    newSettlement,
    save,
    restore,
    pit,
    known,
    height,
    cut,
    flowTo,
    accum,
    filled,
    mass,
    fords: () => fords,
    wayDist,
    around,
    route,
    trailOf: id => { const t = trails.get(id); if (!t) return null;
      if (t.toFill) { const [last, here, a] = t.toFill; t.toFill = null; const rt = route(last % N, (last / N) | 0, here % N, (here / N) | 0, a, 160); for (const j of rt.tiles) t.push(j); if (t[t.length - 1] !== here) t.push(here); }
      return t; },
    stats,
    tread,
    PITCH,
    onWay,
    hear,
    owner,
    crop,
    allFood,
    TECHS,
    IDEAS,
    IDEA_VIA,
    KNACKS,
    WORKS,
    ideas: () => Object.keys(IDEAS).concat(Object.keys(KNACKS).filter(k => !IDEAS[k] && (opt.kit === 'none' || KNACKS[k].late))).map(k => { const d = IDEAS[k] || RECIPES.find(r => r.k === k && (r.can ? r.can(S.tribe) : true)) || RECIPES.find(r => r.k === k); return { k,
      need: d.need,
      at: d.at,
      known: !!S.tribe.skills[k],
      can: !S.tribe.skills[k] && !BEYOND[k] && !!d.can(S.tribe) }; }).filter(q => !BEYOND[q.k]),
    ledger,
    RECIPES, HAVES, HAVE_GROUP, NEED_WORD, opt,
    /* for the checks that the view and the simulation agree (EdenGame.audit, tests/helping.js): the kinds of ask, and every answer the hand's touch and setting-down can give */
    PLEA_KINDS: PLEA_ORDER.map(k => ({ k, want: PLEAS[k].want })), LADDER,
    TEND_KINDS: ['milk', 'dry', 'thin', 'shoo', 'doused', 'fire', 'site', 'cleared', 'wants', 'build', 'stage', 'raised', 'green', 'bare', 'reap', 'pick'],
    DROP_KINDS: ['out', 'fire', 'water', 'doused', 'wet', 'store', 'spark', 'ground', 'tree', 'logs', 'site', 'back', 'laid', 'stage', 'raised', 'beside', 'bridged', 'rebuild', 'larder', 'hearth'],
    combos: () => inBand(S.tribes[S.watch || 0] || S.tribe, combos),
    HERBS,
    /* where the player is looking (tile and radius): beasts there are stepped every time, however far from a fire */
    tickSlice,
    /* which band the player is looking at: its panel, its news, and S.tribe between steps */
    watch(k) { k = Math.max(0, Math.min(S.tribes.length - 1, k | 0)); S.watch = k; if (sliceK === 0) { S.tribe = S.tribes[k]; folkList = null; fieldList = null; countWatched(); } return S.tribes[k]; },
    setFocus(x, y, r) { S.focus = { x: x | 0, y: y | 0, r: r | 0 }; },
    /* what a person wants most just now, read from their state (for the sign over their head): nothing is decided here */
    wantOf: a => !a || !a.alive ? '' : a.mood === 'afraid' ? 'afraid' : a.illT !== undefined && S.tickNo - a.illT < (DAY || 1) * 2 ? 'ill' : a.e < 0.35 ? 'hungry' : a.mood === 'cold' ? 'cold' : a.mood === 'hot' ? 'hot' : a.grief > 0.3 ? 'grief' : '',
    describe,
    craftOf,
    households,
    rock,
    land: landKind,
    LANDS,
    DWELL,
    BUILDINGS,
    kin: (a, b) => kin(a, b),
    JOB_PLACE,
    workplaces: () => workplaces(),
    GOODS,
    mixOf: (o, f) => mixOf(o, f),
    SPECIES: SP,
    SKILLS,
    tempAt,
    sunHeight,
    daysLengthen,
    warmSum,
    fert,
    cells,
    moveTo(a, x, y) {
      const p = free(x, y);
      a.x = p[0];
      a.y = p[1];
    }, grass, tree, water, fruit, fish, flood, field, soil, snow, heat, burn, bank, herb, add, bodyOf, canTake };
}
// a saved world: made afresh from its seed and options, then every piece of its state is put back
function load(json) { const o = typeof json === 'string' ? JSON.parse(json) : json; const W = create(o.seed, o.opt); W.restore(typeof json === 'string' ? json : JSON.stringify(o)); return W; }
root.Eden = { create, load, SPECIES, SKILLS, TECHS, JOBS };
})(typeof window !== 'undefined' ? window : globalThis);
