# Contract

Browser game, no build step. Plain scripts on `globalThis`, loaded in this order with relative paths:
`maps/maps.js`, `src/engine.js`, `src/ages/gadir.js`, `london.js`, `cape.js`, `src/ui.js`.

**Loop:** read the map, scout two of four real towns, settle in one, survive 10 turns with 3 actions each, see what really happened, take 1 of 3 lessons to the next age. Difficulty 1 to 5 follows wins and losses.

## Engine (`globalThis.Engine`, `src/engine.js`)
A run is plain JSON. Every function returns a new run and never changes the old one.

| Call | Use |
|---|---|
| `newRun(seed, level=3)` | phase `choose`, age 0 |
| `trips(run)`, `scout(run, siteId)` | two scouting trips per age, in phase `choose` or `camp`; kept through a retry |
| `known(run, siteId)` | false: show only name, today, line. True: also `why`, `risk`, `siteBars`, `likely` |
| `likely(run, siteId)` | names of its two most frequent threats |
| `chooseSite(run, siteId)` | in phase `choose` or `camp`; then phase `turn` |
| `view(run)` | `people food water wealth defence shelter goodwill need cap income{food,water,wealth} turn turns left actions year` |
| `forecast(run)` | visible threats: `{id name warn tests power resist turnsAway boon}`. Index 0 hits at the end of this turn. Held if `resist >= power` |
| `can(run, action, workId?)` | `{ok, why}`. Actions: `food water trade build defend parley` |
| `gain(run, action)` | preview, e.g. `{food: 4}` |
| `works(run)` | `{id name cost note built affordable}[]` |
| `act(run, action, workId?)` | spends one action. Keep older runs for undo within a turn |
| `endTurn(run)` | sets `run.report` and the next phase |
| `fallOptions(run)`, `onFall(run, 'retry'|'move'|'emergency')` | after a fall |
| `earnsLesson(run)`, `finishAge(run, lessonId?)` | leave the reveal |
| `siteBars(site)` | 1 to 5 for `food water trade defence shelter goodwill` |
| `ageOf(run)`, `siteOf(run)` | content objects |

**`run.phase`:** `choose` → `turn` … → `reveal` → `choose` (next age) or `over`.
A lost town gives `fallen` → `retry` (once) → `choose`; the second time `move` → `reveal`, or `emergency` → `camp` (pick another site, not in `run.fell`) → `turn` with `run.mode === 'camp'` (4 turns; food, water, defend only).
**Also on a run:** `level score lessons[{name}] history[{age site result people score}] result('strong'|'narrow'|'moved'|'rebuilt') ending('won'|'lost') works[] used{}`.

**`run.report`** after `endTurn`: `{turn id power resist outcome('held'|'hit'|'boon') lost need starved thirst born people}`. Texts: `ageOf(run).threats[id].held` for held and boon, `.fail` for hit.

**Rules worth telling the player:** food and water are used up each turn (`need`); running short costs people; under 15 people the town is given up; the same action only twice per turn; from 60 people a 4th action; defend fades by half each turn, and its shelter lasts one turn; goodwill of 2 or less halves trade; 45 people or more at the end is a strong win.

## Maps (`globalThis.MAPS`, `maps/*.jpg`)
`MAPS[key].pts[name] = [x%, y%]` and `MAPS[key].lines[name] = [[x%, y%], …]` on the image.
- Overviews `gadir`, `london`, `cape`: 10:9. Each has a `_today` image with the same camera and pins (modern coast and cities).
- Close-ups `town_<siteId>`: 4:3, with the point `town`.

Points and lines besides the site ids:
- `gadir`: rio azna chin strait ship ocean. `london`: durovernum (Canterbury) icenian (Iceni land) channel ship. `cape`: robben mount falsebay ocean ship.
- `town_onoba` lines goods, moat. `town_gadir` lines land, path. `town_londinium` lines bridge, tide (up the river), west, north, south (roads). `town_capetown` lines stream (mountain to shore), storm (from the north-west).

## Age file
`src/ages/gadir.js` is the pattern: same fields, same order, same tone. `test/content.test.js` checks every field and length.
- **Effects** (`gives` on works and lessons): `defence shelter cap tradeFood lead`, `income{food water wealth goodwill}`, `yield{food water trade defend parley}`, `guard{threatId}`, `start{people wealth goodwill stores}` (lessons only).
- **Threats:** `tests` one of `defence shelter goodwill food water wealth`; `power` 3 to 9 (grows over the turns); `hit` in people % plus units; `uses` what is used up when a store test is met. Or `boon: true` with `gives`.
- `sites[].threats` are weights. `fixed: [{turn, id, sites?}]` puts a historic event on its real date; the year of a turn is `years.from + (turn - 1) * years.step`.
- **Text:** `line` is what you can tell from the ship, so it describes the place and leaves the catch to `risk`. Plain, short sentences for a player on a phone. British spelling. No dashes as punctuation, no exclamation marks, no emoji. People who already lived there are neighbours with their own interests, never obstacles.

## Checks
`node --test` and `node tools/balance.js <age> 150`. Targets for the sensible bot at level 3: 55 to 85% per site, average 65 to 78%; random under 15%; the historic site never the worst; level 5 clearly below level 1.
