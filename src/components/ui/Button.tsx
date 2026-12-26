import type {ButtonHTMLAttributes, ReactNode} from 'react';
import {Loader2} from 'lucide-react';
import {cn} from '../../utils';

export type ButtonVariant =
  | 'primary'
  | 'accent'
  | 'secondary'
  | 'ghost'
  | 'danger';

export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-violet-600 text-white border border-violet-500 shadow-xs hover:bg-violet-700 hover:border-violet-600 active:bg-violet-700',
  accent:
    'bg-violet-600 text-white border border-violet-600 shadow-xs hover:bg-violet-700 hover:border-violet-700 active:bg-violet-700',
  secondary:
    'bg-surface text-ink border border-border-subtle shadow-xs hover:bg-surface-subtle hover:border-border-strong',
  ghost:
    'bg-transparent text-ink-secondary border border-transparent hover:text-ink hover:bg-surface-subtle',
  danger:
    'bg-danger-bg text-danger-ink border border-danger-border hover:bg-[#fce7e6]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-4 text-sm rounded-lg gap-2',
  lg: 'h-11 px-5 text-sm rounded-xl gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled,
  leftIcon,
  rightIcon,
  children,
  className,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={cn(
        'inline-flex items-center justify-center font-medium whitespace-nowrap shrink-0 cursor-pointer',
        'transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-[var(--ease-restrained)]',
        'active:translate-y-px disabled:opacity-55 disabled:cursor-not-allowed disabled:active:translate-y-0',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!loading && rightIcon && (
        <span className="inline-flex shrink-0">{rightIcon}</span>
      )}
    </button>
  );
}
