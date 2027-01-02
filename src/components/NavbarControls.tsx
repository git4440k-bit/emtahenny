import React from 'react';
import { Languages, Moon, Sun } from 'lucide-react';
import { useApp } from '../i18n/AppContext';

export const NavbarControls: React.FC = () => {
  const { lang, setLang, theme, toggleTheme, t } = useApp();

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
        className="h-9 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer hover:opacity-90"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
        aria-label={lang === 'ar' ? 'التبديل إلى الإنجليزية' : 'Switch to Arabic'}
      >
        <Languages className="w-4 h-4" strokeWidth={1.6} />
        <span>{t('switchLang')}</span>
      </button>

      <button
        type="button"
        onClick={toggleTheme}
        className="h-9 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer hover:opacity-90"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
        aria-label={theme === 'dark'
          ? (lang === 'ar' ? 'التبديل إلى الوضع الفاتح' : 'Switch to light mode')
          : (lang === 'ar' ? 'التبديل إلى الوضع الداكن' : 'Switch to dark mode')}
      >
        {theme === 'dark' ? (
          <>
            <Sun className="w-4 h-4" strokeWidth={1.6} />
            <span className="hidden sm:inline">{t('lightMode')}</span>
          </>
        ) : (
          <>
            <Moon className="w-4 h-4" strokeWidth={1.6} />
            <span className="hidden sm:inline">{t('darkMode')}</span>
          </>
        )}
      </button>
    </div>
  );
};
