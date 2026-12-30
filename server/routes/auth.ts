import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { clearSessionCookie, hashPassword, requireAuth, setSessionCookie, verifyPassword } from '../auth.ts';
import { SUPPORT_CONTACT } from '../config.ts';

export function createAuthRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/me', (req, res) => {
    res.json({
      user: req.user ?? null,
      support_contact: SUPPORT_CONTACT,
    });
  });

  router.post('/login', (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    if (!email || !password) {
      res.status(400).json({ error: 'Missing credentials', message_ar: 'يرجى إدخال البريد الإلكتروني وكلمة المرور' });
      return;
    }

    const row = db
      .prepare('SELECT id, name, email, password_hash, role, preferred_lang FROM users WHERE lower(email) = ?')
      .get(email) as
      | {
          id: number;
          name: string;
          email: string;
          password_hash: string;
          role: 'admin' | 'teacher' | 'student';
          preferred_lang: 'ar' | 'en';
        }
      | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid credentials', message_ar: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' });
      return;
    }

    setSessionCookie(res, row.id);
    res.json({
      user: {
        id: row.id,
        name: row.name,
        email: row.email,
        role: row.role,
        preferred_lang: row.preferred_lang,
      },
    });
  });

  router.post('/register', (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const preferredLang = req.body?.preferred_lang === 'en' ? 'en' : 'ar';

    if (name.length < 2 || !email.includes('@') || password.length < 6) {
      res.status(400).json({
        error: 'Validation failed',
        message_ar: 'تأكد من كتابة الاسم وبريد صحيح وكلمة مرور لا تقل عن 6 أحرف',
      });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'Email exists', message_ar: 'هذا البريد الإلكتروني مسجل بالفعل' });
      return;
    }

    const result = db
      .prepare(
        "INSERT INTO users (name, email, password_hash, role, preferred_lang, created_at) VALUES (?, ?, ?, 'student', ?, ?)"
      )
      .run(name, email, hashPassword(password), preferredLang, Date.now());

    const userId = Number(result.lastInsertRowid);
    setSessionCookie(res, userId);

    res.status(201).json({
      user: {
        id: userId,
        name,
        email,
        role: 'student',
        preferred_lang: preferredLang,
      },
    });
  });

  router.post('/register-teacher', (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const preferredLang = req.body?.preferred_lang === 'en' ? 'en' : 'ar';
    const requestedIds: number[] = Array.isArray(req.body?.subject_ids)
      ? Array.from(new Set<number>((req.body.subject_ids as unknown[]).map((value) => Number(value)).filter((id): id is number => Number.isSafeInteger(id) && id > 0)))
      : [];

    if (name.length < 2 || !email.includes('@') || password.length < 6 || requestedIds.length === 0) {
      res.status(400).json({
        error: 'Validation failed',
        message_ar: 'أدخل الاسم والبريد وكلمة مرور من 6 أحرف على الأقل، واختر مادة واحدة على الأقل',
      });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'Email exists', message_ar: 'هذا البريد الإلكتروني مسجل بالفعل' });
      return;
    }

    const validSubjects = db.prepare(`SELECT id FROM subjects WHERE id IN (${requestedIds.map(() => '?').join(',')})`).all(...requestedIds) as { id: number }[];
    if (validSubjects.length !== requestedIds.length) {
      res.status(400).json({ error: 'Invalid subjects', message_ar: 'تحتوي قائمة المواد على اختيار غير صالح' });
      return;
    }

    try {
      db.exec('BEGIN');
      const result = db
        .prepare("INSERT INTO users (name, email, password_hash, role, preferred_lang, created_at) VALUES (?, ?, ?, 'teacher', ?, ?)")
        .run(name, email, hashPassword(password), preferredLang, Date.now());
      const teacherId = Number(result.lastInsertRowid);
      const linkSubject = db.prepare('INSERT INTO subject_teacher (subject_id, teacher_id) VALUES (?, ?)');
      for (const subjectId of requestedIds) linkSubject.run(subjectId, teacherId);
      db.exec('COMMIT');

      setSessionCookie(res, teacherId);
      res.status(201).json({
        user: { id: teacherId, name, email, role: 'teacher', preferred_lang: preferredLang },
      });
    } catch (error) {
      db.exec('ROLLBACK');
      if (String(error).includes('UNIQUE constraint failed')) {
        res.status(409).json({ error: 'Email exists', message_ar: 'هذا البريد الإلكتروني مسجل بالفعل' });
        return;
      }
      throw error;
    }
  });

  router.post('/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  router.patch('/preferences', requireAuth, (req, res) => {
    const lang = req.body?.preferred_lang === 'en' ? 'en' : 'ar';
    db.prepare('UPDATE users SET preferred_lang = ? WHERE id = ?').run(lang, req.user!.id);
    res.json({ preferred_lang: lang });
  });

  return router;
}
