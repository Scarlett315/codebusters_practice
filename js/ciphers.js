// Cipher engines. Each generator takes a quote object {author, quote} and a
// difficulty ('easy' | 'hard') and returns a puzzle descriptor consumed by app.js.
//
// Puzzle descriptor shape:
// {
//   type, difficulty, points, author,
//   cipherHtml: string to render as the ciphertext,
//   givens: [{label, value}] list of info boxes (keys/cribs/hints) to show,
//   answerMode: 'full' | 'letters'  -> how the user's answer is normalized for scoring
//   correctAnswer: string the user's answer is compared against
// }

const CIPHER_TYPES = [
  { id: 'aristocrat', name: 'Aristocrat' },
  { id: 'patristocrat', name: 'Patristocrat' },
  { id: 'baconian', name: 'Baconian' },
  { id: 'porta', name: 'Porta' },
  { id: 'columnar', name: 'Columnar Transposition' },
  { id: 'nihilist', name: 'Nihilist' },
  { id: 'checkerboard', name: '5x5 Checkerboard' },
  { id: 'homophonic', name: 'Homophonic' },
  { id: 'fracmorse', name: 'Fractionated Morse' }
];

const PUZZLE_POINTS = {
  aristocrat: { easy: 100, hard: 150 },
  patristocrat: { easy: 150, hard: 200 },
  baconian: { easy: 150, hard: 200 },
  porta: { easy: 150, hard: 250 },
  columnar: { easy: 200, hard: 300 },
  nihilist: { easy: 200, hard: 350 },
  checkerboard: { easy: 200, hard: 300 },
  homophonic: { easy: 250, hard: 350 },
  fracmorse: { easy: 300, hard: 400 }
};

// ---------- Monoalphabetic substitution core (K1/K2/K3/random) ----------
// Returns { plainSeq, cipherSeq } two 26-letter strings s.t. plainSeq[i] -> cipherSeq[i],
// guaranteed to be a derangement (no letter maps to itself).
function buildSubstitutionAlphabet(kind) {
  for (let attempt = 0; attempt < 200; attempt++) {
    let plainSeq, cipherSeq, keyword = null, keyword2 = null;
    if (kind === 'K1') {
      keyword = randomKeyword(6, 10);
      plainSeq = ALPHA;
      cipherSeq = keyedSequence(keyword);
    } else if (kind === 'K2') {
      keyword = randomKeyword(6, 10);
      plainSeq = keyedSequence(keyword);
      cipherSeq = ALPHA;
    } else if (kind === 'K3') {
      keyword = randomKeyword(6, 10);
      const ka = keyedSequence(keyword);
      const shift = 1 + randInt(25);
      plainSeq = ka;
      cipherSeq = ka.slice(shift) + ka.slice(0, shift);
    } else { // random derangement
      const perm = randomDerangement(26);
      plainSeq = ALPHA;
      cipherSeq = perm.map(i => ALPHA[i]).join('');
    }
    const plainToCipher = {};
    let ok = true;
    for (let i = 0; i < 26; i++) {
      plainToCipher[plainSeq[i]] = cipherSeq[i];
      if (plainSeq[i] === cipherSeq[i]) ok = false;
    }
    if (ok) return { plainToCipher, keyword, kind };
  }
  throw new Error('could not build derangement');
}

function substituteText(text, plainToCipher) {
  return text.split('').map(ch => {
    const up = ch.toUpperCase();
    if (plainToCipher[up]) {
      const c = plainToCipher[up];
      return ch === up ? c : c.toLowerCase();
    }
    return ch;
  }).join('');
}

// ---------- 1. Aristocrat ----------
function genAristocrat(q, difficulty) {
  const kind = difficulty === 'easy' ? 'K1' : choice(['K2', 'K3', 'random']);
  const { plainToCipher, keyword, kind: alphaKind } = buildSubstitutionAlphabet(kind);
  const cipherText = substituteText(q.quote, plainToCipher).toUpperCase();
  const givens = [{ label: 'Alphabet type', value: alphaKind === 'random' ? 'Random (K?)' : alphaKind }];
  if (difficulty === 'easy') {
    givens.push({ label: 'Hint', value: `This is a ${alphaKind} alphabet built from the keyword "${keyword}".` });
  }
  return {
    type: 'aristocrat', difficulty, points: PUZZLE_POINTS.aristocrat[difficulty],
    author: q.author,
    cipherHtml: escapeHtml(cipherText),
    givens,
    answerMode: 'full',
    correctAnswer: q.quote,
    supportsTimingBonus: true
  };
}

