// Shared helpers: RNG, keyword bank, keyed-alphabet construction, Levenshtein scoring.

function randInt(n) { return Math.floor(Math.random() * n); }
function choice(arr) { return arr[randInt(arr.length)]; }
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// A bank of keywords for K1/K2/K3 alphabets and other keyed ciphers.
const KEYWORD_BANK = [
  'CIPHER', 'PUZZLE', 'DECODE', 'ENIGMA', 'VECTOR', 'GALAXY', 'PYTHON', 'WIZARD',
  'FALCON', 'GLACIER', 'JOURNEY', 'KINGDOM', 'LANTERN', 'MERIDIAN', 'NOTEBOOK',
  'OBELISK', 'PLANET', 'QUARTZ', 'RAINBOW', 'SATELLITE', 'TORNADO', 'UMBRELLA',
  'VOLCANO', 'WHISTLE', 'XENON', 'YACHT', 'ZEPHYR', 'BISCUIT', 'CACTUS', 'DOLPHIN',
  'EMERALD', 'FOUNTAIN', 'GRANITE', 'HARMONY', 'IGLOO', 'JASMINE', 'KALEIDOSCOPE',
  'LABYRINTH', 'MAGNET', 'NEBULA', 'ORCHID', 'PELICAN', 'QUIXOTIC', 'RIVER',
  'SPARROW', 'TRIANGLE', 'UNICORN', 'VELVET', 'WALNUT', 'XYLOPHONE', 'YELLOW',
  'ZIRCON', 'ANCHOR', 'BUNGALOW', 'CRYSTAL', 'DIAMOND', 'ECLIPSE', 'FESTIVAL'
];
function randomKeyword(minLen, maxLen) {
  const candidates = KEYWORD_BANK.filter(w => w.length >= minLen && w.length <= maxLen);
  return choice(candidates.length ? candidates : KEYWORD_BANK);
}

// Build a keyed sequence from a keyword: dedup letters of keyword, then remaining
// alphabet letters in order. Used for K1/K2/K3 constructions.
function keyedSequence(keyword) {
  const seen = new Set();
  const seq = [];
  for (const c of keyword.toUpperCase()) {
    if (/[A-Z]/.test(c) && !seen.has(c)) { seen.add(c); seq.push(c); }
  }
  for (const c of ALPHA) {
    if (!seen.has(c)) { seen.add(c); seq.push(c); }
  }
  return seq.join('');
}

// Random derangement of 0..n-1 (no fixed points) via shuffle + repair.
function randomDerangement(n) {
  let perm;
  let ok = false;
  let tries = 0;
  do {
    perm = shuffle([...Array(n).keys()]);
    ok = perm.every((v, i) => v !== i);
    tries++;
    if (!ok && tries > 500) {
      // repair any fixed points by swapping with a neighbor
      for (let i = 0; i < n; i++) {
        if (perm[i] === i) {
          const j = (i + 1) % n;
          [perm[i], perm[j]] = [perm[j], perm[i]];
        }
      }
      ok = perm.every((v, i) => v !== i);
    }
  } while (!ok);
  return perm;
}

// Levenshtein edit distance (case-insensitive) used for official-style error counting.
function levenshtein(a, b) {
  a = a.toLowerCase(); b = b.toLowerCase();
  const m = a.length, n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[n];
}

function lettersOnly(s) { return s.toUpperCase().replace(/[^A-Z]/g, ''); }
function normalizeFull(s) { return s.toLowerCase().replace(/\s+/g, ' ').trim(); }

function groupsOf(str, size, sep = ' ') {
  const out = [];
  for (let i = 0; i < str.length; i += size) out.push(str.slice(i, i + size));
  return out.join(sep);
}
