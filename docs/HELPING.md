# The helping hand, asks at the fire, and what the fire shows

Owner's design, 2026-11-29 (worked out in conversation). One rule holds all of it together:

**The hand only does what one of the people could do themselves, sooner.** Nothing is made from nothing, nothing is placed or ordered, and a world left alone still runs: they do all of it anyway, slower, and some of it is lost (fruit drops, a crop is caught by frost or eaten by deer).

So there is no list of missions to write. The work is already in the simulation (a plot short of timber, fruit hanging, a lot nearly ripe, a cow unmilked, a wolf among the houses), and a new age adds new work without anything being authored.

Code: `G.tend`, `handWork`, `handSupply`, `siteLack` in `src/sim.js`; `tapAt`, `tended` in `src/view.js`. Checks: `tests/helping.js`.

## Step 1. The touch that helps

A touch let go at once (not held, not moved) on something that is not a person. A hold still lifts, as before.

| Touched | What the hand does | Where it goes | Who is glad |
|---|---|---|---|
| a plot being built, with its timber and stone on it | one step of a middling builder's work (`HAND_WORK` 1); the stage goes up when the work is done | the building | those it is for, when a stage goes up |
| a plot short of timber or stone | nothing: the line says what it wants | | |
| a plot with trees standing on it | fells them, as a builder does first | into the build, the rest to the village pile | |
| fruit hanging on a tile | picks all of that one tile, at a gatherer's worth (x 1.6) | the common store, or the larder of a house that asked for food | the hungry by the fire, or that house |
| a sown lot at least seven tenths ripe (`REAP_FROM`) | reaps the lot (3 x 3) as far as it is one household's; a little short of ripe gives a little less | the owner's larder | that household, if it was short |
| a greener crop | nothing: "not ripe enough" | | |
| a grown tame cow | milks her, once a day; the herder gets nothing more from her that day | the common store | the hungry by the fire |
| a wild beast | startles it: it runs for cover away from the fire | | those near a beast of prey; the household whose crop a grazer was in |
| a burning tile | beats the fire out | | those within 5 tiles |
| the fire | opens what is asked there (step 2) | | |

Set down, after a hold (added to what the hand already did):

