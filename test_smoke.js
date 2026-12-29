const fs = require('fs');
const vm = require('vm');

const files = ['js/quotes-data.js', 'js/utils.js', 'js/resources.js', 'js/ciphers.js', 'js/scoring.js'];
const ctx = { console };
vm.createContext(ctx);
for (const f of files) {
  vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f });
}

const types = ['aristocrat', 'patristocrat', 'baconian', 'porta', 'columnar', 'nihilist', 'checkerboard', 'homophonic', 'fracmorse'];
let failures = 0;
for (const type of types) {
  for (const diff of ['easy', 'hard']) {
    for (let trial = 0; trial < 1000; trial++) {
      try {
        const puzzle = vm.runInContext(`generatePuzzle(${JSON.stringify(type)}, ${JSON.stringify(diff)})`, ctx);
        const result = vm.runInContext(
          `scoreAnswer(${JSON.stringify(puzzle)}, ${JSON.stringify(puzzle.correctAnswer)}, 100)`, ctx
        );
        if (result.errors !== 0) {
          console.log(`MISMATCH ${type}/${diff}: errors=${result.errors}`);
          console.log('  correctAnswer:', puzzle.correctAnswer);
          failures++;
        }
      } catch (e) {
        console.log(`EXCEPTION ${type}/${diff} trial ${trial}:`, e.message);
        failures++;
        break;
      }
    }
  }
}
console.log(failures === 0 ? 'ALL GENERATORS OK' : `${failures} FAILURES`);

// Spot-print one example of each type for manual sanity check
console.log('\n--- Samples ---');
for (const type of types) {
  const puzzle = vm.runInContext(`generatePuzzle(${JSON.stringify(type)}, 'easy')`, ctx);
  console.log(`\n[${type}] points=${puzzle.points}`);
  console.log('givens:', JSON.stringify(puzzle.givens));
  console.log('cipher:', puzzle.cipherHtml.slice(0, 120));
  console.log('answer:', puzzle.correctAnswer.slice(0, 80));
}
