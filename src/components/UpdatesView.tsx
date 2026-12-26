import { useEffect, useState } from 'react';
import { ArrowRight, Calendar, Clock, Sparkles, Star } from 'lucide-react';
import {
  SeriesUpdateEntry,
  fetchRecentlyAiredSchedules,
  fetchSeriesSequelUpdates,
  fetchUpcomingAiringSchedules,
} from '../services/anilistApi';
import { AiringScheduleItem } from '../types/anime';
import {
  formatCountdown,
  formatLocalAirTime,
  formatTimeAgo,
} from '../utils/timeFormat';
import { PosterImage } from './PosterImage';

interface UpdatesViewProps {
  trackedMalIds: number[];
  onSelectByMalId: (malId: number, fallbackTitle: string, fallbackImage: string) => void;
}

type UpdatesTab = 'series' | 'upcoming' | 'recent';

export function UpdatesView({ trackedMalIds, onSelectByMalId }: UpdatesViewProps) {
  const [activeTab, setActiveTab] = useState<UpdatesTab>('series');
  const [seriesUpdates, setSeriesUpdates] = useState<SeriesUpdateEntry[]>([]);
  const [upcoming, setUpcoming] = useState<AiringScheduleItem[]>([]);
  const [recent, setRecent] = useState<AiringScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Lightweight 60s tick to refresh countdown labels without lag
  useEffect(() => {
    const id = setInterval(() => {
      if (!document.hidden) setNowMs(Date.now());
    }, 60000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const load = async () => {
      const [seriesRes, upcomingRes, recentRes] = await Promise.all([
        fetchSeriesSequelUpdates(trackedMalIds),
        fetchUpcomingAiringSchedules(24),
        fetchRecentlyAiredSchedules(24),
      ]);
      if (cancelled) return;
      setSeriesUpdates(seriesRes);
      setUpcoming(upcomingRes);
      setRecent(recentRes);
      setLoading(false);
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [trackedMalIds]);

  const tabs: { id: UpdatesTab; label: string; count: number }[] = [
    { id: 'series', label: 'Series & Sequels', count: seriesUpdates.length },
    { id: 'upcoming', label: 'Upcoming Episodes', count: upcoming.length },
    { id: 'recent', label: 'Just Aired', count: recent.length },
  ];

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0f172a] dark:text-white">
          Anime Updates
        </h1>
        <p className="mt-1 text-sm text-[#64748b] dark:text-[#9fb0c3]">
          Live episode countdowns, recently aired releases, and next-season sequel updates.
        </p>
      </div>

      {/* Segmented Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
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
              {!loading && tab.count > 0 && (
                <span className={`text-xs tabular-nums ${active ? 'opacity-85' : 'opacity-65'}`}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-2xl bg-slate-200 dark:bg-[#1f2833]"
            />
          ))}
        </div>
      )}

      {/* Tab 1: Series & Sequels (Featured Catalog + Watchlist) */}
      {!loading && activeTab === 'series' && (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {seriesUpdates.length === 0 ? (
            <p className="text-sm text-[#64748b] dark:text-[#9fb0c3]">
              Live series updates are temporarily unavailable. Please try again in a moment.
            </p>
          ) : (
            seriesUpdates.map((entry) => {
              const latestSequel = entry.sequels[entry.sequels.length - 1] ?? null;
              const upcomingSequel = entry.sequels.find(
                (s) => s.status === 'Airing' || s.status === 'Upcoming'
              );
              const featuredSequel = upcomingSequel || latestSequel;

              return (
                <div
                  key={entry.mal_id}
                  className="flex gap-4 rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#141a22] p-4 transition-colors hover:border-[#0891b2]/45 dark:hover:border-[#45f3ff]/35"
                >
                  <button
                    type="button"
                    onClick={() => onSelectByMalId(entry.mal_id, entry.title, entry.image_url)}
                    className="h-32 w-22 shrink-0 overflow-hidden rounded-xl bg-[#1f2833] cursor-pointer"
                  >
                    <PosterImage
                      src={entry.image_url}
                      alt={entry.title}
                      className="h-full w-full object-cover"
                    />
                  </button>

                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectByMalId(entry.mal_id, entry.title, entry.image_url)}
                          className="truncate text-left font-display text-base font-bold text-[#0f172a] dark:text-white hover:text-[#0891b2] dark:hover:text-[#45f3ff] cursor-pointer"
                        >
                          {entry.title}
                        </button>
                        {entry.score !== null && (
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#0f172a] dark:text-white tabular-nums">
                            <Star className="h-3 w-3 fill-[#0891b2] text-[#0891b2] dark:fill-[#45f3ff] dark:text-[#45f3ff]" />
                            {entry.score.toFixed(1)}
                          </span>
                        )}
                      </div>

                      <p className="mt-0.5 text-xs text-[#64748b] dark:text-[#9fb0c3] tabular-nums">
                        <span
                          className={`font-semibold ${
                            entry.status === 'Airing'
                              ? 'text-[#0891b2] dark:text-[#45f3ff]'
                              : entry.status === 'Upcoming'
                                ? 'text-[#e11d74] dark:text-[#ff2a85]'
                                : ''
                          }`}
                        >
                          {entry.status}
                        </span>
                        {entry.episodes ? ` · ${entry.episodes} episodes` : ''}
                      </p>
                    </div>

                    {/* Next Airing Episode Highlight */}
                    {entry.nextAiringEpisode && (
                      <div className="flex items-center gap-2 rounded-lg bg-[#0891b2]/10 dark:bg-[#45f3ff]/10 px-3 py-2 text-xs font-semibold text-[#0891b2] dark:text-[#45f3ff] tabular-nums">
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          Ep {entry.nextAiringEpisode.episode} {formatCountdown(entry.nextAiringEpisode.airingAt, nowMs)}
                        </span>
                        <span className="ml-auto hidden sm:inline font-normal opacity-80">
                          {formatLocalAirTime(entry.nextAiringEpisode.airingAt)}
                        </span>
                      </div>
                    )}

                    {/* Sequel / Next Season Update */}
                    {featuredSequel && (
                      <button
                        type="button"
                        onClick={() =>
                          onSelectByMalId(
                            featuredSequel.mal_id,
                            featuredSequel.title,
                            featuredSequel.image_url || entry.image_url
                          )
                        }
                        className="group flex items-center justify-between gap-2 rounded-lg bg-slate-100 dark:bg-[#1f2833] px-3 py-2 text-left text-xs transition-colors hover:bg-slate-200/80 dark:hover:bg-[#273342] cursor-pointer"
                      >
                        <div className="min-w-0 flex items-center gap-1.5">
                          <Sparkles
                            className={`h-3.5 w-3.5 shrink-0 ${
                              featuredSequel.status === 'Upcoming' || featuredSequel.status === 'Airing'
                                ? 'text-[#e11d74] dark:text-[#ff2a85]'
                                : 'text-[#64748b] dark:text-[#9fb0c3]'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate font-semibold text-[#0f172a] dark:text-white">
                            {featuredSequel.title}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5 text-[11px] text-[#64748b] dark:text-[#9fb0c3] tabular-nums">
                          <span>
                            {featuredSequel.nextAiringEpisode
                              ? `Ep ${featuredSequel.nextAiringEpisode.episode} ${formatCountdown(featuredSequel.nextAiringEpisode.airingAt, nowMs)}`
                              : featuredSequel.startDate
                                ? `${featuredSequel.status} · ${featuredSequel.startDate}`
                                : featuredSequel.status}
                          </span>
                          <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                        </div>
                      </button>
                    )}

                    {!entry.nextAiringEpisode && !featuredSequel && (
                      <p className="text-xs text-[#64748b] dark:text-[#9fb0c3]">
                        No new sequel or upcoming episode announced yet.
                      </p>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 2: Upcoming Airing Episodes */}
      {!loading && activeTab === 'upcoming' && (
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {upcoming.length === 0 ? (
            <p className="text-sm text-[#64748b] dark:text-[#9fb0c3]">
              No upcoming episodes found right now.
            </p>
          ) : (
            upcoming.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectByMalId(item.mal_id, item.title, item.image_url)}
                className="group flex items-center gap-3.5 rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#141a22] p-3 text-left transition-colors hover:border-[#0891b2]/50 dark:hover:border-[#45f3ff]/40 cursor-pointer"
              >
                <div className="h-24 w-17 shrink-0 overflow-hidden rounded-lg bg-[#1f2833]">
                  <PosterImage
                    src={item.image_url}
                    alt={item.title}
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[15px] font-bold text-[#0f172a] dark:text-white group-hover:text-[#0891b2] dark:group-hover:text-[#45f3ff]">
                    {item.title}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#0891b2] dark:text-[#45f3ff] tabular-nums">
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Episode {item.episode} {formatCountdown(item.airingAt, nowMs)}
                    </span>
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-[#64748b] dark:text-[#9fb0c3] tabular-nums">
                    <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{formatLocalAirTime(item.airingAt)}</span>
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Just Aired Episodes */}
      {!loading && activeTab === 'recent' && (
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {recent.length === 0 ? (
            <p className="text-sm text-[#64748b] dark:text-[#9fb0c3]">
              No recent episode updates available right now.
            </p>
          ) : (
            recent.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectByMalId(item.mal_id, item.title, item.image_url)}
                className="group flex items-center gap-3.5 rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#141a22] p-3 text-left transition-colors hover:border-[#ff2a85]/50 cursor-pointer"
              >
                <div className="h-24 w-17 shrink-0 overflow-hidden rounded-lg bg-[#1f2833]">
                  <PosterImage
                    src={item.image_url}
                    alt={item.title}
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[15px] font-bold text-[#0f172a] dark:text-white group-hover:text-[#e11d74] dark:group-hover:text-[#ff2a85]">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#e11d74] dark:text-[#ff2a85] tabular-nums">
                    Episode {item.episode} · {formatTimeAgo(item.airingAt, nowMs)}
                  </p>
                  <p className="mt-1 text-xs text-[#64748b] dark:text-[#9fb0c3] tabular-nums">
                    {formatLocalAirTime(item.airingAt)}
                    {item.score !== null ? ` · ★ ${item.score.toFixed(1)}` : ''}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </section>
  );
}
