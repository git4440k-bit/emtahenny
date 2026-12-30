import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { requireRole } from '../auth.ts';
import { canRevealAnswers, computeEffectiveEndAt, gradeQuestion, type ShowAnswersPolicy } from '../grading.ts';

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function finalizeAttempt(
  db: DatabaseSync,
  attemptId: number,
  isExpired: boolean,
  nowMs = Date.now()
): { status: string; score: number; max_score: number; percentage: number } {
  const attempt = db
    .prepare('SELECT id, status, score, max_score, percentage FROM attempts WHERE id = ?')
    .get(attemptId) as
    | { id: number; status: string; score: number; max_score: number; percentage: number }
    | undefined;

  if (!attempt) {
    throw new Error('Attempt not found');
  }
  if (attempt.status !== 'in_progress') {
    return {
      status: attempt.status,
      score: attempt.score,
      max_score: attempt.max_score,
      percentage: attempt.percentage,
    };
  }

  const items = db
    .prepare(
      `SELECT aq.question_id, aq.points, q.type, q.numeric_answer, q.numeric_tolerance, q.correct_tf,
              (SELECT c.id FROM choices c WHERE c.question_id = q.id AND c.is_correct = 1 LIMIT 1) AS correct_choice_id
       FROM attempt_questions aq
       JOIN questions q ON q.id = aq.question_id
       WHERE aq.attempt_id = ?
       ORDER BY aq.order_index`
    )
    .all(attemptId) as {
    question_id: number;
    points: number;
    type: 'mcq' | 'true_false' | 'numeric';
    numeric_answer: number | null;
    numeric_tolerance: number | null;
    correct_tf: number | null;
    correct_choice_id: number | null;
  }[];

  const getAnswer = db.prepare(
    'SELECT selected_choice_id, tf_answer, numeric_raw, flagged_for_review FROM answers WHERE attempt_id = ? AND question_id = ?'
  );
  const upsertGraded = db.prepare(`
    INSERT INTO answers (attempt_id, question_id, selected_choice_id, tf_answer, numeric_raw, flagged_for_review, is_correct, earned_points, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(attempt_id, question_id) DO UPDATE SET
      is_correct = excluded.is_correct,
      earned_points = excluded.earned_points,
      updated_at = excluded.updated_at
  `);

  let totalScore = 0;
  let maxScore = 0;

  for (const item of items) {
    maxScore += item.points;
    const ans = getAnswer.get(attemptId, item.question_id) as
      | {
          selected_choice_id: number | null;
          tf_answer: number | null;
          numeric_raw: string | null;
          flagged_for_review: number;
        }
      | undefined;

    const graded = gradeQuestion(
      {
        type: item.type,
        correct_choice_id: item.correct_choice_id,
        correct_tf: item.correct_tf,
        numeric_answer: item.numeric_answer,
        numeric_tolerance: item.numeric_tolerance,
      },
      ans,
      item.points
    );

    totalScore += graded.earned_points;

    upsertGraded.run(
      attemptId,
      item.question_id,
      ans?.selected_choice_id ?? null,
      ans?.tf_answer ?? null,
      ans?.numeric_raw ?? null,
      ans?.flagged_for_review ?? 0,
      graded.is_correct ? 1 : 0,
      graded.earned_points,
      nowMs
    );
  }

  const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 1000) / 10 : 0;
  const finalStatus = isExpired ? 'expired' : 'submitted';

  db.prepare(
    'UPDATE attempts SET status = ?, submitted_at = ?, score = ?, max_score = ?, percentage = ? WHERE id = ?'
  ).run(finalStatus, nowMs, totalScore, maxScore, percentage, attemptId);

  return { status: finalStatus, score: totalScore, max_score: maxScore, percentage };
}

