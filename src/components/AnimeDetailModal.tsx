import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  ExternalLink,
  ListVideo,
  Play,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  HERO_BACKDROP_FALLBACK,
  getFallbackRecommendations,
} from '../data/fallbackAnime';
import {
  fetchAnimeCharacters,
  fetchAnimeFull,
  fetchAnimeRecommendations,
} from '../services/jikanApi';
import { fetchAniListDetails } from '../services/anilistApi';
import {
  AnimeItem,
  CharacterItem,
  EpisodeItem,
  RecommendationItem,
  StreamingLink,
  WATCHLIST_LABELS,
  WatchlistCategory,
  WatchlistEntry,
} from '../types/anime';
import { formatCountdown, formatLocalAirTime } from '../utils/timeFormat';
import { EpisodesSection } from './EpisodesSection';
import { PosterImage } from './PosterImage';

interface AnimeDetailModalProps {
  anime: AnimeItem;
  watchlistEntry?: WatchlistEntry;
  onClose: () => void;
  onSetCategory: (anime: AnimeItem, category: WatchlistCategory) => void;
  onRemoveWatchlist: (malId: number) => void;
  onSetEpisodeCount: (anime: AnimeItem, count: number) => void;
  onSelectRecommendation: (rec: RecommendationItem) => void;
  onSelectGenre: (genre: string) => void;
}

const CATEGORIES: WatchlistCategory[] = ['watching', 'completed', 'plan_to_watch'];

