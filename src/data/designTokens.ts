export interface ColorSwatch {
  name: string;
  token: string;
  hex: string;
  swatchClass: string;
  border?: boolean;
  usage: string;
}

export interface TypeSample {
  role: string;
  family: string;
  spec: string;
  sample: string;
  className: string;
}

export const COLOR_SWATCHES: readonly ColorSwatch[] = [
  {
    name: 'Deep Navy 900',
    token: '--color-navy-900',
    hex: '#0E1525',
    swatchClass: 'bg-navy-900',
    usage: 'Primary text, dark anchors, primary actions',
  },
  {
    name: 'Deep Navy 800',
    token: '--color-navy-800',
    hex: '#162038',
    swatchClass: 'bg-navy-800',
    usage: 'Hover surfaces & dark card borders',
  },
  {
    name: 'Off-White Canvas',
    token: '--color-canvas',
    hex: '#F7F8FA',
    swatchClass: 'bg-canvas',
    border: true,
    usage: 'Calm default application background',
  },
  {
    name: 'Pure Surface',
    token: '--color-surface',
    hex: '#FFFFFF',
    swatchClass: 'bg-surface',
    border: true,
    usage: 'Elevated cards, header, form controls',
  },
  {
    name: 'Subtle Surface',
    token: '--color-surface-subtle',
    hex: '#F1F3F7',
    swatchClass: 'bg-surface-subtle',
    border: true,
    usage: 'Segmented controls & muted containers',
  },
  {
    name: 'Subtle Border',
    token: '--color-border-subtle',
    hex: '#E5E8EF',
    swatchClass: 'bg-border-subtle',
    border: true,
    usage: 'Hairline dividers & card boundaries',
  },
  {
    name: 'Violet 600',
    token: '--color-violet-600',
    hex: '#5B4FE9',
    swatchClass: 'bg-violet-600',
    usage: 'Focused accent, active indicators, key CTAs',
  },
  {
    name: 'Violet 50',
    token: '--color-violet-50',
    hex: '#F5F3FF',
    swatchClass: 'bg-violet-50',
    border: true,
    usage: 'Soft accent highlights & active rows',
  },
] as const;

export const TYPE_SAMPLES: readonly TypeSample[] = [
  {
    role: 'Display',
    family: 'Plus Jakarta Sans',
    spec: '36–48px · SemiBold · -0.02em',
    sample: 'From Overwhelmed to Done.',
    className:
      'font-display text-3xl sm:text-4xl font-semibold tracking-tight text-navy-900 leading-[1.12]',
  },
  {
    role: 'Section Heading',
    family: 'Plus Jakarta Sans',
    spec: '24px · SemiBold · -0.02em',
    sample: 'Clear structure for unfinished work',
    className:
      'font-display text-2xl font-semibold tracking-tight text-navy-900 leading-snug',
  },
  {
    role: 'Card Title',
    family: 'Plus Jakarta Sans',
    spec: '18px · SemiBold · -0.015em',
    sample: 'Turn scattered notes into an executable plan',
    className:
      'font-display text-lg font-semibold tracking-tight text-navy-900 leading-snug',
  },
  {
    role: 'Body Prose',
    family: 'DM Sans',
    spec: '15–16px · Regular · 1.6 line-height',
    sample:
      'Designed for calm focus and fast reading. High contrast, generous line spacing, and restrained accents keep attention on making real progress.',
    className: 'text-[15px] sm:text-base leading-relaxed text-ink-secondary max-w-2xl',
  },
  {
    role: 'Mono / Data',
    family: 'JetBrains Mono',
    spec: '13px · Regular · tabular-nums',
    sample: '01 · #5B4FE9 · 14.5h remaining · 2026-12-23',
    className: 'font-mono text-[13px] text-ink-secondary tabular-nums',
  },
] as const;
