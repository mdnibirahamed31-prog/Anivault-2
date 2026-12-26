import { useEffect, useState } from 'react';
import { ChevronRight, Clock } from 'lucide-react';
import { useInView } from '../hooks/useInView';
import { AiringScheduleItem } from '../types/anime';
import { formatCountdown, formatLocalAirTime } from '../utils/timeFormat';
import { PosterImage } from './PosterImage';

interface UpdatesStripProps {
  items: AiringScheduleItem[];
  onSelectByMalId: (malId: number, fallbackTitle: string, fallbackImage: string) => void;
  onViewAll: () => void;
}

export function UpdatesStrip({ items, onSelectByMalId, onViewAll }: UpdatesStripProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const { ref, inView } = useInView<HTMLElement>(0.05);

  useEffect(() => {
    const id = setInterval(() => {
      if (!document.hidden) setNowMs(Date.now());
    }, 60000);
    return () => clearInterval(id);
  }, []);

  if (items.length === 0) return null;

  return (
    <section
      ref={ref}
      className="mx-auto max-w-[1440px] px-4 pt-9 pb-2 sm:px-6 lg:px-10"
    >
      <div
        className={`mb-4 flex items-end justify-between gap-4 ${
          inView ? 'animate-section-header' : 'opacity-0'
        }`}
      >
        <div>
          <h2 className="font-stylish text-xl font-extrabold tracking-tight text-section-prism sm:text-2xl">
            Live Episode Updates
          </h2>
          <div aria-hidden="true" className="mt-1 h-1 w-12 rounded-full bg-gradient-to-r from-[#ff2a85] via-[#a855f7] to-[#45f3ff]" />
          <p className="mt-1.5 text-xs text-[#4e466a] dark:text-[#b4a9d6]">
            Upcoming broadcasts airing next across the catalog.
          </p>
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className="group/link inline-flex items-center gap-1 text-sm font-semibold text-[#0891b2] dark:text-[#45f3ff] transition-opacity hover:opacity-85 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>All updates</span>
          <ChevronRight
            className="h-4 w-4 transition-transform duration-200 group-hover/link:translate-x-1"
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.slice(0, 6).map((item, idx) => {
          const accents = [
            { border: 'hover:border-[#45f3ff]/65 hover:shadow-[0_12px_28px_-10px_rgba(69,243,255,0.32)]', text: 'text-[#0891b2] dark:text-[#45f3ff]' },
            { border: 'hover:border-[#ff2a85]/65 hover:shadow-[0_12px_28px_-10px_rgba(255,42,133,0.32)]', text: 'text-[#e11d74] dark:text-[#ff4d9e]' },
            { border: 'hover:border-[#a855f7]/65 hover:shadow-[0_12px_28px_-10px_rgba(168,85,247,0.34)]', text: 'text-[#7c3aed] dark:text-[#c084fc]' },
            { border: 'hover:border-[#f59e0b]/65 hover:shadow-[0_12px_28px_-10px_rgba(245,158,11,0.3)]', text: 'text-[#d97706] dark:text-[#fbbf24]' },
            { border: 'hover:border-[#10b981]/65 hover:shadow-[0_12px_28px_-10px_rgba(16,185,129,0.3)]', text: 'text-[#059669] dark:text-[#34d399]' },
          ][idx % 5];
          return (
          <button
            key={item.id}
            type="button"
            style={inView ? { animationDelay: `${idx * 55}ms` } : undefined}
            onClick={() => onSelectByMalId(item.mal_id, item.title, item.image_url)}
            className={`group flex items-center gap-3 rounded-xl border border-violet-200/60 dark:border-violet-200/[0.1] bg-white/90 dark:bg-[#130f26]/90 p-2.5 text-left transition-all duration-250 ease-out hover:-translate-y-1 active:scale-[0.99] cursor-pointer ${accents.border} ${
              inView ? 'animate-card-reveal' : 'opacity-0'
            }`}
          >
            <div className="sheen-surface h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-[#1c1636]">
              <PosterImage
                src={item.image_url}
                alt={item.title}
                className="grade-poster h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm font-semibold text-[#110c24] dark:text-white transition-colors duration-200 group-hover:text-[#7c3aed] dark:group-hover:text-[#7ff8ff]">
                {item.title}
              </p>
              <p className={`mt-0.5 flex items-center gap-1 text-xs font-semibold tabular-nums ${accents.text}`}>
                <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>
                  Ep {item.episode} {formatCountdown(item.airingAt, nowMs)}
                </span>
              </p>
              <p className="font-mono-num mt-0.5 truncate text-[11px] text-[#4e466a] dark:text-[#b4a9d6]">
                {formatLocalAirTime(item.airingAt)}
              </p>
            </div>
          </button>
          );
        })}
      </div>
    </section>
  );
}
