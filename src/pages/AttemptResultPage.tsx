import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Lock, XCircle } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { Footer } from '../components/Footer';
import { MathText } from '../components/MathText';
import { NavbarControls } from '../components/NavbarControls';
import { ScoreRing } from '../components/ScoreRing';
import { SupportCard } from '../components/SupportCard';
import { useApp } from '../i18n/AppContext';
import { ApiError, apiFetch } from '../lib/api';

interface LessonBreakdown {
  lesson_id: number;
  title_ar: string;
  title_en: string;
  total_questions: number;
  correct_count: number;
  total_points: number;
  earned_points: number;
}

interface ReviewItem {
  question_id: number;
  order_index: number;
  points: number;
  type: 'mcq' | 'true_false' | 'numeric';
  lang: 'ar' | 'en';
  body: string;
  lesson_title_ar: string;
  lesson_title_en: string;
  selected_choice_id: number | null;
  tf_answer: number | null;
  numeric_raw: string | null;
  is_correct: boolean;
  earned_points: number;
  choices: { id: number; label: string; is_correct?: number }[];
  explanation: string | null;
  correct_tf: number | null;
  numeric_answer: number | null;
  numeric_tolerance: number | null;
}

interface ResultPayload {
  attempt: {
    id: number;
    exam_id: number;
    attempt_number: number;
    status: string;
    score: number;
    max_score: number;
    percentage: number;
    best_percentage: number;
    exam_title: string;
    exam_lang: 'ar' | 'en';
    subject_name_ar: string;
    subject_name_en: string;
  };
  answers_revealed: boolean;
  lesson_breakdown: LessonBreakdown[];
  items: ReviewItem[];
}