export function AnimeDetailModal({
  anime,
  watchlistEntry,
  onClose,
  onSetCategory,
  onRemoveWatchlist,
  onSetEpisodeCount,
  onSelectRecommendation,
  onSelectGenre,
}: AnimeDetailModalProps) {
  const [details, setDetails] = useState<AnimeItem>(anime);
  const [characters, setCharacters] = useState<CharacterItem[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [streamingEpisodes, setStreamingEpisodes] = useState<EpisodeItem[]>([]);
  const [streamingLinks, setStreamingLinks] = useState<StreamingLink[]>([]);
  const [officialSiteUrl, setOfficialSiteUrl] = useState<string | null>(null);
  const [youtubePlaylistId, setYoutubePlaylistId] = useState<string | null>(null);
  const [loadingExtras, setLoadingExtras] = useState(true);
  const [showTrailerIframe, setShowTrailerIframe] = useState(false);

  useEffect(() => {
    setDetails(anime);
    setCharacters([]);
    setRecommendations([]);
    setStreamingEpisodes([]);
    setStreamingLinks([]);
    setOfficialSiteUrl(null);
    setYoutubePlaylistId(null);
    setShowTrailerIframe(false);
    setLoadingExtras(true);

    let cancelled = false;

    const load = async () => {
      // Fire AniList (fast, single POST) and Jikan full metadata in parallel
      const aniPromise = fetchAniListDetails(anime.mal_id).then((aniDetails) => {
        if (cancelled || !aniDetails) return null;
        setDetails((prev) => ({
          ...prev,
          synopsis: prev.synopsis && prev.synopsis !== 'Loading full series details...'
            ? prev.synopsis
            : aniDetails.synopsis || prev.synopsis,
          banner_url: aniDetails.bannerImage || prev.banner_url || null,
          image_url: aniDetails.coverImage || prev.image_url,
          large_image_url: aniDetails.coverImage || prev.large_image_url || prev.image_url,
          status: aniDetails.status || prev.status,
          nextAiringEpisode: aniDetails.nextAiringEpisode ?? prev.nextAiringEpisode ?? null,
          sequels: aniDetails.sequels.length > 0 ? aniDetails.sequels : prev.sequels,
        }));
        if (aniDetails.characters.length > 0) {
          setCharacters(aniDetails.characters);
        }
        if (aniDetails.recommendations.length > 0) {
          setRecommendations(aniDetails.recommendations);
        }
        if (aniDetails.streamingEpisodes.length > 0) {
          setStreamingEpisodes(aniDetails.streamingEpisodes);
        }
        if (aniDetails.streamingLinks.length > 0) {
          setStreamingLinks(aniDetails.streamingLinks);
        }
        if (aniDetails.officialSiteUrl) {
          setOfficialSiteUrl(aniDetails.officialSiteUrl);
        }
        if (aniDetails.youtubePlaylistId) {
          setYoutubePlaylistId(aniDetails.youtubePlaylistId);
        }
        return aniDetails;
      });

      const fullPromise = fetchAnimeFull(anime.mal_id).then((full) => {
        if (cancelled || !full) return null;
        setDetails((prev) => ({
          ...prev,
          title: full.title || prev.title,
          title_english: full.title_english || prev.title_english,
          title_japanese: full.title_japanese || prev.title_japanese,
          score: full.score ?? prev.score,
          scored_by: full.scored_by ?? prev.scored_by,
          rank: full.rank ?? prev.rank,
          popularity: full.popularity ?? prev.popularity,
          members: full.members ?? prev.members,
          year: full.year ?? prev.year,
          season: full.season || prev.season,
          episodes: full.episodes ?? prev.episodes,
          duration: full.duration || prev.duration,
          status: full.status || prev.status,
          aired_string: full.aired_string || prev.aired_string,
          rating: full.rating || prev.rating,
          source: full.source || prev.source,
          type: full.type || prev.type,
          synopsis: full.synopsis || prev.synopsis,
          genres: full.genres.length > 0 ? full.genres : prev.genres,
          studios: full.studios.length > 0 ? full.studios : prev.studios,
          director: full.director || prev.director,
          trailer: full.trailer || prev.trailer,
          banner_url: prev.banner_url || full.banner_url || null,
          image_url: prev.image_url || full.image_url,
          large_image_url: prev.large_image_url || full.large_image_url,
          fallback_keyart: prev.fallback_keyart || full.fallback_keyart,
        }));
        return full;
      });

      const [aniDetails] = await Promise.all([aniPromise, fullPromise]);
      if (cancelled) return;

      // Only query Jikan characters/recommendations if AniList didn't supply them
      const fallbacks: Promise<void>[] = [];
      if (!aniDetails || aniDetails.characters.length === 0) {
        fallbacks.push(
          fetchAnimeCharacters(anime.mal_id).then((chars) => {
            if (!cancelled && chars.length > 0) setCharacters(chars);
          })
        );
      }
      if (!aniDetails || aniDetails.recommendations.length === 0) {
        fallbacks.push(
          fetchAnimeRecommendations(anime.mal_id).then((recs) => {
            if (!cancelled) {
              setRecommendations(recs.length > 0 ? recs : getFallbackRecommendations(anime.mal_id));
            }
          })
        );
      }

      if (fallbacks.length > 0) {
        await Promise.all(fallbacks);
      }

      if (!cancelled) {
        setLoadingExtras(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [anime]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const displayTitle = details.title_english || details.title;
  const hasRealBanner = Boolean(details.banner_url);
  const coverSrc = details.banner_url || details.large_image_url || details.image_url || HERO_BACKDROP_FALLBACK;
  const rawEmbed =
    details.trailer?.embed_url ||
    (details.trailer?.youtube_id
      ? `https://www.youtube.com/embed/${details.trailer.youtube_id}?rel=0`
      : null);
  const embedUrl = rawEmbed
    ? rawEmbed.includes('autoplay=')
      ? rawEmbed.replace(/autoplay=\d/, 'autoplay=1')
      : `${rawEmbed}${rawEmbed.includes('?') ? '&' : '?'}autoplay=1`
    : null;

  const metadataRows = [
    { label: 'Studio', value: details.studios.map((s) => s.name).join(', ') || 'TBA' },
    { label: 'Director / Producer', value: details.director || 'TBA' },
    { label: 'Episodes', value: details.episodes ? String(details.episodes) : 'Ongoing' },
    { label: 'Duration', value: details.duration || '24 min per ep' },
    { label: 'Status', value: details.status },
    { label: 'Aired', value: details.aired_string || (details.year ? String(details.year) : 'TBA') },
    { label: 'Rating', value: details.rating || 'PG-13' },
    { label: 'Source', value: details.source || 'Original' },
  ];

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-0 sm:p-4 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="anime-detail-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="animate-modal-in relative my-0 sm:my-6 w-full max-w-4xl overflow-hidden bg-white dark:bg-[#141a22] sm:rounded-2xl border-0 sm:border sm:border-slate-200 dark:sm:border-white/10 shadow-2xl"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close anime details"
          className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-md transition-colors hover:bg-[#ff2a85] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Cover Banner */}
        <div className="relative h-52 w-full overflow-hidden bg-[#0b0c10] sm:h-64">
          <PosterImage
            src={coverSrc}
            fallbackSrc={HERO_BACKDROP_FALLBACK}
            alt={displayTitle}
            loading="eager"
            className={`h-full w-full object-cover object-center ${
              hasRealBanner ? 'opacity-85' : 'opacity-50 blur-md scale-110'
            }`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-white dark:from-[#141a22] via-black/30 to-black/20" />
        </div>

        {/* Main Detail Body */}
        <div className="relative px-5 pb-8 sm:px-8">
          {/* Header Row with Overlapping Poster */}
          <div className="-mt-24 flex flex-col gap-6 sm:-mt-28 sm:flex-row sm:items-end">
            <div className="h-52 w-36 shrink-0 overflow-hidden rounded-xl bg-[#1f2833] shadow-2xl ring-2 ring-white/20 dark:ring-[#141a22] sm:h-60 sm:w-42">
              <PosterImage
                src={details.large_image_url || details.image_url}
                fallbackSrc={details.fallback_keyart}
                alt={displayTitle}
                loading="eager"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="flex-1 pt-1 sm:pb-2">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-[#64748b] dark:text-[#9fb0c3] tabular-nums">
                {details.score !== null && (
                  <span className="inline-flex items-center gap-1 text-[#0f172a] dark:text-white">
                    <Star className="h-3.5 w-3.5 fill-[#0891b2] text-[#0891b2] dark:fill-[#45f3ff] dark:text-[#45f3ff]" />
                    <span className="text-sm font-bold">{details.score.toFixed(2)}</span>
                  </span>
                )}
                {details.rank && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Rank #{details.rank}</span>
                  </>
                )}
                {details.popularity && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Popularity #{details.popularity}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="text-[#e11d74] dark:text-[#ff2a85]">{details.status}</span>
              </div>

              <h2
                id="anime-detail-title"
                className="mt-2 font-display text-2xl font-extrabold leading-tight tracking-tight text-[#0f172a] dark:text-white sm:text-3xl text-balance"
              >
                {displayTitle}
              </h2>

              {details.title_japanese && (
                <p className="mt-1 text-sm text-[#64748b] dark:text-[#9fb0c3]">
                  {details.title_japanese}
                </p>
              )}

              {/* Clickable Genres */}
              {details.genres.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {details.genres.map((genre) => (
                    <button
                      key={genre.mal_id}
                      type="button"
                      onClick={() => {
                        onSelectGenre(genre.name);
                        onClose();
                      }}
                      className="rounded-md bg-slate-100 dark:bg-[#1f2833] px-2.5 py-1 text-xs font-medium text-[#334155] dark:text-[#cbd5e1] transition-colors hover:bg-[#0891b2]/15 dark:hover:bg-[#45f3ff]/15 hover:text-[#0891b2] dark:hover:text-[#45f3ff] cursor-pointer"
                    >
                      {genre.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Watchlist Controls */}
          <div className="mt-6 flex flex-wrap items-center gap-2 border-y border-slate-200 dark:border-white/[0.08] py-4">
            <span className="mr-1 text-xs font-semibold text-[#64748b] dark:text-[#9fb0c3]">
              Watchlist:
            </span>
            {CATEGORIES.map((cat) => {
              const active = watchlistEntry?.category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onSetCategory(details, cat)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? cat === 'completed'
                        ? 'bg-[#e11d74] dark:bg-[#ff2a85] text-white'
                        : 'bg-[#0891b2] dark:bg-[#45f3ff] text-white dark:text-[#0b0c10]'
                      : 'bg-slate-100 dark:bg-[#1f2833] text-[#334155] dark:text-[#cbd5e1] hover:text-[#0f172a] dark:hover:text-white'
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{WATCHLIST_LABELS[cat]}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                document
                  .getElementById('modal-episodes-section')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-100 dark:bg-[#1f2833] px-3.5 py-2 text-xs font-semibold text-[#0891b2] dark:text-[#45f3ff] transition-colors hover:bg-[#0891b2]/15 dark:hover:bg-[#45f3ff]/15 cursor-pointer whitespace-nowrap"
            >
              <ListVideo className="h-3.5 w-3.5" aria-hidden="true" />
              <span>All Episodes{details.episodes ? ` (${details.episodes})` : ''}</span>
            </button>
            {watchlistEntry && (
              <button
                type="button"
                onClick={() => onRemoveWatchlist(details.mal_id)}
                className="ml-auto inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 px-3 py-2 text-xs font-medium text-[#64748b] dark:text-[#9fb0c3] transition-colors hover:border-[#ff2a85]/50 hover:text-[#e11d74] dark:hover:text-[#ff2a85] cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Remove</span>
              </button>
            )}
          </div>

          {/* Live Episode & Sequel Updates */}
          {(details.nextAiringEpisode || (details.sequels && details.sequels.length > 0)) && (
            <div className="mt-6 flex flex-col gap-2.5">
              {details.nextAiringEpisode && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0891b2]/25 dark:border-[#45f3ff]/25 bg-[#0891b2]/8 dark:bg-[#45f3ff]/8 px-4 py-3 text-sm tabular-nums">
                  <div className="flex items-center gap-2 font-semibold text-[#0891b2] dark:text-[#45f3ff]">
                    <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Episode {details.nextAiringEpisode.episode}{' '}
                      {formatCountdown(details.nextAiringEpisode.airingAt)}
                    </span>
                  </div>
                  <span className="text-xs text-[#475569] dark:text-[#cbd5e1]">
                    Broadcasts {formatLocalAirTime(details.nextAiringEpisode.airingAt)}
                  </span>
                </div>
              )}

              {details.sequels && details.sequels.length > 0 && (
                <div className="flex flex-col gap-2">
                  {details.sequels.slice(0, 2).map((seq) => (
                    <button
                      key={seq.mal_id}
                      type="button"
                      onClick={() =>
                        onSelectRecommendation({
                          mal_id: seq.mal_id,
                          title: seq.title,
                          image_url: seq.image_url || details.image_url,
                        })
                      }
                      className="group flex items-center justify-between gap-3 rounded-xl bg-slate-100 dark:bg-[#1f2833] px-4 py-3 text-left transition-colors hover:bg-slate-200/80 dark:hover:bg-[#273342] cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Sparkles
                          className={`h-4 w-4 shrink-0 ${
                            seq.status === 'Upcoming' || seq.status === 'Airing'
                              ? 'text-[#e11d74] dark:text-[#ff2a85]'
                              : 'text-[#64748b] dark:text-[#9fb0c3]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-medium text-[#64748b] dark:text-[#9fb0c3] shrink-0">
                          Sequel:
                        </span>
                        <span className="truncate font-display text-sm font-bold text-[#0f172a] dark:text-white">
                          {seq.title}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 text-xs text-[#64748b] dark:text-[#9fb0c3] tabular-nums">
                        <span
                          className={
                            seq.status === 'Upcoming' || seq.status === 'Airing'
                              ? 'font-semibold text-[#e11d74] dark:text-[#ff2a85]'
                              : ''
                          }
                        >
                          {seq.nextAiringEpisode
                            ? `Ep ${seq.nextAiringEpisode.episode} ${formatCountdown(seq.nextAiringEpisode.airingAt)}`
                            : seq.startDate
                              ? `${seq.status} · ${seq.startDate}`
                              : seq.status}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Synopsis + Metadata Split */}
          <div className="mt-7 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0f172a] dark:text-white">
                Synopsis
              </h3>
              <p className="mt-3 text-[15px] leading-relaxed text-[#334155] dark:text-[#cbd5e1] whitespace-pre-line">
                {details.synopsis}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-[#1f2833]/55 p-5">
              <h3 className="font-display text-base font-bold text-[#0f172a] dark:text-white">
                Series Details
              </h3>
              <dl className="mt-3.5 grid grid-cols-1 gap-2.5 text-sm">
                {metadataRows.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-start justify-between gap-4 border-b border-slate-200/70 dark:border-white/[0.06] pb-2 last:border-b-0 last:pb-0"
                  >
                    <dt className="shrink-0 text-xs font-medium text-[#64748b] dark:text-[#9fb0c3]">
                      {row.label}
                    </dt>
                    <dd className="text-right text-xs font-semibold text-[#0f172a] dark:text-white tabular-nums">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* Trailer Section */}
          <div className="mt-9">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-lg font-bold text-[#0f172a] dark:text-white">
                Official Trailer
              </h3>
              {details.trailer?.url && (
                <a
                  href={details.trailer.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0891b2] dark:text-[#45f3ff] hover:underline"
                >
                  <span>Open on YouTube</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>

            <div className="mt-3 overflow-hidden rounded-xl bg-[#0b0c10]">
              {showTrailerIframe && embedUrl ? (
                <div className="relative aspect-video w-full">
                  <iframe
                    src={embedUrl}
                    title={`${displayTitle} trailer`}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <div className="relative aspect-video w-full overflow-hidden">
                  <PosterImage
                    src={details.trailer?.thumbnail_url || coverSrc}
                    fallbackSrc={HERO_BACKDROP_FALLBACK}
                    alt={`${displayTitle} trailer preview`}
                    className="h-full w-full object-cover opacity-55"
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 p-4 text-center">
                    {embedUrl ? (
                      <button
                        type="button"
                        onClick={() => setShowTrailerIframe(true)}
                        className="inline-flex min-h-[48px] items-center gap-2.5 rounded-full bg-[#45f3ff] px-6 py-3 text-sm font-bold text-[#0b0c10] shadow-lg transition-transform hover:scale-105 cursor-pointer"
                      >
                        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                        <span>Play Trailer</span>
                      </button>
                    ) : (
                      <p className="text-sm font-medium text-white/80">
                        Trailer preview unavailable for this title.
                      </p>
                    )}
                    <p className="mt-2.5 text-xs text-white/70">
                      {displayTitle} · {details.year ?? 'TBA'} Promotional Preview
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Official Episodes & Licensed Streaming Links */}
          <EpisodesSection
            malId={details.mal_id}
            animeTitle={displayTitle}
            altTitles={[details.title, details.title_english || '', details.title_japanese || ''].filter(Boolean)}
            totalEpisodes={details.episodes}
            fallbackImage={coverSrc}
            streamingEpisodes={streamingEpisodes}
            streamingLinks={streamingLinks}
            officialSiteUrl={officialSiteUrl}
            youtubePlaylistId={youtubePlaylistId}
            episodesWatched={watchlistEntry?.episodesWatched ?? 0}
            onMarkEpisode={(epNum) => onSetEpisodeCount(details, epNum)}
            loadingInitial={loadingExtras}
          />

          {/* Main Characters Grid */}
          <div className="mt-9">
            <h3 className="font-display text-lg font-bold text-[#0f172a] dark:text-white">
              Main Characters
            </h3>
            {loadingExtras && characters.length === 0 ? (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-20 animate-pulse rounded-xl bg-slate-200 dark:bg-[#1f2833]"
                  />
                ))}
              </div>
            ) : characters.length === 0 ? (
              <p className="mt-3 text-sm text-[#64748b] dark:text-[#9fb0c3]">
                Character portraits could not be loaded for this title right now.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {characters.slice(0, 9).map((char) => (
                  <div
                    key={char.mal_id}
                    className="flex items-center gap-3 rounded-xl bg-slate-50 dark:bg-[#1f2833]/60 p-2.5"
                  >
                    <div className="h-14 w-11 shrink-0 overflow-hidden rounded-lg bg-[#0b0c10]">
                      <PosterImage
                        src={char.image_url}
                        fallbackSrc={details.image_url}
                        alt={char.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-semibold text-[#0f172a] dark:text-white">
                        {char.name}
                      </p>
                      <p className="mt-0.5 text-xs text-[#64748b] dark:text-[#9fb0c3]">
                        {char.role}
                        {char.voice_actor ? ` · ${char.voice_actor}` : ''}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Related / Recommended Anime */}
          <div className="mt-9">
            <h3 className="font-display text-lg font-bold text-[#0f172a] dark:text-white">
              Recommended Anime
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
              {recommendations.slice(0, 6).map((rec) => (
                <button
                  key={rec.mal_id}
                  type="button"
                  onClick={() => onSelectRecommendation(rec)}
                  className="group flex flex-col text-left cursor-pointer"
                >
                  <div className="aspect-[3/4] w-full overflow-hidden rounded-lg bg-[#1f2833]">
                    <PosterImage
                      src={rec.image_url}
                      fallbackSrc={details.fallback_keyart}
                      alt={rec.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <p className="mt-1.5 line-clamp-2 font-display text-xs font-semibold text-[#0f172a] dark:text-[#e2e8f0] transition-colors group-hover:text-[#0891b2] dark:group-hover:text-[#45f3ff]">
                    {rec.title}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
