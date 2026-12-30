import type { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth.ts';
import { ensureCurriculum } from './curriculum.ts';

export function seedDatabase(db: DatabaseSync): void {
  const existingUsers = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  if (existingUsers.cnt > 0) {
    ensureCurriculum(db);
    return;
  }

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  const insertUser = db.prepare(
    'INSERT INTO users (name, email, password_hash, role, preferred_lang, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const adminId = Number(
    insertUser.run('إدارة منصة امتحنّي', 'admin@emtahenny.eg', hashPassword('Admin123!'), 'admin', 'ar', now).lastInsertRowid
  );
  const tarekId = Number(
    insertUser.run('أ. طارق السعيد', 'tarek@emtahenny.eg', hashPassword('Teacher123!'), 'teacher', 'ar', now).lastInsertRowid
  );
  const monaId = Number(
    insertUser.run('د. منى عبد الرحمن', 'mona@emtahenny.eg', hashPassword('Teacher123!'), 'teacher', 'ar', now).lastInsertRowid
  );
  const omarId = Number(
    insertUser.run('عمر خالد', 'omar@emtahenny.eg', hashPassword('Student123!'), 'student', 'ar', now).lastInsertRowid
  );
  const salmaId = Number(
    insertUser.run('سلمى حسام', 'salma@emtahenny.eg', hashPassword('Student123!'), 'student', 'ar', now).lastInsertRowid
  );

  // Subjects
  const insertSubject = db.prepare(
    'INSERT INTO subjects (name_ar, name_en, code, grade_level, description_ar, description_en, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  const physId = Number(
    insertSubject.run(
      'الفيزياء',
      'Physics',
      'PHYS-3',
      'الصف الثالث الثانوي',
      'الكهربية، المغناطيسية، الحث الكهرومغناطيسي، والفيزياء الحديثة.',
      'Electricity, magnetism, electromagnetic induction, and modern physics.',
      now
    ).lastInsertRowid
  );
  const chemId = Number(
    insertSubject.run(
      'الكيمياء',
      'Chemistry',
      'CHEM-3',
      'الصف الثالث الثانوي',
      'العناصر الانتقالية، التحليل الكيميائي، الاتزان، والكيمياء الكهربية.',
      'Transition elements, analytical chemistry, equilibrium, and electrochemistry.',
      now
    ).lastInsertRowid
  );
  const mathId = Number(
    insertSubject.run(
      'الرياضيات البحتة والتطبيقية',
      'Mathematics',
      'MATH-3',
      'الصف الثالث الثانوي',
      'التفاضل والتكامل، الاستاتيكا، والديناميكا بمسائل متدرجة الصعوبة.',
      'Calculus, integration, statics, and dynamics with step-by-step explanations.',
      now
    ).lastInsertRowid
  );
  const engId = Number(
    insertSubject.run(
      'اللغة الإنجليزية',
      'English Language',
      'ENG-3',
      'الصف الثالث الثانوي',
      'قواعد اللغة، المفردات، والتراكيب المتقدمة لامتحانات الثانوية العامة.',
      'Grammar structures, vocabulary mastery, and exam practice tests.',
      now
    ).lastInsertRowid
  );

  // Link teachers to subjects
  const linkTeacher = db.prepare('INSERT INTO subject_teacher (subject_id, teacher_id) VALUES (?, ?)');
  linkTeacher.run(physId, tarekId);
  linkTeacher.run(mathId, tarekId);
  linkTeacher.run(chemId, monaId);
  linkTeacher.run(engId, monaId);

  // Student enrollments
  const enroll = db.prepare('INSERT INTO enrollments (student_id, subject_id, enrolled_at) VALUES (?, ?, ?)');
  enroll.run(omarId, physId, now - 5 * day);
  enroll.run(omarId, chemId, now - 4 * day);
  enroll.run(omarId, mathId, now - 3 * day);
  enroll.run(salmaId, physId, now - 2 * day);
  enroll.run(salmaId, engId, now - 1 * day);

  // Lessons
  const insertLesson = db.prepare(
    'INSERT INTO lessons (subject_id, teacher_id, title_ar, title_en, order_index, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const physL1 = Number(insertLesson.run(physId, tarekId, 'التيار الكهربي وقانون أوم', 'Current & Ohms Law', 1, now).lastInsertRowid);
  const physL2 = Number(insertLesson.run(physId, tarekId, 'قوانين كيرشوف وتوصيل المقاومات', 'Kirchhoff & Resistors', 2, now).lastInsertRowid);
  const physL3 = Number(insertLesson.run(physId, tarekId, 'التأثير المغناطيسي للتيار', 'Magnetic Effects', 3, now).lastInsertRowid);

  const chemL1 = Number(insertLesson.run(chemId, monaId, 'العناصر الانتقالية', 'Transition Elements', 1, now).lastInsertRowid);
  const chemL2 = Number(insertLesson.run(chemId, monaId, 'التحليل الكيميائي والاتزان', 'Analysis & Equilibrium', 2, now).lastInsertRowid);

  const mathL1 = Number(insertLesson.run(mathId, tarekId, 'التكامل المحدد وتطبيقاته', 'Definite Integration', 1, now).lastInsertRowid);
  const mathL2 = Number(insertLesson.run(mathId, tarekId, 'الاشتقاق ونهايات الدوال', 'Derivatives & Limits', 2, now).lastInsertRowid);

  const engL1 = Number(insertLesson.run(engId, monaId, 'Unit 1: Past & Perfect Tenses', 'Unit 1: Past & Perfect Tenses', 1, now).lastInsertRowid);
  const engL2 = Number(insertLesson.run(engId, monaId, 'Unit 2: Relative Clauses', 'Unit 2: Relative Clauses', 2, now).lastInsertRowid);

  // Question helper
  const insertQ = db.prepare(`
    INSERT INTO questions (subject_id, lesson_id, teacher_id, type, difficulty, lang, body, explanation, numeric_answer, numeric_tolerance, correct_tf, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?)
  `);
  const insertChoice = db.prepare(
    'INSERT INTO choices (question_id, label, is_correct, order_index) VALUES (?, ?, ?, ?)'
  );

  function addMcq(
    subjectId: number,
    lessonId: number,
    teacherId: number,
    difficulty: 'easy' | 'medium' | 'hard',
    lang: 'ar' | 'en',
    body: string,
    explanation: string,
    choices: { label: string; isCorrect?: boolean }[]
  ): number {
    const qid = Number(
      insertQ.run(subjectId, lessonId, teacherId, 'mcq', difficulty, lang, body, explanation, null, 0, null, now).lastInsertRowid
    );
    choices.forEach((c, idx) => {
      insertChoice.run(qid, c.label, c.isCorrect ? 1 : 0, idx + 1);
    });
    return qid;
  }

  function addTf(
    subjectId: number,
    lessonId: number,
    teacherId: number,
    difficulty: 'easy' | 'medium' | 'hard',
    lang: 'ar' | 'en',
    body: string,
    explanation: string,
    correctTf: boolean
  ): number {
    return Number(
      insertQ.run(subjectId, lessonId, teacherId, 'true_false', difficulty, lang, body, explanation, null, 0, correctTf ? 1 : 0, now).lastInsertRowid
    );
  }

  function addNum(
    subjectId: number,
    lessonId: number,
    teacherId: number,
    difficulty: 'easy' | 'medium' | 'hard',
    lang: 'ar' | 'en',
    body: string,
    explanation: string,
    numericAnswer: number,
    tolerance: number
  ): number {
    return Number(
      insertQ.run(subjectId, lessonId, teacherId, 'numeric', difficulty, lang, body, explanation, numericAnswer, tolerance, null, now).lastInsertRowid
    );
  }

  // Physics Questions
  const pq1 = addMcq(
    physId, physL1, tarekId, 'easy', 'ar',
    'إذا زاد طول سلك معدني إلى الضعف وقلّت مساحة مقطعه إلى النصف عند ثبوت درجة الحرارة، فإن مقاومته النوعية $\\rho_e$:',
    'المقاومة النوعية خاصية فيزيائية للمادة تتوقف فقط على نوع المادة ودرجة الحرارة، ولا تتأثر بالطول أو مساحة المقطع.',
    [
      { label: 'تزداد إلى أربعة أمثالها' },
      { label: 'تظل ثابتة لا تتغير', isCorrect: true },
      { label: 'تقل إلى النصف' },
      { label: 'تزداد إلى الضعف' },
    ]
  );

  const pq2 = addNum(
    physId, physL1, tarekId, 'medium', 'ar',
    'احسب شدة التيار المار في موصل مقاومته $R = 6\\,\\Omega$ عندما يتصل بمصدر فرق جهده $V = 24\\,\\text{V}$ ومقاومته الداخلية مهملة (بوحدة الأمبير):',
    'بتطبيق قانون أوم: $I = \\frac{V}{R} = \\frac{24}{6} = 4\\,\\text{A}$.',
    4, 0.1
  );

  const pq3 = addMcq(
    physId, physL2, tarekId, 'medium', 'ar',
    'ثلاث مقاومات متماثلة قيمة كل منها $12\\,\\Omega$ متصلة معاً على التوازي، فتكون المقاومة المكافئة لها تساوي:',
    'في التوصيل على التوازي لمقاومات متماثلة: $R_{eq} = \\frac{R}{n} = \\frac{12}{3} = 4\\,\\Omega$.',
    [
      { label: '$36\\,\\Omega$' },
      { label: '$6\\,\\Omega$' },
      { label: '$4\\,\\Omega$', isCorrect: true },
      { label: '$3\\,\\Omega$' },
    ]
  );

  const pq4 = addTf(
    physId, physL2, tarekId, 'easy', 'ar',
    'ينص قانون كيرشوف الأول على أن مجموع التيارات الداخلة عند أي نقطة تفرع في دائرة كهربية يساوي مجموع التيارات الخارجة منها (قانون حفظ الشحنة).',
    'صحيح، فقانون كيرشوف الأول هو تطبيق مباشر لمبدأ حفظ الشحنة الكهربية عند العقد.',
    true
  );

  const pq5 = addNum(
    physId, physL3, tarekId, 'hard', 'ar',
    'سلك مستقيم طويل يمر به تيار شدته $I = 10\\,\\text{A}$. احسب كثافة الفيض المغناطيسي $B$ بوحدة الميكروتسلا ($\\mu\\text{T}$) على بُعد عمودي $d = 0.2\\,\\text{m}$ علماً بأن $\\mu_0 = 4\\pi \\times 10^{-7}\\,\\text{T}\\cdot\\text{m/A}$:',
    'باستخدام القانون $B = \\frac{\\mu_0 I}{2\\pi d} = \\frac{2 \\times 10^{-7} \\times 10}{0.2} = 10^{-5}\\,\\text{T} = 10\\,\\mu\\text{T}$.',
    10, 0.2
  );

  const pq6 = addMcq(
    physId, physL3, tarekId, 'medium', 'ar',
    'في قاعدة اليد اليمنى لأمبير لتحديد اتجاه المجال المغناطيسي حول سلك مستقيم، يشير الإبهام إلى:',
    'يشير الإبهام إلى اتجاه التيار الكهربي بينما تشير بقية الأصابع الملتفة إلى اتجاه خطوط الفيض المغناطيسي.',
    [
      { label: 'اتجاه خطوط الفيض المغناطيسي' },
      { label: 'اتجاه التيار الكهربي', isCorrect: true },
      { label: 'اتجاه القوة المغناطيسية' },
      { label: 'اتجاه الحركة' },
    ]
  );

  // Chemistry Questions
  const cq1 = addMcq(
    chemId, chemL1, monaId, 'easy', 'ar',
    'العنصر الانتقالي الذي يستخدم كعامل حفاز في تحضير غاز النشادر بطريقة هابر-بوش هو:',
    'يستخدم الحديد المجزأ ($\\text{Fe}$) كعامل حفاز في صناعة النشادر بطريقة هابر-بوش.',
    [
      { label: 'الفاناديوم ($\\text{V}$)' },
      { label: 'الحديد ($\\text{Fe}$)', isCorrect: true },
      { label: 'النيكل ($\\text{Ni}$)' },
      { label: 'المنجنيز ($\\text{Mn}$)' },
    ]
  );

  const cq2 = addMcq(
    chemId, chemL2, monaId, 'medium', 'ar',
    'عند إضافة محلول نترات الفضة $\\text{AgNO}_3$ إلى محلول ملح كلوريد الصوديوم، يتكون راسب:',
    'يتكون راسب أبيض من كلوريد الفضة $\\text{AgCl}$ يذوب سريعاً في محلول النشادر المركز.',
    [
      { label: 'أصفر لا يذوب في محلول النشادر' },
      { label: 'أبيض يذوب في محلول النشادر المركز', isCorrect: true },
      { label: 'بني محمر يذوب في الأحماض' },
      { label: 'أسود بالتسخين' },
    ]
  );

  const cq3 = addNum(
    chemId, chemL2, monaId, 'hard', 'ar',
    'إذا كان الأس الهيدروجيني لمحلول حمض قوي أحادي البروتون يساوي $\\text{pH} = 2$، فما تركيز أيون الهيدرونيوم $[\\text{H}_3\\text{O}^+]$ بوحدة $\\text{mol/L}$؟',
    'بما أن $\\text{pH} = -\\log[\\text{H}_3\\text{O}^+]$، فإن $[\\text{H}_3\\text{O}^+] = 10^{-2} = 0.01\\,\\text{mol/L}$.',
    0.01, 0.001
  );

  const cq4 = addTf(
    chemId, chemL1, monaId, 'medium', 'ar',
    'تتميز العناصر الانتقالية الرئيسية بتعدد حالات تأكسدها لتقارب طاقة المستويين الفرعيين $4s$ و $3d$.',
    'صحيح، التقارب في الطاقة بين $4s$ و $3d$ يسمح بفقد الإلكترونات من كليهما بالتتابع.',
    true
  );

  // Math Questions
  const mq1 = addNum(
    mathId, mathL1, tarekId, 'medium', 'ar',
    'احسب قيمة التكامل المحدد التالي: $$\\int_{0}^{2} (3x^2 + 2x)\\,dx$$',
    'الدالة الأصلية هي $x^3 + x^2$. بالتعويض من $0$ إلى $2$: $(2^3 + 2^2) - 0 = 8 + 4 = 12$.',
    12, 0.05
  );

  const mq2 = addMcq(
    mathId, mathL2, tarekId, 'easy', 'ar',
    'إذا كانت $f(x) = \\sin(3x)$، فإن المشتقة الأولى $f\'(x)$ تساوي:',
    'مشتقة $\\sin(ax)$ هي $a\\cos(ax)$، وبالتالي $f\'(x) = 3\\cos(3x)$.',
    [
      { label: '$\\cos(3x)$' },
      { label: '$3\\cos(3x)$', isCorrect: true },
      { label: '$-3\\cos(3x)$' },
      { label: '$3\\sin(3x)$' },
    ]
  );

  const mq3 = addNum(
    mathId, mathL2, tarekId, 'medium', 'ar',
    'احسب قيمة النهاية التالية: $$\\lim_{x \\to 0} \\frac{\\sin(5x)}{x}$$',
    'من القاعدة الأساسية للنهايات المثلثية: $\\lim_{x \\to 0} \\frac{\\sin(ax)}{x} = a = 5$.',
    5, 0.05
  );

  const mq4 = addTf(
    mathId, mathL1, tarekId, 'easy', 'ar',
    'إذا كانت الدالة متصلة على فترة مغلقة $[a, b]$ وتنعدم عند أطرافها، فإن قيمة التكامل المحدد $\\int_a^b f(x)\\,dx$ تكون دائماً صفراً.',
    'خطأ، انعدام الدالة عند الأطراف لا يعني أن المساحة تحت المنحنى تساوي صفراً.',
    false
  );

  // English Questions (LTR Exam)
  const eq1 = addMcq(
    engId, engL1, monaId, 'easy', 'en',
    'By the time the teacher arrived, the students ________ the physics lab experiment.',
    'Use Past Perfect ("had finished") for an action completed before another action in the past.',
    [
      { label: 'have finished' },
      { label: 'had finished', isCorrect: true },
      { label: 'were finishing' },
      { label: 'will finish' },
    ]
  );

  const eq2 = addMcq(
    engId, engL2, monaId, 'medium', 'en',
    'This is the laboratory ________ Dr. Zewail conducted his groundbreaking femtochemistry research.',
    '"Where" refers to a place where an action took place ("in which").',
    [
      { label: 'which' },
      { label: 'whose' },
      { label: 'where', isCorrect: true },
      { label: 'whom' },
    ]
  );

  const eq3 = addTf(
    engId, engL1, monaId, 'easy', 'en',
    'In English grammar, the Present Perfect tense ("has/have + past participle") is used for actions with a visible result in the present.',
    'True! Present Perfect connects past actions with present relevance or results.',
    true
  );

  // Exams
  const insertExam = db.prepare(`
    INSERT INTO exams (subject_id, teacher_id, title, description, lang, mode, duration_minutes, max_attempts, opens_at, closes_at, show_answers_policy, shuffle_questions, is_published, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertExamQ = db.prepare(
    'INSERT INTO exam_question (exam_id, question_id, points, order_index) VALUES (?, ?, ?, ?)'
  );

  const physExam1 = Number(
    insertExam.run(
      physId,
      tarekId,
      'امتحان شامل: الكهربية وقانون أوم وكيرشوف',
      'اختبار متدرج يغطي قانون أوم، المقاومة النوعية، وتوصيل المقاومات.',
      'ar',
      'manual',
      25,
      3,
      now - 7 * day,
      now + 30 * day,
      'after_submit',
      1,
      1,
      now - 6 * day
    ).lastInsertRowid
  );
  [pq1, pq2, pq3, pq4].forEach((qid, idx) => insertExamQ.run(physExam1, qid, 2, idx + 1));

  const physExam2 = Number(
    insertExam.run(
      physId,
      tarekId,
      'تطبيقات التأثير المغناطيسي للتيار',
      'امتحان سريع يقيس فهم كثافة الفيض المغناطيسي وقاعدة اليد اليمنى.',
      'ar',
      'manual',
      15,
      2,
      now - 2 * day,
      now + 20 * day,
      'after_submit',
      1,
      1,
      now - 2 * day
    ).lastInsertRowid
  );
  [pq5, pq6, pq1].forEach((qid, idx) => insertExamQ.run(physExam2, qid, 2, idx + 1));

  const chemExam1 = Number(
    insertExam.run(
      chemId,
      monaId,
      'اختبار العناصر الانتقالية والتحليل الكيميائي',
      'تقييم شامل للبابين الأول والثاني مع مسائل رقمية على الأس الهيدروجيني.',
      'ar',
      'manual',
      20,
      3,
      now - 3 * day,
      now + 25 * day,
      'after_submit',
      1,
      1,
      now - 3 * day
    ).lastInsertRowid
  );
  [cq1, cq2, cq3, cq4].forEach((qid, idx) => insertExamQ.run(chemExam1, qid, 2, idx + 1));

  const mathExam1 = Number(
    insertExam.run(
      mathId,
      tarekId,
      'مراجعة التفاضل والتكامل المحدد',
      'أسئلة مركزة على الاشتقاق والنهايات والتكامل المحدد.',
      'ar',
      'manual',
      20,
      3,
      now - 2 * day,
      now + 30 * day,
      'after_submit',
      1,
      1,
      now - 2 * day
    ).lastInsertRowid
  );
  [mq1, mq2, mq3, mq4].forEach((qid, idx) => insertExamQ.run(mathExam1, qid, 2, idx + 1));

  const engExam1 = Number(
    insertExam.run(
      engId,
      monaId,
      'Unit 1 & 2 Assessment Test',
      'Timed grammar evaluation covering past tenses and relative clauses.',
      'en',
      'manual',
      15,
      3,
      now - 1 * day,
      now + 30 * day,
      'after_submit',
      1,
      1,
      now - 1 * day
    ).lastInsertRowid
  );
  [eq1, eq2, eq3].forEach((qid, idx) => insertExamQ.run(engExam1, qid, 2, idx + 1));

  // Seed realistic past completed attempts for Omar so Progress Bars & Weak Points shine immediately
  const insertAttempt = db.prepare(`
    INSERT INTO attempts (exam_id, student_id, attempt_number, status, started_at, effective_end_at, submitted_at, score, max_score, percentage)
    VALUES (?, ?, ?, 'submitted', ?, ?, ?, ?, ?, ?)
  `);
  const insertAttemptQ = db.prepare(
    'INSERT INTO attempt_questions (attempt_id, question_id, order_index, choice_order_json, points) VALUES (?, ?, ?, ?, ?)'
  );
  const insertAns = db.prepare(`
    INSERT INTO answers (attempt_id, question_id, selected_choice_id, tf_answer, numeric_raw, flagged_for_review, is_correct, earned_points, updated_at)
    VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)
  `);

  const getChoices = db.prepare('SELECT id, is_correct FROM choices WHERE question_id = ? ORDER BY order_index');

  // Attempt 1 for Omar on physExam1: gets physL1 right, misses one physL2 question -> 6/8 = 75%
  const a1Start = now - 3 * day;
  const a1End = a1Start + 25 * 60_000;
  const a1Sub = a1Start + 11 * 60_000;
  const a1Id = Number(insertAttempt.run(physExam1, omarId, 1, a1Start, a1End, a1Sub, 6, 8, 75).lastInsertRowid);

  const pq1Choices = getChoices.all(pq1) as { id: number; is_correct: number }[];
  const pq3Choices = getChoices.all(pq3) as { id: number; is_correct: number }[];

  insertAttemptQ.run(a1Id, pq1, 1, JSON.stringify(pq1Choices.map((c) => c.id)), 2);
  insertAttemptQ.run(a1Id, pq2, 2, '[]', 2);
  insertAttemptQ.run(a1Id, pq3, 3, JSON.stringify(pq3Choices.map((c) => c.id)), 2);
  insertAttemptQ.run(a1Id, pq4, 4, '[]', 2);

  insertAns.run(a1Id, pq1, pq1Choices.find((c) => c.is_correct === 1)!.id, null, null, 1, 2, a1Sub);
  insertAns.run(a1Id, pq2, null, null, '4', 1, 2, a1Sub);
  insertAns.run(a1Id, pq3, pq3Choices.find((c) => c.is_correct === 0)!.id, null, null, 0, 0, a1Sub);
  insertAns.run(a1Id, pq4, null, 1, null, 1, 2, a1Sub);

  // Attempt 2 for Omar on chemExam1: strong on chemL1 (100%), weak on chemL2 (0%) -> 4/8 = 50%
  const a2Start = now - 2 * day;
  const a2End = a2Start + 20 * 60_000;
  const a2Sub = a2Start + 9 * 60_000;
  const a2Id = Number(insertAttempt.run(chemExam1, omarId, 1, a2Start, a2End, a2Sub, 4, 8, 50).lastInsertRowid);

  const cq1Choices = getChoices.all(cq1) as { id: number; is_correct: number }[];
  const cq2Choices = getChoices.all(cq2) as { id: number; is_correct: number }[];

  insertAttemptQ.run(a2Id, cq1, 1, JSON.stringify(cq1Choices.map((c) => c.id)), 2);
  insertAttemptQ.run(a2Id, cq2, 2, JSON.stringify(cq2Choices.map((c) => c.id)), 2);
  insertAttemptQ.run(a2Id, cq3, 3, '[]', 2);
  insertAttemptQ.run(a2Id, cq4, 4, '[]', 2);

  insertAns.run(a2Id, cq1, cq1Choices.find((c) => c.is_correct === 1)!.id, null, null, 1, 2, a2Sub);
  insertAns.run(a2Id, cq2, cq2Choices.find((c) => c.is_correct === 0)!.id, null, null, 0, 0, a2Sub);
  insertAns.run(a2Id, cq3, null, null, '0.1', 0, 0, a2Sub);
  insertAns.run(a2Id, cq4, null, 1, null, 1, 2, a2Sub);

  void adminId;
  ensureCurriculum(db);
}
