import {useRef, useState} from 'react';
import type {FocusEvent} from 'react';
import {
  CheckSquare,
  FileText,
  Home,
  Palette,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import {
  DESIGN_SYSTEM_ROUTE,
  RESCUE_ROUTE,
  SIDEBAR_PRIMARY_ROUTES,
} from '../../data';
import type {RouteDefinition} from '../../types';
import {cn} from '../../utils';
import {BrandMark, Link} from '../ui';

export interface AppSidebarProps {
  currentPath: string;
  onNavigate: (to: string) => void;
  activeTaskCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onDesktopExpandedChange?: (expanded: boolean) => void;
}

function renderRouteIcon(iconName: RouteDefinition['iconName'], className: string) {
  switch (iconName) {
    case 'home':
      return <Home className={className} aria-hidden="true" />;
    case 'check-square':
      return <CheckSquare className={className} aria-hidden="true" />;
    case 'zap':
      return <Zap className={className} aria-hidden="true" />;
    case 'file-text':
      return <FileText className={className} aria-hidden="true" />;
    case 'trending-up':
      return <TrendingUp className={className} aria-hidden="true" />;
    case 'palette':
      return <Palette className={className} aria-hidden="true" />;
  }
}

function isRouteActive(currentPath: string, routePath: string): boolean {
  if (routePath === '/') {
    return currentPath === '/';
  }
  if (routePath === '/tasks') {
    return currentPath === '/tasks' || currentPath.startsWith('/workspace/');
  }
  return currentPath === routePath || currentPath.startsWith(`${routePath}/`);
}

function SidebarContent({
  currentPath,
  onNavigate,
  activeTaskCount,
  showCloseButton,
  onCloseMobile,
  expanded,
}: AppSidebarProps & {showCloseButton?: boolean; expanded: boolean}) {
  const handleSelect = (path: string) => {
    onNavigate(path);
    onCloseMobile();
  };

  return (
    <div className="sidebar-glass flex h-full flex-col justify-between">
      <div className="flex flex-col gap-6 p-5">
        <div
          className={cn(
            'sidebar-brand flex items-center justify-between gap-2',
            !expanded && 'justify-center'
          )}
        >
          <Link
            to="/"
            onNavigate={handleSelect}
            aria-label="UNSTUCK home"
            className="rounded-lg focus-visible:outline-offset-4"
          >
            <BrandMark tone="dark" size="md" />
          </Link>
          {showCloseButton && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-secondary hover:bg-surface-subtle hover:text-navy-900 cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <nav aria-label="Main navigation" className="flex flex-col gap-1">
          {SIDEBAR_PRIMARY_ROUTES.map((route) => {
            const active = isRouteActive(currentPath, route.path);
            return (
              <Link
                key={route.path}
                data-tour={route.path === '/deliverables' ? 'deliverables-navigation' : undefined}
                to={route.path}
                onNavigate={handleSelect}
                aria-current={active ? 'page' : undefined}
                aria-label={route.path === '/tasks' ? `${route.label}, ${activeTaskCount} active` : route.label}
                title={route.label}
                className={cn(
                  'sidebar-nav-link flex h-10 items-center justify-between gap-3 rounded-xl px-3 text-sm font-medium transition-[color,background-color,border-radius] duration-150',
                  !expanded && 'sidebar-nav-link-compact',
                  active
                    ? 'bg-violet-50 text-violet-700'
                    : 'text-ink-secondary hover:bg-surface-subtle hover:text-navy-900'
                )}
              >
                <span className="inline-flex min-w-0 items-center gap-3">
                  {renderRouteIcon(
                    route.iconName,
                    cn('h-4 w-4 shrink-0', active ? 'text-violet-600' : 'text-ink-muted')
                  )}
                  <span className={cn('sidebar-label truncate', expanded && 'sidebar-label-expanded')}>
                    {route.label}
                  </span>
                </span>

                {route.path === '/tasks' && activeTaskCount > 0 && (
                  <span
                    className={cn(
                      'sidebar-label',
                      'text-xs font-mono tabular-nums',
                      expanded && 'sidebar-label-expanded',
                      !expanded && 'sidebar-count-compact',
                      active ? 'text-violet-700' : 'text-ink-muted'
                    )}
                  >
                    {activeTaskCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className={cn('sidebar-rescue pt-4 border-t border-border-subtle', !expanded && 'sidebar-rescue-compact')}>
          <Link
            to={RESCUE_ROUTE.path}
            onNavigate={handleSelect}
            aria-current={isRouteActive(currentPath, RESCUE_ROUTE.path) ? 'page' : undefined}
            aria-label="10-Min Rescue"
            title="10-Min Rescue"
            className={cn(
              'sidebar-nav-link flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-[color,background-color,border-radius] duration-150',
              !expanded && 'sidebar-nav-link-compact',
              isRouteActive(currentPath, RESCUE_ROUTE.path)
                ? 'bg-navy-900 text-white shadow-xs'
                : 'bg-navy-50 text-navy-900 hover:bg-navy-100'
            )}
          >
            <Zap
              className={cn(
                'h-4 w-4 shrink-0',
                isRouteActive(currentPath, RESCUE_ROUTE.path)
                  ? 'text-violet-200'
                  : 'text-violet-600'
              )}
              aria-hidden="true"
            />
            <span className={cn('sidebar-label truncate', expanded && 'sidebar-label-expanded')}>
              10-Min Rescue
            </span>
          </Link>
        </div>
      </div>

      <div className="border-t border-border-subtle p-4 space-y-2">
        <Link
          to={DESIGN_SYSTEM_ROUTE.path}
          onNavigate={handleSelect}
          aria-current={
            isRouteActive(currentPath, DESIGN_SYSTEM_ROUTE.path) ? 'page' : undefined
          }
          aria-label="Design System"
          title="Design System"
          className={cn(
            'sidebar-nav-link flex h-9 items-center gap-2.5 rounded-lg px-3 text-xs font-medium transition-[color,background-color,border-radius] duration-150',
            !expanded && 'sidebar-nav-link-compact',
            isRouteActive(currentPath, DESIGN_SYSTEM_ROUTE.path)
              ? 'bg-surface-subtle text-navy-900'
              : 'text-ink-muted hover:bg-surface-subtle hover:text-navy-900'
          )}
        >
          {renderRouteIcon(DESIGN_SYSTEM_ROUTE.iconName, 'h-3.5 w-3.5 shrink-0')}
          <span className={cn('sidebar-label truncate', expanded && 'sidebar-label-expanded')}>
            Design System
          </span>
        </Link>
        <p className={cn('sidebar-tagline px-3 text-[11px] text-ink-muted', !expanded && 'sidebar-tagline-compact')}>
          From Overwhelmed to Done.
        </p>
      </div>
    </div>
  );
}

export function AppSidebar(props: AppSidebarProps) {
  const [desktopExpanded, setDesktopExpanded] = useState(false);
  const pointerInsideRef = useRef(false);
  const keyboardFocusRef = useRef(false);
  const setDesktopState = (expanded: boolean) => {
    setDesktopExpanded(expanded);
    props.onDesktopExpandedChange?.(expanded);
  };
  const handleDesktopBlur = (event: FocusEvent<HTMLElement>) => {
    const nextTarget = event.relatedTarget;
    if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) return;
    keyboardFocusRef.current = false;
    if (!pointerInsideRef.current) setDesktopState(false);
  };

  return (
    <>
      <aside
        className={cn(
          'desktop-sidebar sidebar-glass hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:flex-col lg:border-r lg:border-border-subtle',
          desktopExpanded && 'desktop-sidebar-expanded'
        )}
        onMouseEnter={() => {
          pointerInsideRef.current = true;
          setDesktopState(true);
        }}
        onMouseLeave={(event) => {
          pointerInsideRef.current = false;
          if (
            !keyboardFocusRef.current ||
            !document.activeElement ||
            !event.currentTarget.contains(document.activeElement)
          ) {
            setDesktopState(false);
          }
        }}
        onFocusCapture={() => {
          if (!pointerInsideRef.current) keyboardFocusRef.current = true;
          setDesktopState(true);
        }}
        onBlurCapture={handleDesktopBlur}
      >
        <SidebarContent {...props} expanded={desktopExpanded} />
      </aside>

      {props.mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-navy-950/45 backdrop-blur-[2px]"
            onClick={props.onCloseMobile}
            aria-hidden="true"
          />
          <aside
            id="mobile-sidebar"
            className="relative z-10 flex h-full w-[272px] max-w-[82vw] flex-col border-r border-border-subtle shadow-elevated"
          >
            <SidebarContent {...props} showCloseButton expanded />
          </aside>
        </div>
      )}
    </>
  );
}
