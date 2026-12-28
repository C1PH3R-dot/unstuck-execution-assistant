import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowLeft, ArrowRight, Check, Compass, X} from 'lucide-react';
import {Button} from './Button';
import {saveProductTourExit, type ProductTourExit} from '../../services/productTour';

interface TourStep {
  target: string;
  title: string;
  description: string;
}

const TOUR_STEPS: readonly TourStep[] = [
  {target: 'dashboard-overview', title: 'Your dashboard', description: 'Start here to see your next action, active responsibilities, and a calm place to begin.'},
  {target: 'rescue-mode', title: '10-Minute Rescue Mode', description: 'When you feel stuck, turn the blocker into one small action and a focused ten-minute sprint.'},
  {target: 'task-composer', title: 'Task Composer and AI analysis', description: 'Describe what you are putting off. UNSTUCK can break it into steps and help prepare a useful draft.'},
  {target: 'voice-language-tools', title: 'Voice input and languages', description: 'Choose standard transcription or smart dictation, select a language, and review the text before using it.'},
  {target: 'deliverables-navigation', title: 'Deliverables', description: 'Open Deliverables to create, edit, translate, listen to, copy, or download a saved draft.'},
];

interface Rect {top: number; left: number; right: number; bottom: number; width: number; height: number}
interface ProductTourProps {
  active: boolean;
  currentPath: string;
  onClose: () => void;
}

