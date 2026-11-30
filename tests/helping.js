// Unit checks for the helping hand, the asks at the fire and the fire's visions. Loaded before tests/invariants.js, which runs them
// with the other unit checks (window.EdenUnits). Each returns '' when it holds, or what went wrong.
(function () {
'use strict';
var UNITS = window.EdenUnits = window.EdenUnits || [];
var OPT = function (land, more) { var o = { resettle: true, startT: 0.3, dayCycle: 4, family: true, yearK: 3, land: land || 'plains', size: 96, age: 'wood' }, k; for (k in more || {}) o[k] = more[k]; return o; };
var people = function (W) { return W.S.agents.filter(function (a) { return a.alive && a.d.people; }); };
var hashOf = function (W) { var h = 2166136261, i, j, s; for (i = 0; i < W.S.log.length; i++) { s = W.S.log[i].t.toFixed(4) + W.S.log[i].text; for (j = 0; j < s.length; j++) { h ^= s.charCodeAt(j); h = Math.imul(h, 16777619); } } return (h >>> 0) + ':' + W.S.log.length + ':' + W.S.popPeople; };
window.EdenHelp = { OPT: OPT, people: people, hashOf: hashOf };

UNITS.push(['the hand at a building: timber set on a plot goes into the build, a touch puts the stage up, and nothing rises without its timber; those it is for are glad', function () {
  var W = Eden.create(2, OPT('plains', { invent: 'hand' })), S = W.S, T = S.tribe, G = W.G, out = [], i, s = null, r;
  T.skills.hut = true;
  for (i = 0; i < 24 * 12 && !s; i++) { W.tick(); s = T.sites.filter(function (q) { return q.kind === 'hut' && q.stage === 0; })[0]; }
  if (!s) return 'no hut was begun in 12 years to try';
  for (i = 0; i < 3; i++) { r = G.tend(s.x, s.y); if (!r || r.k !== 'cleared') break; }   /* any trees on the plot come down first */
  s.wood = 0; s.work = 0; s.stage = 0; r = G.tend(s.x, s.y);
  if (!r || r.k !== 'wants' || !(r.wood > 0) || s.stage !== 0) out.push('a touch on a plot with no timber gave ' + JSON.stringify(r));
  var who = people(W).filter(function (a) { return a.house === s.id || a.id === s.forId; })[0], t0 = who ? who.trust || 0 : 0, piles0 = S.piles.length;
  r = G.drop({ k: 'pile', kind: 'wood', amt: 5 }, s.x, s.y);
  if (!/laid|stage/.test(r) || Math.abs(s.wood - 2) > 1e-6) out.push('five logs set on the plot: ' + r + ', ' + s.wood + ' of them in the build');
  if (S.piles.length !== piles0 + 1) out.push('the logs left over do not lie beside the plot');
  for (i = 0; i < 4 && s.stage === 0; i++) G.tend(s.x, s.y);
  if (s.stage !== 1) out.push('four touches with the timber there did not put the first stage up (work ' + s.work + ')');
  if (who && !(who.trust > t0)) out.push(who.name + ', whose hut it is, trusts no more for a stage put up (' + t0 + ' -> ' + who.trust + ')');
  r = G.tend(s.x, s.y); if (!r || r.k !== 'wants') out.push('the second stage went up without timber: ' + JSON.stringify(r));
  var n0 = S.log.length; r = G.drop({ k: 'tree', amt: 1, fruit: 0 }, s.x, s.y); for (i = 0; i < 4 && s.stage < 2; i++) G.tend(s.x, s.y);
  if (s.stage !== 2) out.push('a whole tree set on the plot, and touches, did not finish the hut (stage ' + s.stage + ', wood ' + s.wood + ')');
  if (!(S.stat.handBuilt > 0 && S.stat.handHauled >= 4)) out.push('the hand\'s work is not counted');
  return out.join('; ');
}]);
UNITS.push(['the hand gathers: fruit touched is in the store and gone from the bough; a lot nearly ripe is reaped into its owner\'s larder and gives nothing more at the harvest; a green crop is left; meat and logs at a door are that household\'s', function () {
  var W = Eden.create(2, OPT('plains')), S = W.S, T = S.tribe, G = W.G, N = W.N, out = [], i, j, r;
  for (i = 0; i < 24 * 30; i++) W.tick();
  /* fruit */
  var fj = -1; for (j = 0; j < N * N; j++) if (W.fruit[j] > 0.3 && !W.water[j] && !W.field[j]) { fj = j; break; }
  if (fj < 0) { for (i = 0; i < 24 * 3 && fj < 0; i++) { W.tick(); for (j = 0; j < N * N; j++) if (W.fruit[j] > 0.3 && !W.water[j] && !W.field[j]) { fj = j; break; } } }
  if (fj < 0) out.push('no fruit hanging anywhere to try');
  else { var f0 = W.fruit[fj], s0 = T.store; r = G.tend(fj % N, (fj / N) | 0);
    if (!r || r.k !== 'pick' || W.fruit[fj] !== 0 || Math.abs(T.store - s0 - f0 * 1.6) > 1e-4) out.push('fruit ' + f0.toFixed(2) + ' touched: ' + JSON.stringify(r) + ', store ' + s0.toFixed(2) + ' -> ' + T.store.toFixed(2));
    r = G.tend(fj % N, (fj / N) | 0); if (r && r.k === 'pick') out.push('the same bough gave fruit twice'); }
  /* a crop */
  G.teach('farm'); var ft = -1, tries = 0, green = false;
  for (i = 0; i < 24 * 9 && ft < 0; i++) { W.tick(); if (!T.sown || T.resting) continue; for (j = 0; j < N * N && ft < 0; j++) if (W.field[j] && W.grass[j] > 0.3 && T.sites.some(function (q) { return q.id === W.owner[j]; })) {
      r = G.tend(j % N, (j / N) | 0); tries++; if (r && r.k === 'green') { green = true; break; } if (r && r.k === 'reap') ft = j; else break; } }
  if (ft < 0) out.push('no lot could be reaped in 9 years (' + tries + ' tries)');
  else { if (!green && T.cropWarm < 5.6 * 0.7) out.push('a crop was reaped while still green');
    var h = T.sites.filter(function (q) { return q.id === r.home; })[0]; if (!h || !(r.amt > 0)) out.push('the reaping went to nobody: ' + JSON.stringify(r));
    if (W.grass[ft] > 0.11) out.push('the reaped tile still stands in crop');
    r = G.tend(ft % N, (ft / N) | 0); if (!r || r.k !== 'bare') out.push('the same lot was reaped twice: ' + JSON.stringify(r)); }
  /* at a door */
  var d = T.sites.filter(function (q) { return q.members > 0 && W.BUILDINGS[q.kind].room && q.stage >= W.BUILDINGS[q.kind].stages.length && !q.upon && Math.max(Math.abs(q.x - T.x), Math.abs(q.y - T.y)) > 1; })[0];
  if (!d) out.push('no lived-in home to try a door');
  else { var l0 = d.larder || 0, u0 = d.fuel || 0, st = T.store, w0 = T.wood; r = G.drop({ k: 'pile', kind: 'meat', amt: 2 }, d.x, d.y); if (r !== 'larder' || Math.abs((d.larder || 0) - l0 - 2) > 1e-6 || T.store !== st) out.push('meat at a door: ' + r + ', larder ' + l0.toFixed(2) + ' -> ' + (d.larder || 0).toFixed(2));
    r = G.drop({ k: 'pile', kind: 'wood', amt: 1 }, d.x, d.y); if (r !== 'hearth' || !(d.fuel > u0) || T.wood !== w0) out.push('logs at a door: ' + r + ', fuel ' + u0 + ' -> ' + d.fuel); }
  return out.join('; ');
}]);
UNITS.push(['the hand and the beasts: a wild beast touched runs and nothing else; a wolf sent from among the people is a gift to those near; a cow touched is milked once a day; a grazer set down in the pen is kept; a touch on a person or on bare ground does nothing', function () {
  var W = Eden.create(2, OPT('plains')), S = W.S, T = S.tribe, G = W.G, out = [], i, r;
  for (i = 0; i < 24 * 20; i++) W.tick();
  var deer = S.agents.filter(function (a) { return a.alive && !a.d.people && !a.tame && !a.d.eats.meat && a.d.mass >= 3; })[0] || G.place('deer', T.x + 20, T.y + 6);
  var x0 = deer.x, y0 = deer.y, e0 = deer.e; r = G.tend(0, 0, deer.id);
  if (!r || r.k !== 'shoo' || !deer.alive || deer.e !== e0 || (deer.x === x0 && deer.y === y0)) out.push('a deer touched: ' + JSON.stringify(r) + ', moved ' + (deer.x - x0) + ',' + (deer.y - y0));
  var P = people(W), near = P.filter(function (a) { return a.age > 12; })[0]; near.x = T.x; near.y = T.y; near.trust = 0; near.faith = 0;
  var wolf = G.place('wolf', T.x + 2, T.y + 1); r = G.tend(0, 0, wolf.id);
  if (!r || !r.pred || !(near.trust > 0)) out.push('a wolf sent off from the fire: ' + JSON.stringify(r) + ', trust of one beside it ' + near.trust);
  if (Math.max(Math.abs(wolf.x - T.x), Math.abs(wolf.y - T.y)) < 3) out.push('the wolf did not go');
  var cow = G.place('cow', T.x + 1, T.y + 1); cow.tame = true; cow.e = 0.8; var st0 = T.store; r = G.tend(0, 0, cow.id);
  if (!r || r.k !== 'milk' || !(T.store > st0)) out.push('a tame cow touched: ' + JSON.stringify(r));
  r = G.tend(0, 0, cow.id); if (!r || r.k !== 'dry') out.push('the cow was milked twice in a day: ' + JSON.stringify(r));
  if (G.tend(0, 0, near.id) !== null) out.push('a touch on a person did something');
  /* the pen */
  T.skills.herd = true; T.sites.push({ id: S.nextId++, x: T.x + 18, y: T.y + 18, kind: 'pen', stage: 1, wood: 3, stone: 0, larder: 0, members: 0, cold: 0, hunger: 0, fuel: 0, lit: -1, was: '', upon: 0 });
  var wild = G.place('deer', T.x + 30, T.y + 30); r = G.setDown(wild, T.x + 18, T.y + 19);
  if (r !== 'penned' || !wild.tame) out.push('a deer set down at the pen: ' + r + ', tame ' + wild.tame);
  var w2 = G.place('wolf', T.x + 30, T.y + 30); G.setDown(w2, T.x + 18, T.y + 19); if (w2.tame) out.push('a wolf set down at the pen was kept');
  return out.join('; ');
}]);
UNITS.push(['asks at the fire: a believer whose house has nothing asks for food and is answered by meat at the door (trust rises, it is told); an ask left alone lapses and that person waits longer; one they meet themselves is not credited; a wolf sent off and a missed child set down at the door end those asks; never more than three stand open', function () {
  var W = Eden.create(2, OPT('valley', { human: 6, startWith: ['fire'] })), S = W.S, T = S.tribe, G = W.G, out = [], i, r;
  for (i = 0; i < 24 * 30; i++) W.tick();
  var homes = T.sites.filter(function (q) { return q.members > 0 && W.BUILDINGS[q.kind].room && !q.upon && Math.max(Math.abs(q.x - T.x), Math.abs(q.y - T.y)) > 1; });
  var grownOf = function (h) { return people(W).filter(function (a) { return a.house === h.id && a.age >= 13 && a.age < 44; })[0]; };
  homes = homes.filter(grownOf).sort(function (p, q) { return q.members - p.members || p.id - q.id; }); if (homes.length < 4) return 'only ' + homes.length + ' lived-in homes with a grown person at year 30';
  /* a lean time for the whole place (a house going short while its neighbours have food is fed by them, and asks nobody) */
  var starve = function () { T.sites.forEach(function (q) { q.larder = 0; q.mix = {}; }); T.store = 0; T.mix = {}; T.cropWarm = Math.min(T.cropWarm, 0); people(W).forEach(function (b) { b.e = 0.32; b.joy = 0.8; }); };   /* and no harvest comes in meanwhile */
  var believe = function (a) { a.faith = 0.9; a.trust = 0.5; a.pleaTick = undefined; a.unheard = 0; a.joy = 0.8; return a; };   /* glad enough to wish for nothing */
  var open = function () { return G.pleas(); }, mine = function (a) { return open().filter(function (p) { return p.who === a.id; })[0]; };
  if (open().length || S.stat.pleas) out.push('someone asked before anyone believed');
  /* food, answered */
  var h1 = homes[0], a1 = believe(grownOf(h1)); for (i = 0; i < 20 && !mine(a1); i++) { starve(h1); W.tick(); }
  var p1 = mine(a1); if (!p1 || p1.kind !== 'food' || !/door/.test(p1.say)) return 'a believer in a house with nothing did not ask for food: ' + JSON.stringify(open());
  if (!S.log.some(function (e) { return e.text.indexOf(a1.name + ' has come to the fire to ask') === 0; })) out.push('the ask was not told');
  var t0 = a1.trust; a1.x = h1.x; a1.y = h1.y; r = G.drop({ k: 'pile', kind: 'meat', amt: h1.members * 2 }, h1.x, h1.y);
  if (r !== 'larder' || mine(a1) || S.stat.pleasHeard !== 1 || !(a1.trust > t0) || a1.heard !== 1) out.push('meat at the door of one who asked: ' + r + ', heard ' + S.stat.pleasHeard + ', trust ' + t0 + ' -> ' + a1.trust);
  if (!/Food was left at/.test(S.log[S.log.length - 1].text)) out.push('the answer was not told: ' + S.log[S.log.length - 1].text);
  /* food, left alone: it lapses, and they wait longer before asking again */
  if (S.ask) G.answer('Someone');
  var h2 = homes[1], a2 = believe(grownOf(h2)); for (i = 0; i < 20 && !mine(a2); i++) { starve(h2); W.tick(); }
  if (!mine(a2)) out.push('the second believer did not ask'); var t2 = a2.trust;
  for (i = 0; i < 30 && mine(a2); i++) { starve(h2); W.tick(); }
  if (mine(a2) || !(S.stat.pleasLapsed >= 1) || a2.unheard !== 1 || !(a2.trust < t2)) out.push('an ask left alone for ' + i + ' steps: still open ' + !!mine(a2) + ', unheard ' + a2.unheard + ', trust ' + t2 + ' -> ' + a2.trust);
  for (i = 0; i < 16; i++) { starve(h2); W.tick(); if (mine(a2)) { out.push('unheard, they asked again after only ' + (i + 1) + ' steps'); break; } }
  /* met by themselves */
  var h3 = homes[2], a3 = believe(grownOf(h3)), self0 = S.stat.pleasSelf || 0, heard0 = S.stat.pleasHeard; for (i = 0; i < 20 && !mine(a3); i++) { starve(h3); W.tick(); }
  if (mine(a3)) { var t3 = a3.trust; T.sites.forEach(function (q) { q.larder = (q.members || 0) * 3; q.mix = {}; }); W.tick(); if (mine(a3) || !((S.stat.pleasSelf || 0) > self0) || S.stat.pleasHeard !== heard0 || a3.trust > t3) out.push('a house that fed itself: open ' + !!mine(a3) + ', credited to the hand ' + (S.stat.pleasHeard - heard0)); }
  else out.push('the third believer did not ask');
  /* a wolf among the houses at nightfall */
  if (S.ask) G.answer('Someone'); T.pleas.length = 0; believe(a1); var wolf = null, isDrive = function (p) { return p.kind === 'drive'; };
  for (i = 0; i < 24 && !open().some(isDrive); i++) { if ((S.tickNo + 1) % 4 === 3) { wolf = G.place('wolf', h1.x + 2, h1.y + 2); wolf.e = 1; } W.tick(); }
  if (!open().some(isDrive)) out.push('nobody asked for a wolf among the houses at night to be sent away'); else { var hd = S.stat.pleasHeard; var wid = open().filter(isDrive)[0].about; for (i = 0; i < 4 && open().some(isDrive); i++) G.tend(0, 0, wid);
    /* a wolf shut in by the fence cannot run far: lifted and set down well away, it is gone all the same */
    if (open().some(isDrive)) G.setDown(S.agents.filter(function (b) { return b.id === wid; })[0], Math.min(W.N - 2, T.x + 30), T.y);
    if (open().some(isDrive) || S.stat.pleasHeard !== hd + 1) out.push('the wolf sent off, then set down far away: the ask still stands, or was not counted as answered (' + JSON.stringify(open()) + ', heard ' + hd + ' -> ' + S.stat.pleasHeard + ', wolf alive ' + S.agents.some(function (b) { return b.id === wid && b.alive; }) + ')'); }
  S.agents.forEach(function (b) { if (b.sp === 'wolf') b.alive = false; });
  /* never more than three */
  T.pleas.length = 0; homes.forEach(function (h) { var g = grownOf(h); if (g) believe(g); }); var most = 0;
  for (i = 0; i < 24; i++) { homes.forEach(starve); W.tick(); most = Math.max(most, open().length); }
  if (most > 3 || most < 2) out.push('with ' + homes.length + ' believing houses hungry, ' + most + ' asks stood open at once');
  /* it is plain data: a saved world carries its asks */
  var W2 = Eden.load(W.save()); if (JSON.stringify(W2.G.pleas()) !== JSON.stringify(open())) out.push('the asks did not come back from a save');
  return out.join('; ');
}]);
UNITS.push(['someone cut off by water at nightfall is asked for, and set down at their door is brought home: a gift to them, not a fright', function () {
  var W = Eden.create(3, OPT('valley', { human: 6, startWith: ['fire'] })), S = W.S, T = S.tribe, G = W.G, N = W.N, out = [], i, j;
  for (i = 0; i < 24 * 24; i++) W.tick();
  var kid = people(W).filter(function (c) { return c.age >= 1 && c.age < W.SPECIES.human.mature - 0.5 && c.house && people(W).some(function (m) { return (m.id === c.mom || m.id === c.dad) && m.house === c.house; }); })[0];
  if (!kid) return 'no child with a parent at home to try';
  if (kid.age < 4) kid.age = 5;   /* old enough to be on its own feet */
  var par = people(W).filter(function (m) { return (m.id === kid.mom || m.id === kid.dad) && m.house === kid.house; })[0], hk = T.sites.filter(function (q) { return q.id === kid.house; })[0];
  par.faith = 0.9; par.trust = 0.5; par.joy = 0.8;
  /* ground on another piece of land than the door, far from the fire: tried until a night finds the child still there */
  var m0 = W.mass[hk.y * N + hk.x], spots = []; for (j = 0; j < N * N && spots.length < 60; j += 97) if (!W.water[j] && W.mass[j] !== m0 && Math.max(Math.abs(j % N - T.x), Math.abs(((j / N) | 0) - T.y)) > 10) spots.push(j);
  if (!spots.length) return 'no ground across the water from the houses to try';
  var mine = function () { return G.pleas().filter(function (p) { return p.who === par.id && p.kind === 'lost'; })[0]; }, pl = null, at = -1;
  for (i = 0; i < spots.length && !pl; i++) { at = spots[i]; for (j = 0; j < 5 && !pl; j++) { kid.x = at % N; kid.y = (at / N) | 0; kid.e = 0.9; W.tick(); pl = mine(); } }
  if (!pl) return 'a child put across the water on ' + spots.length + ' spots was home by night each time, or was not asked for';
  if (pl.about !== kid.id || !/cannot come home/.test(pl.say)) out.push('the ask: ' + JSON.stringify(pl));
  var kt = kid.trust || 0, hl = S.stat.pleasHeard || 0; G.setDown(kid, hk.x, hk.y + 1);
  if (mine() || (S.stat.pleasHeard || 0) !== hl + 1 || !((kid.trust || 0) > kt)) out.push('the child set down at the door: ask still open ' + !!mine() + ', child\'s trust ' + kt + ' -> ' + kid.trust);
  /* lifted and set down anywhere else, with nobody asking: a fright, as before */
  var k2 = kid.trust; G.setDown(kid, hk.x + 6, hk.y + 6); if (!(kid.trust < k2)) out.push('a child moved for no reason was not frightened');
  return out.join('; ');
}]);
UNITS.push(['what the fire shows: an idea taught to one who does not fear the hand is begun at once and built, and it is told; one the hand has harmed learns it and holds back; a thing in common (a well) is begun without waiting for food to spare; nothing rises without timber', function () {
  var mk = function () { var W = Eden.create(1, OPT('valley', { human: 6, startWith: ['fire'], invent: 'hand' })), i; for (i = 0; i < 8; i++) W.tick(); return W; }, out = [], i;
  var grown = function (W) { return people(W).filter(function (a) { return a.age >= 13 && a.age <= 60; }); };
  var teach = function (W, need, have) { var T = W.S.tribe; T.need[need] = 3; return W.G.combine(need, have); };
  /* a roof, shown to people who have no cause to fear */
  var W = mk(), S = W.S, T = S.tribe; T.skills.tent = true;
  var r = teach(W, 'cold', 'wood'); if (!r.ok || r.k !== 'hut') return 'cold and wood did not teach huts here: ' + r.say;
  var V = T.vision; if (!V || V.what !== 'hut' || V.id !== r.id || !/saw it in the fire, and will not wait/.test(r.say)) out.push('no vision of a hut after it was shown: ' + JSON.stringify(V) + ' / ' + r.say);
  var fxs = S.fx.filter(function (f) { return f.kind === 'vision'; }); if (fxs.length !== 1 || !fxs[0].acts || fxs[0].what !== 'hut') out.push('the fire\'s showing was not passed to the view: ' + JSON.stringify(fxs));
  var begunAt = -1, doneAt = -1, t0 = S.tickNo, n0 = S.log.length;
  for (i = 0; i < 4 * 30 && doneAt < 0; i++) { W.tick(); if (begunAt < 0 && T.vision && T.vision.begun) begunAt = S.tickNo - t0; if (!T.vision && (S.stat.visionsBuilt || 0) > 0) doneAt = S.tickNo - t0; }
  if (begunAt < 0 || begunAt > 8) out.push('the hut was not begun within two days of the showing (begun after ' + begunAt + ' steps)');
  if (doneAt < 0) out.push('the hut the fire showed was not standing 30 days later (vision ' + JSON.stringify(T.vision) + ', wood ' + T.wood.toFixed(1) + ')');
  var told = S.log.slice(n0).map(function (e) { return e.text; }).join(' | ');
  if (!/has gone out to begin the hut the fire showed/.test(told) || (doneAt >= 0 && !/The hut the fire showed to .* stands/.test(told))) out.push('the beginning or the finishing was not told: ' + told.slice(0, 200));
  if (!T.sites.some(function (q) { return q.kind === 'hut' && q.stage >= 2; }) && doneAt >= 0) out.push('told as standing, but no hut stands');
  /* the same, shown to one the hand has harmed */
  var W2 = mk(), T2 = W2.S.tribe; T2.skills.tent = true; grown(W2).forEach(function (a) { a.trust = -0.6; a.faith = 0.5; });
  var r2 = teach(W2, 'cold', 'wood'); if (!r2.ok || !T2.skills.hut) out.push('one who fears the hand did not learn the idea: ' + r2.say);
  if (T2.vision || !/fears what showed it/.test(r2.say)) out.push('one who fears the hand set out to build at once: ' + JSON.stringify(T2.vision) + ' / ' + r2.say);
  /* a well: begun though there is no food to spare */
  var W3 = mk(), S3 = W3.S, T3 = S3.tribe; T3.skills.tent = true; T3.skills.hut = true; for (i = 0; i < 24 * 2; i++) W3.tick();
  if (!T3.sites.some(function (q) { return W3.BUILDINGS[q.kind].room && q.stage >= W3.BUILDINGS[q.kind].stages.length; })) out.push('no roof stood after two years to try a well');
  else { T3.store = 0; T3.mix = {}; T3.sites.forEach(function (q) { q.larder = Math.min(q.larder || 0, 0.2); q.mix = {}; });
    var r3 = teach(W3, 'water', 'earth'); if (!r3.ok || r3.k !== 'well') out.push('water and earth did not teach the well: ' + r3.say);
    else { var b3 = -1; for (i = 0; i < 12 && b3 < 0; i++) { W3.tick(); if (T3.vision && T3.vision.begun) b3 = i; } var ws = T3.sites.filter(function (q) { return q.kind === 'well'; })[0];
      if (b3 < 0 || !ws) out.push('the well was not begun within three days, with no food to spare (vision ' + JSON.stringify(T3.vision) + ')');
      else { /* no timber anywhere: the plot waits */ W3.G.fell(ws.x, ws.y, 200); S3.piles.length = 0; T3.wood = 0; ws.wood = 0; ws.stage = 0; ws.work = 0; for (i = 0; i < 16; i++) { T3.wood = 0; S3.piles.length = 0; W3.tick(); }
        if (ws.stage > 0) out.push('the well went up with no timber in the land'); } } }
  /* an idea that is not a thing to build shows nothing to begin */
  var W4 = mk(), T4 = W4.S.tribe, r4 = null, k4 = ''; W4.RECIPES.some(function (row) { if (W4.BUILDINGS[row.k] || row.k === 'bridge' || row.k === 'palisade' || Object.keys(W4.BUILDINGS).some(function (b) { return W4.BUILDINGS[b].needsIdea === row.k; }) || !W4.HAVES[row.have].has(T4) || T4.skills[row.k]) return false;
    T4.need[row.need] = 9; var q = W4.G.combine(row.need, row.have); if (q.ok) { r4 = q; k4 = row.k; return true; } return false; });
  if (r4 && (T4.vision || /will not wait/.test(r4.say))) out.push(k4 + ' is not a thing to build, yet someone set out to build it');
  return out.join('; ');
}]);
UNITS.push(['the ladder of roofs: six kinds, each warmer and holding more than the last; a step whose know-how is missing is passed over; households rebuild their own roofs, several at once; logs set at a door begin a rebuilding; a longhouse only for seven under one roof; a building\'s card says who lives there and what it could become; a roof finished is told to the view and gladdens its people', function () {
  var W = Eden.create(2, OPT('valley', { human: 6, startWith: ['fire'] })), S = W.S, T = S.tribe, G = W.G, B = W.BUILDINGS, out = [], i;
  var rooms = Object.keys(B).filter(function (k) { return B[k].room; });
  if (rooms.join(',') !== 'tent,aframe,hut,pithouse,house,longhouse') out.push('the ladder is ' + rooms.join(','));
  for (i = 1; i < rooms.length; i++) if (!(B[rooms[i]].roof < B[rooms[i - 1]].roof) || !(B[rooms[i]].holds > B[rooms[i - 1]].holds)) out.push(rooms[i] + ' is no warmer or no roomier than ' + rooms[i - 1]);
  T.skills.hut = true; for (i = 0; i < 24 * 8; i++) W.tick();
  var homes = function () { return T.sites.filter(function (q) { return B[q.kind].room && q.members > 0 && !q.upon && q.stage >= B[q.kind].stages.length && Math.max(Math.abs(q.x - T.x), Math.abs(q.y - T.y)) > 1; }); };
  var hs = homes().filter(function (q) { return q.kind === 'hut'; }); if (hs.length < 3) return 'only ' + hs.length + ' huts stand at year 8 (' + T.sites.map(function (q) { return q.kind; }).join(',') + ')';
  /* a step passed over, and taken once its knack is known */
  var h = hs[0], c = G.site(h.id); if (c.next) out.push('a hut with nothing better known could become ' + c.next);
  if (c.later !== 'pithouse' || c.laterNeeds.join(',') !== 'pits') out.push('the card of a hut names what comes next as ' + c.later + ' wanting ' + c.laterNeeds.join(','));
  if (!c.people.length || !c.people[0].name || c.holds !== 6 || !c.home) out.push('the card of a lived-in hut: ' + JSON.stringify(c).slice(0, 160));
  T.skills.house = true; c = G.site(h.id); if (c.next !== 'house') out.push('with houses known and pits not, a hut would become ' + c.next);
  T.skills.pits = true; c = G.site(h.id); if (c.next !== 'pithouse') out.push('with pits known, a hut would become ' + c.next + ', not a pit house first');
  T.skills.pits = false;
  /* content under their roof: nothing is begun; logs at the door begin it */
  hs.forEach(function (q) { q.cold = 0; q.larder = Math.max(q.larder || 0, q.members * 3); }); for (i = 0; i < 4; i++) { hs.forEach(function (q) { q.cold = 0; }); W.tick(); }
  if (hs.some(function (q) { return q.was; })) out.push('a household warm enough under its hut began to rebuild it');
  c = G.site(h.id); if (c.nextState !== 'content') out.push('the card of a warm hut says ' + c.nextState);
  var who = people(W).filter(function (a) { return a.house === h.id; })[0], t0 = who.trust || 0, r = G.drop({ k: 'tree', amt: 1, fruit: 0 }, h.x, h.y);
  if (r !== 'rebuild' || h.kind !== 'house' || h.was !== 'hut' || !(h.wood > 0)) out.push('a tree set at the door of a hut: ' + r + ', now a ' + h.kind + ' from ' + h.was + ' with ' + h.wood + ' timber');
  if (!(who.trust > t0)) out.push('the household whose rebuilding the hand began trusts no more');
  if (people(W).some(function (a) { return a.house === h.id; }) === false) out.push('the household was put out of a roof being rebuilt');
  S.fx.length = 0; for (i = 0; i < 30 && h.stage < 3; i++) { var q = G.tend(h.x, h.y); if (q && q.k === 'wants') G.drop({ k: 'pile', kind: q.wood > 1e-6 ? 'wood' : 'stone', amt: 3 }, h.x, h.y); }
  var fx = S.fx.filter(function (f) { return f.kind === 'hut' && f.id === h.id; })[0];
  if (h.stage !== 3 || h.was) out.push('the house was not finished by the hand (stage ' + h.stage + ')'); else if (!fx || fx.from !== 'hut' || fx.what !== 'house' || !fx.who) out.push('the finished house was not told to the view: ' + JSON.stringify(fx));
  /* cold, and able to feed themselves: each household sees to its own, several at once */
  var rest = hs.slice(1); rest.forEach(function (q) { q.cold = 1; q.larder = q.members * 4; }); var most = 0;
  for (i = 0; i < 12; i++) { rest.forEach(function (q) { if (!q.was) { q.cold = 1; q.larder = Math.max(q.larder, q.members * 2); } }); people(W).forEach(function (a) { a.e = Math.max(a.e, 0.8); }); W.tick(); most = Math.max(most, rest.filter(function (q) { return q.was === 'hut'; }).length); }
  if (most < 2) out.push('with ' + rest.length + ' cold households able to rebuild, at most ' + most + ' roof was being rebuilt at once');
  /* a longhouse wants seven under the roof */
  if (G.site(h.id).next) out.push('a house of ' + h.members + ' could already become ' + G.site(h.id).next);
  var m0 = h.members; h.members = 7; c = G.site(h.id); h.members = m0; if (c.next !== 'longhouse') out.push('a house of seven would become ' + (c.next || 'nothing'));
  if (B.longhouse.holds < 12) out.push('a longhouse holds only ' + B.longhouse.holds);
  return out.join('; ');
}]);
UNITS.push(['the parts agree, and the hand cannot break the world: whatever a building wants to be known is taught by some row or known from the start; every ask names a want the hand can meet; two thousand touches and settings-down at random give only answers the view knows, and leave no store or larder below nothing, no building beyond its last stage, nobody in two places', function () {
  var W = Eden.create(2, OPT('valley', { human: 6, startWith: ['fire'], invent: 'hand' })), S = W.S, T = S.tribe, G = W.G, B = W.BUILDINGS, N = W.N, out = [], i, k;
  var taught = {}; W.RECIPES.forEach(function (r) { taught[r.k] = true; }); Object.keys(T.skills).forEach(function (q) { taught[q] = taught[q] || T.skills[q] === true || W.KNACKS[q] !== undefined; });
  for (k in B) ['needsIdea', 'also', 'after'].forEach(function (f) { var id = B[k][f]; if (id && !taught[id] && !W.IDEAS[id] && id !== 'herd') out.push(   /* herding is not taught: it begins when a motherless young beast is taken in (strays, or hunters bringing one home) */ 'the ' + k + ' wants ' + id + ', which nothing teaches'); });
  var meets = { home: 1, drive: 1, food: 1, wood: 1, build: 1, beast: 1, pet: 1, tree: 1 }; W.PLEA_KINDS.forEach(function (p) { if (!meets[p.want]) out.push('the ask ' + p.k + ' wants "' + p.want + '", which the hand has no way to give'); });
  /* a seeded hand, so a failure can be found again */
  var seed = 12345, rnd = function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }, pick = function (a) { return a[(rnd() * a.length) | 0]; };
  ['tent', 'hut', 'house', 'fish', 'hunt', 'gather', 'store', 'farm', 'herd', 'well', 'pottery', 'cord', 'pits'].forEach(function (q) { T.skills[q] = true; });
  var seenT = {}, seenD = {}, held = null, bad = function (what) { if (out.length < 8) out.push(what + ' (touch ' + i + ', step ' + S.tickNo + ')'); };
  for (i = 0; i < 2000; i++) {
    if (i % 5 === 0) W.tick();
    var P = S.agents.filter(function (a) { return a.alive; }), near = rnd() < 0.7, x = Math.max(0, Math.min(N - 1, near ? T.x + ((rnd() * 25) | 0) - 12 : (rnd() * N) | 0)), y = Math.max(0, Math.min(N - 1, near ? T.y + ((rnd() * 25) | 0) - 12 : (rnd() * N) | 0)), site = T.sites.length && rnd() < 0.35 ? pick(T.sites) : null; if (site) { x = site.x; y = site.y; }
    var what = rnd(), r;
    if (what < 0.4) { var b = rnd() < 0.3 && P.length ? pick(P) : null; r = b ? G.tend(0, 0, b.id) : G.tend(x, y); if (r) { seenT[r.k] = 1; if (W.TEND_KINDS.indexOf(r.k) < 0) bad('a touch gave "' + r.k + '", which is not a known answer'); } }
    else if (what < 0.6) { if (!held) held = G.pick(x, y); }
    else if (what < 0.85) { var h = held || pick([{ k: 'pile', kind: 'wood', amt: 2 }, { k: 'pile', kind: 'stone', amt: 1 }, { k: 'pile', kind: 'meat', amt: 2 }, { k: 'tree', amt: 0.8, fruit: 0.2 }, { k: 'water' }]); held = null; if (h.k === 'fire' && rnd() < 0.8) h = { k: 'water' };   /* fire mostly kept in hand, or the valley burns and nothing else is tried */
      r = G.drop(h, x, y); seenD[r] = 1; if (r !== '' && W.DROP_KINDS.indexOf(r) < 0) bad('a ' + h.k + ' set down gave "' + r + '", which is not a known answer'); }
    else if (P.length) { var c = pick(P); if (!c.held) G.setDown(c, x, y); }
    if (i % 25 === 0) { if (!(T.store >= -1e-6) || T.store !== T.store) bad('the store holds ' + T.store); if (!(T.wood >= -1e-6) || !(T.stone >= -1e-6)) bad('timber ' + T.wood + ', stone ' + T.stone);
      T.sites.forEach(function (q) { var K = B[q.kind]; if (!K) return bad('a site of kind ' + q.kind); if (q.stage > K.stages.length || q.stage < 0 || q.stage !== q.stage) bad('a ' + q.kind + ' at stage ' + q.stage + ' of ' + K.stages.length); if ((q.larder || 0) < -1e-6 || q.larder !== q.larder && q.larder !== undefined) bad('a larder of ' + q.larder); if (q.wood < -1e-6 || q.stone < -1e-6 || (q.fuel || 0) < -1e-6) bad('a ' + q.kind + ' with timber ' + q.wood + ', stone ' + q.stone + ', fuel ' + q.fuel);
        var o = G.site(q.id); if (!o) bad('no card for a ' + q.kind); else if (o.next && !B[o.next]) bad('a card promising a ' + o.next); });
      P.forEach(function (a) { if (a.x !== a.x || a.x < 0 || a.y < 0 || a.x >= N || a.y >= N) bad(a.name + ' at ' + a.x + ',' + a.y); if (a.d.people && a.e !== a.e) bad(a.name + ' with no measure of hunger'); if (W.water[a.y * N + a.x] && a.d.people && !a.held) bad(a.name + ' standing in water'); });
      (T.pleas || []).forEach(function (p) { if (!S.byId.get(p.who)) bad('an ask by nobody'); }); if ((T.pleas || []).length > 3) bad((T.pleas || []).length + ' asks open'); }
  }
  for (i = 0; i < 24 * 2; i++) W.tick();   /* and the world goes on afterwards */
  if (!S.log.length || S.tickNo < 400) out.push('the world did not go on');
  var kindsT = Object.keys(seenT).length, kindsD = Object.keys(seenD).length; if (kindsT < 6 || kindsD < 6) out.push('the random hand met only ' + kindsT + ' kinds of touch and ' + kindsD + ' of setting down: ' + Object.keys(seenT).join(',') + ' / ' + Object.keys(seenD).join(','));
  return out.join('; ');
}]);
UNITS.push(['a world the hand never touches is as it was: the new touch, asks and visions change nothing by being there', function () {
  /* the histories of three small worlds with no hand in them. Taken again on 2026-11-30, when the ladder of roofs and households rebuilding their own
     changed every history on purpose; from here on they change only when the simulation itself is meant to */
  var KNOWN = { 'valley:1': '1714188452:38:3', 'forest:2': '2891530540:64:6', 'lakeland:3': '1100109586:28:2' }, out = [], k;
  for (k in KNOWN) { var p = k.split(':'), W = Eden.create(+p[1], { resettle: true, startT: 0.3, dayCycle: 4, family: true, land: p[0] }), i; for (i = 0; i < 24 * 25; i++) W.tick(); var h = hashOf(W);
    if (KNOWN[k] && h !== KNOWN[k]) out.push(k + ' ran to ' + h + ', not ' + KNOWN[k]); if (!KNOWN[k]) out.push(k + ' has no record: ' + h);
    if (W.S.agents.some(function (a) { return a.faith > 0; }) || (W.S.tribe.pleas || []).length || W.S.stat.pleas) out.push(k + ': belief or an ask in a world the hand never touched'); }
  return out.join('; ');
}]);
})();