// ---------- 2. Patristocrat ----------
function genPatristocrat(q, difficulty) {
  const kind = difficulty === 'easy' ? 'K1' : 'K2';
  const { plainToCipher, keyword, kind: alphaKind } = buildSubstitutionAlphabet(kind);
  const raw = lettersOnly(q.quote);
  const cipherLetters = raw.split('').map(ch => plainToCipher[ch]).join('');
  const cipherText = groupsOf(cipherLetters, 5);
  const givens = [{ label: 'Alphabet type', value: alphaKind }];
  if (difficulty === 'easy') {
    givens.push({ label: 'Hint', value: `Built from the keyword "${keyword}" (${alphaKind} alphabet).` });
  }
  return {
    type: 'patristocrat', difficulty, points: PUZZLE_POINTS.patristocrat[difficulty],
    author: q.author,
    cipherHtml: escapeHtml(cipherText),
    givens,
    answerMode: 'letters',
    correctAnswer: raw,
    supportsTimingBonus: false
  };
}

// ---------- 3. Baconian ----------
function genBaconian(q, difficulty) {
  const raw = lettersOnly(q.quote);
  const codeStr = raw.split('').map(c => BACONIAN_TABLE[c]).join(''); // string of a/b
  let cipherHtml, givens = [];
  if (difficulty === 'easy') {
    // Explicit A/B letters, grouped in 5s per plaintext letter, spaces between groups.
    const groups = raw.split('').map(c => BACONIAN_TABLE[c].toUpperCase());
    cipherHtml = escapeHtml(groups.join(' '));
    givens.push({ label: 'Format', value: 'Each 5-letter group (A/B) encodes one plaintext letter, in order.' });
  } else {
    // Rendered as bold/normal weight of a filler letter, no grouping shown.
    const filler = 'X';
    cipherHtml = codeStr.split('').map(ch => ch === 'b' ? `<b>${filler}</b>` : filler).join('');
    givens.push({ label: 'Format', value: 'Each plaintext letter is 5 symbols; bold = "b", plain = "a". You must find the groups of 5 yourself.' });
  }
  return {
    type: 'baconian', difficulty, points: PUZZLE_POINTS.baconian[difficulty],
    author: q.author,
    cipherHtml,
    givens,
    answerMode: 'letters',
    correctAnswer: raw,
    supportsTimingBonus: false
  };
}

// ---------- 4. Porta ----------
function genPorta(q, difficulty) {
  const raw = lettersOnly(q.quote);
  const key = randomKeyword(5, 8);
  const cipherLetters = raw.split('').map((c, i) => {
    const k = key[i % key.length];
    return portaSub(c, portaRowIndexForKeyLetter(k));
  }).join('');
  const cipherHtml = escapeHtml(groupsOf(cipherLetters, 5));
  const givens = [];
  if (difficulty === 'easy') {
    givens.push({ label: 'Key', value: key });
  } else {
    const cribLen = 3 + randInt(2); // >= 3 chars
    const start = randInt(Math.max(1, raw.length - cribLen));
    const crib = raw.slice(start, start + cribLen);
    givens.push({ label: 'Crib', value: `"${crib}" appears starting at plaintext letter position ${start + 1}.` });
  }
  return {
    type: 'porta', difficulty, points: PUZZLE_POINTS.porta[difficulty],
    author: q.author,
    cipherHtml,
    givens,
    answerMode: 'letters',
    correctAnswer: raw,
    supportsTimingBonus: false
  };
}

