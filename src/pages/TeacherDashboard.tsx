import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  FilePlus2,
  HelpCircle,
  LayoutDashboard,
  Plus,
  Trash2,
} from 'lucide-react';
import { DashboardShell } from '../components/DashboardShell';
import { MathText } from '../components/MathText';
import { SupportCard } from '../components/SupportCard';
import { useApp } from '../i18n/AppContext';
import { ApiError, apiFetch } from '../lib/api';

interface TeacherSubject {
  id: number;
  name_ar: string;
  name_en: string;
  code: string;
}

interface TeacherLesson {
  id: number;
  subject_id: number;
  teacher_id: number;
  title_ar: string;
  title_en: string;
  order_index: number;
  subject_name_ar: string;
  subject_name_en: string;
}

interface TeacherQuestion {
  id: number;
  subject_id: number;
  lesson_id: number;
  type: 'mcq' | 'true_false' | 'numeric';
  difficulty: 'easy' | 'medium' | 'hard';
  lang: 'ar' | 'en';
  body: string;
  explanation: string;
  numeric_answer: number | null;
  numeric_tolerance: number | null;
  correct_tf: number | null;
  lesson_title_ar: string;
  lesson_title_en: string;
  subject_name_ar: string;
  subject_name_en: string;
  choices: { id: number; label: string; is_correct: number }[];
}

interface TeacherExam {
  id: number;
  subject_id: number;
  title: string;
  description: string;
  lang: 'ar' | 'en';
  mode: 'manual' | 'random';
  duration_minutes: number;
  max_attempts: number;
  show_answers_policy: string;
  is_published: number;
  subject_name_ar: string;
  subject_name_en: string;
  lesson_title_ar: string | null;
  lesson_title_en: string | null;
  question_count: number;
  submitted_count: number;
  avg_percentage: number | null;
}

interface WorkspaceData {
  subjects: TeacherSubject[];
  lessons: TeacherLesson[];
  questions: TeacherQuestion[];
  exams: TeacherExam[];
}

interface ExamResultsPayload {
  exam: TeacherExam;
  attempts: {
    id: number;
    student_name: string;
    student_email: string;
    attempt_number: number;
    score: number;
    max_score: number;
    percentage: number;
    submitted_at: number;
    status: string;
  }[];
  lesson_stats: {
    lesson_id: number;
    title_ar: string;
    title_en: string;
    total_answers: number;
    correct_answers: number;
  }[];
}

