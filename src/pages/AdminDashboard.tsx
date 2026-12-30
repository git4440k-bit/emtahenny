import React, { useCallback, useEffect, useState } from 'react';
import { BookMarked, LayoutDashboard, Plus, Trash2, Users } from 'lucide-react';
import { DashboardShell } from '../components/DashboardShell';
import { SupportCard } from '../components/SupportCard';
import { useApp } from '../i18n/AppContext';
import { ApiError, apiFetch } from '../lib/api';

interface AdminSubject {
  id: number;
  name_ar: string;
  name_en: string;
  code: string;
  grade_level: string;
  description_ar: string;
  description_en: string;
  student_count: number;
  exam_count: number;
  teachers: { id: number; name: string; email: string }[];
}

interface AdminTeacher {
  id: number;
  name: string;
  email: string;
  subjects: { id: number; name_ar: string; name_en: string; code: string }[];
}

interface AdminOverview {
  counts: {
    students: number;
    teachers: number;
    subjects: number;
    exams: number;
    completed_attempts: number;
  };
  subjects: AdminSubject[];
  teachers: AdminTeacher[];
}

export const AdminDashboard: React.FC = () => {
  const { lang, t } = useApp();
  const [activeTab, setActiveTab] = useState('overview');
  const [data, setData] = useState<AdminOverview | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Subject form
  const [sNameAr, setSNameAr] = useState('');
  const [sNameEn, setSNameEn] = useState('');
  const [sCode, setSCode] = useState('');
  const [sGrade, setSGrade] = useState('الصف الثالث الثانوي');
  const [sDescAr, setSDescAr] = useState('');

  // Teacher form
  const [tName, setTName] = useState('');
  const [tEmail, setTEmail] = useState('');
  const [tPassword, setTPassword] = useState('');
  const [tSubjectIds, setTSubjectIds] = useState<number[]>([]);

  const loadAdmin = useCallback(async () => {
    try {
      setErrorMsg('');
      const res = await apiFetch<AdminOverview>('/api/admin/overview');
      setData(res);
    } catch (err) {
      setErrorMsg(err instanceof ApiError && err.messageAr ? err.messageAr : 'Failed to load admin console');
    }
  }, []);

  useEffect(() => {
    void loadAdmin();
  }, [loadAdmin]);

  async function handleAddSubject(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    try {
      await apiFetch('/api/admin/subjects', {
        method: 'POST',
        body: JSON.stringify({
          name_ar: sNameAr,
          name_en: sNameEn,
          code: sCode,
          grade_level: sGrade,
          description_ar: sDescAr,
          description_en: sDescAr,
        }),
      });
      setSNameAr('');
      setSNameEn('');
      setSCode('');
      setSDescAr('');
      await loadAdmin();
    } catch (err) {
      setErrorMsg(err instanceof ApiError && err.messageAr ? err.messageAr : 'Failed to create subject');
    }
  }

  async function handleAddTeacher(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    try {
      await apiFetch('/api/admin/teachers', {
        method: 'POST',
        body: JSON.stringify({
          name: tName,
          email: tEmail,
          password: tPassword,
          subject_ids: tSubjectIds,
        }),
      });
      setTName('');
      setTEmail('');
      setTPassword('');
      setTSubjectIds([]);
      await loadAdmin();
    } catch (err) {
      setErrorMsg(err instanceof ApiError && err.messageAr ? err.messageAr : 'Failed to create teacher');
    }
  }

  async function toggleTeacherSubject(teacher: AdminTeacher, subjectId: number) {
    const current = teacher.subjects.map((s) => s.id);
    const next = current.includes(subjectId)
      ? current.filter((id) => id !== subjectId)
      : [...current, subjectId];
    try {
      await apiFetch(`/api/admin/teachers/${teacher.id}/subjects`, {
        method: 'PUT',
        body: JSON.stringify({ subject_ids: next }),
      });
      await loadAdmin();
    } catch (err) {
      setErrorMsg(err instanceof ApiError && err.messageAr ? err.messageAr : 'Update failed');
    }
  }

  const tabs = [
    { id: 'overview', label: t('adminOverview'), icon: <LayoutDashboard className="w-4 h-4" strokeWidth={1.6} /> },
    { id: 'subjects', label: t('adminSubjects'), icon: <BookMarked className="w-4 h-4" strokeWidth={1.6} /> },
    { id: 'teachers', label: t('adminTeachers'), icon: <Users className="w-4 h-4" strokeWidth={1.6} /> },
  ];

  const inputStyle = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border-subtle)',
    color: 'var(--text-primary)',
  };

  return (
    <DashboardShell
      layout="sidebar"
      title={t('adminPanel')}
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

      {!data ? (
        <div className="py-12 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          ...
        </div>
      ) : (
        <div className="space-y-6 animate-fade">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: t('statsStudents'), val: data.counts.students },
                  { label: t('adminTeachers'), val: data.counts.teachers },
                  { label: t('statsSubjects'), val: data.counts.subjects },
                  { label: t('statsExams'), val: data.counts.exams },
                  { label: t('completedExamsCount'), val: data.counts.completed_attempts },
                ].map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border p-5 space-y-1"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                  >
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{c.label}</p>
                    <p className="text-2xl font-bold font-mono-num">{c.val}</p>
                  </div>
                ))}
              </div>
              <SupportCard />
            </div>
          )}

          {activeTab === 'subjects' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={(e) => void handleAddSubject(e)}
                className="lg:col-span-5 rounded-2xl border p-5 space-y-3.5 h-fit"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <h2 className="text-base font-semibold">{t('addSubjectTitle')}</h2>
                <input
                  type="text"
                  required
                  value={sNameAr}
                  onChange={(e) => setSNameAr(e.target.value)}
                  placeholder={t('subjectNameAr')}
                  className="w-full h-10 px-3 rounded-lg border text-sm"
                  style={inputStyle}
                />
                <input
                  type="text"
                  required
                  value={sNameEn}
                  onChange={(e) => setSNameEn(e.target.value)}
                  placeholder={t('subjectNameEn')}
                  className="w-full h-10 px-3 rounded-lg border text-sm"
                  style={inputStyle}
                />
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={sCode}
                  onChange={(e) => setSCode(e.target.value)}
                  placeholder={t('subjectCode')}
                  className="w-full h-10 px-3 rounded-lg border text-sm font-mono-num"
                  style={inputStyle}
                />
                <input
                  type="text"
                  value={sGrade}
                  onChange={(e) => setSGrade(e.target.value)}
                  placeholder={t('gradeLevel')}
                  className="w-full h-10 px-3 rounded-lg border text-sm"
                  style={inputStyle}
                />
                <input
                  type="text"
                  value={sDescAr}
                  onChange={(e) => setSDescAr(e.target.value)}
                  placeholder={t('examDescLabel')}
                  className="w-full h-10 px-3 rounded-lg border text-sm"
                  style={inputStyle}
                />
                <button
                  type="submit"
                  className="w-full h-10 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}
                >
                  <Plus className="w-4 h-4" />
                  <span>{t('addSubjectTitle')}</span>
                </button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                {data.subjects.map((sub) => (
                  <div
                    key={sub.id}
                    className="rounded-xl border p-4 flex items-center justify-between gap-4"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                        <span className="font-mono-num">{sub.code}</span>
                        <span>·</span>
                        <span>{sub.grade_level}</span>
                      </div>
                      <h3 className="text-base font-semibold">
                        {lang === 'ar' ? sub.name_ar : sub.name_en}
                      </h3>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {sub.teachers.map((tc) => tc.name).join('، ') || '—'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void apiFetch(`/api/admin/subjects/${sub.id}`, { method: 'DELETE' }).then(loadAdmin)
                      }
                      className="p-2 rounded-lg border cursor-pointer"
                      style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'teachers' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={(e) => void handleAddTeacher(e)}
                className="lg:col-span-5 rounded-2xl border p-5 space-y-3.5 h-fit"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <h2 className="text-base font-semibold">{t('addTeacherTitle')}</h2>
                <input
                  type="text"
                  required
                  value={tName}
                  onChange={(e) => setTName(e.target.value)}
                  placeholder={t('fullNameLabel')}
                  className="w-full h-10 px-3 rounded-lg border text-sm"
                  style={inputStyle}
                />
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={tEmail}
                  onChange={(e) => setTEmail(e.target.value)}
                  placeholder={t('emailLabel')}
                  className="w-full h-10 px-3 rounded-lg border text-sm"
                  style={inputStyle}
                />
                <input
                  type="password"
                  required
                  dir="ltr"
                  value={tPassword}
                  onChange={(e) => setTPassword(e.target.value)}
                  placeholder={t('passwordLabel')}
                  className="w-full h-10 px-3 rounded-lg border text-sm"
                  style={inputStyle}
                />
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                    {t('assignSubjects')}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {data.subjects.map((sub) => {
                      const active = tSubjectIds.includes(sub.id);
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() =>
                            setTSubjectIds((prev) =>
                              active ? prev.filter((id) => id !== sub.id) : [...prev, sub.id]
                            )
                          }
                          className="px-2.5 py-1 rounded-md border text-xs cursor-pointer"
                          style={{
                            backgroundColor: active ? 'var(--primary)' : 'var(--bg-input)',
                            color: active ? 'var(--primary-fg)' : 'var(--text-secondary)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          {lang === 'ar' ? sub.name_ar : sub.name_en}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full h-10 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}
                >
                  <Plus className="w-4 h-4" />
                  <span>{t('addTeacherTitle')}</span>
                </button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                {data.teachers.map((teacher) => (
                  <div
                    key={teacher.id}
                    className="rounded-xl border p-4 space-y-3"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold">{teacher.name}</h3>
                        <p className="text-xs" dir="ltr" style={{ color: 'var(--text-muted)' }}>
                          {teacher.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void apiFetch(`/api/admin/teachers/${teacher.id}`, { method: 'DELETE' }).then(loadAdmin)
                        }
                        className="p-2 rounded-lg border cursor-pointer"
                        style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {data.subjects.map((sub) => {
                        const active = teacher.subjects.some((s) => s.id === sub.id);
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => void toggleTeacherSubject(teacher, sub.id)}
                            className="px-2.5 py-1 rounded-md border text-xs cursor-pointer transition-colors"
                            style={{
                              backgroundColor: active ? 'var(--primary)' : 'var(--bg-input)',
                              color: active ? 'var(--primary-fg)' : 'var(--text-secondary)',
                              borderColor: 'var(--border-subtle)',
                            }}
                          >
                            {lang === 'ar' ? sub.name_ar : sub.name_en}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
};
