/* Eden: sound. Everything heard is made here in code with the Web Audio API; there are no sound files.
   It only reads the game (window.EdenGame and its world W) and the page, and changes nothing in either.
   What plays all the time, each at a level worked out ten times a second from what the camera looks at:
     the watched band's fire (and any land burning near the middle of the view), wind, rain or a hush of snow,
     running water, birds on spring and summer days, crickets on warm nights.
   Cues: a two-note chime when an idea is learned, a softer single note for other firsts, a pluck when a card is tapped.
   Phones allow sound only after a touch, so nothing is made until the first one. Add ?sounddebug=1 to log what plays. */
(function () {
  'use strict';
  const AC = window.AudioContext || window.webkitAudioContext;
  let DEBUG = false;
  try { DEBUG = new URLSearchParams(location.search).get('sounddebug') === '1'; } catch (e) { /* no query */ }
  const noop = () => {};
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, R = (a, b) => a + Math.random() * (b - a);
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const DAY = 4;          /* steps in one day and night, as in view.js */
  const LOOK = 0.3;       /* how far ahead, in seconds, the short sounds are laid on the audio clock */
  const PAUSED_K = 0.2;   /* the ambience while time stands still, against its full level */
  /* each layer's loudness at full strength (its bus gain at level 1); balanced by ear-free measurement in ?sounddebug=1 */
  const MAX = { fire: 0.7, wind: 0.4, rain: 0.12, snow: 0.2, water: 0.45, birds: 0.07, crickets: 0.03 };

  let on = true;
  try { on = localStorage.getItem('eden.sound') !== 'off'; } catch (e) { /* no storage: sound on */ }
  let ac = null, g = null, game = null, nUpd = 0, logSeen = 0, lastKey = -1, lastRun = 0, lastSkills = -1, lastTribe = null;
  const cueQ = [];   /* cues waiting their turn, one at most every second and a half, three at most */
  let cueAt = 0, lastPluck = 0, tapAt = 0, okAt = 0;
  /* what the levels were last worked out from, and the levels themselves (0..1), kept for the debug log */
  const inp = { cx: 0, cy: 0, zv: 1, dFire: 0, lit: false, dark: 0, air: 0, ph: 0, precip: 0, snowy: false, trees: 0, water: 0, burn: 0, running: false, speed: 1 };
  const lv = { fire: 0, wind: 0, rain: 0, snow: 0, water: 0, birds: 0, crickets: 0 };
  const ev = { pop: 0, bub: 0, drip: 0, bird: 0 }, laid = { pop: 0, bub: 0, drip: 0, bird: 0, cricket: 0 };   /* laid: how many of each, for the debug log */
  let gust = 0.5, gustT = 0.5, gustNext = 0, flick = 1, firePanV = 0, waterPanV = 0;

  // ---------------------------------------------------------------- the audio graph, made once on the first touch
  /* an iPhone keeps web sound silent while its ring/silent switch is on, unless the page says it plays like a music app:
     the audio session API where there is one (Safari 16.4 and later), and on older ones a silent sound played through an
     audio element inside the first touch, which moves the page into playback */
  let sessionSet = false, silentEl = null;
  function playbackSession() {
    if (silentEl) { try { if (silentEl.paused && !document.hidden && on) { const q = silentEl.play(); if (q && q.catch) q.catch(noop); } } catch (e) { /* none */ } return; }
    if (sessionSet) return; sessionSet = true;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* not there */ }
    try {
      const n = 2205, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
      w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, 22050, true); v.setUint32(28, 44100, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
      let bin = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i++) bin += String.fromCharCode(u[i]);
      silentEl = document.createElement('audio'); silentEl.src = 'data:audio/wav;base64,' + btoa(bin); silentEl.loop = true; silentEl.setAttribute('playsinline', ''); silentEl.preload = 'auto';
      const p = silentEl.play(); if (p && p.catch) p.catch(noop);
    } catch (e) { /* not needed */ }
  }
  function unlock() {
    if (!AC || !on) return;
    playbackSession();
    if (!ac) {
      try { ac = new AC({ latencyHint: 'balanced' }); } catch (e) { try { ac = new AC(); } catch (e2) { ac = null; return; } }
    }
    if (ac.state !== 'running' && !document.hidden) {
      const p = ac.resume(); if (p && p.catch) p.catch(noop);
      /* older iPhones open the way for sound only once something has played inside the touch: one silent sample */
      try { const b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource(); s.buffer = b; s.connect(ac.destination); s.start(0); } catch (e) { /* not needed */ }
    }
    build();
  }

  function build() {
    if (g || !ac || !game) return;
    const sr = ac.sampleRate, white = ac.createBuffer(1, sr * 4, sr), brown = ac.createBuffer(1, sr * 6, sr);
    { const d = white.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    /* brown noise (a random walk), tilted so its two ends meet and the loop has no click, then scaled to just under full */
    { const d = brown.getChannelData(0); let b = 0, m = 0; for (let i = 0; i < d.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b; }
      const n = d.length - 1, d0 = d[0], dn = d[n]; for (let i = 0; i <= n; i++) { d[i] -= d0 + (dn - d0) * i / n; m = Math.max(m, Math.abs(d[i])); }
      for (let i = 0; i <= n; i++) d[i] *= 0.9 / (m || 1); }
    const gain = (v, to) => { const n = ac.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
    const filt = (type, f, q, to) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; if (q !== undefined) n.Q.value = q; if (to) n.connect(to); return n; };
    const pan = to => { if (ac.createStereoPanner) { const n = ac.createStereoPanner(); n.connect(to); return n; } return gain(1, to); };
    const loop = (buf, rate, off) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(0, off); return s; };
    const o = {};
    o.master = gain(on ? 0.8 : 0);
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
    o.master.connect(comp); comp.connect(ac.destination);
    o.amb = gain(0, o.master); o.cue = gain(0.9, o.master);
    /* three long noise loops feed every noisy layer: two readings of one white buffer at different speeds, and a brown one */
    const wA = loop(white, 1, 0), wB = loop(white, 0.913, 1.7), br = loop(brown, 1, 0);
    // the fire: a low roar, a faint hiss, and pops laid on a gain that is struck and left to die away
    o.firePan = pan(o.amb); o.fire = gain(0, o.firePan);
    o.fireBed = gain(0.5, o.fire); br.connect(filt('lowpass', 650, 0.7, o.fireBed));
    wA.connect(filt('highpass', 3200, 0.7, gain(0.035, o.fire)));
    o.pop = gain(0, o.fire); o.popF = filt('bandpass', 2500, 1.4, o.pop); wA.connect(o.popF);
    // wind: brown noise through a wide band that opens and closes with the gusts, and a little air above it
    o.wind = gain(0, o.amb); o.windF = filt('bandpass', 420, 0.6, o.wind); br.connect(o.windF);
    o.windHi = gain(0.02, o.wind); wB.connect(filt('bandpass', 1400, 0.9, o.windHi));
    // rain: white noise between 800 Hz and 6.5 kHz, and drops; snow: a low soft hush
    o.rain = gain(0, o.amb); wA.connect(filt('highpass', 800, 0.7, filt('lowpass', 6500, 0.7, o.rain)));
    o.drip = gain(0, o.rain); o.dripF = filt('bandpass', 3500, 4, o.drip); wB.connect(o.dripF);
    o.snow = gain(0, o.amb); br.connect(filt('lowpass', 420, 0.7, o.snow)); wA.connect(filt('lowpass', 1100, 0.5, gain(0.05, o.snow)));
    // running water: two narrow bands whose pitch hops about (a burble) over a low murmur
    o.waterPan = pan(o.amb); o.water = gain(0, o.waterPan);
    o.wg1 = gain(0.5, o.water); o.wf1 = filt('bandpass', 600, 7, o.wg1); wB.connect(o.wf1);
    o.wg2 = gain(0.5, o.water); o.wf2 = filt('bandpass', 950, 9, o.wg2); wB.connect(o.wf2);
    br.connect(filt('lowpass', 260, 0.7, gain(0.25, o.water)));
    // birds: two voices, each one sine always running and heard only while its gain is opened for a chirp
    o.birds = gain(0, o.amb); o.voices = [];
    for (let k = 0; k < 2; k++) { const p = pan(o.birds), v = gain(0, p), s = ac.createOscillator(); s.type = 'sine'; s.frequency.value = 3000; s.connect(v); s.start(); o.voices.push({ osc: s, g: v, pan: p, busy: 0 }); }
    // crickets: two, each a high sine beaten at about 27 times a second and let through in short bursts
    o.crickets = gain(0, o.amb); o.crick = [];
    [[4150, 27, -0.5, 0.52], [4480, 31, 0.55, 0.66]].forEach(([f, rate, side, every]) => {
      const p = pan(o.crickets), burst = gain(0, p), am = gain(0.5, burst), s = ac.createOscillator(), lfo = ac.createOscillator(), depth = gain(0.5, am.gain);
      s.type = 'sine'; s.frequency.value = f; lfo.type = 'sine'; lfo.frequency.value = rate; s.connect(am); lfo.connect(depth); s.start(); lfo.start();
      if (p.pan) p.pan.value = side; o.crick.push({ g: burst, every, next: 0 }); });
    if (DEBUG) {
      /* meters on each layer and on the whole, so a run with no speakers can still say what is sounding */
      o.meters = {}; o.buf = new Float32Array(2048); o.acc = {}; o.last = {};
      for (const k of ['fire', 'wind', 'rain', 'snow', 'water', 'birds', 'crickets', 'cue']) { const m = ac.createAnalyser(); m.fftSize = 2048; o[k].connect(m); o.meters[k] = m; o.acc[k] = { s: 0, n: 0, p: 0 }; }
      const m = ac.createAnalyser(); m.fftSize = 2048; comp.connect(m); o.meters.all = m; o.acc.all = { s: 0, n: 0, p: 0 };
    }
    g = o;
  }

  // ---------------------------------------------------------------- the short sounds, laid ahead on the audio clock
  function popAt(t) {
    laid.pop++;
    const big = Math.random() < 0.12, a = big ? R(0.4, 0.75) : R(0.08, 0.35);
    g.popF.frequency.setValueAtTime(big ? R(900, 1800) : R(1800, 5200), t);
    g.pop.gain.setValueAtTime(a, t); g.pop.gain.setTargetAtTime(0, t + 0.002, big ? 0.016 : R(0.003, 0.008));
  }
  function bubAt(t) {
    laid.bub++;
    if (Math.random() < 0.5) { g.wf1.frequency.setTargetAtTime(R(380, 1000), t, 0.025); g.wg1.gain.setTargetAtTime(R(0.25, 1), t, 0.03); }
    else { g.wf2.frequency.setTargetAtTime(R(650, 1500), t, 0.02); g.wg2.gain.setTargetAtTime(R(0.2, 0.9), t, 0.03); }
  }
  function dripAt(t) {
    laid.drip++;
    g.dripF.frequency.setValueAtTime(R(2500, 6000), t);
    g.drip.gain.setValueAtTime(R(0.15, 0.6), t); g.drip.gain.setTargetAtTime(0, t + 0.001, 0.004);
  }
  /* a bird's phrase on one voice: a run of quick rising chirps, a falling two-note whistle, or a trill; returns its length */
  function phrase(v, t) {
    laid.bird++;
    const f = v.osc.frequency, a = v.g.gain, base = R(2300, 4000), amp = R(0.5, 1), kind = Math.random();
    if (v.pan.pan) v.pan.pan.setValueAtTime(R(-0.8, 0.8), t);
    if (kind < 0.45) {
      const n = 2 + ((Math.random() * 4) | 0), len = R(0.045, 0.08), gap = R(0.04, 0.11);
      for (let k = 0; k < n; k++) { const s = t + k * (len + gap), fk = base * (1 + k * R(-0.03, 0.05));
        f.setValueAtTime(fk * 0.8, s); f.exponentialRampToValueAtTime(fk * 1.25, s + len);
        a.setValueAtTime(0, s); a.linearRampToValueAtTime(amp, s + 0.008); a.linearRampToValueAtTime(0, s + len); }
      return n * (len + gap);
    }
    if (kind < 0.75) {
      const len = R(0.14, 0.22), f1 = base * 0.85, f2 = f1 * R(0.78, 0.88);
      for (const [s, fk] of [[t, f1], [t + len + 0.06, f2]]) {
        f.setValueAtTime(fk, s); f.exponentialRampToValueAtTime(fk * 1.04, s + len);
        a.setValueAtTime(0, s); a.linearRampToValueAtTime(amp * 0.7, s + 0.03); a.setValueAtTime(amp * 0.7, s + len - 0.04); a.linearRampToValueAtTime(0, s + len); }
      return 2 * len + 0.06;
    }
    const n = 8 + ((Math.random() * 8) | 0), step = R(0.024, 0.036), up = R(1.1, 1.2);
    a.setValueAtTime(0, t); a.linearRampToValueAtTime(amp * 0.6, t + 0.02);
    for (let k = 0; k < n; k++) f.setValueAtTime(base * (k % 2 ? up : 1), t + k * step);
    a.setValueAtTime(amp * 0.6, t + n * step - 0.03); a.linearRampToValueAtTime(0, t + n * step);
    return n * step;
  }
  function cricketAt(c, t, amp) {
    laid.cricket++;
    const len = R(0.11, 0.16), b = c.g.gain;
    b.setValueAtTime(0, t); b.linearRampToValueAtTime(amp, t + 0.012); b.setValueAtTime(amp, t + len - 0.015); b.linearRampToValueAtTime(0, t + len);
  }
  function lay() {
    const now = ac.currentTime, end = now + LOOK;
    if (lv.fire > 0.005) { if (ev.pop < now) ev.pop = now + R(0.01, 0.1);
      while (ev.pop < end) { popAt(ev.pop); const r = Math.random(); ev.pop += r < 0.2 ? R(0.008, 0.03) : r < 0.9 ? R(0.05, 0.3) : R(0.3, 0.9); } }
    if (lv.water > 0.005) { if (ev.bub < now) ev.bub = now;
      while (ev.bub < end) { bubAt(ev.bub); ev.bub += R(0.05, 0.16); } }
    if (lv.rain > 0.02) { if (ev.drip < now) ev.drip = now + R(0, 0.1);
      while (ev.drip < end) { dripAt(ev.drip); ev.drip += R(0.03, 0.3) / (0.4 + lv.rain); } }
    if (lv.birds > 0.02) { if (ev.bird < now) ev.bird = now + R(0.5, 3);
      while (ev.bird < end) { const v = g.voices[0].busy <= ev.bird ? g.voices[0] : g.voices[1].busy <= ev.bird ? g.voices[1] : null;
        if (!v) { ev.bird += 0.4; continue; }
        const d = phrase(v, ev.bird); v.busy = ev.bird + d + 0.05; ev.bird += d + R(0.5, 4) / (0.35 + lv.birds) * (Math.random() < 0.25 ? 0.3 : 1); } }
    for (const c of g.crick) {
      if (lv.crickets <= 0.02) { c.next = 0; continue; }
      if (c.next < now) c.next = now + R(0, c.every);
      while (c.next < end) { cricketAt(c, c.next, 1); c.next += Math.random() < 0.06 ? R(1.5, 4.5) : c.every * R(0.96, 1.04); }
    }
  }

  // ---------------------------------------------------------------- cues
  /* a soft bell: the note with a quiet octave and a fainter twelfth over it, each dying away a little faster than the one below */
  function bell(t, f, a, dec, att) {
    for (const [m, k] of [[1, 1], [2, 0.22], [3, 0.07]]) {
      const s = ac.createOscillator(), e = ac.createGain(); s.type = 'sine'; s.frequency.value = f * m;
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a * k, t + att); e.gain.exponentialRampToValueAtTime(0.0001, t + dec / m);
      s.connect(e); e.connect(g.cue); s.start(t); s.stop(t + dec / m + 0.05);
    }
  }
  function pluckAt(t, f, a, dec) {
    const s = ac.createOscillator(), lp = ac.createBiquadFilter(), e = ac.createGain();
    s.type = 'triangle'; s.frequency.value = f; lp.type = 'lowpass';
    lp.frequency.setValueAtTime(f * 5, t); lp.frequency.exponentialRampToValueAtTime(f * 1.2, t + dec * 0.6);
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a, t + 0.004); e.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    s.connect(lp); lp.connect(e); e.connect(g.cue); s.start(t); s.stop(t + dec + 0.05);
  }
  function cue(kind) {
    if (!ac || !g || ac.state !== 'running') return false;
    const t = ac.currentTime + 0.02;
    if (kind === 'idea') { bell(t, 659.26, 0.11, 1.6, 0.012); bell(t + 0.17, 987.77, 0.09, 2.1, 0.012); }   /* E5 then B5 */
    else if (kind === 'first') bell(t, 587.33, 0.05, 1.3, 0.04);   /* D5, slower to speak and quieter */
    else if (kind === 'bright') { pluckAt(t, 784, 0.1, 0.4); pluckAt(t + 0.05, 1174.7, 0.06, 0.45); }   /* G5 and the D6 above */
    else pluckAt(t, 587.33, 0.09, 0.25);
    if (DEBUG) console.log('[sound] cue ' + kind);
    return true;
  }

  // ---------------------------------------------------------------- what is heard, worked out from the game ten times a second
  function lightAt(tod) {   /* as view.js: 0 = full day, 1 = full night */
    if (tod < 0.06) return 1 - tod / 0.06; if (tod < 0.6) return 0; if (tod < 0.76) return (tod - 0.6) / 0.16; if (tod < 0.94) return 1; return 1 - (tod - 0.94) / 0.12;
  }
  /* the ground round the middle of the view: running water (not ice), how wooded it is, and burning land */
  function scan(W) {
    const N = W.N, r = Math.round(clamp(2.5 + 2 / Math.max(0.2, inp.zv), 3, 9)), x0 = Math.floor(inp.cx), y0 = Math.floor(inp.cy);
    let wS = 0, wX = 0, tS = 0, tN = 0, bS = 0;
    for (let y = y0 - r; y <= y0 + r; y++) { if (y < 0 || y >= N) continue;
      for (let x = x0 - r; x <= x0 + r; x++) { if (x < 0 || x >= N) continue;
        const dx = x + 0.5 - inp.cx, dy = y + 0.5 - inp.cy, d2 = dx * dx + dy * dy; if (d2 > r * r) continue;
        const i = y * N + x, k = 1 / (1 + d2 / 4);
        if (W.water[i] === 1) { if (!W.tempAt || W.tempAt(i) >= -3) { wS += k; wX += k * (dx - dy); } }
        else if (W.tree) { tS += W.tree[i] * k; tN += k; }
        if (W.burn && W.burn[i] > 0) bS += k * Math.min(1, W.burn[i]);
      } }
    inp.water = clamp(wS / 5, 0, 1); inp.trees = tN ? clamp(tS / tN, 0, 1) : 0; inp.burn = clamp(bS / 2, 0, 1);
    waterPanV = wS > 0.01 ? clamp(wX / wS / r, -1, 1) * 0.7 : 0;
  }
  function levels(G) {
    const W = G.W, S = W.S, T = S.tribe, cv = document.getElementById('cv'), cam = G.cam;
    const sp = (document.getElementById('bSpeed') || {}).textContent || '1x';
    inp.speed = sp === 'II' ? 0 : parseFloat(sp) || 1;
    /* the middle of the view, as a cell: the inverse of isoX and isoY (cellAt in view.js), a little below the screen's middle,
       where the camera puts what it follows (people and things stand up from their tiles) */
    if (cv && cv.width && cam) {
      const dpr = cv.width / (cv.clientWidth || cv.width), ox = G.isoX(0, 0), oy = G.isoY(0, 0), hw = G.isoX(1, 0) - ox, hh = G.isoY(1, 0) - oy;
      const wx = cam.x + cv.width / cam.z / 2, wy = cam.y + cv.height / cam.z / 2 + 24, u = (wx - ox) / hw, v = (wy - oy) / hh;
      inp.cx = (u + v) / 2; inp.cy = (v - u) / 2; inp.zv = cam.z / dpr;
      /* the fire's place, as view.js sets it: the camp's middle and a little off */
      const fx = T.x + 1.05, fy = T.y + 0.65; inp.dFire = Math.hypot(inp.cx - fx, inp.cy - fy);
      const sx = ((fx - inp.cx) - (fy - inp.cy)) * hw * cam.z / dpr; firePanV = clamp(sx / ((cv.clientWidth || 400) / 2), -1, 1) * 0.6;
    }
    if (nUpd % 5 === 0) scan(W);
    /* night, as the view draws it; when days fly by (16x and faster) the light flickers, so the sound takes a day's mean darkness */
    const frac = G.tickFrac || 0;
    inp.dark = inp.speed >= 16 ? 0.37 : lightAt((((S.tickNo % DAY) + frac) / DAY));
    inp.air = S.air || 0; inp.ph = ((((S.cal || 0) - 0.08) % 1) + 1) % 1;
    inp.precip = S.precip > 0 ? 0.4 + 0.6 * clamp((S.precip * 0.6 * (W.TPY || 24) / (S.rainY || 1) - 0.6) / 0.8, 0, 1) : 0;
    inp.snowy = S.sky ? S.sky === 'snow' : inp.air < 0;
    /* the fire burns as the view shows it: people about, fire known, and lately cooked on or dark */
    inp.lit = !!((S.popPeople > 0 || T.huts > 0) && T.skills && T.skills.fire && (S.t - (T.fireT || -9) < 0.12 || inp.dark > 0.2));
    const zv = inp.zv, zoomK = clamp((zv - 0.2) / 1.3, 0.08, 1.2), localK = clamp(0.35 + 0.55 * zv, 0.4, 1), pk = inp.precip;
    const near = 1 / (1 + Math.pow(inp.dFire / 2.2, 2));
    lv.fire = clamp(Math.max(inp.lit ? near * zoomK : 0, inp.burn * zoomK * 1.3), 0, 1);
    const cold = 1 - smooth(-4, 12, inp.air), open = 1 - clamp(inp.trees * 1.6, 0, 1), high = 1 - smooth(0.5, 1.6, zv);
    lv.wind = clamp(0.12 + 0.38 * cold + 0.22 * open + 0.18 * high + 0.2 * pk, 0, 1);
    lv.rain = inp.snowy ? 0 : pk; lv.snow = inp.snowy ? pk : 0;
    lv.water = inp.water * localK;
    const season = smooth(0.1, 0.17, inp.ph) * (1 - smooth(0.58, 0.66, inp.ph));
    lv.birds = season * (1 - smooth(0.15, 0.5, inp.dark)) * (1 - 0.85 * pk) * (0.5 + 0.5 * clamp(inp.trees * 2, 0, 1)) * localK;
    lv.crickets = smooth(9, 15, inp.air) * smooth(0.35, 0.75, inp.dark) * (1 - pk) * localK;
  }
  function news(S) {
    const L = S.log; if (!L) return; if (logSeen > L.length) logSeen = L.length;
    const T = S.tribe; let sk = 0; for (const k in (T.skills || {})) if (T.skills[k]) sk++;
    const grew = T === lastTribe && lastSkills >= 0 && sk > lastSkills; lastSkills = sk; lastTribe = T;
    while (logSeen < L.length) {
      const e = L[logSeen++]; if (!e || !e.first) continue;
      if (e.band !== undefined && e.band !== -1 && e.band !== (S.watch || 0)) continue;   /* only the news the view tells */
      if (cueQ.length < 3) cueQ.push(grew || /worked it out\.|as if someone had shown it\./.test(e.text || '') ? 'idea' : 'first');
    }
  }
  /* a level is steered toward its new value only when that value has moved, so the audio clock's list of changes stays short */
  const aimed = {};
  function aim(k, prm, v, tau) { if (aimed[k] !== undefined && Math.abs(aimed[k] - v) < 1e-4) return; aimed[k] = v; prm.setTargetAtTime(v, ac.currentTime, tau); }
  function apply(now) {
    aim('amb', g.amb.gain, inp.running ? 1 : PAUSED_K, inp.running ? 0.5 : 0.6);
    if (now > gustNext) { gustT = R(0.1, 1); gustNext = now + R(2000, 7000); }
    gust += (gustT - gust) * 0.06; flick += (R(0.75, 1.1) - flick) * 0.3;
    aim('fire', g.fire.gain, lv.fire * MAX.fire, 0.25); if (lv.fire > 0.005) aim('bed', g.fireBed.gain, 0.5 * flick, 0.08);
    if (g.firePan.pan) aim('firePan', g.firePan.pan, Math.round(firePanV * 50) / 50, 0.25);
    aim('wind', g.wind.gain, lv.wind * MAX.wind * (0.55 + 0.45 * gust), 0.4);
    aim('windF', g.windF.frequency, Math.round(260 + 520 * gust * (0.6 + 0.4 * lv.wind)), 0.5);
    aim('rain', g.rain.gain, lv.rain * MAX.rain, 1.5); aim('snow', g.snow.gain, lv.snow * MAX.snow, 1.5);
    aim('water', g.water.gain, lv.water * MAX.water, 0.4); if (g.waterPan.pan) aim('waterPan', g.waterPan.pan, Math.round(waterPanV * 50) / 50, 0.5);
    aim('birds', g.birds.gain, lv.birds * MAX.birds, 1.2); aim('crickets', g.crickets.gain, lv.crickets * MAX.crickets, 1.2);
    lay();
    if (cueQ.length && now >= cueAt && now >= lastPluck + 300) { cue(cueQ.shift()); cueAt = now + 1500; }
  }
  function update() {
    const G = game; if (!G || !G.W || !G.W.S || !G.W.S.tribe) return;
    const S = G.W.S, now = performance.now(); nUpd++;
    /* is time going? the step count and the fraction of the next step stand still when paused, at speed 0 or under the opening card */
    const key = S.tickNo + (G.tickFrac || 0); if (key !== lastKey) { lastKey = key; lastRun = now; }
    inp.running = now - lastRun < 450;
    news(S);
    const live = on && ac && g && ac.state === 'running';
    if (!live && !DEBUG) { cueQ.length = 0; return; }
    levels(G);
    if (live) apply(now); else cueQ.length = 0;
    if (DEBUG && live && g.meters) meter();
    if (DEBUG && nUpd % 20 === 0) console.log('[sound] ' + JSON.stringify(info()));
  }

  // ---------------------------------------------------------------- the page: the button, the panel's cards, hiding
  function show() {
    const b = document.getElementById('bSound'); if (!b) return;
    b.textContent = '\u266a'; b.classList.toggle('off', !on);   /* off: struck through and faded (index.html), which reads in every font */
    b.title = on ? 'Sound is on: tap for quiet' : 'Sound is off: tap for sound'; b.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  function setOn(v) {
    try { if (silentEl) { if (v) { const q = silentEl.play(); if (q && q.catch) q.catch(noop); } else silentEl.pause(); } } catch (e) { /* none */ }
    /* muted, Eden gives the phone's sound back to whatever else is playing; unmuted, it takes the playback session again */
    try { if (navigator.audioSession) navigator.audioSession.type = v ? 'playback' : 'auto'; } catch (e) { /* not there */ }
    on = !!v; show();
    try { localStorage.setItem('eden.sound', on ? 'on' : 'off'); } catch (e) { /* not remembered */ }
    if (on) { unlock(); if (g) { g.master.gain.setTargetAtTime(0.8, ac.currentTime, 0.05); const p = ac.resume(); if (p && p.then) p.then(() => { if (on) cue('pluck'); }, noop); } }
    else if (ac) { if (g) g.master.gain.setTargetAtTime(0, ac.currentTime, 0.04); setTimeout(() => { if (!on && ac) { const p = ac.suspend(); if (p && p.catch) p.catch(noop); } }, 250); }
  }
  /* debug only: each meter read ten times a second, summed over two seconds */
  function meter() {
    for (const k in g.meters) { g.meters[k].getFloatTimeDomainData(g.buf); const a = g.acc[k]; let s = 0;
      for (let i = 0; i < g.buf.length; i++) { const v = g.buf[i]; s += v * v; if (v > a.p) a.p = v; else if (-v > a.p) a.p = -v; }
      a.s += s / g.buf.length; a.n++; }
    if (nUpd % 20) return;
    const db = v => v > 1e-6 ? Math.round(20 * Math.log10(v)) : '-inf';
    for (const k in g.acc) { const a = g.acc[k]; g.last[k] = db(Math.sqrt(a.s / (a.n || 1))) + '/' + db(a.p); a.s = 0; a.n = 0; a.p = 0; }
  }
  function info() {
    const r = x => Math.round(x * 1000) / 1000, o = { ctx: ac ? ac.state : 'none', on, running: inp.running, speed: inp.speed,
      at: { cx: r(inp.cx), cy: r(inp.cy), zoom: r(inp.zv), dFire: r(inp.dFire), lit: inp.lit, dark: r(inp.dark), air: r(inp.air), season: r(inp.ph), precip: r(inp.precip), snowy: inp.snowy, trees: r(inp.trees), water: r(inp.water), burn: r(inp.burn) },
      level: {}, gain: {}, active: [], laid };
    for (const k in lv) { o.level[k] = r(lv[k]); if (lv[k] > 0.02) o.active.push(k); }
    if (g) {
      o.gain.amb = r(g.amb.gain.value); o.gain.master = r(g.master.gain.value);
      for (const k in lv) o.gain[k] = Math.round(g[k].gain.value * 10000) / 10000;
      if (g.meters) o.dbfs = g.last;   /* loudness of each layer over the last two seconds: rms / peak, in dB below full scale */
    }
    return o;
  }

  for (const k of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(k, unlock, { capture: true, passive: true });
  /* a tap on a card plucks; if the pair it made worked (the message turns 'ok'), the pluck is a brighter one */
  document.addEventListener('click', e => {
    const c = e.target && e.target.closest && e.target.closest('#deck .card'); if (!c) return;
    tapAt = performance.now();
    setTimeout(() => { const bright = okAt >= tapAt; okAt = 0; lastPluck = performance.now(); cue(bright ? 'bright' : 'pluck'); }, 0);
  }, true);
  document.addEventListener('visibilitychange', () => {
    try { if (silentEl) { if (document.hidden || !on) silentEl.pause(); else { const q = silentEl.play(); if (q && q.catch) q.catch(noop); } } } catch (e) { /* none */ }
    if (!ac) return; const p = document.hidden ? ac.suspend() : on ? ac.resume() : null; if (p && p.catch) p.catch(noop);
  });
  function hookPage() {
    const b = document.getElementById('bSound'); if (b) { b.addEventListener('click', () => setOn(!on)); show(); }
    const m = document.getElementById('dMsg');
    if (m && window.MutationObserver) new MutationObserver(() => { if (m.classList.contains('ok')) { okAt = performance.now(); if (okAt - tapAt > 400) { lastPluck = okAt; cue('bright'); } } }).observe(m, { attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hookPage); else hookPage();
  /* view.js is added to the page only once the sprites are in, so the game is waited for */
  (function wait() {
    const G = window.EdenGame;
    if (!G || !G.W || !G.W.S) { setTimeout(wait, 500); return; }
    game = G; logSeen = (G.W.S.log || []).length; build(); setInterval(update, 100);
  })();
  window.EdenSound = { info, cue, toggle: () => setOn(!on), get on() { return on; } };
})();