export const AttemptResultPage: React.FC<{ attemptId: number }> = ({ attemptId }) => {
  const { lang, dir, navigate, t } = useApp();
  const [data, setData] = useState<ResultPayload | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const BackArrow = dir === 'rtl' ? ArrowRight : ArrowLeft;

  useEffect(() => {
    apiFetch<ResultPayload>(`/api/student/attempts/${attemptId}/result`)
      .then(setData)
      .catch((err) => {
        setErrorMsg(err instanceof ApiError && err.messageAr ? err.messageAr : 'Failed to load results');
      });
  }, [attemptId]);

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <header
        className="border-b"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <BrandLogo onClick={() => navigate('/student')} compact />
          <div className="flex items-center gap-2.5">
            <NavbarControls />
            <button
              type="button"
              onClick={() => navigate('/student')}
              className="h-9 px-3.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <BackArrow className="w-4 h-4" />
              <span>{t('backToDashboard')}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        {errorMsg ? (
          <div className="space-y-4">
            <div
              className="rounded-xl border p-5 text-sm"
              style={{ backgroundColor: 'var(--danger-bg)', borderColor: 'var(--danger)', color: 'var(--text-primary)' }}
            >
              {errorMsg}
            </div>
            <SupportCard />
          </div>
        ) : !data ? (
          <div className="py-12 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            ...
          </div>
        ) : (
          <>
            {/* Score Summary Card */}
            <section
              className="rounded-2xl border p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6 animate-enter"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="space-y-2 text-center sm:text-start">
                <span
                  className="inline-block text-xs font-medium px-2.5 py-0.5 rounded-md border"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {lang === 'ar' ? data.attempt.subject_name_ar : data.attempt.subject_name_en}
                </span>
                <h1 className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  {data.attempt.exam_title}
                </h1>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-sm pt-1">
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {t('scoreLabel')}:{' '}
                    <strong className="font-mono-num" style={{ color: 'var(--text-primary)' }}>
                      {data.attempt.score} / {data.attempt.max_score}
                    </strong>
                  </span>
                  <span style={{ color: 'var(--text-muted)' }}>
                    {t('bestAttemptNote')}:{' '}
                    <strong className="font-mono-num" style={{ color: 'var(--text-primary)' }}>
                      {data.attempt.best_percentage}%
                    </strong>
                  </span>
                </div>
              </div>

              <ScoreRing percentage={data.attempt.percentage} useSemanticColor />
            </section>

            {/* Lesson Breakdown */}
            <section
              className="rounded-2xl border p-6 space-y-4 animate-enter-delay-1"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <h2 className="text-base sm:text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                {t('lessonBreakdownTitle')}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.lesson_breakdown.map((lb) => {
                  const pct =
                    lb.total_points > 0 ? Math.round((lb.earned_points / lb.total_points) * 100) : 0;
                  return (
                    <div
                      key={lb.lesson_id}
                      className="rounded-xl border p-4 space-y-2"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {lang === 'ar' ? lb.title_ar : lb.title_en}
                        </span>
                        <span className="font-mono-num font-bold" style={{ color: pct >= 60 ? 'var(--success)' : 'var(--danger)' }}>
                          {pct}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: pct >= 60 ? 'var(--success)' : 'var(--danger)',
                          }}
                        />
                      </div>
                      <p className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
                        {lb.correct_count} / {lb.total_questions} {t('questionsUnit')}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Answers Review */}
            <section className="space-y-4 animate-enter-delay-2">
              <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                {t('answersReviewTitle')}
              </h2>

              {!data.answers_revealed && (
                <div
                  className="rounded-xl border p-4 flex items-center gap-3 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>{t('answersHiddenNotice')}</span>
                </div>
              )}

              <div className="space-y-4" dir={data.attempt.exam_lang === 'ar' ? 'rtl' : 'ltr'}>
                {data.items.map((item) => {
                  const statusColor = item.is_correct ? 'var(--success)' : 'var(--danger)';
                  const statusBg = item.is_correct ? 'var(--success-bg)' : 'var(--danger-bg)';

                  const studentChoiceLabel =
                    item.type === 'mcq'
                      ? item.choices.find((c) => c.id === item.selected_choice_id)?.label ?? null
                      : item.type === 'true_false'
                        ? item.tf_answer === 1
                          ? t('trueLabel')
                          : item.tf_answer === 0
                            ? t('falseLabel')
                            : null
                        : item.numeric_raw;

                  const correctLabel = !data.answers_revealed
                    ? null
                    : item.type === 'mcq'
                      ? item.choices.find((c) => c.is_correct === 1)?.label ?? ''
                      : item.type === 'true_false'
                        ? item.correct_tf === 1
                          ? t('trueLabel')
                          : t('falseLabel')
                        : `${item.numeric_answer}${item.numeric_tolerance ? ` (±${item.numeric_tolerance})` : ''}`;

                  return (
                    <div
                      key={item.question_id}
                      className="rounded-2xl border p-5 space-y-4"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num font-bold" style={{ color: 'var(--text-primary)' }}>
                            #{item.order_index}
                          </span>
                          <span style={{ color: 'var(--text-muted)' }}>
                            {lang === 'ar' ? item.lesson_title_ar : item.lesson_title_en}
                          </span>
                        </div>
                        <span
                          className="px-2.5 py-1 rounded-full font-semibold flex items-center gap-1.5"
                          style={{ backgroundColor: statusBg, color: statusColor }}
                        >
                          {item.is_correct ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          <span>{item.is_correct ? t('correctStatus') : t('wrongStatus')}</span>
                          <span className="font-mono-num">
                            ({item.earned_points}/{item.points})
                          </span>
                        </span>
                      </div>

                      <div className="text-base font-medium leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                        <MathText text={item.body} />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                        <div
                          className="rounded-xl border p-3.5 space-y-1"
                          style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                        >
                          <span className="block text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                            {t('yourAnswer')}
                          </span>
                          <div className="font-semibold" style={{ color: statusColor }}>
                            {studentChoiceLabel ? (
                              <MathText text={studentChoiceLabel} />
                            ) : (
                              t('noAnswerGiven')
                            )}
                          </div>
                        </div>

                        {data.answers_revealed && correctLabel !== null && (
                          <div
                            className="rounded-xl border p-3.5 space-y-1"
                            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                          >
                            <span className="block text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                              {t('correctAnswer')}
                            </span>
                            <div className="font-semibold" style={{ color: 'var(--success)' }}>
                              <MathText text={correctLabel} />
                            </div>
                          </div>
                        )}
                      </div>

                      {data.answers_revealed && item.explanation && (
                        <div
                          className="rounded-xl border p-3.5 text-xs sm:text-sm space-y-1"
                          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                        >
                          <span className="block text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                            {t('explanationLabel')}
                          </span>
                          <div className="leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                            <MathText text={item.explanation} />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
};
