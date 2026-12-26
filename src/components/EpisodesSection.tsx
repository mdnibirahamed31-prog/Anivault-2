import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Globe,
  Play,
  Search,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { fetchAnimeEpisodesPage } from '../services/jikanApi';
import { fetchKitsuEpisodesPage } from '../services/kitsuApi';
import { EpisodeItem, StreamingLink } from '../types/anime';
import { PosterImage } from './PosterImage';

interface EpisodesSectionProps {
  malId: number;
  animeTitle: string;
  altTitles?: string[];
  totalEpisodes: number | null;
  fallbackImage: string;
  streamingEpisodes: EpisodeItem[];
  streamingLinks: StreamingLink[];
  officialSiteUrl?: string | null;
  youtubePlaylistId?: string | null;
  episodesWatched: number;
  onMarkEpisode: (episodeNumber: number) => void;
  loadingInitial?: boolean;
}

const KITSU_PAGE_SIZE = 20;
const FREE_OFFICIAL_SITES = /youtube|tubi|pluto|retrocrush|hoopla|kanopy|freevee/i;

export function EpisodesSection({
  malId,
  animeTitle,
  altTitles = [],
  totalEpisodes,
  fallbackImage,
  streamingEpisodes,
  streamingLinks,
  officialSiteUrl = null,
  youtubePlaylistId = null,
  episodesWatched,
  onMarkEpisode,
  loadingInitial = false,
}: EpisodesSectionProps) {
  const [page, setPage] = useState(1);
  const [kitsuEpisodes, setKitsuEpisodes] = useState<EpisodeItem[]>([]);
  const [kitsuTotalCount, setKitsuTotalCount] = useState(0);
  const [kitsuLastPage, setKitsuLastPage] = useState(1);
  const [jikanMap, setJikanMap] = useState<Map<number, EpisodeItem>>(new Map());
  const [loadingPage, setLoadingPage] = useState(false);
  const [filterText, setFilterText] = useState('');
  const [ascending, setAscending] = useState(true);
  const [showFreePlayer, setShowFreePlayer] = useState(false);

  const titlesKey = altTitles.join('|');

  // Reset state when anime changes
  useEffect(() => {
    setPage(1);
    setKitsuEpisodes([]);
    setKitsuTotalCount(0);
    setKitsuLastPage(1);
    setJikanMap(new Map());
    setFilterText('');
    setShowFreePlayer(false);
  }, [malId]);

  // Fetch fast official episodes page from Kitsu (canonical titles, air dates, official thumbnails)
  useEffect(() => {
    let cancelled = false;
    setLoadingPage(true);

    const candidateTitles = [animeTitle, ...altTitles].filter(Boolean);
    fetchKitsuEpisodesPage(malId, candidateTitles, page, KITSU_PAGE_SIZE).then((res) => {
      if (cancelled) return;
      setKitsuEpisodes(res.episodes);
      setKitsuTotalCount(res.totalCount);
      setKitsuLastPage(res.lastVisiblePage);
      setLoadingPage(false);
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [malId, page, animeTitle, titlesKey]);

  // Quietly fetch Jikan MyAnimeList page metadata (scores, filler/recap flags, MAL episode URL)
  useEffect(() => {
    let cancelled = false;
    const jikanPage = Math.max(1, Math.ceil((page * KITSU_PAGE_SIZE) / 100));

    fetchAnimeEpisodesPage(malId, jikanPage).then((res) => {
      if (cancelled || res.episodes.length === 0) return;
      setJikanMap((prev) => {
        const next = new Map(prev);
        for (const ep of res.episodes) {
          next.set(ep.number, ep);
        }
        return next;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [malId, page]);

  // Best primary official link to fall back on if a specific episode lacks a direct stream URL
  const primaryStream = streamingLinks[0] ?? null;

  // Merge strictly official metadata: AniList official stream URLs/thumbnails + Kitsu complete official episodes + Jikan scores/filler flags
  const mergedEpisodes = useMemo(() => {
    const aniByNum = new Map<number, EpisodeItem>();
    for (const ep of streamingEpisodes) {
      aniByNum.set(ep.number, ep);
    }

    const base: EpisodeItem[] = [];
    const seen = new Set<number>();

    if (kitsuEpisodes.length > 0) {
      for (const kEp of kitsuEpisodes) {
        seen.add(kEp.number);
        const ani = aniByNum.get(kEp.number);
        const jEp = jikanMap.get(kEp.number);
        const officialTitle =
          ani?.title && !/^Episode\s+\d+$/i.test(ani.title)
            ? ani.title
            : kEp.title || jEp?.title || `Episode ${kEp.number}`;

        base.push({
          number: kEp.number,
          title: officialTitle,
          title_japanese: kEp.title_japanese || jEp?.title_japanese || null,
          aired: kEp.aired || jEp?.aired || null,
          score: jEp?.score ?? null,
          filler: jEp?.filler ?? false,
          recap: jEp?.recap ?? false,
          thumbnail: ani?.thumbnail || kEp.thumbnail || null,
          url: ani?.url || primaryStream?.url || jEp?.url || officialSiteUrl || null,
          site: ani?.url
            ? ani.site || 'Official Stream'
            : primaryStream?.site || (jEp?.url ? 'MyAnimeList' : officialSiteUrl ? 'Official Site' : null),
        });
      }
      // On single-page shows, include any verified streaming episode missing from Kitsu
      if (kitsuLastPage === 1) {
        for (const ani of streamingEpisodes) {
          if (!seen.has(ani.number)) {
            base.push(ani);
            seen.add(ani.number);
          }
        }
      }
    } else if (streamingEpisodes.length > 0) {
      for (const ani of streamingEpisodes) {
        const jEp = jikanMap.get(ani.number);
        base.push({
          ...ani,
          aired: jEp?.aired || null,
          score: jEp?.score ?? null,
          filler: jEp?.filler ?? false,
          recap: jEp?.recap ?? false,
          url: ani.url || primaryStream?.url || officialSiteUrl || null,
          site: ani.url ? ani.site || 'Official Stream' : primaryStream?.site || null,
        });
      }
    } else if (jikanMap.size > 0) {
      for (const jEp of jikanMap.values()) {
        base.push({
          ...jEp,
          url: primaryStream?.url || jEp.url || officialSiteUrl || null,
          site: primaryStream?.site || jEp.site || (officialSiteUrl ? 'Official Site' : null),
        });
      }
    }

    const query = filterText.trim().toLowerCase();
    const filtered = query
      ? base.filter(
          (ep) =>
            String(ep.number).includes(query) ||
            ep.title.toLowerCase().includes(query) ||
            (ep.title_japanese && ep.title_japanese.toLowerCase().includes(query))
        )
      : base;

    filtered.sort((a, b) => (ascending ? a.number - b.number : b.number - a.number));
    return filtered;
  }, [
    kitsuEpisodes,
    kitsuLastPage,
    streamingEpisodes,
    jikanMap,
    filterText,
    ascending,
    primaryStream,
    officialSiteUrl,
  ]);

  const effectiveTotal = Math.max(totalEpisodes ?? 0, kitsuTotalCount, mergedEpisodes.length);
  const lastVisiblePage = kitsuLastPage;

  return (
    <div id="modal-episodes-section" className="mt-9 scroll-mt-4">
      {/* Official Licensed Streaming Platforms + Official Website */}
      {(streamingLinks.length > 0 || officialSiteUrl) && (
        <div className="mb-6 rounded-xl border border-[#0891b2]/20 dark:border-[#45f3ff]/20 bg-[#0891b2]/[0.04] dark:bg-[#45f3ff]/[0.04] p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0891b2] dark:text-[#45f3ff]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Official Licensed Sources</span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {streamingLinks.slice(0, 8).map((link) => {
              const isFreePlatform = FREE_OFFICIAL_SITES.test(link.site);
              return (
                <a
                  key={link.site}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141a22] px-3 py-1.5 text-xs font-semibold text-[#0f172a] dark:text-white transition-colors hover:border-[#0891b2] dark:hover:border-[#45f3ff] hover:text-[#0891b2] dark:hover:text-[#45f3ff]"
                >
                  <span>{link.site}</span>
                  {isFreePlatform && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                      Free
                    </span>
                  )}
                  <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
                </a>
              );
            })}
            {officialSiteUrl && (
              <a
                href={officialSiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141a22] px-3 py-1.5 text-xs font-semibold text-[#334155] dark:text-[#cbd5e1] transition-colors hover:border-[#e11d74] dark:hover:border-[#ff2a85] hover:text-[#e11d74] dark:hover:text-[#ff2a85]"
              >
                <Globe className="h-3 w-3 opacity-80" aria-hidden="true" />
                <span>Official Website</span>
                <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* Official Free YouTube Playlist Player (only when verified by AniList) */}
      {youtubePlaylistId && (
        <div className="mb-6 overflow-hidden rounded-xl border border-emerald-500/25 bg-[#0b0c10]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                FREE OFFICIAL
              </span>
              <span>Official YouTube Episode Playlist</span>
            </div>
            <a
              href={`https://www.youtube.com/playlist?list=${youtubePlaylistId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#45f3ff] hover:underline"
            >
              <span>Open Playlist</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>

          {showFreePlayer ? (
            <div className="relative aspect-video w-full">
              <iframe
                src={`https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(youtubePlaylistId)}&rel=0&autoplay=1`}
                title={`${animeTitle} official YouTube playlist`}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 px-4 py-8 text-center">
              <button
                type="button"
                onClick={() => setShowFreePlayer(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-emerald-500 px-5 py-2.5 text-xs font-bold text-[#0b0c10] transition-transform hover:scale-105 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Play Free Official Playlist</span>
              </button>
              <p className="max-w-md text-[11px] text-[#9fb0c3]">
                Streams directly from the official licensed YouTube channel. Episode availability depends on licensing in your country.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Header + Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-lg font-bold text-[#0f172a] dark:text-white">
            All Official Episodes
          </h3>
          <p className="mt-0.5 text-xs text-[#64748b] dark:text-[#9fb0c3] tabular-nums">
            {effectiveTotal > 0 ? `${effectiveTotal} official episodes` : `${mergedEpisodes.length} listed episodes`}
            {lastVisiblePage > 1 ? ` · Page ${page} of ${lastVisiblePage}` : ''}
            {episodesWatched > 0 ? ` · ${episodesWatched} watched` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748b]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Find ep # or title..."
              aria-label="Filter official episodes"
              className="h-9 w-44 sm:w-48 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1f2833] pl-8 pr-2.5 text-xs text-[#0f172a] dark:text-white placeholder:text-[#64748b] outline-none focus:border-[#0891b2] dark:focus:border-[#45f3ff]"
            />
          </div>
          <button
            type="button"
            onClick={() => setAscending((v) => !v)}
            aria-label={ascending ? 'Sort episodes newest first' : 'Sort episodes oldest first'}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1f2833] px-3 text-xs font-semibold text-[#334155] dark:text-[#cbd5e1] transition-colors hover:text-[#0f172a] dark:hover:text-white cursor-pointer whitespace-nowrap"
          >
            <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{ascending ? '1 → Latest' : 'Latest → 1'}</span>
          </button>
        </div>
      </div>

      {/* Loading State */}
      {(loadingPage || loadingInitial) && mergedEpisodes.length === 0 ? (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-xl bg-slate-200 dark:bg-[#1f2833]"
            />
          ))}
        </div>
      ) : mergedEpisodes.length === 0 ? (
        <div className="mt-4 rounded-xl bg-slate-50 dark:bg-[#1f2833]/50 p-6 text-center text-sm text-[#64748b] dark:text-[#9fb0c3]">
          {filterText.trim()
            ? `No official episodes match "${filterText.trim()}" on this page.`
            : `Official episode listings for ${animeTitle} are not published yet.`}
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {mergedEpisodes.map((ep) => {
            const isWatched = episodesWatched >= ep.number;
            const hasLink = Boolean(ep.url);
            const actionLabel =
              ep.site === 'MyAnimeList'
                ? 'MAL Info'
                : ep.site === 'Official Site'
                  ? 'Official Site'
                  : ep.site
                    ? `Watch · ${ep.site}`
                    : 'Watch';

            return (
              <div
                key={`${malId}-${page}-${ep.number}`}
                className={`group flex items-center gap-3 rounded-xl border p-2.5 transition-colors ${
                  isWatched
                    ? 'border-[#0891b2]/35 dark:border-[#45f3ff]/30 bg-[#0891b2]/5 dark:bg-[#45f3ff]/[0.06]'
                    : 'border-slate-200/80 dark:border-white/[0.06] bg-slate-50/70 dark:bg-[#1f2833]/50 hover:border-slate-300 dark:hover:border-white/15'
                }`}
              >
                {/* Official Episode Thumbnail */}
                <div className="relative h-16 w-26 shrink-0 overflow-hidden rounded-lg bg-[#0b0c10]">
                  <PosterImage
                    src={ep.thumbnail || fallbackImage}
                    fallbackSrc={fallbackImage}
                    alt={`Episode ${ep.number}: ${ep.title}`}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute bottom-1 left-1 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                    EP {ep.number}
                  </span>
                </div>

                {/* Official Episode Info */}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-semibold text-[#0f172a] dark:text-white">
                    {ep.title}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#64748b] dark:text-[#9fb0c3] tabular-nums">
                    {ep.aired && <span>{ep.aired}</span>}
                    {ep.score !== null && ep.score !== undefined && (
                      <span className="inline-flex items-center gap-0.5 text-[#0891b2] dark:text-[#45f3ff]">
                        <Star className="h-2.5 w-2.5 fill-current" />
                        {ep.score.toFixed(1)}
                      </span>
                    )}
                    {ep.filler && (
                      <span className="font-semibold text-amber-600 dark:text-amber-400">
                        Filler
                      </span>
                    )}
                    {ep.recap && (
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        Recap
                      </span>
                    )}
                    {!ep.aired && ep.title_japanese && (
                      <span className="truncate max-w-[140px]">{ep.title_japanese}</span>
                    )}
                  </div>

                  {/* Episode Actions */}
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onMarkEpisode(isWatched ? ep.number - 1 : ep.number)}
                      aria-label={isWatched ? `Unmark episode ${ep.number}` : `Mark episode ${ep.number} watched`}
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                        isWatched
                          ? 'bg-[#0891b2] dark:bg-[#45f3ff] text-white dark:text-[#0b0c10]'
                          : 'bg-slate-200/80 dark:bg-white/10 text-[#334155] dark:text-[#cbd5e1] hover:text-[#0f172a] dark:hover:text-white'
                      }`}
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>{isWatched ? 'Watched' : 'Mark'}</span>
                    </button>

                    {hasLink && (
                      <a
                        href={ep.url!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0891b2] dark:text-[#45f3ff] hover:underline"
                      >
                        <span className="truncate max-w-[130px]">{actionLabel}</span>
                        <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Server Pagination (covers all episodes for long series like Naruto, One Piece, DBZ, Hunter x Hunter) */}
      {lastVisiblePage > 1 && (
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={page <= 1 || loadingPage}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 dark:border-white/10 px-3 text-xs font-semibold text-[#0f172a] dark:text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Prev</span>
          </button>
          <span className="text-xs font-semibold text-[#64748b] dark:text-[#9fb0c3] tabular-nums">
            Page {page} of {lastVisiblePage}
          </span>
          <button
            type="button"
            disabled={page >= lastVisiblePage || loadingPage}
            onClick={() => setPage((p) => Math.min(lastVisiblePage, p + 1))}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 dark:border-white/10 px-3 text-xs font-semibold text-[#0f172a] dark:text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