// ---------- 5. Complete Columnar Transposition ----------
function genColumnar(q, difficulty) {
  const raw = lettersOnly(q.quote);
  const maxCols = difficulty === 'easy' ? 9 : 11;
  const minCols = difficulty === 'easy' ? 4 : 7;
  const cols = minCols + randInt(maxCols - minCols + 1);
  const padLen = (cols - (raw.length % cols)) % cols;
  const padding = Array.from({ length: padLen }, () => ALPHA[randInt(26)]).join('');
  const padded = raw + padding;
  const rows = padded.length / cols;

  // random column read-order (the "key")
  const order = shuffle([...Array(cols).keys()]);

  // write row-wise into grid, then read columns in `order` sequence
  const grid = [];
  for (let r = 0; r < rows; r++) grid.push(padded.slice(r * cols, (r + 1) * cols).split(''));
  let cipherLetters = '';
  for (const colIdx of order) {
    for (let r = 0; r < rows; r++) cipherLetters += grid[r][colIdx];
  }
  const cipherHtml = escapeHtml(groupsOf(cipherLetters, 5));

  const cribLen = difficulty === 'easy' ? cols - 1 : cols - 3;
  const safeCribLen = Math.max(4, cribLen);
  const start = randInt(Math.max(1, raw.length - safeCribLen));
  const crib = raw.slice(start, start + safeCribLen);

  return {
    type: 'columnar', difficulty, points: PUZZLE_POINTS.columnar[difficulty],
    author: q.author,
    cipherHtml,
    givens: [
      { label: 'Columns', value: String(cols) },
      { label: 'Crib (position not marked)', value: `"${crib}"` }
    ],
    answerMode: 'letters',
    correctAnswer: raw,
    supportsTimingBonus: false
  };
}

// ---------- 6. Nihilist ----------
function polybiusSquareFromKeyword(keyword) {
  // Combine I/J. 5x5 grid of 25 letters.
  const seen = new Set();
  const seq = [];
  const kw = keyword.toUpperCase().replace(/J/g, 'I');
  for (const c of kw) {
    if (/[A-Z]/.test(c) && !seen.has(c)) { seen.add(c); seq.push(c); }
  }
  for (const c of 'ABCDEFGHIKLMNOPQRSTUVWXYZ') {
    if (!seen.has(c)) { seen.add(c); seq.push(c); }
  }
  const grid = [];
  for (let r = 0; r < 5; r++) grid.push(seq.slice(r * 5, r * 5 + 5));
  const pos = {};
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) pos[grid[r][c]] = [r + 1, c + 1];
  return { grid, pos };
}

function genNihilist(q, difficulty) {
  const raw = lettersOnly(q.quote).replace(/J/g, 'I');
  const squareKw = randomKeyword(5, 8);
  const addKw = randomKeyword(5, 8);
  const { pos } = polybiusSquareFromKeyword(squareKw);
  const addLetters = addKw.toUpperCase().replace(/J/g, 'I');
  const cipherNums = raw.split('').map((c, i) => {
    const [pr, pc] = pos[c];
    const plainCode = pr * 10 + pc;
    const kLetter = addLetters[i % addLetters.length];
    const [kr, kc] = pos[kLetter];
    const keyCode = kr * 10 + kc;
    return plainCode + keyCode;
  });
  const cipherHtml = escapeHtml(cipherNums.join(' '));
  const givens = [];
  if (difficulty === 'easy') {
    givens.push({ label: 'Polybius keyword', value: squareKw });
    givens.push({ label: 'Additive keyword', value: addKw });
  } else {
    const cribLen = Math.min(raw.length, 2 * addKw.length);
    const start = randInt(Math.max(1, raw.length - cribLen));
    const crib = raw.slice(start, start + cribLen);
    givens.push({ label: 'Crib', value: `"${crib}" appears starting at plaintext letter position ${start + 1}.` });
  }
  return {
    type: 'nihilist', difficulty, points: PUZZLE_POINTS.nihilist[difficulty],
    author: q.author,
    cipherHtml,
    givens,
    answerMode: 'letters',
    correctAnswer: raw,
    supportsTimingBonus: false
  };
}

