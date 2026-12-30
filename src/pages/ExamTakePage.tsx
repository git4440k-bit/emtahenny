import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  LayoutGrid,
  Send,
  X,
} from 'lucide-react';
import { MathText } from '../components/MathText';
import { SupportCard } from '../components/SupportCard';
import { useApp } from '../i18n/AppContext';
import { ApiError, apiFetch } from '../lib/api';

interface ExamQuestionItem {
  question_id: number;
  order_index: number;
  points: number;
  type: 'mcq' | 'true_false' | 'numeric';
  difficulty: 'easy' | 'medium' | 'hard';
  lang: 'ar' | 'en';
  body: string;
  lesson_title_ar: string;
  lesson_title_en: string;
  choices: { id: number; label: string }[];
  saved_answer: {
    selected_choice_id: number | null;
    tf_answer: number | null;
    numeric_raw: string | null;
    flagged_for_review: number;
  };
}

interface AttemptLoadResponse {
  finished: boolean;
  server_now?: number;
  attempt: {
    id: number;
    exam_id: number;
    attempt_number: number;
    started_at: number;
    effective_end_at: number;
    exam_title: string;
    exam_lang: 'ar' | 'en';
    subject_name_ar: string;
    subject_name_en: string;
  };
  questions?: ExamQuestionItem[];
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const ExamTakePage: React.FC<{ attemptId: number }> = ({ attemptId }) => {
  const { lang, navigate, t } = useApp();
  const [data, setData] = useState<AttemptLoadResponse | null>(null);
  const [answers, setAnswers] = useState<
    Record<
      number,
      {
        selected_choice_id: number | null;
        tf_answer: number | null;
        numeric_raw: string | null;
        flagged_for_review: boolean;
      }
    >
  >({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('saved');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const clockOffsetRef = useRef(0);
  const autoSubmittedRef = useRef(false);
  const numericDebounceRef = useRef<number | null>(null);

  useEffect(() => {
    apiFetch<AttemptLoadResponse>(`/api/student/attempts/${attemptId}`)
      .then((res) => {
        if (res.finished) {
          navigate(`/attempts/${attemptId}/result`);
          return;
        }
        setData(res);
        const initAnswers: typeof answers = {};
        for (const q of res.questions ?? []) {
          initAnswers[q.question_id] = {
            selected_choice_id: q.saved_answer.selected_choice_id,
            tf_answer: q.saved_answer.tf_answer,
            numeric_raw: q.saved_answer.numeric_raw,
            flagged_for_review: Boolean(q.saved_answer.flagged_for_review),
          };
        }
        setAnswers(initAnswers);
        if (res.server_now) {
          clockOffsetRef.current = res.server_now - Date.now();
        }
        setRemainingMs(Math.max(0, res.attempt.effective_end_at - (res.server_now ?? Date.now())));
      })
      .catch((err) => {
        setErrorMsg(err instanceof ApiError && err.messageAr ? err.messageAr : 'Failed to load exam');
      });
  }, [attemptId, navigate]);

  const submitExamNow = useCallback(async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/student/attempts/${attemptId}/submit`, { method: 'POST' });
      navigate(`/attempts/${attemptId}/result`);
    } catch (err) {
      setErrorMsg(err instanceof ApiError && err.messageAr ? err.messageAr : 'Submit failed');
      setSubmitting(false);
    }
  }, [attemptId, navigate, submitting]);

  // Countdown tick synced to server clock
  useEffect(() => {
    if (!data || data.finished) return;
    const interval = window.setInterval(() => {
      const approxServerNow = Date.now() + clockOffsetRef.current;
      const left = Math.max(0, data.attempt.effective_end_at - approxServerNow);
      setRemainingMs(left);
      if (left <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        void submitExamNow();
      }
    }, 500);
    return () => window.clearInterval(interval);
  }, [data, submitExamNow]);

  const persistAnswer = useCallback(
    async (
      questionId: number,
      payload: {
        selected_choice_id: number | null;
        tf_answer: number | null;
        numeric_raw: string | null;
        flagged_for_review: boolean;
      }
    ) => {
      setSaveState('saving');
      try {
        await apiFetch(`/api/student/attempts/${attemptId}/answer`, {
          method: 'PUT',
          body: JSON.stringify({ question_id: questionId, ...payload }),
        });
        setSaveState('saved');
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          navigate(`/attempts/${attemptId}/result`);
          return;
        }
        setSaveState('error');
      }
    },
    [attemptId, navigate]
  );

  const questions = data?.questions ?? [];
  const activeQuestion = questions[currentIdx];

  const isQuestionAnswered = useCallback(
    (q: ExamQuestionItem) => {
      const a = answers[q.question_id];
      if (!a) return false;
      if (q.type === 'mcq') return a.selected_choice_id !== null;
      if (q.type === 'true_false') return a.tf_answer !== null;
      if (q.type === 'numeric') return Boolean(a.numeric_raw && a.numeric_raw.trim().length > 0);
      return false;
    },
    [answers]
  );

  const unansweredIndices = useMemo(
    () =>
      questions
        .map((q, idx) => (!isQuestionAnswered(q) ? idx + 1 : null))
        .filter((x): x is number => x !== null),
    [questions, isQuestionAnswered]
  );

  if (errorMsg) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ backgroundColor: 'var(--bg-canvas)' }}>
        <div className="w-full max-w-lg space-y-4">
          <div
            className="rounded-xl border p-5 text-sm"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--danger)', color: 'var(--text-primary)' }}
          >
            {errorMsg}
          </div>
          <SupportCard />
        </div>
      </div>
    );
  }

  if (!data || !activeQuestion) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-muted)' }}>
        ...
      </div>
    );
  }

  const examDir = data.attempt.exam_lang === 'ar' ? 'rtl' : 'ltr';
  const curAns = answers[activeQuestion.question_id] ?? {
    selected_choice_id: null,
    tf_answer: null,
    numeric_raw: null,
    flagged_for_review: false,
  };

  function updateLocalAndSave(
    next: typeof curAns,
    debounceNumeric = false
  ) {
    const qid = activeQuestion.question_id;
    setAnswers((prev) => ({ ...prev, [qid]: next }));
    if (debounceNumeric) {
      if (numericDebounceRef.current) window.clearTimeout(numericDebounceRef.current);
      setSaveState('saving');
      numericDebounceRef.current = window.setTimeout(() => {
        void persistAnswer(qid, next);
      }, 350);
    } else {
      void persistAnswer(qid, next);
    }
  }

  const NavPrevIcon = examDir === 'rtl' ? ChevronRight : ChevronLeft;
  const NavNextIcon = examDir === 'rtl' ? ChevronLeft : ChevronRight;

  const navigatorContent = (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
        <span>
          {t('answeredCount')}: <strong className="font-mono-num" style={{ color: 'var(--text-primary)' }}>{questions.length - unansweredIndices.length}</strong>
        </span>
        <span>
          {t('remainingCount')}: <strong className="font-mono-num" style={{ color: 'var(--text-primary)' }}>{unansweredIndices.length}</strong>
        </span>
      </div>

      <div className="grid grid-cols-5 gap-2">
        {questions.map((q, idx) => {
          const answered = isQuestionAnswered(q);
          const flagged = Boolean(answers[q.question_id]?.flagged_for_review);
          const isCurrent = idx === currentIdx;
          return (
            <button
              key={q.question_id}
              type="button"
              onClick={() => {
                setCurrentIdx(idx);
                setMobileNavOpen(false);
              }}
              className="relative h-10 rounded-lg border text-xs font-mono-num font-semibold flex items-center justify-center transition-colors cursor-pointer"
              style={{
                backgroundColor: answered ? 'var(--primary)' : 'var(--bg-elevated)',
                color: answered ? 'var(--primary-fg)' : 'var(--text-primary)',
                borderColor: isCurrent ? 'var(--text-primary)' : 'var(--border-subtle)',
                boxShadow: isCurrent ? '0 0 0 2px var(--border-strong)' : 'none',
              }}
            >
              <span>{idx + 1}</span>
              {flagged && (
                <span
                  className="absolute -top-1 -end-1 w-2.5 h-2.5 rounded-full border"
                  style={{
                    backgroundColor: 'var(--text-primary)',
                    borderColor: 'var(--bg-surface)',
                  }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      {/* Focus-Mode Minimal Header */}
      <header
        className="sticky top-0 z-30 border-b"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="text-[11px] font-semibold px-2 py-0.5 rounded border shrink-0"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                {t('focusExamTag')}
              </span>
              <h1 className="text-sm sm:text-base font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                {data.attempt.exam_title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span
              className="hidden sm:inline-flex px-2.5 py-1 rounded-md text-xs font-medium items-center gap-1"
              style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
            >
              {saveState === 'saved' && <Check className="w-3.5 h-3.5" />}
              <span>
                {saveState === 'saving'
                  ? t('saving')
                  : saveState === 'error'
                    ? t('saveFailed')
                    : t('autoSaved')}
              </span>
            </span>

            <span
              className="h-9 px-3 rounded-lg border font-mono-num text-sm font-bold flex items-center gap-1.5"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <Clock className="w-4 h-4" strokeWidth={1.6} />
              <span>{remainingMs !== null ? formatCountdown(remainingMs) : '--:--'}</span>
            </span>

            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="h-9 px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}
            >
              <Send className="w-3.5 h-3.5" strokeWidth={1.8} />
              <span>{t('finishExam')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Question Workspace */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 lg:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Active Question Card */}
          <div className="lg:col-span-8 space-y-5" dir={examDir}>
            <div
              className="rounded-2xl border p-5 sm:p-7 space-y-6 animate-fade"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono-num font-bold text-sm" style={{ color: 'var(--text-primary)' }}>
                    {currentIdx + 1} / {questions.length}
                  </span>
                  <span
                    className="px-2.5 py-0.5 rounded-full border"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {lang === 'ar' ? activeQuestion.lesson_title_ar : activeQuestion.lesson_title_en}
                  </span>
                  <span
                    className="px-2.5 py-0.5 rounded-full border"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    {t(activeQuestion.difficulty)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    updateLocalAndSave({ ...curAns, flagged_for_review: !curAns.flagged_for_review })
                  }
                  className="h-8 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: curAns.flagged_for_review ? 'var(--primary)' : 'var(--bg-elevated)',
                    color: curAns.flagged_for_review ? 'var(--primary-fg)' : 'var(--text-secondary)',
                    borderColor: curAns.flagged_for_review ? 'var(--primary)' : 'var(--border-subtle)',
                  }}
                >
                  <Bookmark className="w-3.5 h-3.5" strokeWidth={1.7} />
                  <span>{curAns.flagged_for_review ? t('flaggedLabel') : t('flagForReview')}</span>
                </button>
              </div>

              <div className="text-base sm:text-lg font-medium leading-loose" style={{ color: 'var(--text-primary)' }}>
                <MathText text={activeQuestion.body} />
              </div>

              {/* Answer Controls */}
              {activeQuestion.type === 'mcq' && (
                <div className="space-y-2.5">
                  {activeQuestion.choices.map((choice) => {
                    const selected = curAns.selected_choice_id === choice.id;
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        onClick={() => updateLocalAndSave({ ...curAns, selected_choice_id: choice.id })}
                        className="w-full text-start px-4 py-3.5 rounded-xl border text-sm sm:text-base font-medium flex items-center justify-between gap-3 transition-colors cursor-pointer"
                        style={{
                          backgroundColor: selected ? 'var(--selection-bg)' : 'var(--bg-input)',
                          borderColor: selected ? 'var(--primary)' : 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <div className="leading-relaxed">
                          <MathText text={choice.label} />
                        </div>
                        <span
                          className="w-5 h-5 rounded-full border flex items-center justify-center shrink-0"
                          style={{
                            borderColor: selected ? 'var(--primary)' : 'var(--border-strong)',
                            backgroundColor: selected ? 'var(--primary)' : 'transparent',
                          }}
                        >
                          {selected && (
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: 'var(--primary-fg)' }}
                            />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {activeQuestion.type === 'true_false' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { val: 1, label: t('trueLabel') },
                    { val: 0, label: t('falseLabel') },
                  ].map((opt) => {
                    const selected = curAns.tf_answer === opt.val;
                    return (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => updateLocalAndSave({ ...curAns, tf_answer: opt.val })}
                        className="h-14 px-5 rounded-xl border text-sm font-semibold flex items-center justify-between cursor-pointer transition-colors"
                        style={{
                          backgroundColor: selected ? 'var(--selection-bg)' : 'var(--bg-input)',
                          borderColor: selected ? 'var(--primary)' : 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <span>{opt.label}</span>
                        <span
                          className="w-4 h-4 rounded-full border"
                          style={{
                            borderColor: selected ? 'var(--primary)' : 'var(--border-strong)',
                            backgroundColor: selected ? 'var(--primary)' : 'transparent',
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              {activeQuestion.type === 'numeric' && (
                <div className="space-y-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={curAns.numeric_raw ?? ''}
                    onChange={(e) => updateLocalAndSave({ ...curAns, numeric_raw: e.target.value }, true)}
                    placeholder={t('numericPlaceholder')}
                    className="w-full h-12 px-4 rounded-xl border font-mono-num text-base focus:outline-none"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              )}
            </div>

            {/* Bottom Prev / Next Bar */}
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="h-10 px-4 rounded-xl border text-sm font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <NavPrevIcon className="w-4 h-4" />
                <span>{t('previousQuestion')}</span>
              </button>

              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden h-10 px-4 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <LayoutGrid className="w-4 h-4" />
                <span>{t('questionNavigator')}</span>
              </button>

              {currentIdx < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                  className="h-10 px-5 rounded-xl text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}
                >
                  <span>{t('nextQuestion')}</span>
                  <NavNextIcon className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  className="h-10 px-5 rounded-xl text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}
                >
                  <Send className="w-4 h-4" />
                  <span>{t('finishExam')}</span>
                </button>
              )}
            </div>
          </div>

          {/* Desktop Sidebar Navigator */}
          <aside
            className="hidden lg:block lg:col-span-4 rounded-2xl border p-5 space-y-4 sticky top-24"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              {t('questionNavigator')}
            </h2>
            {navigatorContent}
          </aside>
        </div>
      </main>

      {/* Mobile Bottom Sheet Navigator */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex items-end">
          <div className="fixed inset-0 bg-black/65" onClick={() => setMobileNavOpen(false)} />
          <div
            className="relative z-10 w-full rounded-t-2xl border-t p-5 space-y-4 max-h-[75vh] overflow-y-auto"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">{t('questionNavigator')}</h2>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 rounded-lg border cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {navigatorContent}
          </div>
        </div>
      )}

      {/* Confirm Submit Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/70" onClick={() => setConfirmOpen(false)} />
          <div
            className="relative z-10 w-full max-w-md rounded-2xl border p-6 space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
              {t('confirmSubmitTitle')}
            </h3>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              {t('confirmSubmitBody')}
            </p>
            {unansweredIndices.length > 0 && (
              <div
                className="rounded-xl border p-3 text-xs space-y-1"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {t('unansweredWarning')}
                </p>
                <p className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                  {unansweredIndices.join(', ')}
                </p>
              </div>
            )}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="h-9 px-4 rounded-lg border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {t('cancelBtn')}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submitExamNow()}
                className="h-9 px-4 rounded-lg text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}
              >
                {submitting ? '...' : t('confirmSubmitBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