| Set down | Where | What comes of it |
|---|---|---|
| logs, stone, or a whole tree | on a plot being built | into the build, as much as the next stage wants; the rest lies beside it. If that completes the stage's materials, the hand's work is put to it too |
| logs or a tree | on the ford where a bridge is being laid | into the bridge; the last log opens it |
| meat | at a door (not the fire's own ground) | into that household's larder |
| logs | at a door | split for that household's hearth |
| a grazing beast of 3 or more in weight (deer, cattle) | within 2 tiles of a standing pen | it is kept (tame). Any age: the herder gentles it |

What was already true and still is: meat or logs by the fire go to the common store; a small beast set by a child is a gift to the child; a cold person set by a fire is helped.

### What it does not do

- It does not place, order or unlock anything.
- It does not give more than a villager would get from the same tile, lot or cow.
- It does not act on a person: a touch on a person still only shows who they are.

## Step 2. Asks at the fire

Someone who believes there is a hand (`faith` 0.5 or more) and does not fear it (`trust` above -0.2) asks it for help when a trouble of their own is one their own means have not met. An ask is not an errand from a list: each row of `PLEAS` names a kind of trouble and reads it from that person's own life (who is dear to them, what their house lacks, what they are building, what they long for). The same rows will fit any age, because the people, houses, goods and buildings they read are whatever the simulation holds.

Code: `PLEAS`, `pleaStep`, `pleaCheck`, `pleaHeard`, `handFor`, `G.pleas()` in `src/sim.js`; the fire panel (`openFire`) and the flame button in `src/view.js`.

| Kind | Who asks | Because (read from the world) | It is over when | What the hand can do | They hope for |
|---|---|---|---|---|---|
| `lost` | a parent, or a partner | their child or partner is still more than 6 tiles from the door and the fire at nightfall. Everyone is home by dusk unless there is no way back on foot, so this means cut off by water | they are within 2 tiles of the door or the fire | hold them, set them down at their door (a gift to them, not a fright) | 3 days |
| `drive` | anyone grown | a beast of prey within 6 tiles of their door (asked at first light or at nightfall: by day the people see to it themselves) | it is more than 7 tiles off, or dead | touch it, or hold it and set it down far off | 2 days |
| `food` | someone of the house | the larder under half a ration a head, nothing by the fire, someone under that roof below 0.4. A house whose neighbours have food is fed by them and asks nobody | a ration a head in the larder | meat at the door; fruit touched goes to that house; reap their lot | 6 days |
| `wood` | someone of the house | fire known, the hearth with nothing to burn, freezing, someone under that roof cold | half a hearth's keep of fuel, or the cold has passed | logs or a tree at the door | 4 days |
| `build` | whoever it is for, or the one the fire showed it to | their plot could not be supplied yesterday or today, or they are cold and it is not up | it stands | timber or stone on the plot, a touch | 12 days |
| `beast` | the herder, or anyone if there is none | a pen stands and no beast is kept | a beast is kept | a deer or a cow set down at the pen | 30 days |
| `pet` | a child of 4 to 7 | the child is unhappy (`joy` under 0.3) | a small creature was set down beside them, or they are glad again | a rabbit set down within 2 tiles | 20 days |
| `tree` | one who loves gardening, and is low (`joy` under 0.35) | no tree within 2 tiles of their door | a tree stands there | a tree set down by the door | 20 days |

How it runs:

- **It changes nothing they do.** Someone who has asked goes on helping themselves. Most asks end without the hand, and those are not credited to it.
- **Answered.** If the hand had a part in ending it, the one who asked and their household take it as a gift (belief and trust as for any gift, and 0.15 more trust and 0.2 joy for the one who asked). It is told in the chronicle.
- **Unheard.** An ask that outlasts their hope is dropped; they trust a little less (0.03) and wait longer before asking again (6 days, and 6 more for each ask left unheard in a row).
- **Scale.** At most 3 asks stand open in a band (`PLEA_MAX`), one new one a day, the surest believer first, one of a kind from a house. A village of 200 shows the same three lines as a village of 12.
- **Where they are seen.** The flame button at the top shows how many are open. It, or a touch on the fire, opens the list: face, words, days left, how to help, and "Show me", which carries the view to the trouble. The one who asked carries the hand's sign over their head for as long as they hope. A touch on them shows their words.

### What is not built

- **Children who wander.** In the simulation everyone is at their own door by dusk unless water cuts them off, so a child is "lost" only when stranded (a flood over a ford, a burned bridge, or set down across the water by the hand). Children wandering off on their own would be a change to how people move.
- **A thing someone uses every day and has run out of**, beyond food and firewood: tools and pots are held by the place, not by a person, so nobody can yet ask for their own.
- The words of an ask are in English only.

## Step 3. What the fire shows, and the first one built at once

The gap this closes: an idea was taught, a line went into the chronicle, and nothing was seen to happen.

Code: `showVision`, `visionBegin`, `visionStep`, `visionWhat` in `src/sim.js` (called from `combine`, `person`, `plotFor`); the `vision`, `begun` and `visionDone` events and `visionFx` in `src/view.js`.

1. **The fire shows it.** When a pair of cards teaches an idea, the view goes to the fire, the flames swell, and the thing itself stands in them for a few moments (the building's own picture; a knack's picture for an idea that is not built). Those by the fire look up.
2. **The one who saw it goes to begin it.** Where the idea is a thing that is built, the learner takes ground for it and starts the same day (at first light if it is night), before any other work except eating. The view follows them to the plot.
   - A better roof: their own is rebuilt first; with no roof, they take a lot; otherwise the coldest roof of the kind before it is rebuilt.
   - A well, granary, storehouse, kiln, pen, workshop, healer's house, tally house, dairy, hall or shrine: a lot is chosen as it always is.
   - A bridge: laid at the most-waded ford within 40 tiles. A fence: the ring is planned at once.
3. **Others join.** The learner's kin and friends, and anyone whose trust in the hand is above 0.3, put this building first when they turn to building.
4. **It is told when it stands**, with how many days it took from the showing.
5. **One thing at a time.** Something shown while an earlier showing is still going up is begun when that one stands (`T.visionQ`). With no free lot in reach the search widens a little each step, as for any plot. A showing that finds no ground or means in 20 days is let go.

What decides whether they act: **only one the hand has harmed holds back** (trust at or below -0.25 before the showing). They still learn the idea; it is built later, when the usual cause comes. So helping people is what makes a village act on what it is shown.

Nothing is given: the building needs its timber and stone carried to it like any other, and a place with no timber in reach gets no further than the plot (then the learner may ask at the fire for help with it, the `build` ask of step 2).

**The planned rule.** This first building does not wait for the usual cause of its kind (food to spare, pots wanted, a beast to pen, a house to store for). That is on purpose: what is taught should be seen to be tried. A pen built this way stands empty, and its keeper asks for a beast.

Measured (days from the showing to the first one standing, before -> after, the game's own start, 96 tiles):

| World | Hut | Well |
|---|---|---|
| valley 1 | 2.25 -> 0.75 | 1.25 -> 1.25 |
| forest 1 | 5.25 -> 0.75 | 1.75 -> 1.25 |
| plains 2 | 1.25 -> 1 | 5.75 -> 5.75 |
| lakeland 1 | 1 -> 0.75 | 24.75 -> 2.75 |
| valley 2 | (not taught: no tent yet) | 1.75 -> 2 |

Under a player who shows everything as soon as it can be shown, for 40 years (valley 2, forest 2, lakeland 2): 38 to 41 ideas shown, 11 of them things to build, and 11 of 11 came to stand in each world (hut, house, storehouse or workshop, well, fence, shrine, bridge, granary, tally house, hall, healer's house).

In most worlds a small band already began within a day; the long waits (forest 1, lakeland 1) are the ones that went. The larger change is that it is now shown.

Ideas that are not built (cord, nets, the spear, keeping the fire at night, farming) show in the fire and are learned; there is no "first one" to follow yet.

## Step 4. Time away

The valley goes on a little while the game is shut, so there is something to come back to.

- The game is saved once a game year, as before, and now also whenever the page is hidden or closed, with the hour.
- On "Continue", for each hour away two days pass (`AWAY_PER_HOUR` 8 steps), from half an hour on, and never more than twelve days (`AWAY_CAP` 48 steps) however long the absence. Twelve days is about one turn of the seasons and two years of a life.
- A card says what passed (days, births, deaths, new roofs, the firsts of the chronicle), who is asking at the fire, and what is waiting for the hand, each with "Show me".

The same list, **work a hand could do**, is in the fire panel at any time: buildings going up, a bridge being laid, a crop nearly ripe, fruit hanging within 16 tiles of the fire, cows not milked today, a beast of prey near the houses, fire burning near the houses. It is read from the world; nothing is made up to fill it.

These numbers are mine (the owner asked for something to come back to and left the rate open). While watched at 1x a day passes in 80 seconds, so time away runs about 22 times slower than play.

## Step 5. A longer ladder of roofs, rebuilt sooner (2026-11-30, the owner's request)

The owner found upgrades too slow to spread, wanted to start one by hand, and found tent, hut, house too short a ladder.

Code: the room rows of `BUILDINGS`, `knownKind`, `nextOf`, `canRebuild`, `wantsRebuild`, `beginRebuild` in `src/sim.js`; `G.site(id)` for the card.

**The ladder**, lowest first. Each is warmer (a lower `roof`) and holds more than the one before:

| Roof | Wants to be known | Timber, stone a stage | Stages | Roof | Holds |
|---|---|---|---|---|---|
| shelter (`tent`) | the shelter | 2, 0 | 1 | 0.52 | 4 |
| lodge (`aframe`) | the shelter and cord (poles lashed at the top) | 3, 0 | 1 | 0.47 | 5 |
| hut | huts | 2, 0 | 2 | 0.40 | 6 |
| pit house | huts and the knack of digging pits | 2, 1 | 2 | 0.35 | 7 |
| house | houses | 2, 1 | 3 | 0.30 | 8 |
| longhouse | houses, and seven living under the roof | 3, 1 | 3 | 0.28 | 14 |

- A household's roof is rebuilt as **the nearest step above it that its people know**; a step whose know-how is missing is passed over. A new roof is the best kind they know (the longhouse aside: that is only ever a house rebuilt for a household of seven).
- Cord and pits are knacks only the hand teaches, so the idle game climbs shelter, hut, house and (for big households) longhouse; the guided game can climb all six.
- The lodge, pit house and longhouse use drawings that were already in the art as looks of a house; they are kinds of their own now, and a house no longer wears them at random.

**Each household sees to its own roof.** Before, one roof in the whole place was rebuilt at a time, last of all work, and only with food to spare in the place. Now anyone turning to building looks first to their own roof: one being rebuilt, or one that should be. A roof should be rebuilt when its household has felt the cold under it (`cold` over 0.12, as before) or, for a longhouse, numbers seven; and has 0.6 of a ration a head in its own larder. Several go up at once.

**The hand can begin one.** Logs, stone or a whole tree set at the door of a standing roof whose people know a better one begins the rebuilding, whatever the weather or the larder, and goes into it. (If that house has asked for firewood, the logs are fuel as before.) They live in it meanwhile. It is a gift to that household.

Measured, a player showing everything as soon as it can be shown (years of a life from an idea being known to nine tenths of lived-in homes having it):

| World | Huts: before -> after | Houses: before -> after |
|---|---|---|
| valley 1 | 5 -> 2.5 | 4.5 -> 1.75 |
| valley 2 | 6.5 -> 2.75 | 6.25 -> 2 |
| plains 2 | 8 -> 4.5 | 7.75 -> 4.25 |
| forest 1 | 7 -> 2.75 | 6.75 -> 2.25 |
| forest 2 | 6.75 -> 1.75 | 6.75 -> 1.25 |
| lakeland 1 | 8 -> 1 | 8 -> 0.25 |

A year of a life is 8 minutes at 1x, so "nearly every home has it" went from about 40 to 65 minutes to about 2 to 35.

In the same runs all six kinds came to stand: the lodge within the first year, the pit house by year 1, the first longhouse about year 23, and about a quarter of homes were longhouses at year 60.

**This changes the idle game too**, on purpose: better roofs come sooner, people are warmer, and there are more of them. See `docs/RUNS.md` for the tables.

## Step 6. A building's card, and signs of what can be touched

The owner could not select houses and could not tell what would answer a touch.

- **A touch on any standing building opens its card**: who lives there and their ages, how many it holds, the larder by kind, firewood, whether they have felt the cold; what it would be rebuilt as and why it has not been yet (they mean to; they are warm enough; they must eat first; someone lives on the floor above); the step after that and what is wanting for it (an idea, a knack, or seven under the roof). A place of work says who works there and what it makes. A building going up says its stage and what it wants. A ring marks the building whose card is open; a touch on open ground puts it away.
- **A person only standing near a building no longer takes the touch**: it goes to the person only when it is squarely on them.
- **Signs.** From near enough, a small gold sign bobs over each building the hand could do something for: a log or a stone where a plot wants them, a stroke where it only wants hands, an arrow where a roof could be rebuilt as a better one. Fruit and nearly ripe crops within 16 tiles of the fire glint now and then.

## Step 7. A building finished is an event

- Rings of gold, sparks, a star rising, a bright sound, and those near raise their arms; the household gets hearts.
- It is said whose it is ("Mara has a better roof: the hut is rebuilt as a pit house"), unless it is the first of its kind, which the chronicle already tells.
- In the simulation, those who live under a new or better roof are gladder for it (`joy` +0.15).

## Step 8. One way of doing things: the panel put away (2026-11-30, the owner's wish)

The owner asked for the side panel of cards to be taken away for now, and for showing them things to be part of touching people and buildings.

- **The panel is hidden** (and the view has the whole screen). `?deck=1` in the address brings it back exactly as it was; nothing of it was deleted.
- **The same pairs are made on a card.** A touch squarely on a person, on any standing building, or on the fire opens a card, and every such card carries "Show them something": what they feel (those that can be answered now in red), and, once one is chosen, what they have. The pair is judged by the same code as before (`deckTry` -> `G.combine`). When something is learned the card is put away so the fire's showing can be seen.
- **Each card puts its own wants first.** A person's: what they feel just now (the sign over their head: hungry, cold, ill, grieving, afraid). A home's: cold, crowding, the dark, food rotting. A store's or kiln's: food rotting. The well's: water. The pen's: meat, loads, hunger. The healer's: fever, sickness, the dead. The shrine's: the dead. The hall's: quarrels, reckoning. The fire's: all of them.
- **Knowing when.** With no panel to turn red: the flame button shows an exclamation mark while any want can be answered; the sign over a person's head is ringed in gold when theirs can; the first time a want can be answered a line says so (and time at 16x or 48x slows to 4x in the guided game, as the panel did).
- A touch squarely on a person wins over the flame and over a building; a builder at work on a plot yields the touch to the plot; a touch that finds nothing to do puts an open card away.

Found on the way, and put right:

- **The first lesson showed nothing in the fire.** "No roof" and wood teach the shelter, which is a knack, not an idea, so the fire's showing and the first building at once passed it by. It is shown and begun like any other now.
- A crop or fruit beside the fire could not be picked (the touch went to the fire); fruit on a building's own lot could not be picked (the touch went to the building). Both are picked now; the building's own middle is still the building.
- Something set down on bare ground said nothing; a lifted building was named by its code word ("a healerhouse").

## Step 9. Do the parts agree?

Three checks, kept so they can be run again:

- **`EdenGame.audit()`** (in the game's console; `src/view.js`). Returns what does not agree, empty when all is well. It checks: a word, a Portuguese word, a drawing and something to show in the fire for every building; a picture and a Portuguese word for every want and thing, and a row of the matrix that uses each; that every want named on a card and behind a sign over a head is a real one; a way shown, in both languages, for every kind of ask; an answer in the view for every result the hand's touch (`W.TEND_KINDS`) or setting down (`W.DROP_KINDS`) can give. Then, on a copy of the world as it stands, it tries every sign over a building, every card's promise (logs at the door of a roof that "could be rebuilt" must begin it, as that kind), and every line of waiting work, and reports any that does not lead where it says.
- **A seeded random hand in the simulation** (`tests/helping.js`): two thousand touches, liftings and settings-down at random, with the world stepping; no answer the view does not know, no store or larder below nothing, no building beyond its last stage, nobody off the map or standing in water, never more than three asks.
- **A random player and a scripted walk with a real mouse** (headless browser; results in `docs/RUNS.md`).

One thing they found that is left as it is: herding is the one piece of know-how a building wants (the pen) that no pair teaches. It begins when a motherless young beast is taken in, in the guided game too.

## Not done

- A first act for ideas that are not built (the first cheese hung up, the first burial).
- Things carried to a person as the way of teaching (a log held and set down by someone cold): the pair is still chosen from chips on a card, because most things at hand (earth, seed, bark, clay, fibre) cannot be lifted.
- Fish traps, eggs and other things to gather; a touch that tends the fire.
- Faith as something spent on powers: left out on purpose (see the conversation of 2026-11-29). Trust is what the hand earns, and it buys a village that acts on what it is shown and asks for help.
- The lines of the chronicle and the words of asks in Portuguese.
