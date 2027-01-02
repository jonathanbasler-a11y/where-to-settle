# Contract

Rules, content and screens are separate. A new age is one data file plus its maps.

| File | Job |
|---|---|
| `src/engine.js` | All rules. Pure functions: take a run (plain JSON), return a new one. Seeded, no screen code. |
| `src/ages/<id>.js` | Content of one age, pushed to `globalThis.AGES`. `gadir.js` is the pattern. |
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

## Engine
`newRun(seed, {standing, lessons})`, `offers`, `chooseMission(run, id)`, `trips`, `known`, `scout`, `likely`, `chooseSite(run, id)`, `view`, `spots`, `works`, `can(run, spot, work)`, `put(run, spot, work)`, `take(run, spot)`, `forecast`, `omen` (a great event seen up to 4 turns ahead), `reach(run, test)`, `helps(run, test)`, `outlook` (exact result of ending the turn now), `dilemmaOf`, `canDecide`, `decide(run, 'a' | 'b')`, `endTurn`, `fallOptions`, `onFall(run, choice)`, `lessonsLeft`, `learn`, `finishAge`.

A choice that is not allowed returns the same run.

## Age file
- `intro`: `map`, `title`, two texts, `marks` on the voyage map. `goal` and `threat`: optional, make a later age tougher.
- `fixed`: great events on a set turn, for some `sites` or all.
- `missions`: three, tiers 1 to 3, with `patience`, `threat` (added to threat strength), `lead` (turns of warning), `goods`, `thanks` (patience per shipment), `reward` (lessons).
- `advisors`: name and role. Each site has two `views` by advisors who disagree.
- `sites`: four. `hard` 1 to 3, `close` (reveal picture), `board` (playing map), `spots`, `base`, `strain` (goodwill drops by 1 every so many turns, 0 is never), `threats` (id: weight), `story` (three true things, each tied to a spot), `fate`. Put a shelter building and a watch in every town.
- `spots`: `kind` is one of water, field, fish, ore, market, elders, watch, ship, build. `room` 1 to 3 families, `gives` per family, `friendly` is the goodwill needed. Each `id` is a point of the same name on the board.
- `threats`: `tests` guard, shelter, neighbours, food or water against `power`. `hit` is what a failure costs, `uses` what holding costs. Good events have `boon: true` and `gives`.
- `works` and `lessons` share `gives`: `income`, `yield` (by spot kind), `room`, `guard`, `shelter`, `cap`, `lead`, `start`.
- `dilemmas`: two answers and a real `fact`. At least one answer must not cost food, water or goods.
- Texts: plain words, no dashes as punctuation, no exclamation marks. Lengths are checked in `test/content.test.js`. Every historical claim needs a source.

## Balance
`node tools/balance.js [games]` lets bots play. Aims on the middle mission: random play under 10%, careful play about 95% in easy towns down to about 70% in the hardest, 8 to 12 turns.
