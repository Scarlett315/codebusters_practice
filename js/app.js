// App state & UI wiring.
let currentPuzzle = null;
let startTime = null;
let timerInterval = null;
let sessionScore = 0;
let solvedCount = 0;

const el = (id) => document.getElementById(id);

function init() {
  const typeSelect = el('cipherType');
  CIPHER_TYPES.forEach(t => {
    const opt = document.createElement('option');
    opt.value = t.id; opt.textContent = t.name;
    typeSelect.appendChild(opt);
  });

  el('newPuzzleBtn').addEventListener('click', newPuzzle);
  el('submitBtn').addEventListener('click', submitAnswer);
  el('showAnswerBtn').addEventListener('click', showAnswer);
  el('answerInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitAnswer(); }
  });
  el('resourceSheetBtn').addEventListener('click', toggleResourceDrawer);
  el('closeResourceSheet').addEventListener('click', closeResourceDrawer);
  document.addEventListener('click', (e) => {
    const drawer = el('resourceDrawer');
    if (!drawer.classList.contains('open')) return;
    if (drawer.contains(e.target) || e.target === el('resourceSheetBtn')) return;
    closeResourceDrawer();
  });
  document.querySelectorAll('.resTab').forEach(btn => {
    btn.addEventListener('click', () => showResourceTab(btn.dataset.tab));
  });

  initTheme();
  buildResourceSheet();
  renderStreakBadge();
  newPuzzle();
}

function renderStreakBadge() {
  const state = getStreakState();
  el('streakDays').textContent = state.streak;
  el('lifetimeGamesCount').textContent = state.lifetimeGames;
}

function newPuzzle() {
  const type = el('cipherType').value;
  const difficulty = document.querySelector('input[name="difficulty"]:checked').value;
  currentPuzzle = generatePuzzle(type, difficulty);

  el('puzzleTypeLabel').textContent = CIPHER_TYPES.find(t => t.id === type).name;
  el('puzzleDiffLabel').textContent = difficulty === 'easy' ? 'Easy' : 'Hard';
  el('puzzleDiffLabel').className = 'badge ' + (difficulty === 'easy' ? 'badge-easy' : 'badge-hard');
  el('puzzlePoints').textContent = currentPuzzle.points + ' pts';

  const givensBox = el('givens');
  givensBox.innerHTML = '';
  currentPuzzle.givens.forEach(g => {
    const div = document.createElement('div');
    div.className = 'given';
    div.innerHTML = `<span class="given-label">${g.label}:</span> ${g.value}`;
    givensBox.appendChild(div);
  });

  el('cipherText').innerHTML = currentPuzzle.cipherHtml;
  el('answerInput').value = '';
  el('answerInput').disabled = false;
  el('submitBtn').disabled = false;
  el('showAnswerBtn').disabled = false;
  el('resultPanel').classList.add('hidden');
  el('answerReveal').classList.add('hidden');
  el('answerReveal').innerHTML = '';

  startTime = Date.now();
  clearInterval(timerInterval);
  timerInterval = setInterval(updateTimer, 500);
  updateTimer();
  el('answerInput').focus();
}

function updateTimer() {
  const secs = Math.floor((Date.now() - startTime) / 1000);
  const m = String(Math.floor(secs / 60)).padStart(2, '0');
  const s = String(secs % 60).padStart(2, '0');
  el('timer').textContent = `${m}:${s}`;
}

function submitAnswer() {
  if (!currentPuzzle) return;
  const elapsed = Math.floor((Date.now() - startTime) / 1000);
  clearInterval(timerInterval);
  const result = scoreAnswer(currentPuzzle, el('answerInput').value, elapsed);

  sessionScore += result.total;
  solvedCount += 1;
  el('sessionScore').textContent = sessionScore;
  el('solvedCount').textContent = solvedCount;
  // Streak only advances on an actual win; lifetime games always counts the attempt.
  recordSubmission(result.passed);
  renderStreakBadge();

  el('answerInput').disabled = true;
  el('submitBtn').disabled = true;

  const panel = el('resultPanel');
  panel.classList.remove('hidden');
  panel.className = 'result-panel ' + (result.passed ? 'result-good' : 'result-bad');
  panel.innerHTML = `
    <div class="result-headline">${result.passed ? '✅ Solved!' : '❌ Not quite'} — ${result.errors} error${result.errors === 1 ? '' : 's'}</div>
    <div class="result-row"><span>Exam score</span><strong>${result.examScore} / ${currentPuzzle.points}</strong></div>
    ${result.timingBonusApplies ? `<div class="result-row"><span>Timing bonus (2×(600−sec), ${elapsed}s)</span><strong>+${result.timingBonus}</strong></div>` : ''}
    <div class="result-row result-total"><span>Total</span><strong>${result.total}</strong></div>
  `;
}

