import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  FilterState,
  GENRE_OPTIONS,
  STATUS_OPTIONS,
  SortOption,
  YEAR_OPTIONS,
} from '../types/anime';

interface FilterBarProps {
  filters: FilterState;
  onChange: (next: Partial<FilterState>) => void;
  onReset: () => void;
  resultCount: number;
  isSearching?: boolean;
}

export function FilterBar({
  filters,
  onChange,
  onReset,
  resultCount,
  isSearching = false,
}: FilterBarProps) {
  const hasActiveFilters =
    filters.query.trim() !== '' ||
    filters.genre !== 'All' ||
    filters.status !== 'All' ||
    filters.year !== 'All Years' ||
    filters.sortBy !== 'score';

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-white dark:bg-[#141a22] p-4 sm:p-5">
      {/* Top row: Genre filter buttons */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <span className="mr-1 inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[#64748b] dark:text-[#9fb0c3]">
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          Genre
        </span>
        {GENRE_OPTIONS.map((g) => {
          const active = filters.genre === g.label;
          return (
            <button
              key={g.label}
              type="button"
              onClick={() => onChange({ genre: g.label })}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#0891b2] dark:bg-[#45f3ff] text-white dark:text-[#0b0c10]'
                  : 'bg-slate-100 dark:bg-[#1f2833] text-[#475569] dark:text-[#cbd5e1] hover:text-[#0f172a] dark:hover:text-white'
              }`}
            >
              {g.label}
            </button>
          );
        })}
      </div>

      {/* Bottom row: Status, Year, Sort & Results count */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-white/[0.06] pt-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Status */}
          <label className="flex items-center gap-2 text-xs font-medium text-[#64748b] dark:text-[#9fb0c3]">
            <span>Status</span>
            <select
              value={filters.status}
              onChange={(e) => onChange({ status: e.target.value })}
              className="h-9 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1f2833] px-2.5 text-xs font-medium text-[#0f172a] dark:text-white outline-none focus:border-[#0891b2] dark:focus:border-[#45f3ff] cursor-pointer"
            >
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>

          {/* Year */}
          <label className="flex items-center gap-2 text-xs font-medium text-[#64748b] dark:text-[#9fb0c3]">
            <span>Year</span>
            <select
              value={filters.year}
              onChange={(e) => onChange({ year: e.target.value })}
              className="h-9 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1f2833] px-2.5 text-xs font-medium text-[#0f172a] dark:text-white outline-none focus:border-[#0891b2] dark:focus:border-[#45f3ff] cursor-pointer"
            >
              {YEAR_OPTIONS.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>

          {/* Sort */}
          <label className="flex items-center gap-2 text-xs font-medium text-[#64748b] dark:text-[#9fb0c3]">
            <span>Sort</span>
            <select
              value={filters.sortBy}
              onChange={(e) => onChange({ sortBy: e.target.value as SortOption })}
              className="h-9 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1f2833] px-2.5 text-xs font-medium text-[#0f172a] dark:text-white outline-none focus:border-[#0891b2] dark:focus:border-[#45f3ff] cursor-pointer"
            >
              <option value="score">Rating</option>
              <option value="popularity">Popularity</option>
              <option value="latest">Latest</option>
            </select>
          </label>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-[#64748b] dark:text-[#9fb0c3] tabular-nums">
            {isSearching ? 'Updating...' : `${resultCount} titles`}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 px-2.5 text-xs font-medium text-[#475569] dark:text-[#cbd5e1] transition-colors hover:border-[#ff2a85]/60 hover:text-[#e11d74] dark:hover:text-[#ff2a85] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
