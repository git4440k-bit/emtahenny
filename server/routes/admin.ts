import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { hashPassword, requireRole } from '../auth.ts';

export function createAdminRouter(db: DatabaseSync): Router {
  const router = Router();
  router.use(requireRole('admin'));

  router.get('/overview', (_req, res) => {
    const counts = db
      .prepare(
        `
        SELECT
          (SELECT COUNT(*) FROM users WHERE role = 'student') AS students,
          (SELECT COUNT(*) FROM users WHERE role = 'teacher') AS teachers,
          (SELECT COUNT(*) FROM subjects) AS subjects,
          (SELECT COUNT(*) FROM exams) AS exams,
          (SELECT COUNT(*) FROM attempts WHERE status != 'in_progress') AS completed_attempts
      `
      )
      .get();

    const subjects = db
      .prepare(
        `
        SELECT
          s.*,
          (SELECT COUNT(*) FROM enrollments en WHERE en.subject_id = s.id) AS student_count,
          (SELECT COUNT(*) FROM exams ex WHERE ex.subject_id = s.id) AS exam_count
        FROM subjects s
        ORDER BY s.id ASC
      `
      )
      .all() as Record<string, unknown>[];

    const linkStmt = db.prepare(
      `SELECT u.id, u.name, u.email
       FROM subject_teacher st
       JOIN users u ON u.id = st.teacher_id
       WHERE st.subject_id = ?`
    );
    for (const s of subjects) {
      s.teachers = linkStmt.all(Number(s.id));
    }

    const teachers = db
      .prepare("SELECT id, name, email, preferred_lang, created_at FROM users WHERE role = 'teacher' ORDER BY id DESC")
      .all() as Record<string, unknown>[];

    const teacherSubjectsStmt = db.prepare(
      `SELECT s.id, s.name_ar, s.name_en, s.code
       FROM subject_teacher st
       JOIN subjects s ON s.id = st.subject_id
       WHERE st.teacher_id = ?`
    );
    for (const t of teachers) {
      t.subjects = teacherSubjectsStmt.all(Number(t.id));
    }

    res.json({ counts, subjects, teachers });
  });

  router.post('/subjects', (req, res) => {
    const nameAr = String(req.body?.name_ar ?? '').trim();
    const nameEn = String(req.body?.name_en ?? '').trim();
    const code = String(req.body?.code ?? '').trim().toUpperCase();
    const gradeLevel = String(req.body?.grade_level ?? 'الصف الثالث الثانوي').trim();
    const descriptionAr = String(req.body?.description_ar ?? '').trim();
    const descriptionEn = String(req.body?.description_en ?? '').trim();

    if (!nameAr || !nameEn || !code) {
      res.status(400).json({ error: 'Invalid subject payload', message_ar: 'يرجى إدخال اسم المادة بالعربية والإنجليزية والكود' });
      return;
    }

    const exists = db.prepare('SELECT id FROM subjects WHERE upper(code) = ?').get(code);
    if (exists) {
      res.status(409).json({ error: 'Duplicate code', message_ar: 'كود المادة مستخدم بالفعل' });
      return;
    }

    const result = db
      .prepare(
        'INSERT INTO subjects (name_ar, name_en, code, grade_level, description_ar, description_en, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(nameAr, nameEn, code, gradeLevel, descriptionAr, descriptionEn, Date.now());

    res.status(201).json({ id: Number(result.lastInsertRowid) });
  });

  router.put('/subjects/:id', (req, res) => {
    const subjectId = Number(req.params.id);
    const nameAr = String(req.body?.name_ar ?? '').trim();
    const nameEn = String(req.body?.name_en ?? '').trim();
    const code = String(req.body?.code ?? '').trim().toUpperCase();
    const gradeLevel = String(req.body?.grade_level ?? 'الصف الثالث الثانوي').trim();
    const descriptionAr = String(req.body?.description_ar ?? '').trim();
    const descriptionEn = String(req.body?.description_en ?? '').trim();

    if (!nameAr || !nameEn || !code) {
      res.status(400).json({ error: 'Invalid subject payload', message_ar: 'البيانات المطلوبة غير مكتملة' });
      return;
    }

    db.prepare(
      'UPDATE subjects SET name_ar = ?, name_en = ?, code = ?, grade_level = ?, description_ar = ?, description_en = ? WHERE id = ?'
    ).run(nameAr, nameEn, code, gradeLevel, descriptionAr, descriptionEn, subjectId);

    res.json({ ok: true });
  });

  router.delete('/subjects/:id', (req, res) => {
    const subjectId = Number(req.params.id);
    db.prepare('DELETE FROM subjects WHERE id = ?').run(subjectId);
    res.json({ ok: true });
  });

  router.post('/teachers', (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const subjectIds = Array.isArray(req.body?.subject_ids)
      ? req.body.subject_ids.map((id: unknown) => Number(id)).filter((n: number) => Number.isFinite(n))
      : [];

    if (!name || !email.includes('@') || password.length < 6) {
      res.status(400).json({ error: 'Invalid teacher payload', message_ar: 'يرجى إدخال اسم المدرس وبريد صحيح وكلمة مرور 6 أحرف على الأقل' });
      return;
    }

    const exists = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(email);
    if (exists) {
      res.status(409).json({ error: 'Duplicate email', message_ar: 'البريد الإلكتروني مستخدم بالفعل' });
      return;
    }

    const result = db
      .prepare("INSERT INTO users (name, email, password_hash, role, preferred_lang, created_at) VALUES (?, ?, ?, 'teacher', 'ar', ?)")
      .run(name, email, hashPassword(password), Date.now());
    const teacherId = Number(result.lastInsertRowid);

    const linkStmt = db.prepare('INSERT OR IGNORE INTO subject_teacher (subject_id, teacher_id) VALUES (?, ?)');
    for (const sid of subjectIds) {
      linkStmt.run(sid, teacherId);
    }

    res.status(201).json({ id: teacherId });
  });

  router.put('/teachers/:id/subjects', (req, res) => {
    const teacherId = Number(req.params.id);
    const teacher = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'teacher'").get(teacherId);
    if (!teacher) {
      res.status(404).json({ error: 'Teacher not found' });
      return;
    }

    const subjectIds = Array.isArray(req.body?.subject_ids)
      ? req.body.subject_ids.map((id: unknown) => Number(id)).filter((n: number) => Number.isFinite(n))
      : [];

    db.prepare('DELETE FROM subject_teacher WHERE teacher_id = ?').run(teacherId);
    const linkStmt = db.prepare('INSERT OR IGNORE INTO subject_teacher (subject_id, teacher_id) VALUES (?, ?)');
    for (const sid of subjectIds) {
      linkStmt.run(sid, teacherId);
    }

    res.json({ ok: true });
  });

  router.delete('/teachers/:id', (req, res) => {
    const teacherId = Number(req.params.id);
    db.prepare("DELETE FROM users WHERE id = ? AND role = 'teacher'").run(teacherId);
    res.json({ ok: true });
  });

  return router;
}
