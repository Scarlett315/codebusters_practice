// Static reference data matching the resource sheet described in the Codebusters rules (2.d):
// Morse Code Table, English/Spanish letter frequencies, Porta Table, Baconian mappings.

const MORSE_TABLE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.',
  H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.',
  O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-',
  U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..'
};
const MORSE_TABLE_REV = Object.fromEntries(Object.entries(MORSE_TABLE).map(([k, v]) => [v, k]));

// Approximate relative letter frequencies (%) in typical English / Spanish text,
// as commonly published on ACA/Codebusters resource sheets.
const ENGLISH_FREQ = {
  A: 8.2, B: 1.5, C: 2.8, D: 4.3, E: 12.7, F: 2.2, G: 2.0, H: 6.1, I: 7.0,
  J: 0.15, K: 0.77, L: 4.0, M: 2.4, N: 6.7, O: 7.5, P: 1.9, Q: 0.095, R: 6.0,
  S: 6.3, T: 9.1, U: 2.8, V: 0.98, W: 2.4, X: 0.15, Y: 2.0, Z: 0.074
};
const SPANISH_FREQ = {
  A: 12.53, B: 1.42, C: 4.68, D: 5.86, E: 13.68, F: 0.69, G: 1.01, H: 0.70,
  I: 6.25, J: 0.44, K: 0.02, L: 4.97, M: 3.15, N: 6.71, Ñ: 0.31, O: 8.68,
  P: 2.51, Q: 0.88, R: 6.87, S: 7.98, T: 4.63, U: 3.93, V: 0.90, W: 0.02,
  X: 0.22, Y: 0.90, Z: 0.52
};

// Baconian (26-letter / 5-bit) table — fixed public mapping used by this tool.
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function baconianCode(letter) {
  const idx = ALPHA.indexOf(letter.toUpperCase());
  if (idx < 0) return null;
  return idx.toString(2).padStart(5, '0').replace(/0/g, 'a').replace(/1/g, 'b');
}
const BACONIAN_TABLE = Object.fromEntries(ALPHA.split('').map(l => [l, baconianCode(l)]));

// Porta tableau: 13 rows (key pairs AB, CD, ... YZ), each row is a reciprocal
// substitution pairing first-half letters (A-M) with second-half letters (N-Z),
// shifted by the row index. Self-inverse: applying the same row twice returns
// the original letter.
const PORTA_FIRST = 'ABCDEFGHIJKLM';
const PORTA_SECOND = 'NOPQRSTUVWXYZ';
const PORTA_KEY_PAIRS = ['AB', 'CD', 'EF', 'GH', 'IJ', 'KL', 'MN', 'OP', 'QR', 'ST', 'UV', 'WX', 'YZ'];

function portaRowIndexForKeyLetter(keyLetter) {
  const i = ALPHA.indexOf(keyLetter.toUpperCase());
  return Math.floor(i / 2); // 0-12
}

// Substitute a single plaintext letter through Porta row k (0-12). Self-inverse.
function portaSub(letter, rowIdx) {
  const L = letter.toUpperCase();
  const p1 = PORTA_FIRST.indexOf(L);
  if (p1 >= 0) {
    return PORTA_SECOND[(p1 + rowIdx) % 13];
  }
  const p2 = PORTA_SECOND.indexOf(L);
  if (p2 >= 0) {
    // inverse of the above: find p1 such that (p1+rowIdx)%13 === p2
    const p1back = ((p2 - rowIdx) % 13 + 13) % 13;
    return PORTA_FIRST[p1back];
  }
  return letter;
}

// Build the full 13x26 Porta table for the resource sheet display.
function buildPortaTable() {
  const rows = [];
  for (let k = 0; k < 13; k++) {
    const row = { keyPair: PORTA_KEY_PAIRS[k], mapping: {} };
    for (const c of ALPHA) row.mapping[c] = portaSub(c, k);
    rows.push(row);
  }
  return rows;
}
const PORTA_TABLE = buildPortaTable();
