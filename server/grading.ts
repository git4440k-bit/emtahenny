export type QuestionType = 'mcq' | 'true_false' | 'numeric';
export type ShowAnswersPolicy = 'after_submit' | 'after_close' | 'never';

export interface GradeableQuestion {
  type: QuestionType;
  correct_choice_id?: number | null;
  correct_tf?: number | boolean | null;
  numeric_answer?: number | null;
  numeric_tolerance?: number | null;
}

export interface SubmittedAnswerInput {
  selected_choice_id?: number | null;
  tf_answer?: boolean | number | null;
  numeric_raw?: string | null;
}

/**
 * Normalizes Arabic-Indic (٠-٩), Eastern Arabic (۰-۹), Arabic decimal marks (٫, ،),
 * and Unicode minus signs into standard ASCII numeric format.
 */
export function normalizeArabicNumerals(input: string): string {
  let out = '';
  for (const ch of input.trim()) {
    const code = ch.charCodeAt(0);
    if (code >= 0x0660 && code <= 0x0669) {
      out += String(code - 0x0660);
    } else if (code >= 0x06f0 && code <= 0x06f9) {
      out += String(code - 0x06f0);
    } else if (ch === '٫' || ch === '،' || ch === ',') {
      out += '.';
    } else if (ch === '−' || ch === '–') {
      out += '-';
    } else if (ch === ' ' || ch === '_') {
      continue;
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * Parses an English or Arabic-Indic numeric string into a finite number, or null if invalid.
 */
export function parseFlexibleNumber(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw !== 'string') return null;
  const normalized = normalizeArabicNumerals(raw);
  if (!normalized || !/^[+-]?(\d+\.?\d*|\.\d+)$/.test(normalized)) {
    return null;
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

/**
 * Computes the strict server-side attempt deadline: earliest of (started_at + duration) and exam closes_at.
 */
export function computeEffectiveEndAt(
  startedAtMs: number,
  durationMinutes: number,
  closesAtMs: number | null
): number {
  const byDuration = startedAtMs + Math.max(1, durationMinutes) * 60_000;
  if (closesAtMs !== null && Number.isFinite(closesAtMs)) {
    return Math.min(byDuration, closesAtMs);
  }
  return byDuration;
}

/**
 * Determines whether correct answers and explanations may be revealed for an attempt.
 */
export function canRevealAnswers(
  policy: ShowAnswersPolicy,
  attemptStatus: string,
  closesAtMs: number | null,
  nowMs: number
): boolean {
  if (attemptStatus === 'in_progress') return false;
  if (policy === 'never') return false;
  if (policy === 'after_submit') return true;
  if (policy === 'after_close') {
    return closesAtMs === null || nowMs >= closesAtMs;
  }
  return false;
}

/**
 * Grades a single student answer against a question definition.
 */
export function gradeQuestion(
  question: GradeableQuestion,
  answer: SubmittedAnswerInput | null | undefined,
  points: number
): { is_correct: boolean; earned_points: number } {
  if (!answer) {
    return { is_correct: false, earned_points: 0 };
  }

  if (question.type === 'mcq') {
    const isCorrect =
      answer.selected_choice_id !== null &&
      answer.selected_choice_id !== undefined &&
      question.correct_choice_id !== null &&
      question.correct_choice_id !== undefined &&
      Number(answer.selected_choice_id) === Number(question.correct_choice_id);
    return { is_correct: isCorrect, earned_points: isCorrect ? points : 0 };
  }

  if (question.type === 'true_false') {
    if (answer.tf_answer === null || answer.tf_answer === undefined) {
      return { is_correct: false, earned_points: 0 };
    }
    const studentBool = Boolean(Number(answer.tf_answer) === 1 || answer.tf_answer === true);
    const expectedBool = Boolean(Number(question.correct_tf) === 1 || question.correct_tf === true);
    const isCorrect = studentBool === expectedBool;
    return { is_correct: isCorrect, earned_points: isCorrect ? points : 0 };
  }

  if (question.type === 'numeric') {
    const parsed = parseFlexibleNumber(answer.numeric_raw);
    if (parsed === null || question.numeric_answer === null || question.numeric_answer === undefined) {
      return { is_correct: false, earned_points: 0 };
    }
    const tolerance = Math.max(0, Number(question.numeric_tolerance ?? 0));
    const isCorrect = Math.abs(parsed - Number(question.numeric_answer)) <= tolerance + 1e-9;
    return { is_correct: isCorrect, earned_points: isCorrect ? points : 0 };
  }

  return { is_correct: false, earned_points: 0 };
}
