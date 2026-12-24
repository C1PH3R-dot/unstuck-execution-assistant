import type {ReactNode} from 'react';
import {cn} from '../../utils';

export interface TabItem<T extends string = string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

export interface TabsProps<T extends string = string> {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: 'segmented' | 'underline';
  ariaLabel?: string;
  className?: string;
}

export function Tabs<T extends string = string>({
  items,
  value,
  onChange,
  variant = 'segmented',
  ariaLabel = 'Tabs',
  className,
}: TabsProps<T>) {
  if (variant === 'underline') {
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={cn(
          'flex items-center gap-6 overflow-x-auto border-b border-border-subtle',
          className
        )}
      >
        {items.map((item) => {
          const isActive = item.value === value;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(item.value)}
              className={cn(
                'inline-flex items-center gap-2 border-b-2 px-0.5 py-3 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer',
                'transition-colors duration-150 ease-[var(--ease-restrained)]',
                isActive
                  ? 'border-violet-600 text-navy-900'
                  : 'border-transparent text-ink-secondary hover:text-ink hover:border-border-strong'
              )}
            >
              {item.icon && <span className="inline-flex shrink-0">{item.icon}</span>}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center gap-1 overflow-x-auto rounded-xl bg-surface-subtle p-1 max-w-full',
        className
      )}
    >
      {items.map((item) => {
        const isActive = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.value)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer',
              'transition-[background-color,color,box-shadow] duration-150 ease-[var(--ease-restrained)]',
              isActive
                ? 'bg-surface text-navy-900 shadow-xs'
                : 'text-ink-secondary hover:text-ink'
            )}
          >
            {item.icon && <span className="inline-flex shrink-0">{item.icon}</span>}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
