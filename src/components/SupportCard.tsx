import React from 'react';
import { Mail, MessageCircle, User } from 'lucide-react';
import { useApp } from '../i18n/AppContext';
import { whatsappUrl } from '../lib/contact';

export const SupportCard: React.FC<{ title?: string; compact?: boolean }> = ({
  title,
  compact = false,
}) => {
  const { supportContact, t } = useApp();

  return (
    <div
      className={`rounded-xl border ${compact ? 'p-3.5' : 'p-5'} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="space-y-1">
        <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
          {title ?? t('supportHeading')}
        </p>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {t('supportSub')}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div
          className="px-3 py-2 rounded-lg border flex items-center gap-2 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <User className="w-4 h-4" strokeWidth={1.6} />
          <span dir="ltr">{supportContact.name}</span>
        </div>

        <a
          href={whatsappUrl(supportContact.phone)}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors hover:opacity-90 font-mono-num"
          style={{
            backgroundColor: 'var(--primary)',
            color: 'var(--primary-fg)',
          }}
          dir="ltr"
        >
          <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.8} />
          <span>{supportContact.phone}</span>
        </a>
        <a href={'mailto:' + supportContact.email} dir="ltr" className="px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-2 hover:opacity-80" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
          <Mail className="w-3.5 h-3.5" strokeWidth={1.8} />
          <span>{supportContact.email}</span>
        </a>
      </div>
    </div>
  );
};
