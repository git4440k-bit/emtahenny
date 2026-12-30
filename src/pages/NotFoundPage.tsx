import React from 'react';
import { Home } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { NavbarControls } from '../components/NavbarControls';
import { SupportCard } from '../components/SupportCard';
import { useApp } from '../i18n/AppContext';

export const NotFoundPage: React.FC = () => {
  const { navigate, t } = useApp();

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

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-lg space-y-5">
          <div
            className="rounded-2xl border p-7 space-y-4 text-center"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <p className="text-4xl font-bold font-mono-num" style={{ color: 'var(--text-primary)' }}>
              404
            </p>
            <h1 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
              {t('errorNotFoundTitle')}
            </h1>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {t('errorNotFoundDesc')}
            </p>
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="h-10 px-5 rounded-lg text-sm font-semibold flex items-center gap-2 cursor-pointer"
                style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}
              >
                <Home className="w-4 h-4" />
                <span>{t('goHomeBtn')}</span>
              </button>
            </div>
          </div>

          <SupportCard />
        </div>
      </main>
    </div>
  );
};
