// Eden sprites: art made outside the game (see art/), loaded from assets/sprites and swapped in for the
// hand-placed pixel maps. Anything not covered here keeps its built-in look, so the game runs with or without them.
// To add art: export it with art/scripts/export_game.py, then map it to a look or a prop in apply() below.
(function (root) {
const S = { ready: false, img: {}, meta: {} };

S.load = async function (base) {
  const emb = root.EDEN_EMBED;                                        // a single-file build carries the sprites inside it
  const meta = emb ? emb.meta : await (await fetch(base + 'manifest.json')).json();
  await Promise.all(Object.keys(meta).map(k => new Promise((ok, fail) => {
    const im = new Image(); im.onload = () => { S.img[k] = im; ok(); }; im.onerror = () => fail(new Error('missing ' + meta[k].file)); im.src = emb ? emb.img[k] : base + meta[k].file;
  })));
  S.meta = meta; S.ready = true;
};

S.apply = function (A, h) {
  const mk = h.mk, flip = h.flip, shrink = h.shrink, trimRows = h.trimRows || (c => c);
  // one strip -> a list of frame canvases
  const frames = key => { const m = S.meta[key], out = []; for (let f = 0; f < m.frames; f++) { const c = mk(m.w, m.h); c.getContext('2d').drawImage(S.img[key], f * m.w, 0, m.w, m.h, 0, 0, m.w, m.h); out.push(c); } return out; };
  const one = key => frames(key)[0];
  // Sizes. The sheets were drawn to fill their canvas, not to a common scale, so each is brought to Eden's proportions here
  // (a grown person stands about 36 px): deer about 34 px long, a house about 100 px tall. Art drawn at the right size needs 1.
  const SCALE = { deer: 0.74, doe: 0.74, fawn: 0.74, cottage: 1.4, cow: 0.8, bull: 0.82, calf: 0.8, wolf: 0.82, pup: 0.8, rabbit: 0.78, kit: 0.76 };
  const sized = (c, f) => { if (f === 1) return c; if (f < 1) return shrink(c, f); const o = mk(Math.round(c.width * f), Math.round(c.height * f)), x = o.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, o.width, o.height); return o; };
  // a recoloured copy: fn(r, g, b, x, y, alphaAt) returns [r, g, b] or null to leave the pixel alone
  const recolour = (src, fn) => {
    const c = mk(src.width, src.height), x = c.getContext('2d'); x.drawImage(src, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height), p = d.data, w = c.width, al = (xx, yy) => xx < 0 || yy < 0 || xx >= w || yy >= c.height ? 0 : p[(yy * w + xx) * 4 + 3];
    const out = new Uint8ClampedArray(p);
    for (let yy = 0; yy < c.height; yy++) for (let xx = 0; xx < w; xx++) { const i = (yy * w + xx) * 4; if (!p[i + 3]) continue; const v = fn(p[i], p[i + 1], p[i + 2], xx, yy, al); if (v) { out[i] = v[0]; out[i + 1] = v[1]; out[i + 2] = v[2]; } }
    d.data.set(out); x.putImageData(d, 0, 0); return c;
  };
  const hash = (a, b) => { let n = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const dark = (r, g, b) => r + g + b < 150;                       // outline pixels are left alone
  const cl = v => Math.max(0, Math.min(255, Math.round(v)));

  // ---------------------------------------------------------------- animals: 8-frame walk, grazing/feeding, lying + coat & sex variants
  const animal = name => {
    const get = k => frames(name + '_' + k).map(c => sized(c, SCALE[name] || 1)), walk = get('walk'), graze = get('graze'), lie = get('lie'), last = lie[lie.length - 1];
    const head = graze.slice(-2);                                   // the two head-down frames
    return { r: walk, l: walk.map(flip), w: walk[0].width, h: walk[0].height, lie: { r: last, l: flip(last) }, graze: { r: head, l: head.map(flip) } };
  };
  const varyAnimal = (base, fn) => {
    const walk = base.r.map(c => recolour(c, fn)), head = base.graze.r.map(c => recolour(c, fn)), lie = recolour(base.lie.r, fn);
    return { r: walk, l: walk.map(flip), w: base.w, h: base.h, lie: { r: lie, l: flip(lie) }, graze: { r: head, l: head.map(flip) } };
  };

  /* deer: stags (antlered) and does (antlerless) in red-brown, fallow golden-dappled, and dark woodland coats; fawns in three tones */
  const deerStag = animal('deer'), deerDoe = S.meta.doe_walk ? animal('doe') : deerStag, fawnBase = animal('fawn');
  const deerFallow = (r, g, b, x, y) => {
    if (dark(r, g, b)) return null;
    if (r > g + 12 && g > b + 6 && r < 200) {
      if (y > 10 && y < 24 && x > 4 && x < 24 && hash(x >> 1, y >> 1) < 0.14 && (x & 1) === 0 && (y & 1) === 0) return [236, 214, 162];
      return [cl(r * 1.24 + 10), cl(g * 1.32 + 6), cl(b * 1.06)];
    }
    return null;
  };
  const deerDark = (r, g, b) => dark(r, g, b) ? null : r > g + 10 && g > b + 4 && r < 200 ? [cl(r * 0.72), cl(g * 0.70), cl(b * 0.74)] : null;
  const fawnGold = (r, g, b) => dark(r, g, b) ? null : r > g + 18 && g > b + 12 ? [cl(r * 1.08 + 10), cl(g * 1.22 + 12), cl(b * 1.28 + 8)] : null;
  const fawnDark = (r, g, b) => dark(r, g, b) ? null : r > g + 18 && g > b + 12 ? [cl(r * 0.76), cl(g * 0.74), cl(b * 0.78)] : null;
  A.look.deer = {
    grown: [deerStag, deerDoe, varyAnimal(deerDoe, deerFallow), varyAnimal(deerStag, deerFallow), varyAnimal(deerDoe, deerDark), varyAnimal(deerStag, deerDark)],
    young: [fawnBase, varyAnimal(fawnBase, fawnGold), varyAnimal(fawnBase, fawnDark)]
  };

  /* cattle: cows and horned bulls/oxen in red-pied, black-pied, dun/honey, and dark aurochs coats; matching calves */
  if (S.meta.cow_walk) {
    const cowBase = animal('cow'), bullBase = S.meta.bull_walk ? animal('bull') : cowBase, calfBase = animal('calf');
    const isCowBrown = (r, g, b) => !dark(r, g, b) && r > g + 18 && g < 120 && b < 115;
    const isCowWhite = (r, g, b) => !dark(r, g, b) && r > 170 && g > 165 && b > 165 && Math.abs(r - b) < 28;
    const cowBlackPied = (r, g, b) => isCowBrown(r, g, b) ? [cl(r * 0.36 + 10), cl(g * 0.56 + 18), cl(b * 0.64 + 22)] : null;
    const cowHoney = (r, g, b) => isCowBrown(r, g, b) ? [cl(r * 1.48 + 14), cl(g * 1.9 + 18), cl(b * 1.32 + 14)] : isCowWhite(r, g, b) ? [cl(r * 0.90), cl(g * 0.78), cl(b * 0.56)] : null;
    const cowAurochs = (r, g, b, x, y) => isCowBrown(r, g, b) ? [cl(r * 0.58 + 6), cl(g * 0.62 + 8), cl(b * 0.62 + 8)] : isCowWhite(r, g, b) ? (y < 14 && x > 6 && x < 34 ? [cl(r * 0.52), cl(g * 0.42), cl(b * 0.34)] : [cl(r * 0.36), cl(g * 0.28), cl(b * 0.24)]) : null;
    const cowDarkBrown = (r, g, b) => isCowBrown(r, g, b) ? [cl(r * 0.80), cl(g * 0.74), cl(b * 0.70)] : isCowWhite(r, g, b) ? [cl(r * 0.50), cl(g * 0.36), cl(b * 0.28)] : null;
    A.look.cow = {
      grown: [cowBase, varyAnimal(cowBase, cowBlackPied), varyAnimal(cowBase, cowHoney), varyAnimal(bullBase, cowAurochs), varyAnimal(cowBase, cowDarkBrown), bullBase],
      young: [calfBase, varyAnimal(calfBase, cowBlackPied), varyAnimal(calfBase, cowHoney), varyAnimal(calfBase, cowDarkBrown)]
    };
  }

  /* wolves: timber grey, tawny forest, melanistic black, and pale tundra coats; matching pups */
  if (S.meta.wolf_walk) {
    const wolfBase = animal('wolf'), pupBase = S.meta.pup_walk ? animal('pup') : wolfBase;
    const isWolfEye = (r, g, b) => r > 200 && g > 150 && b < 110;
    const isWolfEar = (r, g, b) => r > 170 && g > 140 && g < 180 && b > 130 && r - b > 24;
    const wolfTawny = (r, g, b) => (dark(r, g, b) || isWolfEye(r, g, b) || isWolfEar(r, g, b)) ? null : [cl(r * 1.14 + 6), cl(g * 0.96), cl(b * 0.74)];
    const wolfBlack = (r, g, b) => {
      if (dark(r, g, b) || isWolfEye(r, g, b) || isWolfEar(r, g, b)) return null;
      const lum = (r + g + b) / 3;
      if (lum > 180) return [cl(r * 0.62), cl(g * 0.62), cl(b * 0.66)];
      return [cl(r * 0.50 + 6), cl(g * 0.50 + 6), cl(b * 0.54 + 8)];
    };
    const wolfPale = (r, g, b) => (dark(r, g, b) || isWolfEye(r, g, b) || isWolfEar(r, g, b)) ? null : [cl(r * 1.13 + 16), cl(g * 1.12 + 14), cl(b * 1.08 + 10)];
    A.look.wolf = {
      grown: [wolfBase, varyAnimal(wolfBase, wolfTawny), varyAnimal(wolfBase, wolfBlack), varyAnimal(wolfBase, wolfPale)],
      young: [pupBase, varyAnimal(pupBase, wolfTawny), varyAnimal(pupBase, wolfBlack)]
    };
  }

  /* rabbits: cottontail brown, wild chestnut hare, ash grey, snow cream, and dark Dutch; matching kits */
  if (S.meta.rabbit_walk) {
    const rabBase = animal('rabbit'), kitBase = S.meta.kit_walk ? animal('kit') : rabBase;
    const isRabKeep = (r, g, b) => dark(r, g, b) || (r > 230 && g > 225 && b > 215) || (r > 175 && r - g > 30 && b > 100);   /* keep outline, cotton tail, pink inner ear & nose */
    const rabRusset = (r, g, b) => isRabKeep(r, g, b) ? null : [cl(r * 1.10 + 4), cl(g * 0.84), cl(b * 0.72)];
    const rabGrey = (r, g, b) => { if (isRabKeep(r, g, b)) return null; const l = r * 0.3 + g * 0.55 + b * 0.15; return [cl(l * 1.02), cl(l * 1.02), cl(l * 1.05)]; };
    const rabCream = (r, g, b) => isRabKeep(r, g, b) ? null : [cl(Math.min(242, r * 1.22 + 54)), cl(Math.min(238, g * 1.32 + 58)), cl(Math.min(228, b * 1.48 + 64))];
    const rabDark = (r, g, b) => {
      if (isRabKeep(r, g, b)) return null;
      if (r > 205 && g > 190 && b > 165) return [236, 228, 212];   /* bright cream belly & cheek on dark Dutch rabbit */
      return [cl(r * 0.62), cl(g * 0.60), cl(b * 0.62)];
    };
    A.look.rabbit = {
      grown: [rabBase, varyAnimal(rabBase, rabRusset), varyAnimal(rabBase, rabGrey), varyAnimal(rabBase, rabCream), varyAnimal(rabBase, rabDark)],
      young: [kitBase, varyAnimal(kitBase, rabRusset), varyAnimal(kitBase, rabGrey), varyAnimal(kitBase, rabCream)]
    };
  }

  // ---------------------------------------------------------------- the leaf tree, one drawing in every state the valley can put it in
  const green = one('tree_green'), autumn = one('tree_gold'), winter = one('tree_bare_snow'), blossom = one('tree_blossom');
  const leafy = (r, g, b) => g > r && g > b;
  const dots = (src, col, hi, every) => recolour(src, (r, g, b, x, y) => {
    if (dark(r, g, b) || y > src.height * 0.62) return null;
    const cx = (x / 3) | 0, cy = (y / 3) | 0; if (hash(cx, cy) > every) return null;
    return (x % 3 === 0 && y % 3 === 0) ? hi : (x % 3 < 2 && y % 3 < 2) ? col : null;
  });
  const snowCap = src => recolour(src, (r, g, b, x, y, al) => {
    if (y > src.height * 0.6) return null;
    const open = !al(x, y - 2) || !al(x, y - 5), lit = hash(x >> 1, y >> 1) < 0.28 && y < src.height * 0.4;
    return dark(r, g, b) ? null : open ? [246, 249, 252] : lit ? [227, 235, 245] : null;
  });
  const states = {
    green,
    fruit: dots(green, [200, 58, 44], [238, 120, 90], 0.07),
    dry: recolour(green, (r, g, b) => leafy(r, g, b) ? [Math.min(255, r * 1.35 + 42), g * 1.02 + 6, b * 0.7] : null),
    gold: recolour(autumn, (r, g, b) => r > g && g > b && !dark(r, g, b) ? [Math.min(255, r * 1.03 + 6), Math.min(255, g * 1.32 + 26), b * 1.1] : null),
    red: autumn,
    snow: snowCap(green),
    bareSnow: winter,
    bare: recolour(winter, (r, g, b, x, y) => Math.min(r, g, b) > 150 ? (hash(x, y) < 0.5 ? [112, 80, 58] : [94, 66, 48]) : null),
    blossom
  };
  /* the new look (the look test, 2026-11-28): the leaves a deeper, quieter green, each leaf pixel mapped by its lightness onto one muted
     ramp; autumn a little duller; in flower, a scatter of pale blossom over the green crown rather than a pink ball */
  if (root.EDEN_LOOK === 'new') {
    const RAMP_LEAF = [[28, 44, 26], [42, 62, 36], [58, 82, 46], [80, 104, 58], [108, 128, 74]];
    const calm = recolour(green, (r, g, b) => { if (!leafy(r, g, b) || r + g + b < 40) return null; const l = Math.min(1, Math.max(0, (r * 0.299 + g * 0.587 + b * 0.114 - 30) / 108)) * 4, j = Math.min(3, l | 0), f = l - j; return [0, 1, 2].map(k => RAMP_LEAF[j][k] + (RAMP_LEAF[j + 1][k] - RAMP_LEAF[j][k]) * f); });
    const dull = (src, sat, val) => recolour(src, (r, g, b) => { if (r + g + b < 60) return null; const l = r * 0.299 + g * 0.587 + b * 0.114; return [(l + (r - l) * sat) * val, (l + (g - l) * sat) * val, (l + (b - l) * sat) * val]; });
    Object.assign(states, { green: calm, fruit: dots(calm, [178, 64, 48], [214, 118, 90], 0.07), dry: recolour(calm, (r, g, b) => leafy(r, g, b) ? [r * 1.25 + 30, g * 1.05 + 10, b * 0.8] : null),
      snow: snowCap(calm), gold: dull(states.gold, 0.72, 0.86), red: dull(autumn, 0.75, 0.85) });
    /* the blossom: where the flowering drawing is lightest, pale flowers on the green crown; elsewhere the leaves */
    const bd = blossom.getContext('2d').getImageData(0, 0, blossom.width, blossom.height).data, bw = blossom.width, bh = blossom.height;
    states.blossom = recolour(calm, (r, g, b, x, y) => { if (!leafy(r, g, b) || x >= bw || y >= bh) return null; const i = (y * bw + x) * 4, l = bd[i] + bd[i + 1] + bd[i + 2]; if (!bd[i + 3] || bd[i] < bd[i + 1] + 20) return null;
      if (hash(x, y) > (l > 640 ? 0.72 : l > 560 ? 0.32 : 0)) return null; const f = 0.74 + Math.min(1, Math.max(0, ((r + g + b) / 3 - 36) / 70)) * 0.3; return [234 * f, 218 * f, 220 * f]; });
  }
  states.goldFruit = dots(states.gold, [200, 58, 44], [238, 120, 90], 0.06);
  states.burnt = recolour(states.bare, (r, g, b) => { const l = (r + g + b) / 3 * 0.42; return [l + 8, l + 4, l + 4]; });
  A.trees = [0, 1, 2, 3].map(v => {
    const big = {}, small = {};
    for (const k in states) { let c = states[k]; if (v % 2) c = flip(c); if (v >= 2) c = shrink(c, 0.86); big[k] = c; small[k] = shrink(c, 0.55); }
    return { big, small };
  });

  // ---------------------------------------------------------------- people: three drawings, mixed into as many people as the valley holds
  // The sheets are drawn in key colours: red top, blue legs, brown hair, tan skin. Each person is made by swapping those four
  // for their own (skin and hair inherited from their parents, clothes their own), keeping the drawing's light and shade.
  // 2 bodies x 5 skins x 6 hairs x 10 tops x 6 legs = 3,600 different grown people from one man and one woman.
  if (S.meta.man_walk && S.meta.woman_walk && S.meta.child_walk) {
    const SKIN = [[238, 200, 164], [218, 172, 132], [190, 140, 102], [154, 108, 78], [116, 80, 60]];
    const HAIR = [[58, 42, 36], [96, 64, 42], [146, 96, 50], [200, 166, 90], [156, 66, 42], [34, 32, 38]], GREY = [184, 184, 178];
    const TOP = [[172, 62, 52], [198, 152, 72], [72, 104, 152], [98, 130, 76], [204, 192, 164], [124, 88, 62], [122, 72, 112], [72, 132, 126], [178, 98, 58], [132, 132, 130]];
    const LEGS = [[88, 74, 62], [62, 78, 112], [112, 102, 86], [72, 92, 72], [142, 122, 92], [54, 54, 62]];
    const hsv = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, mx ? d / mx : 0, mx / 255]; };
    // which part of the drawing a pixel belongs to, from its key colour (and, for hair against boots, how high up it sits)
    const part = (r, g, b, y, top, headRows) => {
      const [h, sat, v] = hsv(r, g, b); if (v < 0.16) return 0;                       // outline, belt, pupils
      if ((h < 14 || h > 338) && sat > 0.5) return 'top';
      if (h > 185 && h < 255 && sat > 0.35) return 'legs';
      if (h >= 8 && h < 45 && sat > 0.18 && sat < 0.7 && v > 0.52) return 'skin';
      if (h < 50 && v <= 0.52 && sat > 0.15 && y - top < headRows) return 'hair';
      return 0;
    };
    const REF = { top: 0.72, legs: 0.74, skin: 0.8, hair: 0.3 };                          // the brightness each key colour was drawn at
    const dress = (src, cols, headRows, beard) => {
      const c = mk(src.width, src.height), x = c.getContext('2d'); x.drawImage(src, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height), p = d.data; let top = 0;
      search: for (let yy = 0; yy < c.height; yy++) for (let xx = 0; xx < c.width; xx++) if (p[(yy * c.width + xx) * 4 + 3]) { top = yy; break search; }
      for (let yy = 0; yy < c.height; yy++) for (let xx = 0; xx < c.width; xx++) {
        const i = (yy * c.width + xx) * 4; if (!p[i + 3]) continue; let k = part(p[i], p[i + 1], p[i + 2], yy, top, headRows); if (!k) continue;
        /* a beard: the skin of the lower face takes the colour of the hair (short: the jaw; full: from under the nose) */
        if (beard && k === 'skin' && yy - top < headRows && yy - top >= headRows * (beard > 1 ? 0.7 : 0.8)) { const t = cols.hair, f0 = Math.max(0.75, Math.min(1.2, Math.max(p[i], p[i + 1], p[i + 2]) / 255 / REF.skin)); p[i] = Math.min(255, t[0] * f0); p[i + 1] = Math.min(255, t[1] * f0); p[i + 2] = Math.min(255, t[2] * f0); continue; }
        const f = Math.max(0.5, Math.min(1.35, Math.max(p[i], p[i + 1], p[i + 2]) / 255 / REF[k])), t = cols[k];
        p[i] = Math.min(255, t[0] * f); p[i + 1] = Math.min(255, t[1] * f * (f < 1 ? 0.97 : 1)); p[i + 2] = Math.min(255, t[2] * f * (f < 1 ? 1.06 : 0.98));   // shadows lean cool, lights warm
      }
      x.putImageData(d, 0, 0); return c;
    };
    const rot = c => { const o = mk(c.height, c.width), g = o.getContext('2d'); g.translate(c.height, 0); g.rotate(Math.PI / 2); g.drawImage(c, 0, 0); return trimRows(o); };   /* a body laid down lies on the ground, not on the empty margin it stood in */
    const BODY = {}; for (const n of ['man', 'woman', 'child']) BODY[n] = { walk: frames(n + '_walk'), up: frames(n + '_up'), sit: frames(n + '_sit'), head: Math.round(S.meta[n + '_walk'].h * (n === 'woman' ? 0.5 : 0.36)) };
    const made = new Map(), built = A.look.human;
    built.make = (a, stage) => {
      const L = a.looks || { skin: a.id % 5, hair: a.id % 6, top: a.id % 10, legs: a.id % 6 }, body = stage === 'young' || stage === 'tot' ? 'child' : a.fem ? 'woman' : 'man';
      const grownUp = stage === 'grown' || stage === 'old', tall = grownUp && L.tall !== undefined ? L.tall : 1, build = grownUp && L.build !== undefined ? L.build : 1, beard = grownUp && !a.fem && L.beard ? L.beard : 0;
      const key = body + stage + L.skin + '.' + L.hair + '.' + L.top + '.' + L.legs + '.' + tall + build + beard; let v = made.get(key); if (v) return v;
      const B = BODY[body], cols = { skin: SKIN[L.skin % SKIN.length], hair: stage === 'old' ? GREY : HAIR[L.hair % HAIR.length], top: TOP[L.top % TOP.length], legs: LEGS[L.legs % LEGS.length] };
      /* height and build: the figure a little shorter or taller, slighter or broader */
      const size = stage === 'tot' ? 0.78 : [0.93, 1, 1.07][tall], wide = [0.9, 1, 1.12][build];
      const girth = c => { if (wide === 1) return c; const o = mk(Math.max(2, Math.round(c.width * wide)), c.height), g = o.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, o.width, o.height); return o; };
      const mkf = c => girth(sized(dress(c, cols, B.head, beard), size)), both = c => ({ r: c, l: flip(c) });
      const walk = B.walk.map(mkf), up = mkf(B.up[B.up.length - 1]), upB = mkf(B.up[B.up.length - 2]), sit = mkf(B.sit[B.sit.length - 1]);
      v = { r: walk, l: walk.map(flip), w: walk[0].width, h: walk[0].height, up: both(up), upB: both(upB), sit: both(sit), lie: both(rot(walk[0])) };
      made.set(key, v); return v;
    };
  }

  // ---------------------------------------------------------------- the home: a timber cottage, with a snowed-over roof for winter
  const cottage = sized(one('cottage'), SCALE.cottage);
  A.house = cottage;
  A.houseSnow = recolour(cottage, (r, g, b, x, y) => b > r + 8 && g > r && !dark(r, g, b) ? (y % 4 === 3 ? [205, 218, 234] : hash(x >> 1, y) < 0.85 ? [246, 249, 252] : [227, 235, 245]) : null);
  /* the cottage's side window, lit at night: the panes of cottage.png (about x 76-85%, y 58-71% of the sprite) turned warm */
  const panes = src => recolour(src, (r, g, b, x, y) => { const s = r + g + b; return x >= src.width * 0.76 && x < src.width * 0.853 && y >= src.height * 0.58 && y < src.height * 0.71 && s >= 150 && s < 260 ? (y % 3 ? [255, 214, 120] : [255, 238, 170]) : null; });
  A.houseLit = panes(cottage); A.houseSnowLit = panes(A.houseSnow);
  /* houses of several kinds from the one cottage, picked by the house's id in the view (both classic and new look).
     The roof is the cottage's blue-green and the dark shingle lines touching it; the walls are its tan planks. */
  {
    const cw = cottage.width, chh = cottage.height, cpx = cottage.getContext('2d').getImageData(0, 0, cw, chh).data;
    const teal = (r, g, b) => b > r + 8 && g > r && !dark(r, g, b);
    const tealAt = (x, y) => { if (x < 0 || y < 0 || x >= cw || y >= chh) return false; const i = (y * cw + x) * 4; return cpx[i + 3] > 0 && teal(cpx[i], cpx[i + 1], cpx[i + 2]); };
    const line = (r, g, b) => Math.abs(r - 89) < 14 && Math.abs(g - 57) < 14 && Math.abs(b - 76) < 14;
    const ROOF = {
      thatch: { main: [184, 148, 84], line: [118, 88, 50], grain: 1 },
      slate: { main: [104, 108, 114], line: [60, 62, 70], grain: 0 },
      tile: { main: [154, 82, 60], line: [96, 48, 40], grain: 0 },
      /* roofs of the Wood Age: old dark thatch, reed and bark */
      oldthatch: { main: [146, 118, 74], line: [96, 72, 44], grain: 1 },
      reed: { main: [150, 140, 104], line: [98, 90, 64], grain: 1 },
      bark: { main: [112, 82, 58], line: [72, 52, 36], grain: 1 }
    };
    const roofOf = (R, r, g, b, x, y) => {
      if (teal(r, g, b)) { const f = Math.min(1.4, (r + g + b) / 370); const n = R.grain ? (hash(x, y >> 1) < 0.3 ? 0.9 : hash(x + 7, y) < 0.15 ? 1.1 : 1) : 1; return [Math.min(255, R.main[0] * f * n), Math.min(255, R.main[1] * f * n), Math.min(255, R.main[2] * f * n)]; }
      if (line(r, g, b) && (tealAt(x - 1, y) || tealAt(x + 1, y) || tealAt(x, y - 1) || tealAt(x, y + 1))) return R.line;
      return null;
    };
    const WHITE = { '169,133,93': [230, 224, 208], '154,105,79': [208, 200, 182], '222,191,133': [244, 240, 228], '208,154,109': [226, 218, 200], '141,83,58': [104, 70, 50], '89,14,38': [124, 108, 92], '117,41,55': [164, 152, 134], '147,51,50': [176, 164, 146] };
    const wallOf = (white, r, g, b) => white ? (WHITE[r + ',' + g + ',' + b] || null) : null;
    /* no whitewash and no slate or tile: on the log cottage they made a medieval house of it; the roofs vary as the age had them */
    const kinds = [[null, false], ['thatch', false], ['oldthatch', false], ['reed', false], ['bark', false]];
    A.houseVar = kinds.map(([rk, white]) => {
      if (!rk && !white) return { img: cottage, snow: A.houseSnow, lit: A.houseLit, snowLit: A.houseSnowLit };
      const R = ROOF[rk];
      const img = recolour(cottage, (r, g, b, x, y) => (R && roofOf(R, r, g, b, x, y)) || wallOf(white, r, g, b));
      /* snow lies where the roof is, as on the classic house */
      const snow = recolour(img, (r, g, b, x, y) => tealAt(x, y) ? (y % 4 === 3 ? [205, 218, 234] : hash(x >> 1, y) < 0.85 ? [246, 249, 252] : [227, 235, 245]) : null);
      return { img, snow, lit: panes(img), snowLit: panes(snow) };
    });
  }

  // ---------------------------------------------------------------- the rest of the village, where a drawing exists
  // snow lies on whatever faces the sky: the top few pixels of every column
  const snowOn = src => recolour(src, (r, g, b, x, y, al) => { if (dark(r, g, b)) return null; let open = false; for (let k = 1; k <= 4; k++) if (!al(x, y - k)) { open = true; break; } return open && y < src.height * 0.7 ? (hash(x >> 1, y) < 0.85 ? [246, 249, 252] : [221, 230, 241]) : null; });
  if (S.meta.tent) { A.tent = one('tent'); A.tentSnow = snowOn(A.tent); }
  if (S.meta.hut) { A.hut = one('hut'); A.hutSnow = snowOn(A.hut); A.hutLake = A.hutLakeSnow = null; }
  if (S.meta.well) { A.well = one('well'); A.wellSnow = snowOn(A.well); }
  const newLook = root.EDEN_LOOK === 'new';
  const reTealRoof = (src, R) => recolour(src, (r, g, b) => {
    if (b > r + 6 && g >= r) {
      const f = Math.min(1.35, (r + g + b) / 375);
      return [cl(R.main[0] * f), cl(R.main[1] * f), cl(R.main[2] * f)];
    }
    return null;
  });
  if (S.meta.lakehouse) { const lh = one('lakehouse'); A.houseLake = newLook ? reTealRoof(lh, { main: [108, 112, 118] }) : lh; A.houseLakeSnow = snowOn(A.houseLake); }

  /* Additional Wood Age dwelling architectures (longhouse, pit house, A-frame lodge) appended to A.houseVar & exposed as A.houseArch */
  const litWin = src => recolour(src, (r, g, b, x, y) => (Math.abs(r - 70) < 10 && Math.abs(g - 44) < 10 && Math.abs(b - 56) < 10) ? (y % 2 ? [255, 214, 120] : [255, 238, 170]) : null);
  if (A.houseLake) {
    A.houseLakeVar = [{ img: A.houseLake, snow: A.houseLakeSnow, lit: litWin(A.houseLake), snowLit: litWin(A.houseLakeSnow) }];
    if (S.meta.lakehouse_b) { const lb = one('lakehouse_b'), lbSn = snowOn(lb); A.houseLakeVar.push({ img: lb, snow: lbSn, lit: litWin(lb), snowLit: litWin(lbSn) }); }
  }
  A.houseArch = {};
  for (const [ak, sk] of [['longhouse', 'house_longhouse'], ['pithouse', 'house_pithouse'], ['aframe', 'house_aframe']]) if (S.meta[sk]) {
    const im = one(sk), sn = snowOn(im), entry = { img: im, snow: sn, lit: litWin(im), snowLit: litWin(sn) };
    A.houseArch[ak] = entry;   /* each is a roof of its own kind now (the lodge, the pit house, the longhouse), no longer one more look of a house */
  }

  /* Wood Age & Beyond-Wood isometric buildings: loaded at 1:1 native pixels (zero fractional mixels) */
  const NEW_ROOF = {
    hall: { main: [108, 112, 118] },
    tallyhouse: { main: [152, 88, 66] },
    church: { main: [108, 112, 118] },
    build_house_2: { main: [108, 112, 118] }
  };
  const ALL_BLDS = ['granary', 'storehouse', 'kiln', 'workshop', 'pen', 'healerhouse', 'tallyhouse', 'dairy', 'hall', 'shrine', 'smithy', 'masonsyard', 'limekiln', 'church'];
  for (const k of ALL_BLDS) if (S.meta[k]) {
    const raw = one(k);
    A[k] = newLook && NEW_ROOF[k] ? reTealRoof(raw, NEW_ROOF[k]) : raw;
    A[k + 'Snow'] = snowOn(A[k]);
  }
  if (A.church) { A.churchLit = litWin(A.church); A.churchSnowLit = litWin(A.churchSnow); }

  /* Dwelling variants for huts (timber-thatch, wattle-and-daub, cedar-shingle) and tents (three natural hide tones) */
  const tint = (src, m) => recolour(src, (r, g, b) => dark(r, g, b) ? null : [cl(r * m[0]), cl(g * m[1]), cl(b * m[2])]);
  if (S.meta.tent) {
    A.tentVar = [[1, 1, 1], [1.07, 0.99, 0.87], [0.90, 0.93, 0.96]].map(m => m[0] === 1 && m[1] === 1 ? { img: A.tent, snow: A.tentSnow } : { img: tint(A.tent, m), snow: tint(A.tentSnow, m) });
  }
  if (S.meta.hut) {
    const hv = [{ img: A.hut, snow: A.hutSnow }];
    for (const vk of ['hut_daub', 'hut_bark']) if (S.meta[vk]) { const im = one(vk); hv.push({ img: im, snow: snowOn(im) }); }
    A.hutVar = hv;
  }

  /* New causal Wood Age village structures (1:1 native pixels) */
  A.struct = {}; A.structSnow = {};
  for (const k of ['midden', 'smoke_rack', 'pier', 'watch_fire', 'log_yard']) if (S.meta[k]) {
    A.struct[k] = one(k); A.structSnow[k] = snowOn(A.struct[k]);
  }

  /* Multi-stage isometric construction phases (Phase 0 footings -> Phase 1 timber frame -> Phase 2 walls & half-roof) */
  A.build = {}; A.buildSnow = {};
  for (const arch of ['house', 'hut', 'tent', 'granary', 'round', 'pen']) {
    if (!S.meta['build_' + arch + '_0']) continue;
    A.build[arch] = [0, 1, 2].map(ph => {
      const k = 'build_' + arch + '_' + ph, im = one(k);
      return newLook && NEW_ROOF[k] ? reTealRoof(im, NEW_ROOF[k]) : im;
    });
    A.buildSnow[arch] = A.build[arch].map(snowOn);
  }

  /* Bigger-matrix invention & knack drawings (1:1 native pixels, keyed by sim.js KNACKS names + snow versions) */
  const KNACK_SRC = {
    cord: 'knack_cord', tar: 'knack_tar', nets: 'knack_nets', harpoons: 'knack_harpoons',
    bow: 'knack_bow', thrower: 'knack_thrower', harenets: 'knack_harenets', pits: 'knack_pits',
    store: 'knack_cache', smoke: 'knack_drying_rack', sickle: 'knack_sickle', quern: 'knack_quern',
    oven: 'knack_oven', clothes: 'knack_tanning', needle: 'knack_needle', capes: 'knack_capes',
    ferment: 'knack_ferment', flake: 'knack_flake', daub: 'knack_daub', gather: 'knack_gather'
  };
  A.knack = {}; A.knackSnow = {};
  for (const k in KNACK_SRC) if (S.meta[KNACK_SRC[k]]) {
    const im = one(KNACK_SRC[k]);
    A.knack[k] = im; A.knackSnow[k] = snowOn(im);
  }

  /* All village-life yard props & small assets are now crisp 1:1 native pixel art (zero fractional mixels) */
  A.prop = {};
  for (const k in S.meta) if (k.startsWith('prop_')) A.prop[k.slice(5)] = one(k);
  if (A.prop.burrow) { A.burrow = A.prop.burrow; A.burrowSnow = snowOn(A.burrow); }
  if (A.prop.den) { A.den = A.prop.den; A.denSnow = snowOn(A.den); }
  if (A.prop.grave) A.grave = A.prop.grave;
  if (A.prop.basket) A.basket = A.prop.basket;
  if (A.prop.woodpile_0 && A.prop.woodpile_1 && A.prop.woodpile_2) A.woodpile = [A.prop.woodpile_0, A.prop.woodpile_1, A.prop.woodpile_2];
  if (A.prop.log_seat) A.logSeat = A.prop.log_seat;
  if (A.prop.bench) A.bench = A.prop.bench;
  if (A.prop.bench_carved) A.benchCarved = A.prop.bench_carved;
  if (A.prop.peek) A.peek = A.prop.peek;

  /* Phase 5: bridges, palisade fences/gates, kitchen gardens, campfire/hearth/ash/bones, carried items & woodland mushrooms */
  if (S.meta.bridge_x) { A.bridgeX = one('bridge_x'); A.bridgeXSnow = snowOn(A.bridgeX); }
  if (S.meta.bridge_y) { A.bridgeY = one('bridge_y'); A.bridgeYSnow = snowOn(A.bridgeY); }
  if (S.meta.bridge_piles_x) A.bridgePilesX = one('bridge_piles_x');
  if (S.meta.bridge_piles_y) A.bridgePilesY = one('bridge_piles_y');
  if (S.meta.fence_x) { A.fenceX = one('fence_x'); A.fenceXSnow = snowOn(A.fenceX); }
  if (S.meta.fence_y) { A.fenceY = one('fence_y'); A.fenceYSnow = snowOn(A.fenceY); }
  if (S.meta.gate_x) { A.gateX = one('gate_x'); A.gateXSnow = snowOn(A.gateX); }
  if (S.meta.gate_y) { A.gateY = one('gate_y'); A.gateYSnow = snowOn(A.gateY); }
  if (S.meta.garden_0 && S.meta.garden_1 && S.meta.garden_2) A.garden = [one('garden_0'), one('garden_1'), one('garden_2')];
  if (S.meta.hearth_ring) A.ring = one('hearth_ring');
  if (S.meta.fire_0 && S.meta.fire_1) A.fire = [one('fire_0'), one('fire_1')];
  if (S.meta.flame_0 && S.meta.flame_1) A.flame = [one('flame_0'), one('flame_1')];
  if (S.meta.ash_0 && S.meta.ash_1 && S.meta.ash_2) A.ash = [one('ash_0'), one('ash_1'), one('ash_2')];
  if (S.meta.bones) A.bones = one('bones');
  for (const ik of ['log', 'stone', 'meat', 'fish', 'grain', 'sticks', 'basket']) if (S.meta['item_' + ik]) A.item[ik] = one('item_' + ik);
  if (S.meta.mushrooms_a && S.meta.mushrooms_b) A.mushrooms = [one('mushrooms_a'), one('mushrooms_b')];
  if (S.meta.cart) { A.cart = one('cart'); A.cartL = flip(A.cart); }

  /* Phase 6: villager wearable clothing/tools, 19 parchment thought bubbles, 4 medicinal herbs, clouds, mountain crags, cliff ledges & waterfalls */
  A.gear = {};
  for (const gk of ['cape', 'coat', 'bow', 'spear', 'harpoon', 'sickle', 'stick']) if (S.meta['gear_' + gk]) {
    const im = one('gear_' + gk); A.gear[gk] = { r: im, l: flip(im) };
  }
  for (const bk of ['cold', 'hot', 'ill', 'hungry', 'fed', 'afraid', 'asleep', 'love', 'wet', 'grief', 'warm', 'chat', 'play', 'music', 'garden', 'story', 'carve', 'dance', 'hand']) {
    if (S.meta['bubble_' + bk]) A.bubble[bk] = one('bubble_' + bk);
  }
  A.herbs = {};
  for (const hk of ['meadowsweet', 'yarrow', 'gentian', 'garlic']) {
    if (S.meta['herb_' + hk + '_0'] && S.meta['herb_' + hk + '_1']) A.herbs[hk] = [one('herb_' + hk + '_0'), one('herb_' + hk + '_1')];
  }
  if (S.meta.cloud_light) A.cloud = one('cloud_light');
  if (S.meta.cloud_dark) A.cloudDark = one('cloud_dark');
  A.crags = ['crag_a', 'crag_b', 'crag_peak'].filter(k => S.meta[k]).map(k => { const im = one(k); return { plain: im, snow: snowOn(im) }; });
  if (S.meta.ledge_x) { A.ledgeX = one('ledge_x'); A.ledgeXSnow = snowOn(A.ledgeX); }
  if (S.meta.ledge_y) { A.ledgeY = one('ledge_y'); A.ledgeYSnow = snowOn(A.ledgeY); }
  if (S.meta.waterfall_x_0 && S.meta.waterfall_x_1 && S.meta.waterfall_x_2) A.waterfallX = [0, 1, 2].map(f => one('waterfall_x_' + f));
  if (S.meta.waterfall_y_0 && S.meta.waterfall_y_1 && S.meta.waterfall_y_2) A.waterfallY = [0, 1, 2].map(f => one('waterfall_y_' + f));
  if (S.meta.volcano_vent) A.volcano = one('volcano_vent');
  if (S.meta.lava_pool_0 && S.meta.lava_pool_1) A.lava = [one('lava_pool_0'), one('lava_pool_1')];

  yarProps(A, one, sized, shrink, flip, mk, snowOn, hash, recolour, dark, dots, snowCap, cl);
};