// Reveals the correct plaintext without grading the puzzle — never touches the
// streak, lifetime games, session score, or "puzzles tried" count.
function showAnswer() {
  if (!currentPuzzle) return;
  clearInterval(timerInterval);

  const reveal = el('answerReveal');
  reveal.classList.remove('hidden');
  reveal.innerHTML = `<span class="given-label">Answer:</span> "${escapeHtml(currentPuzzle.correctAnswer)}" — ${escapeHtml(currentPuzzle.author)}`;

  el('answerInput').disabled = true;
  el('submitBtn').disabled = true;
  el('showAnswerBtn').disabled = true;
}

// ---------- Resource sheet (side drawer) ----------
function toggleResourceDrawer() {
  el('resourceDrawer').classList.contains('open') ? closeResourceDrawer() : openResourceDrawer();
}
function openResourceDrawer() {
  el('resourceDrawer').classList.add('open');
}
function closeResourceDrawer() {
  el('resourceDrawer').classList.remove('open');
}

function showResourceTab(tab) {
  document.querySelectorAll('.resTab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.resPanel').forEach(p => p.classList.toggle('hidden', p.id !== 'res-' + tab));
}

function buildResourceSheet() {
  // Morse
  const morseDiv = el('res-morse');
  morseDiv.innerHTML = '<div class="res-grid">' + Object.entries(MORSE_TABLE).map(([l, m]) =>
    `<div class="res-cell"><strong>${l}</strong><span>${m}</span></div>`).join('') + '</div>';

  // Frequencies
  const freqDiv = el('res-freq');
  function freqTable(title, table) {
    const rows = Object.entries(table).sort((a, b) => b[1] - a[1]);
    return `<h4>${title}</h4><div class="res-grid">` +
      rows.map(([l, f]) => `<div class="res-cell"><strong>${l}</strong><span>${f}%</span></div>`).join('') + '</div>';
  }
  freqDiv.innerHTML = freqTable('English', ENGLISH_FREQ) + freqTable('Spanish', SPANISH_FREQ);

  // Porta
  const portaDiv = el('res-porta');
  let portaHtml = '<table class="porta-table"><thead><tr><th>Key</th>' +
    ALPHA.split('').map(c => `<th>${c}</th>`).join('') + '</tr></thead><tbody>';
  PORTA_TABLE.forEach(row => {
    portaHtml += `<tr><td><strong>${row.keyPair}</strong></td>` +
      ALPHA.split('').map(c => `<td>${row.mapping[c]}</td>`).join('') + '</tr>';
  });
  portaHtml += '</tbody></table>';
  portaDiv.innerHTML = portaHtml;

  // Baconian
  const baconDiv = el('res-bacon');
  baconDiv.innerHTML = '<div class="res-grid">' + Object.entries(BACONIAN_TABLE).map(([l, code]) =>
    `<div class="res-cell"><strong>${l}</strong><span>${code}</span></div>`).join('') + '</div>';
}

// ---------- Dark mode ----------
// Follows the OS setting by default; an explicit choice here (stored per-browser)
// always overrides it, via data-theme on <html>.
const THEME_KEY = 'cipherdle-theme';

function getStoredTheme() {
  try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; }
}
function setStoredTheme(theme) {
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* ignore (private mode, etc.) */ }
}
function effectiveTheme() {
  const stored = getStoredTheme();
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const btn = el('themeToggle');
  if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
}
function initTheme() {
  applyTheme(effectiveTheme());
  el('themeToggle').addEventListener('click', () => {
    const next = effectiveTheme() === 'dark' ? 'light' : 'dark';
    setStoredTheme(next);
    applyTheme(next);
  });
  // Live-follow the OS theme change, but only while the person hasn't made an explicit choice.
  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (!getStoredTheme()) applyTheme(effectiveTheme());
    });
  }
}

document.addEventListener('DOMContentLoaded', init);
