import { FALLBACK_ANIME, pickFallbackKeyart } from '../data/fallbackAnime';
import { AnimeItem, CharacterItem, EpisodeItem, RecommendationItem, SortOption } from '../types/anime';

const BASE_URL = 'https://api.jikan.moe/v4';
const CACHE_TTL_MS = 1000 * 60 * 15; // 15 minutes
const MAX_CACHE_ENTRIES = 60;
const MIN_REQUEST_INTERVAL_MS = 350;

interface CacheEntry<T> {
  timestamp: number;
  data: T;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
let lastRequestTime = 0;
let requestQueue: Promise<unknown> = Promise.resolve();

function getFromCache<T>(key: string): T | null {
  const mem = memoryCache.get(key);
  if (mem && Date.now() - mem.timestamp < CACHE_TTL_MS) {
    return mem.data as T;
  }
  if (mem) {
    memoryCache.delete(key);
  }
  return null;
}

function setInCache<T>(key: string, data: T): void {
  if (memoryCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, { timestamp: Date.now(), data });
}

async function throttledFetch<T>(path: string, timeoutMs = 6000): Promise<T> {
  const cached = getFromCache<T>(path);
  if (cached) return cached;

  const task = requestQueue.then(async () => {
    const recheck = getFromCache<T>(path);
    if (recheck) return recheck;

    const now = Date.now();
    const wait = Math.max(0, MIN_REQUEST_INTERVAL_MS - (now - lastRequestTime));
    if (wait > 0) {
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
    lastRequestTime = Date.now();

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(`${BASE_URL}${path}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });

      if (!res.ok) {
        throw new Error(`Jikan API responded with ${res.status}`);
      }

      const json = (await res.json()) as T;
      setInCache(path, json);
      return json;
    } finally {
      clearTimeout(timeoutId);
    }
  });

  requestQueue = task.catch(() => undefined);
  return task;
}

function normalizeStatus(raw?: string | null): 'Airing' | 'Completed' | 'Upcoming' | string {
  if (!raw) return 'Completed';
  const lower = raw.toLowerCase();
  if (lower.includes('currently')) return 'Airing';
  if (lower.includes('not yet')) return 'Upcoming';
  if (lower.includes('finished')) return 'Completed';
  return raw;
}

function capitalize(str?: string | null): string | null {
  if (!str) return null;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapJikanAnime(raw: any): AnimeItem {
  const genres = Array.isArray(raw.genres)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ? raw.genres.map((g: any) => ({ mal_id: g.mal_id, name: g.name }))
    : [];

  const studios = Array.isArray(raw.studios)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ? raw.studios.map((s: any) => ({ mal_id: s.mal_id, name: s.name }))
    : [];

  const imageUrl =
    raw.images?.webp?.large_image_url ||
    raw.images?.jpg?.large_image_url ||
    raw.images?.webp?.image_url ||
    raw.images?.jpg?.image_url ||
    pickFallbackKeyart(genres);

  const year =
    typeof raw.year === 'number'
      ? raw.year
      : raw.aired?.prop?.from?.year
        ? Number(raw.aired.prop.from.year)
        : null;

  const trailerUrl = raw.trailer?.url || null;
  const embedUrl =
    raw.trailer?.embed_url ||
    (raw.trailer?.youtube_id
      ? `https://www.youtube.com/embed/${raw.trailer.youtube_id}?enablejsapi=1&wmode=opaque&autoplay=0`
      : null);

  return {
    mal_id: raw.mal_id,
    title: raw.title || raw.title_english || 'Untitled',
    title_english: raw.title_english || null,
    title_japanese: raw.title_japanese || null,
    image_url: imageUrl,
    large_image_url: raw.images?.webp?.large_image_url || raw.images?.jpg?.large_image_url || imageUrl,
    banner_url: raw.trailer?.images?.maximum_image_url || raw.trailer?.images?.large_image_url || null,
    score: typeof raw.score === 'number' ? raw.score : null,
    scored_by: raw.scored_by ?? null,
    rank: raw.rank ?? null,
    popularity: raw.popularity ?? null,
    members: raw.members ?? null,
    year,
    season: capitalize(raw.season),
    episodes: raw.episodes ?? null,
    duration: raw.duration ?? null,
    status: normalizeStatus(raw.status),
    aired_string: raw.aired?.string ?? null,
    rating: raw.rating ? String(raw.rating).split(' - ')[0] : null,
    source: raw.source ?? null,
    type: raw.type ?? null,
    synopsis: raw.synopsis || 'No synopsis is currently available for this title.',
    genres,
    studios,
    director: Array.isArray(raw.producers) && raw.producers[0]?.name ? raw.producers[0].name : null,
    trailer:
      trailerUrl || embedUrl || raw.trailer?.youtube_id
        ? {
            youtube_id: raw.trailer?.youtube_id || null,
            url: trailerUrl,
            embed_url: embedUrl,
            thumbnail_url: raw.trailer?.images?.large_image_url || null,
          }
        : null,
    fallback_keyart: pickFallbackKeyart(genres),
  };
}

function dedupeById(items: AnimeItem[]): AnimeItem[] {
  const seen = new Set<number>();
  return items.filter((item) => {
    if (seen.has(item.mal_id)) return false;
    seen.add(item.mal_id);
    return true;
  });
}

export async function fetchTopAnime(limit = 24): Promise<{ items: AnimeItem[]; isLive: boolean }> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = await throttledFetch<{ data: any[] }>(`/top/anime?limit=${limit}&sfw=true`);
    if (Array.isArray(json.data) && json.data.length > 0) {
      return { items: dedupeById(json.data.map(mapJikanAnime)), isLive: true };
    }
  } catch {
    // Fall through to local dataset
  }
  return { items: [...FALLBACK_ANIME].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)), isLive: false };
}

