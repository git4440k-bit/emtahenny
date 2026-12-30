import React from 'react';
import { Mail, MessageCircle, User } from 'lucide-react';
import { useApp } from '../i18n/AppContext';
import { whatsappUrl } from '../lib/contact';
import { BrandLogo } from './BrandLogo';

export const Footer: React.FC = () => {
  const { supportContact, navigate, t } = useApp();

  return (
    <footer
      id="support"
      className="border-t mt-16"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <BrandLogo onClick={() => navigate('/')} />
          <p className="text-xs max-w-md leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {t('supportHeading')} — {t('supportSub')}
          </p>
        </div>

        <div
          className="rounded-xl border p-4 flex flex-wrap items-center gap-3 w-full md:w-auto"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex flex-col">
            <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              {t('supportRoleLabel')}
            </span>
            <span className="text-sm font-semibold flex items-center gap-1.5 mt-0.5" dir="ltr">
              <User className="w-4 h-4" strokeWidth={1.6} />
              <span>{supportContact.name}</span>
            </span>
          </div>

          <a
            href={whatsappUrl(supportContact.phone)}
            target="_blank"
            rel="noopener noreferrer"
            dir="ltr"
            className="ms-auto md:ms-3 px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors hover:opacity-90 font-mono-num"
            style={{
              backgroundColor: 'var(--primary)',
              color: 'var(--primary-fg)',
            }}
          >
            <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.8} />
            <span>{supportContact.phone}</span>
          </a>
          <a href={'mailto:' + supportContact.email} dir="ltr" className="w-full md:w-auto md:ms-2 px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-80" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
            <Mail className="w-3.5 h-3.5" strokeWidth={1.8} />
            <span>{supportContact.email}</span>
          </a>
        </div>
      </div>
    </footer>
  );
};
