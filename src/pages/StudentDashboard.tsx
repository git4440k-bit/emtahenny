import React, { useCallback, useEffect, useState } from 'react';
import {
  BookMarked,
  Clock,
  FileCheck2,
  History,
  LayoutDashboard,
  Play,
  Plus,
  TrendingUp,
} from 'lucide-react';
import { DashboardShell } from '../components/DashboardShell';
import { SupportCard } from '../components/SupportCard';
import { useApp } from '../i18n/AppContext';
import { ApiError, apiFetch } from '../lib/api';

interface SubjectRow {
  id: number;
  name_ar: string;
  name_en: string;
  code: string;
  grade_level: string;
  description_ar: string;
  description_en: string;
  is_enrolled: number;
  exam_count: number;
  teacher_names: string | null;
}

interface ExamRow {
  id: number;
  subject_id: number;
  title: string;
  description: string;
  lang: 'ar' | 'en';
  duration_minutes: number;
  max_attempts: number;
  opens_at: number | null;
  closes_at: number | null;
  subject_name_ar: string;
  subject_name_en: string;
  teacher_name: string;
  question_count: number;
  attempts_used: number;
  best_percentage: number | null;
  active_attempt_id: number | null;
}

interface LessonProgressRow {
  lesson_id: number;
  subject_id: number;
  title_ar: string;
  title_en: string;
  subject_name_ar: string;
  subject_name_en: string;
  answered_count: number;
  correct_count: number;
  mastery_percentage: number;
}

interface AttemptRow {
  id: number;
  exam_id: number;
  attempt_number: number;
  status: string;
  score: number;
  max_score: number;
  percentage: number;
  submitted_at: number;
  exam_title: string;
  subject_name_ar: string;
  subject_name_en: string;
}

interface DashboardPayload {
  subjects: SubjectRow[];
  exams: ExamRow[];
  lesson_progress: LessonProgressRow[];
  recent_attempts: AttemptRow[];
  server_now: number;
}

