"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

interface UseInfiniteSliceOptions {
  batchSize?: number;
  resetKey?: string;
  useContainerRoot?: boolean;
}

/**
 * Incrementally reveals items on scroll (infinite scroll) so lists and tables
 * with 1,000+ rows remain responsive without pagination buttons.
 */
export function useInfiniteSlice<T>(
  items: T[],
  {
    batchSize = 40,
    resetKey = "",
    useContainerRoot = false,
  }: UseInfiniteSliceOptions = {}
) {
  const [state, setState] = useState<{ key: string; count: number }>({
    key: resetKey,
    count: batchSize,
  });
  const [scrollRoot, setScrollRoot] = useState<HTMLElement | null>(null);
  const [sentinel, setSentinel] = useState<HTMLElement | null>(null);

  const effectiveCount = state.key === resetKey ? state.count : batchSize;
  const visibleCount = Math.min(effectiveCount, items.length);
  const hasMore = visibleCount < items.length;

  const loadMore = useCallback(() => {
    setState((prev) => {
      const base = prev.key === resetKey ? prev.count : batchSize;
      return {
        key: resetKey,
        count: Math.min(base + batchSize, items.length),
      };
    });
  }, [batchSize, items.length, resetKey]);

  useEffect(() => {
    if (!hasMore || !sentinel) return;
    if (useContainerRoot && !scrollRoot) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadMore();
        }
      },
      {
        root: useContainerRoot ? scrollRoot : null,
        rootMargin: "200px 0px",
      }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, sentinel, scrollRoot, useContainerRoot, loadMore]);

  const visibleItems = useMemo(
    () => items.slice(0, visibleCount),
    [items, visibleCount]
  );

  return {
    visibleItems,
    visibleCount,
    totalCount: items.length,
    hasMore,
    loadMore,
    setScrollRoot,
    setSentinel,
  };
}
