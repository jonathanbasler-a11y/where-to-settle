// For node only (tests and balance bots): loads every chapter in the order of index.html.
require('../paths.js');
for (const a of ['gadir', 'london', 'cape', 'cyprus', 'africa', 'sicily']) require(`./${a}.js`);
