import React from 'react';
import { BookOpen, Check, Circle, Clock3, Sparkles, TrendingUp } from 'lucide-react';
import { useApp } from '../i18n/AppContext';

export const HeroOrbitStage: React.FC = () => {
  const { lang, dir } = useApp();
  const isArabic = lang === 'ar';

  return (
    <section
      className="hero-orbit-stage hero-dashboard-preview relative overflow-hidden rounded-2xl border"
      aria-label={isArabic ? 'معاينة لوحة الامتحان والتقدم' : 'Exam and progress dashboard preview'}
      dir={dir}
    >
      <div className="hero-preview-orbit" aria-hidden="true" />
      <header className="hero-preview-header flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="hero-preview-brand grid h-11 w-11 shrink-0 place-items-center rounded-xl">
            <BookOpen className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
              {isArabic ? 'مساحتك الدراسية' : 'Your learning space'}
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              {isArabic ? 'امتحنّي · متابعة ذكية لتقدمك' : 'Emtahenny · progress at a glance'}
            </p>
          </div>
        </div>
        <span className="hero-preview-live inline-flex items-center gap-2 rounded-full border px-3 py-2 text-[11px] font-semibold">
          <span aria-hidden="true" />{isArabic ? 'جاهز للبدء' : 'Ready to begin'}
        </span>
      </header>

      <article className="hero-preview-exam rounded-2xl border p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="hero-preview-subject rounded-md px-2.5 py-1 text-[11px] font-semibold">
              {isArabic ? 'الفيزياء' : 'Physics'}
            </span>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {isArabic ? 'تدريب على الدرس' : 'Lesson practice'}
            </span>
          </div>
          <span className="hero-preview-timer inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold font-mono-num">
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />24:15
          </span>
        </div>

        <p className="mt-5 text-sm font-bold leading-7 sm:text-base" style={{ color: 'var(--text-primary)' }}>
          {isArabic
            ? 'إذا كان فرق الجهد 20 فولت والمقاومة 10 أوم، فما شدة التيار؟'
            : 'With 20 volts across a 10 ohm resistor, what is the current?'}
        </p>
        <div className="mt-4 text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>I = V / R</div>

        <div className="mt-4 grid grid-cols-2 gap-2.5" aria-label={isArabic ? 'معاينة الاختيارات' : 'Answer choices preview'}>
          <div className="hero-preview-answer hero-preview-answer-correct flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold">
            <Check className="h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
            <span>{isArabic ? '2 أمبير' : '2 amperes'}</span>
          </div>
          <div className="hero-preview-answer flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium">
            <Circle className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
            <span>{isArabic ? '0.5 أمبير' : '0.5 amperes'}</span>
          </div>
        </div>
      </article>

      <div className="hero-preview-metrics grid grid-cols-2 gap-3">
        <div className="hero-preview-metric rounded-xl border p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{isArabic ? 'إتقان الدروس' : 'Lesson mastery'}</span>
            <TrendingUp className="h-4 w-4" style={{ color: 'var(--accent-blue)' }} aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-end justify-between gap-3">
            <strong className="text-xl font-bold font-mono-num" style={{ color: 'var(--text-primary)' }}>78%</strong>
            <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{isArabic ? 'تحسن هذا الأسبوع' : 'up this week'}</span>
          </div>
          <div className="hero-preview-progress mt-3 h-1.5 overflow-hidden rounded-full">
            <span className="block h-full rounded-full" />
          </div>
        </div>
        <div className="hero-preview-metric rounded-xl border p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{isArabic ? 'خطة المراجعة' : 'Review plan'}</span>
            <Sparkles className="h-4 w-4" style={{ color: 'var(--accent-cyan)' }} aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-end justify-between gap-3">
            <strong className="text-xl font-bold font-mono-num" style={{ color: 'var(--text-primary)' }}>02</strong>
            <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{isArabic ? 'درسان للمراجعة' : 'lessons to review'}</span>
          </div>
          <div className="hero-preview-review mt-3 flex items-center gap-1.5">
            <span /><span /><span />
          </div>
        </div>
      </div>
    </section>
  );
};
