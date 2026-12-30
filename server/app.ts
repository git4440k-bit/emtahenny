import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { attachAuthUser } from './auth.ts';
import { SUPPORT_CONTACT } from './config.ts';
import { createAdminRouter } from './routes/admin.ts';
import { createAuthRouter } from './routes/auth.ts';
import { createPublicRouter } from './routes/public.ts';
import { createStudentRouter } from './routes/student.ts';
import { createTeacherRouter } from './routes/teacher.ts';

export function createApiApp(db: DatabaseSync): Express {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(attachAuthUser(db));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, support_contact: SUPPORT_CONTACT });
  });

  app.use('/api/public', createPublicRouter(db));
  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/admin', createAdminRouter(db));
  app.use('/api/teacher', createTeacherRouter(db));
  app.use('/api/student', createStudentRouter(db));

  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: 'API route not found',
      message_ar: 'نقطة الاتصال المطلوبة غير موجودة',
      support_contact: SUPPORT_CONTACT,
    });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Emtahenny API Error]', err);
    res.status(500).json({
      error: 'Internal server error',
      message_ar: 'حدث خطأ غير متوقع في الخادم',
      support_contact: SUPPORT_CONTACT,
    });
  });

  return app;
}
