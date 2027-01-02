import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  Layers,
  Mail,
  MessageCircle,
  ShieldCheck,
  Target,
  UserRound,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { Footer } from '../components/Footer';
import { HeroOrbitStage } from '../components/HeroOrbitStage';
import { NavbarControls } from '../components/NavbarControls';
import { SupportCard } from '../components/SupportCard';
import { useApp } from '../i18n/AppContext';
import { apiFetch } from '../lib/api';
import { whatsappUrl } from '../lib/contact';

interface PublicSubject {
  id: number;
  name_ar: string;
  name_en: string;
  code: string;
  grade_level: string;
  description_ar: string;
  description_en: string;
  exam_count: number;
  lesson_count: number;
  teacher_names: string | null;
}

interface PublicOverview {
  subjects: PublicSubject[];
  stats: {
    subjects_count: number;
    exams_count: number;
    questions_count: number;
    students_count: number;
  };
}

export const LandingPage: React.FC = () => {
  const { lang, dir, user, navigate, t, supportContact } = useApp();
  const [overview, setOverview] = useState<PublicOverview | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [previewQuestion, setPreviewQuestion] = useState(0);
  const [overviewAnnouncement, setOverviewAnnouncement] = useState('');
  const [featureAnnouncement, setFeatureAnnouncement] = useState('');
  const [filterAnnouncement, setFilterAnnouncement] = useState('');
  const [selectedStage, setSelectedStage] = useState('all');
  const featureTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  useEffect(() => {
    setOverviewAnnouncement(lang === 'ar' ? 'جاري تحميل بيانات المواد والإحصاءات.' : 'Loading subjects and platform statistics.');
    apiFetch<PublicOverview>('/api/public/overview')
      .then((data) => {
        setOverview(data);
        setOverviewAnnouncement(
          lang === 'ar'
            ? `تم تحميل ${data.stats.subjects_count} مادة و${data.stats.questions_count} سؤال و${data.stats.exams_count} امتحان.`
            : `Loaded ${data.stats.subjects_count} subjects, ${data.stats.questions_count} questions, and ${data.stats.exams_count} exams.`,
        );
      })
      .catch(() => {
        setLoadError(true);
        setOverviewAnnouncement(lang === 'ar' ? 'تعذر تحميل بيانات المواد. خيارات الدعم متاحة.' : 'Subjects could not be loaded. Support options are available.');
      });
  }, [lang]);


  const stageOptions = ['all', 'الصف الأول الثانوي', 'الصف الثاني الثانوي', 'الصف الثالث الثانوي'];
  const stageSummaries = stageOptions.slice(1).map((stage, index) => {
    const subjects = overview?.subjects.filter((subject) => subject.grade_level.startsWith(stage));
    return {
      stage,
      index: index + 1,
      subjects: subjects?.length ?? null,
      lessons: subjects?.reduce((sum, subject) => sum + subject.lesson_count, 0) ?? null,
    };
  });
  const visibleSubjects = selectedStage === 'all'
    ? overview?.subjects ?? []
    : (overview?.subjects ?? []).filter((subject) => subject.grade_level.startsWith(selectedStage));

  const selectStage = (stage: string) => {
    const nextSubjects = stage === 'all'
      ? overview?.subjects ?? []
      : (overview?.subjects ?? []).filter((subject) => subject.grade_level.startsWith(stage));
    const stageLabel = stage === 'all'
      ? (lang === 'ar' ? 'كل المراحل' : 'All stages')
      : lang === 'ar'
        ? stage
        : `Grade ${stageOptions.indexOf(stage) + 9}`;
    setSelectedStage(stage);
    setFilterAnnouncement(
      lang === 'ar'
        ? `${stageLabel}: ${nextSubjects.length} مادة`
        : `${stageLabel}: ${nextSubjects.length} subjects`,
    );
  };

  const featureLabels = [
    lang === 'ar' ? 'إتقان الدروس' : 'Lesson mastery',
    lang === 'ar' ? 'وقت منظم' : 'Focused timing',
    lang === 'ar' ? 'تحليل الأداء' : 'Performance insights',
  ];
  const featureTitles = [
    lang === 'ar' ? 'التقدم يبدأ من درس واحد' : 'Progress starts with one lesson',
    lang === 'ar' ? 'وقت الامتحان تحت السيطرة' : 'Your exam time stays in control',
    lang === 'ar' ? 'مراجعة أذكى بعد كل محاولة' : 'A smarter review after every attempt',
  ];

  const selectFeature = (index: number, moveFocus = false) => {
    setPreviewQuestion(index);
    setFeatureAnnouncement(`${featureLabels[index]} — ${featureTitles[index]}`);
    if (moveFocus) featureTabRefs.current[index]?.focus();
  };

  const handleFeatureKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = dir === 'rtl' ? index - 1 : index + 1;
    if (event.key === 'ArrowLeft') nextIndex = dir === 'rtl' ? index + 1 : index - 1;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = featureLabels.length - 1;
    if (nextIndex === index || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    nextIndex = (nextIndex + featureLabels.length) % featureLabels.length;
    selectFeature(nextIndex, true);
  };

  const dashboardRoute =
    user?.role === 'admin' ? '/admin' : user?.role === 'teacher' ? '/teacher' : '/student';

  return (
    <div className="landing-page min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      {/* Quiet Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-sm"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <BrandLogo onClick={() => navigate('/')} />
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
              <a href="#subjects" className="hover:opacity-80 transition-opacity" style={{ color: 'var(--text-secondary)' }}>
                {t('navSubjects')}
              </a>
              <a href="#workflow" className="hover:opacity-80 transition-opacity" style={{ color: 'var(--text-secondary)' }}>
                {t('navHowItWorks')}
              </a>
              <a href="#support" className="hover:opacity-80 transition-opacity" style={{ color: 'var(--text-secondary)' }}>
                {t('navSupport')}
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <NavbarControls />
            {user ? (
              <button
                type="button"
                onClick={() => navigate(dashboardRoute)}
                className="h-9 px-4 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}
              >
                {t('dashboard')}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="hidden sm:inline-flex h-9 px-3 items-center text-sm font-medium cursor-pointer hover:opacity-80"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {t('login')}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="h-9 px-4 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer transition-opacity hover:opacity-90"
                  style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}
                >
                  {t('register')}
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1">
        {/* Hero Split */}
        <section className="hero-section relative isolate max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-14 lg:pt-20 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6 animate-enter">
              <div
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-medium"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--primary)' }} />
                <span>{t('heroBadge')}</span>
              </div>

              <h1
                className="text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                {t('heroTitle')}
              </h1>

              <p className="text-base sm:text-lg leading-relaxed max-w-xl" style={{ color: 'var(--text-secondary)' }}>
                {t('heroSubtitle')}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => navigate(user ? dashboardRoute : '/register')}
                  className="hero-cta-primary h-11 px-6 rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer transition-all"
                  style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}
                >
                  <span>{user ? t('dashboard') : t('heroPrimaryCta')}</span>
                  <ArrowIcon className="w-4 h-4" strokeWidth={1.8} />
                </button>

                {!user && (
                  <button
                    type="button"
                    onClick={() => navigate('/login')}
                    className="hero-cta-secondary h-11 px-5 rounded-xl border text-sm font-semibold cursor-pointer transition-all"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {t('heroSecondaryCta')}
                  </button>
                )}
                <a
                  href={whatsappUrl(supportContact.phone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hero-cta-secondary h-11 px-5 rounded-xl border text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-all"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  <MessageCircle className="w-4 h-4" />
                  {lang === 'ar' ? 'تواصل مباشر' : 'Contact directly'}
                </a>
              </div>

              {/* Real Stats Strip */}
              {overview?.stats ? (
                <div
                  className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div>
                    <div className="text-xl font-bold font-mono-num" style={{ color: 'var(--text-primary)' }}>
                      {overview.stats.subjects_count}
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {t('statsSubjects')}
                    </div>
                  </div>
                  <div>
                    <div className="text-xl font-bold font-mono-num" style={{ color: 'var(--text-primary)' }}>
                      {overview.stats.questions_count}
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {t('statsQuestions')}
                    </div>
                  </div>
                  <div>
                    <div className="text-xl font-bold font-mono-num" style={{ color: 'var(--text-primary)' }}>
                      {overview.stats.exams_count}
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {t('statsExams')}
                    </div>
                  </div>
                  <div>
                    <div className="text-xl font-bold font-mono-num" style={{ color: 'var(--text-primary)' }}>
                      {overview.stats.students_count}
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {t('statsStudents')}
                    </div>
                  </div>
                </div>
              ) : !loadError ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t hero-stats-skeleton" aria-hidden="true" style={{ borderColor: 'var(--border-subtle)' }}>
                  {[0, 1, 2, 3].map((item) => <div key={item} className="h-10 rounded-lg" />)}
                </div>
              ) : null}
            </div>

            <div className="lg:col-span-6 animate-enter-delay-1">
              <HeroOrbitStage />
            </div>
            </div>

        </section>

        {/* Subjects Section */}
        <section
          id="subjects"
          className="border-t py-14"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl space-y-2 animate-enter-delay-1">
              <h2 className="text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
                {t('subjectsSectionTitle')}
              </h2>
              <p className="text-sm sm:text-base" style={{ color: 'var(--text-muted)' }}>
                {t('subjectsSectionSub')}
              </p>
            </div>

            {loadError ? (
              <SupportCard />
            ) : !overview ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4" aria-hidden="true">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="grade-entry-skeleton min-h-[250px] rounded-2xl border p-6" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="h-10 w-10 rounded-lg" />
                    <div className="mt-7 h-7 w-40 rounded-md" />
                    <div className="mt-3 h-4 w-56 rounded-md" />
                    <div className="mt-8 h-px" />
                    <div className="mt-4 h-4 w-32 rounded-md" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-enter-delay-2">
                {stageSummaries.map(({ stage, index, subjects, lessons }) => (
                  <a
                    key={stage}
                    href={`/grades/${index}`}
                    onClick={(event) => {
                      event.preventDefault();
                      navigate(`/grades/${index}`);
                    }}
                    className={`grade-entry-card grade-entry-card-${index} group relative overflow-hidden rounded-2xl border p-6 sm:p-7 text-start cursor-pointer`}
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="relative z-10 flex items-start justify-between gap-4">
                      <div className="grade-entry-icon"><GraduationCap className="w-6 h-6" strokeWidth={1.8} /></div>
                      <span className="grade-entry-number">0{index}</span>
                    </div>
                    <h3 className="relative z-10 mt-7 text-xl sm:text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? stage : `Grade ${index + 9}`}</h3>
                    <p className="relative z-10 mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>{lang === 'ar' ? 'المواد والدروس والامتحانات الخاصة بالصف' : 'Subjects, lessons, and exams for this grade'}</p>
                    <div className="relative z-10 mt-6 flex items-center justify-between border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div className="flex gap-5 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                        <span>{subjects} {lang === 'ar' ? 'مادة' : 'subjects'}</span>
                        <span>{lessons} {lang === 'ar' ? 'درس' : 'lessons'}</span>
                      </div>
                      <span className="grade-entry-arrow"><ArrowIcon className="w-4 h-4" /></span>
                    </div>
                  </a>
                ))}
              </div>
            )}

            {!loadError && overview && (
              <div className="space-y-5 border-t pt-8" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold uppercase tracking-[.16em]" style={{ color: 'var(--primary)' }}>
                      {lang === 'ar' ? 'دليل المواد' : 'Subject directory'}
                    </p>
                    <h3 className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                      {lang === 'ar' ? 'اختر المرحلة ثم تصفح المواد' : 'Choose a stage, then browse subjects'}
                    </h3>
                  </div>
                  <div className="flex flex-wrap gap-2" role="group" aria-label={lang === 'ar' ? 'تصفية المواد حسب المرحلة' : 'Filter subjects by stage'}>
                    {stageOptions.map((stage) => (
                      <button
                        key={stage}
                        type="button"
                        aria-pressed={selectedStage === stage}
                        onClick={() => selectStage(stage)}
                        className="rounded-lg border px-3.5 py-2.5 text-xs font-semibold cursor-pointer transition-colors"
                        style={{
                          backgroundColor: selectedStage === stage ? 'var(--primary)' : 'var(--bg-surface)',
                          borderColor: selectedStage === stage ? 'var(--primary)' : 'var(--border-subtle)',
                          color: selectedStage === stage ? 'var(--primary-fg)' : 'var(--text-secondary)',
                        }}
                      >
                        {stage === 'all'
                          ? (lang === 'ar' ? 'كل المراحل' : 'All stages')
                          : lang === 'ar'
                            ? stage
                            : `Grade ${stageOptions.indexOf(stage) + 9}`}
                      </button>
                    ))}
                  </div>
                </div>

                {visibleSubjects.length === 0 ? (
                  <div className="rounded-2xl border p-8 text-center" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    {lang === 'ar' ? 'لا توجد مواد في هذه المرحلة حالياً.' : 'No subjects are available for this stage yet.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {visibleSubjects.map((subject) => (
                      <a
                        key={subject.id}
                        href={`/subjects/${subject.id}`}
                        onClick={(event) => {
                          event.preventDefault();
                          navigate(`/subjects/${subject.id}`);
                        }}
                        className="group rounded-2xl border p-5 sm:p-6 flex flex-col min-h-[250px] cursor-pointer transition-all"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="w-10 h-10 rounded-xl border flex items-center justify-center" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--primary)' }}>
                            <BookOpen className="w-5 h-5" strokeWidth={1.7} />
                          </div>
                          <span className="rounded-lg border px-2.5 py-1 text-[11px] font-mono-num font-bold" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)', backgroundColor: 'var(--bg-elevated)' }}>
                            {subject.code}
                          </span>
                        </div>
                        <h4 className="mt-5 text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
                          {lang === 'ar' ? subject.name_ar : subject.name_en}
                        </h4>
                        <p className="mt-2 text-sm leading-relaxed line-clamp-2" style={{ color: 'var(--text-muted)' }}>
                          {lang === 'ar' ? subject.description_ar : subject.description_en}
                        </p>
                        <div className="mt-auto pt-5 flex items-center justify-between gap-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                            <span>{subject.lesson_count} {lang === 'ar' ? 'درس' : 'lessons'}</span>
                            <span>{subject.exam_count} {lang === 'ar' ? 'امتحان' : 'exams'}</span>
                          </div>
                          <span className="shrink-0" style={{ color: 'var(--primary)' }}><ArrowIcon className="w-4 h-4" /></span>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Workflow Section */}
        <section
          id="workflow"
          className="border-t py-14"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
                {t('workflowTitle')}
              </h2>
              <p className="text-sm sm:text-base" style={{ color: 'var(--text-muted)' }}>
                {t('workflowSub')}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 animate-enter-delay-3">
              {[
                {
                  num: '01',
                  icon: <BookOpen className="w-5 h-5" strokeWidth={1.6} />,
                  title: t('step1Title'),
                  desc: t('step1Desc'),
                },
                {
                  num: '02',
                  icon: <Target className="w-5 h-5" strokeWidth={1.6} />,
                  title: t('step2Title'),
                  desc: t('step2Desc'),
                },
                {
                  num: '03',
                  icon: <Layers className="w-5 h-5" strokeWidth={1.6} />,
                  title: t('step3Title'),
                  desc: t('step3Desc'),
                },
              ].map((step) => (
                <div
                  key={step.num}
                  className="feature-card rounded-xl border p-6 space-y-4"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className="w-10 h-10 rounded-lg border flex items-center justify-center"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {step.icon}
                    </div>
                    <span className="text-xs font-mono-num font-semibold" style={{ color: 'var(--text-muted)' }}>
                      {step.num}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {step.title}
                    </h3>
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      {step.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <div
                className="rounded-xl border p-4 flex items-center gap-3 text-xs sm:text-sm"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <ShieldCheck className="w-5 h-5 shrink-0" strokeWidth={1.6} />
                <span>
                  {lang === 'ar'
                    ? 'تصحيح تلقائي دقيق يراعي نسبة السماح في الأسئلة الرقمية ويقبل الأرقام العربية والإنجليزية.'
                    : 'Accurate automatic grading supporting numeric tolerance and both Arabic and English numerals.'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Progress experience showcase */}
        <section className="border-t py-16 sm:py-20" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
              <div className="space-y-3 max-w-2xl">
                <span className="inline-flex rounded-full border px-3 py-1 text-xs font-semibold" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)', backgroundColor: 'var(--bg-surface)' }}>{lang === 'ar' ? 'تجربة مصممة للتقدم' : 'A learning experience built for progress'}</span>
                <h2 className="text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? 'اعرف مستواك… وحدد خطوتك القادمة' : 'Know where you stand and what comes next'}</h2>
                <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text-muted)' }}>{lang === 'ar' ? 'كل محاولة تتحول إلى صورة واضحة عن تقدمك، وقتك، والدروس التي تستحق تركيزك.' : 'Every attempt becomes a clear picture of your progress, timing, and next lessons to review.'}</p>
              </div>
              <div className="flex flex-wrap gap-2" role="tablist" aria-label={lang === 'ar' ? 'مزايا المنصة' : 'Platform features'}>
                {featureLabels.map((label, index) => (
                  <button
                    key={label}
                    ref={(element) => { featureTabRefs.current[index] = element; }}
                    id={`feature-tab-${index}`}
                    type="button"
                    role="tab"
                    aria-selected={previewQuestion === index}
                    aria-controls="feature-panel"
                    tabIndex={previewQuestion === index ? 0 : -1}
                    onClick={() => selectFeature(index)}
                    onKeyDown={(event) => handleFeatureKeyDown(event, index)}
                    className="feature-tab rounded-lg border px-3.5 py-2.5 text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: previewQuestion === index ? 'var(--primary)' : 'var(--bg-surface)', borderColor: previewQuestion === index ? 'var(--primary)' : 'var(--border-subtle)', color: previewQuestion === index ? 'var(--primary-fg)' : 'var(--text-secondary)' }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div
              key={previewQuestion}
              id="feature-panel"
              role="tabpanel"
              aria-labelledby={`feature-tab-${previewQuestion}`}
              tabIndex={0}
              className="feature-slide insight-panel relative overflow-hidden rounded-2xl border p-5 sm:p-8 lg:p-10 grid lg:grid-cols-2 gap-8 items-center"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="space-y-4 relative z-10">
                <div className="inline-flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}><span className="insight-dot" />{lang === 'ar' ? 'ملخصك الدراسي' : 'Your study overview'}</div>
                <h3 className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>{[
                  lang === 'ar' ? 'التقدم يبدأ من درس واحد' : 'Progress starts with one lesson',
                  lang === 'ar' ? 'وقت الامتحان تحت السيطرة' : 'Your exam time stays in control',
                  lang === 'ar' ? 'مراجعة أذكى بعد كل محاولة' : 'A smarter review after every attempt',
                ][previewQuestion]}</h3>
                <p className="text-sm leading-relaxed max-w-lg" style={{ color: 'var(--text-secondary)' }}>{[
                  lang === 'ar' ? 'شاهد نسبة إتقانك لكل باب، وارجع بسهولة إلى الموضوعات التي تحتاج تدريباً إضافياً.' : 'Track mastery by unit and return to the topics that need more practice.',
                  lang === 'ar' ? 'عداد واضح وحفظ تلقائي يتركان تركيزك بالكامل على حل الأسئلة.' : 'A clear timer and automatic saving keep your focus on answering.',
                  lang === 'ar' ? 'نتيجتك تبرز نقاط القوة والموضوعات التي ستفيدك مراجعتها الآن.' : 'Your result highlights strengths and the topics most useful to review next.',
                ][previewQuestion]}</p>
                <div className="flex items-center gap-2 pt-1 text-xs" style={{ color: 'var(--text-muted)' }}><CheckCircle2 className="w-4 h-4" style={{ color: '#818cf8' }} />{lang === 'ar' ? 'تجربة واحدة مترابطة من البداية إلى النتيجة' : 'One connected experience from start to result'}</div>
              </div>
              <div className="insight-demo relative z-10 rounded-2xl border p-5 sm:p-6" style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
                <div className="flex justify-between items-center mb-6"><div><p className="text-xs" style={{ color: 'var(--text-muted)' }}>{lang === 'ar' ? 'الفيزياء · الفصل الأول' : 'Physics · Unit 1'}</p><p className="text-sm font-bold mt-1" style={{ color: 'var(--text-primary)' }}>{[
                  lang === 'ar' ? 'إتقان الدروس' : 'Lesson mastery', lang === 'ar' ? 'جلسة الامتحان' : 'Exam session', lang === 'ar' ? 'تحليل المحاولة' : 'Attempt analysis',
                ][previewQuestion]}</p></div><span className="rounded-lg border px-2.5 py-1 text-xs font-mono-num" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)', backgroundColor: 'var(--bg-surface)' }}>{previewQuestion === 1 ? '24:15' : previewQuestion === 0 ? '78%' : '8 / 10'}</span></div>
                {previewQuestion === 0 ? <div className="space-y-4">{[lang === 'ar' ? 'التيار الكهربي' : 'Electric current', lang === 'ar' ? 'قانون أوم' : 'Ohm’s law', lang === 'ar' ? 'توصيل المقاومات' : 'Resistors'].map((label, index) => <div key={label} className="space-y-2"><div className="flex justify-between text-xs" style={{ color: 'var(--text-secondary)' }}><span>{label}</span><span className="font-mono-num">{[84, 68, 52][index]}%</span></div><div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-elevated)' }}><div className="mastery-bar h-full rounded-full" style={{ width: `${[84, 68, 52][index]}%`, animationDelay: `${index * 120}ms` }} /></div></div>)}</div> : previewQuestion === 1 ? <div className="timer-demo rounded-xl border p-5 flex items-center gap-4" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}><div className="timer-icon flex h-12 w-12 items-center justify-center rounded-xl" style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}><Clock className="w-5 h-5" /></div><div className="flex-1"><div className="text-2xl font-bold font-mono-num" style={{ color: 'var(--text-primary)' }}>24:15</div><div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{lang === 'ar' ? 'الوقت المتبقي · تم حفظ إجاباتك' : 'Time remaining · answers saved'}</div><div className="h-1.5 mt-3 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-elevated)' }}><div className="h-full w-2/3 rounded-full" style={{ backgroundColor: '#818cf8' }} /></div></div></div> : <div className="grid grid-cols-2 gap-3">{[[lang === 'ar' ? 'إجابات صحيحة' : 'Correct answers', '8', '+2'], [lang === 'ar' ? 'الأداء العام' : 'Overall score', '80%', lang === 'ar' ? 'جيد جداً' : 'Great']].map(([label, value, change]) => <div key={label} className="rounded-xl border p-4" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}><p className="text-xs" style={{ color: 'var(--text-muted)' }}>{label}</p><p className="text-2xl font-bold mt-3" style={{ color: 'var(--text-primary)' }}>{value}</p><p className="text-[11px] mt-1" style={{ color: '#a5b4fc' }}>{change}</p></div>)}</div>}
              </div>
            </div>
          </div>
        </section>

        {/* Animated contact card */}
        <section id="support" className="border-t py-14 sm:py-16" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="contact-glow contact-band relative overflow-hidden rounded-2xl border p-6 sm:p-9 flex flex-col md:flex-row md:items-center justify-between gap-6" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <div className="space-y-2">
                <span className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)', backgroundColor: 'var(--bg-elevated)' }}><span className="support-live-dot" />{lang === 'ar' ? 'الدعم متاح لمساعدتك' : 'Support is here to help'}</span>
                <h2 className="text-2xl sm:text-3xl font-bold pt-2" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? 'تواصل مع فريق امتحنّي' : 'Talk to the Emtahenny team'}</h2>
                <p className="text-sm leading-relaxed max-w-lg" style={{ color: 'var(--text-secondary)' }}>{lang === 'ar' ? 'عندك سؤال أو تحتاج مساعدة؟ تواصل مباشرة مع مسؤول المنصة وسنكون معك.' : 'Have a question or need help? Contact the platform team directly.'}</p>
              </div>
              <div className="contact-card flex flex-wrap items-center gap-4 rounded-xl border p-4 sm:px-5" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
                <div className="contact-avatar flex h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}><UserRound className="w-5 h-5" /></div>
                <div className="min-w-36">
                  <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{supportContact.name}</div>
                  <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{lang === 'ar' ? 'فريق الدعم' : 'Support team'}</div>
                </div>
                <a href={whatsappUrl(supportContact.phone)} target="_blank" rel="noopener noreferrer" dir="ltr" className="contact-call ms-auto flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-bold font-mono-num" style={{ backgroundColor: '#16a34a', color: '#fff' }}>
                  <MessageCircle className="w-4 h-4" />{supportContact.phone}
                </a>
                <a href={'mailto:' + supportContact.email} dir="ltr" className="contact-email flex items-center gap-2 rounded-lg border px-4 py-3 text-xs font-semibold" style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}><Mail className="h-4 w-4" />{supportContact.email}</a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{overviewAnnouncement}</div>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{featureAnnouncement}</div>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{filterAnnouncement}</div>
      <Footer />
    </div>
  );
};
