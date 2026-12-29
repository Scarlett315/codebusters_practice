// Daily streak + lifetime games-played tracking, persisted via cookies (per request —
// not localStorage), so it survives reloads and (unlike localStorage) is sent back to
// any server this site might later be served from.

const COOKIE_PREFIX = 'cipherdle_';
const COOKIE_MAX_AGE_DAYS = 365;

function setCookie(name, value) {
  const maxAge = COOKIE_MAX_AGE_DAYS * 24 * 60 * 60;
  document.cookie = `${COOKIE_PREFIX}${name}=${encodeURIComponent(value)}; max-age=${maxAge}; path=/; SameSite=Lax`;
}

function getCookie(name) {
  const key = `${COOKIE_PREFIX}${name}=`;
  const parts = document.cookie.split('; ');
  for (const part of parts) {
    if (part.startsWith(key)) return decodeURIComponent(part.slice(key.length));
  }
  return null;
}

// YYYY-MM-DD in the viewer's local timezone (avoids UTC day-boundary surprises).
function localDateString(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getStreakState() {
  const streak = parseInt(getCookie('streak'), 10);
  const lifetimeGames = parseInt(getCookie('lifetimeGames'), 10);
  return {
    streak: Number.isFinite(streak) ? streak : 0,
    lifetimeGames: Number.isFinite(lifetimeGames) ? lifetimeGames : 0,
    // date (YYYY-MM-DD) of the most recent WIN, not just the most recent play —
    // the streak only tracks days with at least one correct solve.
    lastWinDate: getCookie('lastWinDate')
  };
}

// Call once per graded submission (never for a revealed/given-up answer).
// `won` reflects whether that submission passed (<=2 errors, same bar as scoring).
// Lifetime games always increments; the streak only advances on a win.
function recordSubmission(won) {
  const state = getStreakState();
  state.lifetimeGames += 1;

  if (won) {
    const now = new Date();
    const today = localDateString(now);
    const yesterday = localDateString(new Date(now.getTime() - 24 * 60 * 60 * 1000));

    if (state.lastWinDate === today) {
      // already won today — streak already accounted for, don't double count
    } else if (state.lastWinDate === yesterday) {
      state.streak += 1;
    } else {
      state.streak = 1; // first win ever, or a gap of 2+ days broke the streak
    }
    state.lastWinDate = today;
    setCookie('lastWinDate', state.lastWinDate);
  }

  setCookie('streak', state.streak);
  setCookie('lifetimeGames', state.lifetimeGames);
  return state;
}
