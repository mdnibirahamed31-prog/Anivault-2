import { ChevronRight } from 'lucide-react';
import { useInView } from '../hooks/useInView';
import { AnimeItem, WatchlistEntry } from '../types/anime';
import { AnimeCard } from './AnimeCard';

interface AnimeSectionProps {
  title: string;
  subtitle?: string;
  items: AnimeItem[];
  loading?: boolean;
  onSelectAnime: (anime: AnimeItem) => void;
  onToggleWatchlist: (anime: AnimeItem) => void;
  getWatchlistEntry: (malId: number) => WatchlistEntry | undefined;
  onViewAll?: () => void;
  maxItems?: number;
}

export function AnimeSection({
  title,
  subtitle,
  items,
  loading = false,
  onSelectAnime,
  onToggleWatchlist,
  getWatchlistEntry,
  onViewAll,
  maxItems,
}: AnimeSectionProps) {
  const visible = maxItems ? items.slice(0, maxItems) : items;
  const { ref, inView } = useInView<HTMLElement>(0.04);

  return (
    <section
      ref={ref}
      className="cv-auto mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10"
    >
      <div
        className={`mb-6 flex items-end justify-between gap-4 ${
          inView ? 'animate-section-header' : 'opacity-0'
        }`}
      >
        <div>
          <h2 className="font-stylish text-2xl font-extrabold tracking-tight text-section-prism sm:text-[28px]">
            {title}
          </h2>
          <div aria-hidden="true" className="mt-1.5 h-1 w-14 rounded-full bg-gradient-to-r from-[#45f3ff] via-[#a855f7] to-[#ff2a85]" />
          {subtitle && (
            <p className="mt-2 text-sm text-[#4e466a] dark:text-[#b4a9d6]">{subtitle}</p>
          )}
        </div>
        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="group/link inline-flex items-center gap-1 text-sm font-semibold text-[#0891b2] dark:text-[#45f3ff] transition-opacity hover:opacity-85 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>View all</span>
            <ChevronRight
              className="h-4 w-4 transition-transform duration-200 group-hover/link:translate-x-1"
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      {loading && visible.length === 0 ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 sm:gap-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="flex flex-col gap-2">
              <div className="aspect-[3/4] w-full animate-pulse rounded-xl bg-slate-200 dark:bg-[#1f2833]" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200 dark:bg-[#1f2833]" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-[#1f2833]" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 sm:gap-5">
          {visible.map((anime, idx) => (
            <AnimeCard
              key={anime.mal_id}
              anime={anime}
              watchlistEntry={getWatchlistEntry(anime.mal_id)}
              onSelect={onSelectAnime}
              onToggleWatchlist={onToggleWatchlist}
              staggerIndex={idx}
              revealed={inView}
            />
          ))}
        </div>
      )}
    </section>
  );
}
