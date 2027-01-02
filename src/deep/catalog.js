// Every number of the strategy campaign (docs/deep.md). The rules are in src/deep/engine.js.
(function (root) {
  'use strict';

  const RULES = {
    stocks: ['food', 'water', 'timber', 'copper', 'purple', 'silver'],
    start: { food: 6, water: 5, timber: 3, copper: 0, purple: 0, silver: 1 },
    easy: { timber: 1, silver: 1 },                  // extra on mission tier 1
    cap: { food: 12, water: 12, timber: 9, copper: 9, purple: 9, silver: 9 },
    families: 4, veterans: 2, room: 5, most: 8,
    goal: { cyprus: 19, africa: 19, sicily: 20, gadir: 21 },
    patience: { 1: 9, 2: 8, 3: 7 }, patienceMax: 10, // Tyre at the start, by mission tier
    friends: 8, foes: 2, raidSwing: 2,               // locals: raids weaker from friends, stronger down to foes
    greekOffer: 7, greekCold: 3, greekStart: 5,
    xp: [0, 3, 7],                                   // xp needed for level 0, 1, 2
    harvest: { per: 2, plus: 1 }, clear: 2, silverOre: 2,
    sea: { tyre: { cyprus: 1, africa: 2, sicily: 2, gadir: 3 }, greeks: 1 }, farPatience: 3, // more thanks for every extra season Tyre's ship is away
    offers: { base: 2, winter: 1, drawn: 4 },
    brace: 3, horizon: 4, chance: 0.9,
    threat: { tier: { 1: 0, 2: 2, 3: 3 }, chapter: 0, year: 1 }, // added to a threat's base power
    // towns whose ground is harsher or kinder than their chapter: added to the goal, to every threat and to Tyre's patience
    towns: {
      kition: { goal: -1 }, amathus: { goal: 2 }, salamis: { power: -2, goal: -4, patience: 1 }, utica: { goal: 4 }, hippo: { goal: -1 }, hadrumetum: { power: -1, goal: -2, patience: 1 },
      motya: { power: -1, goal: 1 }, solus: { goal: -2 }, drepanon: { goal: -1 }, onoba: { goal: 5, patience: -1 }, asta: { power: -1, goal: -1 }, spal: { goal: -3 }, gadir: { power: -1, goal: 1 }, carthage: { goal: 1 },
    },
    tributes: [{ turn: 8, power: 2 }, { turn: 16, power: 4 }],
    promises: 3, keep: { power: 2, stability: 1 }, keepNot: { power: 1, stability: 0 }, break: { power: 3, stability: 1 }, revengeAfter: 2, safeYear: 1,
    warn: 5, gone: 7,                                // seasons without a visit to an older town
    hunger: 3,                                       // one family leaves for every so many missing
  };

  const trades = {
    sailor: { name: 'Sailors', kinds: ['fish', 'ship'] },
    farmer: { name: 'Farmers', kinds: ['field'] },
    mason: { name: 'Masons', kinds: ['ore', 'build'] },
    trader: { name: 'Traders', kinds: ['market', 'elders'] },
  };

  const B = (id, name, on, cost, more) => ({ id, name, on, cost, use: {}, give: {}, effects: {}, needs: null, excludes: null, fact: '', ...more });
  const buildings = [
    B('granary', 'Granary', ['square', 'edge'], { timber: 2 }, { note: 'Store 8 more food.', effects: { capFood: 8 } }),
    B('cistern', 'Cistern', ['square', 'hill'], { timber: 3 }, { note: 'Water +2 outside summer. Store 4 more.', give: { water: 2 }, effects: { capWater: 4, notIn: 'summer' } }),
    B('wall', 'Wall', ['gate', 'hill'], { timber: 4 }, { note: 'Guard +3.', effects: { guard: 3 } }),
    B('mole', 'Mole', ['shore'], { timber: 4 }, { note: 'Shelter +3.', effects: { shelter: 3 } }),
    B('houses', 'Stone houses', ['square', 'hill', 'edge'], { timber: 3 }, { note: 'Shelter +2, room +2, a family comes.', effects: { shelter: 2, room: 2, family: true } }),
    B('shipyard', 'Shipyard', ['shore'], { timber: 3 }, { note: 'One more ship.', effects: { ships: 1 } }),
    B('ovens', 'Bread ovens', ['square'], { timber: 3 }, { note: 'Burns 1 timber, gives 3 food.', use: { timber: 1 }, give: { food: 3 } }),
    B('press', 'Olive press', ['edge', 'square'], { timber: 3 }, { note: 'Uses 1 water, gives 2 food.', use: { water: 1 }, give: { food: 2 } }),
    B('dyeworks', 'Dye works', ['shore', 'edge'], { timber: 3 }, { note: '1 timber for 1 purple. The smell annoys.', use: { timber: 1 }, give: { purple: 1 }, effects: { spring: { neighbours: -1 } } }),
    B('kilns', 'Pottery kilns', ['edge', 'gate'], { timber: 2 }, { note: '1 timber for 1 silver.', use: { timber: 1 }, give: { silver: 1 } }),
    B('smithy', 'Smithy', ['gate', 'square'], { timber: 2 }, { note: '1 copper a season: guard +3, harvests +2.', use: { copper: 1 }, effects: { guard: 3, harvest: 2 } }),
    B('guardhouse', 'Guard house', ['gate', 'hill'], { timber: 3 }, { note: 'Pay 1 silver, guard +4.', use: { silver: 1 }, effects: { guard: 4 } }),
    B('temple', 'Temple', ['hill', 'square'], { timber: 3, silver: 1 }, { note: 'Eats 1 food. Calms the town and the locals.', use: { food: 1 }, effects: { spring: { stability: 1, neighbours: 1 }, autumn: { neighbours: 1 } } }),
    B('greekhouse', 'Greek house', ['shore', 'square'], { timber: 3 }, { note: 'Eats 1 food. More offers, Greeks like it.', use: { food: 1 }, effects: { offers: 1, spring: { greeks: 1, patience: -1 } } }),
    B('governor', 'Governor’s house', ['square'], { timber: 2, silver: 1 }, { note: '1 silver. Tyre waits twice as long.', use: { silver: 1 }, excludes: 'council', effects: { tyreSlow: true, spring: { neighbours: -1 } } }),
    B('council', 'Council hall', ['square'], { timber: 3 }, { note: 'Eats 1 food. The town rules itself.', use: { food: 1 }, excludes: 'governor', effects: { spring: { stability: 2, neighbours: 1, patience: -1 } } }),
    B('tradeport', 'Trade harbour', ['shore'], { timber: 1 }, { note: '1 silver. Every deal brings 1 more.', use: { silver: 1 }, needs: 'mole', excludes: 'warport', effects: { shelter: 3, deal: 1 } }),
    B('warport', 'War harbour', ['shore'], { timber: 1, copper: 1 }, { note: '1 timber. Guard +4, pirates take nothing.', use: { timber: 1 }, needs: 'mole', excludes: 'tradeport', effects: { shelter: 3, guard: 4, noPirates: true, spring: { greeks: -1 } } }),
  ];

  // Names and stories of the threats come from the age files; here is how they work.
  const T = (test, seasons, power, brace, hit, more) => ({ test, seasons, power, brace, hit, ...more });
  const any = ['summer', 'autumn', 'winter', 'spring'], mild = ['summer', 'autumn', 'spring'];
  const boon = (seasons, gives) => ({ boon: true, seasons, gives });
  const threats = {
    gale: T('shelter', ['autumn', 'winter'], 5, 'timber', { food: 2, timber: 2 }),
    raid: T('guard', ['summer', 'spring'], 4, 'silver', { food: 3, timber: 1, silver: 1 }),
    pirates: T('guard', mild, 4, 'silver', { purple: 1, silver: 2, copper: 1 }),
    feud: T('locals', any, 4, 'food', { food: 2, neighbours: 1 }),
    drought: T('water', ['summer'], 6, 'silver', { water: 4, food: 2 }, { uses: { water: 2 } }),
    flood: T('shelter', ['winter', 'spring'], 5, 'timber', { food: 3, timber: 1 }),
    fever: T('water', ['summer', 'autumn'], 5, 'silver', { food: 2, water: 2 }, { uses: { water: 1 } }),
    lean: T('food', ['winter', 'spring'], 6, 'silver', { food: 3, silver: 1 }, { uses: { food: 1 } }),
    locusts: T('food', ['spring'], 6, 'silver', { food: 5 }, { uses: { food: 1 } }),
    furnace: T('water', any, 5, 'silver', { timber: 3, copper: 2 }, { uses: { water: 1 } }),
    // pays: the silver goes to Assyria and Tyre is pleased
    tribute: T('silver', ['spring'], 4, 'copper', { patience: 3 }, { pays: { patience: 3 }, spare: true }),
    harvest: boon(['spring'], { food: 4, neighbours: 1 }),
    tuna: boon(['spring', 'summer'], { food: 4 }),
    copper: boon(mild, { copper: 2 }),
    ore: boon(mild, { silver: 2 }),
    convoy: boon(mild, { food: 2, silver: 2 }),
    shoal: boon(mild, { food: 4 }),
  };
  // used only where an age has no words of its own
  const words = { name: 'Trouble', warn: 'Something is coming.', held: 'You are ready for it.', fail: 'It hits you hard.' };

  // The deals that are the same in every chapter. Older towns trade their own wares.
  const deals = {
    tyre: [
      { id: 'purple', give: { purple: 2 }, get: { patience: 5 } },
      { id: 'silver', give: { silver: 4 }, get: { patience: 4 } },
      { id: 'copper', give: { copper: 3 }, get: { patience: 3 } },
      { id: 'food', give: { food: 4 }, get: { patience: 2 } },
      { id: 'settlers', give: { patience: 2 }, get: { family: 1 } },
    ],
    greeks: [
      { id: 'purple', give: { purple: 1 }, get: { silver: 3 } },
      { id: 'copper', give: { copper: 2 }, get: { silver: 3 } },
      { id: 'silver', give: { silver: 2 }, get: { timber: 4 } },
    ],
    town: { give: 2, get: 4, thriving: 5, visit: 1 },
  };

  root.DEEP_CATALOG = { RULES, trades, buildings, threats, words, deals };
  if (typeof module !== 'undefined') module.exports = root.DEEP_CATALOG;
})(globalThis);
