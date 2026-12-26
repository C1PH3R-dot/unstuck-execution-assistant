export type OrbState = 'idle' | 'listening';

export const hexToRgb = (hex: string): [number, number, number] => {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((char) => char + char).join('') : clean;
  const value = Number.parseInt(full, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

export const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

type OrbParameters = {
  tempo: number;
  spin: number;
  breathe: number;
  drift: number;
  ripple: number;
  swell: number;
  flow: number;
  swirl: number;
  pulse: number;
  pulseRate: number;
  ring: number;
  jitter: number;
  shake: number;
  alpha: number;
  rest: number;
};

const ORB_STATES: Record<OrbState, OrbParameters> = {
  idle: {tempo: 1, spin: 0.14, breathe: 0.05, drift: 1, ripple: 0, swell: 0.04, flow: 0, swirl: 0, pulse: 0, pulseRate: 1, ring: 0, jitter: 0, shake: 0, alpha: 0.72, rest: 0},
  listening: {tempo: 1, spin: 0.55, breathe: 0.012, drift: 0, ripple: 1, swell: 0.12, flow: 0, swirl: 0, pulse: 0, pulseRate: 1, ring: 0, jitter: 0, shake: 0, alpha: 0.92, rest: 0.55},
};

export const blendOrbState = (state: OrbState, target: OrbState, progress: number): OrbParameters => {
  const from = ORB_STATES[state];
  const to = ORB_STATES[target];
  const amount = clamp01(progress);
  return Object.fromEntries(
    Object.keys(from).map((key) => [key, from[key as keyof OrbParameters] * (1 - amount) + to[key as keyof OrbParameters] * amount]),
  ) as OrbParameters;
};

export type {OrbParameters};
