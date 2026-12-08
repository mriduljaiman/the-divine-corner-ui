import { useEffect, useState } from 'react';
import { loadDisplays, displayFor } from '../../utils/display';
import { categoryService } from '../../services/categoryService';

/**
 * Customise Display settings for a category: starts with what the server rendered (ISR) and
 * swaps in the latest settings from the API, so admin changes show without waiting for a rebuild.
 */
export function usePosterDisplay(initial, categoryId) {
  const [display, setDisplay] = useState(initial || null);
  useEffect(() => {
    let alive = true;
    setDisplay(initial || null);
    if (!categoryId) return undefined;
    loadDisplays().then(list => {
      if (!alive || !list) return; // API unreachable: keep the server-rendered settings
      const d = displayFor(list, categoryId);
      setDisplay(prev => (JSON.stringify(prev) === JSON.stringify(d) ? prev : d));
    });
    return () => { alive = false; };
  }, [initial, categoryId]);
  return display;
}

let catsCache = null;
/** Active categories (with parentId) for menus; one request per visit. */
export function useCategories(initial) {
  const [cats, setCats] = useState(initial || catsCache || []);
  useEffect(() => {
    if (initial?.length) { catsCache = initial; return; }
    if (catsCache) { setCats(catsCache); return; }
    categoryService.getAllActiveCategories()
      .then(r => { catsCache = r.data || []; setCats(catsCache); })
      .catch(() => {});
  }, [initial]);
  return cats;
}
