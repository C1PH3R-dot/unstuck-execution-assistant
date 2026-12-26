import type {HTMLAttributes, ReactNode} from 'react';
import {cn} from '../../utils';

export interface AuroraBackgroundProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

/** A contained, decorative Aurora glass surface for a single section. */
export function AuroraBackground({children, className, ...props}: AuroraBackgroundProps) {
  return (
    <div className={cn('dashboard-hero-glass relative isolate overflow-hidden rounded-3xl', className)} {...props}>
      <div
        aria-hidden="true"
        className="unstuck-aurora-glow pointer-events-none absolute -inset-[12%] z-0 opacity-90 blur-2xl motion-safe:animate-unstuck-aurora motion-reduce:animate-none"
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
