import React from 'react';
import { AlertTriangle, Home, Mail, MessageCircle, RefreshCw, User } from 'lucide-react';
import { whatsappUrl } from '../lib/contact';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error?.message || 'Unexpected error' };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isRtl = document.documentElement.dir !== 'ltr';

    return (
      <div
        className="min-h-screen flex items-center justify-center p-6"
        style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
      >
        <div
          className="w-full max-w-lg rounded-2xl border p-6 space-y-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-start gap-3">
            <div
              className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              <AlertTriangle className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-bold">
                {isRtl ? 'حدث خطأ غير متوقع في الصفحة' : 'An unexpected page error occurred'}
              </h1>
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                {this.state.errorMessage}
              </p>
            </div>
          </div>

          <div
            className="rounded-xl border p-4 space-y-3"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              {isRtl
                ? 'في حالة استمرار الخطأ، يرجى التواصل مباشرة مع مسؤول المنصة:'
                : 'If the issue persists, contact the platform administrator directly:'}
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
              <span
                className="px-3 py-1.5 rounded-lg border flex items-center gap-2"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <User className="w-4 h-4" strokeWidth={1.6} />
                <span dir="ltr">kareem mahmoud</span>
              </span>
              <a
                href={whatsappUrl('01061704451')}
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="px-3 py-1.5 rounded-lg flex items-center gap-2 font-mono-num"
                style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}
              >
                <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.8} />
                <span>01061704451</span>
              </a>
              <a href="mailto:kar4440k@gmail.com" dir="ltr" className="px-3 py-1.5 rounded-lg border flex items-center gap-2" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <Mail className="w-3.5 h-3.5" strokeWidth={1.8} />
                <span>kar4440k@gmail.com</span>
              </a>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 cursor-pointer"
              style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-fg)' }}
            >
              <RefreshCw className="w-4 h-4" strokeWidth={1.6} />
              <span>{isRtl ? 'إعادة تحميل الصفحة' : 'Reload Page'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = '/';
              }}
              className="px-4 py-2 rounded-lg border text-sm font-semibold flex items-center gap-2 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Home className="w-4 h-4" strokeWidth={1.6} />
              <span>{isRtl ? 'الصفحة الرئيسية' : 'Go Home'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
