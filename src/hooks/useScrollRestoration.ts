import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const PREFIX = 'hiet_scroll_pos:';

/**
 * Persists and restores vertical scroll position per route so navigating Back
 * lands users right where they left off.
 */
export function useScrollRestoration(enabled: boolean = true): void {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    const key = `${PREFIX}${pathname}`;

    const saved = window.sessionStorage.getItem(key);
    if (saved) {
      const y = Number(saved);
      if (Number.isFinite(y) && y > 0) {
        requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'auto' }));
      }
    }

    const saveScroll = () => {
      try {
        window.sessionStorage.setItem(key, String(window.scrollY));
      } catch {
        // Ignore sessionStorage errors
      }
    };

    window.addEventListener('scroll', saveScroll, { passive: true });
    return () => {
      saveScroll();
      window.removeEventListener('scroll', saveScroll);
    };
  }, [pathname, enabled]);
}
