import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { translations, type Lang, type TranslationKey } from './translations';

export type ThemeMode = 'dark' | 'light';

export interface UserSession {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'teacher' | 'student';
  preferred_lang: Lang;
}

export interface SupportContact {
  name: string;
  phone: string;
  email: string;
}

interface AppContextValue {
  lang: Lang;
  dir: 'rtl' | 'ltr';
  theme: ThemeMode;
  user: UserSession | null;
  authLoading: boolean;
  supportContact: SupportContact;
  path: string;
  t: (key: TranslationKey) => string;
  setLang: (next: Lang) => void;
  toggleTheme: () => void;
  navigate: (to: string) => void;
  setUser: (u: UserSession | null) => void;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem('emtahenny_lang');
    return saved === 'en' ? 'en' : 'ar';
  });
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('emtahenny_theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [user, setUser] = useState<UserSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [supportContact, setSupportContact] = useState<SupportContact>({
    name: 'kareem mahmoud',
    phone: '01061704451',
    email: 'kar4440k@gmail.com',
  });
  const [path, setPath] = useState(() => window.location.pathname);

  const dir = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    localStorage.setItem('emtahenny_lang', lang);
  }, [lang, dir]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.classList.toggle('light', theme === 'light');
    localStorage.setItem('emtahenny_theme', theme);
  }, [theme]);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: UserSession | null; support_contact?: SupportContact }>('/api/auth/me');
      setUser(data.user);
      if (data.support_contact) setSupportContact(data.support_contact);
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const setLang = useCallback(
    (next: Lang) => {
      setLangState(next);
      if (user) {
        apiFetch('/api/auth/preferences', {
          method: 'PATCH',
          body: JSON.stringify({ preferred_lang: next }),
        }).catch(() => {});
      }
    },
    [user]
  );

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const navigate = useCallback((to: string) => {
    if (to === window.location.pathname) return;
    window.history.pushState({}, '', to);
    setPath(to);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const logout = useCallback(async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    navigate('/');
  }, [navigate]);

  const t = useCallback((key: TranslationKey) => translations[lang][key], [lang]);

  return (
    <AppContext.Provider
      value={{
        lang,
        dir,
        theme,
        user,
        authLoading,
        supportContact,
        path,
        t,
        setLang,
        toggleTheme,
        navigate,
        setUser,
        refreshAuth,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
