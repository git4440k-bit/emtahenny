import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canRevealAnswers,
  computeEffectiveEndAt,
  gradeQuestion,
  parseFlexibleNumber,
} from '../server/grading.ts';

test('parseFlexibleNumber handles English, Arabic-Indic, and decimal separators', () => {
  assert.equal(parseFlexibleNumber('42'), 42);
  assert.equal(parseFlexibleNumber(' -3.14 '), -3.14);
  assert.equal(parseFlexibleNumber('١٢٫٥'), 12.5);
  assert.equal(parseFlexibleNumber('٠٫٠١'), 0.01);
  assert.equal(parseFlexibleNumber('−٥٠'), -50);
  assert.equal(parseFlexibleNumber('abc'), null);
  assert.equal(parseFlexibleNumber(''), null);
});

test('gradeQuestion grades MCQ, True/False, and Numeric with tolerance', () => {
  assert.deepEqual(gradeQuestion({ type: 'mcq', correct_choice_id: 10 }, { selected_choice_id: 10 }, 2), {
    is_correct: true,
    earned_points: 2,
  });
  assert.deepEqual(gradeQuestion({ type: 'mcq', correct_choice_id: 10 }, { selected_choice_id: 11 }, 2), {
    is_correct: false,
    earned_points: 0,
  });

  assert.deepEqual(gradeQuestion({ type: 'true_false', correct_tf: 1 }, { tf_answer: true }, 2), {
    is_correct: true,
    earned_points: 2,
  });
  assert.deepEqual(gradeQuestion({ type: 'true_false', correct_tf: 0 }, { tf_answer: 1 }, 2), {
    is_correct: false,
    earned_points: 0,
  });

  // Numeric float-boundary tolerance check (3.15 - 3.1 = 0.05000000000000027)
  assert.deepEqual(
    gradeQuestion({ type: 'numeric', numeric_answer: 3.1, numeric_tolerance: 0.05 }, { numeric_raw: '3.15' }, 3),
    { is_correct: true, earned_points: 3 }
  );
  assert.deepEqual(
    gradeQuestion({ type: 'numeric', numeric_answer: 4, numeric_tolerance: 0.1 }, { numeric_raw: '٤٫٠٥' }, 3),
    { is_correct: true, earned_points: 3 }
  );
  assert.deepEqual(
    gradeQuestion({ type: 'numeric', numeric_answer: 4, numeric_tolerance: 0.1 }, { numeric_raw: '4.2' }, 3),
    { is_correct: false, earned_points: 0 }
  );
});

test('computeEffectiveEndAt enforces earliest of (started + duration) and closes_at', () => {
  const start = 1_700_000_000_000;
  const thirtyMins = 30 * 60_000;

  // closes_at is after duration -> uses started + duration
  assert.equal(computeEffectiveEndAt(start, 30, start + 60 * 60_000), start + thirtyMins);

  // closes_at is earlier than duration -> caps at closes_at
  const earlyClose = start + 10 * 60_000;
  assert.equal(computeEffectiveEndAt(start, 30, earlyClose), earlyClose);

  // no closes_at -> uses started + duration
  assert.equal(computeEffectiveEndAt(start, 30, null), start + thirtyMins);
});

test('canRevealAnswers respects policy and attempt state', () => {
  const futureClose = 2_000_000_000_000;
  const pastClose = 1_000_000_000_000;
  const now = 1_500_000_000_000;

  assert.equal(canRevealAnswers('after_submit', 'in_progress', pastClose, now), false);
  assert.equal(canRevealAnswers('after_submit', 'submitted', futureClose, now), true);
  assert.equal(canRevealAnswers('after_close', 'submitted', futureClose, now), false);
  assert.equal(canRevealAnswers('after_close', 'submitted', pastClose, now), true);
  assert.equal(canRevealAnswers('never', 'submitted', pastClose, now), false);
});
