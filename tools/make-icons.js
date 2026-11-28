#!/usr/bin/env node
// Eden's home-screen icons: a hide tent and a fire in a ring of stones on a block of the valley, drawn pixel by pixel
// in the game's own colours (src/art.js: tent hides, FIRE, stones, grass, earth; index.html: the page green).
//
//     node tools/make-icons.js
//
// Needs Node and Playwright with Chromium (the drawing is done on a canvas in a headless browser and saved as PNG).
// Only needed to remake the icons; the game itself has no build step. Writes into icons/:
//   icon-192.png, icon-512.png       any purpose (Android, desktop, the browser tab)
//   icon-maskable-512.png            maskable: the picture sits inside the middle 80% so a circle or squircle crop keeps it
//   apple-touch-icon.png (180)       iOS "Add to Home Screen"; iOS rounds the corners itself, so it is full bleed
//
// The picture is drawn once at a small size (one square = one game pixel) and blown up by a whole number, so every
// pixel stays square and sharp. The background is drawn to the edge at every size, so no icon has transparent corners.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');

const ROOT = path.dirname(__dirname), OUT = path.join(ROOT, 'icons');
// [file, size in px, how many screen px per game pixel]
const ICONS = [['icon-192.png', 192, 3], ['icon-512.png', 512, 8], ['apple-touch-icon.png', 180, 3], ['icon-maskable-512.png', 512, 6]];

