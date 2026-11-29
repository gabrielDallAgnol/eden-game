# Eden: the matrix, final version

**Status (2026-11-28): design only, nothing in it is built.** It refers to working notes kept outside the repository (`matrix-v2.md`, the two critiques, `sim-audit.md`, `design-patterns.md`); the research it rests on is `docs/MAKING-HISTORY.md`. Line numbers name `src/sim.js` at commit 823bdb6.

What the people feel, what they have at hand, and what they can work out from the two. Written 2026-11-28 for the owner, and for whoever builds it.

This is the second version (`matrix-v2.md`) with the two critiques applied: `critique-history.md` (60 points on history) and `critique-play.md` (32 points on play, the project's rules and whether it can be built). What changed is listed in "Corrections applied", near the end. What I did not take, and why, is in "Critique not taken", at the very end.

It also rests on `history.md`, `sim-audit.md` and `design-patterns.md` in this folder. Line numbers are `src/sim.js` at HEAD `823bdb6` (the file has not changed since `185d4ab`). I opened every line named in section 8. **Nothing in the repository was changed, and no new runs were made.** Every number from the game comes from the audit's probe (13 worlds, 60 years each). Counts of rows come from a script over the tables below (`tools/count.py` in this folder).

## The short version

- **The era.** From a band at a fire to a timber farming village, like the first farmers of Europe around 5000 BCE. Every row is something people really did before metal, except the cart and the plough, kept and marked as the very edge of the age.
- **The band starts with what every band of our kind had:** fire, spears, stone tools, cord, birch tar to fix a blade in a handle, hides worn and sewn with an awl, hide tents, bedding and burial. In the game, fire, cord and tar are known from the start. Only later things are found.
- **Today:** 10 things, 13 wants, 24 rows. 20 of them work in the game as it starts. 15% of want + thing pairs fit. Floods have no answer.
- **Proposed:** 24 things (plus 1 event card, later), 15 wants, 118 want + thing rows, of which 113 work in the Wood Age, and 22 thing + thing rows. 28% of the pairs fit, not all of them.
- **Many paths.** In the full plan every want has 3 or more rows (median 6) and most have several different ideas (median 4). After the first slice every want that exists has 2 or more rows (median 3).
- **The land picks the first answer.** Bark huts in the forest. Reed huts and cooking pots by the lake. Pit houses in the hills. Fields where wild grain grows, or where a farming neighbour trades seed.
- **Made things become cards:** cord and tar (from the start), then the axe, baskets and pots. Cord is the hub: nets, hare nets, bows, sledges, capes and lashed bridges all use it.
- **Thing + thing, with no want.** A child at play (aged 2 to 12) or a fed, curious grown person handles two things. That makes something new (fired clay, a needle, a basket) or a noticing (one answer then needs a third less want, and its card is marked). Play never answers a want by itself.
  - In the guided game it has its own "Play" switch, so a change of mind is never a try.
  - A yearly sighting in the chronicle hints at a pair. Nothing is learned unless the player shows it.
- **First slice: four steps, each its own commit and its own 100-year table.**
  - 55 new want + thing rows and 9 thing + thing rows.
  - 11 of today's rows put right.
  - 13 new cards and 1 new want ("Failed hunts").
  - Every effect is one line at a line of `sim.js` that already exists, or reuses something already drawn (the pile dwellings by the water). No new buildings, no new drawings.
- **Left out:** metal, masonry, lime and writing, by the age cap. Boats, dogs and salt wait, because the simulation cannot show them honestly yet. So do water vessels, until carrying water costs something.

---

## 1. The concept

Eden covers the longest chapter of human making. It runs from a band of eight at a fire, as people lived for tens of thousands of years, to a timber village of fields, herds and pots, like those of Europe's first farmers around 5000 BCE.

The band starts as every band of our kind did, long before the game begins. It keeps fire, hunts with wooden spears and flaked stone, twists cord, glues blades into handles with birch tar, scrapes hides and wears them, sleeps on bedding it renews, and buries its dead. None of that is a discovery in the game. Everything after it is found by somebody, because a want pressed and the stuff to answer it lay at hand:

- huts of bark, reeds or turf; walls daubed with clay; floors on posts;
- fitted clothes sewn with a needle, capes of bast;
- nets, harpoons, spear-throwers and bows;
- smoke, pits, fermented fish and pots to keep food;
- axes of ground stone, flint or antler; sledges;
- fields, herds, milk and cheese; wells; palisades.

The story follows real history:

- people settled before they farmed, and stored food before they sowed it;
- in Europe, they fired clay figures twenty thousand years before they made pots;
- the first pots, in East Asia, were for cooking fish, not for storing;
- they met the same want with whatever their land gave: bone on the steppe, mud by the rivers, timber in the woods;
- Europe's first farmers mostly came from elsewhere, with their seed and their cattle, and foragers took up farming from them.

The game folds forty thousand years into about a hundred game years. So the order of steps is kept true, but the pace is not. Catching a calf and herding it at once folds centuries of taming into a moment. The game stops where metal, dressed stone and writing begin.

| Where the game sits in time | What belongs there | In the game |
|---|---|---|
| The baseline: what every band had before 50,000 years ago | fire, spears, flaked stone, cord, birch tar, worn hides, bedding, burial, heat-treated stone, care of the injured | fire, cord and tar known from the start; the rest is already inside today's numbers (see section 9) |
| The start: a band of the Upper Palaeolithic or Mesolithic | hide tents, hunting parties, snare lines | tents known, snares already set every morning |
| The middle: settled foragers (Natufian, Mesolithic, Jōmon) | huts, needles, nets, harpoons, bows, smoking, pits, fired clay, the first pots, cemeteries | most of the new rows |
| The end: the first farmers (Linear Pottery, about 5500 to 4900 BCE) | fields, cattle, milk, wells, longhouses, palisades, granaries, ground stone axes | farm, herd, well, house, palisade, granary, cheese, axe |
| The very edge (about 4000 to 3500 BCE) | the ard plough, the wheel, both drawn by oxen | the plough and the cart: kept, marked as the edge |
| Beyond the cap | metal, dressed stone and lime, writing | tools, masonry and concrete answer "an age after wood" |

---

## 2. Things: the cards in "They have"

Four groups. A card shows only while its thing is really at hand, by a rule read from the world. Every rule is a plain count or a fixed flag, with no chance in it, because the view asks every 600 ms (audit §7.5). The answers are worked out once per tick and kept for that tick (`S.tickNo`), so the panel and the quick player do not scan the land over and over.

**Key:** the last column says in which step of the first slice the card arrives (section 8), or "next" or "later". "Answers" lists the wants a thing answers; "play" means it is also used in thing + thing rows.

### From the land

| Card | At hand when | Early in | Late or rare in | Answers | Arrives |
|---|---|---|---|---|---|
| wood | 1 timber in store, or 3 tiles of trees above 0.5 within 14 (as today) | forest, valley, lakeland | highland, open plains | cold, crowd, hunger, hunt, rot, far water, wolves, toil, wading, floods, counting, dark; play | today |
| bark | 6 tiles of trees above 0.5 within 10: a real wood close by | forest, valley | plains, highland, open lakeshore | cold, rot, far water, dark; play | step 1 |
| stone | 1 stone in store, or 2 tiles of rock within 16 (as today), or a ford within 16 (river cobbles) | highland, valley | forest and lakeland (2 to 4 rock tiles), plains (1). Cobbles help them | cold, crowd, hunger, hunt, rot, far water, toil, grief, wading, dark; play | today; cobbles in step 1 |
| flint | a rock tile within 24 that the land's hash marks as flint (1 in 3 of rock tiles, fixed when the land is made, as herbs are), **or** a friendly band within reach that has flint at hand (exchange; goodwill over 0.1 and fires within `BAND_REACH`, as for ideas passing at 2744). A band that founds a new fire is usually within reach of the old one, so it keeps its source | highland | forest, lakeland, plains: once they meet a band that has it | hunger, toil; play | step 2 |
| earth | always (a digging stick) | everywhere | none | cold, hunt, rot, far water, wolves, grief, fever, floods | today, renamed from "earth and clay" |
| clay | 4 tiles within 10 of stone-free low ground by open water (bank above 0.6, rock below 0.1, below level 4), in a stretch of shore that holds clay: a fixed hash over 8-by-8 blocks keeps 1 block in 2. Clay beds are patchy, so one shore has it and the next has gravel | lakeland, valley, river plains | highland, dry plains, and half of all shores | cold, crowd, hunger, rot, fever, counting, quarrels; play | step 1 |
| water | a well, or any water within 20 (as today) | nearly all lands | dry uplands | hunger, fever; play | today |
| reeds | 4 land tiles within 14 that touch water, lie below level 4, and are wet (soil above 0.9) or grassy (above 0.2) | lakeland, valley, plains by rivers (52 to 137 such tiles in the probe) | highland; forest away from water | cold, hunger, wading, dark; play | step 1 |
| fibre | 6 tiles of grass above 0.4 within 12 (nettle, sedge), or 3 tiles of trees above 0.2 by water within 14 (lime and willow bast). Grass dies back under snow; each morning that fibre is at hand is recorded (`T.fibreT`), and things made of it count as at hand for a year after | everywhere in the warm months | bare highland in winter (the card greys, it does not vanish) | cold, hunger, toil; play | step 2 |
| herbs | someone knows a herb, or a gatherer above skill 1.2 (as today) | after the first sickness | none | failed hunts, grief, fever | today |
| seed | grain put by (store or a larder above 0.2), **or** 4 tiles of wild grain within 12 (open ground: trees below 0.3, below level 5, fertility above 0.5, and 1 in 3 such tiles by a fixed hash), **or** a friendly band within reach that farms (grain by exchange). Fruit and greens no longer count | plains and valleys with wild grain; any band beside farmers | forest with no open ground; highland | hunger, rot, grief, quarrels; play | today, rule changed in step 1 |
| nuts | fruit and roots put by above 0.5, or 2 trees in fruit within 14 (the part of today's seed rule that was fruit). The long word is "nuts, acorns and roots" | forest, valley | highland, open plains | hunger, rot; play | step 2 |

### From beasts

| Card | At hand when | Early in | Late or rare in | Answers | Arrives |
|---|---|---|---|---|---|
| hide | the band's hide count. Each big beast hunted, culled or killed adds its skin (mass ÷ 4.5: a deer 1, a cow 1.5); a snared hare adds 0.1; a wolf killed now gives its pelt. Hides rot unworked: 40% a year. The card shows at 1 and stays until the count falls below 0.5, so it does not blink | herders (26 to 159 beasts culled in 60 years); snaring lands (47 to 908 hares) | lands where the hunt fails (34 of 34 parties failed in highland 2) | cold, rot, far water, toil; play | step 2 (counted from step 1) |
| bone | the band's bone count is 1 or more: the same kills. Bone keeps (5% lost a year) | the same, and for longer | none | cold, hunger, hunt, toil, counting, quarrels; play | step 1 |
| a tame beast | a tame beast nearly grown (as today). Rows that need pulling ask for a grown ox (cattle) | herders | many worlds never herd | hunger, toil, wolves | today |
| milk | anything ever milked (as today) | herders with cows | none | hunger, rot; play | today |
| dung | 3 tame beasts alive, or a pen standing with 2 in it | herders | none | cold, hunger; play | later |

Hides and bone go to the band of whoever made the kill (`S.byId.get(by).band`). Today a wolf killed inside `animal()` (1268) would credit band 0, whose turn the world's step runs in.

### From people

| Card | At hand when | Early in | Answers | Arrives |
|---|---|---|---|---|
| fire | fire is known (the founders know it) | from the start | hunger, rot, wolves, grief, wading (the dugout); play | today |
| a trusted elder | a grown person with 4 close friends (as today) | a band some years old | grief, quarrels | today |

### Made things: cards once made

| Card | At hand when | Comes from | Answers | Arrives |
|---|---|---|---|---|
| cord | cord is known (the founders know it) | the starting kit. In a world made without the kit: toil + fibre, or fibre + water at play | cold, hunger, failed hunts, toil, wading | step 1 |
| tar | tar is known, fire is known, and bark is at hand | the starting kit. Without it: bark + fire at play | hunger, far water, toil | step 2 |
| axe | the axe is known, and flint, stone or bone is at hand | toil + stone, flint, tar or bone | crowding, hunger, far water, floods | step 3 |
| basket | plaiting is known, and reeds or fibre are at hand | play (reeds + fibre, or bark + fibre) | hunger, far water, toil | step 4 |
| pots | 1 pot or more made | pottery | hunger, rot, far water | step 4 |

### An event card (later)

| Card | At hand when | Answers |
|---|---|---|
| a wolf pup | an orphaned wolf pup within 6 of the fire, or wolves that have fed at the midden for some years (tame wolves). This needs a dog to exist as a beast first (large) | failed hunts, wolves |

**How many at once.** After the first slice there are 23 thing cards. At the start a band has about 7 to 10 at hand: a forest band wood, bark, earth, water, fibre, nuts, fire, cord and tar; a highland band stone, flint, earth, water, fibre, fire and cord. By the middle years it has perhaps 12 to 16. The things row puts cards with open uses first and greys the spent ones (section 8, step 1 view), so the row stays readable.

---

## 3. Wants: the cards in "They feel"

Thirteen wants exist; two new ones can be measured honestly. Each want gets a short card word (`NEED_CARD`, 12 letters or fewer) and keeps its long phrase (`NEED_WORD`) for sentences, so four fit across a phone. The peaks are from the audit's 13 worlds.

**Want strengths follow each want's own scale.** No row needs more than the lowest peak seen for its want, and the hardest answers sit at about two-thirds of it. So every world can ripen every answer, and the simple ones ripen first. Rot is summed per head over ticks and runs to 12 to 41, so its answers sit at 3 to 8, not at 1 to 1.6 as today. All strengths are first guesses for the table to tune.

| Want | Card | How it is measured (line) | Peak seen | Answers in the matrix |
|---|---|---|---|---|
| cold | Cold | each person out in the cold, by how cold (2910) | 0.78 to 2.05 | hut (4 materials), house, daub walls, fitted clothes, capes (2), needle, thatch, dung fire |
| crowd | Crowding | households with no roof; grown children put out of a full house (870, 2523) | 1.7 to 3.7 | house (3 materials), longhouse |
| hunger | Hunger | people below 0.35 energy; deaths of hunger (2908, 1028) | 0.41 to 2.95 | farm, plough, irrigation, nets (3), harpoons, grinding stone (2), sickle (2), earth oven, pottery for cooking, cooking in pots, gathering baskets, soured milk, fish traps (2), weir, manure, clearing |
| **hunt** (new) | Failed hunts | +0.5 each time a hunting party breaks up without a kill (1698). Parties fail very often: 34 of 34 in highland 2, 49 of 57 in highland 1, 10 of 11 in forest 1 | estimated 0.6 to 2.7 at +0.5; to be measured | hare nets, spear-thrower, bow, pit traps, drive lanes, poisoned points, dog |
| spoil | Rot | food lost to rot, per head (2800) | 12 to 41 | smoking, storage pits (3), fermented fish, pottery, granary (2), cheese (2), drying racks, cold caches |
| water | Far water | the walk from the fire to water (measured once); fields dry at harvest (2541, 2695) | 0 to 14.2 | well (2), lined well, vessels (6, once carrying water costs something) |
| danger | Wolves | the threat: a person taken, howls, wolves in the camp, raids (2548) | 0 to 4.9 | watch fire, palisade, thorn ring, fold, ditch, dog |
| toil | Toil | each log felled and stone quarried without a cart (1476, 1481) | 2.0 to 13.8 | axe (ground, flaked or antler; 4 ways), sledge (3), carrying gear (3), cart, wedges |
| loss | Grief | each death not by a beast or by the hand (1029) | 3.7 to 18.9 | rites (5 ways), feast |
| sick | Fever | each death of fever (2874) | 1.7 to 13.0 | midden, medicine, clay floors, well |
| cross | Wading | trips that go round or through water (428) | 0 to 23.8 | bridge (2), stepping stones, raft, dugout, reed boat |
| flood | Floods | the fire's ground under water; each building the flood takes (2802, 2811) | 0 to 4.7 | floors on posts (2), high ground. Concrete is beyond the age |
| reckon | Counting | open debts over 8 (2544); from step 1 also each exchange between bands and each beast kept beyond 4 | 0 in every run (before the change) | tally sticks (wood, bone, clay tokens) |
| order | Quarrels | grudges, quarrel moves, unpaid debts (2547) | 0 to 1.53 | council, gifts, seals, feast |
| **dark** (new, next) | The dark | trips turned home by nightfall and hauls refused for the dark, per head (1555, 1512). 814 to 3,781 trips were cut short in 60 years | not measured yet | light (4 materials) |

Two wants that never rose are tuned in step 1, so their cards are not dead:

- **Counting** stays at 0 today. A village of this age counted herds and goods traded with others.
  - add 0.1 for each exchange with another band (2742);
  - add 0.02 for each tame beast kept beyond 4, at the autumn cull (2566);
  - tally sticks need 1.0 instead of 2.5.
- **Quarrels** never passed 1.53, and the council needs 2.0. The council comes down to 1.2.

Wants considered and left out:

| Considered | Why not |
|---|---|
| snow underfoot | snow does not slow walking in the sim (it only makes the tile 1 degree colder, line 501). It is counted inside cold |
| wet | it adds only about 5% to the cold felt out of doors |
| beasts in the crop | hedges already answer it on their own (`RAID_FENCE`) |
| meat rotting, apart from grain | it stays inside Rot. The answers differ by kind instead (smoking keeps meat, pits keep grain and nuts) |
| lean months | inside Hunger |
| long evenings | too soft to measure |
| thirst | the sim has no body water |
| fire taking roofs | it never happened in the probe |

---

## 4. The matrix

### 4.1 How to read it

Each cell is the idea a want and a thing teach together. Marks:

- `*` exists today; `*Δ` exists today and is changed in the first slice
- `●` new, in the first slice (the row tables say which step)
- `○` new, next: small, or only another pair for an idea that already exists
- `◇` new, later: needs a medium or large change
- `k` live only in a world made without the starting kit (the tests make such worlds)
- `†` beyond the Wood Age ("That belongs to an age after wood")

A pair can teach more than one idea, one after the other, as cold + stone already does (fire, then house). So toil + stone teaches the ground stone axe first and answers "an age after wood" only after that; toil + beast teaches the ox sledge and then the cart; danger + wood will teach the thorn ring and then the palisade.

### 4.2 The grid, part A: things from the land

| | wood | bark | stone | flint | earth | clay | water | reeds | fibre | herbs | seed | nuts |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Cold** | hut\* | hut● | fire k, house\*, masonry† | | hut● (pit house) | daub● | | hut●, thatch○ | capes● | | | |
| **Crowding** | house\* | | house● | | | house● (wattle and daub) | | | | | | |
| **Hunger** | weir◇ | | grinding stone● | sickle● | | pottery● (cooking) | nets●, irrigation\*Δ | fish traps◇ | nets● | | farm\*Δ | grinding stone● |
| **Failed hunts** | bow● | | drive lanes○ | | pit traps○ | | | | | poisoned points○ | | |
| **Rot** | granary\*Δ, drying racks○ | pits● | cold cache○ | | pits● | pottery\*Δ (moved from earth) | | | | | granary● | pits● |
| **Far water** | vessels○ (troughs) | vessels○ | well● (stone-lined) | | well\* | | | | | | | |
| **Wolves** | palisade\*Δ, thorn ring○ | | | | ditch◇ | | | | | | | |
| **Toil** | sledge● | | axe●, then tools† | axe● | | | | | cord k, carrying● | | | |
| **Grief** | | | rites\* | | rites● (burial ground) | | | | | rites\*Δ (flowers; was medicine) | feast◇ | |
| **Fever** | | | | | midden\* | clay floors● | well● | | | medicine\* | | |
| **Wading** | bridge\*; raft◇ (+ cord); dugout◇ (+ fire) | | stepping stones◇ | | | | | reed boat◇ | | | | |
| **Floods** | floors on posts● | | concrete† | | high ground● | | | | | | | |
| **Counting** | tallies\*Δ | | | | | tallies● (tokens) | | | | | | |
| **Quarrels** | | | | | | seals○ | | | | | feast◇ | |
| **The dark** | light○ (pine torches) | light○ (bark torches) | light○ (fat lamps) | | | | | light○ (reed torches) | | | | |

### 4.3 The grid, part B: beasts, people and made things

| | hide | bone | beast | milk | dung | fire | elder | cord | tar | basket | axe | pots | pup |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Cold** | fitted clothes● | needle● | | | dung fire◇ | | | capes● | | | | | |
| **Crowding** | | | | | | | | | | | longhouse◇ | | |
| **Hunger** | | harpoons● | plough\*Δ | soured milk○ | manure◇ | earth oven● | | nets● | sickle● | gathering●; fish traps◇ (+ water) | clearing◇ | cooking● | |
| **Failed hunts** | | spear-thrower● | | | | | | hare nets● | | | | | dog◇ |
| **Rot** | fermented fish● | | | cheese\*Δ | | smoking● | | | | | | cheese● | |
| **Far water** | vessels○ | | | | | | | | vessels○ | vessels○ | lined well○ | vessels○ | |
| **Wolves** | | | fold○ | | | watch fire● | | | | | | | dog◇ |
| **Toil** | carrying● | axe● (antler), wedges◇ | sledge●, then cart\*Δ | | | | | sledge● | axe● | carrying● | | | |
| **Grief** | | | | | | rites\* | rites● | | | | | | |
| **Fever** | | | | | | | | | | | | | |
| **Wading** | | | | | | | | bridge● | | | | | |
| **Floods** | | | | | | | | | | | floors on posts● | | |
| **Counting** | | tallies● | | | | | | | | | | | |
| **Quarrels** | | gifts● | | | | | council\*Δ | | | | | | |
| **The dark** | | | | | | | | | | | | | |

### 4.4 Every row

Columns:
- **Known first:** the means, checked exactly as today (`IDEAS[k].can`, plus the row's own `can` where one pair needs more than another). "kit" means the founders already know it; the check stays in the code, so a world made without the kit behaves right.
- **Want ≥:** how strongly the want must be felt.
- **Size:** none = data only; S = one or two lines at one existing line of `sim.js`; M = a new building row, loop or tile layer; L = new behaviour (routing over water, a new kind of beast).
- **State:** today; today, changed (step n); step 1 to 4 of the first slice; next; later; kit; beyond.

#### Cold

| # | Pair | Idea | Known first | Want ≥ | Real precedent | What it does in the sim | Size | State |
|---|---|---|---|---|---|---|---|---|
| C1 | cold + stone | fire | nothing | 0.2 | pyrite strike marks on Neanderthal tools, about 50,000 years ago. The hand's stone on stone stands for pyrite on flint | hearths burn fuel; shelter halved while lit | | today; kit (only in worlds made without fire) |
| C2 | cold + wood | hut | a tent made | 0.4 | brush huts at Ohalo II, about 23,000 years ago | roof 0.4 against the tent's 0.52 | | today |
| C3 | cold + bark | hut | a tent made | 0.4 | bark-covered lodges of the northern forests, Aboriginal bark shelters (ethnographic); a bark floor at Ulkestrup Lyng, about 7100 BCE (likely) | the hut; the chronicle and Town panel say "bark huts" | none | step 1 |
| C4 | cold + reeds | hut | a tent made | 0.4 | brush and grass huts at Ohalo II; reed houses of the Ma'dan marsh people (ethnographic) | the hut ("reed huts") | none | step 1 |
| C5 | cold + earth | hut (a pit house) | a tent made; poles: wood at hand, or 1 tile of trees above 0.2 within 14 (scrub), or bone at hand | 0.4 | sunk houses at Kostenki and Mal'ta, about 25,000 years ago, roofed on poles or mammoth bone; Jōmon pit houses | the hut ("pit houses") | none | step 1 |
| C6 | cold + stone | house | a hut made | 0.75 | stone-footed round houses of the Natufians, 12,500 to 9,500 BCE | roof 0.3, a stone footing, up to 2 floors | | today |
| C7 | cold + clay | daub walls | a hut made; wood or reeds at hand for the wattle | 0.6 | burnt daub with the marks of woven rods, Balkans, about 6000 BCE | the shelter value (`roof`) of huts and houses × 0.85, not tents (2835) | S | step 2 |
| C8 | cold + hide | fitted clothes | a needle | 0.55 | eyed needles from about 40,000 years ago, common in Europe by 25,000; fitted clothing implied by the Sunghir burials, about 34,000 years ago. Hides sewn with an awl are older, and are the baseline | out of doors, cold felt × 0.8 while the hide card is at hand (2904) | S | step 2 |
| C9 | cold + fibre | capes and leggings of bast and grass | cord (kit) | 0.45 | plant-fibre textiles at Pavlov and Dolní Věstonice (impressions, about 31,000 to 29,000 years ago); the string skirt of the Lespugue figure, about 25,000; Nahal Hemar, about 7000 BCE. Ötzi's grass cape is a late example | out of doors, cold felt × 0.9 while fibre was at hand within the year (2904). The better of clothes and capes applies, not both | S | step 2 |
| C10 | cold + bone | needle | flint or stone at hand | 0.5 | eyed bone needles, cut with a flint burin and ground on sandstone | a made thing: opens C8 | none | step 2 |
| C11 | cold + reeds | thatch (once huts are known) | huts; cord (kit) | 0.8 | reed and straw roofs of the Neolithic (inferred from roof pitch) | hut and house roofs × 0.9 (2835) | S | next |
| C12 | cold + dung | dung fire | a pen standing | 0.8 | dung burnt as fuel at Boncuklu (about 8300 to 7800 BCE), Pınarbaşı and Çatalhöyük (dung spherulites in hearths) | a hearth with no wood near takes fuel from the pen | M | later |
| C13 | cold + stone | masonry | tools, a house | 0.6 | | | | beyond |
| C14 | cold + cord | capes | fibre at hand | 0.45 | as C9 | as C9 | none | step 2 |

A reply with no idea, for the first pair most players try: **cold + fire** says "They have fire; the wind still finds them. Something to keep it in is wanting." It points to walls (step 1).

#### Crowding

| # | Pair | Idea | Known first | Want ≥ | Real precedent | What it does in the sim | Size | State |
|---|---|---|---|---|---|---|---|---|
| R1 | crowd + wood | house | a hut made | 0.8 | Linear Pottery longhouses, 5500 to 4900 BCE | as C6 | | today |
| R2 | crowd + stone | house | a hut made | 0.8 | Natufian stone footings | as C6 | none | step 1 |
| R3 | crowd + clay | house (wattle and daub) | a hut made; wood at hand | 0.8 | wattle-and-daub longhouses: a timber frame with a clay skin | as C6 | none | step 1 |
| R4 | crowd + axe | longhouse | a house made | 1.5 | Linear Pottery houses 20 to 45 m long, on split oak posts | a house holds one more household | M | later |

#### Hunger

| # | Pair | Idea | Known first | Want ≥ | Real precedent | What it does in the sim | Size | State |
|---|---|---|---|---|---|---|---|---|
| H1 | hunger + seed | farm | a roof | 0.15 | first sown cereals, Fertile Crescent, about 9500 BCE, where wild einkorn, emmer and barley grew. Europe's first farmers brought their seed with them | fields and the farmer's trade. The seed card no longer counts fruit (section 2) | | today, changed (step 1) |
| H2 | hunger + beast | plough | farming; a grown ox | 0.3 | ard marks under South Street long barrow, about 3500 BCE (the very edge). Only trained oxen drew the ard | harvest × 1.4 while a grown ox is kept. The workshop is no longer needed (2674) | S | today, changed (step 1) |
| H3 | hunger + water | irrigation | farming; water within 8 of a field | 0.3 | ditches at Choga Mami, about 6000 BCE, fed from a river. Europe's first farmers did not irrigate: this is an answer for dry lands | ditches dug from that water (or from the well, where there is one) keep fields wet | S | today, changed (step 1) |
| H4 | hunger + water | nets | cord (kit); water within 20 | 0.3 | willow-bast net at Antrea, about 8300 BCE | fish per trip × 1.4, and fishing valued × 1.4 so people choose it, while fibre was at hand within the year (1486, 1687). The row comes before irrigation's | S | step 2 |
| H5 | hunger + cord | nets | water within 20 | 0.3 | as H4 | as H4 | none | step 2 |
| H6 | hunger + stone | grinding stone | seed or nuts at hand | 0.4 | wild barley ground on a basalt slab at Ohalo II, about 23,000 years ago; starch of cattail and fern roots on grinders at Pavlov and Bilancino, about 30,000 (Revedin 2010) | a larder holding grain, or fruit and roots, feeds 0.1 more (759) | S | step 2 |
| H7 | hunger + flint | sickle | seed at hand (wild or sown) | 0.4 | blades with plant gloss at Ohalo II, about 23,000 years ago; Natufian bone sickles set with flint blades, on wild stands, before farming | greens and seed gathered from grass × 1.25 (1491); harvest × 1.15 (2674) | S | step 2 |
| H8 | hunger + tar | sickle | flint and seed at hand | 0.4 | as H7; blades set in tar | as H7 | none | step 2 |
| H9 | hunger + basket | gathering baskets | nothing | 0.25 | basket impressions at Pavlov, about 31,000 to 29,000 years ago | fruit and roots gathered × 1.25 while the basket card is at hand (1490) | S | step 4 |
| H10 | hunger + basket + water | fish traps | a basket; water | 0.4 | wicker fish traps at Zamostje (Mesolithic) | each morning a household by water may find fish in its trap, as the snares do (2879) | M | later |
| H11 | hunger + wood | fish weir | the axe; a ford within 20 | 0.5 | hazel stake weirs at Spencer Dock, Dublin, about 6000 BCE, cut with stone axes | more fish per trip at the weir's ford; how fast fish regrow is unchanged | M | later |
| H12 | hunger + pots | cooking in pots | pottery | 0.3 | pots at Ōdai Yamamoto I, about 16,500 years ago; fish fats in Incipient Jōmon pots of 15,000 to 11,800 years ago (Craig 2013) | a household with a pot: food feeds 0.1 more (759) | S | step 4 |
| H13 | hunger + milk | soured milk | herding; pots made or hides at hand | 0.3 | milk fats in pots, northwest Anatolia, 7th millennium BCE (Evershed 2008). Most adults could not digest fresh milk; lactase persistence spread after 3000 BCE | soured, the milk is food the grown can eat: milk taken per cow × 1.5 (1461) | S | next |
| H14 | hunger + dung | manure | farming; a pen | 0.5 | raised nitrogen in early farmers' grain (Bogaard 2013) | fertility comes back on fields within 10 of the pen | M | later |
| H15 | hunger + axe | clearing the woods for fields | farming; fire | 0.6 | how the first farmers opened Europe's forest | a household may sow a felled stand | M | later |
| H16 | hunger + bone | harpoons and leisters | water within 20 | 0.3 | about 200 barbed antler points at Star Carr, about 9000 BCE; Mesolithic leisters; shell fish-hooks at Sakitari, about 23,000 years ago | fish per trip × 1.2, fishing valued × 1.2. The better of nets and harpoons applies (1486, 1687) | S | step 2 |
| H17 | hunger + fire | earth oven | stone or clay at hand (to hold the heat) | 0.25 | cooking pits with heated stones in Moravian Gravettian camps, about 30,000 years ago; hazelnuts roasted in bulk at Staosnaig, about 6700 BCE; clay balls used as cooking stones at Çatalhöyük | a household whose hearth is lit: food feeds 0.05 more (759) | S | step 2 |
| H18 | hunger + clay | pottery (for cooking) | fire; fired clay seen; water within 20 | 0.4 | the first pots were used for cooking fish (Craig 2013; Torihama) | the kiln makes pots, as P1 | none | step 4 |
| H19 | hunger + nuts | grinding stone | stone at hand | 0.4 | acorns and roots ground on stone (Revedin 2010; Jōmon acorn processing) | as H6 | none | step 2 |
| H20 | hunger + fibre | nets | cord (kit); water within 20 | 0.3 | as H4 (nettle and bast netting) | as H4 | none | step 2 |
| H21 | hunger + reeds | fish traps (wicker of withies) | water | 0.4 | as H10 | as H10 | M | later |

#### Failed hunts (new)

| # | Pair | Idea | Known first | Want ≥ | Real precedent | What it does in the sim | Size | State |
|---|---|---|---|---|---|---|---|---|
| U1 | hunt + cord | hare nets | cord (kit) | 0.3 | net impressions at Pavlov, about 31,000 to 29,000 years ago; drive-netting of hares (ethnographic). Snare lines are already set every morning (2877) and stay as they are | snare chance × 1.6 while fibre was at hand within the year (2879) | S | step 2 |
| U2 | hunt + bone | spear-thrower | nothing | 0.45 | antler spear-throwers, Combe-Saunière, about 21,000 years ago | a party's chance to kill × 1.25 (1717) | S | step 2 |
| U3 | hunt + wood | bow | cord, and tar or flint (kit) | 0.7 | arrows with flint tips set in tar at Stellmoor, about 10,000 BCE; the Holmegaard bow, about 7000 BCE | a party's chance × 1.5; a chance kill × 1.3 (1717, 1747) | S | step 2 |
| U4 | hunt + earth | pit traps | a hut (people who stay) | 0.6 | rows of slot pits across game trails in northern Europe, from about 4500 BCE | pits on the tiles deer graze most, within a day's walk; a deer may fall in, rarely, like a snare. Needs a count of where beasts tread | M | next |
| U5 | hunt + pup | dog | a wolf pup at hand | 0.5 | a dog buried with two people at Bonn-Oberkassel, 14,200 years ago. How wolves became dogs is debated: a pup taken in, or wolves drawn to camps and middens | a tame wolf that joins the hunt and warns at night | L | later |
| U6 | hunt + stone | drive lanes | a hut | 0.6 | desert kites, 7th millennium BCE or earlier; reindeer intercepted at a lake crossing at Stellmoor | a party's chance × 1.2 against big game on open ground (cover below 0.3) (1717) | S | next |
| U7 | hunt + herbs | poisoned points | someone knows a herb | 0.6 | a poison applicator at Border Cave, about 24,000 years ago (likely) | a party's chance × 1.2 (1717) | S | next |

#### Rot

| # | Pair | Idea | Known first | Want ≥ | Real precedent | What it does in the sim | Size | State |
|---|---|---|---|---|---|---|---|---|
| P1 | spoil + clay (was spoil + earth) | pottery | fire; from step 4 also fired clay seen | 6 (today 1.0) | pots at Xianrendong, about 20,000 years ago; in Europe from about 6500 BCE (Greece) and 6200 BCE (the Balkans); among Baltic foragers about 4700 BCE (Ertebølle). Fired in open bonfires or pits; the game's kiln is the later Near Eastern form | the kiln makes pots; a potted larder rots × 0.7 | none | today, changed (step 1: clay; step 2: strength; step 4: fired clay) |
| P2 | spoil + wood | granary | a hut made; grain put by. No farming, no pottery | 8 (today 1.6) | the granaries at Dhra', about 9300 BCE, for wild barley, before farming | grain in the store rots × 0.35. The sim has no gathering of wild grain yet, so in practice it still follows the first harvest | | today, changed (step 1; strength in step 2) |
| P3 | spoil + seed | granary | as P2 | 8 | Dhra' | as P2 | none | step 1 |
| P4 | spoil + milk | cheese | over 20 milkings; pots made or hides at hand (to strain in) | 5 (today 1.5) | pottery sieves with milk fats, Kuyavia, 6th millennium BCE (Salque 2012); soft cheese made in skins (ethnographic) | the dairy turns milk into cheese. The chronicle line no longer says "salted": the sim has no salt | | today, changed (step 1; strength in step 2) |
| P5 | spoil + pots | cheese | over 20 milkings | 5 | as P4 | as P4 | none | step 4 |
| P6 | spoil + fire | smoking | fire; wood at hand (racks of poles) | 3 | inferred from Mesolithic fish processing | meat and fish rot × 0.5 in the common store while its hearth has fuel, and in each larder whose hearth has fuel (2793, 2796). Hunted meat mostly sits in larders (`bring()`, 257) | S | step 2 |
| P7 | spoil + earth | storage pits | nothing | 4 | millet pits at Cishan, 8300 to 6700 BCE; Jōmon acorn pits; meat caches at Mezhyrich, about 15,000 years ago | grain, and fruit and roots, in the common store rot × 0.6, but not where the fire's ground is wet (soil over 0.95): a pit in wet ground rots (2793). The sim's "fruit" is fruit and roots; most of it is roots and nuts | S | step 2 |
| P8 | spoil + bark | storage pits | nothing | 4 | pits lined with bark or grass (inferred) | as P7 | none | step 2 |
| P9 | spoil + wood | drying racks (taught before the granary) | cord (kit) | 3 | racks of poles (universal; inferred) | meat, fish and fruit in the store rot × 0.7 while it does not rain | S | next |
| P10 | spoil + hide | fermented fish | fish in the store | 4 | fish fermented in a long pit wrapped in seal and boar skins, Norje Sunnansund, about 9,600 to 8,600 years ago (Boethius 2016) | fish in the store rots × 0.4 while the hide card is at hand (2793) | S | step 2 |
| P11 | spoil + stone | cold cache | the fire's ground freezes in winter | 4 | frozen meat caches at Mezhyrich | meat in the store rots × 0.5 while it is below freezing | S | next |
| P12 | spoil + nuts | storage pits | nothing | 4 | Jōmon acorn pits | as P7 | none | step 2 |

#### Far water

Carrying water costs nothing in the sim today: the walk only wears the path (901 to 904), and `T.waterDist` is measured once (2522). An idea whose only effect is to quiet the want that asked for it is not real. So vessels wait until each household's daily fetch takes a share of a step that grows with the distance to water (size M). The wells stay, because they do real things.

| # | Pair | Idea | Known first | Want ≥ | Real precedent | What it does in the sim | Size | State |
|---|---|---|---|---|---|---|---|---|
| W1 | water + earth | well | a roof | 0.45 | the well at Kissonerga-Mylouthkia, Cyprus, about 8300 BCE | water want × 0.2, fever × 0.7, fields kept damp | | today |
| W2 | water + bark | vessels | tar (kit), to seal the seams | 0.6 | birch-bark containers (likely old; Ötzi's, about 3300 BCE, are the best kept) | the daily fetch costs × 0.5 | S, after the fetch cost (M) | next |
| W3 | water + hide | vessels | nothing | 0.6 | whole skins, stomachs and bladders (inferred; universal in ethnography) | as W2 | none | next |
| W4 | water + pots | vessels | pottery | 0.6 | water jars | as W2 | none | next |
| W5 | water + basket | vessels | tar (kit) | 0.6 | baskets coated with bitumen at Nahal Hemar, about 7000 BCE; birch tar does the same in the north | as W2 | none | next |
| W6 | water + axe | lined well | a well raised | 1.5 | timber-lined wells of the Linear Pottery, about 5100 BCE | fever exposure × 0.6 instead of × 0.7 (2861) | S | next |
| W7 | water + tar | vessels | bark at hand | 0.6 | as W2 | as W2 | none | next |
| W8 | water + wood | vessels (troughs and bowls) | the axe | 0.6 | wooden vessels kept in the waterlogged Linear Pottery wells | as W2 | none | next |
| W9 | water + stone | well (stone-lined) | a roof | 0.45 | the stone-lined well at Atlit Yam, about 6900 to 6300 BCE | as W1 | none | step 1 |

#### Wolves

| # | Pair | Idea | Known first | Want ≥ | Real precedent | What it does in the sim | Size | State |
|---|---|---|---|---|---|---|---|---|
| D1 | danger + wood | palisade | a hut; the axe | 2.0 | enclosures of the Linear Pottery, about 5000 BCE, of stakes felled and pointed with stone adzes | stakes round the lots; beasts cannot pass | | today, changed (step 3) |
| D2 | danger + fire | watch fire | fire | 0.6 | a fire kept all night (universal) | at night, while the hearth has fuel: the threat raised by a wolf near the fire × 0.3 (2890), and wolves take no prey within 6 tiles of any band's fire instead of 3 (1245, tested for every band, not only `S.tribe`). It burns one `FUEL_BURN` (0.3) a night | S | step 3 |
| D3 | danger + earth | ditch | a hut | 1.5 | ditches round Linear Pottery villages | the fence line dug as a ditch, with no timber | M | later |
| D4 | danger + pup | dog | a wolf pup at hand | 1.0 | as U5 | as U5 | L | later |
| D5 | danger + wood | thorn ring (taught before the palisade) | nothing | 0.8 | rings of brush and thorn round camps and herds (bomas; ethnographic) | a fence line of brush: wolves pass it one time in two; no timber; it rots in 3 years | M | next |
| D6 | danger + beast | fold | a pen standing | 1.0 | caves used as folds, shown by layers of burnt dung, from the 6th millennium BCE | a tame beast within the pen at night is not taken by wolves | S | next |

#### Toil

| # | Pair | Idea | Known first | Want ≥ | Real precedent | What it does in the sim | Size | State |
|---|---|---|---|---|---|---|---|---|
| T1 | toil + beast | cart | a grown ox; the sledge | 0.5 | the first wheels, about 3500 BCE, with copper (the edge of the age); oxen only | loads × 2 and no toil. Carts count oxen only (2591) | | today, changed (step 3) |
| T2 | toil + stone | stone axe (ground), then tools† | water within 20 (to grind on wet sand); cord or tar (kit) | 1.0 | ground axes: Linear Pottery "shoe-last" adzes from about 5500 BCE; Jistebsko amphibolite and Mont Viso jade traded across Europe, 5300 to 4000 BCE; edge-ground axes in Australia 46,000 to 49,000 years ago | felling + 0.15, half a metal axe's 0.3 (277), for anyone without a metal tool | S | step 3. Once the axe is known, the pair answers "an age after wood" |
| T3 | toil + wood | sledge | cord (kit) | 0.8 | sledge runners from Finnish and Karelian bogs, Late Mesolithic (dates approximate; the oldest disputed) | timber and stone loads × 1.5 with no beast while wood is at hand; toil raised × 0.5 (2045, 1476, 1481) | S | step 3 |
| T4 | toil + flint | stone axe (flaked) | cord or tar (kit) | 1.0 | Mesolithic core and tranchet axes of flint | as T2 | none | step 3 |
| T5 | toil + tar | stone axe | flint, stone or bone at hand | 1.0 | birch tar used to haft stone tools (Königsaue; Mesolithic hafts) | as T2 | none | step 3 |
| T6 | toil + fibre | cord | nothing | 0.3 | cord of inner bark at Abri du Maras, 41,000 to 52,000 years ago | a made thing | none | kit |
| T7 | toil + cord | sledge | wood at hand | 0.8 | as T3 | as T3 | none | step 3 |
| T8 | toil + bone | stone axe (of antler) | cord or tar (kit) | 1.0 | elk-antler mattocks at Star Carr, about 9000 BCE; T-shaped red-deer antler axes of the Ertebølle | as T2 | none | step 3 |
| T9 | toil + beast | sledge (ox-drawn; taught before the cart) | a grown ox | 0.8 | traction began with drags and sledges, before the wheel | as T3 | none | step 3 |
| T10 | toil + hide | carrying gear (tumpline and frame) | nothing | 0.8 | Ötzi's carrying frame (a late example); tumplines (ethnographic) | loads on foot × 1.25 when there is no cart or sledge (2045) | S | step 4 |
| T11 | toil + basket | carrying gear | nothing | 0.8 | carrying baskets (inferred) | as T10 | none | step 4 |
| T12 | toil + bone | antler wedges (after the antler axe) | the axe | 1.5 | split timber at Star Carr, about 9000 BCE | each felled stand gives more timber | M | later |
| T13 | toil + fibre | carrying gear (a bast tumpline; taught after cord) | cord (kit) | 0.8 | tumplines (ethnographic) | as T10 | none | step 4 |

#### Grief

| # | Pair | Idea | Known first | Want ≥ | Real precedent | What it does in the sim | Size | State |
|---|---|---|---|---|---|---|---|---|
| L1 | loss + stone | rites | fire | 1.2 | graves lined or capped with stones: Natufian graves; the stone cists of Téviec and Hoëdic | the shrine; grief fades × 1.6 | | today |
| L2 | loss + fire | rites | fire | 1.2 | cremation at Lake Mungo, about 40,000 years ago | as L1 | | today |
| L3 | loss + elder | rites | fire | 1.2 | the feast-burial at Hilazon Tachtit; the names said by the eldest (inferred) | as L1 | none | step 1 |
| L4 | loss + herbs | rites (flowers for the dead) | fire | 1.2 | impressions of sage, mint and figwort in Natufian graves at Raqefet Cave, 13,700 to 11,700 years ago | as L1. Before: it taught medicine. Medicine's own want, for idle worlds, becomes Fever at 1.5 | none | today, changed (step 1) |
| L5 | loss + seed | feast | a store of any food above 1.5 a head | 2.0 | the funeral feast of meat at Hilazon Tachtit (at least 71 tortoises and 3 aurochs), about 12,000 years ago; feasting debris at Göbekli Tepe | once a year the store feeds everyone; grief and grudges fade faster | M | later |
| L6 | loss + earth | rites (a burial ground) | fire | 1.2 | Mesolithic cemeteries at Vedbæk and Téviec; Natufian cemeteries. A single grave is older and is the baseline | as L1 | none | step 1 |

#### Fever

Bedding renewed and burnt is the baseline (Border Cave, about 200,000 years ago; Sibudu, 77,000, with leaves that keep insects off). So v2's "fresh bedding" rows (S3, S4) are gone, and the clay floor takes their place.

| # | Pair | Idea | Known first | Want ≥ | Real precedent | What it does in the sim | Size | State |
|---|---|---|---|---|---|---|---|---|
| S1 | sick + earth | midden | a roof | 2.0 | middens (universal). That they were kept away from houses for health is inferred; the nearest real practice is the Linear Pottery pits beside the houses | each roof fouls its ground × 0.6 | | today |
| S2 | sick + herbs | medicine | a gatherer above skill 1.2 | 1.5 | Ötzi's birch fungus; El Sidrón (debated) | the healer's house | | today |
| S5 | sick + water | well | a roof | 1.5 | wells dug for clean water | as W1 | none | step 1 |
| S6 | sick + clay | clay floors | a hut made | 1.0 | house floors re-laid with clay plaster many times over at Çatalhöyük, about 7000 BCE | each hut and house fouls its ground × 0.8 (2859) | S | step 3 |

#### Wading

| # | Pair | Idea | Known first | Want ≥ | Real precedent | What it does in the sim | Size | State |
|---|---|---|---|---|---|---|---|---|
| X1 | cross + wood | bridge | a hut | 1.2 | log bridges (inferred) | a bridge at the most-used ford | | today |
| X2 | cross + cord | bridge | a hut | 1.2 | lashed log bridges (inferred) | as X1 | none | step 1 |
| X3 | cross + stone | stepping stones | nothing | 0.8 | inferred | a ford 2 tiles wide or less is laid with stones, with no timber | M | later |
| X4 | cross + wood + cord | raft | cord (kit) | 1.0 | the crossing to Australia, at least 50,000 years ago (the craft is unknown) | people cross wide water | L | later |
| X5 | cross + wood + fire | dugout canoe | the axe | 1.5 | the Pesse canoe, about 8000 BCE; dugouts at La Marmotta, about 5700 BCE | as X4, and fishing from the boat | L | later |
| X6 | cross + reeds | reed boat | cord and tar (kit) | 1.0 | bitumen slabs with reed impressions at H3, Kuwait, 5500 to 5000 BCE (Carter 2006) | as X4 | L | later |

#### Floods

The sim already builds huts and houses on posts by the water after the first flood, with no idea and in guided mode too (`lake` at 1983 and 1910; the flood spares them at 2811; drawn as `hutLake` and `houseLake`, view 679). F2 now gates that: the drawn, working effect comes from the idea.

| # | Pair | Idea | Known first | Want ≥ | Real precedent | What it does in the sim | Size | State |
|---|---|---|---|---|---|---|---|---|
| F1 | flood + stone | concrete | | | | | | beyond |
| F2 | flood + wood | floors on posts (the key is `piles`) | a hut; the axe | 1.0 | the lakeside village at La Marmotta, about 5700 BCE; Alpine pile dwellings of the 5th millennium BCE; Hornstaad, 3917 BCE, is a late example | new huts and houses by the bank are built on posts and the flood passes them: `lake` at 1983 and 1910 now also needs `T.skills.piles` | S | step 3 |
| F3 | flood + axe | floors on posts | a hut; wood at hand | 1.0 | as F2 | as F2 | none | step 3 |
| F4 | flood + earth | high ground | nothing | 0.6 | Linear Pottery villages on terraces above the floodplain | new lots keep off the bank: at 1948 the flood term uses at least 2 for the want and adds 1.5 while the idea is known, so learning it (which halves the want) never weakens the push | S | step 3 |

#### Counting

| # | Pair | Idea | Known first | Want ≥ | Real precedent | What it does in the sim | Size | State |
|---|---|---|---|---|---|---|---|---|
| K1 | reckon + wood | tally sticks (the key stays `writing`; the word shown becomes "tally sticks") | more food than people | 1.0 (today 2.5) | wooden tallies (inferred for this age; they rot) | the tally house; counting stops rising | | today, changed (step 1) |
| K2 | reckon + bone | tally sticks | as K1 | 1.0 | notched bones: Lebombo, about 43,000 years ago; Ishango, about 20,000. What they counted is debated | as K1 | none | step 1 |
| K3 | reckon + clay | tally sticks (clay tokens) | as K1; fired clay | 1.0 | clay tokens at Ganj Dareh, about 8000 BCE | as K1 | none | step 4 |

#### Quarrels

| # | Pair | Idea | Known first | Want ≥ | Real precedent | What it does in the sim | Size | State |
|---|---|---|---|---|---|---|---|---|
| O1 | order + elder | council | someone with 4 friends | 1.2 (today 2.0) | the common building at Jerf el Ahmar, about 9500 BCE | the hall; grudges fade, debts ease | | today, changed (step 1) |
| O2 | order + bone | gifts | flint or stone at hand (to bore beads) | 0.8 | beads of bone, tooth and ivory: pierced fox teeth and thousands of ivory beads at Sunghir; pierced red-deer teeth in Mesolithic graves | grudges fade 1.5 times as fast (819) | S | step 3 |
| O3 | order + seed | feast | as L5 | 1.0 | as L5 | as L5 | M | later |
| O4 | order + clay | seals on stores | pots made | 0.8 | stamp seals and sealings at Çatalhöyük, about 6500 BCE, and Tell Sabi Abyad, about 6000 BCE | unpaid debts count half toward quarrels (2547) | S | next |

#### The dark (new, next)

| # | Pair | Idea | Known first | Want ≥ | Real precedent | What it does in the sim | Size | State |
|---|---|---|---|---|---|---|---|---|
| N1 | dark + bark | light (birch-bark torches) | fire | 0.8 | birch-bark torches (ethnographic) | while the hearth has fuel, a haul may be planned one step nearer nightfall (1510) | S | next |
| N2 | dark + reeds | light (reed torches) | fire | 0.8 | inferred | as N1 | none | next |
| N3 | dark + stone | light (fat lamps) | fire; bone at hand (fat rendered from crushed bone) | 0.8 | over 300 Upper Palaeolithic lamps (de Beaune); the Lascaux lamp, about 17,000 years ago | as N1 | none | next |
| N4 | dark + wood | light (torches of resinous pine) | fire | 0.8 | torch marks in Chauvet cave from its later (Gravettian) use, about 30,000 years ago; the charcoal is Scots pine | as N1 | none | next |

### 4.5 Counts, and how it meets the brief

Rows "live" are those that can teach something in the game as it starts (fire, cord and tar known). Kit rows (C1, T6) and the three beyond rows are left out.

| | Today | After the first slice | Full plan |
|---|---|---|---|
| Thing cards | 10 | 23 | 24 (and 1 event card later) |
| Wants | 13 | 14 | 15 |
| Want + thing rows, all | 24 | 79 | 118 |
| Want + thing rows, live | 20 | 75 | 113 |
| Thing + thing rows | 0 (the hand's spark aside) | 9 | 18 (and 3 kit rows, and the hand's spark) |
| Ideas taught by want + thing rows | 17 | 42 | 69 |
| Rows per want, least / median | 1 / 1 (floods have none) | 2 / 3 | 3 / 6 |
| Different ideas per want, least / median | 1 / 1 | 1 / 2 | 1 / 4 |
| Pairs that fit | 20 of 130 (15%) | 73 of 322 (23%) | 102 of 360 (28%) |
| Rows with three cards | 0 | 0 | 3 (fish traps, raft, dugout) |

- **Every want has three or more rows in the full plan,** from at least three different things.
  - Thirteen wants have two or more different ideas. Hunger has 16, cold, rot and failed hunts 7 or 8, wolves 6, wading 5.
  - Counting (tally sticks from wood, bone or clay) and the dark (light from 4 materials) have one idea each. That is true to the age.
- **After the first slice, every want that exists has two or more rows.**
  - Hunger 15 rows, toil 11, cold and rot 10, grief 5, fever 4.
  - The least are Wading, Wolves, Quarrels and Far water, with 2 each.
  - Five wants still have one idea, reached from 2 to 5 things: Crowding, Far water, Grief, Wading and Counting. Their second ideas (longhouse, vessels and the lined well, feast, stepping stones and boats) need a medium change, or a real cost first.
- **Every thing answers two or more wants in the full plan.**
  - The most used are wood (12), stone (10), earth (8), clay (7) and bone (6).
  - Flint, nuts, water, milk, dung and the elder have 2 each.
  - After the first slice, three cards answer one want each: reeds (cold; it also plays), milk (rot; it also plays) and the axe card (floods). Their other uses come next.
- **Wood is still the commonest answer, as it was in the age, but it is no longer the whole game.** Every want that wood answers also has an answer without wood. The palisade, the floors on posts and the weir now wait for an axe.
- **Earth is always at hand, so its 8 rows work in every land.** That keeps rule R2 from `design-patterns.md`: two or more answers to each common want can be reached in every kind of land.
- **The same lock with several keys is named, and later differs.** The thing that taught an idea is kept (`T.via`) and named ("reed huts", "an antler axe"). Section 6.7 gives the variants real differences next.

---

## 5. Thing + thing, with no want: play and curiosity

### 5.1 The cause, so rule 1 holds

Nobody needs a want to notice that clay left in the embers comes out hard. But something must still cause it. Here the cause is **a mind at leisure with both things in its hands**:

- **A child at play:** alive, aged 2 to 12, and fed (energy above 0.4), whatever it is doing at that moment. The youngest already play by the fire (line 1551). Older children count too, as the record shows:
  - the finger flutings at Rouffignac were made by children aged 2 to 5;
  - apprentice knappers' debris at Étiolles and Pincevent;
  - a child's fingerprint, aged about 7 to 15, on the fired Venus of Dolní Věstonice.
- **A grown person at leisure:** fed (energy above 0.6, the sim's own line for building), with curiosity of 0.3 or more, and the store not rationed.

There is no timer, no year and no head count. More minds at leisure find more, as they did in history.

**In the guided game**, play has its own switch: a small "Play" toggle on the "They have" label.
- With it on, a tap on one thing and then another tries the two together.
- With it off, a second tap on a thing only changes the selection, as now. So a change of mind is never a try.

The pair is judged like this, with no chance in it:

1. Are both things at hand?
2. Is the pair a row of the play table?
3. Is it already known?
4. Are the means there? (Clay + fire needs fire known.)
5. Is a mind at leisure there? Each row says who notices it: a child (clay figures, a log across the brook, a plaited basket), a grown person (the needle, a bark basket, a hide in the smoke), or anyone.

If no mind is at leisure, the reply says why: "No child is old enough to play with clay yet." Or: "Nobody has time to play with things; they are hungry."

When it takes, the one who noticed is named in the chronicle with what they did: "Mira made a little beast of clay and left it in the embers. In the morning it rang like stone." Faith and trust rise as for any shown idea. No want eases, because none was felt.

**Sightings, in the guided game.** Once a year, the roll described below runs in guided worlds too. Where it would find something, it writes a sighting instead: "Mira keeps pushing clay into the embers." A sighting teaches nothing. It points the player at a pair, which they then confirm by showing it. This is the only new `rnd()` in guided worlds, and the test that nothing is learned unless shown keeps passing.

**In the idle game** the same occasions come by themselves, once a year:
- Each play row whose two things are at hand has a chance of `PLAY_TRY` (0.04) × the sum, over minds at leisure, of (0.4 + 1.8 × curiosity). A child counts as 0.3 more curious.
- The chance for one row is at most 0.5. There is no cap of one find a year: that would be a timer. The chance is already held down by the rows' own limit and by how many minds are at leisure.
- This is the same form as finding a herb's use (`HERB_TRY`).

### 5.2 What play can do, and what it cannot

- **It makes a thing.** Baskets become cards. Fired clay and the needle become means for other ideas.
- **It notices something.** For good, the matching answer then needs a third less want: in `combine()`, in `combos()` and in the idle loop alike. And when the player next selects that want, the noticed thing's card carries the finder's small mark. People remember who saw it.
- **It never answers a want by itself.** Fired clay does not keep food; pots do, and pots still need "Rot" or "Hunger". The record agrees: in Europe, fired clay waited 20,000 years for a want.

### 5.3 The play table

| # | Pair | Who notices | It yields | Then | Real basis | State |
|---|---|---|---|---|---|---|
| Y1 | fibre + water | anyone | cord | as the kit | nettle and bast stems soaked until they split clean (retting); cord is older than our species | kit |
| Y2 | bark + fire | a grown person | tar | as the kit | tar condenses on a stone beside burning bark (Schmidt 2019); Königsaue, 43,000 to 48,000 years ago | kit |
| Y3 | clay + fire | a child | **fired clay** (known) | pottery (P1, H18), clay tokens (K3) | the Dolní Věstonice figures, 31,000 to 26,000 years ago, 20,000 years before Europe's first pots | step 4 |
| Y4 | bone + flint | a grown person | **needle** (known) | fitted clothes (C8). Also from cold + bone (C10) | eyed needles from about 40,000 years ago | step 4 |
| Y5 | reeds + fibre | a child | **basket** (a card) | gathering baskets, carrying gear; later vessels and fish traps | basket impressions at Pavlov; children plaiting (universal) | step 4 |
| Y6 | bark + fibre | a grown person | **basket** | as Y5 | stitched birch-bark containers (Ötzi's are a late example) | step 4 |
| Y7 | wood + water | children | noticing: a log pushed across the brook to run over | the bridge needs a third less want | log bridges; a tree fallen across a stream | step 4 |
| Y8 | hide + fire | a grown person | noticing: a hide hung in the smoke keeps, and so does meat beside it | smoking needs a third less want | smoked hides (ethnographic) | step 4 |
| Y9 | milk + fire | a grown person | noticing: milk left standing in the warm by the fire sours and sets | cheese needs a third less want and half the milkings (10) | milk curdles as it sours; the Kuyavia sieves | step 4 |
| Y10 | seed + earth | anyone | noticing: spilled seed sprouts on the dump heap | farming needs a third less want | Anderson's dump-heap idea (debated) | next |
| Y11 | clay + water | a child | noticing: mud that sets hard | daub walls need a third less want | wattle and daub | next |
| Y12 | seed + stone | a child | noticing: seeds pounded into meal | the grinding stone needs a third less want | wild barley ground at Ohalo II, about 23,000 years ago; roots ground at Pavlov (Revedin 2010) | next |
| Y15 | seed + water | anyone | noticing: wet grain froths and sours | a feast needs a third less want. Needs a container: hides at hand, a basket, or pots | Raqefet (debated); Jiahu, about 7000 BCE | later |
| Y16 | stone + stone | the hand, today | a spark: fire | fire, for a band without it. It stands for pyrite struck on flint | pyrite strikes, about 50,000 years ago | today (the hand's own physics) |
| Y17 | wood + wood | a grown person | fire (a friction drill) | fire, for a band without it | friction fire, the commonest way in ethnography | kit |
| Y18 | bone + flint (after the needle) | a child or anyone | noticing: a bored tooth hung on a thong | gifts need a third less want | pierced teeth and bone beads of the Upper Palaeolithic | next |
| Y19 | nuts + fire | anyone | noticing: roasted nuts keep | storage pits need a third less want | hazelnuts roasted in bulk at Staosnaig, about 6700 BCE | step 4 |
| Y20 | stone + fire | anyone (needs water within 20) | noticing: a hot stone dropped in a skin of water makes it seethe | the earth oven needs a third less want | stone boiling; cooking pits with heated stones in Moravia | step 4 |
| Y21 | wood + water (after Y7) | children | noticing: a floating log carries a child | the raft needs a third less want | universal | later, with the raft |
| Y22 | stone + water | a grown person | noticing: a stone rubbed on wet sandstone takes an edge | the ground stone axe needs a third less want | grinding needs water and sand | next |
| Y23 | dung + fire | anyone | noticing: dry dung burns | the dung fire needs a third less want | dung spherulites in hearths at Boncuklu | later |
| Y24 | hide + water | a child | noticing: a skin holds water | vessels need a third less want | skins and bladders (inferred) | next, with vessels |

v2's Y13 (herbs + fire) and Y14 (flint + fire) are gone. Bedding with leaves that keep fleas off, and heat-treated flint, are both in the baseline (Sibudu, 77,000 years ago; Pinnacle Point, 164,000 to 72,000).

---

## 6. Ladders: more than one way through

### 6.1 First answers by land

What each land is likely to answer first, from what it puts at hand (audit §4). These are expectations, to be checked by the card probe and the run table.

| Want | Forest | Lakeland | Highland | Plains | Valley |
|---|---|---|---|---|---|
| Cold | bark hut | reed hut; then daub | pit house on scrub poles or bone; fitted clothes | turf hut on poles; capes; clothes of culled hides | timber hut |
| Hunger | nets or harpoons; grinding nuts | nets; pots for cooking fish | earth oven; spear-thrower for the hunt | fields from wild grain; sickle | fields; nets |
| Failed hunts | hare nets, then the bow | harpoons for fish instead | spear-thrower | hare nets | bow |
| Rot | smoking; nut pits | fermented fish; pots | smoking; pits | storage pits; granary | pits or granary |
| Toil | antler axe; sledge | sledge; ground axe | ground or flint axe | ox sledge, then the cart | any axe; sledge |
| Wolves | watch fire, then palisade | watch fire | watch fire (no timber) | watch fire | watch fire, then palisade |
| Floods | floors on posts | floors on posts | seldom floods | high ground | either |

### 6.2 Forest (like forest seed 2: many trees, almost no rock)

At hand from the start: wood, bark, earth, water, fibre, nuts, fire, cord and tar. Little stone; flint only once a band that has it is met.

1. The first winter. **Cold + bark:** huts of bark over bent poles.
2. The hunting parties come home empty. **Failed hunts + cord:** hare nets. Later **failed hunts + wood:** bows.
3. **Hunger + water:** nets, or **hunger + bone:** harpoons from the antler of the deer they do kill.
4. More meat than they can eat. **Rot + fire:** smoking on racks of poles. A hide hung in the smoke (**hide + fire**) makes this come sooner. **Rot + nuts:** pits for acorns and hazelnuts. Roasted nuts that keep (**nuts + fire**) make that come sooner.
5. **Toil + bone:** an antler axe, since there is no stone to grind. **Toil + wood:** sledges.
6. **Wolves + fire:** a watch fire. Once the axe can fell stakes, **wolves + wood:** a palisade.
7. **Floods + axe:** floors on posts at the lake.

This band keeps its food by smoke and pits, not pots. Without clay it may never make a pot, and that is honest.

### 6.3 Lakeland

At hand: water, reeds, clay (if its shore holds clay), fibre, earth, fire and cord, with some wood.

1. **Cold + reeds:** reed huts.
2. **Hunger + water:** nets, from cord they already twist. A fishing people.
3. A child's clay figure is left in the embers. **Clay + fire: fired clay.**
4. **Hunger + clay:** pots, for cooking fish, long before any field, as the first Jōmon pots were used. The kiln's pots then keep the larders too.
5. **Rot + hide:** fish soured in a skin-lined pit.
6. **Cold + clay:** daub walls. **Fever + clay:** clay floors.
7. **Toil + stone:** an axe ground on the wet sand of the shore. Then **floods + wood:** floors on posts.

### 6.4 Highland (like highland seed 1: no grown trees within 14)

At hand: stone, flint, earth, water, fibre in summer, fire and cord. Some scrub. Hides and bone come from snared hares.

1. **Cold + earth:** pit houses dug into the slope, roofed with scrub poles, or with bones where no scrub grows.
2. **Failed hunts + bone:** spear-throwers.
3. **Cold + bone:** a needle, pointed with flint. Then **cold + hide:** fitted clothes, so they can stay out longer in the cold.
4. **Hunger + fire:** an earth oven of hot stones.
5. **Toil + stone:** a ground stone axe, or **toil + flint:** a flaked one. With no woods there is little to fell, so the axe comes late.
6. **Wolves + fire:** a watch fire. There is no timber for a palisade.
7. **Grief + stone:** stone-lined graves. **Grief + earth:** a burial ground.

### 6.5 Plains (like plains seed 1: 4 rock tiles; cattle)

At hand: fibre, seed (stands of wild grain on the open ground), earth, water and reeds by the river, fire and cord. Calves come later.

1. **Cold + earth:** turf huts on a frame of scrub poles, or of bone from snared hares.
2. **Hunger + seed:** fields. If a farming band lives within reach, its seed is at hand here even without wild grain.
3. **Rot + earth:** storage pits. They work on dry ground and rot on wet ground, so the land teaches.
4. Calves are caught and herded. The autumn cull gives hides. **Cold + bone** (the few rock tiles serve to point it) then **cold + hide:** fitted clothes. Or **cold + fibre:** capes.
5. **Rot + milk:** cheese, strained through a hide.
6. **Toil + beast:** an ox-drawn sledge, and later the cart. **Hunger + beast:** the plough.
7. **Floods + earth:** the new houses go up on the dry rise.

### 6.6 One valley, two players

The same valley seed, the same start.

**Player A tries wood first:**
- cold + wood: timber huts
- wading + wood: a bridge
- toil + stone: a ground axe, then wolves + wood: a palisade
- rot + wood: a granary, once there is grain put by

**Player B plays with clay and fire:**
- clay + fire: fired clay
- hunger + clay: cooking pots
- cold + clay: daub walls; fever + clay: clay floors
- counting + clay: tokens

By year 20 they are two different villages. One has stakes round it and a bridge. The other has pots, plastered walls and swept clay floors. The chronicle and the Town panel name them by what made them: "timber huts" in one, "daubed huts" in the other.

### 6.7 Variants that differ (next)

The same idea from different things should not be the same in every way (`design-patterns.md` R2). Clothes and capes, nets and harpoons, smoking and pits are already separate ideas with their own costs. These come next, once `T.via` is in place (step 1) and the table shows the first slice's numbers. Each keeps the same footprint, so rule 2 holds.

| Idea | Variant | Difference |
|---|---|---|
| hut | timber (wood) | as today |
| | bark | as today; bark is only at hand near a real wood |
| | reeds | its first stage needs 1 less timber; fire takes it as it takes timber |
| | pit house (earth) | roof 0.35 instead of 0.4, but fouls × 1.2 and floods on wet ground |
| axe | ground (stone) | felling + 0.15 |
| | flaked (flint) | felling + 0.12 |
| | antler (bone) | felling + 0.08 |
| light | pine or bark torches | while the hearth has fuel |
| | fat lamps | also while the hearth is out, using bone |

---

## 7. Other kinds of combination

| Kind | What it is | Example | Its cause (rule 1) | Size | My advice |
|---|---|---|---|---|---|
| Thing + thing (play) | Two things handled with no want | clay + fire: fired clay | a child at play or a curious grown person | S to M | **In the first slice** (step 4), with its own switch and yearly sightings |
| Sightings | The chronicle reports a play occasion in the guided game, teaching nothing | "Mira keeps pushing clay into the embers" | the same yearly occasion as idle play | S | **In the first slice** (step 4) |
| Property words and makeshift replies | Each thing carries 2 to 4 property words (`design-patterns.md` R1). A wrong pair that shares one gets a reply that points, not a refusal | cold + hide before the needle: "Hides tied on: they need something to sew them close." | the want, and a property the thing has | S (data) | **In the first slice, as text only** (step 4). The reply eases nothing: an ease with nothing behind it would not be real |
| A riddle after wrong tries | After 3 wrong tries on one ripe want, the people's thought names a property | "They keep watching the smoke drift over the meat." | the player's tries, never time | S | **In the first slice** (step 4) |
| Contact through things | A friendly band within reach puts its things at hand: flint, and farmers' seed | a plains band beside farmers can sow | bands already meet and exchange | S | **In the first slice**: seed in step 1, flint in step 2 |
| Contact cards | What a nearby band knows, shown as a card | "the river folk's pots" put to Rot teaches at half the want; "the farmers' calves" put to Hunger starts a herd | bands already meet and copy ideas | S to M (calves are M: a beast must move between bands) | **Next.** Most of history spread rather than being invented |
| Place + thing (the hand on the map) | Setting a thing down at a place, judged by the same `combine()` | a log set on a narrow ford: a bridge laid there. Seed on flood silt: fields | the people watch it done (faith rises as now) | S to M; `drop0` already does stone on stone | **Next after the slice.** Rule 2 places the result: the bridge lands on the ford |
| Event cards | A card that lasts only while the world holds it | an orphaned wolf pup, ice on the river, fish running, silt after a flood | the world itself | M each | Later, for the pup (with the dog) and for ice |
| Want + person | A person put to a want | the best hunter put to Failed hunts leads the party | the person and the want | M | Later. It changes who does what, not what is known |
| Person + person | An elder and a child together | teaching: the child learns what the elder knows | needs know-how held by people (K1 in `docs/PERIODS.md`) | M to L | Later, with K1 |
| Two of three | The third card opens when the first two are right | wading + wood, with bridges known: "something to bind the logs together..." then + cord: a raft | as for any row | S to M in the view | With the raft and the dugout |
| Upgrades | A known answer shown a better material | cold + reeds after huts: thatch | as for any row | none | Already in the matrix |
| A small cost for nonsense | A pair with nothing in common costs one step of the shown person's work | wolves + milk | a person spends time on it | S | **The owner's choice** (Decisions, 6). Not in the slice |
| Want + want | Two wants, one answer | cold + wolves: a fire kept at the door | | M | No. It confuses on a phone, and the watch fire already covers it |

---

## 8. The first slice

### 8.1 Four steps

The best play for the least simulation. Every effect reuses something that exists, or is one line at a line that already exists. No new buildings, no new tile layers, no new drawings. Rule 2 is untouched: floors on posts use the hut's and the house's footprint and their existing drawings.

Each step is one commit. Each has tests at 0 failed, the game loading without console errors, and its own 100-year table in `docs/RUNS.md`. If a check fails, the cause is in one step, not in 190 lines.

**Before step 1: three probes (runs, no code kept).**
1. Which cards would be at hand at years 0, 10 and 30 in each land: clay, fibre, reeds, bark, flint and seed. If clay or fibre is at hand nearly everywhere, tighten their rules before shipping.
2. What share of meat and fish lies in the store against the larders, at years 5, 15 and 30. This decides how much smoking can do.
3. How high Failed hunts would run at +0.5 a failed party. This sets its row strengths.

#### Step 1: more ways to what they already know, and today's rows put right

New cards: bark, clay, reeds, bone, cord. "Earth and clay" becomes "earth". Hides and bone start being counted. The founders also know cord and tar (`startWith: ['fire', 'cord', 'tar']` at `view.js:30` and `tests/table.js:7`), which is Decision 1.

| # | Row | Pair | Idea | Effect | Line | Size |
|---|---|---|---|---|---|---|
| 1 | C3 | cold + bark | hut | the hut ("bark huts") | | none |
| 2 | C4 | cold + reeds | hut | the hut ("reed huts") | | none |
| 3 | C5 | cold + earth | hut (needs poles or bone) | the hut ("pit houses") | | none |
| 4 | R2 | crowd + stone | house | the house | | none |
| 5 | R3 | crowd + clay | house (needs wood at hand) | the house | | none |
| 6 | P3 | spoil + seed | granary | the granary | | none |
| 7 | W9 | water + stone | well | the well | | none |
| 8 | L3 | loss + elder | rites | the shrine | | none |
| 9 | L6 | loss + earth | rites (a burial ground) | the shrine | | none |
| 10 | S5 | sick + water | well | the well | | none |
| 11 | X2 | cross + cord | bridge | the bridge | | none |
| 12 | K2 | reckon + bone | tally sticks | the tally house | | none |

Today's rows put right:

| # | Row | Change | Line | Size |
|---|---|---|---|---|
| a | H1 farm | the seed card: grain put by, wild grain stands (by hash) or a farming friend; no fruit | `HAVES.seed` (2408) | S |
| b | H2 plough | needs a grown ox; the bonus no longer needs the workshop | 2362, 2674; `oxGrown()` beside `tameGrown` (2352) | S |
| c | H3 irrigation | needs water within 8 of a field, not a well; the ditch starts from that water (or the well) | 2372, `ditchNext` 1854, 2847 | S |
| d | P1 pottery | spoil + clay instead of spoil + earth | `RECIPES` | none |
| e | P2 granary | a hut and grain put by; no farming, no pottery. Lands without clay keep their granary | 2367 | none |
| f | P4 cheese | 20 milkings and pots or hides; "salted" dropped from its line | 2382 | none |
| g | L4 loss + herbs | teaches rites (flowers), not medicine. Medicine's idle want becomes Fever at 1.5 | `RECIPES`, 2379 | none |
| h | K1 tally sticks | strength 1.0; counting +0.1 each exchange, +0.02 each beast kept beyond 4 | 2380, 2742, 2566 | S |
| i | O1 council | strength 1.2 | 2381 | none |

Also in step 1:
- hides and bone from kills, credited to the killer's band (`die()` after 1017); hides rot 40% and bone 5% a year, and the hide card's flag (2798);
- stone also at hand from a ford within 16;
- the view's density fixes (section 8.2 D).

#### Step 2: warmth, food and hunting

New want: Failed hunts (+0.5 each failed party, 1698). New cards: flint, fibre, nuts, hide, tar. Each morning that fibre is at hand is recorded (`T.fibreT = S.t`, at the morning line 2877).

| # | Row | Pair | Idea | Effect | Line | Size |
|---|---|---|---|---|---|---|
| 13 | C7 | cold + clay | daub walls | huts' and houses' `roof` × 0.85 | 2835 | S |
| 14 | C8 | cold + hide | fitted clothes (needs a needle) | out of doors × 0.8 while hides are at hand | 2904 | S |
| 15 | C9 | cold + fibre | capes | out of doors × 0.9 while fibre was at hand within the year; the better of the two applies | 2904 | S |
| 16 | C10 | cold + bone | needle | the means for C8 | | none |
| 17 | C14 | cold + cord | capes | as C9 | | none |
| 18 | H4 | hunger + water | nets | fish × 1.4, fishing valued × 1.4, while fibre was at hand within the year | 1486, 1687 | S |
| 19 | H5 | hunger + cord | nets | as H4 | | none |
| 20 | H20 | hunger + fibre | nets | as H4 | | none |
| 21 | H16 | hunger + bone | harpoons | fish × 1.2, valued × 1.2; the better of nets and harpoons | 1486, 1687 | S |
| 22 | H6 | hunger + stone | grinding stone | a larder with grain or roots feeds 0.1 more | 759 | S |
| 23 | H19 | hunger + nuts | grinding stone | as H6 | | none |
| 24 | H7 | hunger + flint | sickle | grass gathered × 1.25; harvest × 1.15 | 1491, 2674 | S |
| 25 | H8 | hunger + tar | sickle | as H7 | | none |
| 26 | H17 | hunger + fire | earth oven | a lit hearth: food feeds 0.05 more | 759 | S |
| 27 | U1 | hunt + cord | hare nets | snare chance × 1.6 while fibre was at hand within the year | 2879 | S |
| 28 | U2 | hunt + bone | spear-thrower | a party's chance × 1.25 | 1717 | S |
| 29 | U3 | hunt + wood | bow | a party's chance × 1.5; a chance kill × 1.3 | 1717, 1747 | S |
| 30 | P6 | spoil + fire | smoking | meat and fish × 0.5 in the store and in fuelled larders | 2793, 2796 | S |
| 31 | P7 | spoil + earth | storage pits | grain and roots in the store × 0.6 unless the ground is wet | 2793 | S |
| 32 | P8 | spoil + bark | storage pits | as P7 | | none |
| 33 | P12 | spoil + nuts | storage pits | as P7 | | none |
| 34 | P10 | spoil + hide | fermented fish | fish in the store × 0.4 while hides are at hand | 2793 | S |

Also in step 2: P1, P2 and P4 move to the Rot scale (6, 8 and 5). The person card and the Town panel get one line per idea with its number ("hare nets: 1.6 times the catch"; "Now: fishing with a net"; "wears fitted hides").

#### Step 3: work, wolves, fever, floods and quarrels

New card: the axe.

| # | Row | Pair | Idea | Effect | Line | Size |
|---|---|---|---|---|---|---|
| 35 | T2 | toil + stone | stone axe (ground), before tools | felling + 0.15 with no metal tool | 277 | S |
| 36 | T4 | toil + flint | stone axe | as T2 | | none |
| 37 | T5 | toil + tar | stone axe | as T2 | | none |
| 38 | T8 | toil + bone | stone axe (antler) | as T2 | | none |
| 39 | T3 | toil + wood | sledge | loads × 1.5 with no beast while wood is at hand; toil × 0.5 | 2045, 1476, 1481 | S |
| 40 | T7 | toil + cord | sledge | as T3 | | none |
| 41 | T9 | toil + beast | sledge (ox), before the cart | as T3 | | none |
| 42 | D2 | danger + fire | watch fire | at night, while the hearth has fuel: threat × 0.3; wolves keep 6 tiles from every band's fire; one `FUEL_BURN` a night | 2890, 1245 | S |
| 43 | S6 | sick + clay | clay floors | each hut and house fouls × 0.8 | 2859 | S |
| 44 | F2 | flood + wood | floors on posts (needs the axe) | the existing `lake` flag needs the idea | 1983, 1910 | S |
| 45 | F3 | flood + axe | floors on posts | as F2 | | none |
| 46 | F4 | flood + earth | high ground | the flood term at least 2, plus 1.5 | 1948 | S |
| 47 | O2 | order + bone | gifts | grudges fade 1.5 times as fast | 819 | S |

Today's rows put right in step 3: **D1** the palisade needs the axe (2373). **T1** the cart needs a grown ox and the sledge, and carts count oxen only (2374, 2591). The view draws the watch fire at the camp's edge at night.

#### Step 4: play

New cards: basket, pots.

| # | Row | Pair | Idea | Effect | Line | Size |
|---|---|---|---|---|---|---|
| 48 | H9 | hunger + basket | gathering baskets | fruit and roots gathered × 1.25 while the basket card is at hand | 1490 | S |
| 49 | H12 | hunger + pots | cooking in pots | a household with a pot: food feeds 0.1 more | 759 | S |
| 50 | H18 | hunger + clay | pottery (cooking) | the kiln | | none |
| 51 | P5 | spoil + pots | cheese | the dairy | | none |
| 52 | T10 | toil + hide | carrying gear | loads on foot × 1.25 when there is no cart or sledge | 2045 | S |
| 53 | T11 | toil + basket | carrying gear | as T10 | | none |
| 54 | T13 | toil + fibre | carrying gear | as T10 | | none |
| 55 | K3 | reckon + clay | tally sticks (tokens) | the tally house | | none |
| Y3 | play | clay + fire | fired clay | the means for pottery and tokens | | none |
| Y4 | play | bone + flint | needle | the means for fitted clothes | | none |
| Y5 | play | reeds + fibre | basket | a card | | none |
| Y6 | play | bark + fibre | basket | a card | | none |
| Y7 | play | wood + water | noticing | the bridge needs a third less want | | none |
| Y8 | play | hide + fire | noticing | smoking needs a third less want | | none |
| Y9 | play | milk + fire | noticing | cheese needs a third less want and 10 milkings | `IDEAS.cheese.can` | none |
| Y19 | play | nuts + fire | noticing | storage pits need a third less want | | none |
| Y20 | play | stone + fire | noticing | the earth oven needs a third less want | | none |

Today's row put right in step 4: **P1** pottery needs fired clay (`IDEAS.pottery.can`). The kit play rows Y1, Y2 and Y17 go in as data, live only in worlds made without the kit.

**What the first slice adds:**

| | Before | After step 1 | After step 4 |
|---|---|---|---|
| Thing cards | 10 | 15 | 23 |
| Wants | 13 | 13 | 14 |
| Want + thing rows, live | 20 | 32 | 75 |
| Thing + thing rows | 0 | 0 | 9 |
| Ideas taught by want + thing rows | 17 | 17 | 42 |
| Today's rows put right | | 9 | 11 |

**Ways into each want after the first slice** (rows; different ideas):

| Want | Rows | Ideas | Ideas |
|---|---|---|---|
| Hunger | 15 | 11 | farm, plough, irrigation, nets, harpoons, grinding stone, sickle, earth oven, gathering baskets, cooking in pots, pottery |
| Toil | 11 | 4 | axe (4 ways), sledge (3), carrying gear (3), cart |
| Cold | 10 | 6 | hut (4 ways), house, daub, fitted clothes, capes (2), needle |
| Rot | 10 | 6 | smoking, pits (3), fermented fish, pottery, granary (2), cheese (2) |
| Grief | 5 | 1 | rites from stone, fire, elder, herbs or earth |
| Fever | 4 | 4 | midden, medicine, clay floors, well |
| Crowding | 3 | 1 | house from wood, stone or clay |
| Failed hunts | 3 | 3 | hare nets, spear-thrower, bow |
| Floods | 3 | 2 | floors on posts (2), high ground |
| Counting | 3 | 1 | tally sticks from wood, bone or clay |
| Far water | 2 | 1 | well from earth or stone |
| Wolves | 2 | 2 | watch fire, palisade |
| Wading | 2 | 1 | bridge from wood or cord |
| Quarrels | 2 | 2 | council, gifts |

### 8.2 Code changes

Line numbers are `src/sim.js` unless marked. Remember CLAUDE.md: never put a `//` comment in the middle of one of its long lines; use `/* */`.

**A. Data**

1. `newSettlement` (458):
   - add `hides: 0, bone: 0, hideCard: false, fibreT: -9, seen: {}, via: {}`;
   - add `hunt: 0` to the need keys (460), in step 2.
   - `restore` fills missing fields from a fresh settlement (3282), so old saves load.
2. `NEED_WORD` (2398): `hunt: 'hunts that come home empty'`. A new `NEED_CARD` beside it with the short words of section 3, read by `combos()` for the card text.
   - In `view.js`, the Town panel's `WANT` table (2129) uses the short words too.
3. `HAVES` (2401):
   - add the new rows step by step (section 2, and 8.3);
   - change earth's word to `'earth'`;
   - change the seed rule, and widen stone to a ford within 16;
   - give each thing a `handle` verb, so the stock reply never says "they turn the fire over in their hands";
   - remember each answer for the tick (`S.tickNo`). It is safe because no `has()` calls `rnd()`.
4. `IDEAS` (2356): the new rows, with a `word` each, the same keys in `TECHS` (45), and one entry each in `WORKS` (2390) and `IDEA_VIA` (2391). The keys:
   - step 2: `daub, clothes, capes, needle, nets, harpoons, quern, oven, sickle, harenets, thrower, bow, smoking, pits, ferment`;
   - step 3: `axe, sledge, watchfire, floors, piles, highground, gifts`;
   - step 4: `gathering, cooking, carrying, firedclay, basket`;
   - kit: `cord, tar`.

   None collides with `SKILLS`, `BUILDINGS`, settlement fields or the function `raised(q)`. The Town panel lists known ideas by key (`view.js` 2162), so "firedclay" or "highground" must show through `word`.
5. `RECIPES` (2415):
   - add the rows step by step;
   - change today's rows as in 8.1.
   - Order matters where one pair teaches several ideas, or where a reason should be heard first:
     - nets before irrigation;
     - T9 before the cart's row;
     - the axe's row before `toil + stone → tools`.
   - A row may carry its own `can`, `at` and `why`, and `why` may now be a function of `T`, so it can name which means is missing.
6. `PLAYS` (step 4): a new list after `RECIPES`, of 9 rows plus 3 kit rows: `{ a, b, k or seen, who, can, say(name) }`.
7. `PLAY_TRY = 0.04` beside `HERB_TRY` (269), with `opt.playTry` to override it.
8. Helpers beside `tameGrown` (2352): `oxGrown`, `waterIn`, `grainPut`, `fishPut`, `fibreLately`, `friendsOf`, `wildGrainAt`, `flintAt`, `clayBedAt` (section 8.3). The three `...At` helpers use the herb hash (188) with their own salts.

**B. Judging**

9. `combine()` (2465):
   - check `r.can` as well as `IDEAS[r.k].can`;
   - use `atOf(r) = (r.at || IDEAS[r.k].at) × (T.seen[r.k] ? 0.67 : 1)`;
   - `why` may be a function.
10. `learn()` (2441):
    - when `eased` is null (a play find), skip the halving of the want; today it would write NaN into `T.need`;
    - record `T.via[k] = have` and use it in the chronicle line ("reed huts").
11. `G.play(a, b)` (step 4): new, beside `combine()`, and exported on `G` (3151) through `inBand` as `combine` is.
    - It runs the five checks of section 5.1, with no `rnd()`.
    - It picks the finder by the row's `who`: a child aged 2 to 12, alive and fed (energy above 0.4), else the most curious grown person with energy above 0.6 and curiosity of 0.3 or more, with `T.storeShort` false.
    - It learns the idea, or sets `T.seen[k]`.
    - It calls `tellFirst` with a sentence made from the finder's name, and `handSeen` as `combine` does.
12. `combos()` (2452):
    - a want whose only open rows are beyond the age shows as beyond, not as answered (the floods bug in `design-patterns.md`);
    - a want whose rows are all known is left out of the row, not shown grey;
    - `ready` only when some open row has its thing at hand, its means hold and the want is strong enough. This still says nothing about which thing;
    - the bar uses `atOf`;
    - the card text is `NEED_CARD`.
13. Idle mode, the idea loop in `reckonYear` (2549 to 2557):
    - skip ideas with no want (play finds);
    - require that some row for the idea has its thing at hand and its means hold. In idle mode too, the land then decides: no pots where there is no clay;
    - use `atOf`, so noticings count in idle worlds too;
    - after the loop (step 4), the yearly play roll of section 5.1, with no cap. In guided worlds the same roll writes sightings and teaches nothing.
14. `IDEAS.medicine.need` becomes `'sick'` at 1.5 (step 1).

**C. Effects: one line each, at existing lines**

| # | Step | Effect | Line | Change |
|---|---|---|---|---|
| 1 | 1 | hides and bone from kills | `die()`, after 1017 | when `why` is `hunted`, `snared`, `slaughtered` or `killed by people`, and the dead is not a person: `m = bodyOf(a)`; to the killer's band (`S.byId.get(by).band`, else `S.tribe`), `hides += m >= 3 ? m / 4.5 : 0.1`, and the same for `bone` |
| 2 | 1 | hides rot, bone keeps, the hide card's flag | 2798 | `T.hides -= T.hides * 0.4 * dt; T.bone -= T.bone * 0.05 * dt; T.hideCard = T.hides >= 1 || (T.hideCard && T.hides >= 0.5)` |
| 3 | 1 | the plough with an ox | 2674 | `(T.skills.plough && oxGrown() ? 1.4 : 1)`, in place of `standing('workshop') && ...tame` |
| 4 | 1 | irrigation from a river | 1854, 2847 | `ditchNext`: the source is the well, or else the water tile nearest the household's dry field within 8. At 2847, a ditch beside a field wets it to 0.7 with or without a well; the bucket's 0.45 still needs the well |
| 5 | 1 | counting rises | 2742, 2566 | `T.need.reckon += 0.1` when an exchange happens; `+= 0.02` for each tame beast kept beyond 4 at the cull |
| 6 | 2 | the Failed hunts want | 1698 | when the party breaks up on this line without a kill (a kill clears it at 1734 instead): `T.need.hunt += 0.5` |
| 7 | 2 | daub walls | 2835 | each roof × `(T.skills.daub && (kind is hut or house) ? 0.85 : 1)`. Not tents |
| 8 | 2 | fitted clothes, capes | 2904 | away from home, `shelter = Math.min(T.skills.clothes && HAVES.hide.has(T) ? 0.8 : 1, T.skills.capes && fibreLately(T) ? 0.9 : 1)` |
| 9 | 2 | nets, harpoons | 1486, 1687 | `× Math.max(T.skills.nets && fibreLately(T) ? 1.4 : 1, T.skills.harpoons ? 1.2 : 1)` on `take` and on `v` |
| 10 | 2 | grinding stone, earth oven | 759 | `nourish`: + 0.1 when `S.tribe.skills.quern` and the larder holds grain above 0.1 or fruit above 0.3; + 0.05 when `skills.oven` and the household's hearth is lit this tick |
| 11 | 2 | sickle | 1491, 2674 | `tg × (T.skills.sickle ? 1.25 : 1)`; harvest × `(T.skills.sickle ? 1.15 : 1)` |
| 12 | 2 | hare nets | 2879 | `SNARE_P × (T.skills.harenets && fibreLately(T) ? 1.6 : 1)` |
| 13 | 2 | spear-thrower, bow | 1717, 1747 | party `p ×` the larger of (bow 1.5, thrower 1.25); chance kill `p × (bow ? 1.3 : 1)` |
| 14 | 2 | smoking, pits, fermented fish | 2793, 2796 | after 2793: smoking, while the common hearth has fuel, `keeps.meat` and `keeps.fish` at most 0.5; pits, when `soil[campI] <= 0.95`, `keeps.grain` and `keeps.fruit` at most 0.6; fermented fish, while the hide card is at hand, `keeps.fish` at most 0.4. At 2796, pass a per-kind table to each larder's `rot()`: meat and fish × 0.5 while smoking is known and that hearth has fuel |
| 15 | 2 | fibre seen | 2877 | each morning, `if (HAVES.fibre.has(T)) T.fibreT = S.t` (`S.t` counts years) |
| 16 | 3 | watch fire | 2890, 1245 | at 2890, the threat raised × 0.3 at night while `T.skills.watchfire` and the hearth has fuel; at 1245, test every band with people: `S.tribes.some(B => cheb(b, B) <= (S.night && B.skills.watchfire ? 6 : 3))`; at nightfall a band with the watch fire burns one `FUEL_BURN` from the hearth |
| 17 | 3 | sledge | 2045, 1476, 1481 | `if (!T.carts) return T.skills.sledge && HAVES.wood.has(T) ? 1.5 : (T.skills.carrying ? 1.25 : 1)`; toil added × 0.5 with a sledge. Step 4 adds the carrying branch |
| 18 | 3 | stone axe | 277 | `fellPace`: + 0.15 when `S.tribe.skills.axe` and the person has no metal tool |
| 19 | 3 | clay floors | 2859 | `carried × (T.skills.floors ? 0.8 : 1)` for huts and houses |
| 20 | 3 | floors on posts | 1983, 1910 | `lake: T.skills.piles && !well && kind !== 'tent' && T.floodSeen && bank > 0.5`; the storey line keeps `best.lake`. Drop v2's `s.piles` and its change at 2811 |
| 21 | 3 | high ground | 1948 | `bank × (0.3 + (T.skills.highground ? Math.max(T.need.flood, 2) * 1.5 + 1.5 : T.need.flood * 1.5) + floodSeen + counsel)` |
| 22 | 3 | gifts | 819 | grudges fade × 1.5 when `T.skills.gifts` |
| 23 | 3 | carts count oxen | 2591 | `beasts` counts grown tame cattle only |
| 24 | 4 | gathering baskets | 1490 | `tf × (T.skills.gathering && HAVES.basket.has(T) ? 1.25 : 1)` |
| 25 | 4 | cooking in pots | 759 | + 0.1 when `skills.cooking` and `hasPots(q)` |
| 26 | 4 | pottery needs fired clay | `IDEAS.pottery.can` | `T.skills.fire && T.skills.firedclay` |
| 27 | 4 | cheese after a noticing | `IDEAS.cheese.can` | `(T.milked || 0) > (T.seen.cheese ? 10 : 20)`, and pots or hides |

Every change at 2811 and 1245 keeps `rnd()` calls where they were, except where a building now lacks `lake`: then the flood's `rnd()` runs for it. The table is re-run at each step anyway.

**D. View (`src/view.js`)**

Step 1:
1. The card text comes from `NEED_CARD`. Wants with nothing left to learn leave the row.
2. Things with open uses first; a spent thing card is greyed, with dots for its open uses (one fewer each time a use is found). A card out of season (fibre in deep winter) is greyed, not removed, so `deckFill` does not rebuild the row under the finger.
3. Each thing's `handle` verb in the stock reply; the cold + fire reply.
4. The Town panel's "Would come" list (2144) leaves out ideas with no want, so it never sorts on NaN or prints "from undefined".
5. Target: 4 wants and 5 things visible on an upright phone.

Step 2 and 3:
6. One Town panel line per known idea with its number; one person-card line where it shows on a person.
7. The watch fire drawn at the camp's edge at night (step 3).

Step 4:
8. The "Play" toggle on the "They have" label (section 5.1). The help line becomes: "Tap a want, then a thing they have. Turn on Play to let them handle two things."
9. Property words on each thing (long press shows them); text-only makeshift replies; the riddle after 3 wrong tries on one ripe want.
10. The noticing mark on a thing card when its want is selected.
11. `#dMsg` (capped at 2.6em, `index.html:27`) grows for a few seconds after a discovery, so the line with the finder's name is not cut off.

**E. Tests and the table**

1. `tests/invariants.js` 1330 to 1352:
   - reachability counts `PLAYS` as well as `RECIPES`;
   - a play pair shown with a child at play teaches fired clay;
   - with the store rationed and no child awake, play refuses;
   - in hand mode, nothing is found by play unless shown; a sighting teaches nothing;
   - `combine('cold', 'water')` still teaches nothing;
   - `toil + stone` teaches the axe; **once the axe is known**, it answers "an age after wood"; `tools` is never learned in the Wood Age (this replaces the test at 1345);
   - in guided mode, no hut or house gets `lake` before floors on posts are shown.
2. `tests/invariants.js` 587 to 600: each new idea has its `WORKS` entry.
3. A unit test: calling every `HAVES.has` and `combos()` leaves the random stream where it was.
4. `tests/table.js:73`: the quick player also tries every pair of things, with the Play switch on. Its options get the kit (`startWith`).
5. Done, at every step:
   - tests show 0 failed;
   - the game loads without console errors;
   - the standard 100-year table is re-run and added to `docs/RUNS.md`. Every new row moves the random stream and the quick player, so the old table is no longer comparable.

   Add these columns:
   - ideas known at years 5, 10 and 100;
   - the most ripe wants at once, and years with no ripe pair;
   - play finds, and distinct finders (step 4);
   - per land: kilns, storehouses and granaries standing at year 100.
6. A search of the tests found none that need pottery in every world. Pottery now needs clay at hand, and fired clay first from step 4, so idle worlds without clay will have no kiln. The granary no longer needs pottery, so they keep it.

**F. Docs**

1. `docs/COMBINE.md` rewritten from this note.
2. In `docs/ARCHITECTURE.md`, add to "Planned on purpose", and tell the owner plainly:
   - **the starting kit** (cord and tar known as well as fire; draped and awl-sewn hides, bedding, burial, heat-treated stone and care of the injured are taken as already inside today's numbers);
   - the new rows and play rows, fixed by hand like `IDEAS`;
   - the rules for when each thing is at hand (the tile counts; flint 1 in 3 by hash, or by exchange with a friendly band; clay beds 1 block in 2; wild grain 1 in 3; hides rot 40% a year and bone 5%; the hide card's 1 and 0.5);
   - each effect's size, and which effects are switches for the whole camp by choice: the needle, the spear-thrower, the bow, harpoons, the axe and gifts;
   - `PLAY_TRY`, the leisure conditions (energy 0.6, curiosity 0.3, children 2 to 12) and the yearly sightings in guided worlds;
   - the third less want after a noticing;
   - 0.5 Failed hunts for each party that fails;
   - **floors on posts:** guided worlds no longer build by the water on posts unless shown;
   - the cart and the plough are kept at the edge of the age, drawn by oxen only;
   - the kiln is the later Near Eastern form (early pots were fired in bonfires);
   - the dairy, the healer's house, the tally house and the workshop are game buildings, not history; no new row depends on them;
   - catching a calf and herding it at once folds centuries of taming into a moment, and herding can come before any dog;
   - **the idle idea loop's "one idea a year" (2558) is a cap set by the clock.** It is an existing rule. It is listed here, not changed in the slice; dropping it is the owner's choice.

Rough size:

| Step | Data | Judging and view | Hooks |
|---|---|---|---|
| 1 | about 60 lines | about 40 lines | 9 changes |
| 2 | about 70 lines | | 10 hooks |
| 3 | about 40 lines | | 8 hooks |
| 4 | about 50 lines | about 100 lines of play judging and view | |

### 8.3 Rows ready to paste

These follow today's `RECIPES` form. Each `say` is what the chronicle says, and `learn()` adds the finder's name and the thing that taught it. All thresholds are first guesses for the table.

```js
/* helpers, beside tameGrown (2352). hashAt(i, salt): the herb hash (188) with its own salt. wetEdge(i): a 4-neighbour is water */
const oxGrown = () => S.agents.some(b => b.alive && b.tame && b.sp === 'cow' && b.age >= b.d.mature * 0.75);
const waterIn = (T, r) => nearOf(T, r, i => water[i]) > 0;
const grainPut = T => mixOf(T, 'store').grain > 0.2 || T.sites.some(q => (q.larder || 0) > 0 && mixOf(q, 'larder').grain > 0.2);
const fishPut = T => mixOf(T, 'store').fish > 0.2;
const fibreLately = T => S.t - (T.fibreT == null ? -9 : T.fibreT) < 1;
const friendsOf = T => S.tribes.filter(B => B !== T && relOf(T.band, B.band).v > 0.1 && Math.hypot(T.x - B.x, T.y - B.y) <= BAND_REACH);
const flintAt = i => rock[i] >= 0.15 && !water[i] && hashAt(i, 11) % 3 === 0;
const wildGrainAt = i => !water[i] && tree[i] < 0.3 && height[i] < 5 && fert[i] > 0.5 && hashAt(i, 23) % 3 === 0;
const clayBedAt = i => hashAt(((i % N) >> 3) + 997 * (((i / N) | 0) >> 3), 37) % 2 === 0;
const fieldByWater = r => fieldTiles().some(i => field[i] && nearI(i, r, j => water[j]));   /* nearI: a count round one tile, as nearOf does round the fire */

/* STEP 1: HAVES */
bark:  { word: 'bark', has: T => nearOf(T, 10, i => tree[i] > 0.5) >= 6 },
clay:  { word: 'clay', has: T => nearOf(T, 10, i => !water[i] && bank[i] > 0.6 && rock[i] < 0.1 && height[i] < 4 && clayBedAt(i)) >= 4 },
reeds: { word: 'reeds', has: T => nearOf(T, 14, i => !water[i] && height[i] < 4 && (soil[i] > 0.9 || grass[i] > 0.2) && wetEdge(i)) >= 4 },
bone:  { word: 'bone', has: T => (T.bone || 0) >= 1 },
cord:  { word: 'cord', has: T => !!T.skills.cord },
earth: { word: 'earth', has: () => true },
seed:  { word: 'seed', has: T => grainPut(T) || nearOf(T, 12, wildGrainAt) >= 4 || friendsOf(T).some(B => B.skills.farm) },
/* stone: as today, or a ford within 16 */

/* STEP 1: RECIPES, new rows */
{ need: 'cold', have: 'bark', k: 'hut', say: 'Bark peeled in sheets and laid over bent poles. The people have built huts.', why: 'They strip bark for a roof, but they have never even pitched a tent to start from.' },
{ need: 'cold', have: 'reeds', k: 'hut', say: 'Reeds cut by the armful and bound over a frame of poles. The people have built huts.', why: 'They cut reeds for a roof, but they have never even pitched a tent to start from.' },
{ need: 'cold', have: 'earth', k: 'hut', can: T => HAVES.wood.has(T) || nearOf(T, 14, i => tree[i] > 0.2) >= 1 || HAVES.bone.has(T), say: 'A floor dug down out of the wind, poles over it and turf on the poles. The people have built huts, half under the ground.', why: T => made(T, 'tent') ? 'A pit out of the wind wants poles or bones to roof it, and there are none to hand.' : 'They scrape at the ground, but they have never even pitched a tent to start from.' },
{ need: 'crowd', have: 'stone', k: 'house', at: 0.8, why: 'Too many under each roof, but nobody has ever raised a hut to build a bigger one from.' },
{ need: 'crowd', have: 'clay', k: 'house', at: 0.8, can: T => HAVES.wood.has(T), say: 'Walls of woven rods daubed thick with clay, on a frame of posts: a bigger house.', why: T => made(T, 'hut') ? 'Clay makes a wall only over a frame of rods, and there is no timber here for one.' : 'Too many under each roof, but nobody has ever raised a hut to build a bigger one from.' },
{ need: 'spoil', have: 'seed', k: 'granary', why: 'A store raised off the ground wants a roof of their own beside it and grain to put in it.' },
{ need: 'water', have: 'stone', k: 'well', say: 'A shaft dug down to the water and lined with stones so it does not fall in. The people have a well.', why: NO_ROOF },
{ need: 'loss', have: 'elder', k: 'rites', say: 'The eldest says the names of the dead by the fire, and the others say them after. The people have begun to keep their dead.' },
{ need: 'loss', have: 'earth', k: 'rites', say: 'The dead laid side by side in one place, with what was theirs. The people have a burial ground.', why: 'Without fire to keep by them, the dead are only buried.' },
{ need: 'sick', have: 'water', k: 'well', at: 1.5, why: NO_ROOF },
{ need: 'cross', have: 'cord', k: 'bridge', say: 'Logs lashed together with cord and laid across the ford.', why: 'They look from the cord to the river. Nobody here has raised so much as a hut; laying timber over water is beyond them yet.' },
{ need: 'reckon', have: 'bone', k: 'writing', say: 'Notches cut along a bone, one for each thing owed.', why: 'Marks cut in a bone are for what is owed, and there is not yet so much in the store to keep count of.' },

/* STEP 1: RECIPES, rows changed */
{ need: 'spoil', have: 'clay', k: 'pottery', why: 'Clay would keep food dry if it were hardened, and they have no fire to harden it.' },   /* replaces spoil + earth */
{ need: 'loss', have: 'herbs', k: 'rites', say: 'Flowers and sweet herbs laid in the grave under the dead. The people have begun to keep their dead.' },   /* replaces loss + herbs -> medicine */
/* irrigation's why: 'Water led to the crops wants fields to lead it to, and a river or lake close by them.' */
/* granary's why (spoil + wood): 'A store raised off the ground wants a roof of their own beside it and grain to put in it.' */
/* cheese's why: 'Not yet enough milk goes sour for anyone to think of keeping it, or nothing to strain it through.' */

/* STEP 1: IDEAS, changed */
granary:    can: T => (made(T, 'hut') || made(T, 'house')) && grainPut(T)
irrigation: can: T => T.skills.farm && (fieldByWater(8) || !!T.well)   /* the well only as a source where it already stands */
plough:     can: T => T.skills.farm && oxGrown()
cheese:     can: T => (T.milked || 0) > 20 && ((T.pots || 0) > 0 || HAVES.hide.has(T)), say without 'salted'
medicine:   need: 'sick', at: 1.5
writing:    at: 1.0, word: 'tally sticks'
council:    at: 1.2

/* STEP 2: HAVES */
flint: { word: 'flint', has: T => nearOf(T, 24, flintAt) >= 1 || friendsOf(T).some(B => nearOf(B, 24, flintAt) >= 1) },
fibre: { word: 'fibre', has: T => nearOf(T, 12, i => !water[i] && grass[i] > 0.4) >= 6 || nearOf(T, 14, i => tree[i] > 0.2 && bank[i] > 0.3) >= 3 },
nuts:  { word: 'nuts', has: T => mixOf(T, 'store').fruit > 0.5 || T.sites.some(q => (q.larder || 0) > 0 && mixOf(q, 'larder').fruit > 0.5) || nearOf(T, 14, i => fruit[i] > 0.1) >= 2 },
hide:  { word: 'hides', has: T => !!T.hideCard },
tar:   { word: 'tar', has: T => !!T.skills.tar && !!T.skills.fire && HAVES.bark.has(T) },

/* STEP 2: RECIPES. The nets rows go before irrigation's */
{ need: 'hunger', have: 'water', k: 'nets', can: T => !!T.skills.cord, say: 'Cord knotted into a net and set across the water. It comes up full.', why: 'They watch the fish slip past their hands. Something knotted, to hold them, is wanting.' },
{ need: 'hunger', have: 'cord', k: 'nets', can: T => waterIn(T, 20), say: 'Cord knotted into a net and set across the water. It comes up full.', why: 'Knotted cord would hold fish, if there were water near enough to fish.' },
{ need: 'hunger', have: 'fibre', k: 'nets', can: T => !!T.skills.cord && waterIn(T, 20), say: 'Nettle fibre twisted and knotted into a net. It comes up full.', why: 'A net wants water near enough to set it in.' },
{ need: 'hunger', have: 'bone', k: 'harpoons', can: T => waterIn(T, 20), say: 'Antler cut into barbed points and set on shafts. The fish that slip past the hand are speared.', why: 'A barbed point is for fish, and there is no water near enough to fish.' },
{ need: 'hunger', have: 'stone', k: 'quern', can: T => HAVES.seed.has(T) || HAVES.nuts.has(T), say: 'Seed and roots rubbed between a flat stone and a round one: meal that goes further.', why: 'A flat stone and a round one, and nothing put by to grind between them.' },
{ need: 'hunger', have: 'nuts', k: 'quern', can: T => HAVES.stone.has(T), say: 'Acorns and roots crushed between a flat stone and a round one: meal that goes further.', why: 'Acorns want crushing, and there is no stone to hand to crush them on.' },
{ need: 'hunger', have: 'flint', k: 'sickle', can: T => HAVES.seed.has(T), say: 'Flint blades set in a curved haft. Seed grass falls to it in armfuls.', why: 'A sharp edge, and no stand of seed grass near enough to cut.' },
{ need: 'hunger', have: 'tar', k: 'sickle', can: T => HAVES.flint.has(T) && HAVES.seed.has(T), say: 'Flint blades set in a curved haft with pitch. Seed grass falls to it in armfuls.', why: 'Glue to set blades in a haft wants flint to set, and seed grass to cut.' },
{ need: 'hunger', have: 'fire', k: 'oven', can: T => HAVES.stone.has(T) || HAVES.clay.has(T), say: 'Stones heated in the fire and buried with the food in a pit. It comes out cooked through, and nothing burnt.', why: 'They have fire, but nothing to hold its heat round the food.' },
{ need: 'cold', have: 'clay', k: 'daub', can: T => HAVES.wood.has(T) || HAVES.reeds.has(T), say: 'Wet clay pressed into walls of woven rods, drying hard. The draughts are gone.', why: T => made(T, 'hut') ? 'Clay wants a wall of woven rods or reeds to hold it, and there is nothing to weave.' : 'Clay would stop the wind in a wall, but there is no hut here to daub.' },
{ need: 'cold', have: 'hide', k: 'clothes', can: T => !!T.skills.needle, say: 'Hides cut to the body and sewn close in layers. They can stay out in the cold for longer.', why: 'Hides tied on let the wind in. Something fine enough to sew them close is wanting.' },
{ need: 'cold', have: 'fibre', k: 'capes', can: T => !!T.skills.cord, say: 'Grass and bast twined into capes and leggings. The rain runs off them.', why: 'Loose stems blow away. They would have to be twisted into cord first.' },
{ need: 'cold', have: 'cord', k: 'capes', can: T => HAVES.fibre.has(T), say: 'Grass and bast twined into capes and leggings. The rain runs off them.', why: 'Cord alone covers nobody; it wants grass or bast to twine into it.' },
{ need: 'cold', have: 'bone', k: 'needle', can: T => HAVES.flint.has(T) || HAVES.stone.has(T), say: 'A splinter of bone scraped to a point and bored through at one end: a needle.', why: 'A splinter of bone, and nothing hard enough to point it or bore it.' },
{ need: 'hunt', have: 'cord', k: 'harenets', say: 'Long nets of cord strung across the runs. Hares are driven into them, many at a time.' },
{ need: 'hunt', have: 'bone', k: 'thrower', say: 'An antler hook to throw the spear with. It flies twice as far.' },
{ need: 'hunt', have: 'wood', k: 'bow', can: T => !!T.skills.cord && (!!T.skills.tar || HAVES.flint.has(T)), say: 'A springy stave strung with cord, and darts tipped with flint. The dart flies before the beast hears it.', why: 'A springy stave would throw a dart, if there were cord to string it.' },
{ need: 'spoil', have: 'fire', k: 'smoking', can: T => HAVES.wood.has(T), say: 'Meat and fish hung on racks of poles over the smoke. It keeps, and the flies stay off.', why: 'Smoke would keep the meat, but there are no poles to hang it over the fire.' },
{ need: 'spoil', have: 'earth', k: 'pits', say: 'A pit dug in dry ground, lined with grass and sealed with earth. Grain and nuts keep.' },
{ need: 'spoil', have: 'bark', k: 'pits', say: 'A pit lined with bark and sealed with earth. Grain and nuts keep.' },
{ need: 'spoil', have: 'nuts', k: 'pits', say: 'Acorns and hazelnuts put down in a pit and sealed with earth. They keep through the winter.' },
{ need: 'spoil', have: 'hide', k: 'ferment', can: fishPut, say: 'Fish packed into a pit wrapped in skins, and left to sour. It keeps for months.', why: 'Skins to wrap food in, and no catch of fish to keep.' },

/* STEP 2: IDEAS. Rot strengths move to the want's scale: pottery 6, granary 8, cheese 5 */
daub:     { need: 'cold',   at: 0.6,  can: T => made(T, 'hut') },
clothes:  { need: 'cold',   at: 0.55, can: T => !!T.skills.needle },
capes:    { need: 'cold',   at: 0.45, can: T => !!T.skills.cord },
needle:   { need: 'cold',   at: 0.5,  can: () => true },
nets:     { need: 'hunger', at: 0.3,  can: T => !!T.skills.cord && waterIn(T, 20) },
harpoons: { need: 'hunger', at: 0.3,  can: T => waterIn(T, 20) },
quern:    { need: 'hunger', at: 0.4,  can: () => true },
oven:     { need: 'hunger', at: 0.25, can: T => !!T.skills.fire },
sickle:   { need: 'hunger', at: 0.4,  can: () => true },
harenets: { need: 'hunt',   at: 0.3,  can: T => !!T.skills.cord },
thrower:  { need: 'hunt',   at: 0.45, can: () => true },
bow:      { need: 'hunt',   at: 0.7,  can: T => !!T.skills.cord },
smoking:  { need: 'spoil',  at: 3,    can: T => !!T.skills.fire },
pits:     { need: 'spoil',  at: 4,    can: () => true },
ferment:  { need: 'spoil',  at: 4,    can: () => true },

/* STEP 3: HAVES */
axe: { word: 'axe', card: 'a stone axe', has: T => !!T.skills.axe && (HAVES.flint.has(T) || HAVES.stone.has(T) || HAVES.bone.has(T)) },

/* STEP 3: RECIPES. The stone axe row goes before toil + stone -> tools; T9 goes before toil + beast -> wheel */
{ need: 'toil', have: 'stone', k: 'axe', can: T => waterIn(T, 20) && !!(T.skills.cord || T.skills.tar), say: 'A tough stone pecked to shape and ground on wet sand for days, then bound to a handle. The trees come down sooner.', why: 'A tough stone could be ground to an edge, but there is no water near to grind it with.' },
{ need: 'toil', have: 'flint', k: 'axe', can: T => !!(T.skills.cord || T.skills.tar), say: 'A flint head knapped and bound fast to a handle. The trees come down sooner.', why: 'A good edge in the hand, but nothing to bind it to a handle.' },
{ need: 'toil', have: 'tar', k: 'axe', can: T => HAVES.flint.has(T) || HAVES.stone.has(T) || HAVES.bone.has(T), say: 'A stone set in a handle with pitch. The trees come down sooner.', why: 'Glue to set a head in a handle, and nothing to set.' },
{ need: 'toil', have: 'bone', k: 'axe', can: T => !!(T.skills.cord || T.skills.tar), say: 'A heavy antler cut to an edge and set on a handle. The trees come down sooner.', why: 'An antler with an edge, and nothing to bind it to a handle.' },
{ need: 'toil', have: 'wood', k: 'sledge', can: T => !!T.skills.cord, say: 'Two runners bound with cord: a load dragged instead of carried.', why: 'Two runners would drag a load, if there were cord to bind them.' },
{ need: 'toil', have: 'cord', k: 'sledge', can: T => HAVES.wood.has(T), say: 'Two runners bound with cord: a load dragged instead of carried.', why: 'Cord to bind a sledge, and no timber here for runners.' },
{ need: 'toil', have: 'beast', k: 'sledge', can: () => oxGrown(), say: 'The ox yoked to a sledge. It drags what four could not carry.', why: 'A beast could pull, if it were an ox grown and trained to it.' },
{ need: 'danger', have: 'fire', k: 'watchfire', say: 'A fire kept high all night at the edge of the camp, and one awake to feed it. The wolves keep their distance.' },
{ need: 'sick', have: 'clay', k: 'floors', say: 'Floors of beaten clay, swept, and laid fresh over the old. Less filth underfoot, less fever.', why: 'Clay would make a floor that can be swept, but nobody here has a floor of their own to lay it on.' },
{ need: 'flood', have: 'wood', k: 'piles', can: T => !!T.skills.axe, say: 'Floors raised on posts, out of the water\'s reach.', why: T => !T.skills.axe ? 'Posts to lift a floor above the water want an axe to fell and point them.' : 'Posts would lift a floor above the water, but nobody here has raised so much as a hut.' },
{ need: 'flood', have: 'axe', k: 'piles', can: T => HAVES.wood.has(T), say: 'Posts felled and pointed, and floors raised on them out of the water\'s reach.', why: 'An axe to point posts, and no timber here to point.' },
{ need: 'flood', have: 'earth', k: 'highground', say: 'The new houses go up on the dry rise, above where the water came.' },
{ need: 'order', have: 'bone', k: 'gifts', can: T => HAVES.flint.has(T) || HAVES.stone.has(T), say: 'Beads of bone and teeth bored and strung, and given between households. Old grudges are let go sooner.', why: 'A bead wants a hole bored through it, and there is nothing hard enough to bore it.' },
/* palisade's why: 'Stakes set close enough to stop a wolf want an axe to fell and point them.' (when the hut is made but the axe is not) */

/* STEP 3: IDEAS (and two changed) */
axe:        { need: 'toil',   at: 1.0, can: T => !!(T.skills.cord || T.skills.tar) },
sledge:     { need: 'toil',   at: 0.8, can: () => true },
watchfire:  { need: 'danger', at: 0.6, can: T => !!T.skills.fire },
floors:     { need: 'sick',   at: 1.0, can: T => made(T, 'hut') || made(T, 'house') },
piles:      { need: 'flood',  at: 1.0, can: T => (made(T, 'hut') || made(T, 'house')) && !!T.skills.axe },
highground: { need: 'flood',  at: 0.6, can: () => true },
gifts:      { need: 'order',  at: 0.8, can: () => true },
palisade:   can: T => T.skills.hut && T.skills.axe
wheel:      can: T => oxGrown() && T.skills.sledge

/* STEP 4: HAVES */
basket: { word: 'basket', has: T => !!T.skills.basket && (HAVES.reeds.has(T) || HAVES.fibre.has(T)) },
pots:   { word: 'pots', has: T => (T.pots || 0) >= 1 },

/* STEP 4: RECIPES */
{ need: 'hunger', have: 'clay', k: 'pottery', at: 0.4, can: T => waterIn(T, 20), say: 'Clay shaped into a pot and hardened in the fire. Fish and roots simmer in it.', why: 'Clay would hold a stew if it were hardened, and nobody here has seen clay go hard in a fire.' },
{ need: 'hunger', have: 'basket', k: 'gathering', say: 'Baskets on the hip, and both hands free to pick. More comes home from the wild.' },
{ need: 'hunger', have: 'pots', k: 'cooking', say: 'Food simmered in pots over the hearth. Nothing is lost in the fire.' },
{ need: 'spoil', have: 'pots', k: 'cheese', why: 'Not yet enough milk goes sour for anyone to think of keeping it.' },
{ need: 'toil', have: 'hide', k: 'carrying', say: 'A strap across the brow and a frame on the back. One carries what two did.' },
{ need: 'toil', have: 'basket', k: 'carrying', say: 'A deep basket on the back with a strap across the brow. One carries what two did.' },
{ need: 'toil', have: 'fibre', k: 'carrying', can: T => !!T.skills.cord, say: 'A broad band of bast across the brow takes the weight of the load.' },
{ need: 'reckon', have: 'clay', k: 'writing', can: T => !!T.skills.firedclay, say: 'Little shapes of fired clay, one for each thing owed, kept in a bag.', why: 'Clay shapes would keep count if they were hardened, and nobody here has seen clay go hard in a fire.' },
/* spoil + clay -> pottery's why becomes: 'Clay would keep food dry if it were hardened, and nobody here has seen clay go hard in a fire.' */

/* STEP 4: IDEAS (and one changed) */
gathering: { need: 'hunger', at: 0.25, can: () => true },
cooking:   { need: 'hunger', at: 0.3,  can: T => !!T.skills.pottery },
carrying:  { need: 'toil',   at: 0.8,  can: () => true },
firedclay: { need: null,     at: 0,    can: T => !!T.skills.fire },
basket:    { need: null,     at: 0,    can: () => true },
pottery:   can: T => T.skills.fire && T.skills.firedclay
cheese:    can: T => (T.milked || 0) > (T.seen.cheese ? 10 : 20) && ((T.pots || 0) > 0 || HAVES.hide.has(T))

/* STEP 4: PLAYS. who: 'child', 'grown' or 'any'. k: what is learned; seen: an idea that then needs a third less want */
{ a: 'clay',  b: 'fire',  k: 'firedclay', who: 'child', say: n => n + ' made a little beast of clay and left it in the embers. In the morning it rang like stone.' },
{ a: 'bone',  b: 'flint', k: 'needle', who: 'grown', say: n => n + ' scraped a splinter of bone to a point with a flint, and bored an eye in its end: a needle.' },
{ a: 'reeds', b: 'fibre', k: 'basket', who: 'child', say: n => n + ' wove reeds over and under a ring of bast, as the children plait grass. It held a double handful of nuts: a basket.' },
{ a: 'bark',  b: 'fibre', k: 'basket', who: 'grown', say: n => n + ' folded a sheet of birch bark and stitched its sides with bast. It held nuts and roots: a basket.' },
{ a: 'wood',  b: 'water', seen: 'bridge', who: 'child', say: n => n + ' and the other children pushed a log across the brook and ran over it.' },
{ a: 'hide',  b: 'fire',  seen: 'smoking', who: 'grown', say: n => n + ' hung a hide in the smoke to cure. Meat left beside it kept, and the flies stayed off.' },
{ a: 'milk',  b: 'fire',  seen: 'cheese', who: 'grown', say: n => n + ' left milk standing in the warm by the fire. By morning it had soured and set thick.' },
{ a: 'nuts',  b: 'fire',  seen: 'pits', who: 'any', say: n => n + ' roasted hazelnuts in the embers. The ones left over were still good a season later.' },
{ a: 'stone', b: 'fire',  seen: 'oven', who: 'any', can: T => waterIn(T, 20), say: n => n + ' dropped a hot stone from the fire into a skin of water. The water seethed.' },
/* kit rows: live only in worlds made without the kit */
{ a: 'fibre', b: 'water', k: 'cord', who: 'any', say: n => n + ' left nettle stems soaking at the water. They split into long clean strands that twist into cord.' },
{ a: 'bark',  b: 'fire',  k: 'tar', who: 'grown', say: n => n + ' fed birch bark to the fire against a stone. Black pitch ran from it and set hard: the people have tar.' },
{ a: 'wood',  b: 'wood',  k: 'fire', who: 'grown', say: n => n + ' spun a stick in a notched board until the dust smoked. The people have fire.' }
/* and the kit IDEAS: cord: { need: 'toil', at: 0.3, can: () => true }, tar: { need: null, at: 0, can: T => !!T.skills.fire }, with RECIPES row toil + fibre -> cord */
```

The target for the table: in a 100-year idle run, about one find every 2 to 3 years; 1 to 3 ripe wants at most times after year 3, and never more than 4. The strengths that matter most:
- the Failed hunts gain of 0.5;
- the Rot strengths (3 to 8);
- `PLAY_TRY`.

---

## 9. What stays out, and why

**The starting kit: not finds, because every band already had them.** They are inside today's numbers.

| Already had | Evidence | In the sim |
|---|---|---|
| cord | Abri du Maras, 41,000 to 52,000 years ago | known from the start |
| birch tar to haft tools | Campitello, about 200,000; Königsaue, 43,000 to 48,000 | known from the start |
| hides worn, sewn with an awl | clothing lice 83,000 to 170,000 years ago; awls at Blombos, about 75,000 | the cold felt out of doors today |
| bedding renewed and burnt, with leaves that keep fleas off | Border Cave, about 200,000; Sibudu, 77,000 | the fouling of each roof today |
| burial | Qafzeh and Skhul, about 100,000 | a single grave; the rows teach cemeteries and the shrine |
| heat-treated stone | Pinnacle Point, 164,000 to 72,000 | not modelled |
| care of the injured | Shanidar 1 | the healer's care without herbs |

**Left out for now:**

| Left out | Why | Could come back if |
|---|---|---|
| Metal (copper, bronze, iron) and the smithy | beyond the Wood Age cap, the owner's choice | the cap is lifted |
| Dressed stone, mortar, lime plaster, concrete | beyond the cap. Lime plaster is older than metal (the Göbekli Tepe floors), so this is a choice. It is already listed under "Planned on purpose" | the cap is lifted |
| Writing proper | it began about 3300 BCE, with cities. Tally sticks and clay tokens stand in for it | |
| The wheel, the cart, the plough | kept, because the game has them and their drawings. They are the very edge of the age (about 4000 to 3500 BCE), and drawn by oxen only | |
| Water vessels | carrying water costs nothing in the sim, so they would only quiet a want. Rows W2 to W5, W7 and W8 are kept for next | each household's daily fetch takes a share of a step |
| Wild grain carried home before farming | the sim's gatherers bring greens from grass, never grain, so the granary still follows the first harvest in practice | gatherers with the sickle on wild grain tiles bring grain (S to M) |
| Mud brick | true to the age (Jericho, about 9000 BCE), but it needs a new house form and a drawing (M) | a drawing exists |
| Rafts, dugouts, reed and skin boats | true, but the sim cannot move people over water (L). Rows X4 to X6 are kept for later | routing over water |
| Dogs | true (14,000 years ago), but they need a tame meat-eater that hunts and warns (L). Rows U5 and D4 are kept for later | a dog as a beast |
| Salt | there is no brine or salt spring in the land | a spring layer |
| Shellfish and shell beads | there are no shellfish | a shore species |
| Feathers, fletching, birds | there are no birds | a waterfowl species |
| Honey and wax | there are no bees | |
| The cat | there are no mice in the store | mice |
| Cloth, the loom, wool | flax and sheep are not in the sim, and wool is past the window | flax as a crop |
| Snowshoes and skis | snow does not slow walking in the sim | snow that costs steps |
| Thirst and waterskins on the trail | the sim has no body water | |
| Fermented drink and feasts | they need a feast to happen (M). Kept for later (L5, O3, Y15) | |
| Trepanation, dentistry, splints | the sim has no injuries | an injury model |
| Ochre | there is no ochre in the ground | a hash share of rock tiles |
| Mammoth-bone houses | there are no mammoths. Bone as a roof frame for pit houses stands in (C5) | |
| Learning fire from a burning tree | it never happened in the probe, and the founders know fire anyway | |

---

## Decisions for the owner

**Answered (2026-11-29).** The owner left these to me: all eleven are taken as recommended below, except item 1, where the owner chose more: the guided game starts with nothing at all, not even fire, cord or tar (see `docs/ARCHITECTURE.md`, "The guided game begins knowing nothing").

1. **The starting kit.** History says every band already had cord, birch tar, worn hides, bedding and burial.
   - I advise starting with `startWith: ['fire', 'cord', 'tar']`, and taking the rest as already inside today's numbers. The first finds are then the truly later ones: fired clay, the needle and fitted clothes, nets, harpoons, the bow, pits and smoking, the axe.
   - It costs little in play: cord as a card opens five wants from the first day. Thing + thing still has nine finds in the slice.
   - If you prefer cord to be found, leave it out of `startWith`. The kit rows (T6, Y1, Y2) then come alive, and I would list cord and tar under "Planned on purpose" as bends of history.
2. **Pottery needs fired clay first.** Fired clay was known long before pots; requiring it first is our choice, not a law of history (East Asian pots had no stage of fired figures). It adds a step, and no pots where there is no clay. The granary no longer needs pottery, so no land loses its store. I advise yes.
3. **Rename what "writing" shows** to "tally sticks", keeping the key. I advise yes.
4. **Keep the cart and the plough** at the edge of the age, drawn by oxen only, and the cart only after the sledge. I advise yes.
5. **Play in the guided game only when shown**, through its own Play switch, with yearly sightings as hints. I advise yes: the rule and the test already require it.
6. **Wrong tries stay free**, with text replies that point at a property. A small cost for a pair with nothing in common (one step of the shown person's work) would stop scanning every pair. I advise trying it after the slice, once the table shows how play goes.
7. **The slice in four steps,** each with its own table, as in section 8.1. I advise yes.
8. **Floors on posts need the idea.** Today guided worlds build on posts by the water after the first flood, with nobody shown anything. After step 3 they will not, until the player shows floods + wood. I advise yes; it is what guided mode means.
9. **The palisade and the floors on posts wait for an axe.** It adds a step before the palisade, which exists today. I advise yes.
10. **Medicine moves from Grief to Fever** in idle worlds, and grief + herbs teaches flowers for the dead. I advise yes.
11. **The idle loop's "one idea a year"** is an existing cap set by the clock. I list it and leave it in the slice. Dropping it would change idle pacing a great deal; it is your call.

---

## Corrections applied

From `critique-history.md` (H) and `critique-play.md` (P). Numbers are the critiques' own.

| From | Correction | Where |
|---|---|---|
| H1, P17 | The starting kit: cord and tar known; worn hides, bedding, burial as baseline. Bedding rows S3 and S4 and play rows Y13 and Y14 removed; clothes now teach fitted clothes; cemeteries and the shrine, not graves | §1, §2, §4.4, §5.3, §9, Decision 1 |
| H2, P18 | Toil + stone teaches the ground stone axe, then "beyond"; the test changes | T2, §8.2 E |
| H3 | Flint also by exchange with a friendly band; the antler axe (T8); ford cobbles kept; the "20 quarry trips" fallback dropped (P24) | §2, T8 |
| H4 | Farming needs wild grain or grain put by, or a farming neighbour's seed; fruit no longer counts; the nuts card split off; folding of domestication said plainly | §1, §2, H1, §8.2 F |
| H5, P24, P25 | Oxen only pull; toil + beast teaches the ox sledge before the cart; the plough no longer needs the workshop | H2, T1, T9 |
| H6 | Bark and reed hut precedents marked ethnographic or likely | C3, C4 |
| H7 | Pit houses need poles (scrub) or bone | C5 |
| H8, P23 | Daub on huts and houses only, with wood or reeds for the wattle | C7 |
| H9 | Awl-sewn hides are the baseline; the needle is cut with flint or stone (C10) | C8, C10 |
| H10 | Capes are their own idea, twined, × 0.9; earlier precedents cited | C9, C14 |
| H11 | Thatch needs cord | C11 |
| H12 | Dung fuel precedents cited | C12 |
| H13 | Crowd + clay needs wood at hand (wattle and daub) | R3 |
| H14, P24 | Irrigation from a river or lake within 8 of a field, not a well | H3 |
| H15 | The sickle needs wild or sown grain, not farming | H7, H8 |
| H16 | The grinding stone needs grain or nuts and roots | H6, H19 |
| H17 | The weir catches more; fish do not regrow faster; it needs the axe | H11 |
| H18 | Hunger + clay → pottery for cooking; the H12 citation fixed | H18, H12 |
| H19 | "Soured milk", needing a container | H13 |
| H20 | The bow needs tar or flint as well as cord | U3 |
| H21 | Pit traps on game trails | U4 |
| H22 | The dog's origin marked debated; tame wolves at the midden as a second cause | U5, event card |
| H23 | Pottery dates fixed; the kiln listed as the Near Eastern form | P1, §8.2 F |
| H24, P3 | The granary needs a hut and grain put by, not farming or pottery, in step 1 | P2 |
| H25, P24 | Cheese needs pots or hides; "salted" dropped | P4 |
| H26 | Pit precedents fixed; pits keep grain, nuts and roots; P8 marked inferred | P7, P8 |
| H27 | Vessel precedents fixed | W2, W3, W5 |
| H28 | The axe needed for the palisade, floors on posts and the weir | D1, F2, H11 |
| H29, H30 | Sledge and axe precedents reworded | T3, T5 |
| H31 | Loss + earth → a burial ground; stone-lined graves cited for L1 | L6, L1 |
| H32 | Loss + herbs → flowers for the dead; medicine stays on fever | L4 |
| H33 | Feasts from any food; Hilazon Tachtit was meat | L5 |
| H34 | The midden's motive marked inferred | S1 |
| H35 | Wooden tallies inferred; Lebombo and Ishango moved to K2 | K1, K2 |
| H36 | Bone and tooth beads cited; flint or stone to bore them | O2 |
| H37 | Dark + wood (pine torches); Chauvet date fixed | N4, N1 |
| H38 | Reed torches, not rushlights | N2 |
| H39 | Fat lamps need bone, not hides | N3 |
| H40 | Moot: heat-treated flint is baseline, so Y14 is removed | §5.3 |
| H41 | Milk + fire reworded: it sours standing in the warm | Y9 |
| H42 | Ohalo II and Revedin cited | Y12 |
| H43 | Moot: aromatic bedding is baseline, so Y13 is removed | §5.3 |
| H44 | Brewing needs a container | Y15 |
| H45 | Stone on stone stands for pyrite on flint; wood + wood → fire added as a kit row | C1, Y16, Y17 |
| H46, P27 | Children 2 to 12 play, whatever they are doing at the moment | §5.1 |
| H47 | Added: bored bead (Y18), roasted nuts (Y19), stone boiling (Y20), floating log (Y21) | §5.3 |
| H48 | Hunger + bone → harpoons and leisters, in step 2 | H16 |
| H49 | Hunger + fire → earth oven, in step 2 | H17 |
| H50 | Drying racks, fermented fish (step 2), cold caches; smoking needs wood for racks | P6, P9 to P11 |
| H51 | Drive lanes and poisoned points | U6, U7 |
| H52 | Thorn ring and fold | D5, D6 |
| H53 | Carrying gear (step 4) and antler wedges | T10, T11, T13, T12 |
| H54 | Reed boat | X6 |
| H55 | Seals on stores and wooden troughs added (care of the sick not taken) | O4, W8 |
| H56, H57 | Wording: "except the cart and the plough"; "in Europe"; fired clay first is our choice | short version, §1, Decision 2 |
| H58 | Late examples marked; La Marmotta cited | C9, F2, X5, W2, T10 |
| H59 | Calibrated dates for Pavlov and Dolní Věstonice | C9, H9, U1 |
| H60 | One-job buildings listed as game buildings; no new row depends on them | §8.2 F |
| P1 | Floors on posts gate the existing `lake` flag; v2's `s.piles` dropped | F2, §8.2 C 20 |
| P2 | Play has its own switch | §5.1, §8.2 D 8 |
| P4 | High ground fixed so learning it never weakens the push | F4 |
| P5 | The watch fire lowers the threat, works for every band and burns fuel | D2 |
| P6 | Smoking reaches the larders | P6, §8.2 C 14 |
| P7 | Vessels moved to next, behind a real fetch cost | W2 to W8 |
| P8 | Snares exist; U1 is hare nets | U1 |
| P9 | Mirror rows for Crowding and Wading in step 1; Counting and Quarrels tuned in step 1 | R2, R3, X2, K1, O1 |
| P10 | Mirror rows for made things; P3, L3, C10 pulled in; every card used | C14, H5, H20, T7, P3, L3, C10 |
| P11 | Property words, text replies, riddles in step 4 (cost left to the owner) | §7, §8.2 D 9 |
| P12 | `T.via` recorded and named; variant trade-offs next; the card probe before step 1; the clay rule tightened | §6.7, §8.1, §2 |
| P13 | Strengths follow each want's scale (my numbers, not the critique's) | §3, P1 to P12, T rows |
| P14 | Failed hunts +0.5; strengths 0.3, 0.45, 0.7; measured first | §3, U1 to U3 |
| P15 | A trace per idea: piles drawn, watch fire drawn, panel and person lines; `#dMsg` grows | §8.2 D |
| P16 | Guided sightings; play rows hinted in `why` lines | §5.1, §8.3 |
| P19 | Effects held by their material (fibre in the year, hides, wood, fuel); the rest listed as switches | §8.2 C, F |
| P20 | `NEED_CARD`; answered wants leave the row; spent things greyed | §3, §8.2 D |
| P21 | Hides and bone credited to the killer's band | §2, §8.2 C 1 |
| P22 | Noticings count in idle mode and mark the thing card | §5.2, §8.2 B 13 |
| P26 | No cap on idle play finds; the existing idea-loop cap listed | §5.1, §8.2 F, Decision 11 |
| P28 | "Would come" filters ideas with no want | §8.2 D 4 |
| P29 | The slice in four steps, each with its own table | §8.1 |
| P30 | `HAVES` answers kept per tick | §2, §8.2 A 3 |
| P31 | The hide card at 1 and 0.5; out-of-season cards greyed | §2, §8.2 D 2 |
| P32 | A verb per thing; a reply for cold + fire | §4.4 Cold, §8.2 D 3 |

---

## Critique not taken

- **H1, the bead row.** The critique lists beads as baseline and also as a later custom to teach. I kept order + bone → gifts as a village's custom for settling quarrels. Bead-giving itself is old, and the row says so through its precedent.
- **H4 (b), farming and herding mainly by contact.** Taken for seed now: a farming neighbour's seed is at hand from step 1. Not taken for herding in the slice. A calf passing between bands means moving a beast from one band to another (M), so it waits for contact cards. Herding by catching a calf stays, and the docs say it folds centuries of taming.
- **H6, bark at hand only in late spring.** True (bark peels while the sap runs), but it would make the card blink with the seasons. Bark once peeled keeps, so a band has it all year.
- **H9, "a needle or an awl" as alternative means for C8.** With an awl as an equal means, bone at hand would always do and the needle would open nothing. Awl-sewn hides are now the baseline (H1), and the row teaches what history ties to the eyed needle: fitted, layered clothes.
- **H28, the axe for the sledge.** A drag or travois of poles needs no felling, and runners can come from deadwood. The axe gates the heavy timber work only: the palisade, the floors on posts, the weir, the dugout and the longhouse.
- **H40 and H43, retargeting Y14 and Y13.** Both rows are removed instead: heat-treated flint and leaves in the bedding are baseline, older than the game's start.
- **H47, "fibre alone, twisted by idle hands, gives cord".** The panel pairs two cards; one card alone is no gesture. Cord is in the kit anyway, and Y1 covers worlds without it.
- **H55, care of the sick (sick + elder).** Care of the injured is baseline (Shanidar 1, in `history.md` §1), and the sim already has the healer's care without herbs. A row would teach what the band already does.
- **P7, a real cost for vessels inside the slice.** I moved vessels to next, as the critique allowed, rather than build the fetch cost (M) into a slice that has no new loops. So Far water has one idea in the slice, the well, from earth or stone.
- **P9, hiding a want's card while none of its rows can ever be met.** "Ever" cannot be judged honestly while the world changes. Tuning Counting and Quarrels so they rise does the same job.
- **P11, the R6 makeshift that eases a want by 10%.** An ease with nothing behind it in the world is the same fault as v2's vessels. The replies stay text that points; nothing eases.
- **P11, a cost for wrong tries inside the slice.** Left to the owner (Decision 6). On a phone a mis-tap is easy. The table should first show how play goes with the Play switch, riddles and sightings.
- **P12, the variants' trade-offs inside the slice.** `T.via` is recorded in step 1. The trade-offs (§6.7) wait for the slice's table, because they need tuning against it.
- **P13, the critique's numbers** (smoking 6, pits 8, pottery 10, granary 14; sledge 2.5, axe 3.5). The lowest peaks seen are Rot 12 and Toil 2.0. So the granary at 14, or the sledge and the axe above 2.0, could never ripen in some worlds. I used a rule instead: no strength above the lowest peak, and the hardest at about two-thirds of it. That gives Rot 3 to 8 and Toil 0.8 to 1.0.
- **P14, counting missed chance hunts at 1747.** A chance hunt is a probability each tick, not an event, so there is no "miss" to count without new state. The +0.5 for a failed party is kept, and the want is measured before its strengths are fixed.
- **P19, holding every effect to a material.** The needle, the spear-thrower, the bow, harpoons, the axe and gifts stay switches for the whole camp. These are tools of bone, stone and wood that last; a stock to track for each would be a large change. They are listed under "Planned on purpose" as switches by choice.
- **P24, "a well, or water within 6 of the fields", for irrigation.** I took the history critique's stricter fix: a river or lake within 8 of a field. The well alone no longer gives irrigation, because no early ditch was fed from a well. The well still dampens fields by bucket, as today.
- **P26, dropping the existing idea loop's one-a-year cap.** Listed, not dropped. It is an existing rule and drives idle pacing; changing it is the owner's call (Decision 11).
