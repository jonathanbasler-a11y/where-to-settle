# Where to Settle

A solo strategy game about founding towns at real places, for the reasons people really had.

You lead a few families. In each chapter, pick a mission, scout the coast, choose one of four real towns, and place your families on the map each turn: at the spring, in the fields, on the watch. Make the town stable before your sponsor loses patience. Then see what really happened there.

## Two ways to play

**The Phoenicians**, a campaign in four chapters. Your towns stay, send something to the next ones, and sometimes need help themselves. Meanwhile Tyre wants more and more tribute.

| Chapter | Towns to choose from |
|---|---|
| Cyprus, the copper island | Kition, Amathus, Salamis, Tamassos |
| Tunisia, halfway along the sea | Carthage, Utica, Hippo, Hadrumetum |
| Sicily, where the Greeks arrive too | Motya, Panormus, Solus, Drepanon |
| Spain, the silver coast | Onoba, Asta Regia, Spal, Gadir |

The chapters follow the sailing route. The real towns were not founded in exactly this order.

**Through the ages**, three separate journeys:

| Age | Who | Towns to choose from |
|---|---|---|
| 900 BC | Phoenicians from Tyre, looking for silver | Huelva, Asta Regia near Jerez, Seville, Cádiz |
| AD 48 | Settlers behind the Roman army | Richborough, London, St Albans, Colchester |
| 1652 | The Dutch East India Company, halfway to Asia | Cape Town, Simon's Town, Stellenbosch, Saldanha Bay |

## Play
Open `index.html` in a browser. There is nothing to install or build. Every tap is saved, and the page opens again where you left. In a browser the save stays on your device; on claude.ai it is kept in your Claude account.

## Work on it
- `node --test test/*.test.js` checks the rules and the content.
- `node tools/balance.js phoenicia` or `ages` lets bots play and prints how often they win.
- `python3 tools/build_maps.py <name>` draws a map again.
- `docs/contract.md` explains the rules, the files and how to add an age.

## Credits
- Idea from the "where would you settle?" map puzzles by [Tomas Pueyo](https://tomaspueyo.com).
- Elevation: [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/). Land cover: [ESA WorldCover 2021](https://esa-worldcover.org). Rivers and voyage maps: [Natural Earth](https://www.naturalearthdata.com).
- Ancient coastlines are reconstructions drawn for this game, not survey data.