export async function fetchTrendingAnime(limit = 16): Promise<{ items: AnimeItem[]; isLive: boolean }> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = await throttledFetch<{ data: any[] }>(`/top/anime?filter=bypopularity&limit=${limit}&sfw=true`);
    if (Array.isArray(json.data) && json.data.length > 0) {
      return { items: dedupeById(json.data.map(mapJikanAnime)), isLive: true };
    }
  } catch {
    // Fall through
  }
  return { items: [...FALLBACK_ANIME].sort((a, b) => (a.popularity ?? 9999) - (b.popularity ?? 9999)), isLive: false };
}

export async function fetchSeasonalAnime(limit = 20): Promise<{ items: AnimeItem[]; isLive: boolean }> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = await throttledFetch<{ data: any[] }>(`/seasons/now?limit=${limit}&sfw=true`);
    if (Array.isArray(json.data) && json.data.length > 0) {
      return { items: dedupeById(json.data.map(mapJikanAnime)), isLive: true };
    }
  } catch {
    // Fall through
  }
  const seasonal = FALLBACK_ANIME.filter((item) => item.status === 'Airing' || (item.year && item.year >= 2023));
  return { items: seasonal.length > 0 ? seasonal : FALLBACK_ANIME.slice(0, 12), isLive: false };
}

export interface SearchParams {
  query?: string;
  genreId?: number | null;
  status?: string;
  year?: string;
  sortBy?: SortOption;
  limit?: number;
}

