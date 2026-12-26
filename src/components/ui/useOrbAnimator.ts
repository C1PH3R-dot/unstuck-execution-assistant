import {useEffect, useRef} from 'react';
import type {RefObject} from 'react';
import {clamp01, type OrbState} from './orbState';

export interface OrbFrame {
  dt: number;
  phase: number;
  level: number;
  reduced: boolean;
  weights: Record<OrbState, number>;
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function useOrbAnimator(
  hostRef: RefObject<HTMLElement | null>,
  state: OrbState,
  levelRef: RefObject<number>,
  speed: number,
  onFrame: (frame: OrbFrame) => void,
): RefObject<OrbFrame> {
  const optionsRef = useRef({state, speed, onFrame});
  optionsRef.current = {state, speed, onFrame};
  const frameRef = useRef<OrbFrame>({dt: 0, phase: 0, level: 0, reduced: false, weights: {idle: state === 'idle' ? 1 : 0, listening: state === 'listening' ? 1 : 0}});
  const wakeRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let active = document.visibilityState === 'visible';
    let reduced = window.matchMedia(REDUCED_MOTION_QUERY).matches;
    let raf = 0;
    let lastTimestamp: number | null = null;

    const tick = (timestamp: number) => {
      raf = 0;
      const dt = lastTimestamp === null ? 0 : Math.min((timestamp - lastTimestamp) / 1000, 0.1);
      lastTimestamp = timestamp;
      const options = optionsRef.current;
      const weights = frameRef.current.weights;
      const rate = options.state === 'idle' ? 5 : 14;
      let total = 0;
      for (const nextState of ['idle', 'listening'] as const) {
        const target = nextState === options.state ? 1 : 0;
        weights[nextState] += (target - weights[nextState]) * (1 - Math.exp(-rate * dt));
        total += weights[nextState];
      }
      if (total > 0) {
        weights.idle /= total;
        weights.listening /= total;
      }
      const liveLevel = levelRef.current;
      const targetLevel = reduced ? 0 : Number.isFinite(liveLevel) ? clamp01(liveLevel) : 0;
      const levelRate = targetLevel > frameRef.current.level ? 14 : 4;
      frameRef.current.level += (targetLevel - frameRef.current.level) * (1 - Math.exp(-levelRate * dt));
      if (!reduced) frameRef.current.phase += dt * Math.max(0, options.speed);
      frameRef.current.reduced = reduced;
      frameRef.current.dt = dt;
      options.onFrame(frameRef.current);
      const settled = weights[options.state] > 0.999 && frameRef.current.level < 0.001;
      if (active && (!reduced || !settled)) raf = window.requestAnimationFrame(tick);
      else lastTimestamp = null;
    };

    const wake = () => {
      if (active && raf === 0) raf = window.requestAnimationFrame(tick);
    };
    const halt = () => {
      if (raf !== 0) window.cancelAnimationFrame(raf);
      raf = 0;
      lastTimestamp = null;
    };
    const onVisibility = () => {
      active = document.visibilityState === 'visible';
      if (active) wake(); else halt();
    };
    const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    const onMotionChange = () => {
      reduced = mediaQuery.matches;
      wake();
    };
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => {
      active = document.visibilityState === 'visible' && (entry?.isIntersecting ?? true);
      if (active) wake(); else halt();
    });
    observer?.observe(host);
    document.addEventListener('visibilitychange', onVisibility);
    mediaQuery.addEventListener('change', onMotionChange);
    wakeRef.current = wake;
    wake();

    return () => {
      halt();
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      mediaQuery.removeEventListener('change', onMotionChange);
      wakeRef.current = () => undefined;
    };
  }, [hostRef, levelRef]);

  useEffect(() => wakeRef.current(), [state, speed, onFrame]);
  return frameRef;
}
