# The strategy campaign: rules and contract

A second, deeper way to play the Phoenician campaign. The old one stays as the easy mode and must not change.
Maps, towns, spots, stories and sources come from `src/ages/*.js` and `maps/`. Nothing is rendered anew.

**Aim.** A player who plans three or four seasons ahead wins a town on the middle mission in 55 to 75 % of games. One who only
looks at the season in front of them wins under 20 %. It is hard because choices have a price, never because something was hidden:
every danger is announced, and there are always at least two ways to meet it.

| File | Content | Global |
|---|---|---|
| `src/deep/catalog.js` | All numbers: `RULES`, trades, buildings, threats, deals | `DEEP_CATALOG` |
| `src/deep/data.js` | Per chapter and town: plots, wares, requests, lessons, tips | `DEEP_DATA` |
| `src/deep/engine.js` | Rules. Pure: run in, new run out. No DOM, no Date, no Math.random | `Deep` |
| `src/deep/ui.js` | Screens of a turn | `DeepUI` |
| `test/deep.test.js`, `test/deep-data.test.js`, `tools/deep-balance.js` | Checks and bots | |

Plain browser scripts on `globalThis` (also `module.exports` for node), no build step, no libraries.

## The run
Made by `Engine.newRun(seed, {path:'deep'})` plus own fields, so that the old screens (mission, map choice, scouting, reveal, ending) and
`src/save.js` keep working. `PATHS.deep = {...PATHS.phoenicia, deep:true, call:0}` with its own name and line. All fields are plain JSON.
Old fields keep their meaning: `age, phase, mission, site, turn, stability, patience` (Tyre), `neighbours` (the locals, 0 to 10), `net, history, lessons, score, scouted, retryUsed, fell, carry, result, ending`.
`works`, `place`, `plan`, `queue` stay empty. New fields:

    stock:{food,water,timber,copper,purple,silver}   greeks:0..10
    fam:[{id, trade, xp, out, at, job, sea}]   at: spot id or null; job: {deal}|{plot,build}|{to,deal}|null; sea:{to,deal,back}|null while away
    plots:[{id, type, name, build:null|buildingId, off:bool}]
    sown:n   coming:[{id,turn,power,lo,hi,why?}]   brace:{[index in coming]:n}
    offers:{now:[deal],next:[deal]}   cards:[request ids waiting for an answer]   promises:[{id,due}]   asked:[ids]
    seen: old meaning; touch:{[siteId]:turn of the last visit}   watched:bool (was a family on watch last season)

## Seasons
Turn 1 is summer, then autumn, winter, spring. `seasonOf(turn)`. The year number rises with each spring: `years.from + floor(turn/4)`.
- **Summer:** water spots give 1 less. Ships sail.
- **Autumn:** sowing. Ships sail. **Winter:** no ship leaves, a ship at sea waits (winter does not count), fish spots give 1 less, one market offer only.
- **Spring:** harvest, and the year is reckoned up. Ships sail.

Field spots have a job for each season. Autumn: sow (1 food as seed, `sown`+1). Spring: harvest one sown field, `gives.food*2+1` food; what nobody harvests is lost.
Summer and winter: clear woodland, 2 timber. Sowing and harvesting are limited by the room of the spot.

## Families and trades
Four trades: `sailor` (spots fish, ship), `farmer` (field), `mason` (ore, build), `trader` (market, elders). `water` and `watch` belong to nobody.
- Every season in the own trade gives 1 xp (at sea too). Watch, water or idling reset `out` to 0. 3 xp: skilled (level 1). 7 xp: master (level 2, stability +1 once).
- Own trade: +1 of the main yield per level. Another trade: 1 less, at least 1. Building: 1 timber cheaper per level, 1 dearer for another trade. Elders: bonus only for masters.
- **Skill survives an emergency.** Watch, water, idling never cost anything. One season in another trade costs nothing either (`out`=1). Every second season in a row there costs one level (xp falls to the threshold of the level below) and `out` starts again at 0. Work in the own trade sets `out` to 0.
- Before landing the player chooses the trades (`phase:'crew'`, after `chooseSite`). From chapter 2 on up to 2 of the best families of the last town may come along with their xp (`carry.fam`).
- Each family at home eats 1 food and drinks 1 water a season. Families at sea do not.
- New families: stone houses (next spring), settlers from Tyre (voyage), a local family in spring if the locals stand at 8 or more. The player picks the trade (`phase` stays `turn`, `r.joining:n`, `join(r, trade)`; the season cannot end before). Room for 5, houses +2, never more than 8.

