export const PRODUCT_TOUR_STORAGE_KEY = 'unstuck:product-tour:v1';
export type ProductTourExit = 'completed' | 'dismissed';

export function hasSeenProductTour(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const value = window.localStorage.getItem(PRODUCT_TOUR_STORAGE_KEY);
    return value === 'completed' || value === 'dismissed';
  } catch {
    return false;
  }
}

export function saveProductTourExit(value: ProductTourExit): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PRODUCT_TOUR_STORAGE_KEY, value);
  } catch {
    // The tour remains usable when browser storage is unavailable.
  }
}
