// Official-rules-style scoring (section 4 of the rules).
//
// - Up to 2 errors = full credit.
// - Each additional error = -100 points, floor at 0 (never below 0, rule 4.d.ii).
// - Timing bonus (Aristocrat only, mirroring the timed first question, rule 3.h/3.f):
//     2 x (600 - seconds), only if solved with <=2 errors within 600s; 0 after that.
//
// "Errors" = Levenshtein edit distance between the user's normalized answer and the
// normalized correct plaintext. This is a practice-site approximation of human grading
// (tolerant of minor spacing/typo differences) rather than the literal ACA rubric.

function scoreAnswer(puzzle, userAnswer, elapsedSeconds) {
  let correct, guess;
  if (puzzle.answerMode === 'full') {
    correct = normalizeFull(puzzle.correctAnswer);
    guess = normalizeFull(userAnswer || '');
  } else {
    correct = lettersOnly(puzzle.correctAnswer);
    guess = lettersOnly(userAnswer || '');
  }
  const errors = levenshtein(guess, correct);
  const examScore = errors <= 2 ? puzzle.points : Math.max(0, puzzle.points - 100 * (errors - 2));

  let timingBonus = 0;
  let timingBonusApplies = false;
  if (puzzle.supportsTimingBonus) {
    timingBonusApplies = true;
    if (errors <= 2 && elapsedSeconds <= 600) {
      timingBonus = Math.max(0, Math.round(2 * (600 - elapsedSeconds)));
    }
  }

  return {
    errors,
    examScore,
    timingBonus,
    timingBonusApplies,
    total: examScore + timingBonus,
    correctAnswer: puzzle.correctAnswer,
    passed: errors <= 2
  };
}
