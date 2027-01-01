# Where to Settle

A solo strategy game about founding towns at real places, for the reasons people really had.

You lead a few families. Pick a mission, scout the coast, choose one of four real towns, and place your families on the map each turn: at the spring, in the fields, on the watch. Make the town stable before your sponsor loses patience. Then see what really happened there.

**Playable now:** the Phoenicians on the Atlantic coast of Spain, around 900 BC, with the towns that became Huelva, Seville and Cádiz. London and Cape Town are drafts.

## Play
Open `index.html` in a browser. There is nothing to install or build. Progress is saved on your device.

## Work on it
- `node --test` checks the rules and the content.
- `node tools/balance.js` lets bots play and prints how often they win.
- `python3 tools/build_maps.py <name>` draws a map again.
- `docs/contract.md` explains the rules, the files and how to add an age.

## Credits
- Idea from the "where would you settle?" map puzzles by [Tomas Pueyo](https://tomaspueyo.com).
- Elevation: [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/). Land cover: [ESA WorldCover 2021](https://esa-worldcover.org). Rivers: [Natural Earth](https://www.naturalearthdata.com).
- Ancient coastlines are reconstructions drawn for this game, not survey data.
