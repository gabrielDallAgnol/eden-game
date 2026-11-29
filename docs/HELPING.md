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
