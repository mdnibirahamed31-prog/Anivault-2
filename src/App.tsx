import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimeCard } from './components/AnimeCard';
import { AnimeDetailModal } from './components/AnimeDetailModal';
import { AnimeSection } from './components/AnimeSection';
import { FilterBar } from './components/FilterBar';
import { HeroSpotlight } from './components/HeroSpotlight';
import { Navbar } from './components/Navbar';
import { UpdatesStrip } from './components/UpdatesStrip';
import { UpdatesView } from './components/UpdatesView';
import { WatchlistView } from './components/WatchlistView';
import { FALLBACK_ANIME, SPOTLIGHT_MAL_IDS, pickFallbackKeyart } from './data/fallbackAnime';
import { useWatchlist } from './hooks/useWatchlist';
import {
  fetchAniListArtworkByMalIds,
  fetchUpcomingAiringSchedules,
  enrichAnimeWithAniListBanners,
} from './services/anilistApi';
import {
  fetchSeasonalAnime,
  fetchTopAnime,
  fetchTrendingAnime,
  searchAnimeLive,
} from './services/jikanApi';
import {
  AiringScheduleItem,
  AnimeItem,
  FilterState,
  GENRE_OPTIONS,
  NavView,
  RecommendationItem,
  WATCHLIST_LABELS,
  WatchlistCategory,
} from './types/anime';

const DEFAULT_FILTERS: FilterState = {
  query: '',
  genre: 'All',
  status: 'All',
  year: 'All Years',
  sortBy: 'score',
};

function readInitialTheme(): boolean {
  try {
    const saved = localStorage.getItem('anivault_theme');
    if (saved === 'light') return false;
    if (saved === 'dark') return true;
  } catch {
    // Ignore
  }
  return true;
}

