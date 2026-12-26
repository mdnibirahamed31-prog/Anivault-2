export type WatchlistCategory = 'watching' | 'completed' | 'plan_to_watch';

export type NavView = 'home' | 'updates' | 'top' | 'seasonal' | 'genres' | 'watchlist';

export type SortOption = 'score' | 'popularity' | 'latest';

export interface AnimeGenre {
  mal_id: number;
  name: string;
}

export interface AnimeStudio {
  mal_id: number;
  name: string;
}

export interface AnimeTrailer {
  youtube_id?: string | null;
  url?: string | null;
  embed_url?: string | null;
  thumbnail_url?: string | null;
}

export interface NextAiringEpisode {
  episode: number;
  airingAt: number; // Unix timestamp in seconds
  timeUntilAiring?: number;
}

export interface SequelInfo {
  mal_id: number;
  title: string;
  status: string;
  format?: string | null;
  startDate?: string | null;
  episodes?: number | null;
  image_url?: string | null;
  nextAiringEpisode?: NextAiringEpisode | null;
}

export interface AiringScheduleItem {
  id: number;
  mal_id: number;
  title: string;
  image_url: string;
  banner_url?: string | null;
  episode: number;
  totalEpisodes?: number | null;
  airingAt: number;
  score: number | null;
  status: string;
  format?: string | null;
}

export interface EpisodeItem {
  number: number;
  title: string;
  title_japanese?: string | null;
  thumbnail?: string | null;
  url?: string | null;
  site?: string | null;
  aired?: string | null;
  score?: number | null;
  filler?: boolean;
  recap?: boolean;
}

export interface StreamingLink {
  site: string;
  url: string;
  color?: string | null;
}

export interface AnimeItem {
  mal_id: number;
  title: string;
  title_english?: string | null;
  title_japanese?: string | null;
  image_url: string;
  large_image_url?: string;
  banner_url?: string | null;
  score: number | null;
  scored_by?: number | null;
  rank?: number | null;
  popularity?: number | null;
  members?: number | null;
  year: number | null;
  season?: string | null;
  episodes: number | null;
  duration?: string | null;
  status: 'Airing' | 'Completed' | 'Upcoming' | string;
  aired_string?: string | null;
  rating?: string | null;
  source?: string | null;
  type?: string | null;
  synopsis: string;
  genres: AnimeGenre[];
  studios: AnimeStudio[];
  director?: string | null;
  trailer?: AnimeTrailer | null;
  nextAiringEpisode?: NextAiringEpisode | null;
  sequels?: SequelInfo[];
  fallback_keyart?: string;
}

export interface CharacterItem {
  mal_id: number;
  name: string;
  role: string;
  image_url: string;
  voice_actor?: string | null;
  voice_actor_image?: string | null;
}

export interface RecommendationItem {
  mal_id: number;
  title: string;
  image_url: string;
  votes?: number;
}

export interface WatchlistEntry {
  anime: AnimeItem;
  category: WatchlistCategory;
  episodesWatched: number;
  addedAt: number;
  updatedAt: number;
}

export interface FilterState {
  query: string;
  genre: string;
  status: string;
  year: string;
  sortBy: SortOption;
}

export const GENRE_OPTIONS: { label: string; malId: number | null }[] = [
  { label: 'All', malId: null },
  { label: 'Action', malId: 1 },
  { label: 'Adventure', malId: 2 },
  { label: 'Fantasy', malId: 10 },
  { label: 'Romance', malId: 22 },
  { label: 'Sci-Fi', malId: 24 },
  { label: 'Mystery', malId: 7 },
  { label: 'Slice of Life', malId: 36 },
  { label: 'Drama', malId: 8 },
  { label: 'Supernatural', malId: 37 },
  { label: 'Comedy', malId: 4 },
  { label: 'Sports', malId: 30 },
];

export const STATUS_OPTIONS = ['All', 'Airing', 'Completed', 'Upcoming'] as const;

export const YEAR_OPTIONS = [
  'All Years',
  '2026',
  '2025',
  '2024',
  '2023',
  '2022',
  '2021',
  '2020',
  '2010s',
  'Classic',
] as const;

export const WATCHLIST_LABELS: Record<WatchlistCategory, string> = {
  watching: 'Watching',
  completed: 'Completed',
  plan_to_watch: 'Plan to Watch',
};
