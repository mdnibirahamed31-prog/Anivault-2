import { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Menu, Moon, Search, Star, Sun, X } from 'lucide-react';
import { AnimeItem, NavView } from '../types/anime';
import { PosterImage } from './PosterImage';

interface NavbarProps {
  activeView: NavView;
  onNavigate: (view: NavView) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  searchableAnime: AnimeItem[];
  onSelectAnime: (anime: AnimeItem) => void;
  watchlistCount: number;
  isDark: boolean;
  onToggleTheme: () => void;
}

const NAV_LINKS: { id: NavView; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'updates', label: 'Updates' },
  { id: 'top', label: 'Top Anime' },
  { id: 'seasonal', label: 'Seasonal' },
  { id: 'genres', label: 'Genres' },
  { id: 'watchlist', label: 'Watchlist' },
];

export function Navbar({
  activeView,
  onNavigate,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  searchableAnime,
  onSelectAnime,
  watchlistCount,
  isDark,
  onToggleTheme,
}: NavbarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;
    const updateScroll = () => {
      rafId = 0;
      const y = window.scrollY;
      const next = y > 12;
      setScrolled((prev) => (prev === next ? prev : next));
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, y / maxScroll));
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${ratio})`;
      }
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScroll);
    };
    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const suggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return searchableAnime
      .filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          (a.title_english && a.title_english.toLowerCase().includes(q)) ||
          a.genres.some((g) => g.name.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [searchQuery, searchableAnime]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDropdownOpen(false);
    setMobileMenuOpen(false);
    onSearchSubmit(searchQuery);
  };

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-colors duration-150 ${
        scrolled
          ? 'bg-[#faf8ff]/92 dark:bg-[#090714]/90 backdrop-blur-md border-b border-violet-200/70 dark:border-violet-200/[0.12]'
          : 'bg-[#faf8ff]/82 dark:bg-[#090714]/76 border-b border-violet-200/40 dark:border-violet-200/[0.06]'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => {
            onNavigate('home');
            setMobileMenuOpen(false);
          }}
          className="font-stylish text-xl font-black tracking-tight text-prism-brand whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#45f3ff] rounded"
        >
          AniVault
        </button>

        {/* Zone 2: Primary Navigation Links */}
        <nav className="hidden lg:flex items-center gap-7" aria-label="Main navigation">
          {NAV_LINKS.map((link) => {
            const active = activeView === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => onNavigate(link.id)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#45f3ff] rounded ${
                  active
                    ? 'text-[#0891b2] dark:text-[#45f3ff]'
                    : 'text-[#475569] dark:text-[#9fb0c3] hover:text-[#0f172a] dark:hover:text-white'
                }`}
              >
                <span>{link.label}</span>
                {link.id === 'watchlist' && watchlistCount > 0 && (
                  <span className="ml-1.5 text-xs font-semibold text-[#e11d74] dark:text-[#ff2a85] tabular-nums">
                    {watchlistCount}
                  </span>
                )}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[19px] h-[3px] rounded-full bg-gradient-to-r from-[#45f3ff] via-[#a855f7] to-[#ff2a85]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Search + Theme Toggle + Mobile Menu */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div ref={searchWrapRef} className="relative hidden sm:block">
            <form onSubmit={handleSubmit} className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b] dark:text-[#9fb0c3]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setDropdownOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setDropdownOpen(false);
                  }
                }}
                placeholder="Search anime..."
                aria-label="Search anime"
                className="h-9 w-48 md:w-64 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100/90 dark:bg-[#1f2833]/80 pl-9 pr-8 text-sm text-[#0f172a] dark:text-white placeholder:text-[#64748b] dark:placeholder:text-[#7f93a8] outline-none transition-colors focus:border-[#0891b2] dark:focus:border-[#45f3ff]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#0f172a] dark:hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </form>

            {/* Live autocomplete dropdown */}
            {dropdownOpen && searchQuery.trim().length > 0 && (
              <div className="animate-dropdown-pop absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141a22] shadow-2xl">
                {suggestions.length > 0 ? (
                  <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                    {suggestions.map((item) => (
                      <li key={item.mal_id}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectAnime(item);
                            setDropdownOpen(false);
                          }}
                          className="flex w-full items-center gap-3 p-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-[#1f2833] cursor-pointer"
                        >
                          <div className="h-12 w-9 shrink-0 overflow-hidden rounded-md bg-[#1f2833]">
                            <PosterImage
                              src={item.image_url}
                              fallbackSrc={item.fallback_keyart}
                              alt={item.title_english || item.title}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-display text-sm font-semibold text-[#0f172a] dark:text-white">
                              {item.title_english || item.title}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#64748b] dark:text-[#9fb0c3] tabular-nums">
                              {item.score !== null && (
                                <span className="inline-flex items-center gap-0.5 text-[#0891b2] dark:text-[#45f3ff]">
                                  <Star className="h-3 w-3 fill-current" />
                                  {item.score.toFixed(1)}
                                </span>
                              )}
                              <span>·</span>
                              <span>{item.year ?? 'TBA'}</span>
                              <span>·</span>
                              <span>{item.type ?? 'TV'}</span>
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                    <li>
                      <button
                        type="button"
                        onClick={handleSubmit}
                        className="w-full px-3 py-2 text-center text-xs font-semibold text-[#0891b2] dark:text-[#45f3ff] hover:bg-slate-50 dark:hover:bg-[#1f2833] cursor-pointer"
                      >
                        View all results for &ldquo;{searchQuery.trim()}&rdquo;
                      </button>
                    </li>
                  </ul>
                ) : (
                  <div className="p-4 text-center">
                    <p className="text-xs text-[#64748b] dark:text-[#9fb0c3]">
                      No instant matches. Press Enter to search live catalog.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Light mode' : 'Dark mode'}
            className="group flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 text-[#475569] dark:text-[#9fb0c3] transition-all duration-200 hover:border-[#0891b2] dark:hover:border-[#45f3ff] hover:text-[#0f172a] dark:hover:text-white active:scale-90 cursor-pointer"
          >
            {isDark ? (
              <Sun className="h-4 w-4 transition-transform duration-300 group-hover:rotate-45" />
            ) : (
              <Moon className="h-4 w-4 transition-transform duration-300 group-hover:-rotate-12" />
            )}
          </button>

          {/* Mobile Watchlist Shortcut */}
          <button
            type="button"
            onClick={() => onNavigate('watchlist')}
            aria-label="Open Watchlist"
            className="relative flex h-9 w-9 lg:hidden items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 text-[#475569] dark:text-[#9fb0c3] transition-colors hover:text-[#0f172a] dark:hover:text-white cursor-pointer"
          >
            <Bookmark className="h-4 w-4" />
            {watchlistCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#ff2a85] px-1 text-[10px] font-bold text-white tabular-nums">
                {watchlistCount}
              </span>
            )}
          </button>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="flex h-9 w-9 lg:hidden items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 text-[#475569] dark:text-[#9fb0c3] transition-colors hover:text-[#0f172a] dark:hover:text-white cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="animate-dropdown-pop border-t border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0b0c10] px-4 py-4 lg:hidden">
          <form onSubmit={handleSubmit} className="relative mb-3 sm:hidden">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search anime..."
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#1f2833] pl-9 pr-3 text-sm text-[#0f172a] dark:text-white outline-none focus:border-[#45f3ff]"
            />
          </form>
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => {
              const active = activeView === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => {
                    onNavigate(link.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex min-h-[44px] items-center justify-between rounded-lg px-3 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0891b2]/10 dark:bg-[#45f3ff]/10 text-[#0891b2] dark:text-[#45f3ff]'
                      : 'text-[#475569] dark:text-[#9fb0c3] hover:bg-slate-100 dark:hover:bg-[#1f2833]'
                  }`}
                >
                  <span>{link.label}</span>
                  {link.id === 'watchlist' && watchlistCount > 0 && (
                    <span className="text-xs font-semibold text-[#e11d74] dark:text-[#ff2a85] tabular-nums">
                      {watchlistCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* GPU Scroll Progress Beam */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] overflow-hidden"
      >
        <div
          ref={progressBarRef}
          style={{
            transform: 'scaleX(0)',
            background: 'linear-gradient(90deg, #45f3ff 0%, #a855f7 38%, #ff2a85 72%, #fbbf24 100%)',
          }}
          className="h-full w-full origin-left will-change-transform"
        />
      </div>
    </header>
  );
}
