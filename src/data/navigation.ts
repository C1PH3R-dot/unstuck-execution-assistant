import type {AppRoutePath, RouteDefinition} from '../types';

export const APP_ROUTES: readonly RouteDefinition[] = [
  {
    path: '/',
    label: 'Home',
    title: 'UNSTUCK — From Overwhelmed to Done.',
    description: 'Your calm execution hub for turning unfinished work into real progress.',
    iconName: 'home',
  },
  {
    path: '/tasks',
    label: 'My Tasks',
    title: 'My Tasks · UNSTUCK',
    description: 'Manage, filter, and review all active and completed responsibilities.',
    iconName: 'check-square',
  },
  {
    path: '/rescue',
    label: 'Rescue Mode',
    title: '10-Minute Rescue Mode · UNSTUCK',
    description: 'Break inertia by shrinking an overwhelming task into one 10-minute action.',
    iconName: 'zap',
  },
  {
    path: '/deliverables',
    label: 'Deliverables',
    title: 'Deliverables · UNSTUCK',
    description: 'Drafts, outlines, briefs, and checklists generated from your work.',
    iconName: 'file-text',
  },
  {
    path: '/progress',
    label: 'Progress',
    title: 'Progress · UNSTUCK',
    description: 'Track completed tasks, execution steps, and finished Rescue Mode sprints.',
    iconName: 'trending-up',
  },
  {
    path: '/design-system',
    label: 'Design System',
    title: 'Design System · UNSTUCK',
    description: 'Visual identity, reusable design tokens, and shared UI primitives.',
    iconName: 'palette',
  },
] as const;

export const SIDEBAR_PRIMARY_ROUTES: readonly RouteDefinition[] = APP_ROUTES.filter(
  (route) =>
    route.path === '/' ||
    route.path === '/tasks' ||
    route.path === '/deliverables' ||
    route.path === '/progress'
);

export const RESCUE_ROUTE: RouteDefinition = APP_ROUTES[2];
export const DESIGN_SYSTEM_ROUTE: RouteDefinition = APP_ROUTES[5];

export function getRouteDefinition(path: string): RouteDefinition | undefined {
  return APP_ROUTES.find((route) => route.path === path);
}

export function isKnownRoute(path: string): path is AppRoutePath {
  return APP_ROUTES.some((route) => route.path === path);
}