export function createStudentRouter(db: DatabaseSync): Router {
  const router = Router();
  router.use(requireRole('student'));

  router.get('/dashboard', (req, res) => {
    const studentId = req.user!.id;
    const now = Date.now();

    // Auto-finalize any stale expired attempts belonging to this student
    const expiredInProgress = db
      .prepare("SELECT id FROM attempts WHERE student_id = ? AND status = 'in_progress' AND effective_end_at <= ?")
      .all(studentId, now) as { id: number }[];
    for (const row of expiredInProgress) {
      finalizeAttempt(db, row.id, true, now);
    }

    const subjects = db
      .prepare(
        `SELECT s.*,
                CASE WHEN en.student_id IS NOT NULL THEN 1 ELSE 0 END AS is_enrolled,
                (SELECT COUNT(*) FROM exams e WHERE e.subject_id = s.id AND e.is_published = 1) AS exam_count,
                (SELECT GROUP_CONCAT(u.name, '، ')
                 FROM subject_teacher st
                 JOIN users u ON u.id = st.teacher_id
                 WHERE st.subject_id = s.id) AS teacher_names
         FROM subjects s
         LEFT JOIN enrollments en ON en.subject_id = s.id AND en.student_id = ?
         ORDER BY is_enrolled DESC, s.id ASC`
      )
      .all(studentId);

    const exams = db
      .prepare(
        `SELECT e.id, e.subject_id, e.title, e.description, e.lang, e.mode, e.duration_minutes, e.max_attempts,
                e.opens_at, e.closes_at, e.show_answers_policy,
                s.name_ar AS subject_name_ar, s.name_en AS subject_name_en,
                u.name AS teacher_name,
                (SELECT COUNT(*) FROM exam_question eq WHERE eq.exam_id = e.id) AS question_count,
                (SELECT COUNT(*) FROM attempts a WHERE a.exam_id = e.id AND a.student_id = ?) AS attempts_used,
                (SELECT MAX(a.percentage) FROM attempts a WHERE a.exam_id = e.id AND a.student_id = ? AND a.status != 'in_progress') AS best_percentage,
                (SELECT a.id FROM attempts a WHERE a.exam_id = e.id AND a.student_id = ? AND a.status = 'in_progress' LIMIT 1) AS active_attempt_id
         FROM exams e
         JOIN enrollments en ON en.subject_id = e.subject_id AND en.student_id = ?
         JOIN subjects s ON s.id = e.subject_id
         JOIN users u ON u.id = e.teacher_id
         WHERE e.is_published = 1
         ORDER BY e.id DESC`
      )
      .all(studentId, studentId, studentId, studentId);

    const lessonProgress = db
      .prepare(
        `SELECT l.id AS lesson_id, l.subject_id, l.title_ar, l.title_en,
                s.name_ar AS subject_name_ar, s.name_en AS subject_name_en,
                COUNT(ans.id) AS answered_count,
                SUM(ans.is_correct) AS correct_count,
                ROUND(100.0 * SUM(ans.is_correct) / COUNT(ans.id), 1) AS mastery_percentage
         FROM answers ans
         JOIN attempts a ON a.id = ans.attempt_id
         JOIN questions q ON q.id = ans.question_id
         JOIN lessons l ON l.id = q.lesson_id
         JOIN subjects s ON s.id = l.subject_id
         JOIN enrollments en ON en.subject_id = s.id AND en.student_id = ?
         WHERE a.student_id = ? AND a.status != 'in_progress'
         GROUP BY l.id
         ORDER BY mastery_percentage ASC, answered_count DESC`
      )
      .all(studentId, studentId);

    const recentAttempts = db
      .prepare(
        `SELECT a.id, a.exam_id, a.attempt_number, a.status, a.score, a.max_score, a.percentage, a.submitted_at,
                e.title AS exam_title, e.lang AS exam_lang,
                s.name_ar AS subject_name_ar, s.name_en AS subject_name_en
         FROM attempts a
         JOIN exams e ON e.id = a.exam_id
         JOIN subjects s ON s.id = e.subject_id
         WHERE a.student_id = ? AND a.status != 'in_progress'
         ORDER BY a.submitted_at DESC
         LIMIT 12`
      )
      .all(studentId);

    res.json({
      subjects,
      exams,
      lesson_progress: lessonProgress,
      recent_attempts: recentAttempts,
      server_now: now,
    });
  });

  router.post('/enrollments', (req, res) => {
    const studentId = req.user!.id;
    const subjectId = Number(req.body?.subject_id);
    const subject = db.prepare('SELECT id FROM subjects WHERE id = ?').get(subjectId);
    if (!subject) {
      res.status(404).json({ error: 'Subject not found' });
      return;
    }
    db.prepare('INSERT OR IGNORE INTO enrollments (student_id, subject_id, enrolled_at) VALUES (?, ?, ?)').run(
      studentId,
      subjectId,
      Date.now()
    );
    res.status(201).json({ ok: true });
  });

  router.delete('/enrollments/:subjectId', (req, res) => {
    const studentId = req.user!.id;
    const subjectId = Number(req.params.subjectId);
    db.prepare('DELETE FROM enrollments WHERE student_id = ? AND subject_id = ?').run(studentId, subjectId);
    res.json({ ok: true });
  });

  router.post('/custom-exams/start', (req, res) => {
    const studentId = req.user!.id;
    const now = Date.now();
    const scope = req.body?.scope;
    const subjectId = Number(req.body?.subject_id);
    const lessonId = Number(req.body?.lesson_id);
    const rawLessonIds = req.body?.lesson_ids;
    const lessonIds: number[] = Array.isArray(rawLessonIds)
      ? (rawLessonIds as unknown[]).map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)
      : [];
    const difficulty = req.body?.difficulty;
    const count = Math.floor(Number(req.body?.count));
    const duration = Math.floor(Number(req.body?.duration_minutes));
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';

    if (!['subject', 'lesson'].includes(scope)) {
      res.status(400).json({ error: 'Invalid scope', message_ar: 'نوع الامتحان غير صحيح' });
      return;
    }
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      res.status(400).json({ error: 'Invalid subject', message_ar: 'المادة غير صحيحة' });
      return;
    }
    if (!['easy', 'medium', 'hard', 'mixed'].includes(difficulty)) {
      res.status(400).json({ error: 'Invalid difficulty', message_ar: 'مستوى الصعوبة غير صحيح' });
      return;
    }
    if (!Number.isInteger(count) || count < 1 || count > 50) {
      res.status(400).json({ error: 'Invalid count', message_ar: 'عدد الأسئلة يجب أن يكون بين 1 و50' });
      return;
    }
    if (!Number.isInteger(duration) || duration < 5 || duration > 180) {
      res.status(400).json({ error: 'Invalid duration', message_ar: 'الوقت يجب أن يكون بين 5 و180 دقيقة' });
      return;
    }

    const subject = db.prepare('SELECT id, name_ar, name_en FROM subjects WHERE id = ?').get(subjectId) as
      | { id: number; name_ar: string; name_en: string }
      | undefined;
    if (!subject) {
      res.status(404).json({ error: 'Subject not found', message_ar: 'المادة غير موجودة' });
      return;
    }
    const enrolled = db
      .prepare('SELECT 1 FROM enrollments WHERE student_id = ? AND subject_id = ?')
      .get(studentId, subjectId);
    if (!enrolled) {
      res.status(403).json({ error: 'Not enrolled', message_ar: 'يجب الاشتراك في المادة أولاً' });
      return;
    }

    let selectedLessonIds: number[];
    let fixedLesson: { id: number; title_ar: string; title_en: string } | undefined;
    if (scope === 'lesson') {
      if (!Number.isInteger(lessonId) || lessonId <= 0) {
        res.status(400).json({ error: 'Invalid lesson', message_ar: 'الدرس غير صحيح' });
        return;
      }
      fixedLesson = db
        .prepare('SELECT id, title_ar, title_en FROM lessons WHERE id = ? AND subject_id = ?')
        .get(lessonId, subjectId) as { id: number; title_ar: string; title_en: string } | undefined;
      if (!fixedLesson) {
        res.status(404).json({ error: 'Lesson not found', message_ar: 'الدرس غير موجود في هذه المادة' });
        return;
      }
      selectedLessonIds = [lessonId];
    } else {
      selectedLessonIds = [...new Set(lessonIds)];
      if (selectedLessonIds.length === 0) {
        res.status(400).json({ error: 'No lessons selected', message_ar: 'اختر درساً واحداً على الأقل' });
        return;
      }
      const placeholders = selectedLessonIds.map(() => '?').join(',');
      const validLessons = db
        .prepare(`SELECT id FROM lessons WHERE subject_id = ? AND id IN (${placeholders})`)
        .all(subjectId, ...selectedLessonIds) as { id: number }[];
      if (validLessons.length !== selectedLessonIds.length) {
        res.status(400).json({ error: 'Invalid lesson selection', message_ar: 'واحد أو أكثر من الدروس غير موجود في هذه المادة' });
        return;
      }
    }

    const lessonPlaceholders = selectedLessonIds.map(() => '?').join(',');
    const difficultyClause = difficulty === 'mixed' ? '' : ' AND q.difficulty = ?';
    const questionParams: (number | string)[] = [subjectId, ...selectedLessonIds];
    if (difficulty !== 'mixed') questionParams.push(difficulty);
    const availableQuestions = db
      .prepare(
        `SELECT q.id FROM questions q
         WHERE q.subject_id = ? AND q.lesson_id IN (${lessonPlaceholders}) AND q.status = 'approved'${difficultyClause}`
      )
      .all(...questionParams) as { id: number }[];

    if (availableQuestions.length < count) {
      res.status(400).json({
        error: 'Not enough questions',
        message_ar: `يتوفر ${availableQuestions.length} سؤالاً فقط بهذه الخيارات. قلل عدد الأسئلة أو غيّر الصعوبة/الدروس.`,
      });
      return;
    }

    const selectedQuestions = shuffleArray(availableQuestions).slice(0, count);
    const teacher = db.prepare(
      `SELECT id FROM users WHERE role = 'admin'
       UNION
       SELECT u.id FROM subject_teacher st JOIN users u ON u.id = st.teacher_id WHERE st.subject_id = ?
       ORDER BY id ASC LIMIT 1`
    ).get(subjectId) as { id: number } | undefined;
    if (!teacher) {
      res.status(500).json({ error: 'No exam owner', message_ar: 'تعذر إنشاء الامتحان لأن لا يوجد مسؤول للمنصة' });
      return;
    }

    const title = scope === 'lesson'
      ? (lang === 'ar' ? `امتحان درس: ${fixedLesson!.title_ar}` : `Lesson exam: ${fixedLesson!.title_en}`)
      : (lang === 'ar' ? `امتحان مخصص لمادة ${subject.name_ar}` : `Custom exam: ${subject.name_en}`);
    const description = lang === 'ar'
      ? `امتحان مولد تلقائياً من ${selectedLessonIds.length} درس، ${count} سؤال، مستوى ${difficulty === 'mixed' ? 'مختلط' : difficulty}، ${duration} دقيقة`
      : `Automatically generated from ${selectedLessonIds.length} lesson(s), ${count} question(s), ${difficulty} difficulty, ${duration} minutes`;

    const examId = Number(
      db.prepare(`
        INSERT INTO exams (
          subject_id, teacher_id, title, description, lang, mode, duration_minutes,
          max_attempts, opens_at, closes_at, show_answers_policy, shuffle_questions,
          is_published, created_at
        ) VALUES (?, ?, ?, ?, ?, 'random', ?, 1, NULL, NULL, 'after_submit', 1, 0, ?)
      `).run(subjectId, teacher.id, title, description, lang, duration, now).lastInsertRowid
    );

    const insertExamQuestion = db.prepare(
      'INSERT INTO exam_question (exam_id, question_id, order_index, points) VALUES (?, ?, ?, 1)'
    );
    selectedQuestions.forEach((question, index) => insertExamQuestion.run(examId, question.id, index + 1));

    const effectiveEndAt = now + duration * 60 * 1000;
    const attemptId = Number(
      db.prepare(
        "INSERT INTO attempts (exam_id, student_id, attempt_number, status, started_at, effective_end_at) VALUES (?, ?, 1, 'in_progress', ?, ?)"
      ).run(examId, studentId, now, effectiveEndAt).lastInsertRowid
    );
    const getChoiceIds = db.prepare('SELECT id FROM choices WHERE question_id = ? ORDER BY order_index');
    const insertAttemptQuestion = db.prepare(
      'INSERT INTO attempt_questions (attempt_id, question_id, order_index, choice_order_json, points) VALUES (?, ?, ?, ?, 1)'
    );
    selectedQuestions.forEach((question, index) => {
      const choices = getChoiceIds.all(question.id) as { id: number }[];
      const choiceIds = shuffleArray(choices.map((choice) => choice.id));
      insertAttemptQuestion.run(attemptId, question.id, index + 1, JSON.stringify(choiceIds));
    });

    res.status(201).json({ attempt_id: attemptId });
  });

  router.post('/exams/:examId/start', (req, res) => {
    const studentId = req.user!.id;
    const examId = Number(req.params.examId);
    const now = Date.now();

    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId) as
      | {
          id: number;
          subject_id: number;
          duration_minutes: number;
          max_attempts: number;
          opens_at: number | null;
          closes_at: number | null;
          shuffle_questions: number;
          is_published: number;
        }
      | undefined;

    if (!exam || exam.is_published !== 1) {
      res.status(404).json({ error: 'Exam not found', message_ar: 'الامتحان غير متاح حالياً' });
      return;
    }

    const enrolled = db
      .prepare('SELECT 1 FROM enrollments WHERE student_id = ? AND subject_id = ?')
      .get(studentId, exam.subject_id);
    if (!enrolled) {
      res.status(403).json({ error: 'Not enrolled', message_ar: 'يجب الاشتراك في المادة أولاً لحل امتحاناتها' });
      return;
    }

    if (exam.opens_at !== null && now < exam.opens_at) {
      res.status(403).json({ error: 'Not open yet', message_ar: 'لم يبدأ موعد فتح هذا الامتحان بعد' });
      return;
    }
    if (exam.closes_at !== null && now >= exam.closes_at) {
      res.status(403).json({ error: 'Exam closed', message_ar: 'انتهى موعد هذا الامتحان' });
      return;
    }

    // Check active attempt
    const active = db
      .prepare("SELECT id, effective_end_at FROM attempts WHERE exam_id = ? AND student_id = ? AND status = 'in_progress'")
      .get(examId, studentId) as { id: number; effective_end_at: number } | undefined;

    if (active) {
      if (now < active.effective_end_at) {
        res.json({ attempt_id: active.id, resumed: true });
        return;
      }
      finalizeAttempt(db, active.id, true, now);
    }

    const countRow = db
      .prepare('SELECT COUNT(*) as cnt FROM attempts WHERE exam_id = ? AND student_id = ?')
      .get(examId, studentId) as { cnt: number };
    if (countRow.cnt >= exam.max_attempts) {
      res.status(403).json({ error: 'Max attempts reached', message_ar: 'استنفدت الحد الأقصى لمحاولات هذا الامتحان' });
      return;
    }

    const examQuestions = db
      .prepare('SELECT question_id, points FROM exam_question WHERE exam_id = ? ORDER BY order_index')
      .all(examId) as { question_id: number; points: number }[];
    if (examQuestions.length === 0) {
      res.status(400).json({ error: 'Exam has no questions', message_ar: 'لا توجد أسئلة مضافة في هذا الامتحان' });
      return;
    }

    const orderedQuestions = exam.shuffle_questions === 1 ? shuffleArray(examQuestions) : examQuestions;
    const effectiveEndAt = computeEffectiveEndAt(now, exam.duration_minutes, exam.closes_at);
    const attemptNumber = countRow.cnt + 1;

    const attemptId = Number(
      db
        .prepare(
          "INSERT INTO attempts (exam_id, student_id, attempt_number, status, started_at, effective_end_at) VALUES (?, ?, ?, 'in_progress', ?, ?)"
        )
        .run(examId, studentId, attemptNumber, now, effectiveEndAt).lastInsertRowid
    );

    const getChoiceIds = db.prepare('SELECT id FROM choices WHERE question_id = ? ORDER BY order_index');
    const insAQ = db.prepare(
      'INSERT INTO attempt_questions (attempt_id, question_id, order_index, choice_order_json, points) VALUES (?, ?, ?, ?, ?)'
    );

    orderedQuestions.forEach((eq, idx) => {
      const choices = getChoiceIds.all(eq.question_id) as { id: number }[];
      const cIds = choices.map((c) => c.id);
      const frozenChoiceIds = exam.shuffle_questions === 1 ? shuffleArray(cIds) : cIds;
      insAQ.run(attemptId, eq.question_id, idx + 1, JSON.stringify(frozenChoiceIds), eq.points);
    });

    res.status(201).json({ attempt_id: attemptId, resumed: false });
  });

  router.get('/attempts/:attemptId', (req, res) => {
    const studentId = req.user!.id;
    const attemptId = Number(req.params.attemptId);
    const now = Date.now();

    const attempt = db
      .prepare(
        `SELECT a.*, e.title AS exam_title, e.lang AS exam_lang, e.duration_minutes,
                s.name_ar AS subject_name_ar, s.name_en AS subject_name_en
         FROM attempts a
         JOIN exams e ON e.id = a.exam_id
         JOIN subjects s ON s.id = e.subject_id
         WHERE a.id = ?`
      )
      .get(attemptId) as
      | {
          id: number;
          exam_id: number;
          student_id: number;
          attempt_number: number;
          status: string;
          started_at: number;
          effective_end_at: number;
          score: number;
          max_score: number;
          percentage: number;
          exam_title: string;
          exam_lang: 'ar' | 'en';
          duration_minutes: number;
          subject_name_ar: string;
          subject_name_en: string;
        }
      | undefined;

    if (!attempt) {
      res.status(404).json({ error: 'Attempt not found' });
      return;
    }
    if (attempt.student_id !== studentId) {
      res.status(403).json({ error: 'Forbidden', message_ar: 'غير مصرح لك بالوصول لهذه المحاولة' });
      return;
    }

    if (attempt.status === 'in_progress' && now >= attempt.effective_end_at) {
      const finalized = finalizeAttempt(db, attemptId, true, now);
      res.json({ finished: true, attempt: { ...attempt, ...finalized } });
      return;
    }

    if (attempt.status !== 'in_progress') {
      res.json({ finished: true, attempt });
      return;
    }

    // NEVER return is_correct, correct_tf, numeric_answer, or explanation while in_progress!
    const rows = db
      .prepare(
        `SELECT aq.question_id, aq.order_index, aq.choice_order_json, aq.points,
                q.type, q.difficulty, q.lang, q.body,
                l.title_ar AS lesson_title_ar, l.title_en AS lesson_title_en
         FROM attempt_questions aq
         JOIN questions q ON q.id = aq.question_id
         JOIN lessons l ON l.id = q.lesson_id
         WHERE aq.attempt_id = ?
         ORDER BY aq.order_index ASC`
      )
      .all(attemptId) as {
      question_id: number;
      order_index: number;
      choice_order_json: string;
      points: number;
      type: 'mcq' | 'true_false' | 'numeric';
      difficulty: 'easy' | 'medium' | 'hard';
      lang: 'ar' | 'en';
      body: string;
      lesson_title_ar: string;
      lesson_title_en: string;
    }[];

    const getChoicesForQ = db.prepare('SELECT id, label FROM choices WHERE question_id = ?');
    const getSavedAns = db.prepare(
      'SELECT selected_choice_id, tf_answer, numeric_raw, flagged_for_review FROM answers WHERE attempt_id = ? AND question_id = ?'
    );

    const questions = rows.map((r) => {
      let choices: { id: number; label: string }[] = [];
      if (r.type === 'mcq') {
        const rawChoices = getChoicesForQ.all(r.question_id) as { id: number; label: string }[];
        const byId = new Map(rawChoices.map((c) => [c.id, c]));
        const order = JSON.parse(r.choice_order_json) as number[];
        choices = order.map((cid) => byId.get(cid)).filter((c): c is { id: number; label: string } => Boolean(c));
      }
      const saved = getSavedAns.get(attemptId, r.question_id) as
        | {
            selected_choice_id: number | null;
            tf_answer: number | null;
            numeric_raw: string | null;
            flagged_for_review: number;
          }
        | undefined;

      return {
        question_id: r.question_id,
        order_index: r.order_index,
        points: r.points,
        type: r.type,
        difficulty: r.difficulty,
        lang: r.lang,
        body: r.body,
        lesson_title_ar: r.lesson_title_ar,
        lesson_title_en: r.lesson_title_en,
        choices,
        saved_answer: saved ?? {
          selected_choice_id: null,
          tf_answer: null,
          numeric_raw: null,
          flagged_for_review: 0,
        },
      };
    });

    res.json({
      finished: false,
      server_now: now,
      attempt: {
        id: attempt.id,
        exam_id: attempt.exam_id,
        attempt_number: attempt.attempt_number,
        started_at: attempt.started_at,
        effective_end_at: attempt.effective_end_at,
        exam_title: attempt.exam_title,
        exam_lang: attempt.exam_lang,
        subject_name_ar: attempt.subject_name_ar,
        subject_name_en: attempt.subject_name_en,
      },
      questions,
    });
  });

  router.put('/attempts/:attemptId/answer', (req, res) => {
    const studentId = req.user!.id;
    const attemptId = Number(req.params.attemptId);
    const questionId = Number(req.body?.question_id);
    const now = Date.now();

    const attempt = db.prepare('SELECT id, student_id, status, effective_end_at FROM attempts WHERE id = ?').get(attemptId) as
      | { id: number; student_id: number; status: string; effective_end_at: number }
      | undefined;

    if (!attempt) {
      res.status(404).json({ error: 'Attempt not found' });
      return;
    }
    if (attempt.student_id !== studentId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    if (attempt.status !== 'in_progress') {
      res.status(409).json({ error: 'Attempt already submitted' });
      return;
    }
    // 5-second tolerance for client-server transmission at deadline
    if (now > attempt.effective_end_at + 5000) {
      const finalized = finalizeAttempt(db, attemptId, true, now);
      res.status(409).json({ error: 'Attempt expired', expired: true, ...finalized });
      return;
    }

    const inAttempt = db
      .prepare('SELECT 1 FROM attempt_questions WHERE attempt_id = ? AND question_id = ?')
      .get(attemptId, questionId);
    if (!inAttempt) {
      res.status(400).json({ error: 'Question does not belong to this attempt' });
      return;
    }

    const selectedChoiceId =
      req.body?.selected_choice_id !== null && req.body?.selected_choice_id !== undefined
        ? Number(req.body.selected_choice_id)
        : null;
    const tfAnswer =
      req.body?.tf_answer === true || req.body?.tf_answer === 1
        ? 1
        : req.body?.tf_answer === false || req.body?.tf_answer === 0
          ? 0
          : null;
    const numericRaw =
      req.body?.numeric_raw !== null && req.body?.numeric_raw !== undefined ? String(req.body.numeric_raw) : null;
    const flagged = req.body?.flagged_for_review ? 1 : 0;

    db.prepare(
      `INSERT INTO answers (attempt_id, question_id, selected_choice_id, tf_answer, numeric_raw, flagged_for_review, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(attempt_id, question_id) DO UPDATE SET
         selected_choice_id = excluded.selected_choice_id,
         tf_answer = excluded.tf_answer,
         numeric_raw = excluded.numeric_raw,
         flagged_for_review = excluded.flagged_for_review,
         updated_at = excluded.updated_at`
    ).run(attemptId, questionId, selectedChoiceId, tfAnswer, numericRaw, flagged, now);

    res.json({ ok: true, saved_at: now });
  });

  router.post('/attempts/:attemptId/submit', (req, res) => {
    const studentId = req.user!.id;
    const attemptId = Number(req.params.attemptId);
    const now = Date.now();

    const attempt = db.prepare('SELECT id, student_id, status, effective_end_at FROM attempts WHERE id = ?').get(attemptId) as
      | { id: number; student_id: number; status: string; effective_end_at: number }
      | undefined;

    if (!attempt) {
      res.status(404).json({ error: 'Attempt not found' });
      return;
    }
    if (attempt.student_id !== studentId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const result = finalizeAttempt(db, attemptId, now > attempt.effective_end_at + 5000, now);
    res.json({ attempt_id: attemptId, ...result });
  });

  router.get('/attempts/:attemptId/result', (req, res) => {
    const studentId = req.user!.id;
    const attemptId = Number(req.params.attemptId);
    const now = Date.now();

    const row = db
      .prepare(
        `SELECT a.*, e.title AS exam_title, e.lang AS exam_lang, e.closes_at, e.show_answers_policy,
                s.name_ar AS subject_name_ar, s.name_en AS subject_name_en
         FROM attempts a
         JOIN exams e ON e.id = a.exam_id
         JOIN subjects s ON s.id = e.subject_id
         WHERE a.id = ?`
      )
      .get(attemptId) as
      | {
          id: number;
          exam_id: number;
          student_id: number;
          attempt_number: number;
          status: string;
          started_at: number;
          effective_end_at: number;
          submitted_at: number | null;
          score: number;
          max_score: number;
          percentage: number;
          exam_title: string;
          exam_lang: 'ar' | 'en';
          closes_at: number | null;
          show_answers_policy: ShowAnswersPolicy;
          subject_name_ar: string;
          subject_name_en: string;
        }
      | undefined;

    if (!row) {
      res.status(404).json({ error: 'Attempt not found' });
      return;
    }
    if (row.student_id !== studentId) {
      res.status(403).json({ error: 'Forbidden', message_ar: 'غير مصرح لك بعرض نتيجة طالب آخر' });
      return;
    }

    if (row.status === 'in_progress') {
      if (now >= row.effective_end_at) {
        const finalized = finalizeAttempt(db, attemptId, true, now);
        row.status = finalized.status;
        row.score = finalized.score;
        row.max_score = finalized.max_score;
        row.percentage = finalized.percentage;
      } else {
        res.status(400).json({ error: 'Attempt still in progress' });
        return;
      }
    }

    const bestRow = db
      .prepare("SELECT MAX(percentage) AS best_pct FROM attempts WHERE exam_id = ? AND student_id = ? AND status != 'in_progress'")
      .get(row.exam_id, studentId) as { best_pct: number | null };

    const revealed = canRevealAnswers(row.show_answers_policy, row.status, row.closes_at, now);

    const lessonBreakdown = db
      .prepare(
        `SELECT l.id AS lesson_id, l.title_ar, l.title_en,
                COUNT(aq.id) AS total_questions,
                SUM(CASE WHEN ans.is_correct = 1 THEN 1 ELSE 0 END) AS correct_count,
                SUM(aq.points) AS total_points,
                SUM(COALESCE(ans.earned_points, 0)) AS earned_points
         FROM attempt_questions aq
         JOIN questions q ON q.id = aq.question_id
         JOIN lessons l ON l.id = q.lesson_id
         LEFT JOIN answers ans ON ans.attempt_id = aq.attempt_id AND ans.question_id = aq.question_id
         WHERE aq.attempt_id = ?
         GROUP BY l.id`
      )
      .all(attemptId);

    const rawItems = db
      .prepare(
        `SELECT aq.question_id, aq.order_index, aq.choice_order_json, aq.points,
                q.type, q.difficulty, q.lang, q.body, q.explanation, q.numeric_answer, q.numeric_tolerance, q.correct_tf,
                l.title_ar AS lesson_title_ar, l.title_en AS lesson_title_en,
                ans.selected_choice_id, ans.tf_answer, ans.numeric_raw, ans.is_correct, ans.earned_points
         FROM attempt_questions aq
         JOIN questions q ON q.id = aq.question_id
         JOIN lessons l ON l.id = q.lesson_id
         LEFT JOIN answers ans ON ans.attempt_id = aq.attempt_id AND ans.question_id = aq.question_id
         WHERE aq.attempt_id = ?
         ORDER BY aq.order_index ASC`
      )
      .all(attemptId) as {
      question_id: number;
      order_index: number;
      choice_order_json: string;
      points: number;
      type: 'mcq' | 'true_false' | 'numeric';
      difficulty: string;
      lang: 'ar' | 'en';
      body: string;
      explanation: string;
      numeric_answer: number | null;
      numeric_tolerance: number | null;
      correct_tf: number | null;
      lesson_title_ar: string;
      lesson_title_en: string;
      selected_choice_id: number | null;
      tf_answer: number | null;
      numeric_raw: string | null;
      is_correct: number | null;
      earned_points: number | null;
    }[];

    const getChoicesForQ = db.prepare('SELECT id, label, is_correct FROM choices WHERE question_id = ?');

    const items = rawItems.map((it) => {
      let choices: { id: number; label: string; is_correct?: number }[] = [];
      if (it.type === 'mcq') {
        const rawC = getChoicesForQ.all(it.question_id) as { id: number; label: string; is_correct: number }[];
        const byId = new Map(rawC.map((c) => [c.id, c]));
        const order = JSON.parse(it.choice_order_json) as number[];
        choices = order
          .map((cid) => byId.get(cid))
          .filter((c): c is { id: number; label: string; is_correct: number } => Boolean(c))
          .map((c) => (revealed ? c : { id: c.id, label: c.label }));
      }

      return {
        question_id: it.question_id,
        order_index: it.order_index,
        points: it.points,
        type: it.type,
        difficulty: it.difficulty,
        lang: it.lang,
        body: it.body,
        lesson_title_ar: it.lesson_title_ar,
        lesson_title_en: it.lesson_title_en,
        selected_choice_id: it.selected_choice_id,
        tf_answer: it.tf_answer,
        numeric_raw: it.numeric_raw,
        is_correct: Boolean(it.is_correct),
        earned_points: it.earned_points ?? 0,
        choices,
        // Strictly omit solutions if policy does not reveal yet
        explanation: revealed ? it.explanation : null,
        correct_tf: revealed ? it.correct_tf : null,
        numeric_answer: revealed ? it.numeric_answer : null,
        numeric_tolerance: revealed ? it.numeric_tolerance : null,
      };
    });

    res.json({
      attempt: {
        id: row.id,
        exam_id: row.exam_id,
        attempt_number: row.attempt_number,
        status: row.status,
        started_at: row.started_at,
        submitted_at: row.submitted_at,
        score: row.score,
        max_score: row.max_score,
        percentage: row.percentage,
        best_percentage: bestRow.best_pct ?? row.percentage,
        exam_title: row.exam_title,
        exam_lang: row.exam_lang,
        subject_name_ar: row.subject_name_ar,
        subject_name_en: row.subject_name_en,
        show_answers_policy: row.show_answers_policy,
        closes_at: row.closes_at,
      },
      answers_revealed: revealed,
      lesson_breakdown: lessonBreakdown,
      items,
    });
  });

  return router;
}
