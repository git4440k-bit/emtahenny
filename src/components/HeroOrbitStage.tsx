import React from 'react';
import { BrandLogo } from './BrandLogo';
import { MathText } from './MathText';
import { useApp } from '../i18n/AppContext';

export const HeroOrbitStage: React.FC = () => {
  const { lang, dir, navigate, user } = useApp();
  const reviewRoute = user?.role === 'student' ? '/student' : '/login';

  return (
    <section
      className="hero-orbit-stage relative overflow-hidden rounded-2xl border"
      style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
      aria-label={lang === 'ar' ? 'عرض منصة امتحنّي' : 'Emtahenny platform preview'}
      dir={dir}
    >
      <div className="hero-orbit-halo" aria-hidden="true" />
      <div className="hero-logo-center">
        <BrandLogo onClick={() => navigate('/')} />
      </div>

      <article className="hero-example-card hero-card-question" aria-labelledby="hero-question-card-title">
        <span className="hero-example-badge">{lang === 'ar' ? 'مثال' : 'Example'}</span>
        <div className="hero-card-connector" aria-hidden="true" />
        <div className="flex items-center justify-between gap-2">
          <h2 id="hero-question-card-title" className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
            {lang === 'ar' ? 'الفيزياء · سؤال امتحان' : 'Physics · Exam question'}
          </h2>
          <span className="font-mono-num text-[10px]" style={{ color: 'var(--text-muted)' }}>24:15</span>
        </div>
        <p className="mt-3 text-[11px] leading-5" style={{ color: 'var(--text-secondary)' }}>
          {lang === 'ar' ? 'إذا كانت المقاومة 10 أوم والجهد 20 فولت، فما شدة التيار؟' : 'If resistance is 10 Ω and voltage is 20 V, what is current?'}
        </p>
        <div className="mt-2 text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
          <MathText text="I = \frac{V}{R}" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <span className="hero-choice hero-choice-selected">{lang === 'ar' ? '2 أمبير' : '2 A'}</span>
          <span className="hero-choice">{lang === 'ar' ? '0.5 أمبير' : '0.5 A'}</span>
        </div>
      </article>

      <article className="hero-example-card hero-card-level" aria-labelledby="hero-level-card-title">
        <span className="hero-example-badge">{lang === 'ar' ? 'مثال' : 'Example'}</span>
        <div className="hero-card-connector" aria-hidden="true" />
        <h2 id="hero-level-card-title" className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
          {lang === 'ar' ? 'مستواك' : 'Your level'}
        </h2>
        <div className="mt-3 flex items-center gap-3">
          <div className="hero-progress-ring" aria-label={lang === 'ar' ? '78 بالمئة إتقان' : '78 percent mastery'}>
            <span>78%</span>
          </div>
          <p className="text-[11px] leading-5" style={{ color: 'var(--text-secondary)' }}>
            {lang === 'ar' ? 'أداء جيد، وبهذا الإتقان أصبحت قريباً من مستواك المستهدف.' : 'Good performance. You are close to your target level.'}
          </p>
        </div>
      </article>

      <article className="hero-example-card hero-card-weakness" aria-labelledby="hero-weakness-card-title">
        <span className="hero-example-badge">{lang === 'ar' ? 'مثال' : 'Example'}</span>
        <div className="hero-card-connector" aria-hidden="true" />
        <h2 id="hero-weakness-card-title" className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
          {lang === 'ar' ? 'نقاط الضعف' : 'Weak areas'}
        </h2>
        <div className="mt-3 space-y-3">
          {[
            [lang === 'ar' ? 'قانون أوم' : 'Ohm’s law', 68],
            [lang === 'ar' ? 'توصيل المقاومات' : 'Resistors', 52],
          ].map(([label, value]) => (
            <div key={String(label)}>
              <div className="flex justify-between text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                <span>{label}</span><span className="font-mono-num">{value}%</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                <div className="h-full rounded-full" style={{ width: `${value}%`, backgroundColor: '#818cf8' }} />
              </div>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => navigate(reviewRoute)} className="hero-review-button mt-3 w-full rounded-lg px-3 py-2 text-[10px] font-bold cursor-pointer">
          {lang === 'ar' ? 'راجع الدرس' : 'Review lesson'}
        </button>
      </article>
    </section>
  );
};
