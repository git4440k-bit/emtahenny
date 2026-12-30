import React, { useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import { useApp } from '../i18n/AppContext';
import { BrandLogo } from './BrandLogo';
import { Footer } from './Footer';
import { NavbarControls } from './NavbarControls';

export interface NavTabItem {
  id: string;
  label: string;
  icon: React.ReactNode;
}

interface DashboardShellProps {
  layout: 'topnav' | 'sidebar';
  title: string;
  tabs: NavTabItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  children: React.ReactNode;
}

export const DashboardShell: React.FC<DashboardShellProps> = ({
  layout,
  title,
  tabs,
  activeTab,
  onSelectTab,
  children,
}) => {
  const { user, logout, navigate, t } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (layout === 'topnav') {
    return (
      <div className="student-topnav-shell min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
        <header
          className="student-topnav-header sticky top-0 z-30 border-b backdrop-blur-sm"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-6">
              <BrandLogo onClick={() => navigate('/')} compact />
              <nav className="hidden md:flex items-center gap-1">
                {tabs.map((tab) => {
                  const active = tab.id === activeTab;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => onSelectTab(tab.id)}
                      className="student-nav-tab h-9 px-3.5 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer"
                      aria-pressed={active}
                      style={{
                        backgroundColor: active ? 'rgba(99,102,241,.16)' : 'transparent',
                        color: active ? '#c7d2fe' : 'var(--text-muted)',
                        border: active ? '1px solid rgba(129,140,248,.28)' : '1px solid transparent',
                      }}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="flex items-center gap-2">
              <div className="student-nav-controls"><NavbarControls /></div>
              <button
                type="button"
                onClick={() => void logout()}
                className="h-9 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer hover:opacity-90"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <LogOut className="w-4 h-4" strokeWidth={1.6} />
                <span className="hidden sm:inline">{t('logout')}</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="md:hidden h-9 w-9 rounded-lg border flex items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                aria-label="Menu"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div
              className="md:hidden border-t px-4 py-3 space-y-1.5"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              {tabs.map((tab) => {
                const active = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(tab.id);
                      setMobileMenuOpen(false);
                    }}
                    className="w-full h-10 px-3 rounded-lg text-sm font-medium flex items-center gap-2.5 cursor-pointer"
                    style={{
                      backgroundColor: active ? 'rgba(99,102,241,.16)' : 'transparent',
                      color: active ? '#c7d2fe' : 'var(--text-muted)',
                    }}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </header>

          <main className="student-dashboard-main flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">{children}</main>
        <Footer />
      </div>
    );
  }

  // Sidebar Layout (Teacher & Admin) — mirrors cleanly in RTL and LTR
  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <div className="flex-1 flex min-w-0">
        {/* Desktop Sidebar */}
        <aside
          className="hidden lg:flex lg:w-64 lg:flex-col border-e shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="h-16 px-5 border-b flex items-center" style={{ borderColor: 'var(--border-subtle)' }}>
            <BrandLogo onClick={() => navigate('/')} />
          </div>

          <div className="p-4 flex-1 space-y-1">
            <p className="px-3 pb-2 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              {title}
            </p>
            {tabs.map((tab) => {
              const active = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className="w-full h-9 px-3 rounded-lg text-sm font-medium flex items-center gap-2.5 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                    border: active ? '1px solid var(--border-subtle)' : '1px solid transparent',
                  }}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-4 border-t space-y-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="px-2">
              <p className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                {user?.name}
              </p>
              <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                {user?.email}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="w-full h-9 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer hover:opacity-90"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <LogOut className="w-4 h-4" strokeWidth={1.6} />
              <span>{t('logout')}</span>
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/60"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside
              className="relative z-10 w-64 max-w-[80vw] h-full border-e flex flex-col p-4 space-y-4"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <BrandLogo onClick={() => navigate('/')} compact />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg border cursor-pointer"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 space-y-1">
                {tabs.map((tab) => {
                  const active = tab.id === activeTab;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(tab.id);
                        setMobileMenuOpen(false);
                      }}
                      className="w-full h-10 px-3 rounded-lg text-sm font-medium flex items-center gap-2.5 cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                        color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                      }}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full h-9 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <LogOut className="w-4 h-4" strokeWidth={1.6} />
                <span>{t('logout')}</span>
              </button>
            </aside>
          </div>
        )}

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0">
          <header
            className="h-16 px-4 sm:px-6 border-b flex items-center justify-between gap-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden h-9 w-9 rounded-lg border flex items-center justify-center cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                aria-label="Open Menu"
              >
                <Menu className="w-4 h-4" />
              </button>
              <h1 className="text-base sm:text-lg font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                {tabs.find((tab) => tab.id === activeTab)?.label ?? title}
              </h1>
            </div>
            <NavbarControls />
          </header>

          <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-7">{children}</main>
          <Footer />
        </div>
      </div>
    </div>
  );
};
