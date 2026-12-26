import { memo } from 'react';
import { Bookmark, Check, Plus, Star } from 'lucide-react';
import { AnimeItem, WATCHLIST_LABELS, WatchlistEntry } from '../types/anime';
import { formatCountdown } from '../utils/timeFormat';
import { PosterImage } from './PosterImage';

interface AnimeCardProps {
  anime: AnimeItem;
  watchlistEntry?: WatchlistEntry;
  onSelect: (anime: AnimeItem) => void;
  onToggleWatchlist: (anime: AnimeItem) => void;
  staggerIndex?: number;
  revealed?: boolean;
}

export const AnimeCard = memo(function AnimeCard({
  anime,
  watchlistEntry,
  onSelect,
  onToggleWatchlist,
  staggerIndex,
  revealed = true,
}: AnimeCardProps) {
  const displayTitle = anime.title_english || anime.title;
  const inList = Boolean(watchlistEntry);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(anime);
    }
  };

  const useReveal = staggerIndex !== undefined;
  const delayMs = useReveal ? Math.min(staggerIndex, 10) * 45 : 0;
  const glowIdx = (anime.mal_id ?? staggerIndex ?? 0) % 5;

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onSelect(anime)}
      onKeyDown={handleKeyDown}
      style={useReveal && revealed ? { animationDelay: `${delayMs}ms` } : undefined}
      className={`card-glow-${glowIdx} group relative flex flex-col cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[#45f3ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#faf8ff] dark:focus-visible:ring-offset-[#090714] rounded-xl transition-transform duration-250 ease-out hover:-translate-y-1.5 active:scale-[0.98] ${
        useReveal ? (revealed ? 'animate-card-reveal' : 'opacity-0') : ''
      }`}
    >
      {/* Poster Container */}
      <div className="card-frame sheen-surface relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-violet-200/50 dark:border-white/[0.08] bg-[#e9e2ff] dark:bg-[#1a1533] shadow-sm transition-all duration-250 ease-out">
        <PosterImage
          src={anime.image_url}
          fallbackSrc={anime.fallback_keyart}
          alt={displayTitle}
          className="grade-poster h-full w-full object-cover transition-all duration-350 ease-out group-hover:scale-[1.07]"
        />

        {/* Subtle resting top gradient so score reads clearly on bright posters */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-[#090714]/75 to-transparent" />

        {/* Golden Star Rating Badge */}
        {anime.score !== null && (
          <div className="font-mono-num absolute right-2 top-2 z-10 flex items-center gap-1 rounded-md bg-[#090714]/85 px-2 py-0.5 text-[11px] font-semibold text-[#fef3c7] ring-1 ring-[#fbbf24]/30 transition-transform duration-200 group-hover:scale-105">
            <Star className="h-3 w-3 fill-[#fbbf24] text-[#fbbf24]" aria-hidden="true" />
            <span>{anime.score.toFixed(1)}</span>
          </div>
        )}

        {/* Saved indicator at top-left when in watchlist */}
        {inList && watchlistEntry && (
          <div
            className={`absolute left-2 top-2 z-10 flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold transition-transform duration-200 group-hover:scale-105 ${
              watchlistEntry.category === 'watching'
                ? 'bg-gradient-to-r from-[#45f3ff] to-[#38bdf8] text-[#090714]'
                : watchlistEntry.category === 'completed'
                  ? 'bg-gradient-to-r from-[#ff2a85] to-[#a855f7] text-white'
                  : 'bg-[#090714]/85 text-[#e9d5ff] ring-1 ring-[#a855f7]/40'
            }`}
          >
            <Bookmark className="h-3 w-3 fill-current" aria-hidden="true" />
            <span>{WATCHLIST_LABELS[watchlistEntry.category]}</span>
          </div>
        )}

        {/* Hover preview scrim + vibrant gradient watchlist button */}
        <div className="absolute inset-0 z-20 flex flex-col justify-end bg-gradient-to-t from-[#090714]/94 via-[#160f30]/42 to-transparent p-3 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
          <div className="mb-2 flex items-center justify-between gap-2 text-[11px] font-medium text-white/95 translate-y-2 transition-transform duration-250 ease-out group-hover:translate-y-0 group-focus-visible:translate-y-0">
            <span className="truncate">
              {anime.genres.slice(0, 2).map((g) => g.name).join(' · ') || anime.type || 'Anime'}
            </span>
            <span className="shrink-0 text-[#7ff8ff]">{anime.status}</span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWatchlist(anime);
            }}
            aria-label={inList ? `Remove ${displayTitle} from watchlist` : `Add ${displayTitle} to watchlist`}
            className={`flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold translate-y-3 transition-all duration-250 ease-out group-hover:translate-y-0 group-focus-visible:translate-y-0 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
              inList
                ? 'bg-white/20 text-white hover:bg-[#ff2a85]'
                : 'bg-gradient-to-r from-[#45f3ff] via-[#a855f7] to-[#ff2a85] text-white'
            }`}
          >
            {inList ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>In Watchlist</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add to Watchlist</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Clean unboxed metadata below poster */}
      <div className="mt-2.5 flex flex-col gap-0.5 px-0.5">
        <h3 className="font-display text-[15px] font-semibold leading-snug text-[#0f172a] dark:text-[#f0f4f8] line-clamp-1 transition-colors duration-200 group-hover:text-[#0891b2] dark:group-hover:text-[#45f3ff]">
          {displayTitle}
        </h3>
        <div className="flex items-center gap-1.5 text-xs text-[#64748b] dark:text-[#9fb0c3] tabular-nums">
          <span>{anime.year ?? 'TBA'}</span>
          <span aria-hidden="true">·</span>
          <span>{anime.episodes ? `${anime.episodes} eps` : anime.status}</span>
        </div>
        {anime.nextAiringEpisode && (
          <p className="text-[11px] font-semibold text-[#0891b2] dark:text-[#45f3ff] tabular-nums truncate">
            Ep {anime.nextAiringEpisode.episode} {formatCountdown(anime.nextAiringEpisode.airingAt)}
          </p>
        )}
      </div>
    </article>
  );
});