function visibleTarget(name: string): HTMLElement | null {
  const candidates = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`));
  return candidates.find((element) => {
    const style = window.getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
  }) ?? null;
}

function measuredRect(element: HTMLElement | null): Rect | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  return {top: rect.top, left: rect.left, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height};
}

function placePanel(target: Rect | null, width: number, height: number): {top: number; left: number} {
  const margin = 16;
  const gap = 14;
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));
  if (!target) return {top: clamp((viewportHeight - height) / 2, margin, viewportHeight - height - margin), left: clamp((viewportWidth - width) / 2, margin, viewportWidth - width - margin)};

  const candidates = [
    {side: 'bottom', top: target.bottom + gap, left: clamp(target.left + (target.width - width) / 2, margin, viewportWidth - width - margin)},
    {side: 'top', top: target.top - height - gap, left: clamp(target.left + (target.width - width) / 2, margin, viewportWidth - width - margin)},
    {side: 'right', top: clamp(target.top + (target.height - height) / 2, margin, viewportHeight - height - margin), left: target.right + gap},
    {side: 'left', top: clamp(target.top + (target.height - height) / 2, margin, viewportHeight - height - margin), left: target.left - width - gap},
  ];
  const fits = candidates.find((candidate) => {
    if (candidate.top < margin || candidate.left < margin || candidate.top + height > viewportHeight - margin || candidate.left + width > viewportWidth - margin) return false;
    const overlaps = candidate.left < target.right && candidate.left + width > target.left && candidate.top < target.bottom && candidate.top + height > target.top;
    return !overlaps;
  });
  if (fits) return {top: fits.top, left: fits.left};
  return {top: clamp(target.bottom + gap, margin, viewportHeight - height - margin), left: clamp(target.left, margin, viewportWidth - width - margin)};
}

export function ProductTour({active, currentPath, onClose}: ProductTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetElement, setTargetElement] = useState<HTMLElement | null>(null);
  const [targetRect, setTargetRect] = useState<Rect | null>(null);
  const [panelPosition, setPanelPosition] = useState({top: 16, left: 16});
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const previousScrollRef = useRef<{left: number; top: number} | null>(null);
  const currentPathRef = useRef(currentPath);
  currentPathRef.current = currentPath;
  const step = TOUR_STEPS[stepIndex];

  useLayoutEffect(() => {
    if (active) previousScrollRef.current = {left: window.scrollX, top: window.scrollY};
  }, [active]);

  const exit = (result: ProductTourExit) => {
    saveProductTourExit(result);
    setStepIndex(0);
    onClose();
  };

  useEffect(() => {
    if (!active) return;
    if (currentPath !== '/') {
      exit('dismissed');
      return;
    }
    const nextTarget = visibleTarget(step.target);
    setTargetElement(nextTarget);
    nextTarget?.scrollIntoView({block: 'center', inline: 'nearest', behavior: 'auto'});
    setTargetRect(measuredRect(nextTarget));

    const refresh = () => {
      const resolved = visibleTarget(step.target);
      setTargetElement((previous) => previous === resolved ? previous : resolved);
      setTargetRect(measuredRect(resolved));
    };
    window.addEventListener('resize', refresh);
    window.addEventListener('scroll', refresh, true);
    const observer = new MutationObserver(refresh);
    observer.observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'aria-expanded']});
    return () => {
      window.removeEventListener('resize', refresh);
      window.removeEventListener('scroll', refresh, true);
      observer.disconnect();
    };
  }, [active, currentPath, step]);

  useEffect(() => {
    if (!active) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    const appShell = document.querySelector<HTMLElement>('.app-shell');
    const previousInert = appShell?.inert ?? false;
    document.body.style.overflow = 'hidden';
    if (appShell) appShell.inert = true;
    requestAnimationFrame(() => dialogRef.current?.querySelector<HTMLElement>('button:not([disabled])')?.focus());

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        exit('dismissed');
      } else if (event.key === 'Tab') {
        const focusable = dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? [];
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      if (appShell) appShell.inert = previousInert;
      document.removeEventListener('keydown', onKeyDown);
      if (currentPathRef.current === '/' && previousScrollRef.current) {
        const previousScrollBehavior = document.documentElement.style.scrollBehavior;
        document.documentElement.style.scrollBehavior = 'auto';
        window.scrollTo(previousScrollRef.current.left, previousScrollRef.current.top);
        document.documentElement.style.scrollBehavior = previousScrollBehavior;
      }
      previousFocusRef.current?.focus();
    };
  }, [active]);

  useLayoutEffect(() => {
    if (!active) return;
    const panel = dialogRef.current?.getBoundingClientRect();
    if (panel) setPanelPosition(placePanel(targetRect, panel.width, panel.height));
  }, [active, targetRect, stepIndex]);

  if (!active || typeof document === 'undefined') return null;
  const total = TOUR_STEPS.length;
  const spotlight = targetRect ? {
    top: Math.max(0, targetRect.top - 6), left: Math.max(0, targetRect.left - 6),
    width: Math.min(window.innerWidth, targetRect.width + 12), height: Math.min(window.innerHeight, targetRect.height + 12),
  } : null;

  const dimmerStyle = (top: number, left: number, width: number, height: number) => ({position: 'fixed' as const, top, left, width: Math.max(0, width), height: Math.max(0, height), background: 'rgb(15 23 42 / 48%)'});

  return createPortal(
    <div className="fixed inset-0 z-[70]" aria-label="Product tour">
      {spotlight ? <>
        <div aria-hidden="true" style={dimmerStyle(0, 0, window.innerWidth, spotlight.top)} />
        <div aria-hidden="true" style={dimmerStyle(spotlight.top + spotlight.height, 0, window.innerWidth, window.innerHeight - spotlight.top - spotlight.height)} />
        <div aria-hidden="true" style={dimmerStyle(spotlight.top, 0, spotlight.left, spotlight.height)} />
        <div aria-hidden="true" style={dimmerStyle(spotlight.top, spotlight.left + spotlight.width, window.innerWidth - spotlight.left - spotlight.width, spotlight.height)} />
        <div aria-hidden="true" className="pointer-events-none fixed rounded-xl border-2 border-violet-500 shadow-[0_0_0_2px_rgb(255_255_255_/_0.95)]" style={{top: spotlight.top, left: spotlight.left, width: spotlight.width, height: spotlight.height}} />
      </> : <div aria-hidden="true" className="fixed inset-0 bg-slate-900/50" />}

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-tour-title"
        aria-describedby="product-tour-description"
        className="fixed z-[72] max-h-[calc(100vh-2rem)] overflow-y-auto w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-border-subtle bg-surface p-4 text-ink shadow-elevated sm:p-5"
        style={panelPosition}
      >
        <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-violet-700"><Compass className="h-4 w-4" aria-hidden="true" /><span>UNSTUCK tour</span></div>
          <button type="button" onClick={() => exit('dismissed')} aria-label="Close product tour" className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-3 text-sm font-medium text-ink-muted" aria-live="polite">Step {stepIndex + 1} of {total}</p>
        <h2 id="product-tour-title" className="mt-1 font-display text-xl font-semibold text-navy-900">{step.title}</h2>
        <p id="product-tour-description" className="mt-2 text-base leading-relaxed text-ink-secondary">{stepIndex === total - 1 && targetElement?.tagName === 'BUTTON' ? 'After finishing the tour, open this menu to find Deliverables.' : step.description}</p>
        {!targetElement && <p className="mt-2 text-sm text-ink-muted">This area is not available on the current view. You can continue or close the tour.</p>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
          <Button variant="ghost" size="md" onClick={() => exit('dismissed')}>Skip</Button>
          <div className="flex gap-2">
            <Button variant="secondary" size="md" disabled={stepIndex === 0} onClick={() => setStepIndex((index) => Math.max(0, index - 1))} leftIcon={<ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />}>Back</Button>
            {stepIndex < total - 1
              ? <Button variant="primary" size="md" onClick={() => setStepIndex((index) => Math.min(total - 1, index + 1))} rightIcon={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}>Next</Button>
              : <Button variant="primary" size="md" onClick={() => exit('completed')} leftIcon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}>Finish</Button>}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
