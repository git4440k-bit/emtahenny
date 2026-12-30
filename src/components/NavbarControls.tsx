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
        aria-label="Toggle Language"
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
        aria-label="Toggle Theme"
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