## Stocks
Cap 12 for food and water, 9 for the rest. Start: food 6, water 5, timber 3, copper 0, purple 0, silver 1 (mission tier 1: +1 timber +1 silver).
Ore spots give copper in cyprus, gadir spots silver (2 a season at most), others timber; `DEEP_DATA` may set `ware` per spot.

## Plots and buildings
Every town has 5 plots: `shore`, `hill`, `square`, `gate`, `edge` (edge of the fields), in the mix that fits its real land. One building each. Tearing down costs stability 1. A family at the build spot builds one building a season. First time built: stability +1.
Working buildings **cost something every season and give something**. They can be paused. If the stock is missing they stand still that season. They work in the order the player sees them.

| id | plots | price | every season | effect |
|---|---|---|---|---|
| granary | square edge | 2 timber | | food cap +8 |
| cistern | square hill | 3 timber | | water +2 in autumn, winter, spring; water cap +4 |
| wall | gate hill | 4 timber | | guard +3 |
| mole | shore | 4 timber | | shelter +3 |
| houses | square hill edge | 3 timber | | shelter +2, room +2, a family joins next spring |
| shipyard | shore | 3 timber | | one more ship |
| ovens | square | 3 timber | −1 timber | food +3 |
| press | edge square | 3 timber | −1 water | food +2 |
| dyeworks | shore edge | 3 timber | −1 timber | purple +1; locals −1 every spring (the smell) |
| kilns | edge gate | 2 timber | −1 timber | silver +1 |
| smithy | gate square | 2 timber | −1 copper | guard +3, every harvest +2 |
| guardhouse | gate hill | 3 timber | −1 silver | guard +4 |
| temple | hill square | 3 timber 1 silver | −1 food | spring: stability +1, locals +1; autumn: locals +1 |
| greekhouse | shore square | 3 timber | −1 food | one more market offer; spring: Greeks +1, Tyre −1 |
| governor | square | 2 timber 1 silver | −1 silver | Tyre loses patience only every second season; spring: locals −1. Excludes council |
| council | square | 3 timber | −1 food | spring: stability +2, locals +1, Tyre −1. Excludes governor |
| tradeport | on a mole | 1 timber | −1 silver | every voyage and market deal brings 1 more; keeps the mole's shelter. Excludes warport |
| warport | on a mole | 1 timber 1 copper | −1 timber | guard +4, pirates take nothing; keeps the mole's shelter; spring: Greeks −1. Excludes tradeport |

## Three powers
Tyre (`patience`, falls by 1 every season), the locals (`neighbours`, −1 every spring), the Greeks (`greeks`).
- Locals 8+: raids 2 weaker. 2 or less: raids 2 stronger. Fields and springs marked `friendly` open at their number.
- Greeks 7+: one more market offer. 3 or less: every voyage brings 1 less, unless there is a warport.
- **Requests.** At the start of every autumn and spring two requests from two different powers lie on the table (`cards`). Each is taken or declined. Declining costs 1 with that power. A taken one is a promise with a date (at most 3 open). `angers` costs 1 with another power at once.
  Kinds of ask: `give:{stock}` (pressed by hand any time before the date, or taken by itself on the date), `have:buildingId` or a list (one of them), `not:buildingId`, `reach:{guard|shelter|locals:n}` (looked at on the date).
  Kept: +2 with that power, stability +1, and `win`. Broken: −3, stability −1, and the locals send raiders or the Greeks pirates two seasons later (announced, with `why`).

## Trade
A deal is `{give:{stock}, get:{stock|patience|neighbours|greeks|family}}`.
- **Market spot:** each family there makes one of the offers of the season. Two offers (winter one). The offers of the next season are shown as well. The same offer may be taken by several families.
- **Ships:** one ship at first. A family at the ship spot picks where to sail and a deal. What it gives is loaded at once, what it gets comes home with the ship. `seasons` is the time away; the crew is gone for that long. Deals state the season of return.
  - *Tyre* (1 season from cyprus, 2 from africa and sicily, 3 from gadir; every extra season away adds 3 patience to what Tyre gives): 2 purple for 5 patience; 4 silver for 4; 3 copper for 3; 4 food for 2; or settlers: a family, for 2 patience.
  - *Your older towns* (1 season per chapter between): 2 of what they want for 4 of their ware (5 if thriving); or only a visit: 1 of their ware. Every visit sets `touch`.
  - *The Greek harbour* (1 season): 1 purple for 3 silver; 2 copper for 3 silver; 2 silver for 4 timber. Each voyage Greeks +1.
- An older town nobody has visited for 5 seasons warns; after 7 it goes its own way (`linked=false`) for good. Each chapter starts with a fresh count.