// ---------- 7. 5x5 Checkerboard ----------
function genCheckerboard(q, difficulty) {
  const raw = lettersOnly(q.quote).replace(/J/g, 'I');
  if (difficulty === 'easy') {
    const kw = randomKeyword(5, 8);
    const { grid, pos } = polybiusSquareFromKeyword(kw);
    const rowKey = kw.toUpperCase().slice(0, 5).padEnd(5, 'X');
    const colKey = rowKey;
    const cipherLetters = raw.split('').map(c => {
      const [r, cc] = pos[c];
      return rowKey[r - 1] + colKey[cc - 1];
    }).join('');
    return {
      type: 'checkerboard', difficulty, points: PUZZLE_POINTS.checkerboard[difficulty],
      author: q.author,
      cipherHtml: escapeHtml(groupsOf(cipherLetters, 5)),
      givens: [
        { label: 'Polybius keyword', value: kw },
        { label: 'Row/column headers', value: rowKey.split('').join(' ') }
      ],
      answerMode: 'letters', correctAnswer: raw, supportsTimingBonus: false
    };
  } else {
    const gridKw = randomKeyword(5, 8);
    const rowKwPool = shuffle(ALPHA.replace('J', '').split('')).slice(0, 5).join('');
    const colKwPool = shuffle(ALPHA.replace('J', '').split('')).slice(0, 5).join('');
    const { pos } = polybiusSquareFromKeyword(gridKw);
    const cipherLetters = raw.split('').map(c => {
      const [r, cc] = pos[c];
      return rowKwPool[r - 1] + colKwPool[cc - 1];
    }).join('');
    const cribLen = Math.max(5, 5);
    const start = randInt(Math.max(1, raw.length - cribLen));
    const crib = raw.slice(start, start + cribLen);
    return {
      type: 'checkerboard', difficulty, points: PUZZLE_POINTS.checkerboard[difficulty],
      author: q.author,
      cipherHtml: escapeHtml(groupsOf(cipherLetters, 5)),
      givens: [
        { label: 'Crib', value: `"${crib}" appears starting at plaintext letter position ${start + 1}.` },
        { label: 'Note', value: 'Two different 5-letter keywords were used for rows and columns (not given).' }
      ],
      answerMode: 'letters', correctAnswer: raw, supportsTimingBonus: false
    };
  }
}

// ---------- 8. Homophonic ----------
const FREQ_ORDER = 'ETAOINSHRDLUCMWFGYPBVKJXQZ'.split('');
const HOMOPHONE_COUNTS = [12, 9, 8, 7, 7, 6, 6, 5, 5, 4, 4, 4, 3, 3, 3, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1]; // sums to exactly 100

function genHomophonic(q, difficulty) {
  const raw = lettersOnly(q.quote);
  const keyword = randomKeyword(4, 7);
  const kwLetters = [...new Set(keyword.toUpperCase().split(''))];

  // Assign homophone number slots: keyword letters first get low numbers 0..len-1,
  // then every letter (including keyword letters) fills out to its frequency count.
  const slots = {}; // letter -> [numbers]
  ALPHA.split('').forEach(l => slots[l] = []);
  let next = 0;
  kwLetters.forEach(l => { slots[l].push(next++); });
  FREQ_ORDER.forEach((l, idx) => {
    const target = HOMOPHONE_COUNTS[idx];
    while (slots[l].length < target && next < 100) slots[l].push(next++);
  });
  // any leftover numbers (rounding) go to 'E'
  while (next < 100) slots['E'].push(next++);
  // safety net: should never trigger given HOMOPHONE_COUNTS sums to 100, but guards
  // against any letter ending up with zero assigned numbers.
  ALPHA.split('').forEach(l => { if (slots[l].length === 0) slots[l].push(choice(slots['E'])); });

  const cipherNums = raw.split('').map(c => {
    const opts = slots[c];
    return String(choice(opts)).padStart(2, '0');
  });

  const cribLen = Math.max(4, kwLetters.length >= 2 ? 4 : 5);
  const start = randInt(Math.max(1, raw.length - cribLen));
  const crib = raw.slice(start, start + cribLen);
  const cribNums = cipherNums.slice(start, start + cribLen);

  const display = cipherNums.map((n, i) => (i >= start && i < start + cribLen) ? `[${n}]` : n).join(' ');

  return {
    type: 'homophonic', difficulty, points: PUZZLE_POINTS.homophonic[difficulty],
    author: q.author,
    cipherHtml: escapeHtml(display),
    givens: [
      { label: 'Crib', value: `The bracketed numbers decode to "${crib}" (reveals ${kwLetters.slice(0, 2).join(', ')}... of the keyword).` },
      { label: 'Keyword length', value: `${kwLetters.length} unique letters` }
    ],
    answerMode: 'letters',
    correctAnswer: raw,
    supportsTimingBonus: false
  };
}

