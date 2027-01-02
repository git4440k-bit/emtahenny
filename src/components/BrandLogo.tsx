import React from 'react';
import { useApp } from '../i18n/AppContext';

export const BrandLogo: React.FC<{ onClick?: () => void; compact?: boolean }> = ({
  onClick,
  compact = false,
}) => {
  const { t } = useApp();
  return (
    <a
      href="/"
      onClick={(event) => {
        if (!onClick) return;
        event.preventDefault();
        onClick();
      }}
      className="brand-logo flex items-center gap-2.5 text-start focus:outline-none cursor-pointer group"
      aria-label={`${t('brand')} ${t('brandSub')}`}
    >
      <span
        className="brand-logo-symbol w-10 h-10 rounded-xl flex items-center justify-center border transition-colors"
        style={{
          background: '#ffffff',
          color: '#0f172a',
          borderColor: 'rgba(255,255,255,.85)',
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
          <path d="m9 9.5 2 2 4-4" />
        </svg>
      </span>
      <span className="flex flex-col gap-0.5 leading-tight">
        <span className="brand-logo-wordmark text-lg font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>
          {t('brand')}
        </span>
        {!compact && (
          <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
            {t('brandSub')}
          </span>
        )}
      </span>
    </a>
  );
};
