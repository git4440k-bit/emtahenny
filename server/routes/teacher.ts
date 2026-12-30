import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { requireRole } from '../auth.ts';

function isTeacherAssigned(db: DatabaseSync, teacherId: number, subjectId: number): boolean {
  const row = db
    .prepare('SELECT 1 FROM subject_teacher WHERE subject_id = ? AND teacher_id = ?')
    .get(subjectId, teacherId);
  return Boolean(row);
}

export function createTeacherRouter(db: DatabaseSync): Router {
  const router = Router();
  router.use(requireRole('teacher'));

  router.get('/workspace', (req, res) => {
    const teacherId = req.user!.id;

    const subjects = db
      .prepare(
        `SELECT s.*
         FROM subjects s
         JOIN subject_teacher st ON st.subject_id = s.id
         WHERE st.teacher_id = ?
         ORDER BY s.id ASC`
      )
      .all(teacherId);

    const lessons = db
      .prepare(
        `SELECT l.*, s.name_ar AS subject_name_ar, s.name_en AS subject_name_en
         FROM lessons l
         JOIN subjects s ON s.id = l.subject_id
         WHERE s.id IN (SELECT subject_id FROM subject_teacher WHERE teacher_id = ?)
         ORDER BY l.subject_id ASC, l.order_index ASC, l.id ASC`
      )
      .all(teacherId);

    const questions = db
      .prepare(
        `SELECT q.*, l.title_ar AS lesson_title_ar, l.title_en AS lesson_title_en,
                s.name_ar AS subject_name_ar, s.name_en AS subject_name_en
         FROM questions q
         JOIN lessons l ON l.id = q.lesson_id
         JOIN subjects s ON s.id = q.subject_id
         WHERE q.teacher_id = ?
         ORDER BY q.id DESC`
      )
      .all(teacherId) as Record<string, unknown>[];

    const choiceStmt = db.prepare('SELECT id, label, is_correct, order_index FROM choices WHERE question_id = ? ORDER BY order_index');
    for (const q of questions) {
      q.choices = q.type === 'mcq' ? choiceStmt.all(Number(q.id)) : [];
    }

    const exams = db
      .prepare(
        `SELECT e.*, s.name_ar AS subject_name_ar, s.name_en AS subject_name_en,
                (SELECT l.title_ar FROM exam_question eq JOIN questions q ON q.id = eq.question_id JOIN lessons l ON l.id = q.lesson_id WHERE eq.exam_id = e.id ORDER BY eq.order_index LIMIT 1) AS lesson_title_ar,
                (SELECT l.title_en FROM exam_question eq JOIN questions q ON q.id = eq.question_id JOIN lessons l ON l.id = q.lesson_id WHERE eq.exam_id = e.id ORDER BY eq.order_index LIMIT 1) AS lesson_title_en,
                (SELECT COUNT(*) FROM exam_question eq WHERE eq.exam_id = e.id) AS question_count,
                (SELECT COUNT(*) FROM attempts a WHERE a.exam_id = e.id AND a.status != 'in_progress') AS submitted_count,
                (SELECT ROUND(AVG(a.percentage), 1) FROM attempts a WHERE a.exam_id = e.id AND a.status != 'in_progress') AS avg_percentage
         FROM exams e
         JOIN subjects s ON s.id = e.subject_id
         WHERE e.teacher_id = ?
         ORDER BY e.id DESC`
      )
      .all(teacherId);

    res.json({ subjects, lessons, questions, exams });
  });

  router.post('/lessons', (req, res) => {
    const teacherId = req.user!.id;
    const subjectId = Number(req.body?.subject_id);
    const titleAr = String(req.body?.title_ar ?? '').trim();
    const titleEn = String(req.body?.title_en ?? '').trim() || titleAr;
    const orderIndex = Number(req.body?.order_index ?? 1);

    if (!isTeacherAssigned(db, teacherId, subjectId)) {
      res.status(403).json({ error: 'Forbidden', message_ar: 'أنت غير مسجل كمدرس لهذه المادة' });
      return;
    }
    if (!titleAr) {
      res.status(400).json({ error: 'Missing title', message_ar: 'يرجى إدخال عنوان الدرس' });
      return;
    }

    const result = db
      .prepare('INSERT INTO lessons (subject_id, teacher_id, title_ar, title_en, order_index, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(subjectId, teacherId, titleAr, titleEn, orderIndex, Date.now());

    res.status(201).json({ id: Number(result.lastInsertRowid) });
  });

  router.delete('/lessons/:id', (req, res) => {
    const teacherId = req.user!.id;
    const lessonId = Number(req.params.id);
    const lesson = db.prepare('SELECT id, teacher_id FROM lessons WHERE id = ?').get(lessonId) as { id: number; teacher_id: number } | undefined;
    if (!lesson) {
      res.status(404).json({ error: 'Lesson not found' });
      return;
    }
    if (lesson.teacher_id !== teacherId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    db.prepare('DELETE FROM lessons WHERE id = ?').run(lessonId);
    res.json({ ok: true });
  });

  router.post('/questions', (req, res) => {
    const teacherId = req.user!.id;
    const subjectId = Number(req.body?.subject_id);
    const lessonId = Number(req.body?.lesson_id);
    const type = String(req.body?.type ?? 'mcq') as 'mcq' | 'true_false' | 'numeric';
    const difficulty = String(req.body?.difficulty ?? 'medium') as 'easy' | 'medium' | 'hard';
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';
    const body = String(req.body?.body ?? '').trim();
    const explanation = String(req.body?.explanation ?? '').trim();

    if (!isTeacherAssigned(db, teacherId, subjectId)) {
      res.status(403).json({ error: 'Forbidden', message_ar: 'لا تملك صلاحية إضافة أسئلة لهذه المادة' });
      return;
    }

    const lesson = db.prepare('SELECT id, subject_id, teacher_id FROM lessons WHERE id = ?').get(lessonId) as
      | { id: number; subject_id: number; teacher_id: number }
      | undefined;
    if (!lesson || lesson.subject_id !== subjectId) {
      res.status(400).json({ error: 'Invalid lesson', message_ar: 'الدرس المحدد لا ينتمي للمادة' });
      return;
    }
    if (!body) {
      res.status(400).json({ error: 'Missing body', message_ar: 'يرجى كتابة نص السؤال' });
      return;
    }

    if (type === 'mcq') {
      const choices = Array.isArray(req.body?.choices) ? req.body.choices : [];
      const cleanChoices = choices
        .map((c: { label?: unknown; is_correct?: unknown }) => ({
          label: String(c?.label ?? '').trim(),
          is_correct: Boolean(c?.is_correct),
        }))
        .filter((c: { label: string }) => c.label.length > 0);
      const correctCount = cleanChoices.filter((c: { is_correct: boolean }) => c.is_correct).length;
      if (cleanChoices.length < 2 || correctCount !== 1) {
        res.status(400).json({ error: 'Invalid choices', message_ar: 'يجب إدخال اختيارين على الأقل وتحديد إجابة صحيحة واحدة' });
        return;
      }

      const qid = Number(
        db
          .prepare(
            "INSERT INTO questions (subject_id, lesson_id, teacher_id, type, difficulty, lang, body, explanation, status, created_at) VALUES (?, ?, ?, 'mcq', ?, ?, ?, ?, 'approved', ?)"
          )
          .run(subjectId, lessonId, teacherId, difficulty, lang, body, explanation, Date.now()).lastInsertRowid
      );
      const insChoice = db.prepare('INSERT INTO choices (question_id, label, is_correct, order_index) VALUES (?, ?, ?, ?)');
      cleanChoices.forEach((c: { label: string; is_correct: boolean }, idx: number) => {
        insChoice.run(qid, c.label, c.is_correct ? 1 : 0, idx + 1);
      });
      res.status(201).json({ id: qid });
      return;
    }

    if (type === 'true_false') {
      const correctTf = req.body?.correct_tf === true || req.body?.correct_tf === 1 ? 1 : 0;
      const qid = Number(
        db
          .prepare(
            "INSERT INTO questions (subject_id, lesson_id, teacher_id, type, difficulty, lang, body, explanation, correct_tf, status, created_at) VALUES (?, ?, ?, 'true_false', ?, ?, ?, ?, ?, 'approved', ?)"
          )
          .run(subjectId, lessonId, teacherId, difficulty, lang, body, explanation, correctTf, Date.now()).lastInsertRowid
      );
      res.status(201).json({ id: qid });
      return;
    }

    if (type === 'numeric') {
      const numAns = Number(req.body?.numeric_answer);
      const tol = Math.max(0, Number(req.body?.numeric_tolerance ?? 0));
      if (!Number.isFinite(numAns)) {
        res.status(400).json({ error: 'Invalid numeric answer', message_ar: 'يرجى إدخال الإجابة الرقمية الصحيحة' });
        return;
      }
      const qid = Number(
        db
          .prepare(
            "INSERT INTO questions (subject_id, lesson_id, teacher_id, type, difficulty, lang, body, explanation, numeric_answer, numeric_tolerance, status, created_at) VALUES (?, ?, ?, 'numeric', ?, ?, ?, ?, ?, ?, 'approved', ?)"
          )
          .run(subjectId, lessonId, teacherId, difficulty, lang, body, explanation, numAns, tol, Date.now()).lastInsertRowid
      );
      res.status(201).json({ id: qid });
      return;
    }

    res.status(400).json({ error: 'Unsupported question type' });
  });

  router.delete('/questions/:id', (req, res) => {
    const teacherId = req.user!.id;
    const questionId = Number(req.params.id);
    const question = db.prepare('SELECT id, teacher_id FROM questions WHERE id = ?').get(questionId) as
      | { id: number; teacher_id: number }
      | undefined;
    if (!question) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    if (question.teacher_id !== teacherId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    db.prepare('DELETE FROM questions WHERE id = ?').run(questionId);
    res.json({ ok: true });
  });

  router.post('/exams', (req, res) => {
    const teacherId = req.user!.id;
    const subjectId = Number(req.body?.subject_id);
    const lessonId = Number(req.body?.lesson_id);
    const title = String(req.body?.title ?? '').trim();
    const description = String(req.body?.description ?? '').trim();
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';
    const mode = req.body?.mode === 'random' ? 'random' : 'manual';
    const durationMinutes = Math.max(1, Number(req.body?.duration_minutes ?? 20));
    const maxAttempts = Math.max(1, Number(req.body?.max_attempts ?? 1));
    const opensAt = req.body?.opens_at ? Number(new Date(req.body.opens_at).getTime()) : null;
    const closesAt = req.body?.closes_at ? Number(new Date(req.body.closes_at).getTime()) : null;
    const showPolicy = ['after_submit', 'after_close', 'never'].includes(req.body?.show_answers_policy)
      ? req.body.show_answers_policy
      : 'after_submit';
    const shuffleQuestions = req.body?.shuffle_questions === false ? 0 : 1;
    const isPublished = req.body?.is_published === false ? 0 : 1;

    if (!isTeacherAssigned(db, teacherId, subjectId)) {
      res.status(403).json({ error: 'Forbidden', message_ar: 'لا تملك صلاحية إنشاء امتحان لهذه المادة' });
      return;
    }
    const lesson = db.prepare('SELECT id FROM lessons WHERE id = ? AND subject_id = ?').get(lessonId, subjectId);
    if (!lesson) {
      res.status(400).json({ error: 'Invalid lesson', message_ar: 'اختر درساً تابعاً للمادة التي تملكها' });
      return;
    }
    if (!title) {
      res.status(400).json({ error: 'Missing title', message_ar: 'يرجى إدخال عنوان الامتحان' });
      return;
    }

    let selectedItems: { question_id: number; points: number }[] = [];

    if (mode === 'manual') {
      const items = Array.isArray(req.body?.question_items) ? req.body.question_items : [];
      if (items.length > 20) {
        res.status(400).json({ error: 'Question limit exceeded', message_ar: 'الحد الأقصى للامتحان الواحد هو 20 سؤالاً' });
        return;
      }
      const seenQuestionIds = new Set<number>();
      for (const item of items) {
        const qid = Number(item?.question_id);
        if (seenQuestionIds.has(qid)) continue;
        seenQuestionIds.add(qid);
        const pts = Math.max(0.5, Number(item?.points ?? 1));
        const q = db
          .prepare("SELECT id FROM questions WHERE id = ? AND teacher_id = ? AND subject_id = ? AND lesson_id = ? AND status = 'approved'")
          .get(qid, teacherId, subjectId, lessonId);
        if (q) {
          selectedItems.push({ question_id: qid, points: pts });
        }
      }
      if (selectedItems.length === 0) {
        res.status(400).json({ error: 'No valid questions', message_ar: 'يرجى اختيار سؤال واحد على الأقل للامتحان' });
        return;
      }
    } else {
      // Random exam generation by lesson and difficulty (F11)
      const count = Math.min(20, Math.max(1, Math.floor(Number(req.body?.random_count ?? 5) || 1)));
      const difficulties = Array.isArray(req.body?.difficulties)
        ? req.body.difficulties.filter((d: unknown) => d === 'easy' || d === 'medium' || d === 'hard')
        : [];

      let sql =
        "SELECT id FROM questions WHERE subject_id = ? AND lang = ? AND status = 'approved'";
      const params: (string | number)[] = [subjectId, lang];

      sql += ' AND lesson_id = ?';
      params.push(lessonId);
      if (difficulties.length > 0) {
        sql += ` AND difficulty IN (${difficulties.map(() => '?').join(',')})`;
        params.push(...difficulties);
      }

      const pool = db.prepare(sql).all(...params) as { id: number }[];
      if (pool.length === 0) {
        res.status(400).json({
          error: 'No matching questions',
          message_ar: 'لا توجد أسئلة معتمدة مطابقة للدرس واللغة والصعوبة المحددة.',
        });
        return;
      }
      if (pool.length < count) {
        res.status(400).json({
          error: 'Not enough matching questions',
          message_ar: `طلبت ${count} سؤالاً، لكن المتاح حالياً ${pool.length} فقط للدرس والصعوبة المحددين. أضف أسئلة معتمدة أو اختر صعوبات أكثر.`,
        });
        return;
      }
      // Fisher-Yates shuffle
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      selectedItems = pool.slice(0, Math.min(count, pool.length)).map((q) => ({ question_id: q.id, points: 2 }));
    }

    const examId = Number(
      db
        .prepare(
          `INSERT INTO exams (subject_id, teacher_id, title, description, lang, mode, duration_minutes, max_attempts, opens_at, closes_at, show_answers_policy, shuffle_questions, is_published, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          subjectId,
          teacherId,
          title,
          description,
          lang,
          mode,
          durationMinutes,
          maxAttempts,
          opensAt,
          closesAt,
          showPolicy,
          shuffleQuestions,
          isPublished,
          Date.now()
        ).lastInsertRowid
    );

    const insEQ = db.prepare('INSERT INTO exam_question (exam_id, question_id, points, order_index) VALUES (?, ?, ?, ?)');
    selectedItems.forEach((item, idx) => {
      insEQ.run(examId, item.question_id, item.points, idx + 1);
    });

    res.status(201).json({ id: examId, question_count: selectedItems.length });
  });

  router.patch('/exams/:id/publish', (req, res) => {
    const teacherId = req.user!.id;
    const examId = Number(req.params.id);
    const exam = db.prepare('SELECT id, teacher_id, is_published FROM exams WHERE id = ?').get(examId) as
      | { id: number; teacher_id: number; is_published: number }
      | undefined;
    if (!exam) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    if (exam.teacher_id !== teacherId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    const nextVal = exam.is_published === 1 ? 0 : 1;
    db.prepare('UPDATE exams SET is_published = ? WHERE id = ?').run(nextVal, examId);
    res.json({ is_published: nextVal });
  });

  router.delete('/exams/:id', (req, res) => {
    const teacherId = req.user!.id;
    const examId = Number(req.params.id);
    const exam = db.prepare('SELECT id, teacher_id FROM exams WHERE id = ?').get(examId) as
      | { id: number; teacher_id: number }
      | undefined;
    if (!exam) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    if (exam.teacher_id !== teacherId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    db.prepare('DELETE FROM exams WHERE id = ?').run(examId);
    res.json({ ok: true });
  });

  router.get('/exams/:id/results', (req, res) => {
    const teacherId = req.user!.id;
    const examId = Number(req.params.id);
    const exam = db
      .prepare('SELECT e.*, s.name_ar AS subject_name_ar, s.name_en AS subject_name_en FROM exams e JOIN subjects s ON s.id = e.subject_id WHERE e.id = ?')
      .get(examId) as { id: number; teacher_id: number } | undefined;

    if (!exam) {
      res.status(404).json({ error: 'Exam not found' });
      return;
    }
    if (exam.teacher_id !== teacherId) {
      res.status(403).json({ error: 'Forbidden', message_ar: 'غير مصرح لك بعرض نتائج امتحان مدرس آخر' });
      return;
    }

    const attempts = db
      .prepare(
        `SELECT a.*, u.name AS student_name, u.email AS student_email
         FROM attempts a
         JOIN users u ON u.id = a.student_id
         WHERE a.exam_id = ? AND a.status != 'in_progress'
         ORDER BY a.submitted_at DESC`
      )
      .all(examId);

    const lessonStats = db
      .prepare(
        `SELECT l.id AS lesson_id, l.title_ar, l.title_en,
                COUNT(ans.id) AS total_answers,
                SUM(ans.is_correct) AS correct_answers
         FROM answers ans
         JOIN attempts a ON a.id = ans.attempt_id
         JOIN questions q ON q.id = ans.question_id
         JOIN lessons l ON l.id = q.lesson_id
         WHERE a.exam_id = ? AND a.status != 'in_progress'
         GROUP BY l.id`
      )
      .all(examId);

    res.json({ exam, attempts, lesson_stats: lessonStats });
  });

  return router;
}
