import {useEffect, useState} from 'react';
import type {ReactNode} from 'react';
import {Menu, Zap} from 'lucide-react';
import {BrandMark, Link} from '../ui';
import {AppSidebar} from './AppSidebar';
import {SarvamReadinessIndicator} from './SarvamReadinessIndicator';

export interface AppLayoutProps {
  currentPath: string;
  onNavigate: (to: string) => void;
  activeTaskCount: number;
  children: ReactNode;
}

export function AppLayout({
  currentPath,
  onNavigate,
  activeTaskCount,
  children,
}: AppLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopSidebarExpanded, setDesktopSidebarExpanded] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <div className="app-shell">
      <AppSidebar
        currentPath={currentPath}
        onNavigate={onNavigate}
        activeTaskCount={activeTaskCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onDesktopExpandedChange={setDesktopSidebarExpanded}
      />

      <div className={`app-layout-content flex min-h-screen flex-col${desktopSidebarExpanded ? ' sidebar-expanded' : ''}`}>
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-border-subtle bg-surface/95 px-4 shadow-xs backdrop-blur-xl lg:hidden">
          <button
            type="button"
            data-tour="deliverables-navigation"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-controls="mobile-sidebar"
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border-subtle bg-surface text-navy-900 cursor-pointer"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <Link
            to="/"
            onNavigate={onNavigate}
            aria-label="UNSTUCK home"
            className="inline-flex items-center"
          >
            <BrandMark tone="dark" size="sm" />
          </Link>

          <Link
            to="/rescue"
            onNavigate={onNavigate}
            aria-label="Open 10-Minute Rescue Mode"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-navy-900 text-white"
          >
            <Zap className="h-4 w-4 text-violet-200" aria-hidden="true" />
          </Link>
        </header>

        <main className="flex-1 w-full py-8 sm:py-10 lg:py-12">
          {children}
        </main>

        <footer className="border-t border-white/15 bg-navy-950/35 px-5 py-5 backdrop-blur-xl sm:px-8">
          <div className="mx-auto flex max-w-6xl flex-col gap-1.5 text-xs text-page-muted sm:flex-row sm:items-center sm:justify-between">
            <span>UNSTUCK · From Overwhelmed to Done.</span>
            <div className="flex flex-col gap-1.5 sm:items-end">
              <SarvamReadinessIndicator />
              <span>Local prototype · Saved automatically in your browser</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
