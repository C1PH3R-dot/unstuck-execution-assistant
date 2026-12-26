import type {HTMLAttributes, ReactNode} from 'react';
import {cn} from '../../utils';

export type ContainerWidth = 'narrow' | 'default' | 'wide';

export interface PageContainerProps extends HTMLAttributes<HTMLDivElement> {
  width?: ContainerWidth;
}

const widthClasses: Record<ContainerWidth, string> = {
  narrow: 'max-w-3xl',
  default: 'max-w-6xl',
  wide: 'max-w-7xl',
};

export function PageContainer({
  width = 'default',
  className,
  ...props
}: PageContainerProps) {
  return (
    <div
      className={cn(
        'mx-auto w-full px-5 sm:px-8',
        widthClasses[width],
        className
      )}
      {...props}
    />
  );
}

export interface PageHeaderProps {
  title: string;
  description?: string;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  breadcrumb?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  breadcrumb,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn('space-y-4', className)}>
      {breadcrumb && <div>{breadcrumb}</div>}

      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl space-y-2.5">
          {eyebrow && (
            <div className="text-xs font-semibold text-violet-200">
              {eyebrow}
            </div>
          )}
          <h1 className="font-display text-[28px] sm:text-[34px] font-semibold tracking-tight text-ink-on-dark leading-[1.14]">
            {title}
          </h1>
          {description && (
            <p className="text-[15px] sm:text-base leading-relaxed text-page-muted">
              {description}
            </p>
          )}
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {actions}
          </div>
        )}
      </div>
    </header>
  );
}

export interface SectionProps extends HTMLAttributes<HTMLElement> {
  title?: string;
  description?: string;
  actions?: ReactNode;
}

export function Section({
  title,
  description,
  actions,
  children,
  className,
  ...props
}: SectionProps) {
  return (
    <section className={cn('space-y-6', className)} {...props}>
      {(title || description || actions) && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl space-y-1.5">
            {title && (
              <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ink-on-dark">
                {title}
              </h2>
            )}
            {description && (
              <p className="text-sm leading-relaxed text-page-muted">
                {description}
              </p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