// Runs in the browser: returns a PNG data URL of the icon at `size` px, with `k` px per game pixel.
function draw([size, k]) {
  const n = Math.ceil(size / k), cx = n >> 1, cy = (n >> 1) + 3;   // n x n game pixels; the scene's centre
  const BG = '#27412a', BG_DARK = '#213823', BG_LIGHT = '#2b472e', OUT = '#2a1c16';
  const GRASS = ['#8fbf52', '#6aa84d', '#4f8f3e', '#356b33'], EARTH = ['#8f6f4b', '#7a5a3c', '#6e5238', '#5a4230'];
  const HIDE = ['#d9bd8c', '#c4a273', '#a8855c', '#86694a'], POLE = '#6e5137', DOOR = ['#22160f', '#5a3f2a'];
  const STONE = ['#b9b5aa', '#9a968c', '#77736a', '#5d5a53'], FIRE = { r: '#d8442a', o: '#f08a2c', y: '#ffd95a', w: '#fff3b8' };
  const LOG = ['#7a5a3c', '#5a3b24', '#c9a779'], PAINT = '#b8453a';
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], bayer = (x, y) => (BAYER[y & 3][x & 3] + 0.5) / 16;
  const hash = (a, b) => { let v = (Math.imul(a + 101, 374761393) + Math.imul(b + 37, 668265263)) | 0; v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
  const rgb = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

  // a layer is a grid of colours (null = empty) in scene coordinates; each thing gets its own so it can be outlined
  const layer = () => ({ px: new Map() });
  const put = (L, x, y, c) => L.px.set(Math.round(x) + ',' + Math.round(y), c);
  const get = (L, x, y) => L.px.get(x + ',' + y);
  const outlined = L => { const o = layer(); for (const [key, c] of L.px) { const [x, y] = key.split(',').map(Number); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!L.px.has((x + dx) + ',' + (y + dy))) put(o, x + dx, y + dy, OUT); } for (const [key, c] of L.px) o.px.set(key, c); return o; };
  const line = (L, x0, y0, x1, y1, c) => { const s = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= s; i++) put(L, x0 + (x1 - x0) * i / s, y0 + (y1 - y0) * i / s, c); };

  // ---- the block of land: a 2:1 diamond of grass on a slab of earth
  const B = 12, T = 6;                                          // half height of the diamond (half width is 2B), slab depth
  const top = (x, y) => Math.abs(x) + 2 * Math.abs(y) <= 2 * B;
  const fx = 9, fy = 2;                                         // the fire, on the right front of the block
  const glow = (x, y) => Math.max(0, 1 - Math.hypot(x - fx, (y - fy) * 2) / 17);
  const land = layer();
  for (let y = -B; y <= B + T; y++) for (let x = -2 * B; x <= 2 * B; x++) {
    if (top(x, y)) {
      const h = hash(x, y);
      let c = h < 0.13 ? GRASS[1] : h < 0.2 ? '#6da247' : h > 0.94 ? GRASS[3] : GRASS[2];
      if (!top(x, y - 1)) c = x <= 0 ? GRASS[0] : GRASS[1];      // the lit back edges
      else if (!top(x, y - 2) && x < 0) c = GRASS[1];
      const g = glow(x, y); if (g > 0 && g * 0.95 > bayer(x, y) * 0.8) c = mix(c, '#f2c14e', 0.18 + g * 0.28);
      put(land, x, y, c);
      continue;
    }
    let d = 0; for (let s = 1; s <= T; s++) if (top(x, y - s)) { d = s; break; }
    if (!d) continue;
    const left = x < 0, h = hash(x * 3, y * 5);
    let c = d === 1 ? GRASS[3] : left ? (d % 3 === 0 ? EARTH[1] : EARTH[0]) : (d % 3 === 0 ? EARTH[3] : EARTH[2]);
    if (d > 1 && h < 0.08) c = left ? STONE[1] : STONE[2];       // a few pebbles in the earth
    if (x === 0 && d > 1) c = EARTH[1];
    put(land, x, y, c);
  }
  // tufts of tall grass on the block
  const tufts = layer();
  for (const [x, y] of [[-17, 1], [-3, 9], [18, 1], [3, -8], [-12, -4], [12, 8]]) { put(tufts, x, y, GRASS[0]); put(tufts, x - 1, y - 1, GRASS[1]); put(tufts, x + 1, y - 2, GRASS[0]); put(tufts, x + 1, y - 1, GRASS[1]); }

  // ---- the tent: hides over a cone of poles, door to the front right, poles crossing out of the top
  const tx = -7, ty = -19, base = 1, hw = 11;                  // apex, base line, half width at the base
  const tent = layer(), shade = layer();
  const foot = x => base + Math.round(2.2 * Math.sqrt(Math.max(0, 1 - ((x - tx) / (hw + 0.5)) ** 2)));
  for (let x = tx - hw - 1; x <= tx + hw + 4; x++) for (let y = foot(x) - 1; y <= foot(x) + 1; y++) if (top(x, y) && x > tx - hw + 3) put(shade, x + 2, y, GRASS[3]);
  const H = base + 2 - ty;
  for (let y = ty; y <= base + 3; y++) for (let x = tx - hw; x <= tx + hw; x++) {
    const half = hw * (y - ty) / H + 0.6; if (Math.abs(x - tx) > half || y > foot(x)) continue;
    const u = (x - tx) / half;
    let c = u < -0.5 ? HIDE[0] : u < 0.1 ? HIDE[1] : u < 0.62 ? HIDE[2] : HIDE[3];
    for (const s of [-0.62, -0.15, 0.32]) if (Math.round(x - tx) === Math.round(s * half) && y > ty + 3) c = mix(c, HIDE[3], 0.45);   // seams
    const band = y - ty; if ((band === 9 || band === 10) && ((x + (band === 9 ? 0 : 1)) & 1) && u < 0.85) c = mix(PAINT, HIDE[3], u > 0.1 ? 0.35 : 0);   // a painted band
    if (y < ty + 3) c = HIDE[3];                                  // the smoke hole
    const g = Math.max(0, 1 - Math.hypot(x - fx, (y - fy) * 1.3) / 16); if (u > 0 && g > 0.15 && g > bayer(x, y) * 0.6) c = mix(c, FIRE.o, 0.22);   // firelight
    put(tent, x, y, c);
  }
  const dX = tx + 3, dTop = ty + 13;                             // the doorway, its flap folded back to the left
  for (let y = dTop; y <= base + 3; y++) { const w = (y - dTop) * 0.42; for (let x = Math.round(dX - w); x <= Math.round(dX + w); x++) { if (!get(tent, x, y)) continue; put(tent, x, y, Math.abs(x - dX) >= w - 0.6 ? DOOR[1] : DOOR[0]); } put(tent, Math.round(dX - w) - 1, y, HIDE[0]); }
  line(tent, tx - 1, ty, tx - 5, ty - 6, POLE); line(tent, tx + 1, ty, tx + 5, ty - 6, POLE); line(tent, tx, ty, tx + 1, ty - 5, POLE);
  for (const [px, py] of [[tx - hw + 1, base + 1], [tx + hw, base + 1]]) { put(tent, px, py + 1, POLE); put(tent, px, py + 2, POLE); }   // pegs

  // ---- the fire: a ring of stones, two crossed logs, embers, the flame and a few sparks
  const back = layer(), front = layer(), logs = layer(), flame = layer(), sparks = layer();
  const STONE_PX = ['.ab.', 'abbc', '.cd.'];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + 0.2, sx = Math.round(fx + 7 * Math.cos(a)) - 2, sy = Math.round(fy + 3.4 * Math.sin(a)) - 1, L = Math.sin(a) > 0.05 ? front : back;
    STONE_PX.forEach((row, ry) => [...row].forEach((ch, rx) => { if (ch !== '.') put(L, sx + rx, sy + ry, STONE['abcd'.indexOf(ch)]); }));
  }
  for (let y = -2; y <= 2; y++) for (let x = -5; x <= 5; x++) if ((x / 5.5) ** 2 + (y / 2.6) ** 2 <= 1) { const h = hash(x + 9, y + 4); put(logs, fx + x, fy + y, h < 0.2 ? FIRE.r : h < 0.3 ? FIRE.o : '#3a2a20'); }
  for (const [x0, y0, x1, y1] of [[-5, 1, 4, -2], [-4, -2, 5, 1]]) { line(logs, fx + x0, fy + y0, fx + x1, fy + y1, LOG[1]); line(logs, fx + x0, fy + y0 - 1, fx + x1, fy + y1 - 1, LOG[0]); put(logs, fx + x0, fy + y0, LOG[2]); }
  const FLAME = [
    '.....o.....',
    '.....oo....',
    '....ooo..o.',
    '....oyo..o.',
    '.o.oyyoo.o.',
    '.o.oyyyo.oo',
    '.ooyyyyyoo.',
    '.oyyywyyyo.',
    'royywwwyyor',
    'royywwwyyor',
    '.royywwyyr.',
    '.rooyyyoor.',
    '..rrooorr..'];
  FLAME.forEach((row, ry) => [...row].forEach((ch, rx) => { if (ch !== '.') put(flame, fx - 5 + rx, fy - 12 + ry, FIRE[ch]); }));
  for (const [x, y, c] of [[-3, -16, FIRE.y], [2, -19, FIRE.o], [5, -15, FIRE.y], [-1, -21, FIRE.o]]) put(sparks, fx + x, fy + y, c);

  // ---- put it together, back to front, then blow it up
  const small = document.createElement('canvas'); small.width = small.height = n;
  const g = small.getContext('2d');
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.hypot(x - cx, y - cy + 1) / (n * 0.5);
    g.fillStyle = r > 0.95 && bayer(x, y) < (r - 0.95) * 3 + 0.25 ? BG_DARK : r < 0.78 && bayer(x, y) < (0.78 - r) * 1.2 ? BG_LIGHT : BG;
    g.fillRect(x, y, 1, 1);
  }
  for (const L of [outlined(land), shade, tufts, outlined(back), outlined(logs), flame, outlined(tent), outlined(front), sparks]) for (const [key, c] of L.px) {
    const [x, y] = key.split(',').map(Number); g.fillStyle = c; g.fillRect(cx + x, cy + y, 1, 1);
  }
  const big = document.createElement('canvas'); big.width = big.height = size;
  const b = big.getContext('2d'), off = Math.floor((n * k - size) / 2);
  b.imageSmoothingEnabled = false; b.drawImage(small, -off, -off, n * k, n * k);
  return big.toDataURL('image/png');
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(), page = await browser.newPage();
  for (const [file, size, k] of ICONS) {
    const url = await page.evaluate(draw, [size, k]);
    fs.writeFileSync(path.join(OUT, file), Buffer.from(url.split(',')[1], 'base64'));
    console.log(path.join('icons', file), size + 'x' + size);
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
