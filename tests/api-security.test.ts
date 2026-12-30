import assert from 'node:assert/strict';
import test from 'node:test';
import type { AddressInfo } from 'node:net';
import { createApiApp } from '../server/app.ts';
import { openDatabase } from '../server/db.ts';
import { seedDatabase } from '../server/seed.ts';

async function startTestServer() {
  const db = openDatabase(':memory:');
  seedDatabase(db);
  const app = createApiApp(db);
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  return {
    db,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

async function loginAs(baseUrl: string, email: string, password: string): Promise<string> {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200);
  const cookie = res.headers.get('set-cookie');
  assert.ok(cookie, 'Expected session cookie');
  return cookie.split(';')[0];
}

test('API security, RBAC policies, enrollment isolation, reload order stability, and grading', async () => {
  const ctx = await startTestServer();
  try {
    // 1. Public overview & support contact
    const pubRes = await fetch(`${ctx.baseUrl}/api/public/overview`);
    assert.equal(pubRes.status, 200);
    const pubData = (await pubRes.json()) as {
      subjects: unknown[];
      support_contact: { name: string; phone: string };
    };
    assert.ok(pubData.subjects.length >= 4);
    assert.equal(pubData.support_contact.name, 'kareem mahmoud');
    assert.equal(pubData.support_contact.phone, '01061704451');

    // 2. Unauthenticated blocked
    const unauthDash = await fetch(`${ctx.baseUrl}/api/student/dashboard`);
    assert.equal(unauthDash.status, 401);

    const salmaCookie = await loginAs(ctx.baseUrl, 'salma@emtahenny.eg', 'Student123!');
    const omarCookie = await loginAs(ctx.baseUrl, 'omar@emtahenny.eg', 'Student123!');
    const tarekCookie = await loginAs(ctx.baseUrl, 'tarek@emtahenny.eg', 'Teacher123!');

    // 3. RBAC isolation
    const studentAdminRes = await fetch(`${ctx.baseUrl}/api/admin/overview`, {
      headers: { Cookie: salmaCookie },
    });
    assert.equal(studentAdminRes.status, 403);

    const teacherAdminRes = await fetch(`${ctx.baseUrl}/api/admin/overview`, {
      headers: { Cookie: tarekCookie },
    });
    assert.equal(teacherAdminRes.status, 403);

    // 4. Enrollment isolation: Salma is NOT enrolled in Chemistry
    const chemExam = ctx.db
      .prepare("SELECT e.id, e.subject_id FROM exams e JOIN subjects s ON s.id = e.subject_id WHERE s.code = 'CHEM-3' LIMIT 1")
      .get() as { id: number; subject_id: number };

    const blockedStart = await fetch(`${ctx.baseUrl}/api/student/exams/${chemExam.id}/start`, {
      method: 'POST',
      headers: { Cookie: salmaCookie },
    });
    assert.equal(blockedStart.status, 403);

    // Self-enroll Salma in Chemistry
    const enrollRes = await fetch(`${ctx.baseUrl}/api/student/enrollments`, {
      method: 'POST',
      headers: { Cookie: salmaCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject_id: chemExam.subject_id }),
    });
    assert.equal(enrollRes.status, 201);

    // 5. Start exam & verify no answer leakage + reload stability
    const startRes = await fetch(`${ctx.baseUrl}/api/student/exams/${chemExam.id}/start`, {
      method: 'POST',
      headers: { Cookie: salmaCookie },
    });
    assert.equal(startRes.status, 201);
    const { attempt_id: attemptId } = (await startRes.json()) as { attempt_id: number };

    const load1Res = await fetch(`${ctx.baseUrl}/api/student/attempts/${attemptId}`, {
      headers: { Cookie: salmaCookie },
    });
    assert.equal(load1Res.status, 200);
    const load1 = (await load1Res.json()) as {
      questions: {
        question_id: number;
        type: string;
        choices: { id: number; label: string; is_correct?: unknown }[];
        explanation?: unknown;
        numeric_answer?: unknown;
        correct_tf?: unknown;
      }[];
    };

    const load2Res = await fetch(`${ctx.baseUrl}/api/student/attempts/${attemptId}`, {
      headers: { Cookie: salmaCookie },
    });
    const load2 = (await load2Res.json()) as typeof load1;

    assert.deepEqual(
      load1.questions.map((q) => q.question_id),
      load2.questions.map((q) => q.question_id),
      'Question order must stay fixed across reload'
    );

    for (const q of load1.questions) {
      assert.equal(q.explanation, undefined);
      assert.equal(q.numeric_answer, undefined);
      assert.equal(q.correct_tf, undefined);
      for (const c of q.choices) {
        assert.equal(c.is_correct, undefined);
      }
    }

    // 6. Cross-student isolation: Omar cannot access Salma's attempt
    const omarSpy = await fetch(`${ctx.baseUrl}/api/student/attempts/${attemptId}`, {
      headers: { Cookie: omarCookie },
    });
    assert.equal(omarSpy.status, 403);

    // 7. Auto-save Arabic-Indic numeral answer ('٠٫٠١' for pH=2 question) & submit
    const numericQ = load1.questions.find((q) => q.type === 'numeric');
    assert.ok(numericQ, 'Expected a numeric question in Chemistry exam');

    const saveNumRes = await fetch(`${ctx.baseUrl}/api/student/attempts/${attemptId}/answer`, {
      method: 'PUT',
      headers: { Cookie: salmaCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question_id: numericQ.question_id,
        numeric_raw: '٠٫٠١',
        flagged_for_review: true,
      }),
    });
    assert.equal(saveNumRes.status, 200);

    const submitRes = await fetch(`${ctx.baseUrl}/api/student/attempts/${attemptId}/submit`, {
      method: 'POST',
      headers: { Cookie: salmaCookie },
    });
    assert.equal(submitRes.status, 200);

    const resultRes = await fetch(`${ctx.baseUrl}/api/student/attempts/${attemptId}/result`, {
      headers: { Cookie: salmaCookie },
    });
    assert.equal(resultRes.status, 200);
    const resultData = (await resultRes.json()) as {
      answers_revealed: boolean;
      items: { question_id: number; is_correct: boolean }[];
    };
    assert.equal(resultData.answers_revealed, true);
    const gradedNum = resultData.items.find((it) => it.question_id === numericQ.question_id);
    assert.equal(gradedNum?.is_correct, true);

    // 8. Teacher ownership isolation: Tarek cannot view results of Mona's Chemistry exam
    const tarekSpy = await fetch(`${ctx.baseUrl}/api/teacher/exams/${chemExam.id}/results`, {
      headers: { Cookie: tarekCookie },
    });
    assert.equal(tarekSpy.status, 403);

    // 9. Policy 'after_close' hides answers while closes_at is in future
    ctx.db
      .prepare("UPDATE exams SET show_answers_policy = 'after_close', closes_at = ? WHERE id = ?")
      .run(Date.now() + 60 * 60_000, chemExam.id);
    const hiddenResultRes = await fetch(`${ctx.baseUrl}/api/student/attempts/${attemptId}/result`, {
      headers: { Cookie: salmaCookie },
    });
    const hiddenData = (await hiddenResultRes.json()) as {
      answers_revealed: boolean;
      items: { explanation: unknown; numeric_answer: unknown }[];
    };
    assert.equal(hiddenData.answers_revealed, false);
    assert.equal(hiddenData.items[0].explanation, null);
    assert.equal(hiddenData.items[0].numeric_answer, null);

    // 10. Expired deadline blocks answer updates & auto-finalizes
    const startRes2 = await fetch(`${ctx.baseUrl}/api/student/exams/${chemExam.id}/start`, {
      method: 'POST',
      headers: { Cookie: salmaCookie },
    });
    assert.equal(startRes2.status, 201);
    const { attempt_id: expiredAttemptId } = (await startRes2.json()) as { attempt_id: number };
    ctx.db
      .prepare('UPDATE attempts SET effective_end_at = ? WHERE id = ?')
      .run(Date.now() - 20_000, expiredAttemptId);

    const lateSave = await fetch(`${ctx.baseUrl}/api/student/attempts/${expiredAttemptId}/answer`, {
      method: 'PUT',
      headers: { Cookie: salmaCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ question_id: numericQ.question_id, numeric_raw: '0.01' }),
    });
    assert.equal(lateSave.status, 409);
  } finally {
    await ctx.close();
  }
});
