import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, ChevronLeft, GraduationCap } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { Footer } from '../components/Footer';
import { NavbarControls } from '../components/NavbarControls';
import { useApp } from '../i18n/AppContext';
import { apiFetch } from '../lib/api';

interface GradeLesson {
  id: number;
  title_ar: string;
  title_en: string;
  order_index: number;
}

interface GradeSubject {
  id: number;
  name_ar: string;
  name_en: string;
  code: string;
  grade_level: string;
  description_ar: string;
  description_en: string;
  exam_count: number;
  teacher_names: string | null;
  lessons: GradeLesson[];
}

interface GradePayload {
  grade: string;
  subjects: GradeSubject[];
}

const gradeLabels = {
  ar: ['الصف الأول الثانوي', 'الصف الثاني الثانوي', 'الصف الثالث الثانوي'],
  en: ['Grade 10', 'Grade 11', 'Grade 12'],
};

export const GradePage: React.FC<{ grade: number }> = ({ grade }) => {
  const { lang, dir, navigate, user } = useApp();
  const [data, setData] = useState<GradePayload | null>(null);
  const [error, setError] = useState(false);
  const [busySubjectId, setBusySubjectId] = useState<number | null>(null);
  const [actionError, setActionError] = useState('');
  const [selectedTrack, setSelectedTrack] = useState<'science-biology' | 'science-math' | 'literary' | null>(null);
  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;
  const gradeLabel = gradeLabels[lang][grade - 1];

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    apiFetch<GradePayload>(`/api/public/grades/${grade}`)
      .then(setData)
      .catch(() => setError(true));
  }, [grade]);

  if (!gradeLabel) {
    navigate('/');
    return null;
  }

  const totalLessons = data?.subjects.reduce((sum, subject) => sum + subject.lessons.length, 0) ?? 0;
  const trackOptions = [
    { id: 'science-biology' as const, ar: 'علمي علوم', en: 'Science · Biology', descriptionAr: 'الفيزياء والكيمياء والأحياء', descriptionEn: 'Physics, chemistry, and biology', codes: ['PHYS-3', 'CHEM-3', 'BIO-3'] },
    { id: 'science-math' as const, ar: 'علمي رياضة', en: 'Science · Mathematics', descriptionAr: 'الفيزياء والكيمياء والرياضيات', descriptionEn: 'Physics, chemistry, and mathematics', codes: ['PHYS-3', 'CHEM-3', 'MATH-3'] },
    { id: 'literary' as const, ar: 'أدبي', en: 'Literary', descriptionAr: 'التاريخ والجغرافيا والإحصاء', descriptionEn: 'History, geography, and statistics', codes: ['HIST-3', 'GEOG-3', 'STAT-3'] },
  ];
  const subjectGroups = data
    ? grade === 3
      ? [
          {
            id: 'common',
            title: lang === 'ar' ? 'مواد مشتركة' : 'Common subjects',
            subjects: data.subjects.filter((subject) => !subject.grade_level.includes(' · ')),
          },
          ...(selectedTrack ? (() => {
            const selected = trackOptions.find((track) => track.id === selectedTrack)!;
            return [{ id: selected.id, title: lang === 'ar' ? `مواد شعبة ${selected.ar}` : `${selected.en} subjects`, subjects: data.subjects.filter((subject) => selected.codes.includes(subject.code)) }];
          })() : []),
        ].filter((group) => group.subjects.length > 0)
      : [{ id: 'all', title: lang === 'ar' ? 'مواد ودروس المرحلة' : 'Subjects and lessons', subjects: data.subjects }]
    : [];
  async function enterSubject(subject: GradeSubject) {
    if (busySubjectId === subject.id) return;
    setActionError('');
    if (!user) {
      navigate('/register');
      return;
    }
    if (user.role === 'student') {
      setBusySubjectId(subject.id);
      try {
        await apiFetch('/api/student/enrollments', {
          method: 'POST',
          body: JSON.stringify({ subject_id: subject.id }),
        });
        const isLanguage = subject.name_ar.includes('اللغة');
        try {
          sessionStorage.setItem('emtahenny_subject_notice', JSON.stringify({
            subjectId: subject.id,
            ar: isLanguage ? `تم الاشتراك في ${subject.name_ar} بنجاح` : `تم الاشتراك في مادة ${subject.name_ar} بنجاح`,
            en: `You’re enrolled in ${subject.name_en}`,
          }));
        } catch { /* Enrollment is complete even if browser storage is disabled. */ }
        navigate(`/subjects/${subject.id}`);
      } catch {
        setActionError(lang === 'ar' ? 'تعذر إتمام الاشتراك. حدّث الصفحة وحاول مرة أخرى.' : 'Enrollment failed. Refresh and try again.');
      } finally {
        setBusySubjectId(null);
      }
      return;
    }
    navigate(`/subjects/${subject.id}`);
  }

  const renderSubjectCard = (subject: GradeSubject, subjectIndex: number) => (
    <article
      key={subject.id}
      role="link"
      tabIndex={0}
      aria-label={`${lang === 'ar' ? 'ادخل إلى مادة' : 'Enter subject'} ${lang === 'ar' ? subject.name_ar : subject.name_en}`}
      onClick={() => void enterSubject(subject)}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          void enterSubject(subject);
        }
      }}
      className="grade-subject-card rounded-2xl border p-5 flex flex-col cursor-pointer"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', animationDelay: `${subjectIndex * 35}ms` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-mono-num font-semibold" style={{ color: 'var(--primary)' }}>{subject.code}</p>
          <h3 className="mt-2 text-lg font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? subject.name_ar : subject.name_en}</h3>
          {subject.grade_level !== data?.grade && <p className="mt-1 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>{subject.grade_level.replace(`${data?.grade} · `, '')}</p>}
        </div>
        <span className="grade-subject-icon"><BookOpen className="w-5 h-5" /></span>
      </div>
      <p className="mt-3 text-xs leading-6" style={{ color: 'var(--text-muted)' }}>{lang === 'ar' ? subject.description_ar : subject.description_en}</p>
      <div className="mt-4 flex items-center gap-3 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
        <span>{subject.lessons.length} {lang === 'ar' ? 'درس' : 'lessons'}</span>
        <span className="grade-card-separator" />
        <span>{subject.exam_count} {lang === 'ar' ? 'امتحان منشور' : 'published exams'}</span>
      </div>
      <ol className="grade-lesson-list mt-4 pt-4 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
        {subject.lessons.map((lesson) => (
          <li key={lesson.id} className="flex items-start gap-2.5 text-xs leading-5" style={{ color: 'var(--text-secondary)' }}>
            <span className="grade-lesson-index">{String(lesson.order_index).padStart(2, '0')}</span>
            <span>{lang === 'ar' ? lesson.title_ar : lesson.title_en}</span>
          </li>
        ))}
      </ol>
      <button type="button" disabled={busySubjectId === subject.id} onClick={(event) => { event.stopPropagation(); void enterSubject(subject); }} className="grade-subject-cta mt-5 h-10 rounded-xl px-4 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
        {busySubjectId === subject.id
          ? (lang === 'ar' ? 'جارٍ الاشتراك...' : 'Enrolling...')
          : lang === 'ar'
            ? (user ? 'ادخل إلى المادة' : 'سجّل وادخل إلى المادة')
            : (user ? 'Enter subject' : 'Register and enter')}
        <ArrowIcon className="w-4 h-4" />
      </button>
    </article>
  );

  return (
    <div className="min-h-screen flex flex-col grade-page" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <header className="sticky top-0 z-30 border-b backdrop-blur-xl" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <BrandLogo onClick={() => navigate('/')} />
          <div className="flex items-center gap-2">
            <NavbarControls />
            <button type="button" onClick={() => navigate('/')} className="grade-back-button h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer" style={{ color: 'var(--text-secondary)', borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
              <ArrowIcon className="w-4 h-4" />
              <span className="hidden sm:inline">{lang === 'ar' ? 'كل المراحل' : 'All grades'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
        {actionError && <div role="alert" className="rounded-xl border px-4 py-3 text-sm" style={{ color: 'var(--danger)', backgroundColor: 'var(--danger-bg)', borderColor: 'var(--danger)' }}>{actionError}</div>}
        <section className="grade-hero relative overflow-hidden rounded-3xl border p-6 sm:p-10" dir={dir}>
          <div className="relative z-10 max-w-2xl">
            <div className="grade-eyebrow inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold">
              <GraduationCap className="w-4 h-4" />
              {lang === 'ar' ? 'المكتبة الدراسية · مصر' : 'Egyptian secondary library'}
            </div>
            <h1 className="mt-5 text-3xl sm:text-5xl font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>{gradeLabel}</h1>
            <p className="mt-3 text-sm sm:text-base leading-7" style={{ color: 'var(--text-secondary)', paddingTop: '7px' }}>
              {lang === 'ar' ? 'كل المواد والدروس مرتبة في مكان واحد. اختر مادة للبدء في المراجعة والتدريب.' : 'Browse every subject and lesson for this grade, organized in one place.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5 text-xs font-semibold">
              <span className="grade-count-chip"><BookOpen className="w-4 h-4" />{data?.subjects.length ?? '—'} {lang === 'ar' ? 'مادة' : 'subjects'}</span>
              <span className="grade-count-chip"><GraduationCap className="w-4 h-4" />{totalLessons || '—'} {lang === 'ar' ? 'درساً' : 'lessons'}</span>
            </div>
          </div>
          <div className="grade-hero-mark" aria-hidden="true"><span>{String(grade).padStart(2, '0')}</span></div>
        </section>

        <nav className="grade-switcher flex flex-wrap gap-2" aria-label={lang === 'ar' ? 'التنقل بين الصفوف' : 'Browse grades'}>
          {[1, 2, 3].map((gradeNumber) => (
            <button key={gradeNumber} type="button" aria-current={gradeNumber === grade ? 'page' : undefined} onClick={() => navigate(`/grades/${gradeNumber}`)} className={`grade-switch-tab ${gradeNumber === grade ? 'is-active' : ''}`}>
              {gradeLabels[lang][gradeNumber - 1]}
              {gradeNumber === grade && <ChevronLeft className="w-4 h-4" />}
            </button>
          ))}
        </nav>

        {error ? (
          <div className="rounded-2xl border p-6 text-sm" style={{ color: 'var(--text-secondary)', backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            {lang === 'ar' ? 'تعذر تحميل المواد الآن. حدّث الصفحة وحاول مرة أخرى.' : 'Subjects could not be loaded. Refresh and try again.'}
          </div>
        ) : !data ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" aria-label={lang === 'ar' ? 'جاري تحميل المواد' : 'Loading subjects'}>
            {[1, 2, 3].map((item) => <div key={item} className="grade-skeleton h-56 rounded-2xl border" style={{ borderColor: 'var(--border-subtle)' }} />)}
          </div>
        ) : (
          <section className="space-y-4" aria-live="polite">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.16em]" style={{ color: 'var(--primary)' }}>{lang === 'ar' ? 'دليل المواد' : 'Subject directory'}</p>
                <h2 className="mt-1 text-xl sm:text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? 'مواد ودروس المرحلة' : 'Subjects and lessons'}</h2>
              </div>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{data.subjects.length} {lang === 'ar' ? 'مادة ·' : 'subjects ·'} {totalLessons} {lang === 'ar' ? 'درس' : 'lessons'}</span>
            </div>

            {data.subjects.length === 0 ? (
              <div className="rounded-2xl border p-8 text-center" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>{lang === 'ar' ? 'ستظهر المواد هنا عند إضافتها.' : 'Subjects will appear here when they are added.'}</div>
            ) : (
              <div className="space-y-8">
                {grade === 3 && (
                  <div className="grade-track-picker space-y-3" dir={dir}>
                    <div>
                      <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? 'اختر الشعبة الدراسية' : 'Choose your academic track'}</h3>
                      <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>{lang === 'ar' ? 'ستظهر مواد الشعبة التي تختارها في قسم مستقل.' : 'Your selected track’s subjects will appear in a separate section.'}</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="group" aria-label={lang === 'ar' ? 'شعب الصف الثالث الثانوي' : 'Grade 12 tracks'}>
                      {trackOptions.map((track) => (
                        <button key={track.id} type="button" aria-pressed={selectedTrack === track.id} onClick={() => setSelectedTrack(track.id)} className={`grade-track-option ${selectedTrack === track.id ? 'is-active' : ''}`}>
                          <span className="grade-track-option-icon"><GraduationCap className="w-5 h-5" /></span>
                          <span className="min-w-0 text-start">
                            <span className="block text-sm font-bold">{lang === 'ar' ? track.ar : track.en}</span>
                            <span className="mt-1 block text-xs opacity-75">{lang === 'ar' ? track.descriptionAr : track.descriptionEn}</span>
                          </span>
                          <ChevronLeft className="grade-track-option-arrow w-4 h-4" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {subjectGroups.map((group) => (
                  <section key={group.id} className="grade-track-section space-y-3" aria-label={group.title}>
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{group.title}</h3>
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{group.subjects.length} {lang === 'ar' ? 'مواد' : 'subjects'}</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {group.subjects.map(renderSubjectCard)}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
};
