import { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Play, Plus, Star } from 'lucide-react';
import { HERO_BACKDROP_FALLBACK } from '../data/fallbackAnime';
import { AnimeItem, WATCHLIST_LABELS, WatchlistEntry } from '../types/anime';
import { PosterImage } from './PosterImage';

interface HeroSpotlightProps {
  featured: AnimeItem[];
  paused?: boolean;
  onViewDetails: (anime: AnimeItem) => void;
  onToggleWatchlist: (anime: AnimeItem) => void;
  onGenreClick: (genre: string) => void;
  getWatchlistEntry: (malId: number) => WatchlistEntry | undefined;
}

const SLIDE_INTERVAL_MS = 8500;

export function HeroSpotlight({
  featured,
  paused = false,
  onViewDetails,
  onToggleWatchlist,
  onGenreClick,
  getWatchlistEntry,
}: HeroSpotlightProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [backdropStage, setBackdropStage] = useState<0 | 1>(0);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, active: false });

  const count = featured.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;
  const current = featured[safeIndex];

  useEffect(() => {
    setBackdropStage(0);
  }, [current?.mal_id]);

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = setInterval(() => {
      if (!document.hidden) {
        setActiveIndex((prev) => (prev + 1) % count);
      }
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [count, paused, safeIndex]);

  if (!current) return null;

  const entry = getWatchlistEntry(current.mal_id);
  const displayTitle = current.title_english || current.title;
  const hasRealBanner = Boolean(current.banner_url) && backdropStage === 0;
  const backdropSrc =
    backdropStage === 1
      ? HERO_BACKDROP_FALLBACK
      : current.banner_url || current.large_image_url || current.image_url || HERO_BACKDROP_FALLBACK;

  const handlePosterMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-py * 12).toFixed(2)),
      ry: Number((px * 12).toFixed(2)),
      active: true,
    });
  };

  const handlePosterLeave = () => {
    setTilt({ rx: 0, ry: 0, active: false });
  };

  return (
    <section className="relative w-full overflow-hidden bg-[#090714] text-white">
      {/* Full-width animated Ken Burns anime banner backdrop */}
      <div className="absolute inset-0 overflow-hidden">
        <div
          key={`${current.mal_id}-${backdropStage}`}
          className="animate-hero-banner h-full w-full"
        >
          <img
            src={backdropSrc}
            alt=""
            aria-hidden="true"
            decoding="async"
            loading="eager"
            referrerPolicy="no-referrer"
            onError={() => {
              if (backdropStage === 0) setBackdropStage(1);
            }}
            style={{ animationPlayState: paused ? 'paused' : 'running' }}
            className={`animate-ken-burns grade-banner h-full w-full object-cover object-center ${
              hasRealBanner ? 'opacity-90' : 'opacity-55 blur-sm'
            }`}
          />
        </div>

        {/* Vivid multi-colour energy aura orbs (GPU radial transforms) */}
        <div
          aria-hidden="true"
          className="animate-aura-cyan pointer-events-none absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full"
          style={{
            background: 'radial-gradient(circle, rgba(69,243,255,0.48) 0%, transparent 70%)',
          }}
        />
        <div
          aria-hidden="true"
          className="animate-aura-magenta pointer-events-none absolute -bottom-24 right-8 h-[380px] w-[380px] rounded-full"
          style={{
            background: 'radial-gradient(circle, rgba(255,42,133,0.44) 0%, transparent 70%)',
          }}
        />
        <div
          aria-hidden="true"
          className="animate-aura-cyan pointer-events-none absolute left-1/3 top-1/4 h-[340px] w-[340px] rounded-full"
          style={{
            animationDelay: '-5s',
            background: 'radial-gradient(circle, rgba(168,85,247,0.34) 0%, transparent 70%)',
          }}
        />

        {/* Violet-indigo cinema scrims keeping original anime art bright & vivid */}
        <div className="cinema-vignette pointer-events-none absolute inset-0" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#090714] via-[#0d0a20]/74 to-[#140d2b]/18" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090714] via-transparent to-[#090714]/40" />
      </div>

      {/* Main Content Container */}
      <div className="relative mx-auto flex max-w-[1440px] flex-col justify-between gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:min-h-[540px] lg:flex-row lg:items-center lg:px-10 lg:py-20">
        {/* Left Editorial Text Column (re-keys on slide change for choreographed entrance) */}
        <div key={current.mal_id} className="max-w-2xl flex-1">
          {/* Quiet kicker */}
          <p
            style={{ animationDelay: '40ms' }}
            className="animate-hero-stagger text-xs font-semibold tracking-wider text-[#45f3ff] uppercase"
          >
            Featured Spotlight
            {current.rank ? ` · Rank #${current.rank}` : ''}
          </p>

          <h1
            style={{ animationDelay: '110ms' }}
            className="animate-hero-stagger text-cinema-gradient mt-3 font-display text-3xl font-extrabold leading-[1.06] sm:text-5xl lg:text-[56px] text-balance"
          >
            {displayTitle}
          </h1>

          {/* Unboxed Metadata Strip */}
          <div
            style={{ animationDelay: '180ms' }}
            className="animate-hero-stagger mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#cbd5e1] tabular-nums"
          >
            {current.score !== null && (
              <span className="inline-flex items-center gap-1 font-semibold text-white">
                <Star className="h-4 w-4 fill-[#45f3ff] text-[#45f3ff]" aria-hidden="true" />
                {current.score.toFixed(2)}
              </span>
            )}
            <span aria-hidden="true" className="text-white/30">·</span>
            <span>{current.year ?? 'TBA'}</span>
            {current.episodes && (
              <>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span>{current.episodes} episodes</span>
              </>
            )}
            <span aria-hidden="true" className="text-white/30">·</span>
            <span className="text-[#ff2a85] font-medium">{current.status}</span>
          </div>

          {/* Interactive Colourful Genre Controls */}
          {current.genres.length > 0 && (
            <div
              style={{ animationDelay: '240ms' }}
              className="animate-hero-stagger mt-4 flex flex-wrap items-center gap-2"
            >
              {current.genres.slice(0, 4).map((genre, idx) => {
                const palette = [
                  'bg-[#45f3ff]/15 text-[#7ff8ff] border-[#45f3ff]/35 hover:bg-[#45f3ff]/28',
                  'bg-[#ff2a85]/15 text-[#ff85b8] border-[#ff2a85]/35 hover:bg-[#ff2a85]/28',
                  'bg-[#a855f7]/18 text-[#d8b4fe] border-[#a855f7]/40 hover:bg-[#a855f7]/30',
                  'bg-[#fbbf24]/15 text-[#fde68a] border-[#fbbf24]/35 hover:bg-[#fbbf24]/28',
                ][idx % 4];
                return (
                  <button
                    key={genre.mal_id}
                    type="button"
                    onClick={() => onGenreClick(genre.name)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all duration-150 hover:-translate-y-0.5 active:scale-95 cursor-pointer whitespace-nowrap ${palette}`}
                  >
                    {genre.name}
                  </button>
                );
              })}
            </div>
          )}

          {/* Concise Synopsis */}
          <p
            style={{ animationDelay: '300ms' }}
            className="animate-hero-stagger mt-5 max-w-xl text-[15px] leading-relaxed text-[#e3dcff]/90 line-clamp-3 sm:line-clamp-4"
          >
            {current.synopsis}
          </p>

          {/* Primary & Secondary CTAs */}
          <div
            style={{ animationDelay: '360ms' }}
            className="animate-hero-stagger mt-7 flex flex-wrap items-center gap-3"
          >
            <button
              type="button"
              onClick={() => onViewDetails(current)}
              className="sheen-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#45f3ff] via-[#a855f7] to-[#ff2a85] px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-[#a855f7]/35 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[#ff2a85]/45 active:scale-[0.97] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>View Details</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleWatchlist(current)}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-5 py-2.5 text-sm font-semibold transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.97] cursor-pointer whitespace-nowrap shrink-0 ${
                entry
                  ? 'border-[#ff2a85]/60 bg-[#ff2a85]/15 text-white hover:bg-[#ff2a85]/25'
                  : 'border-white/20 bg-white/[0.06] text-white hover:border-[#45f3ff]/60 hover:bg-white/[0.12]'
              }`}
            >
              {entry ? (
                <>
                  <Check className="h-4 w-4 text-[#ff2a85]" aria-hidden="true" />
                  <span>{WATCHLIST_LABELS[entry.category]}</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add to Watchlist</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Showcase Poster Card with Floating Levitation + 3D Mouse Tilt */}
        <div
          key={`poster-${current.mal_id}`}
          style={{ animationDelay: '180ms' }}
          className="animate-hero-stagger hidden lg:flex shrink-0 items-center justify-center pr-2"
        >
          <div className="animate-poster-float">
            <button
              type="button"
              onClick={() => onViewDetails(current)}
              onMouseMove={handlePosterMove}
              onMouseLeave={handlePosterLeave}
              aria-label={`Open details for ${displayTitle}`}
              style={{
                transform: tilt.active
                  ? `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale3d(1.035, 1.035, 1.035)`
                  : 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)',
                transition: tilt.active
                  ? 'transform 90ms ease-out, box-shadow 200ms ease-out'
                  : 'transform 420ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 300ms ease-out',
              }}
              className="group sheen-surface relative h-[360px] w-[256px] overflow-hidden rounded-2xl bg-[#1f2833] shadow-2xl shadow-black/75 ring-1 ring-white/15 hover:shadow-[0_24px_55px_-10px_rgba(69,243,255,0.35)] hover:ring-[#45f3ff]/50 cursor-pointer"
            >
              <PosterImage
                src={current.large_image_url || current.image_url}
                fallbackSrc={current.fallback_keyart}
                alt={displayTitle}
                loading="eager"
                className="grade-poster h-full w-full object-cover transition-all duration-500 ease-out group-hover:scale-[1.06]"
              />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Spotlight Switcher with Animated Progress Fill */}
      {count > 1 && (
        <div className="relative mx-auto flex max-w-[1440px] items-center justify-between px-4 pb-6 sm:px-6 lg:px-10">
          <div className="flex items-center gap-2">
            {featured.map((item, idx) => {
              const isActive = idx === safeIndex;
              return (
                <button
                  key={item.mal_id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Spotlight ${item.title_english || item.title}`}
                  className={`relative h-1.5 overflow-hidden rounded-full transition-all duration-300 cursor-pointer ${
                    isActive
                      ? 'w-10 bg-white/25'
                      : 'w-2 bg-white/30 hover:bg-white/60'
                  }`}
                >
                  {isActive && (
                    <span
                      key={`bar-${safeIndex}`}
                      style={{ animationPlayState: paused ? 'paused' : 'running' }}
                      className="animate-progress-drain absolute inset-0 rounded-full bg-gradient-to-r from-[#45f3ff] via-[#a855f7] via-55% to-[#ff2a85]"
                    />
                  )}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveIndex((prev) => (prev - 1 + count) % count)}
              aria-label="Previous spotlight anime"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/30 text-white/80 transition-all duration-150 hover:scale-105 hover:border-[#45f3ff] hover:text-[#45f3ff] active:scale-95 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveIndex((prev) => (prev + 1) % count)}
              aria-label="Next spotlight anime"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/30 text-white/80 transition-all duration-150 hover:scale-105 hover:border-[#45f3ff] hover:text-[#45f3ff] active:scale-95 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
