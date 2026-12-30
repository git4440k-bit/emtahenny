import React, { useEffect } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider, useApp } from './i18n/AppContext';
import { AdminDashboard } from './pages/AdminDashboard';
import { AttemptResultPage } from './pages/AttemptResultPage';
import { AuthPage } from './pages/AuthPage';
import { ExamTakePage } from './pages/ExamTakePage';
import { GradePage } from './pages/GradePage';
import { LandingPage } from './pages/LandingPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { StudentDashboard } from './pages/StudentDashboard';
import { SubjectPage } from './pages/SubjectPage';
import { TeacherDashboard } from './pages/TeacherDashboard';

const Redirector: React.FC<{ to: string }> = ({ to }) => {
  const { navigate } = useApp();
  useEffect(() => {
    navigate(to);
  }, [navigate, to]);
  return null;
};

const RouterView: React.FC = () => {
  const { path, user, authLoading } = useApp();

  if (authLoading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center text-sm"
        style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-muted)' }}
      >
        ...
      </div>
    );
  }

  if (path === '/') return <LandingPage />;

  const gradeMatch = path.match(/^\/grades\/(\d+)$/);
  if (gradeMatch) return <GradePage grade={Number(gradeMatch[1])} />;

  const subjectMatch = path.match(/^\/subjects\/(\d+)$/);
  if (subjectMatch) return <SubjectPage subjectId={Number(subjectMatch[1])} />;

  if (path === '/login') {
    if (user) {
      const target = user.role === 'admin' ? '/admin' : user.role === 'teacher' ? '/teacher' : '/student';
      return <Redirector to={target} />;
    }
    return <AuthPage mode="login" />;
  }

  if (path === '/register') {
    if (user) {
      const target = user.role === 'admin' ? '/admin' : user.role === 'teacher' ? '/teacher' : '/student';
      return <Redirector to={target} />;
    }
    return <AuthPage mode="register" />;
  }

  if (path === '/teacher-register') {
    if (user) {
      const target = user.role === 'admin' ? '/admin' : user.role === 'teacher' ? '/teacher' : '/student';
      return <Redirector to={target} />;
    }
    return <AuthPage mode="teacher-register" />;
  }

  if (path === '/student') {
    if (!user) return <Redirector to="/login" />;
    if (user.role !== 'student') return <Redirector to={`/${user.role}`} />;
    return <StudentDashboard />;
  }

  const examMatch = path.match(/^\/exams\/(\d+)\/take$/);
  if (examMatch) {
    if (!user) return <Redirector to="/login" />;
    if (user.role !== 'student') return <Redirector to={`/${user.role}`} />;
    return <ExamTakePage attemptId={Number(examMatch[1])} />;
  }

  const resultMatch = path.match(/^\/attempts\/(\d+)\/result$/);
  if (resultMatch) {
    if (!user) return <Redirector to="/login" />;
    if (user.role !== 'student') return <Redirector to={`/${user.role}`} />;
    return <AttemptResultPage attemptId={Number(resultMatch[1])} />;
  }

  if (path === '/teacher') {
    if (!user) return <Redirector to="/login" />;
    if (user.role !== 'teacher') return <Redirector to={`/${user.role}`} />;
    return <TeacherDashboard />;
  }

  if (path === '/admin') {
    if (!user) return <Redirector to="/login" />;
    if (user.role !== 'admin') return <Redirector to={`/${user.role}`} />;
    return <AdminDashboard />;
  }

  return <NotFoundPage />;
};

export function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <RouterView />
      </AppProvider>
    </ErrorBoundary>
  );
}

export default App;
