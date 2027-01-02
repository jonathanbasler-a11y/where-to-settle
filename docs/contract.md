# Contract

Rules, content and screens are separate. A new age is one data file plus its maps.

| File | Job |
|---|---|
| `src/engine.js` | All rules. Pure functions: take a run (plain JSON), return a new one. Seeded, no screen code. |
| `src/paths.js` | The ways to play: which age files follow each other, and what a linked path adds. Also `TYRE`, parts shared by the Phoenician chapters. |
| `src/ages/<id>.js` | Content of one age or chapter, pushed to `globalThis.AGES`. `gadir.js` is the pattern. |
| `src/save.js` | Keeps the game: always in the browser, on claude.ai also in the player's private part of the page's database (`data/users/<id>/save`). The newest save wins; two different games are offered as a choice. Knows nothing of the rules. |
| `src/ui.js` | Screens. Shows a run and passes on choices. Holds no rules. |
| `maps/` | Pictures and `maps.js` with every point in percent. Written by `tools/build_maps.py`, never by hand. |

## One age
0. **Voyage** (shown by the screens, once per age). Where the settlers come from and why, on a `way_*` map.
1. **Mission** (`phase: 'mission'`). Two offers: `tier` equal to `standing`, and one bolder. Standing starts at 1, a thriving town makes it 2, a fall puts it back to 1.
2. **Choose a town** (`'choose'`). Two scouting trips per age show a town's spots, two advisors and likely trouble.
3. **Turns** (`'turn'`). Place families on spots, then end the turn. Order: buildings are paid, spots give, buildings give, the threat strikes, everyone eats and drinks, patience drops by 1.
4. **Dilemma**. At turns 3, 6, 9 and 12 a choice comes before the turn (`run.dilemma`).
5. **End**. Stability 25 (or the age's own `goal`) settles the town: `thriving` (no family lost, a quarter of the patience left) or `steady`. Under 2 families or no patience left, it falls.
6. **Fallen** (`'fallen'`). First fall: `retry`. Second: `move`, or `emergency` (4 turns, food, water and watch only).
7. **Reveal** (`'reveal'`). First the real story of the town that was played (`story`, `fate`), then why history chose its winner (`reveal`), then `picks` lessons. `finishAge` goes on to the next age.

**No threat is out of reach:** its strength never passes what the town can get from its base, watch places and buildings, less 1 (`reach`, `helps`). `test/engine.test.js` checks every town, mission and turn.

**Stability each turn:** everyone fed +1 (short -1), threat held +1, one short -1, more than one short -2, each building +1, goodwill 8 or more +1, goodwill 1 or less -1.

## Paths
`PATHS.ages` plays three separate ages. `PATHS.phoenicia` is the campaign: four chapters with `linked: true`. Anything a chapter writes beside `age` replaces that part of the age file (`years`, `intro`, `goal`, `threat`). `patience` is added to every mission, `fixed` and the path's `threats` to those of the age. `ageOf(run)` returns the finished chapter.

On a linked path:
- A settled town joins `run.net` and its `gift` (same `gives` as works) helps every later town. An emergency settlement joins without a gift. A lost town does not join.
- **Tribute**: a threat that tests goods, on a set turn. Paying it takes that many goods and wins patience (`pays`).
- **Call for help**: on turn `call` a linked town asks for goods or a family. The third answer, `c`, cuts it off and its gift is gone.
- At the end each linked town gives 30 points, `ending` picks the closing text and `heir` the town that follows Tyre.

## Engine
`newRun(seed, {path, standing, lessons})`, `pathOf`, `chapter(path, i)`, `ahead`, `links`, `heir`, `ending`, `offers`, `chooseMission(run, id)`, `trips`, `known`, `scout`, `likely`, `chooseSite(run, id)`, `view`, `spots`, `works`, `can(run, spot, work)`, `put(run, spot, work)`, `take(run, spot)`, `forecast`, `omen` (a great event seen up to 4 turns ahead), `reach(run, test)`, `helps(run, test)`, `outlook` (exact result of ending the turn now), `dilemmaOf`, `canDecide`, `decide(run, 'a' | 'b' | 'c')`, `endTurn`, `fallOptions`, `onFall(run, choice)`, `lessonsLeft`, `learn`, `finishAge`.

A choice that is not allowed returns the same run.

## Age file
- `intro`: `title` and two texts, for a separate age also `map` and `marks` on its voyage map. `goal` and `threat`: optional, make a later age tougher.
- `fixed`: great events on a set turn, for some `sites` or all.
- `missions`: three, tiers 1 to 3, with `patience`, `threat` (added to threat strength), `lead` (turns of warning), `goods`, `thanks` (patience per shipment), `reward` (lessons).
- `advisors`: name and role. Each site has two `views` by advisors who disagree.
- `sites`: four. `hard` 1 to 3, `close` (reveal picture), `board` (playing map), `spots`, `base`, `strain` (goodwill drops by 1 every so many turns, 0 is never), `threats` (id: weight), `story` (three true things, each tied to a spot), `fate`, in a linked chapter `gift`. `far` takes patience off every shipment. Put a shelter building and a watch in every town.
- `spots`: `kind` is one of water, field, fish, ore, market, elders, watch, ship, build. `room` 1 to 3 families, `gives` per family, `friendly` is the goodwill needed. Each `id` is a point of the same name on the board.
- `threats`: `tests` guard, shelter, neighbours, food, water or goods against `power`. `hit` is what a failure costs, `uses` what holding costs. Good events have `boon: true` and `gives`.
- `works` and `lessons` share `gives`: `income`, `yield` (by spot kind), `room`, `guard`, `shelter`, `cap`, `lead`, `start`.
- `dilemmas`: two answers and a real `fact`. At least one answer must not cost food, water or goods.
- `calls`: two calls for help in a linked chapter, with `{town}` for the name.
- Texts: plain words, no dashes as punctuation, no exclamation marks. Lengths are checked in `test/content.test.js`. Every historical claim needs a source.

## Balance
`node tools/balance.js [path] [games] [town]` lets bots play. On a linked path they arrive with a steady town from every earlier chapter. Aims on the middle mission: random play under 10%, careful play about 95% in easy towns down to about 70% in the hardest, 8 to 12 turns.
