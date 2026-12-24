import {useId} from 'react';
import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import {ChevronDown} from 'lucide-react';
import {cn} from '../../utils';

interface FieldChromeProps {
  id: string;
  label?: string;
  helperText?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}

function FieldChrome({
  id,
  label,
  helperText,
  error,
  className,
  children,
}: FieldChromeProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label
          htmlFor={id}
          className="text-sm font-medium text-ink leading-tight"
        >
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-danger-ink">
          {error}
        </p>
      ) : (
        helperText && (
          <p id={`${id}-helper`} className="text-xs text-ink-muted">
            {helperText}
          </p>
        )
      )}
    </div>
  );
}

const controlBaseClasses =
  'w-full rounded-xl border bg-surface text-sm text-ink placeholder:text-ink-muted shadow-xs transition-[border-color,box-shadow,background-color] duration-150 ease-[var(--ease-restrained)] focus:outline-none focus:border-violet-600 focus:shadow-[var(--shadow-focus-violet)] disabled:bg-surface-subtle disabled:text-ink-muted disabled:cursor-not-allowed';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  wrapperClassName?: string;
}

export function Input({
  id,
  label,
  helperText,
  error,
  leftIcon,
  rightIcon,
  className,
  wrapperClassName,
  ...props
}: InputProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const describedBy = error
    ? `${fieldId}-error`
    : helperText
      ? `${fieldId}-helper`
      : undefined;

  return (
    <FieldChrome
      id={fieldId}
      label={label}
      helperText={helperText}
      error={error}
      className={wrapperClassName}
    >
      <div className="relative flex items-center">
        {leftIcon && (
          <span className="pointer-events-none absolute left-3.5 inline-flex text-ink-muted">
            {leftIcon}
          </span>
        )}
        <input
          id={fieldId}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn(
            controlBaseClasses,
            'h-10.5 px-3.5',
            Boolean(leftIcon) && 'pl-10',
            Boolean(rightIcon) && 'pr-10',
            error
              ? 'border-danger-ink focus:border-danger-ink focus:shadow-none'
              : 'border-border-subtle hover:border-border-strong',
            className
          )}
          {...props}
        />
        {rightIcon && (
          <span className="pointer-events-none absolute right-3.5 inline-flex text-ink-muted">
            {rightIcon}
          </span>
        )}
      </div>
    </FieldChrome>
  );
}

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  error?: string;
  wrapperClassName?: string;
}

export function Textarea({
  id,
  label,
  helperText,
  error,
  rows = 4,
  className,
  wrapperClassName,
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const describedBy = error
    ? `${fieldId}-error`
    : helperText
      ? `${fieldId}-helper`
      : undefined;

  return (
    <FieldChrome
      id={fieldId}
      label={label}
      helperText={helperText}
      error={error}
      className={wrapperClassName}
    >
      <textarea
        id={fieldId}
        rows={rows}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={cn(
          controlBaseClasses,
          'px-3.5 py-3 leading-relaxed resize-y',
          error
            ? 'border-danger-ink focus:border-danger-ink focus:shadow-none'
            : 'border-border-subtle hover:border-border-strong',
          className
        )}
        {...props}
      />
    </FieldChrome>
  );
}

export interface SelectOption {
  label: string;
  value: string;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  error?: string;
  options: readonly SelectOption[];
  wrapperClassName?: string;
}

export function Select({
  id,
  label,
  helperText,
  error,
  options,
  className,
  wrapperClassName,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const describedBy = error
    ? `${fieldId}-error`
    : helperText
      ? `${fieldId}-helper`
      : undefined;

  return (
    <FieldChrome
      id={fieldId}
      label={label}
      helperText={helperText}
      error={error}
      className={wrapperClassName}
    >
      <div className="relative flex items-center">
        <select
          id={fieldId}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn(
            controlBaseClasses,
            'h-10.5 appearance-none pl-3.5 pr-10 cursor-pointer',
            error
              ? 'border-danger-ink focus:border-danger-ink focus:shadow-none'
              : 'border-border-subtle hover:border-border-strong',
            className
          )}
          {...props}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3.5 h-4 w-4 text-ink-muted"
          aria-hidden="true"
        />
      </div>
    </FieldChrome>
  );
}