export const TeacherDashboard: React.FC = () => {
  const { lang, t, user } = useApp();
  const [activeTab, setActiveTab] = useState('overview');
  const [ws, setWs] = useState<WorkspaceData | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Lesson form
  const [lSubjectId, setLSubjectId] = useState<number>(0);
  const [lTitleAr, setLTitleAr] = useState('');
  const [lTitleEn, setLTitleEn] = useState('');
  const [lOrder, setLOrder] = useState(1);

  // Question form
  const [qSubjectId, setQSubjectId] = useState<number>(0);
  const [qLessonId, setQLessonId] = useState<number>(0);
  const [qType, setQType] = useState<'mcq' | 'true_false' | 'numeric'>('mcq');
  const [qDiff, setQDiff] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [qLang, setQLang] = useState<'ar' | 'en'>('ar');
  const [qBody, setQBody] = useState('');
  const [qExp, setQExp] = useState('');
  const [qChoices, setQChoices] = useState([
    { label: '', is_correct: true },
    { label: '', is_correct: false },
    { label: '', is_correct: false },
    { label: '', is_correct: false },
  ]);
  const [qCorrectTf, setQCorrectTf] = useState(true);
  const [qNumAns, setQNumAns] = useState('');
  const [qNumTol, setQNumTol] = useState('0.05');

  // Exam form
  const [eSubjectId, setESubjectId] = useState<number>(0);
  const [eLessonId, setELessonId] = useState<number>(0);
  const [eMode, setEMode] = useState<'manual' | 'random'>('manual');
  const [eTitle, setETitle] = useState('');
  const [eDesc, setEDesc] = useState('');
  const [eLang, setELang] = useState<'ar' | 'en'>('ar');
  const [eDuration, setEDuration] = useState(20);
  const [eMaxAttempts, setEMaxAttempts] = useState(2);
  const [ePolicy, setEPolicy] = useState<'after_submit' | 'after_close' | 'never'>('after_submit');
  const [eOpensAt, setEOpensAt] = useState('');
  const [eClosesAt, setEClosesAt] = useState('');
  const [selectedQIds, setSelectedQIds] = useState<number[]>([]);
  const [randomCount, setRandomCount] = useState(20);
  const [randomDiffs, setRandomDiffs] = useState<('easy' | 'medium' | 'hard')[]>(['medium']);

  // Results
  const [selectedExamId, setSelectedExamId] = useState<number>(0);
  const [examResults, setExamResults] = useState<ExamResultsPayload | null>(null);

  const loadWorkspace = useCallback(async () => {
    try {
      setErrorMsg('');
      const res = await apiFetch<WorkspaceData>('/api/teacher/workspace');
      setWs(res);
      if (res.subjects.length > 0) {
        const firstSub = res.subjects[0].id;
        setLSubjectId((prev) => prev || firstSub);
        setQSubjectId((prev) => prev || firstSub);
        setESubjectId((prev) => prev || firstSub);
        const firstLesson = res.lessons.find((lesson) => lesson.subject_id === firstSub);
        setELessonId((prev) => prev || firstLesson?.id || 0);
      }
      if (res.exams.length > 0) {
        setSelectedExamId((prev) => prev || res.exams[0].id);
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError && err.messageAr ? err.messageAr : 'Failed to load workspace');
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    if (!ws) return;
    const matchingExamLessons = ws.lessons.filter((lesson) => lesson.subject_id === eSubjectId);
    if (!matchingExamLessons.some((lesson) => lesson.id === eLessonId)) {
      setELessonId(matchingExamLessons[0]?.id ?? 0);
      setSelectedQIds([]);
    }
  }, [eSubjectId, eLessonId, ws]);

  useEffect(() => {
    if (!ws) return;
    const matchingLessons = ws.lessons.filter((l) => l.subject_id === qSubjectId);
    if (matchingLessons.length > 0 && !matchingLessons.some((l) => l.id === qLessonId)) {
      setQLessonId(matchingLessons[0].id);
    }
  }, [qSubjectId, ws, qLessonId]);

  useEffect(() => {
    if (activeTab === 'results' && selectedExamId > 0) {
      apiFetch<ExamResultsPayload>(`/api/teacher/exams/${selectedExamId}/results`)
        .then(setExamResults)
        .catch(() => setExamResults(null));
    }
  }, [activeTab, selectedExamId]);

  async function handleAddLesson(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    try {
      await apiFetch('/api/teacher/lessons', {
        method: 'POST',
        body: JSON.stringify({
          subject_id: lSubjectId,
          title_ar: lTitleAr,
          title_en: lTitleEn || lTitleAr,
          order_index: lOrder,
        }),
      });
      setLTitleAr('');
      setLTitleEn('');
      await loadWorkspace();
    } catch (err) {
      setErrorMsg(err instanceof ApiError && err.messageAr ? err.messageAr : 'Error creating lesson');
    }
  }

  async function handleAddQuestion(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    try {
      await apiFetch('/api/teacher/questions', {
        method: 'POST',
        body: JSON.stringify({
          subject_id: qSubjectId,
          lesson_id: qLessonId,
          type: qType,
          difficulty: qDiff,
          lang: qLang,
          body: qBody,
          explanation: qExp,
          choices: qType === 'mcq' ? qChoices : undefined,
          correct_tf: qType === 'true_false' ? qCorrectTf : undefined,
          numeric_answer: qType === 'numeric' ? Number(qNumAns) : undefined,
          numeric_tolerance: qType === 'numeric' ? Number(qNumTol) : undefined,
        }),
      });
      setQBody('');
      setQExp('');
      setQNumAns('');
      setQChoices([
        { label: '', is_correct: true },
        { label: '', is_correct: false },
        { label: '', is_correct: false },
        { label: '', is_correct: false },
      ]);
      await loadWorkspace();
    } catch (err) {
      setErrorMsg(err instanceof ApiError && err.messageAr ? err.messageAr : 'Error creating question');
    }
  }

  async function handleCreateExam(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    try {
      await apiFetch('/api/teacher/exams', {
        method: 'POST',
        body: JSON.stringify({
          subject_id: eSubjectId,
          lesson_id: eLessonId,
          title: eTitle,
          description: eDesc,
          lang: eLang,
          mode: eMode,
          duration_minutes: eDuration,
          max_attempts: eMaxAttempts,
          show_answers_policy: ePolicy,
          opens_at: eOpensAt || null,
          closes_at: eClosesAt || null,
          question_items:
            eMode === 'manual' ? selectedQIds.map((qid) => ({ question_id: qid, points: 2 })) : undefined,
          random_count: eMode === 'random' ? randomCount : undefined,
          lesson_ids: eMode === 'random' ? [eLessonId] : undefined,
          difficulties: eMode === 'random' ? randomDiffs : undefined,
        }),
      });
      setETitle('');
      setEDesc('');
      setSelectedQIds([]);
      await loadWorkspace();
    } catch (err) {
      setErrorMsg(err instanceof ApiError && err.messageAr ? err.messageAr : 'Error creating exam');
    }
  }

  const tabs = [
    { id: 'overview', label: t('teacherOverview'), icon: <LayoutDashboard className="w-4 h-4" strokeWidth={1.6} /> },
    { id: 'lessons', label: t('teacherLessons'), icon: <BookOpen className="w-4 h-4" strokeWidth={1.6} /> },
    { id: 'questions', label: t('teacherQuestions'), icon: <HelpCircle className="w-4 h-4" strokeWidth={1.6} /> },
    { id: 'exams', label: t('teacherExams'), icon: <FilePlus2 className="w-4 h-4" strokeWidth={1.6} /> },
    { id: 'results', label: t('teacherResults'), icon: <BarChart3 className="w-4 h-4" strokeWidth={1.6} /> },
  ];

  const inputStyle = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border-subtle)',
    color: 'var(--text-primary)',
  };

  return (
    <DashboardShell
      layout="sidebar"
      title={t('teacherPanel')}
      tabs={tabs}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {errorMsg && (
        <div className="mb-6 space-y-3">
          <div
            className="rounded-xl border p-4 text-sm"
            style={{ backgroundColor: 'var(--danger-bg)', borderColor: 'var(--danger)', color: 'var(--text-primary)' }}
          >
            {errorMsg}
          </div>
          <SupportCard compact />
        </div>
      )}

      {!ws ? (
        <div className="py-12 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          ...
        </div>
      ) : (
        <div className="space-y-6 animate-fade">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: t('navSubjects'), val: ws.subjects.length },
                  { label: t('teacherLessons'), val: ws.lessons.length },
                  { label: t('teacherQuestions'), val: ws.questions.length },
                  { label: t('teacherExams'), val: ws.exams.length },
                ].map((s, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border p-5 space-y-1"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                  >
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{s.label}</p>
                    <p className="text-2xl font-bold font-mono-num">{s.val}</p>
                  </div>
                ))}
              </div>

              <div
                className="rounded-2xl border p-5 space-y-3"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <h2 className="text-base font-semibold">{t('assignSubjects')}</h2>
                <div className="flex flex-wrap gap-2">
                  {ws.subjects.map((sub) => (
                    <span
                      key={sub.id}
                      className="px-3 py-1.5 rounded-lg border text-xs font-semibold"
                      style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                    >
                      {lang === 'ar' ? sub.name_ar : sub.name_en} ({sub.code})
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'lessons' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={(e) => void handleAddLesson(e)}
                className="lg:col-span-5 rounded-2xl border p-5 space-y-4 h-fit"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <h2 className="text-base font-semibold">{t('addLessonTitle')}</h2>
                <select
                  value={lSubjectId}
                  onChange={(e) => setLSubjectId(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-lg border text-sm"
                  style={inputStyle}
                >
                  {ws.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {lang === 'ar' ? s.name_ar : s.name_en}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={lTitleAr}
                  onChange={(e) => setLTitleAr(e.target.value)}
                  placeholder={t('lessonTitleAr')}
                  className="w-full h-10 px-3 rounded-lg border text-sm"
                  style={inputStyle}
                />
                <input
                  type="text"
                  value={lTitleEn}
                  onChange={(e) => setLTitleEn(e.target.value)}
                  placeholder={t('lessonTitleEn')}
                  className="w-full h-10 px-3 rounded-lg border text-sm"
                  style={inputStyle}
                />
                <input
                  type="number"
                  min={1}
                  value={lOrder}
                  onChange={(e) => setLOrder(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-lg border text-sm font-mono-num"
                  style={inputStyle}
                />
                <button
                  type="submit"
                  className="w-full h-10 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}
                >
                  <Plus className="w-4 h-4" />
                  <span>{t('addLessonTitle')}</span>
                </button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                {ws.lessons.map((l) => (
                  <div
                    key={l.id}
                    className="rounded-xl border p-4 flex items-center justify-between gap-3"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div>
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {lang === 'ar' ? l.subject_name_ar : l.subject_name_en} · #{l.order_index}
                      </span>
                      <p className="text-sm font-semibold">{lang === 'ar' ? l.title_ar : l.title_en}</p>
                    </div>
                    {l.teacher_id === user?.id && (
                      <button
                        type="button"
                        onClick={() =>
                          void apiFetch(`/api/teacher/lessons/${l.id}`, { method: 'DELETE' }).then(loadWorkspace)
                        }
                        className="p-2 rounded-lg border cursor-pointer"
                        style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'questions' && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => void handleAddQuestion(e)}
                className="rounded-2xl border p-5 sm:p-6 space-y-4"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <h2 className="text-base font-semibold">{t('addQuestionTitle')}</h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <select
                    value={qSubjectId}
                    onChange={(e) => setQSubjectId(Number(e.target.value))}
                    className="h-10 px-3 rounded-lg border text-sm"
                    style={inputStyle}
                  >
                    {ws.subjects.map((s) => (
                      <option key={s.id} value={s.id}>{lang === 'ar' ? s.name_ar : s.name_en}</option>
                    ))}
                  </select>

                  <select
                    value={qLessonId}
                    onChange={(e) => setQLessonId(Number(e.target.value))}
                    className="h-10 px-3 rounded-lg border text-sm"
                    style={inputStyle}
                  >
                    {ws.lessons
                      .filter((l) => l.subject_id === qSubjectId)
                      .map((l) => (
                        <option key={l.id} value={l.id}>{lang === 'ar' ? l.title_ar : l.title_en}</option>
                      ))}
                  </select>

                  <select
                    value={qType}
                    onChange={(e) => setQType(e.target.value as typeof qType)}
                    className="h-10 px-3 rounded-lg border text-sm"
                    style={inputStyle}
                  >
                    <option value="mcq">{t('typeMcq')}</option>
                    <option value="true_false">{t('typeTf')}</option>
                    <option value="numeric">{t('typeNumeric')}</option>
                  </select>

                  <select
                    value={qDiff}
                    onChange={(e) => setQDiff(e.target.value as typeof qDiff)}
                    className="h-10 px-3 rounded-lg border text-sm"
                    style={inputStyle}
                  >
                    <option value="easy">{t('easy')}</option>
                    <option value="medium">{t('medium')}</option>
                    <option value="hard">{t('hard')}</option>
                  </select>

                  <select
                    value={qLang}
                    onChange={(e) => setQLang(e.target.value === 'en' ? 'en' : 'ar')}
                    className="h-10 px-3 rounded-lg border text-sm"
                    style={inputStyle}
                  >
                    <option value="ar">العربية</option>
                    <option value="en">English</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                      {t('questionBodyLabel')}
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={qBody}
                      onChange={(e) => setQBody(e.target.value)}
                      className="w-full p-3 rounded-lg border text-sm"
                      style={inputStyle}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                      {t('liveMathPreview')}
                    </span>
                    <div
                      dir={qLang === 'ar' ? 'rtl' : 'ltr'}
                      className="min-h-[84px] p-3 rounded-lg border text-sm leading-relaxed"
                      style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                    >
                      <MathText text={qBody || '...'} />
                    </div>
                  </div>
                </div>

                {qType === 'mcq' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {qChoices.map((ch, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="correctChoice"
                          checked={ch.is_correct}
                          onChange={() =>
                            setQChoices((prev) => prev.map((c, i) => ({ ...c, is_correct: i === idx })))
                          }
                        />
                        <input
                          type="text"
                          value={ch.label}
                          onChange={(e) =>
                            setQChoices((prev) =>
                              prev.map((c, i) => (i === idx ? { ...c, label: e.target.value } : c))
                            )
                          }
                          placeholder={`#${idx + 1}`}
                          className="flex-1 h-9 px-3 rounded-lg border text-sm"
                          style={inputStyle}
                        />
                      </div>
                    ))}
                  </div>
                )}

                {qType === 'true_false' && (
                  <div className="flex items-center gap-4 text-sm">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="radio" checked={qCorrectTf} onChange={() => setQCorrectTf(true)} />
                      <span>{t('trueLabel')}</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="radio" checked={!qCorrectTf} onChange={() => setQCorrectTf(false)} />
                      <span>{t('falseLabel')}</span>
                    </label>
                  </div>
                )}

                {qType === 'numeric' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="number"
                      step="any"
                      required
                      value={qNumAns}
                      onChange={(e) => setQNumAns(e.target.value)}
                      placeholder={t('numericAnswerLabel')}
                      className="h-10 px-3 rounded-lg border text-sm font-mono-num"
                      style={inputStyle}
                    />
                    <input
                      type="number"
                      step="any"
                      min={0}
                      value={qNumTol}
                      onChange={(e) => setQNumTol(e.target.value)}
                      placeholder={t('numericToleranceLabel')}
                      className="h-10 px-3 rounded-lg border text-sm font-mono-num"
                      style={inputStyle}
                    />
                  </div>
                )}

                <input
                  type="text"
                  value={qExp}
                  onChange={(e) => setQExp(e.target.value)}
                  placeholder={t('explanationInputLabel')}
                  className="w-full h-10 px-3 rounded-lg border text-sm"
                  style={inputStyle}
                />

                <button
                  type="submit"
                  className="h-10 px-5 rounded-lg text-sm font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}
                >
                  {t('addQuestionTitle')}
                </button>
              </form>

              {/* Questions List */}
              <div className="space-y-3">
                {ws.questions.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-xl border p-4 flex items-start justify-between gap-4"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                        <span>{lang === 'ar' ? q.subject_name_ar : q.subject_name_en}</span>
                        <span>·</span>
                        <span>{lang === 'ar' ? q.lesson_title_ar : q.lesson_title_en}</span>
                        <span>·</span>
                        <span>{t(q.difficulty)}</span>
                      </div>
                      <div className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                        <MathText text={q.body} />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void apiFetch(`/api/teacher/questions/${q.id}`, { method: 'DELETE' }).then(loadWorkspace)
                      }
                      className="p-2 rounded-lg border shrink-0 cursor-pointer"
                      style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'exams' && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => void handleCreateExam(e)}
                className="rounded-2xl border p-5 sm:p-6 space-y-4"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-semibold">{t('createExamTitle')}</h2>
                  <div className="flex items-center gap-2 text-xs">
                    {(['manual', 'random'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setEMode(m)}
                        className="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer"
                        style={{
                          backgroundColor: eMode === m ? 'var(--primary)' : 'var(--bg-elevated)',
                          color: eMode === m ? 'var(--primary-fg)' : 'var(--text-secondary)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        {m === 'manual' ? t('examModeManual') : t('examModeRandom')}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <select
                    value={eSubjectId}
                    onChange={(e) => { setESubjectId(Number(e.target.value)); setSelectedQIds([]); }}
                    className="h-10 px-3 rounded-lg border text-sm"
                    style={inputStyle}
                  >
                    {ws.subjects.map((s) => (
                      <option key={s.id} value={s.id}>{lang === 'ar' ? s.name_ar : s.name_en}</option>
                    ))}
                  </select>
                  <select
                    value={eLessonId}
                    onChange={(event) => { setELessonId(Number(event.target.value)); setSelectedQIds([]); }}
                    className="h-10 px-3 rounded-lg border text-sm"
                    style={inputStyle}
                    required
                    disabled={!ws.lessons.some((lesson) => lesson.subject_id === eSubjectId)}
                  >
                    {ws.lessons.filter((lesson) => lesson.subject_id === eSubjectId).map((lesson) => (
                      <option key={lesson.id} value={lesson.id}>{lang === 'ar' ? lesson.title_ar : lesson.title_en}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={eTitle}
                    onChange={(e) => setETitle(e.target.value)}
                    placeholder={t('examTitleLabel')}
                    className="h-10 px-3 rounded-lg border text-sm"
                    style={inputStyle}
                  />
                  <select
                    value={eLang}
                    onChange={(e) => setELang(e.target.value === 'en' ? 'en' : 'ar')}
                    className="h-10 px-3 rounded-lg border text-sm"
                    style={inputStyle}
                  >
                    <option value="ar">العربية</option>
                    <option value="en">English</option>
                  </select>
                </div>

                <input
                  type="text"
                  value={eDesc}
                  onChange={(e) => setEDesc(e.target.value)}
                  placeholder={t('examDescLabel')}
                  className="w-full h-10 px-3 rounded-lg border text-sm"
                  style={inputStyle}
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>
                      {t('durationLabel')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={eDuration}
                      onChange={(e) => setEDuration(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-lg border text-sm font-mono-num"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>
                      {t('maxAttemptsLabel')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={eMaxAttempts}
                      onChange={(e) => setEMaxAttempts(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-lg border text-sm font-mono-num"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>
                      {t('showAnswersPolicyLabel')}
                    </label>
                    <select
                      value={ePolicy}
                      onChange={(e) => setEPolicy(e.target.value as typeof ePolicy)}
                      className="w-full h-10 px-3 rounded-lg border text-sm"
                      style={inputStyle}
                    >
                      <option value="after_submit">{t('policyAfterSubmit')}</option>
                      <option value="after_close">{t('policyAfterClose')}</option>
                      <option value="never">{t('policyNever')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>
                      {t('opensAtLabel')}
                    </label>
                    <input
                      type="datetime-local"
                      value={eOpensAt}
                      onChange={(e) => setEOpensAt(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border text-xs"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>
                      {t('closesAtLabel')}
                    </label>
                    <input
                      type="datetime-local"
                      value={eClosesAt}
                      onChange={(e) => setEClosesAt(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border text-xs"
                      style={inputStyle}
                    />
                  </div>
                </div>

                {eMode === 'manual' ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      {lang === 'ar' ? `أسئلة الدرس (${selectedQIds.length} / 20)` : `Lesson questions (${selectedQIds.length} / 20)`}
                    </p>
                    <div className="max-h-56 overflow-y-auto space-y-2 pe-1">
                      {ws.questions
                        .filter((q) => q.subject_id === eSubjectId && q.lesson_id === eLessonId && q.lang === eLang)
                        .map((q) => {
                          const checked = selectedQIds.includes(q.id);
                          return (
                            <label
                              key={q.id}
                              className="flex items-start gap-2.5 p-3 rounded-xl border text-xs cursor-pointer"
                              style={{
                                backgroundColor: checked ? 'var(--selection-bg)' : 'var(--bg-input)',
                                borderColor: checked ? 'var(--primary)' : 'var(--border-subtle)',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={!checked && selectedQIds.length >= 20}
                                onChange={(ev) =>
                                  setSelectedQIds((prev) =>
                                    ev.target.checked ? (prev.length >= 20 ? prev : [...prev, q.id]) : prev.filter((id) => id !== q.id)
                                  )
                                }
                              />
                              <div className="space-y-0.5">
                                <span style={{ color: 'var(--text-muted)' }}>
                                  {lang === 'ar' ? q.lesson_title_ar : q.lesson_title_en} · {t(q.difficulty)}
                                </span>
                                <div style={{ color: 'var(--text-primary)' }}>
                                  <MathText text={q.body} />
                                </div>
                              </div>
                            </label>
                          );
                        })}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                    <div>
                      <label className="block text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                        {t('randomCountLabel')}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={randomCount}
                        onChange={(e) => setRandomCount(Math.min(20, Math.max(1, Number(e.target.value) || 1)))}
                        className="w-full h-10 px-3 rounded-lg border text-sm font-mono-num"
                        style={inputStyle}
                      />
                    </div>
                    <div className="rounded-xl border p-3 text-xs leading-6" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                      {lang === 'ar' ? 'سيُنشأ الامتحان للدرس المحدد أعلاه فقط.' : 'The exam will use only the lesson selected above.'}
                    </div>
                    <div className="space-y-1.5">
                      <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>{t('difficultyLabel')}</span>
                      <div className="flex flex-wrap gap-1.5">
                        {(['easy', 'medium', 'hard'] as const).map((d) => {
                          const active = randomDiffs.includes(d);
                          return (
                            <button
                              key={d}
                              type="button"
                              onClick={() =>
                                setRandomDiffs((prev) =>
                                  active ? (prev.length > 1 ? prev.filter((x) => x !== d) : prev) : [...prev, d]
                                )
                              }
                              className="px-2.5 py-1 rounded-md border text-xs cursor-pointer"
                              style={{
                                backgroundColor: active ? 'var(--primary)' : 'var(--bg-input)',
                                color: active ? 'var(--primary-fg)' : 'var(--text-secondary)',
                                borderColor: 'var(--border-subtle)',
                              }}
                            >
                              {t(d)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="h-10 px-6 rounded-lg text-sm font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}
                >
                  {t('createExamTitle')}
                </button>
              </form>

              {/* Exams List */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {ws.exams.map((ex) => (
                  <div
                    key={ex.id}
                    className="rounded-xl border p-5 space-y-3"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span style={{ color: 'var(--text-muted)' }}>
                        {lang === 'ar' ? ex.subject_name_ar : ex.subject_name_en}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void apiFetch(`/api/teacher/exams/${ex.id}/publish`, { method: 'PATCH' }).then(
                            loadWorkspace
                          )
                        }
                        className="px-2.5 py-0.5 rounded-full border font-semibold cursor-pointer"
                        style={{
                          backgroundColor: ex.is_published ? 'var(--primary)' : 'var(--bg-elevated)',
                          color: ex.is_published ? 'var(--primary-fg)' : 'var(--text-muted)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        {ex.is_published ? t('publishLabel') : t('draftLabel')}
                      </button>
                    </div>
                    <h3 className="text-base font-semibold">{ex.title}</h3>
                    {(ex.lesson_title_ar || ex.lesson_title_en) && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{lang === 'ar' ? `درس: ${ex.lesson_title_ar}` : `Lesson: ${ex.lesson_title_en}`}</p>}
                    <div className="flex items-center justify-between text-xs font-mono-num" style={{ color: 'var(--text-secondary)' }}>
                      <span>{ex.question_count} {t('questionsUnit')}</span>
                      <span>{ex.duration_minutes} {t('durationMins')}</span>
                      <span>{ex.submitted_count} {t('completedExamsCount')}</span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedExamId(ex.id);
                          setActiveTab('results');
                        }}
                        className="h-8 px-3 rounded-lg border text-xs font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                      >
                        {t('viewResultsBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void apiFetch(`/api/teacher/exams/${ex.id}`, { method: 'DELETE' }).then(loadWorkspace)
                        }
                        className="p-1.5 rounded-lg border cursor-pointer"
                        style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'results' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={selectedExamId}
                  onChange={(e) => setSelectedExamId(Number(e.target.value))}
                  className="h-10 px-3 rounded-lg border text-sm min-w-[260px]"
                  style={inputStyle}
                >
                  {ws.exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>{ex.title}</option>
                  ))}
                </select>
              </div>

              {examResults && (
                <>
                  {examResults.lesson_stats.length > 0 && (
                    <div
                      className="rounded-xl border p-5 space-y-3"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                    >
                      <h3 className="text-sm font-semibold">{t('lessonBreakdownTitle')}</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {examResults.lesson_stats.map((ls) => {
                          const pct =
                            ls.total_answers > 0
                              ? Math.round((ls.correct_answers / ls.total_answers) * 100)
                              : 0;
                          return (
                            <div
                              key={ls.lesson_id}
                              className="p-3 rounded-lg border space-y-1.5"
                              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                            >
                              <div className="flex justify-between text-xs font-semibold">
                                <span>{lang === 'ar' ? ls.title_ar : ls.title_en}</span>
                                <span className="font-mono-num">{pct}%</span>
                              </div>
                              <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                                <div className="h-full" style={{ width: `${pct}%`, backgroundColor: 'var(--primary)' }} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div
                    className="rounded-xl border overflow-hidden"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-start">
                        <thead>
                          <tr className="border-b text-xs" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                            <th className="p-4 text-start font-medium">{t('fullNameLabel')}</th>
                            <th className="p-4 text-start font-medium">{t('attemptsLabel')}</th>
                            <th className="p-4 text-start font-medium">{t('scoreLabel')}</th>
                            <th className="p-4 text-start font-medium">%</th>
                          </tr>
                        </thead>
                        <tbody>
                          {examResults.attempts.map((a) => (
                            <tr key={a.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--border-subtle)' }}>
                              <td className="p-4">
                                <p className="font-semibold">{a.student_name}</p>
                                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{a.student_email}</p>
                              </td>
                              <td className="p-4 font-mono-num">#{a.attempt_number}</td>
                              <td className="p-4 font-mono-num">{a.score} / {a.max_score}</td>
                              <td className="p-4 font-mono-num font-bold">{a.percentage}%</td>
                            </tr>
                          ))}
                          {examResults.attempts.length === 0 && (
                            <tr>
                              <td colSpan={4} className="p-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                                —
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
};
