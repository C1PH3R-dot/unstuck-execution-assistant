import type {HTMLAttributes} from 'react';
import {cn} from '../../utils';

export type CardVariant = 'default' | 'subtle' | 'navy' | 'interactive';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: CardPadding;
}

const variantClasses: Record<CardVariant, string> = {
  default: 'bg-surface text-ink border border-border-subtle shadow-card ring-1 ring-inset ring-black/[0.02]',
  subtle: 'bg-surface-subtle text-ink border border-border-subtle/60',
  navy: 'bg-navy-900 text-ink-on-dark border border-navy-800 shadow-elevated',
  interactive:
    'bg-surface text-ink border border-border-subtle shadow-card ring-1 ring-inset ring-black/[0.02] transition-[border-color,box-shadow,transform] duration-150 ease-[var(--ease-restrained)] hover:border-violet-200 hover:shadow-elevated hover:-translate-y-0.5',
};

const paddingClasses: Record<CardPadding, string> = {
  none: 'p-0',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8',
};

export function Card({
  variant = 'default',
  padding = 'md',
  className,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl',
        variantClasses[variant],
        paddingClasses[padding],
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)} {...props} />
  );
}

export function CardTitle({
  className,
  ...props
}: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn(
        'font-display text-lg font-semibold leading-snug tracking-tight',
        className
      )}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn('text-sm leading-relaxed text-ink-secondary', className)}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('mt-4', className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'mt-6 flex items-center justify-between gap-3 border-t border-border-subtle pt-4',
        className
      )}
      {...props}
    />
  );
}
