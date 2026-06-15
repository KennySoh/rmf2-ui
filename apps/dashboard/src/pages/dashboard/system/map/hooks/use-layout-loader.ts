import { useEffect, useState } from 'react';
import type { Layout } from '../site/Layout';
import { loadLifLayout } from '../lif/parser';

/**
 * Fetches a LIF file, parses it into a Layout, and returns the result.
 * Returns null while loading or if no url is given.
 * Re-fetches when url changes.
 */
export function useLayoutLoader(url: string | null): Layout | null {
  const [layout, setLayout] = useState<Layout | null>(null);

  useEffect(() => {
    if (!url) {
      setLayout(null);
      return;
    }

    let cancelled = false;

    loadLifLayout(url)
      .then((parsed) => {
        if (!cancelled) setLayout(parsed);
      })
      .catch((err) => {
        if (!cancelled)
          console.error('[useLayoutLoader] Failed to load LIF:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [url]);

  return layout;
}