## Threats
For every season up to 4 ahead, at most one threat, by the town's weights and only in its seasons (chance 9 in 10; turn 1 is always quiet). On top come fixed ones (tribute) and revenge for broken promises.
Exact strength is shown 1 season ahead, 2 if a family was on watch last season, +`lead` from lessons. Before that a range that always holds the true number.
- Tests: `guard`, `shelter`, `water`, `food`, `silver`, `locals`. Strength: base of the site + buildings (only working ones count) + families on watch (2 guard and 2 shelter each).
- **Second way out, always:** `brace` up to 3 points, one unit of stock each. Guard: silver (pay them off). Shelter: timber (shore up). Water and food: silver (buy it). Locals: food (gifts). Silver: copper.
- Power: base (4 to 6, in the catalog) + year + mission tier (0, +2, +3) + the town's own offset, capped so that it can be met. Result: held: stability +1. 1 short: light loss, stability −1. 2 or 3 short: heavy loss, stability −2. 4 or more: also the least skilled family at home.
- Seasons: gale autumn winter; raid summer spring; pirates summer autumn spring; feud any; drought summer; flood winter spring; fever summer autumn; lean winter; locusts spring; furnace any; tribute fixed in the spring of year 2 (turn 8) and year 4 (turn 16).
  Good news (`boon`): harvest spring, tuna spring summer, copper, ore, convoy, shoal: not in winter; they give stock.

## End of a season, in this order
1 pay braces and prices, 2 jobs, 3 ships due come home, 4 buildings work, 5 the threat, 6 eat and drink, 7 xp and rust, 8 promises due, 9 Tyre −1, 10 in spring: locals −1, building effects, a year without a lost family: stability +1, locals or Greeks at 8+: stability +1 each, unharvested fields are lost, 11 end check, 12 next turn: threats, offers, requests.
Hunger or thirst: stability −1, and one family leaves for every 3 missing.
**Won** when stability reaches `goal` (cyprus 19, africa 19, sicily 20, gadir 21, shifted by the town: `RULES.towns` in the catalog also shifts threat power and Tyre's patience, so that towns with the same chapter are about as fair as their `hard` mark says). **Lost** when patience is 0 (`how:'recalled'`) or fewer than 2 families are left, those at sea included (`how:'empty'`). First loss in a chapter: retry. Second: `onFall` offers only `move`.
Patience at the start by tier: 9, 8, 7, at most 10. All three missions are on offer in every chapter. Score and `history` as in the old engine; `net` entries get `gift:{name, note}` that names what the town trades.

## API of `Deep`
Everything `src/ui.js` calls on `Engine` for the screens mission, choose, fallen, reveal and over exists on `Deep` too, delegated where possible.

    newRun(seed,opts) offers chooseMission scout chooseSite … (as Engine)        seasonOf(turn) yearOf(run)
    crewSize(r) veterans(r) setCrew(r, trades[], veteranIds[])                    // phase crew -> turn; trades for those who are not veterans (four in all)
    view(r)      -> {stock, next:{stock after this season}, cap, guard, shelter, stability, goal, patience, patienceMax, neighbours, greeks, ships, shipsFree, room, season, year, turn}
    families(r)  -> [{...fam, level, name, state:'free'|'busy'|'sea', back}]
    spots(r)     -> [{...spot, room, here, families:[id], job:'sow'|'harvest'|'clear'|…, label:'Sow fields', gives for an untrained family, open:{ok,why}}]
    suggest(r, spotId) -> family id that suits best      yieldOf(r, famId, spotId) -> gives with skill
    can(r,famId,spotId,job) -> {ok,why}   send(r,famId,spotId,job)   recall(r,famId)   clear(r)
    plots(r)     -> [{...plot, building|null, working, options:[{...building, price, ok, why}]}]   toggle(r,plotId)   tear(r,plotId)
    market(r)    -> {now:[deal], next:[deal]}            harbours(r, famId) -> [{id,name,kind:'tyre'|'town'|'greeks',seasons,backTurn,backLabel,warn,deals:[{id,give,get,ok,why}]}]
    coming(r)    -> [{...threat def, index, turnsAway, season, known, power|lo,hi, have, short, brace, braceMax, braceStock, why}]   brace(r,index,n)
    cards(r)     -> [{...request, accept:{ok,why}, effects}]   answer(r,id,yes)   promises(r) -> [{...request, due, seasonsLeft, state:'ready'|'open', text}]   deliver(r,id)
    joining(r) join(r,trade)     timeline(r) -> next 6 seasons [{turn,season,year,now,threats:[{name,test,known}],due:[…],ships:[…],harvest:n,tribute}]
    outlook(r)   -> the report ending the season now would give (exact)            endTurn(r)   // refuses while cards or joining are open
    report: {turn, season, lines:[{tone:'good'|'bad'|'plain', text}], why:[[n,text]], change:{…}, lost, outcome}
