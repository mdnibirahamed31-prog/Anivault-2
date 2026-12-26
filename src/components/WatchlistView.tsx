import { useMemo, useState } from 'react';
import { Bookmark, Minus, Plus, Star, Trash2 } from 'lucide-react';
import {
  AnimeItem,
  WATCHLIST_LABELS,
  WatchlistCategory,
  WatchlistEntry,
} from '../types/anime';
import { PosterImage } from './PosterImage';

interface WatchlistViewProps {
  list: WatchlistEntry[];
  stats: {
    total: number;
    watching: number;
    completed: number;
    planToWatch: number;
    episodesLogged: number;
  };
  onSelectAnime: (anime: AnimeItem) => void;
  onSetCategory: (anime: AnimeItem, category: WatchlistCategory) => void;
  onUpdateEpisodes: (malId: number, delta: number) => void;
  onRemove: (malId: number) => void;
  onExplore: () => void;
}

type FilterTab = 'all' | WatchlistCategory;

export function WatchlistView({
  list,
  stats,
  onSelectAnime,
  onSetCategory,
  onUpdateEpisodes,
  onRemove,
  onExplore,
}: WatchlistViewProps) {
  const [activeTab, setActiveTab] = useState<FilterTab>('all');

  const filtered = useMemo(() => {
    if (activeTab === 'all') return list;
    return list.filter((entry) => entry.category === activeTab);
  }, [list, activeTab]);

  const tabs: { id: FilterTab; label: string; count: number }[] = [
    { id: 'all', label: 'All Saved', count: stats.total },
    { id: 'watching', label: 'Watching', count: stats.watching },
    { id: 'completed', label: 'Completed', count: stats.completed },
    { id: 'plan_to_watch', label: 'Plan to Watch', count: stats.planToWatch },
  ];

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10">
      {/* Page Title */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0f172a] dark:text-white">
            My Watchlist
          </h1>
          <p className="mt-1 text-sm text-[#64748b] dark:text-[#9fb0c3]">
            Your saved series and episode progress are stored locally in your browser.
          </p>
        </div>
      </div>

      {/* Summary Stats Row */}
      <div className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-4 border-y border-slate-200 dark:border-white/[0.08] py-5">
        <div>
          <p className="text-xs font-medium text-[#64748b] dark:text-[#9fb0c3]">Total Saved</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#0f172a] dark:text-white tabular-nums">
            {stats.total}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-[#64748b] dark:text-[#9fb0c3]">Watching</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#0891b2] dark:text-[#45f3ff] tabular-nums">
            {stats.watching}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-[#64748b] dark:text-[#9fb0c3]">Completed</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#e11d74] dark:text-[#ff2a85] tabular-nums">
            {stats.completed}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-[#64748b] dark:text-[#9fb0c3]">Episodes Logged</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#0f172a] dark:text-white tabular-nums">
            {stats.episodesLogged}
          </p>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="mt-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#0891b2] dark:bg-[#45f3ff] text-white dark:text-[#0b0c10]'
                  : 'bg-slate-200/70 dark:bg-[#1f2833] text-[#475569] dark:text-[#cbd5e1] hover:text-[#0f172a] dark:hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-xs tabular-nums ${
                  active ? 'opacity-85' : 'text-[#64748b] dark:text-[#9fb0c3]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Entries Grid */}
      {filtered.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-white/50 dark:bg-[#141a22]/60 px-6 py-16 text-center">
          <Bookmark className="h-10 w-10 text-[#64748b] dark:text-[#7f93a8]" aria-hidden="true" />
          <h2 className="mt-4 font-display text-xl font-bold text-[#0f172a] dark:text-white">
            {list.length === 0 ? 'Your watchlist is empty' : 'No anime in this category yet'}
          </h2>
          <p className="mt-2 max-w-md text-sm text-[#64748b] dark:text-[#9fb0c3]">
            Save titles as Watching, Completed, or Plan to Watch to track your progress across sessions.
          </p>
          <button
            type="button"
            onClick={onExplore}
            className="mt-6 min-h-[44px] rounded-lg bg-[#0891b2] dark:bg-[#45f3ff] px-5 py-2.5 text-sm font-bold text-white dark:text-[#0b0c10] transition-opacity hover:opacity-90 cursor-pointer"
          >
            Browse Top Anime
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((entry) => {
            const { anime, category, episodesWatched } = entry;
            const title = anime.title_english || anime.title;
            const totalEps = anime.episodes ?? null;
            const progressPct = totalEps ? Math.min(100, Math.round((episodesWatched / totalEps) * 100)) : 0;

            return (
              <div
                key={anime.mal_id}
                className="flex gap-4 rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#141a22] p-3.5 sm:p-4 transition-colors hover:border-[#0891b2]/40 dark:hover:border-[#45f3ff]/30"
              >
                <button
                  type="button"
                  onClick={() => onSelectAnime(anime)}
                  className="h-32 w-24 shrink-0 overflow-hidden rounded-xl bg-[#1f2833] cursor-pointer"
                >
                  <PosterImage
                    src={anime.image_url}
                    fallbackSrc={anime.fallback_keyart}
                    alt={title}
                    className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                  />
                </button>

                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectAnime(anime)}
                        className="text-left font-display text-base font-bold leading-snug text-[#0f172a] dark:text-white line-clamp-1 hover:text-[#0891b2] dark:hover:text-[#45f3ff] cursor-pointer"
                      >
                        {title}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(anime.mal_id)}
                        aria-label={`Remove ${title}`}
                        className="shrink-0 rounded-md p-1.5 text-[#64748b] transition-colors hover:bg-rose-500/10 hover:text-[#e11d74] dark:hover:text-[#ff2a85] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-1 flex items-center gap-2 text-xs text-[#64748b] dark:text-[#9fb0c3] tabular-nums">
                      {anime.score !== null && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#0891b2] dark:text-[#45f3ff]">
                          <Star className="h-3 w-3 fill-current" />
                          {anime.score.toFixed(1)}
                        </span>
                      )}
                      <span>·</span>
                      <span>{anime.year ?? 'TBA'}</span>
                      <span>·</span>
                      <span>{anime.status}</span>
                    </div>
                  </div>

                  {/* Episode progress bar */}
                  <div className="mt-3">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#64748b] dark:text-[#9fb0c3] tabular-nums">
                      <span>
                        Episode {episodesWatched}
                        {totalEps ? ` / ${totalEps}` : ''}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onUpdateEpisodes(anime.mal_id, -1)}
                          aria-label="Decrease episode count"
                          className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 dark:bg-[#1f2833] text-[#475569] dark:text-[#cbd5e1] hover:text-[#0f172a] dark:hover:text-white cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateEpisodes(anime.mal_id, 1)}
                          aria-label="Increase episode count"
                          className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 dark:bg-[#1f2833] text-[#0891b2] dark:text-[#45f3ff] hover:bg-[#0891b2]/15 dark:hover:bg-[#45f3ff]/15 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {totalEps && (
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#1f2833]">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${
                            category === 'completed'
                              ? 'bg-[#e11d74] dark:bg-[#ff2a85]'
                              : 'bg-[#0891b2] dark:bg-[#45f3ff]'
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Category Selector */}
                  <div className="mt-3">
                    <select
                      value={category}
                      onChange={(e) => onSetCategory(anime, e.target.value as WatchlistCategory)}
                      aria-label={`Change watchlist category for ${title}`}
                      className="h-8 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1f2833] px-2.5 text-xs font-semibold text-[#0f172a] dark:text-white outline-none focus:border-[#0891b2] dark:focus:border-[#45f3ff] cursor-pointer"
                    >
                      {(Object.keys(WATCHLIST_LABELS) as WatchlistCategory[]).map((cat) => (
                        <option key={cat} value={cat}>
                          {WATCHLIST_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
