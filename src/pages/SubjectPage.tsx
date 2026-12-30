import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, Clock3, GraduationCap, Settings2, Target, X } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { Footer } from '../components/Footer';
import { NavbarControls } from '../components/NavbarControls';
import { useApp } from '../i18n/AppContext';
import { ApiError, apiFetch } from '../lib/api';

interface SubjectLesson {
  id: number;
  title_ar: string;
  title_en: string;
  order_index: number;
  question_count: number;
}

interface SubjectSummary {
  id: number;
  name_ar: string;
  name_en: string;
  code: string;
  grade_level: string;
  description_ar: string;
  description_en: string;
  exam_count: number;
}

interface SubjectExam {
  id: number;
  title: string;
  description: string;
  duration_minutes: number;
  max_attempts: number;
  lesson_title_ar: string | null;
  lesson_title_en: string | null;
}

interface SubjectPayload {
  subject: SubjectSummary;
  lessons: SubjectLesson[];
  exams: SubjectExam[];
}

export const SubjectPage: React.FC<{ subjectId: number }> = ({ subjectId }) => {
  const { lang, dir, navigate, user } = useApp();
  const [data, setData] = useState<SubjectPayload | null>(null);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState('');
  const [customConfig, setCustomConfig] = useState<{ scope: 'subject' | 'lesson'; lessonId?: number } | null>(null);
  const [selectedLessons, setSelectedLessons] = useState<number[]>([]);
  const [customCount, setCustomCount] = useState(10);
  const [customDifficulty, setCustomDifficulty] = useState<'easy' | 'medium' | 'hard' | 'mixed'>('mixed');
  const [customDuration, setCustomDuration] = useState(30);
  const [startingCustom, setStartingCustom] = useState(false);
  const [customError, setCustomError] = useState('');
  const modalRef = useRef<HTMLDivElement>(null);
  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    apiFetch<SubjectPayload>(`/api/public/subjects/${subjectId}`)
      .then(setData)
      .catch(() => setError(true));

    try {
      const rawNotice = sessionStorage.getItem('emtahenny_subject_notice');
      if (rawNotice) {
        const parsed = JSON.parse(rawNotice) as { subjectId?: number; ar?: string; en?: string };
        if (parsed.subjectId === subjectId) setNotice(lang === 'ar' ? parsed.ar ?? '' : parsed.en ?? '');
        sessionStorage.removeItem('emtahenny_subject_notice');
      }
    } catch {
      sessionStorage.removeItem('emtahenny_subject_notice');
    }
  }, [subjectId, lang]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(''), 4200);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    if (!customConfig) return;
    const previous = document.activeElement as HTMLElement | null;
    const modal = modalRef.current;
    const focusable = modal?.querySelector<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled])');
    focusable?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setCustomConfig(null);
        return;
      }
      if (event.key !== 'Tab' || !modal) return;
      const items = modal.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled])');
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previous?.focus();
    };
  }, [customConfig]);

  function openCustomExam(scope: 'subject' | 'lesson', lessonId?: number) {
    if (!user) {
      navigate('/login');
      return;
    }
    if (user.role !== 'student') {
      navigate('/login');
      return;
    }
    setCustomError('');
    setCustomCount(10);
    setCustomDifficulty('mixed');
    setCustomDuration(30);
    setSelectedLessons(scope === 'lesson' && lessonId ? [lessonId] : (data?.lessons.map((lesson) => lesson.id) ?? []));
    setCustomConfig({ scope, lessonId });
  }

  async function startCustomExam() {
    if (!customConfig || !data) return;
    setStartingCustom(true);
    setCustomError('');
    try {
      const res = await apiFetch<{ attempt_id: number }>('/api/student/custom-exams/start', {
        method: 'POST',
        body: JSON.stringify({
          scope: customConfig.scope,
          subject_id: subjectId,
          lesson_id: customConfig.lessonId,
          lesson_ids: customConfig.scope === 'subject' ? selectedLessons : [customConfig.lessonId],
          count: customCount,
          difficulty: customDifficulty,
          duration_minutes: customDuration,
          lang,
        }),
      });
      navigate(`/exams/${res.attempt_id}/take`);
    } catch (err) {
      setCustomError(err instanceof ApiError && err.messageAr ? err.messageAr : (lang === 'ar' ? 'تعذر بدء الامتحان المخصص' : 'Could not start custom exam'));
    } finally {
      setStartingCustom(false);
    }
  }

  const customAvailableCount = customConfig
    ? customConfig.scope === 'lesson'
      ? data?.lessons.find((lesson) => lesson.id === customConfig.lessonId)?.question_count ?? 0
      : data?.lessons.filter((lesson) => selectedLessons.includes(lesson.id)).reduce((sum, lesson) => sum + lesson.question_count, 0) ?? 0
    : 0;

  return (
    <div className="min-h-screen flex flex-col subject-page" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      {notice && (
        <div className="subject-success-toast" role="status" aria-live="polite" dir={dir}>
          <span className="subject-success-icon"><Check className="w-4 h-4" strokeWidth={2.6} /></span>
          <span>{notice}</span>
        </div>
      )}

      <header className="sticky top-0 z-30 border-b backdrop-blur-xl" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <BrandLogo onClick={() => navigate('/')} />
          <div className="flex items-center gap-2">
            <NavbarControls />
            <button type="button" onClick={() => navigate('/student')} className="grade-back-button h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer" style={{ color: 'var(--text-secondary)', borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
              <ArrowIcon className="w-4 h-4" /><span className="hidden sm:inline">{lang === 'ar' ? 'لوحة الطالب' : 'Student dashboard'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-7">
        {error ? (
          <div className="rounded-2xl border p-7" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
            {lang === 'ar' ? 'تعذر فتح المادة. ارجع إلى صفحة الصف وحاول مرة أخرى.' : 'Could not open this subject. Return to the grade page and try again.'}
          </div>
        ) : !data ? (
          <div className="grade-skeleton h-72 rounded-3xl border" style={{ borderColor: 'var(--border-subtle)' }} />
        ) : (
          <>
            <section className="grade-hero subject-hero relative overflow-hidden rounded-3xl border p-6 sm:p-10" dir={dir}>
              <div className="relative z-10 max-w-3xl">
                <div className="grade-eyebrow inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold"><GraduationCap className="w-4 h-4" />{data.subject.grade_level}</div>
                <p className="mt-5 text-xs font-mono-num font-bold" style={{ color: 'var(--primary)' }}>{data.subject.code}</p>
                <h1 className="mt-2 text-3xl sm:text-5xl font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? data.subject.name_ar : data.subject.name_en}</h1>
                <p className="mt-3 text-sm sm:text-base leading-7" style={{ color: 'var(--text-secondary)' }}>{lang === 'ar' ? data.subject.description_ar : data.subject.description_en}</p>
                <div className="mt-6 flex flex-wrap gap-2.5 text-xs font-semibold">
                  <span className="grade-count-chip"><BookOpen className="w-4 h-4" />{data.lessons.length} {lang === 'ar' ? 'درس' : 'lessons'}</span>
                  <span className="grade-count-chip"><Clock3 className="w-4 h-4" />{data.exams.length} {lang === 'ar' ? 'امتحان متاح' : 'available exams'}</span>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_.8fr] gap-5 items-start">
              <section className="rounded-2xl border p-5 sm:p-7" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-end justify-between gap-3 mb-5">
                  <div><p className="text-xs font-bold uppercase tracking-[.16em]" style={{ color: 'var(--primary)' }}>{lang === 'ar' ? 'خطة الدراسة' : 'Study plan'}</p><h2 className="mt-1 text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? 'الدروس' : 'Lessons'}</h2></div>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{data.lessons.length} {lang === 'ar' ? 'درس' : 'lessons'}</span>
                </div>
                <ol className="subject-page-lessons space-y-2">
                  {data.lessons.map((lesson) => (
                    <li key={lesson.id} className="subject-page-lesson">
                      <span className="grade-lesson-index">{String(lesson.order_index).padStart(2, '0')}</span>
                      <span className="flex-1 text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? lesson.title_ar : lesson.title_en}</span>
                      <button type="button" onClick={() => openCustomExam('lesson', lesson.id)} disabled={lesson.question_count === 0} className="text-xs font-bold rounded-lg px-3 py-2 border cursor-pointer disabled:cursor-not-allowed disabled:opacity-50" style={{ color: 'var(--primary)', borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}>
                        {lang === 'ar' ? 'امتحان الدرس' : 'Lesson exam'}
                      </button>
                    </li>
                  ))}
                </ol>
              </section>

              <aside className="rounded-2xl border p-5 sm:p-6" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <div className="rounded-xl border p-4" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center gap-2"><Target className="w-5 h-5" style={{ color: 'var(--primary)' }} /><h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? 'اختبر قدراتك في المادة' : 'Test your subject ability'}</h2></div>
                  <p className="mt-2 text-xs leading-5" style={{ color: 'var(--text-muted)' }}>{lang === 'ar' ? 'اختر الدروس والصعوبة وعدد الأسئلة والوقت، وستُبنى المحاولة تلقائياً.' : 'Choose lessons, difficulty, question count, and time; your attempt is built automatically.'}</p>
                  <button type="button" onClick={() => openCustomExam('subject')} className="grade-subject-cta w-full mt-4 rounded-xl px-4 py-3 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer">
                    <Settings2 className="w-4 h-4" />
                    {lang === 'ar' ? 'ابدأ امتحان المادة المخصص' : 'Start custom subject exam'}
                  </button>
                </div>
                <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? 'الامتحانات' : 'Exams'}</h2>
                {data.exams.length ? (
                  <div className="mt-4 space-y-3">
                    {data.exams.map((exam) => (
                      <article key={exam.id} className="rounded-xl border p-4" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
                        <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{exam.title}</h3>
                        {(exam.lesson_title_ar || exam.lesson_title_en) && <p className="mt-1 text-xs font-medium" style={{ color: 'var(--primary)' }}>{lang === 'ar' ? `درس: ${exam.lesson_title_ar}` : `Lesson: ${exam.lesson_title_en}`}</p>}
                        {exam.description && <p className="mt-1.5 text-xs leading-5" style={{ color: 'var(--text-muted)' }}>{exam.description}</p>}
                        <p className="mt-3 text-xs" style={{ color: 'var(--text-secondary)' }}>{exam.duration_minutes} {lang === 'ar' ? 'دقيقة' : 'minutes'} · {exam.max_attempts} {lang === 'ar' ? 'محاولات' : 'attempts'}</p>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="subject-no-exams mt-4 rounded-xl border p-4 text-sm leading-6" style={{ color: 'var(--text-muted)', borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}>
                    {lang === 'ar' ? 'لا توجد امتحانات منشورة لهذه المادة حالياً. ستظهر هنا عند إضافتها.' : 'There are no published exams yet. They will appear here when added.'}
                  </div>
                )}
                <button type="button" onClick={() => navigate(user?.role === 'student' ? '/student' : '/login')} className="grade-subject-cta w-full mt-5 rounded-xl px-4 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer">
                  {lang === 'ar' ? (user?.role === 'student' ? 'العودة إلى موادي' : 'تسجيل الدخول') : (user?.role === 'student' ? 'Back to my subjects' : 'Sign in')}
                  <ArrowIcon className="w-4 h-4" />
                </button>
              </aside>
            </div>
          </>
        )}
      </main>
      {customConfig && data && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,.72)' }} onMouseDown={(event) => { if (event.target === event.currentTarget) setCustomConfig(null); }}>
          <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="custom-exam-title" className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border p-5 sm:p-6" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }} dir={dir}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold" style={{ color: 'var(--primary)' }}>{lang === 'ar' ? 'امتحان مخصص' : 'Custom exam'}</p>
                <h2 id="custom-exam-title" className="mt-1 text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{customConfig.scope === 'subject' ? (lang === 'ar' ? 'امتحان المادة' : 'Subject exam') : (lang === 'ar' ? 'امتحان الدرس' : 'Lesson exam')}</h2>
              </div>
              <button type="button" onClick={() => setCustomConfig(null)} aria-label={lang === 'ar' ? 'إغلاق' : 'Close'} className="rounded-lg p-2 border cursor-pointer" style={{ color: 'var(--text-secondary)', borderColor: 'var(--border-subtle)' }}><X className="w-5 h-5" /></button>
            </div>
            {customConfig.scope === 'subject' && (
              <fieldset className="mt-5">
                <legend className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? 'اختر الدروس' : 'Choose lessons'}</legend>
                <div className="mt-3 grid gap-2">
                  {data.lessons.map((lesson) => (
                    <label key={lesson.id} className="flex items-center gap-3 rounded-lg border p-3 cursor-pointer" style={{ borderColor: 'var(--border-subtle)' }}>
                      <input type="checkbox" checked={selectedLessons.includes(lesson.id)} disabled={lesson.question_count === 0} onChange={(event) => setSelectedLessons((current) => event.target.checked ? [...current, lesson.id] : current.filter((id) => id !== lesson.id))} />
                      <span className="flex-1 text-sm" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? lesson.title_ar : lesson.title_en}</span>
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{lesson.question_count} {lang === 'ar' ? 'سؤال' : 'questions'}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>{lang === 'ar' ? 'عدد الأسئلة' : 'Question count'}
                <input type="number" min={1} max={Math.min(50, customAvailableCount)} value={customCount} onChange={(event) => setCustomCount(Number(event.target.value))} className="mt-2 w-full rounded-lg border px-3 py-2.5 text-sm" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              </label>
              <label className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>{lang === 'ar' ? 'الصعوبة' : 'Difficulty'}
                <select value={customDifficulty} onChange={(event) => setCustomDifficulty(event.target.value as typeof customDifficulty)} className="mt-2 w-full rounded-lg border px-3 py-2.5 text-sm" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}>
                  <option value="mixed">{lang === 'ar' ? 'مختلط' : 'Mixed'}</option><option value="easy">{lang === 'ar' ? 'سهل' : 'Easy'}</option><option value="medium">{lang === 'ar' ? 'متوسط' : 'Medium'}</option><option value="hard">{lang === 'ar' ? 'صعب' : 'Hard'}</option>
                </select>
              </label>
              <label className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>{lang === 'ar' ? 'الوقت بالدقائق' : 'Time in minutes'}
                <input type="number" min={5} max={180} value={customDuration} onChange={(event) => setCustomDuration(Number(event.target.value))} className="mt-2 w-full rounded-lg border px-3 py-2.5 text-sm" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              </label>
            </div>
            <p className="mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>{lang === 'ar' ? `متاح حالياً: ${customAvailableCount} سؤال في الاختيارات المحددة.` : `${customAvailableCount} questions currently available for the selected choices.`}</p>
            {customError && <div role="alert" className="mt-4 rounded-lg border p-3 text-sm" style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}>{customError}</div>}
            <button type="button" onClick={() => void startCustomExam()} disabled={startingCustom || customAvailableCount === 0 || (customConfig.scope === 'subject' && selectedLessons.length === 0)} className="grade-subject-cta w-full mt-5 rounded-xl px-4 py-3 text-sm font-bold cursor-pointer disabled:cursor-not-allowed disabled:opacity-50">
              {startingCustom ? (lang === 'ar' ? 'جارٍ إنشاء الامتحان…' : 'Creating exam…') : (lang === 'ar' ? 'ابدأ الامتحان' : 'Start exam')}
            </button>
          </div>
        </div>
      )}
      <Footer />
    </div>
  );
};
