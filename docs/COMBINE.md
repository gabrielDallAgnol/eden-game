# The hand's ideas: wants put together with things

Owner's design, 2026-11-28. The people learn something new when the player puts a **want they feel** together with a **thing they have at hand**, and the pair fits. If the player does nothing, a guided world stays where it began. In the idle world people still work ideas out alone, slowly, and the player can show them sooner.

Code: `RECIPES`, `HAVES`, `NEED_WORD`, `combine()`, `combos()` in `src/sim.js`; the panel is `deckFill()` in `src/view.js`. The mode is `opt.invent: 'hand'`, chosen on the opening card ("They learn: only what you show them / on their own too") and kept in saves.

## How a pair is judged

1. The thing must be at hand (table of things below).
2. The pair must be a row of the matrix. If it is not: "They turn the stone over in their hands, thinking of the cold. Nothing comes of it."
3. The idea must not be known yet ("They know that already").
4. The means must be there, exactly as for an idea found alone (`IDEAS[k].can`). If not, the row's own reason is shown: "Nobody here has raised so much as a hut; laying timber over water is beyond them yet."
5. The want must be felt at least as strongly as the idea needs (`IDEAS[k].at`, or the row's own `at`). If not: "Not yet badly enough to try something new." A right pair given too early still tells the player they were right.
6. If all of that holds, the most curious grown person works it out. They are named in the chronicle ("It came to Garth all at once, as if someone had shown it"), they see it as a gift from the hand (faith and trust rise), and the want eases by half.

This keeps rule 1: what is learned, and when, is still decided by a want and the means at hand. The player only stands in for the mind that puts them together.

## The wants (what they feel)

Each is measured where it happens (`T.need`) and fades by 15% a year. Peak values are from 60-year idle runs (valley 1, forest 2, wide 3).

| Want | Shown as | Raised by | Peak seen |
|---|---|---|---|
| cold | the cold | a person out in the cold, by how cold | 1.2 to 1.4 |
| crowd | too many under one roof | a household with no roof of its own (each year); a grown child put out of an over-full house | 3.4 |
| hunger | hunger | a person below 0.35 energy; a death of hunger | 0.5 to 2.2 |
| spoil | food rotting | food lost to rot, per head | 10 to 30 |
| water | water carried far | the walk from the fire to water, by mouths; fields gone dry at harvest | 1.5 to 6 |
| danger | wolves | the threat: someone taken by a beast, a beast of prey among the houses, howls heard at night, a raid by another band (not faded) | 0.6 to 5 |
| toil | heavy loads | each log felled and stone quarried without a cart | 2 to 11 |
| loss | the dead | each death not by a beast or by the hand | 4.7 to 11 |
| sick | fever | each death of fever | 1.9 to 5.6 |
| cross | rivers to wade | each trip that goes round or through water | 0 to 1.2 |
| flood | floods | the fire's ground under water; each building the flood takes | 0 to 6 |
| reckon | too much to keep track of | open debts over 8, no scribe | 0 in 60 years; 3.3 by year 100 in valley 1 |
| order | quarrels | grudges, quarrel moves, unpaid debts | 0 to 1.5 |

## The things (what they have)

| Thing | At hand when |
|---|---|
| wood | 1 timber in store, or 3 stands of grown trees within 14 tiles of the fire |
| stone | 1 stone in store, or 2 tiles of bare rock within 16 tiles |
| earth and clay | always (digging) |
| water | a well, or any water within 20 tiles |
| fire | fire is known |
| seed | grain, fruit or greens put by, or 2 plants in fruit within 14 tiles |
| a tame beast | a tame beast nearly grown |
| milk | anything ever milked |
| herbs | someone knows a herb's use, or is a skilled gatherer |
| a trusted elder | a grown person with four close friends |

## The matrix

Rows are wants, columns are things. † is beyond the Wood Age (shown as "That belongs to an age after wood").

| | wood | stone | earth | water | fire | seed | beast | milk | herbs | elder |
|---|---|---|---|---|---|---|---|---|---|---|
| **cold** | hut | fire, then house, then masonry† | | | | | | | | |
| **crowd** | house | | | | | | | | | |
| **hunger** | | | | irrigation | | farm | plough | | | |
| **spoil** | granary | | pottery | | | | | cheese | | |
| **water** | | | well | | | | | | | |
| **danger** | palisade | | | | | | | | | |
| **toil** | | tools† | | | | | cart | | | |
| **loss** | | rites | | | rites | | | | medicine | |
| **sick** | | | midden | | | | | | medicine | |
| **cross** | bridge | | | | | | | | | |
| **reckon** | writing | | | | | | | | | |
| **order** | | | | | | | | | | council |
| **flood** | | concrete† | | | | | | | | |

What each needs first (the means, unchanged from `IDEAS`):

| Idea | Pair(s) | Want strength | Needs first |
|---|---|---|---|
| fire | cold + stone | 0.2 | nothing |
| hut | cold + wood | 0.4 | a tent made |
| house | cold + stone, or crowd + wood | 0.75 / 0.8 | a hut made |
| farm | hunger + seed | 0.15 | a roof |
| plough | hunger + beast | 0.3 | farming, a tame beast |
| irrigation | hunger + water | 0.3 | farming, a well |
| pottery | spoil + earth | 1.0 | fire |
| granary | spoil + wood | 1.6 | farming, pottery, a hut or house |
| cheese | spoil + milk | 1.5 | over 20 milkings |
| well | water + earth | 0.45 | a roof |
| palisade | danger + wood | 2.0 | huts |
| cart | toil + beast | 0.5 | a tame beast |
| medicine | loss + herbs, or sick + herbs | 2.0 / 1.5 | a skilled gatherer |
| rites | loss + stone, or loss + fire | 1.2 | fire |
| midden | sick + earth | 2.0 | a roof |
| bridge | cross + wood | 1.2 | huts |
| writing | reckon + wood | 2.5 | more food than people |
| council | order + elder | 2.0 | someone with four friends |

130 pairs are possible (13 wants by 10 things); 24 rows fit, 21 of them in the Wood Age. Every idea of the age can be shown (a test holds this).

## How good the matrix is, and where it is thin

- **Wood answers six wants.** A player soon learns to try wood first. It is true to the age, but it makes guessing easy. Rows that need other things would balance it (below).
- **Water, fire, seed, milk and elder fit only one or two rows each.** They feel like single-use keys.
- **Writing comes very late.** "Too much to keep track of" stays at 0 until a village has many open debts: in the 100-year idle run of valley 1 it first rose after year 80, and writing came in year 86 (council in year 93). In a guided game the card may appear late in a large village but seldom reaches writing's 2.5.
- **House has two ways in** (cold + stone, or crowd + wood), and so do medicine and rites. More ideas with two ways would make the panel less of a lookup table.
- **The means are hidden until tried.** The panel shows how strong each want is (the red bar), but not which thing fits. The only teacher is trying, and the hints for wrong pairs.

### Rows to consider next

Each of these needs a new effect in the simulation, so none are built. They are listed for the owner to choose from.

| Want + thing | Would make | What it would do |
|---|---|---|
| spoil + fire | smoking | meat and fish keep longer before there are pots |
| hunger + wood | fish weir | more fish from the same river tiles |
| danger + fire | watch fire | wolves keep further from the houses at night |
| toil + wood | sledge | half the toil of a cart, no beast needed |
| water + wood | trough and buckets | the walk to water counts for less before a well |
| crowd + stone | a second storey | taller houses on the same lot (now from rent, step 6) |
| cold + earth | daub walls | a hut that keeps out more cold, before stone |

New things that would widen the right-hand side: **hides** (from the hunt: tents, clothes, cold), **reeds** (by water: thatch, baskets, spoil), **flint** (from rock: knives, the hunt), **fibre** (from plants: nets, rope, hunger by fishing). Each would be a new good in `GOODS`, and the land would have to put it somewhere.

## The first ladder: a band that knows nothing (2026-11-29)

In the guided game the band begins with no skill (`kit: 'none'`). These rows answer what such a band feels first, in about the order the wants ripen (typical seconds at 1x over 36 test valleys). Four new wants are measured for it: **no meat**, **the dark**, **food far to find** and **sickness**.

| Want + thing | Teaches | What it changes | Typical time |
|---|---|---|---|
| no roof + wood | a shelter of branches (tents) | they can sleep under cover | 0 s |
| no meat + water | fishing | water counts as food | 60 s |
| no roof + wood (a shelter stands) | huts | as before | 60 s |
| no meat + stone | a sharp stone | felling is quicker; butchering | 140 s |
| the dark + stone, or + wood | fire | the hearth | 120–200 s |
| no meat + wood (sharp stone or fire known), or wolves + wood | the spear (hunting) | hunting parties, small game, snares | 240 s |
| the dark + fire | a fire kept through the night | the camp lit at night, beasts keep off | 280 s |
| food rotting + stone, or + wood | a cache (the store) | food keeps as before | 280 s |
| sickness + water | drinking from running water | fewer fall ill | 380 s (2 of 3 valleys) |
| the dead + earth | a grave | the dead are buried | 380 s (1 of 2 valleys) |
| food rotting + fire (a cache known) | smoking | fish and meat keep longer | 560 s |
| food far to find + wood, or hunger + wood | the digging stick (gathering) | roots and greens | about 800 s, when the fruit is gone |

The rows, their strengths and their words are in `src/sim.js` (`RECIPES`, first in the table, and `KNACKS`). The design and the runs behind it: `docs/MATRIX.md` and the owner's decision noted there.