// ---------------------------------------------------------------- rocks, bushes, trees and vegetation from Yar's tileset (CC-BY 3.0) + Phase 3 pixel art
// Only the drawing is borrowed: each pixel keeps how light or dark it is and takes the matching shade from one of Eden's
// own ramps (the LEAF colours in art.js), then gets Eden's 1 px selective outline. One drawing so gives every season.
const RAMP = {
  spring: ['#b8d86e', '#8cbf52', '#62983f', '#3c6b33', '#1f3a26'], plain: ['#a4c964', '#78a84a', '#55863c', '#356030', '#1f3a26'],
  dry: ['#c2c063', '#9a9a48', '#74783a', '#4f552c', '#2c3020'], gold: ['#f2cf5e', '#dba23a', '#b3742b', '#7c4b22', '#4a2a1c'],
  red: ['#ee9a50', '#cf6a34', '#a2452a', '#6f2c22', '#4a2a1c'], frost: ['#c9d6c0', '#a3b39a', '#7d8f78', '#56665a', '#2c3530'],
  rock: ['#c9c6b8', '#a39f90', '#7d796d', '#56534c', '#2c2a28'], wet: ['#b4b8b0', '#8e938c', '#6c716c', '#4a4f4c', '#26292a'],
  pine: ['#609866', '#457850', '#2e573e', '#1d3a2c', '#14261f'],
  tree: ['#9ac758', '#6da042', '#487634', '#2c4f28', '#1d3422'],
  bark: ['#9c6e4c', '#7d523a', '#5e3a2c', '#402620', '#2b1a16'],
  blossom: ['#fbe4e8', '#f0bec8', '#d48ea0', '#a06074', '#4a2836']
};
/* the new look: the bushes, tall grass, trees, pines and stones quieter, to sit in the olive meadow */
if (root.EDEN_LOOK === 'new') Object.assign(RAMP, {
  spring: ['#97ad66', '#76914f', '#57733f', '#3b5430', '#1f3324'], plain: ['#879c5c', '#687f48', '#4d653a', '#354a2d', '#1f3324'],
  dry: ['#aca262', '#8a844c', '#6a683c', '#4c4d30', '#2c3020'], gold: ['#d8b85a', '#bf913a', '#9a682c', '#6c4424', '#4a2a1c'],
  red: ['#d48a4e', '#b45e34', '#8e432b', '#632d23', '#4a2a1c'], frost: ['#bcc6b6', '#98a590', '#768470', '#525e52', '#2c3530'],
  rock: ['#b6b3a8', '#96938a', '#78756d', '#58564f', '#2e2c2a'], wet: ['#a7aba3', '#858a83', '#666b66', '#474c49', '#26292a'],
  pine: ['#5a7652', '#435d40', '#304731', '#1f3124', '#16221a'],
  tree: ['#758c52', '#587140', '#3f5732', '#293e25', '#1b2c1e']
});
const hexRGB = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16));
function gradientMap(src, ramp, mk) {
  const w = src.width, h = src.height, sx = src.getContext('2d').getImageData(0, 0, w, h).data, c = mk(w + 2, h + 2), x = c.getContext('2d'), d = x.createImageData(w + 2, h + 2), p = d.data;
  const lum = new Float32Array(w * h), on = new Uint8Array((w + 2) * (h + 2)), seen = [];
  for (let i = 0; i < w * h; i++) if (sx[i * 4 + 3] > 0) { lum[i] = sx[i * 4] * 0.299 + sx[i * 4 + 1] * 0.587 + sx[i * 4 + 2] * 0.114; seen.push(lum[i]); }
  if (!seen.length) return c;
  seen.sort((a, b) => a - b);
  /* the sprite's own light range, ignoring the few lightest and darkest pixels */
  const lo = seen[Math.floor(seen.length * 0.03)], hi = seen[Math.floor(seen.length * 0.97)], stops = ramp.slice(0, 4).map(hexRGB), out = hexRGB(ramp[4]);
  for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
    const i = y * w + xx; if (!sx[i * 4 + 3]) continue;
    let t = Math.min(1, Math.max(0, (hi - lum[i]) / Math.max(1, hi - lo))); t = Math.round(t * 5) / 5;
    const k = t * 3, j = Math.min(2, k | 0), f = k - j, o = ((y + 1) * (w + 2) + xx + 1) * 4;
    for (let ch = 0; ch < 3; ch++) p[o + ch] = stops[j][ch] * (1 - f) + stops[j + 1][ch] * f;
    p[o + 3] = 255; on[(y + 1) * (w + 2) + xx + 1] = 1;
  }
  /* Eden's outline: one dark pixel just outside the shape */
  for (let y = 0; y < h + 2; y++) for (let xx = 0; xx < w + 2; xx++) {
    const i = y * (w + 2) + xx; if (on[i]) continue;
    if ((xx > 0 && on[i - 1]) || (xx < w + 1 && on[i + 1]) || (y > 0 && on[i - w - 2]) || (y < h + 1 && on[i + w + 2])) { p[i * 4] = out[0]; p[i * 4 + 1] = out[1]; p[i * 4 + 2] = out[2]; p[i * 4 + 3] = 255; }
  }
  x.putImageData(d, 0, 0); return c;
}
/* Dual-ramp mapper for Yar trees/pines: green foliage maps onto leafRamp, wood/trunk onto barkRamp, with material-aware selout */
function dualTreeMap(src, leafRamp, barkRamp, mk) {
  const w = src.width, h = src.height, sx = src.getContext('2d').getImageData(0, 0, w, h).data, c = mk(w + 2, h + 2), x = c.getContext('2d'), d = x.createImageData(w + 2, h + 2), p = d.data;
  const lum = new Float32Array(w * h), kind = new Uint8Array(w * h), on = new Uint8Array((w + 2) * (h + 2)), lSeen = [], bSeen = [];
  for (let i = 0; i < w * h; i++) {
    if (!sx[i * 4 + 3]) continue;
    const r = sx[i * 4], g = sx[i * 4 + 1], b = sx[i * 4 + 2], L = r * 0.299 + g * 0.587 + b * 0.114;
    lum[i] = L;
    const isLeaf = leafRamp && g > r + 4 && g >= b - 8;
    kind[i] = isLeaf ? 1 : 2;
    (isLeaf ? lSeen : bSeen).push(L);
  }
  lSeen.sort((a, b) => a - b); bSeen.sort((a, b) => a - b);
  const rng = s => s.length ? [s[Math.floor(s.length * 0.04)], s[Math.floor(s.length * 0.96)]] : [0, 255];
  const [lLo, lHi] = rng(lSeen), [bLo, bHi] = rng(bSeen);
  const lStops = leafRamp ? leafRamp.slice(0, 4).map(hexRGB) : null, lOut = leafRamp ? hexRGB(leafRamp[4]) : null;
  const bStops = barkRamp.slice(0, 4).map(hexRGB), bOut = hexRGB(barkRamp[4]);
  for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
    const i = y * w + xx; if (!kind[i]) continue;
    const isL = kind[i] === 1, lo = isL ? lLo : bLo, hi = isL ? lHi : bHi, stops = isL ? lStops : bStops;
    let t = Math.min(1, Math.max(0, (hi - lum[i]) / Math.max(1, hi - lo))); t = Math.round(t * 5) / 5;
    const k = t * 3, j = Math.min(2, k | 0), f = k - j, o = ((y + 1) * (w + 2) + xx + 1) * 4;
    for (let ch = 0; ch < 3; ch++) p[o + ch] = stops[j][ch] * (1 - f) + stops[j + 1][ch] * f;
    p[o + 3] = 255; on[(y + 1) * (w + 2) + xx + 1] = kind[i];
  }
  for (let y = 0; y < h + 2; y++) for (let xx = 0; xx < w + 2; xx++) {
    const i = y * (w + 2) + xx; if (on[i]) continue;
    let k = 0;
    if (y < h + 1 && on[i + w + 2]) k = on[i + w + 2];
    else if (xx > 0 && on[i - 1]) k = on[i - 1];
    else if (xx < w + 1 && on[i + 1]) k = on[i + 1];
    else if (y > 0 && on[i - w - 2]) k = on[i - w - 2];
    if (k) { const out = k === 1 && lOut ? lOut : bOut; p[i * 4] = out[0]; p[i * 4 + 1] = out[1]; p[i * 4 + 2] = out[2]; p[i * 4 + 3] = 255; }
  }
  x.putImageData(d, 0, 0); return c;
}
function yarProps(A, one, sized, shrink, flip, mk, snowOn, hash, recolour, dark, dots, snowCap, cl) {
  if (!S.meta.yar_bush_a) return;
  const raw = (k, f) => sized(one(k), f), g = (src, r) => gradientMap(src, RAMP[r], mk), newLook = root.EDEN_LOOK === 'new';
  /* berries: a few red pixels on the upper leaves */
  const berries = src => { const c = mk(src.width, src.height), x = c.getContext('2d'); x.drawImage(src, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let y = 2; y < c.height * 0.75; y++) for (let xx = 1; xx < c.width - 1; xx++) { const i = (y * c.width + xx) * 4; if (p[i + 3] && p[i + 1] > 90 && hash(xx * 7, y * 13) < 0.05) { p[i] = 200; p[i + 1] = 58; p[i + 2] = 44; } }
    x.putImageData(d, 0, 0); return c; };
  /* the leafy things: every state the valley can put them in */
  const leafy = src => { const o = { spring: g(src, 'spring'), plain: g(src, 'plain'), dry: g(src, 'dry'), gold: g(src, 'gold'), red: g(src, 'red'), frost: g(src, 'frost') }; o.berry = berries(o.plain); o.goldBerry = berries(o.gold); o.redBerry = berries(o.red); o.snow = snowOn(o.frost); return o; };
  /* wild bushes: 4 distinct seasonal shapes (yar_bush_a stays reserved for sown fields) */
  A.bush = [leafy(raw('yar_bush_b', 1)), leafy(raw('yar_bush_c', 1))];
  if (S.meta.yar_bush_d) A.bush.push(leafy(raw('yar_bush_d', 0.66)));
  if (S.meta.yar_bush_e) A.bush.push(leafy(raw('yar_bush_e', 0.66)));
  /* a crop as it grows: a sprout in spring green, a plant, a full plant, and ripe, gold and hung with fruit */
  { const st = (f, r, fruit) => { const c = g(raw('yar_bush_a', f), r); return fruit ? berries(c) : c; };
    A.crop = [st(0.2, 'spring'), st(0.28, 'spring'), st(0.36, 'plain'), st(0.42, 'gold', true)]; A.cropDry = st(0.36, 'dry'); }
  A.tuft = [leafy(raw('yar_grass_a', 0.8)), leafy(raw('yar_grass_b', 0.8))];
  const stone = src => { const plain = g(src, 'rock'); return { plain, wet: g(src, 'wet'), snow: snowOn(plain) }; };
  A.rock = [stone(raw('yar_rock_a', 1)), stone(raw('yar_rock_b', 1)), stone(raw('yar_rock_c', 0.66))];
  if (S.meta.yar_rock_d) A.rock.push(stone(raw('yar_rock_d', 0.68)));
  if (S.meta.yar_rock_e) A.rock.push(stone(raw('yar_rock_e', 0.56)));
  if (S.meta.yar_rock_f) A.rock.push(stone(raw('yar_rock_f', 0.56)));

  /* Phase 3: hand-drawn Yar conifer pines replacing flat procedural pineTree */
  if (S.meta.yar_pine_a && S.meta.yar_pine_b) {
    const mkPine = (src, fl) => {
      let base = dualTreeMap(src, RAMP.pine, RAMP.bark, mk);
      if (fl) base = flip(base);
      const snow = snowCap(base), burnt = recolour(base, (r, g2, b) => { const l = (r + g2 + b) / 3 * 0.38; return [l + 8, l + 5, l + 5]; });
      return { big: { green: base, snow, burnt }, small: { green: shrink(base, 0.55), snow: shrink(snow, 0.55), burnt: shrink(burnt, 0.55) } };
    };
    A.pines = [mkPine(one('yar_pine_a'), false), mkPine(one('yar_pine_b'), false), mkPine(one('yar_pine_a'), true)];
  }

  /* Phase 3: additional deciduous woodland silhouettes (tall poplar/birch + spreading oak) in every Eden season */
  if (S.meta.yar_tall_a && S.meta.yar_oak && S.meta.yar_tall_b) {
    const mkLeafTree = (fullKey, bareKey, sc) => {
      const fSrc = raw(fullKey, sc), bSrc = raw(bareKey, sc);
      const gr = dualTreeMap(fSrc, RAMP.tree, RAMP.bark, mk);
      const dry = dualTreeMap(fSrc, RAMP.dry, RAMP.bark, mk);
      const gold = dualTreeMap(fSrc, RAMP.gold, RAMP.bark, mk);
      const red = dualTreeMap(fSrc, RAMP.red, RAMP.bark, mk);
      const bare = dualTreeMap(bSrc, null, RAMP.bark, mk);
      const bareSnow = snowCap(bare);
      const fruitCol = newLook ? [[178, 64, 48], [214, 118, 90]] : [[200, 58, 44], [238, 120, 90]];
      const blossom = newLook
        ? recolour(gr, (r, g2, b, x, y) => (g2 > r + 4 && y < gr.height * 0.65 && hash(x >> 1, y >> 1) < 0.22 && (x & 1) === 0) ? [226, 212, 214] : null)
        : dualTreeMap(fSrc, RAMP.blossom, RAMP.bark, mk);
      const st = {
        green: gr, fruit: dots(gr, fruitCol[0], fruitCol[1], 0.07), dry, gold,
        goldFruit: dots(gold, fruitCol[0], fruitCol[1], 0.06), red, snow: snowCap(gr),
        bare, bareSnow, blossom,
        burnt: recolour(bare, (r, g2, b) => { const l = (r + g2 + b) / 3 * 0.42; return [l + 8, l + 4, l + 4]; })
      };
      const small = {}; for (const k in st) small[k] = shrink(st[k], 0.55);
      return { big: st, small };
    };
    const orig0 = A.trees[0], orig1 = A.trees[1], origSmall = A.trees[2];
    A.trees = [
      orig0,
      mkLeafTree('yar_tall_a', 'yar_tall_a_bare', 0.74),
      orig1,
      mkLeafTree('yar_oak', 'yar_oak_bare', 0.72),
      mkLeafTree('yar_tall_b', 'yar_tall_b_bare', 0.90),
      origSmall
    ];
  }

  /* Phase 3: fallen mossy forest logs */
  if (S.meta.yar_log_a && S.meta.yar_log_b) {
    const mkLog = key => {
      const base = gradientMap(one(key), RAMP.bark, mk);
      const mossy = recolour(base, (r, g2, b, x, y, al) => !dark(r, g2, b) && !al(x, y - 2) && hash(x >> 1, y) < 0.35 ? (newLook ? [102, 124, 72] : [118, 152, 74]) : null);
      return { plain: mossy, snow: snowOn(base) };
    };
    A.logs = [mkLog('yar_log_a'), mkLog('yar_log_b')];
  }

  /* Phase 3: upgraded riverbank reeds & cattails (seasonal plain/gold/frost/snow) */
  const calmNew = (src, sat, val) => !newLook ? src : recolour(src, (r, g2, b) => {
    if (dark(r, g2, b)) return null;
    const l = r * 0.299 + g2 * 0.587 + b * 0.114;
    return [cl((l + (r - l) * sat) * val), cl((l + (g2 - l) * sat) * val), cl((l + (b - l) * sat) * val)];
  });
  if (S.meta.reeds_a && S.meta.reeds_b) {
    const mkReed = key => {
      const base = calmNew(one(key), 0.78, 0.90);
      const isBlade = (r, g2, b) => !dark(r, g2, b) && g2 > r;
      const gold = recolour(base, (r, g2, b) => isBlade(r, g2, b) ? [cl(g2 * 1.15 + 24), cl(g2 * 0.95 + 10), cl(b * 0.72)] : null);
      const frost = recolour(base, (r, g2, b) => isBlade(r, g2, b) ? [cl(g2 * 0.78 + 46), cl(g2 * 0.84 + 48), cl(g2 * 0.76 + 44)] : null);
      return { plain: base, gold, frost, snow: snowOn(frost) };
    };
    A.reedSet = [mkReed('reeds_a'), mkReed('reeds_b')];
    A.reeds = A.reedSet[0].plain;
  }

  /* Phase 3: floating shallow-water lilies */
  if (S.meta.lily_a && S.meta.lily_b) {
    A.lily = [calmNew(one('lily_a'), 0.80, 0.92), calmNew(one('lily_b'), 0.80, 0.92)];
  }

  /* Phase 3: shaded woodland ferns (seasonal spring/plain/dry/gold/frost/snow) */
  if (S.meta.fern_a && S.meta.fern_b) {
    A.fern = [leafy(one('fern_a')), leafy(one('fern_b'))];
  }

  /* Phase 3: upgraded 4-stage isometric wheat/barley grain stalks */
  if (S.meta.grain_0 && S.meta.grain_3) {
    A.grainCrop = [0, 1, 2, 3].map(k => calmNew(one('grain_' + k), 0.82, 0.94));
  }
}

root.EdenSprites = S;
})(typeof window !== 'undefined' ? window : globalThis);