export function App() {
  const [isDark, setIsDark] = useState<boolean>(readInitialTheme);
  const [activeView, setActiveView] = useState<NavView>('home');

  const [topAnime, setTopAnime] = useState<AnimeItem[]>(FALLBACK_ANIME);
  const [seasonalAnime, setSeasonalAnime] = useState<AnimeItem[]>(
    FALLBACK_ANIME.filter((a) => a.status === 'Airing' || (a.year && a.year >= 2023))
  );
  const [trendingAnime, setTrendingAnime] = useState<AnimeItem[]>(
    [...FALLBACK_ANIME].sort((a, b) => (a.popularity ?? 9999) - (b.popularity ?? 9999))
  );
  const [liveResults, setLiveResults] = useState<AnimeItem[] | null>(null);
  const [hasLiveSearch, setHasLiveSearch] = useState<boolean>(false);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [upcomingUpdates, setUpcomingUpdates] = useState<AiringScheduleItem[]>([]);

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [selectedAnime, setSelectedAnime] = useState<AnimeItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const {
    list: watchlistItems,
    stats: watchlistStats,
    getEntry,
    setCategory,
    removeFromWatchlist,
    toggleQuickWatchlist,
    updateEpisodes,
    setEpisodeCount,
  } = useWatchlist();

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('anivault_theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore
    }
  }, [isDark]);

  // Show quiet micro-toast feedback
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 2600);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Fetch real-time Jikan API feeds quietly on mount and batch ALL AniList artwork into 1 request
  useEffect(() => {
    let cancelled = false;
    const fallbackById = new Map(FALLBACK_ANIME.map((item) => [item.mal_id, item]));

    const hydrate = async () => {
      const [topRes, seasonalRes, trendingRes, scheduleRes] = await Promise.all([
        fetchTopAnime(24),
        fetchSeasonalAnime(18),
        fetchTrendingAnime(18),
        fetchUpcomingAiringSchedules(12),
      ]);

      if (cancelled) return;

      if (scheduleRes.length > 0) {
        setUpcomingUpdates(scheduleRes);
      }

      // Single batched AniList call for ALL unique IDs across all 3 sections
      const allIds = new Set<number>();
      for (const list of [topRes.items, seasonalRes.items, trendingRes.items]) {
        for (const item of list) allIds.add(item.mal_id);
      }
      const artMap = await fetchAniListArtworkByMalIds(Array.from(allIds));

      if (cancelled) return;

      const applyArtwork = (items: AnimeItem[]) =>
        items.map((item) => {
          const ani = artMap.get(item.mal_id);
          const verified = fallbackById.get(item.mal_id);
          const bestBanner = ani?.bannerImage || verified?.banner_url || item.banner_url || null;
          const bestCover = ani?.coverImage || verified?.image_url || item.image_url;
          return {
            ...item,
            banner_url: bestBanner,
            image_url: bestCover,
            large_image_url: bestCover,
            nextAiringEpisode: ani?.nextAiringEpisode ?? item.nextAiringEpisode ?? null,
            status: ani?.status || item.status,
          };
        });

      if (topRes.items.length > 0) setTopAnime(applyArtwork(topRes.items));
      if (seasonalRes.items.length > 0) setSeasonalAnime(applyArtwork(seasonalRes.items));
      if (trendingRes.items.length > 0) setTrendingAnime(applyArtwork(trendingRes.items));
    };

    hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  // Combined deduplicated catalog for instant autocomplete & fallback filtering
  const fullCatalog = useMemo(() => {
    const map = new Map<number, AnimeItem>();
    for (const item of [...FALLBACK_ANIME, ...topAnime, ...seasonalAnime, ...trendingAnime]) {
      const prev = map.get(item.mal_id);
      if (!prev) {
        map.set(item.mal_id, item);
      } else if (!prev.banner_url && item.banner_url) {
        map.set(item.mal_id, { ...prev, ...item });
      }
    }
    return Array.from(map.values());
  }, [topAnime, seasonalAnime, trendingAnime]);

  // Live Jikan search ONLY when inside Explore/Genres view (never lag typing on Home page!)
  useEffect(() => {
    if (activeView !== 'genres') {
      return;
    }

    const isFilterActive =
      filters.query.trim() !== '' ||
      filters.genre !== 'All' ||
      filters.status !== 'All' ||
      filters.year !== 'All Years';

    if (!isFilterActive) {
      setLiveResults(null);
      setHasLiveSearch(false);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      const genreObj = GENRE_OPTIONS.find((g) => g.label === filters.genre);
      try {
        const res = await searchAnimeLive({
          query: filters.query,
          genreId: genreObj?.malId ?? null,
          status: filters.status,
          year: filters.year,
          sortBy: filters.sortBy,
          limit: 24,
        });
        if (!cancelled) {
          setHasLiveSearch(true);
          if (res.length > 0) {
            const enriched = await enrichAnimeWithAniListBanners(res);
            if (!cancelled) setLiveResults(enriched);
          } else {
            setLiveResults([]);
          }
        }
      } catch {
        if (!cancelled) {
          setHasLiveSearch(false);
          setLiveResults(null);
        }
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeView, filters]);

  // Local filtered & sorted dataset (instantaneous + respects live empty results cleanly)
  const filteredAnime = useMemo(() => {
    const source = hasLiveSearch && liveResults !== null ? liveResults : fullCatalog;
    const q = filters.query.trim().toLowerCase();

    const matches = source.filter((item) => {
      if (q) {
        const inTitle = item.title.toLowerCase().includes(q);
        const inEnglish = item.title_english?.toLowerCase().includes(q) ?? false;
        const inGenre = item.genres.some((g) => g.name.toLowerCase().includes(q));
        if (!inTitle && !inEnglish && !inGenre) return false;
      }
      if (filters.genre !== 'All') {
        if (!item.genres.some((g) => g.name.toLowerCase() === filters.genre.toLowerCase())) {
          return false;
        }
      }
      if (filters.status !== 'All') {
        if (item.status.toLowerCase() !== filters.status.toLowerCase()) {
          return false;
        }
      }
      if (filters.year !== 'All Years') {
        const y = item.year;
        if (!y) return false;
        if (filters.year === '2010s' && (y < 2010 || y > 2019)) return false;
        if (filters.year === 'Classic' && y >= 2010) return false;
        if (/^\d{4}$/.test(filters.year) && y !== Number(filters.year)) return false;
      }
      return true;
    });

    const sorted = [...matches].sort((a, b) => {
      if (filters.sortBy === 'popularity') {
        return (a.popularity ?? 99999) - (b.popularity ?? 99999);
      }
      if (filters.sortBy === 'latest') {
        return (b.year ?? 0) - (a.year ?? 0);
      }
      return (b.score ?? 0) - (a.score ?? 0);
    });

    return sorted;
  }, [hasLiveSearch, liveResults, fullCatalog, filters]);

  const featuredSpotlight = useMemo(() => {
    const byId = new Map<number, AnimeItem>();
    for (const item of [...FALLBACK_ANIME, ...fullCatalog]) {
      if (!byId.has(item.mal_id)) {
        byId.set(item.mal_id, item);
      } else {
        const prev = byId.get(item.mal_id)!;
        if (!prev.banner_url && item.banner_url) {
          byId.set(item.mal_id, { ...prev, ...item });
        }
      }
    }
    const requested = SPOTLIGHT_MAL_IDS.map((id) => byId.get(id)).filter(
      (item): item is AnimeItem => Boolean(item)
    );
    return requested.length > 0 ? requested : topAnime.slice(0, 6);
  }, [fullCatalog, topAnime]);

  // Track user's Watchlist + requested spotlight & iconic series in the Updates view
  const trackedUpdateIds = useMemo(() => {
    const ids = new Set<number>();
    for (const entry of watchlistItems) ids.add(entry.anime.mal_id);
    for (const id of SPOTLIGHT_MAL_IDS) ids.add(id);
    for (const item of FALLBACK_ANIME.slice(0, 18)) ids.add(item.mal_id);
    return Array.from(ids);
  }, [watchlistItems]);

  const handleNavigate = useCallback((view: NavView) => {
    setActiveView(view);
    window.scrollTo({ top: 0 });
  }, []);

  const handleFilterChange = useCallback((partial: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...partial }));
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setLiveResults(null);
    setHasLiveSearch(false);
  }, []);

  const handleSearchSubmit = useCallback((query: string) => {
    setFilters((prev) => ({ ...prev, query }));
    setActiveView('genres');
    window.scrollTo({ top: 0 });
  }, []);

  const handleGenreJump = useCallback((genreName: string) => {
    const exists = GENRE_OPTIONS.some((g) => g.label.toLowerCase() === genreName.toLowerCase());
    setFilters({
      ...DEFAULT_FILTERS,
      genre: exists ? genreName : 'All',
      query: exists ? '' : genreName,
    });
    setActiveView('genres');
    window.scrollTo({ top: 0 });
  }, []);

  const handleQuickToggle = useCallback(
    (anime: AnimeItem) => {
      const existing = getEntry(anime.mal_id);
      toggleQuickWatchlist(anime);
      const title = anime.title_english || anime.title;
      showToast(existing ? `Removed "${title}" from watchlist` : `Added "${title}" to Plan to Watch`);
    },
    [getEntry, toggleQuickWatchlist, showToast]
  );

  const handleSetCategory = useCallback(
    (anime: AnimeItem, category: WatchlistCategory) => {
      setCategory(anime, category);
      const title = anime.title_english || anime.title;
      showToast(`Moved "${title}" to ${WATCHLIST_LABELS[category]}`);
    },
    [setCategory, showToast]
  );

  const handleRemoveWatchlist = useCallback(
    (malId: number) => {
      const existing = getEntry(malId);
      removeFromWatchlist(malId);
      if (existing) {
        showToast(`Removed "${existing.anime.title_english || existing.anime.title}"`);
      }
    },
    [getEntry, removeFromWatchlist, showToast]
  );

  const handleSetEpisodeCount = useCallback(
    (anime: AnimeItem, count: number) => {
      setEpisodeCount(anime, count);
      const title = anime.title_english || anime.title;
      showToast(
        count <= 0
          ? `Reset watched progress for "${title}"`
          : `Marked "${title}" up to Episode ${count}`
      );
    },
    [setEpisodeCount, showToast]
  );

  const handleSelectRecommendation = useCallback(
    (rec: RecommendationItem) => {
      const existing = fullCatalog.find((a) => a.mal_id === rec.mal_id);
      if (existing) {
        setSelectedAnime(existing);
        return;
      }
      setSelectedAnime({
        mal_id: rec.mal_id,
        title: rec.title,
        image_url: rec.image_url,
        large_image_url: rec.image_url,
        score: null,
        year: null,
        episodes: null,
        status: 'Completed',
        synopsis: 'Loading full series details...',
        genres: [],
        studios: [],
        fallback_keyart: pickFallbackKeyart([]),
      });
    },
    [fullCatalog]
  );

  const handleSelectByMalId = useCallback(
    (malId: number, fallbackTitle: string, fallbackImage: string) => {
      const existing = fullCatalog.find((a) => a.mal_id === malId);
      if (existing) {
        setSelectedAnime(existing);
        return;
      }
      setSelectedAnime({
        mal_id: malId,
        title: fallbackTitle,
        image_url: fallbackImage,
        large_image_url: fallbackImage,
        score: null,
        year: null,
        episodes: null,
        status: 'Airing',
        synopsis: 'Loading full series details...',
        genres: [],
        studios: [],
        fallback_keyart: pickFallbackKeyart([]),
      });
    },
    [fullCatalog]
  );

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-[#0c1020] dark:text-[#eef2f8] transition-colors duration-200">
      <Navbar
        activeView={activeView}
        onNavigate={handleNavigate}
        searchQuery={filters.query}
        onSearchChange={(q) => setFilters((prev) => ({ ...prev, query: q }))}
        onSearchSubmit={handleSearchSubmit}
        searchableAnime={fullCatalog}
        onSelectAnime={(anime) => setSelectedAnime(anime)}
        watchlistCount={watchlistStats.total}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
      />

      <main className="flex-1">
        <div key={activeView} className="animate-view-in">
          {activeView === 'home' && (
          <>
            <HeroSpotlight
              featured={featuredSpotlight}
              paused={Boolean(selectedAnime)}
              onViewDetails={setSelectedAnime}
              onToggleWatchlist={handleQuickToggle}
              onGenreClick={handleGenreJump}
              getWatchlistEntry={getEntry}
            />

            <UpdatesStrip
              items={upcomingUpdates}
              onSelectByMalId={handleSelectByMalId}
              onViewAll={() => handleNavigate('updates')}
            />

            <AnimeSection
              title="Trending Now"
              subtitle="Most popular series capturing attention across the community."
              items={trendingAnime}
              maxItems={6}
              onSelectAnime={setSelectedAnime}
              onToggleWatchlist={handleQuickToggle}
              getWatchlistEntry={getEntry}
              onViewAll={() => {
                setFilters({ ...DEFAULT_FILTERS, sortBy: 'popularity' });
                handleNavigate('genres');
              }}
            />

            <AnimeSection
              title="Top Airing This Season"
              subtitle="Standout currently broadcasting episodes worth adding to your weekly queue."
              items={seasonalAnime}
              maxItems={6}
              onSelectAnime={setSelectedAnime}
              onToggleWatchlist={handleQuickToggle}
              getWatchlistEntry={getEntry}
              onViewAll={() => handleNavigate('seasonal')}
            />

            <AnimeSection
              title="All-Time Favorites"
              subtitle="Highest-rated classics and modern masterpieces ranked by fans worldwide."
              items={topAnime}
              maxItems={12}
              onSelectAnime={setSelectedAnime}
              onToggleWatchlist={handleQuickToggle}
              getWatchlistEntry={getEntry}
              onViewAll={() => handleNavigate('top')}
            />
          </>
        )}

        {activeView === 'updates' && (
          <UpdatesView
            trackedMalIds={trackedUpdateIds}
            onSelectByMalId={handleSelectByMalId}
          />
        )}

        {activeView === 'top' && (
          <AnimeSection
            title="Top Rated Anime"
            subtitle="All-time highest-scored series and films curated live from MyAnimeList."
            items={topAnime}
            onSelectAnime={setSelectedAnime}
            onToggleWatchlist={handleQuickToggle}
            getWatchlistEntry={getEntry}
          />
        )}

        {activeView === 'seasonal' && (
          <AnimeSection
            title="Seasonal Airing"
            subtitle="Currently airing anime this broadcast season."
            items={seasonalAnime}
            onSelectAnime={setSelectedAnime}
            onToggleWatchlist={handleQuickToggle}
            getWatchlistEntry={getEntry}
          />
        )}

        {activeView === 'genres' && (
          <section className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10">
            <div className="mb-6">
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0f172a] dark:text-white">
                {filters.query.trim()
                  ? `Results for "${filters.query.trim()}"`
                  : filters.genre !== 'All'
                    ? `${filters.genre} Anime`
                    : 'Explore & Filter'}
              </h1>
              <p className="mt-1 text-sm text-[#64748b] dark:text-[#9fb0c3]">
                Filter by genre, broadcast status, release year, or sort order.
              </p>
            </div>

            <FilterBar
              filters={filters}
              onChange={handleFilterChange}
              onReset={handleResetFilters}
              resultCount={filteredAnime.length}
              isSearching={isSearching}
            />

            {isSearching && filteredAnime.length === 0 ? (
              <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 sm:gap-5">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div key={i} className="flex flex-col gap-2">
                    <div className="aspect-[3/4] w-full animate-pulse rounded-xl bg-slate-200 dark:bg-[#1f2833]" />
                    <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200 dark:bg-[#1f2833]" />
                  </div>
                ))}
              </div>
            ) : filteredAnime.length === 0 ? (
              <div className="mt-10 rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-white/50 dark:bg-[#141a22]/60 p-12 text-center">
                <h2 className="font-display text-lg font-bold text-[#0f172a] dark:text-white">
                  No matching anime found
                </h2>
                <p className="mt-1.5 text-sm text-[#64748b] dark:text-[#9fb0c3]">
                  Try adjusting your search query or clearing some active filters.
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-5 min-h-[40px] rounded-lg bg-[#0891b2] dark:bg-[#45f3ff] px-4 py-2 text-xs font-bold text-white dark:text-[#0b0c10] cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 sm:gap-5">
                {filteredAnime.map((anime) => (
                  <AnimeCard
                    key={anime.mal_id}
                    anime={anime}
                    watchlistEntry={getEntry(anime.mal_id)}
                    onSelect={setSelectedAnime}
                    onToggleWatchlist={handleQuickToggle}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {activeView === 'watchlist' && (
          <WatchlistView
            list={watchlistItems}
            stats={watchlistStats}
            onSelectAnime={setSelectedAnime}
            onSetCategory={handleSetCategory}
            onUpdateEpisodes={updateEpisodes}
            onRemove={handleRemoveWatchlist}
            onExplore={() => handleNavigate('top')}
          />
        )}
        </div>
      </main>

      {/* Clean Minimal Footer with Vibrant Prism Horizon Hairline */}
      <footer className="relative mt-12 bg-white/60 dark:bg-[#090714]/75">
        <div aria-hidden="true" className="cinema-divider h-[2px] w-full opacity-85" />
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-[#4e466a] dark:text-[#b4a9d6] sm:flex-row sm:px-6 lg:px-10">
          <div className="flex items-center gap-3">
            <span className="font-stylish text-sm font-black text-prism-brand">
              AniVault
            </span>
            <span aria-hidden="true">·</span>
            <span>Catalog powered by Jikan API (MyAnimeList)</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate('home')}
              className="hover:text-[#0f172a] dark:hover:text-white cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('updates')}
              className="hover:text-[#0f172a] dark:hover:text-white cursor-pointer"
            >
              Updates
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('top')}
              className="hover:text-[#0f172a] dark:hover:text-white cursor-pointer"
            >
              Top Anime
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('seasonal')}
              className="hover:text-[#0f172a] dark:hover:text-white cursor-pointer"
            >
              Seasonal
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('watchlist')}
              className="hover:text-[#0f172a] dark:hover:text-white cursor-pointer"
            >
              Watchlist
            </button>
          </div>
        </div>
      </footer>

      {/* Anime Detail Modal */}
      {selectedAnime && (
        <AnimeDetailModal
          anime={selectedAnime}
          watchlistEntry={getEntry(selectedAnime.mal_id)}
          onClose={() => setSelectedAnime(null)}
          onSetCategory={handleSetCategory}
          onRemoveWatchlist={handleRemoveWatchlist}
          onSetEpisodeCount={handleSetEpisodeCount}
          onSelectRecommendation={handleSelectRecommendation}
          onSelectGenre={handleGenreJump}
        />
      )}

      {/* Subtle Action Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-pop fixed bottom-5 right-5 z-50 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1f2833] px-4 py-3 text-xs font-semibold text-[#0f172a] dark:text-white shadow-xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default App;
