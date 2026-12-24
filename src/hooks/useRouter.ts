import {useCallback, useEffect, useState} from 'react';

function normalizePath(pathname: string): string {
  if (!pathname || pathname === '/') {
    return '/';
  }
  return pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
}

export interface RouterState {
  currentPath: string;
  navigate: (to: string, options?: {replace?: boolean}) => void;
}

/**
 * Minimal client-side router backed by the browser History API.
 * Keeps the bundle dependency-free while supporting back/forward navigation.
 */
export function useRouter(): RouterState {
  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (typeof window === 'undefined') {
      return '/';
    }
    return normalizePath(window.location.pathname);
  });

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(normalizePath(window.location.pathname));
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((to: string, options?: {replace?: boolean}) => {
    if (typeof window === 'undefined') {
      return;
    }

    const nextPath = normalizePath(to);
    const currentNormalized = normalizePath(window.location.pathname);

    if (nextPath !== currentNormalized) {
      if (options?.replace) {
        window.history.replaceState({}, '', nextPath);
      } else {
        window.history.pushState({}, '', nextPath);
      }
      setCurrentPath(nextPath);
      window.scrollTo({top: 0, behavior: 'auto'});
    }
  }, []);

  return {currentPath, navigate};
}
