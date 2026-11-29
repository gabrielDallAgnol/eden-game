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
| `pet` | a child of 4 to 12 | the child is unhappy (`joy` under 0.3) | a small creature was set down beside them, or they are glad again | a rabbit set down within 2 tiles | 20 days |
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
