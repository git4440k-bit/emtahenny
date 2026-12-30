import React, { useEffect, useState } from 'react';
import { AlertCircle, BookOpen } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { NavbarControls } from '../components/NavbarControls';
import { SupportCard } from '../components/SupportCard';
import { useApp, type UserSession } from '../i18n/AppContext';
import { ApiError, apiFetch } from '../lib/api';

interface RegisterSubject { id: number; name_ar: string; name_en: string; grade_level: string }

export const AuthPage: React.FC<{ mode: 'login' | 'register' | 'teacher-register' }> = ({ mode }) => {
  const { lang, navigate, setUser, t } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [preferredLang, setPreferredLang] = useState<'ar' | 'en'>(lang);
  const [subjects, setSubjects] = useState<RegisterSubject[]>([]);
  const [subjectIds, setSubjectIds] = useState<number[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const isRegister = mode !== 'login';
  const isTeacherRegister = mode === 'teacher-register';

  useEffect(() => {
    if (!isTeacherRegister) return;
    apiFetch<{ subjects: RegisterSubject[] }>('/api/public/overview')
      .then((data) => setSubjects(data.subjects))
      .catch(() => setErrorMsg(lang === 'ar' ? 'تعذر تحميل قائمة المواد' : 'Could not load subjects'));
  }, [isTeacherRegister, lang]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : isTeacherRegister ? '/api/auth/register-teacher' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { email, password }
          : { name, email, password, preferred_lang: preferredLang, ...(isTeacherRegister ? { subject_ids: subjectIds } : {}) };

      const res = await apiFetch<{ user: UserSession }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setUser(res.user);
      const dest =
        res.user.role === 'admin' ? '/admin' : res.user.role === 'teacher' ? '/teacher' : '/student';
      navigate(dest);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(lang === 'ar' && err.messageAr ? err.messageAr : err.message);
      } else {
        setErrorMsg(lang === 'ar' ? 'تعذر الاتصال بالخادم' : 'Unable to reach server');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <header
        className="border-b"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <BrandLogo onClick={() => navigate('/')} />
          <NavbarControls />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md space-y-5 animate-enter">
          <div
            className="rounded-2xl border p-6 sm:p-7 space-y-6"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="space-y-1.5">
              <h1 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                {mode === 'login' ? t('authLoginTitle') : isTeacherRegister ? (lang === 'ar' ? 'إنشاء حساب معلم' : 'Create a teacher account') : t('authRegisterTitle')}
              </h1>
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                {mode === 'login' ? t('authLoginSub') : isTeacherRegister ? (lang === 'ar' ? 'سجّل واختر المواد التي ستدير أسئلتها وامتحاناتها.' : 'Register and choose the subjects whose questions and exams you will manage.') : t('authRegisterSub')}
              </p>
            </div>

            {errorMsg && (
              <div
                className="rounded-xl border p-3.5 flex items-start gap-2.5 text-xs sm:text-sm"
                style={{
                  backgroundColor: 'var(--danger-bg)',
                  borderColor: 'var(--danger)',
                  color: 'var(--text-primary)',
                }}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              {isRegister && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    {t('fullNameLabel')}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border text-sm focus:outline-none"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  {t('emailLabel')}
                </label>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full h-10 px-3 rounded-lg border text-sm focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  {t('passwordLabel')}
                </label>
                <input
                  type="password"
                  required
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border text-sm focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              {isRegister && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    {t('preferredLangLabel')}
                  </label>
                  <select
                    value={preferredLang}
                    onChange={(e) => setPreferredLang(e.target.value === 'en' ? 'en' : 'ar')}
                    className="w-full h-10 px-3 rounded-lg border text-sm focus:outline-none"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <option value="ar">العربية (RTL)</option>
                    <option value="en">English (LTR)</option>
                  </select>
                </div>
              )}

              {isTeacherRegister && (
                <fieldset className="space-y-2.5" disabled={submitting}>
                  <legend className="mb-2 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    {lang === 'ar' ? 'اختر المواد التي تدرّسها' : 'Choose your subjects'}
                  </legend>
                  <div className="max-h-56 space-y-2 overflow-y-auto pe-1">
                    {subjects.map((subject) => {
                      const checked = subjectIds.includes(subject.id);
                      return (
                        <label key={subject.id} className="flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors" style={{ backgroundColor: checked ? 'var(--selection-bg)' : 'var(--bg-input)', borderColor: checked ? 'var(--primary)' : 'var(--border-subtle)' }}>
                          <input type="checkbox" checked={checked} onChange={() => setSubjectIds((current) => checked ? current.filter((id) => id !== subject.id) : [...current, subject.id])} />
                          <BookOpen className="h-4 w-4 shrink-0" style={{ color: 'var(--primary)' }} />
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? subject.name_ar : subject.name_en}</span>
                            <span className="mt-0.5 block text-[11px]" style={{ color: 'var(--text-muted)' }}>{subject.grade_level}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  {subjectIds.length === 0 && <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{lang === 'ar' ? 'اختر مادة واحدة على الأقل لإكمال التسجيل.' : 'Select at least one subject to continue.'}</p>}
                </fieldset>
              )}

              <button
                type="submit"
                disabled={submitting || (isTeacherRegister && subjectIds.length === 0)}
                className="w-full h-10 rounded-lg text-sm font-semibold cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}
              >
                {submitting ? '...' : mode === 'login' ? t('submitLogin') : isTeacherRegister ? (lang === 'ar' ? 'إنشاء حساب المعلم' : 'Create teacher account') : t('submitRegister')}
              </button>
            </form>

            <div className="pt-3 border-t text-center" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => navigate(mode === 'login' ? '/register' : '/login')}
                className="text-xs font-semibold cursor-pointer hover:underline"
                style={{ color: 'var(--text-secondary)' }}
              >
                {mode === 'login' ? t('noAccountYet') : t('haveAccountAlready')}
              </button>
              {mode === 'register' && <button type="button" onClick={() => navigate('/teacher-register')} className="mt-3 block w-full text-xs font-semibold hover:underline" style={{ color: 'var(--primary)' }}>{lang === 'ar' ? 'هل أنت معلم؟ أنشئ حساب معلم' : 'Are you a teacher? Create a teacher account'}</button>}
              {isTeacherRegister && <button type="button" onClick={() => navigate('/register')} className="mt-3 block w-full text-xs font-semibold hover:underline" style={{ color: 'var(--text-secondary)' }}>{lang === 'ar' ? 'إنشاء حساب طالب بدلاً من ذلك' : 'Create a student account instead'}</button>}
            </div>
          </div>

          <SupportCard compact />
        </div>
      </main>
    </div>
  );
};