// ---------- 9. Fractionated Morse ----------
// Fixed public fractionation table: base-3 value of 3-symbol group (.=0,-=1,x=2) -> letter.
function fracGroupToLetter(group) {
  const map = { '.': 0, '-': 1, 'x': 2 };
  const val = map[group[0]] * 9 + map[group[1]] * 3 + map[group[2]];
  return val < 26 ? ALPHA[val] : null; // value 26 ("xxx") is unused filler
}
function letterToFracGroup(letter) {
  let val = ALPHA.indexOf(letter);
  const syms = ['.', '-', 'x'];
  const g2 = Math.floor(val / 9); val -= g2 * 9;
  const g1 = Math.floor(val / 3); val -= g1 * 3;
  const g0 = val;
  return syms[g2] + syms[g1] + syms[g0];
}

function genFracMorse(q, difficulty) {
  const words = q.quote.toUpperCase().match(/[A-Z]+/g) || [];
  const morseStream = words.map(w => w.split('').map(c => MORSE_TABLE[c]).join('x')).join('xx');
  let padded = morseStream;
  while (padded.length % 3 !== 0) padded += 'x';
  const groups = [];
  for (let i = 0; i < padded.length; i += 3) groups.push(padded.slice(i, i + 3));
  const intermediate = groups.map(fracGroupToLetter).filter(l => l !== null).join('');

  const kind = difficulty === 'easy' ? 'K1' : choice(['K2', 'K3']);
  const { plainToCipher, keyword } = buildSubstitutionAlphabet(kind);
  const finalCipher = intermediate.split('').map(c => plainToCipher[c]).join('');

  const raw = lettersOnly(q.quote);
  // locate a crib: a plaintext word of length >= 4
  const cribWord = words.find(w => w.length >= 4) || words[0];
  const cribStartLetterIdx = raw.indexOf(cribWord);

  return {
    type: 'fracmorse', difficulty, points: PUZZLE_POINTS.fracmorse[difficulty],
    author: q.author,
    cipherHtml: escapeHtml(groupsOf(finalCipher, 5)),
    givens: [
      { label: 'Crib', value: `Plaintext contains "${cribWord}" (letter position ${cribStartLetterIdx + 1} of the message).` },
      { label: 'Note', value: 'Convert to Morse (x = letter gap, xx = word gap), fractionate in groups of 3 using the standard table, then undo the final letter substitution.' }
    ],
    answerMode: 'letters',
    correctAnswer: raw,
    supportsTimingBonus: false
  };
}

// ---------- dispatch ----------
const GENERATORS = {
  aristocrat: genAristocrat,
  patristocrat: genPatristocrat,
  baconian: genBaconian,
  porta: genPorta,
  columnar: genColumnar,
  nihilist: genNihilist,
  checkerboard: genCheckerboard,
  homophonic: genHomophonic,
  fracmorse: genFracMorse
};

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function pickQuote(type) {
  // Keep puzzles a manageable length for transposition/number-heavy ciphers.
  const heavy = new Set(['nihilist', 'checkerboard', 'homophonic', 'columnar', 'fracmorse']);
  const pool = heavy.has(type) ? QUOTES.filter(q => q.quote.length <= 110) : QUOTES;
  return choice(pool.length ? pool : QUOTES);
}

function generatePuzzle(type, difficulty) {
  const q = pickQuote(type);
  const gen = GENERATORS[type];
  if (!gen) throw new Error('unknown cipher type: ' + type);
  return gen(q, difficulty);
}
