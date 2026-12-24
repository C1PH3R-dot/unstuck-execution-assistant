import {cn} from '../../utils';

export interface BrandMarkProps {
  /** Use 'light' on dark navy surfaces and 'dark' on off-white/white surfaces. */
  tone?: 'dark' | 'light';
  /** Render the wordmark alongside the geometric emblem. */
  showWordmark?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeMap = {
  sm: {icon: 'h-6 w-6', text: 'text-[15px] tracking-[0.06em]'},
  md: {icon: 'h-7 w-7', text: 'text-base tracking-[0.07em]'},
  lg: {icon: 'h-9 w-9', text: 'text-xl tracking-[0.08em]'},
} as const;

export function BrandMark({
  tone = 'dark',
  showWordmark = true,
  size = 'md',
  className,
}: BrandMarkProps) {
  const isLight = tone === 'light';
  const styles = sizeMap[size];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none',
        className
      )}
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className={cn('shrink-0', styles.icon)}
      >
        <rect
          width="32"
          height="32"
          rx="9"
          fill={isLight ? '#FFFFFF' : '#0E1525'}
        />
        <path
          d="M10 10.5V16.5C10 19.8137 12.6863 22.5 16 22.5C19.3137 22.5 22 19.8137 22 16.5V11"
          stroke={isLight ? '#0E1525' : '#FFFFFF'}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M18.75 13.75L22 10.5L25.25 13.75"
          stroke="#6F64F2"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {showWordmark && (
        <span
          className={cn(
            'font-display font-bold leading-none',
            styles.text,
            isLight ? 'text-ink-on-dark' : 'text-navy-900'
          )}
        >
          UNSTUCK
        </span>
      )}
    </span>
  );
}