export const StudentDashboard: React.FC = () => {
  const { lang, navigate, t, user } = useApp();
  const [activeTab, setActiveTab] = useState('overview');
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [catalogStage, setCatalogStage] = useState('all');

  const loadDashboard = useCallback(async () => {
    try {
      setErrorMsg('');
      const res = await apiFetch<DashboardPayload>('/api/student/dashboard');
      setData(res);
    } catch (err) {
      setErrorMsg(err instanceof ApiError && err.messageAr ? err.messageAr : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function toggleEnroll(subject: SubjectRow) {
    setBusyId(subject.id);
    setErrorMsg('');
    try {
      if (subject.is_enrolled) {
        await apiFetch(`/api/student/enrollments/${subject.id}`, { method: 'DELETE' });
      } else {
        await apiFetch('/api/student/enrollments', {
          method: 'POST',
          body: JSON.stringify({ subject_id: subject.id }),
        });
      }
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof ApiError && err.messageAr ? err.messageAr : 'Action failed');
    } finally {
      setBusyId(null);
    }
  }

  async function handleStartExam(examId: number) {
    setBusyId(examId);
    setErrorMsg('');
    try {
      const res = await apiFetch<{ attempt_id: number }>(`/api/student/exams/${examId}/start`, {
        method: 'POST',
      });
      navigate(`/exams/${res.attempt_id}/take`);
    } catch (err) {
      setErrorMsg(err instanceof ApiError && err.messageAr ? err.messageAr : 'Cannot start exam');
    } finally {
      setBusyId(null);
    }
  }

  const enrolledCount = data?.subjects.filter((s) => s.is_enrolled === 1).length ?? 0;
  const completedCount = data?.recent_attempts.length ?? 0;
  const avgScore =
    completedCount > 0
      ? Math.round(
          (data!.recent_attempts.reduce((acc, a) => acc + a.percentage, 0) / completedCount) * 10
        ) / 10
      : 0;
  const weakLessonsCount = data?.lesson_progress.filter((l) => l.mastery_percentage < 60).length ?? 0;
  const catalogSubjects = (data?.subjects ?? []).filter((subject) => catalogStage === 'all' || subject.grade_level.startsWith(catalogStage));

  const tabs = [
    { id: 'overview', label: t('studentOverview'), icon: <LayoutDashboard className="w-4 h-4" strokeWidth={1.6} /> },
    { id: 'exams', label: t('studentExams'), icon: <FileCheck2 className="w-4 h-4" strokeWidth={1.6} /> },
    { id: 'catalog', label: t('studentCatalog'), icon: <BookMarked className="w-4 h-4" strokeWidth={1.6} /> },
    { id: 'history', label: t('studentHistory'), icon: <History className="w-4 h-4" strokeWidth={1.6} /> },
  ];

  const renderExamCard = (exam: ExamRow) => {
    const canStart = exam.active_attempt_id !== null || exam.attempts_used < exam.max_attempts;
    return (
      <div
        key={exam.id}
        className="student-exam-card rounded-xl border p-5 flex flex-col justify-between gap-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span
              className="px-2.5 py-0.5 rounded-md border font-medium"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {lang === 'ar' ? exam.subject_name_ar : exam.subject_name_en}
            </span>
            <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
              {exam.lang.toUpperCase()}
            </span>
          </div>

          <h3 className="text-base font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
            {exam.title}
          </h3>
          {exam.description && (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {exam.description}
            </p>
          )}
        </div>

        <div className="space-y-3 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="grid grid-cols-3 gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <div>
              <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {t('durationMins')}
              </span>
              <span className="font-mono-num font-semibold flex items-center gap-1 mt-0.5">
                <Clock className="w-3.5 h-3.5" strokeWidth={1.6} />
                {exam.duration_minutes}
              </span>
            </div>
            <div>
              <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {t('attemptsLabel')}
              </span>
              <span className="font-mono-num font-semibold mt-0.5 block">
                {exam.attempts_used} / {exam.max_attempts}
              </span>
            </div>
            <div>
              <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {t('bestScoreLabel')}
              </span>
              <span className="font-mono-num font-semibold mt-0.5 block">
                {exam.best_percentage !== null ? `${exam.best_percentage}%` : '—'}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={!canStart || busyId === exam.id}
            onClick={() => void handleStartExam(exam.id)}
            className="student-start-exam w-full h-10 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
            style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}
          >
            <Play className="w-3.5 h-3.5" strokeWidth={1.8} />
            <span>
              {exam.active_attempt_id !== null
                ? t('resumeExam')
                : canStart
                  ? t('startExam')
                  : t('maxAttemptsUsed')}
            </span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <DashboardShell
      layout="topnav"
      title={t('dashboard')}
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

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl border"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-8 animate-fade">
          {activeTab === 'overview' && (
            <>
              <section className="student-welcome relative overflow-hidden rounded-2xl border p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="relative z-10 space-y-2">
                  <span className="student-eyebrow inline-flex items-center gap-2 text-xs font-bold"><span className="student-eyebrow-dot" />{lang === 'ar' ? 'مساحتك الدراسية' : 'Your study space'}</span>
                  <h2 className="text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? `أهلاً بعودتك، ${user?.name ?? ''}` : `Welcome back, ${user?.name ?? ''}`}</h2>
                  <p className="max-w-xl text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{lang === 'ar' ? 'تابع تقدمك، واختر امتحانك القادم بخطوة واحدة.' : 'Review your progress and jump into your next exam.'}</p>
                </div>
                <button type="button" onClick={() => setActiveTab('exams')} className="student-welcome-cta relative z-10 inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold text-white cursor-pointer"><Play className="h-4 w-4" fill="currentColor" />{lang === 'ar' ? 'استكشف الامتحانات' : 'Explore exams'}</button>
              </section>

              {/* 4 Stat Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: t('enrolledSubjects'), value: enrolledCount, icon: BookMarked, accent: '#818cf8' },
                  { label: t('completedExamsCount'), value: completedCount, icon: FileCheck2, accent: '#22d3ee' },
                  { label: t('averageScore'), value: `${avgScore}%`, icon: TrendingUp, accent: '#a78bfa' },
                  { label: t('lessonsNeedingReview'), value: weakLessonsCount, icon: History, accent: '#f59e0b' },
                ].map((stat, i) => (
                  <div
                    key={i}
                    className="student-stat-card rounded-xl border p-4 sm:p-5 space-y-3"
                    style={{ '--stat-accent': stat.accent, backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' } as React.CSSProperties}
                  >
                    <div className="flex items-start justify-between gap-2"><p className="text-xs font-medium leading-relaxed" style={{ color: 'var(--text-muted)' }}>{stat.label}</p><span className="student-stat-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"><stat.icon className="h-4 w-4" strokeWidth={1.8} /></span></div>
                    <p className="student-stat-value text-2xl sm:text-3xl font-bold font-mono-num" style={{ color: 'var(--text-primary)' }}>{stat.value}</p>
                  </div>
                ))}
              </div>

              {/* Lesson Mastery & Weak Points */}
              <section
                className="student-progress-section rounded-2xl border p-5 sm:p-6 space-y-5"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="student-section-icon flex h-10 w-10 items-center justify-center rounded-xl"><TrendingUp className="w-5 h-5" strokeWidth={1.8} /></span>
                    <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {t('lessonProgressTitle')}
                    </h2>
                  </div>
                </div>

                {(data?.lesson_progress.length ?? 0) === 0 ? (
                  <p className="text-sm py-4" style={{ color: 'var(--text-muted)' }}>
                    {t('lessonProgressEmpty')}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {data!.lesson_progress.map((lp) => {
                      const badge =
                        lp.mastery_percentage < 60
                          ? t('needsReviewBadge')
                          : lp.mastery_percentage >= 80
                            ? t('masteredBadge')
                            : t('goodProgressBadge');
                      return (
                        <div
                          key={lp.lesson_id}
                          className="student-mastery-card rounded-xl border p-4 space-y-2.5"
                          style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                {lang === 'ar' ? lp.subject_name_ar : lp.subject_name_en}
                              </p>
                              <h3 className="text-sm font-semibold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                                {lang === 'ar' ? lp.title_ar : lp.title_en}
                              </h3>
                            </div>
                            <span
                              className="text-[11px] font-semibold px-2 py-0.5 rounded border shrink-0"
                              style={{
                                backgroundColor: 'var(--bg-elevated)',
                                borderColor:
                                  lp.mastery_percentage < 60 ? 'var(--border-strong)' : 'var(--border-subtle)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              {badge}
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs font-mono-num">
                              <span style={{ color: 'var(--text-muted)' }}>
                                {lp.correct_count} / {lp.answered_count}
                              </span>
                              <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
                                {lp.mastery_percentage}%
                              </span>
                            </div>
                            <div
                              className="w-full h-1.5 rounded-full overflow-hidden"
                              style={{ backgroundColor: 'var(--bg-elevated)' }}
                            >
                              <div
                                className="h-full rounded-full transition-[width] duration-500"
                                style={{
                                  width: `${lp.mastery_percentage}%`,
                                  background: lp.mastery_percentage < 60 ? 'linear-gradient(90deg,#f59e0b,#fbbf24)' : 'linear-gradient(90deg,#6366f1,#22d3ee)',
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Available Exams Preview */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {t('studentExams')}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('catalog')}
                    className="text-xs font-semibold flex items-center gap-1 cursor-pointer hover:underline"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t('studentCatalog')}</span>
                  </button>
                </div>

                {(data?.exams.length ?? 0) === 0 ? (
                  <div
                    className="rounded-xl border p-6 text-sm"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                  >
                    {t('noExamsEnrolled')}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {data!.exams.slice(0, 6).map(renderExamCard)}
                  </div>
                )}
              </section>
            </>
          )}

          {activeTab === 'exams' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                {t('studentExams')}
              </h2>
              {(data?.exams.length ?? 0) === 0 ? (
                <div
                  className="rounded-xl border p-6 text-sm"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                >
                  {t('noExamsEnrolled')}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {data!.exams.map(renderExamCard)}
                </div>
              )}
            </div>
          )}

          {activeTab === 'catalog' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                {t('studentCatalog')}
              </h2>
              <div className="flex flex-wrap gap-2" role="group" aria-label={lang === 'ar' ? 'تصفية المواد حسب المرحلة' : 'Filter subjects by grade'}>
                {['all', 'الصف الأول الثانوي', 'الصف الثاني الثانوي', 'الصف الثالث الثانوي'].map((stage) => {
                  const active = catalogStage === stage;
                  const label = stage === 'all'
                    ? (lang === 'ar' ? 'كل المراحل' : 'All grades')
                    : (lang === 'ar' ? stage : stage === 'الصف الأول الثانوي' ? 'Grade 10' : stage === 'الصف الثاني الثانوي' ? 'Grade 11' : 'Grade 12');
                  return <button key={stage} type="button" aria-pressed={active} onClick={() => setCatalogStage(stage)} className="stage-filter-tab rounded-full border px-4 py-2 text-xs font-semibold transition-all cursor-pointer" style={{ backgroundColor: active ? 'var(--primary)' : 'var(--bg-surface)', color: active ? 'var(--primary-fg)' : 'var(--text-secondary)', borderColor: active ? 'var(--primary)' : 'var(--border-subtle)' }}>{label}</button>;
                })}
                <span className="self-center ms-auto text-xs" style={{ color: 'var(--text-muted)' }}>{catalogSubjects.length} {lang === 'ar' ? 'مادة' : 'subjects'}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {catalogSubjects.map((subj) => {
                  const enrolled = subj.is_enrolled === 1;
                  return (
                    <div
                      key={subj.id}
                      className="student-catalog-card rounded-xl border p-5 flex flex-col justify-between gap-4"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-xs font-mono-num px-2 py-0.5 rounded border"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            {subj.code}
                          </span>
                          {enrolled && (
                            <span
                              className="text-xs font-semibold px-2.5 py-0.5 rounded-full"
                              style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}
                            >
                              {t('enrolledBadge')}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>{subj.grade_level}</p>
                        <h3 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {lang === 'ar' ? subj.name_ar : subj.name_en}
                        </h3>
                        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                          {lang === 'ar' ? subj.description_ar : subj.description_en}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                        <span className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
                          {subj.exam_count} {t('examsCountLabel')}
                        </span>
                        <button
                          type="button"
                          disabled={busyId === subj.id}
                          onClick={() => void toggleEnroll(subj)}
                          className="h-9 px-4 rounded-lg text-xs font-semibold border cursor-pointer transition-colors"
                          style={{
                            backgroundColor: enrolled ? 'var(--bg-elevated)' : 'var(--primary)',
                            color: enrolled ? 'var(--text-primary)' : 'var(--primary-fg)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          {enrolled ? t('unenrollAction') : t('enrollAction')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                {t('studentHistory')}
              </h2>
              <div
                className="rounded-xl border overflow-hidden"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-start">
                    <thead>
                      <tr className="border-b text-xs" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                        <th className="p-4 text-start font-medium">{t('studentExams')}</th>
                        <th className="p-4 text-start font-medium">{t('scoreLabel')}</th>
                        <th className="p-4 text-start font-medium">%</th>
                        <th className="p-4 text-end font-medium" />
                      </tr>
                    </thead>
                    <tbody>
                      {(data?.recent_attempts ?? []).map((att) => (
                        <tr key={att.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--border-subtle)' }}>
                          <td className="p-4">
                            <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                              {att.exam_title}
                            </p>
                            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                              {lang === 'ar' ? att.subject_name_ar : att.subject_name_en}
                            </p>
                          </td>
                          <td className="p-4 font-mono-num" style={{ color: 'var(--text-secondary)' }}>
                            {att.score} / {att.max_score}
                          </td>
                          <td className="p-4 font-mono-num font-bold" style={{ color: 'var(--text-primary)' }}>
                            {att.percentage}%
                          </td>
                          <td className="p-4 text-end">
                            <button
                              type="button"
                              onClick={() => navigate(`/attempts/${att.id}/result`)}
                              className="h-8 px-3 rounded-lg border text-xs font-semibold cursor-pointer"
                              style={{
                                backgroundColor: 'var(--bg-elevated)',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              {t('resultTitle')}
                            </button>
                          </td>
                        </tr>
                      ))}
                      {(data?.recent_attempts.length ?? 0) === 0 && (
                        <tr>
                          <td colSpan={4} className="p-6 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                            {t('lessonProgressEmpty')}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
};
