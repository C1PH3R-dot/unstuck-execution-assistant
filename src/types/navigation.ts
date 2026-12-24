export type AppRoutePath =
  | '/'
  | '/tasks'
  | '/rescue'
  | '/deliverables'
  | '/progress'
  | '/design-system';

export interface RouteDefinition {
  path: AppRoutePath;
  label: string;
  title: string;
  description: string;
  iconName:
    | 'home'
    | 'check-square'
    | 'zap'
    | 'file-text'
    | 'trending-up'
    | 'palette';
}
