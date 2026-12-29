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
    lastPlayed: getCookie('lastPlayed')
  };
}

// Call once per puzzle attempt submitted (win or lose — "games played", like the
// session's solvedCount). Updates and persists the streak + lifetime count, returning
// the new state.
function recordGamePlayed() {
  const state = getStreakState();
  const now = new Date();
  const today = localDateString(now);
  const yesterday = localDateString(new Date(now.getTime() - 24 * 60 * 60 * 1000));

  state.lifetimeGames += 1;

  if (state.lastPlayed === today) {
    // already played today — streak already accounted for, don't double count
  } else if (state.lastPlayed === yesterday) {
    state.streak += 1;
  } else {
    state.streak = 1; // first game ever, or a gap of 2+ days broke the streak
  }
  state.lastPlayed = today;

  setCookie('streak', state.streak);
  setCookie('lifetimeGames', state.lifetimeGames);
  setCookie('lastPlayed', state.lastPlayed);
  return state;
}
