import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimeItem, WatchlistCategory, WatchlistEntry } from '../types/anime';

const STORAGE_KEY = 'anivault_watchlist_v1';

function readInitialWatchlist(): Record<number, WatchlistEntry> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed;
    }
  } catch {
    // Ignore storage access failures
  }
  return {};
}

export function useWatchlist() {
  const [entries, setEntries] = useState<Record<number, WatchlistEntry>>(readInitialWatchlist);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Ignore storage quota issues
    }
  }, [entries]);

  const setCategory = useCallback((anime: AnimeItem, category: WatchlistCategory) => {
    setEntries((prev) => {
      const existing = prev[anime.mal_id];
      const nextEpisodes =
        category === 'completed' && anime.episodes
          ? anime.episodes
          : existing?.episodesWatched ?? 0;

      return {
        ...prev,
        [anime.mal_id]: {
          anime,
          category,
          episodesWatched: nextEpisodes,
          addedAt: existing?.addedAt ?? Date.now(),
          updatedAt: Date.now(),
        },
      };
    });
  }, []);

  const removeFromWatchlist = useCallback((malId: number) => {
    setEntries((prev) => {
      if (!(malId in prev)) return prev;
      const next = { ...prev };
      delete next[malId];
      return next;
    });
  }, []);

  const toggleQuickWatchlist = useCallback((anime: AnimeItem) => {
    setEntries((prev) => {
      if (prev[anime.mal_id]) {
        const next = { ...prev };
        delete next[anime.mal_id];
        return next;
      }
      return {
        ...prev,
        [anime.mal_id]: {
          anime,
          category: 'plan_to_watch',
          episodesWatched: 0,
          addedAt: Date.now(),
          updatedAt: Date.now(),
        },
      };
    });
  }, []);

  const updateEpisodes = useCallback((malId: number, delta: number) => {
    setEntries((prev) => {
      const current = prev[malId];
      if (!current) return prev;
      const max = current.anime.episodes ?? 9999;
      const nextCount = Math.max(0, Math.min(max, current.episodesWatched + delta));
      const nextCategory: WatchlistCategory =
        current.anime.episodes && nextCount >= current.anime.episodes
          ? 'completed'
          : current.category === 'plan_to_watch' && nextCount > 0
            ? 'watching'
            : current.category;

      return {
        ...prev,
        [malId]: {
          ...current,
          episodesWatched: nextCount,
          category: nextCategory,
          updatedAt: Date.now(),
        },
      };
    });
  }, []);

  const setEpisodeCount = useCallback((anime: AnimeItem, count: number) => {
    setEntries((prev) => {
      const existing = prev[anime.mal_id];
      const max = anime.episodes ?? 9999;
      const clamped = Math.max(0, Math.min(max, count));
      const nextCategory: WatchlistCategory =
        anime.episodes && clamped >= anime.episodes
          ? 'completed'
          : clamped > 0
            ? 'watching'
            : existing?.category ?? 'plan_to_watch';

      return {
        ...prev,
        [anime.mal_id]: {
          anime,
          category: nextCategory,
          episodesWatched: clamped,
          addedAt: existing?.addedAt ?? Date.now(),
          updatedAt: Date.now(),
        },
      };
    });
  }, []);

  const getEntry = useCallback((malId: number): WatchlistEntry | undefined => entries[malId], [entries]);

  const list = useMemo(
    () => Object.values(entries).sort((a, b) => b.updatedAt - a.updatedAt),
    [entries]
  );

  const stats = useMemo(() => {
    let watching = 0;
    let completed = 0;
    let planToWatch = 0;
    let episodesLogged = 0;
    for (const item of list) {
      if (item.category === 'watching') watching++;
      else if (item.category === 'completed') completed++;
      else planToWatch++;
      episodesLogged += item.episodesWatched;
    }
    return {
      total: list.length,
      watching,
      completed,
      planToWatch,
      episodesLogged,
    };
  }, [list]);

  return {
    entries,
    list,
    stats,
    getEntry,
    setCategory,
    removeFromWatchlist,
    toggleQuickWatchlist,
    updateEpisodes,
    setEpisodeCount,
  };
}
