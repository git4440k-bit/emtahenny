import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { SUPPORT_CONTACT } from '../config.ts';

export function createPublicRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/overview', (_req, res) => {
    const subjects = db
      .prepare(
        `
        SELECT
          s.id,
          s.name_ar,
          s.name_en,
          s.code,
          s.grade_level,
          s.description_ar,
          s.description_en,
          (SELECT COUNT(*) FROM exams e WHERE e.subject_id = s.id AND e.is_published = 1) AS exam_count,
          (SELECT COUNT(*) FROM lessons l WHERE l.subject_id = s.id) AS lesson_count,
          (SELECT GROUP_CONCAT(u.name, '، ')
           FROM subject_teacher st
           JOIN users u ON u.id = st.teacher_id
           WHERE st.subject_id = s.id) AS teacher_names
        FROM subjects s
        ORDER BY s.id ASC
      `
      )
      .all();

    const stats = db
      .prepare(
        `
        SELECT
          (SELECT COUNT(*) FROM subjects) AS subjects_count,
          (SELECT COUNT(*) FROM exams WHERE is_published = 1) AS exams_count,
          (SELECT COUNT(*) FROM questions WHERE status = 'approved') AS questions_count,
          (SELECT COUNT(*) FROM users WHERE role = 'student') AS students_count
      `
      )
      .get();

    res.json({
      subjects,
      stats,
      support_contact: SUPPORT_CONTACT,
    });
  });

  router.get('/grades/:grade', (req, res) => {
    const gradeNumber = Number(req.params.grade);
    const gradeNames: Record<number, string> = {
      1: 'الصف الأول الثانوي',
      2: 'الصف الثاني الثانوي',
      3: 'الصف الثالث الثانوي',
    };
    const gradeName = gradeNames[gradeNumber];
    if (!gradeName) {
      res.status(404).json({ error: 'Grade not found' });
      return;
    }

    const subjects = db.prepare(`
      SELECT s.id, s.name_ar, s.name_en, s.code, s.grade_level, s.description_ar, s.description_en,
        (SELECT COUNT(*) FROM exams e WHERE e.subject_id = s.id AND e.is_published = 1) AS exam_count,
        (SELECT GROUP_CONCAT(u.name, '، ') FROM subject_teacher st JOIN users u ON u.id = st.teacher_id WHERE st.subject_id = s.id) AS teacher_names
      FROM subjects s
      WHERE s.grade_level = ? OR s.grade_level LIKE ?
      ORDER BY s.grade_level, s.name_ar
    `).all(gradeName, `${gradeName} · %`) as Array<Record<string, unknown>>;
    const lessonQuery = db.prepare('SELECT id, title_ar, title_en, order_index FROM lessons WHERE subject_id = ? ORDER BY order_index, id');
    const withLessons = subjects.map((subject) => ({
      ...subject,
      lessons: lessonQuery.all(Number(subject.id)),
    }));

    res.json({ grade: gradeName, subjects: withLessons });
  });

  router.get('/subjects/:subjectId', (req, res) => {
    const subjectId = Number(req.params.subjectId);
    const subject = db.prepare(`
      SELECT s.id, s.name_ar, s.name_en, s.code, s.grade_level, s.description_ar, s.description_en,
        (SELECT COUNT(*) FROM exams e WHERE e.subject_id = s.id AND e.is_published = 1) AS exam_count
      FROM subjects s WHERE s.id = ?
    `).get(subjectId) as Record<string, unknown> | undefined;
    if (!subject) {
      res.status(404).json({ error: 'Subject not found' });
      return;
    }
    const lessons = db.prepare(`
      SELECT l.id, l.title_ar, l.title_en, l.order_index,
        (SELECT COUNT(*) FROM questions q WHERE q.lesson_id = l.id AND q.status = 'approved') AS question_count
      FROM lessons l
      WHERE l.subject_id = ?
      ORDER BY l.order_index, l.id
    `).all(subjectId);
    const exams = db.prepare(`
      SELECT e.id, e.title, e.description, e.duration_minutes, e.max_attempts,
        (SELECT l.title_ar FROM exam_question eq JOIN questions q ON q.id = eq.question_id JOIN lessons l ON l.id = q.lesson_id WHERE eq.exam_id = e.id ORDER BY eq.order_index LIMIT 1) AS lesson_title_ar,
        (SELECT l.title_en FROM exam_question eq JOIN questions q ON q.id = eq.question_id JOIN lessons l ON l.id = q.lesson_id WHERE eq.exam_id = e.id ORDER BY eq.order_index LIMIT 1) AS lesson_title_en
      FROM exams e WHERE e.subject_id = ? AND e.is_published = 1 ORDER BY e.id DESC
    `).all(subjectId);
    res.json({ subject, lessons, exams });
  });

  return router;
}