export async function searchAnimeLive(params: SearchParams): Promise<AnimeItem[]> {
  const sp = new URLSearchParams();
  sp.set('sfw', 'true');
  sp.set('limit', String(params.limit ?? 24));

  if (params.query?.trim()) {
    sp.set('q', params.query.trim());
  }
  if (params.genreId) {
    sp.set('genres', String(params.genreId));
  }
  if (params.status && params.status !== 'All') {
    const map: Record<string, string> = {
      Airing: 'airing',
      Completed: 'complete',
      Upcoming: 'upcoming',
    };
    if (map[params.status]) sp.set('status', map[params.status]);
  }
  if (params.year && params.year !== 'All Years') {
    if (params.year === '2010s') {
      sp.set('start_date', '2010-01-01');
      sp.set('end_date', '2019-12-31');
    } else if (params.year === 'Classic') {
      sp.set('end_date', '2009-12-31');
    } else if (/^\d{4}$/.test(params.year)) {
      sp.set('start_date', `${params.year}-01-01`);
      sp.set('end_date', `${params.year}-12-31`);
    }
  }

  if (params.sortBy === 'popularity') {
    sp.set('order_by', 'popularity');
    sp.set('sort', 'asc');
  } else if (params.sortBy === 'latest') {
    sp.set('order_by', 'start_date');
    sp.set('sort', 'desc');
  } else {
    sp.set('order_by', 'score');
    sp.set('sort', 'desc');
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const json = await throttledFetch<{ data: any[] }>(`/anime?${sp.toString()}`);
  if (Array.isArray(json.data)) {
    return dedupeById(json.data.map(mapJikanAnime));
  }
  return [];
}

export async function fetchAnimeFull(malId: number): Promise<AnimeItem | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = await throttledFetch<{ data: any }>(`/anime/${malId}/full`);
    if (json.data) {
      return mapJikanAnime(json.data);
    }
  } catch {
    // Ignore and return null
  }
  return null;
}

export async function fetchAnimeCharacters(malId: number): Promise<CharacterItem[]> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = await throttledFetch<{ data: any[] }>(`/anime/${malId}/characters`);
    if (Array.isArray(json.data) && json.data.length > 0) {
      const sorted = [...json.data].sort((a, b) => {
        if (a.role === 'Main' && b.role !== 'Main') return -1;
        if (b.role === 'Main' && a.role !== 'Main') return 1;
        return (b.favorites ?? 0) - (a.favorites ?? 0);
      });
      return sorted.slice(0, 12).map((entry) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const jpVa = entry.voice_actors?.find((va: any) => va.language === 'Japanese');
        return {
          mal_id: entry.character.mal_id,
          name: entry.character.name,
          role: entry.role,
          image_url:
            entry.character.images?.webp?.image_url ||
            entry.character.images?.jpg?.image_url ||
            '',
          voice_actor: jpVa?.person?.name || null,
          voice_actor_image: jpVa?.person?.images?.jpg?.image_url || null,
        };
      });
    }
  } catch {
    // Fall through
  }
  return [];
}

export async function fetchAnimeRecommendations(malId: number): Promise<RecommendationItem[]> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = await throttledFetch<{ data: any[] }>(`/anime/${malId}/recommendations`);
    if (Array.isArray(json.data) && json.data.length > 0) {
      return json.data.slice(0, 6).map((rec) => ({
        mal_id: rec.entry.mal_id,
        title: rec.entry.title,
        image_url:
          rec.entry.images?.webp?.large_image_url ||
          rec.entry.images?.jpg?.large_image_url ||
          rec.entry.images?.jpg?.image_url ||
          '',
        votes: rec.votes ?? 0,
      }));
    }
  } catch {
    // Fall through
  }
  return [];
}

export interface EpisodesPageResult {
  episodes: EpisodeItem[];
  hasNextPage: boolean;
  lastVisiblePage: number;
}

export async function fetchAnimeEpisodesPage(
  malId: number,
  page = 1
): Promise<EpisodesPageResult> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = await throttledFetch<{ data: any[]; pagination?: { has_next_page?: boolean; last_visible_page?: number } }>(
      `/anime/${malId}/episodes?page=${page}`
    );
    if (Array.isArray(json.data) && json.data.length > 0) {
      const episodes: EpisodeItem[] = json.data.map((ep) => ({
        number: Number(ep.mal_id),
        title: ep.title || ep.title_romanji || `Episode ${ep.mal_id}`,
        title_japanese: ep.title_japanese || null,
        aired: ep.aired ? String(ep.aired).split('T')[0] : null,
        score: typeof ep.score === 'number' ? ep.score : null,
        filler: Boolean(ep.filler),
        recap: Boolean(ep.recap),
        url: ep.url || null,
        site: 'MyAnimeList',
      }));
      return {
        episodes,
        hasNextPage: Boolean(json.pagination?.has_next_page),
        lastVisiblePage: json.pagination?.last_visible_page || 1,
      };
    }
  } catch {
    // Fall through gracefully
  }
  return { episodes: [], hasNextPage: false, lastVisiblePage: 1 };
}
