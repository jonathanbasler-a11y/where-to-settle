// The ways through the game, and what the Phoenician chapters share.
// A path lists its chapters in order. Anything written beside `age` replaces that part of the age file;
// `patience` is added to every mission, `fixed` and `threats` to those of the age.
globalThis.PATHS = {
  phoenicia: {
    name: 'The Phoenicians', kind: 'Campaign', linked: true, map: 'way_phoenicia', home: 'tyre',
    line: 'Four chapters from Tyre to the Atlantic. Your towns stay, and help each other.',
    note: 'The chapters follow the sailing route. The real towns were not founded in exactly this order.',
    // one call for help from an older town in every chapter after the first
    call: 6,
    threats: {
      tribute: { name: 'Tribute for Assyria', warn: 'Assyria wants its tribute, and Tyre wants your share of it.', tests: 'goods', pays: { patience: 3 }, hit: { patience: 4 }, held: 'The chests are full. Tyre will remember it.', fail: 'The envoy leaves with empty hands, and Tyre is furious.' },
    },
    chapters: [
      { age: 'cyprus', fixed: [{ turn: 7, id: 'tribute', power: 3 }] },
      { age: 'africa', goal: 28, threat: 2, patience: -2, fixed: [{ turn: 7, id: 'tribute', power: 4 }] },
      { age: 'sicily', goal: 30, threat: 2, patience: -3, fixed: [{ turn: 8, id: 'tribute', power: 5 }] },
      { age: 'gadir', goal: 38, threat: 3, patience: -4, years: { from: -750, step: 3 }, fixed: [{ turn: 7, id: 'tribute', power: 7 }],
        intro: {
          title: 'To the end of the sea',
          text: [
            'One voyage is left, and it is the longest. Past Sicily and past the last strait lies a coast where silver comes down the rivers. Today it is the south of Spain.',
            'Traders from Tyre have known it for generations. Now Assyria asks for more tribute than ever, and Tyre wants a town of its own beside the silver. You are sailing there to stay.',
          ],
        } },
    ],
    endings: [
      { least: 4, title: 'Your sea', text: 'From Cyprus to the Atlantic, every harbour answers to a town you founded.' },
      { least: 3, title: 'A strong chain', text: 'Ships can sail from Tyre to Spain and sleep in your harbours almost all the way.' },
      { least: 2, title: 'A broken chain', text: 'Some of your towns still trade with each other. Between them lie long days without a friendly harbour.' },
      { least: 0, title: 'Scattered towns', text: 'You reached the end of the sea, but behind you the towns went their own ways.' },
    ],
    heir: 'Tyre grew weak. Babylon surrounded it, and the towns in the west had to look after themselves. In your world they turned to {town}.',
    real: { carthage: 'That is what happened in real history, too.', other: 'In real history they turned to Carthage, which became the new power of the western sea.' },
  },
  ages: {
    name: 'Through the ages', kind: 'Three ages',
    line: 'Three separate journeys: Phoenicians in Spain, Romans in Britain, the Dutch at the Cape.',
    chapters: [{ age: 'gadir' }, { age: 'london' }, { age: 'cape' }],
  },
};

// Shared by Cyprus, Africa and Sicily
globalThis.TYRE = {
  advisors: {
    pilot: { name: 'Hanno', role: 'pilot' },
    farmer: { name: 'Arishat', role: 'farmer' },
    guard: { name: 'Bodashtart', role: 'captain of the guard' },
    trader: { name: 'Batnoam', role: 'trader' },
  },
  threats: {
    gale: { name: 'Storm from the sea', warn: 'The swell is rising and the gulls have gone inland.', tests: 'shelter', power: 5, hit: { goods: 2, food: 2, families: 1 }, held: 'The boats are pulled up in time.', fail: 'Boats and sheds are smashed on the shore.' },
    raid: { name: 'Raiders from inland', warn: 'Armed men have been seen in the hills.', tests: 'guard', power: 5, hit: { families: 1, food: 2, goods: 1 }, held: 'They look at your guards and turn back.', fail: 'They break in, burn and carry off what they can.' },
    pirates: { name: 'Pirates', warn: 'Two dark ships wait behind the headland.', tests: 'guard', power: 6, hit: { goods: 3, families: 1 }, held: 'They keep their distance.', fail: 'They strip your store sheds.' },
    feud: { name: 'Quarrel with the neighbours', warn: 'The neighbours say you take more than you give.', tests: 'neighbours', power: 5, hit: { families: 1, food: 2, neighbours: 1 }, held: 'You settle it over a shared meal.', fail: 'Paths are blocked, and there is blood in the fields.' },
    drought: { name: 'Dry summer', warn: 'No rain since spring. The wells are low.', tests: 'water', power: 7, uses: { water: 1 }, hit: { water: 3, families: 1 }, held: 'Your jars last until the rain.', fail: 'The jars run empty.' },
    flood: { name: 'River in flood', warn: 'The river is brown and rising fast.', tests: 'shelter', power: 5, hit: { food: 3, goods: 1, families: 1 }, held: 'The water stops short of the houses.', fail: 'The river takes the grain and two rows of houses.' },
    fever: { name: 'Marsh fever', warn: 'People are falling ill beside the marsh.', tests: 'water', power: 6, uses: { water: 1 }, hit: { families: 1, food: 1 }, held: 'Clean water keeps people on their feet.', fail: 'The fever goes from house to house.' },
    lean: { name: 'No ships from home', warn: 'The ships from Tyre are late this year.', tests: 'food', power: 7, uses: { food: 1 }, hit: { families: 1, goods: 1 }, held: 'You live off your own stores.', fail: 'Without supplies, a hungry family leaves.' },
    harvest: { name: 'Good harvest', warn: 'The barley stands high this year.', boon: true, gives: { food: 3, neighbours: 1 }, held: 'There is enough for a feast with the neighbours.' },
  },
  /** quay and bank: the towns that can build them. */
  works: (quay, bank) => [
    { id: 'cistern', name: 'Cistern', cost: 3, note: 'Water +2 each turn', gives: { income: { water: 2 } } },
    { id: 'garden', name: 'Kitchen gardens', cost: 3, note: 'Food +2 each turn', gives: { income: { food: 2 } } },
    { id: 'wall', name: 'Wall', cost: 3, note: 'Guard +2', gives: { guard: 2 } },
    { id: 'quay', name: 'Mole and quay', cost: 3, note: 'Shelter +2, shipments please Tyre more', gives: { shelter: 2, yield: { patience: 1 } }, sites: quay },
    { id: 'bank', name: 'Stone bank', cost: 3, note: 'Shelter +2', gives: { shelter: 2 }, sites: bank },
    { id: 'houses', name: 'Stone houses', cost: 3, note: 'Shelter +2', gives: { shelter: 2 } },
    { id: 'store', name: 'Store house', cost: 2, note: 'Store 4 more food and water', gives: { cap: 4 } },
    { id: 'temple', name: 'Temple of Astarte', cost: 4, note: 'Goodwill +1 each turn', gives: { income: { neighbours: 1 } } },
  ],
};
if (typeof module !== 'undefined') module.exports = globalThis.PATHS;
// The same voyage with the rules of docs/deep.md.
globalThis.PATHS.deep = {
  ...globalThis.PATHS.phoenicia, deep: true, call: 0,
  name: 'The Phoenicians: strategy', kind: 'Deep campaign',
  line: 'Seasons, trades, ships and three powers who all want something. Plan ahead or lose.',
};
