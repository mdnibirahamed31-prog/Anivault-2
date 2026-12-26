import { EpisodeItem } from '../types/anime';

const KITSU_BASE = 'https://kitsu.io/api/edge';
const CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes
const kitsuIdCache = new Map<string, { timestamp: number; id: string | null }>();
const episodesPageCache = new Map<string, { timestamp: number; data: KitsuEpisodesPageResult }>();

export interface KitsuEpisodesPageResult {
  kitsuId: string | null;
  episodes: EpisodeItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  lastVisiblePage: number;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 6000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/vnd.api+json' },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

function normalizeTitle(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function resolveKitsuAnimeId(
  malId: number,
  titles: string[] = []
): Promise<string | null> {
  const key = `mal_${malId}`;
  const cached = kitsuIdCache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.id;
  }

  // 1. Primary exact match via MyAnimeList external mapping
  const mappingUrl = `${KITSU_BASE}/mappings?filter[externalSite]=myanimelist/anime&filter[externalId]=${encodeURIComponent(
    String(malId)
  )}`;
  const mappingJson = await fetchJsonWithTimeout(mappingUrl, 6000);
  const mappedId = mappingJson?.data?.[0]?.relationships?.item?.data?.id ?? null;

  if (mappedId) {
    kitsuIdCache.set(key, { timestamp: Date.now(), id: String(mappedId) });
    return String(mappedId);
  }

  // 2. Fallback exact/high-confidence title match (only for series without MAL mapping row)
  const cleanCandidates = Array.from(
    new Set(titles.map((t) => t.trim()).filter((t) => t.length >= 2))
  );

  for (const candidate of cleanCandidates.slice(0, 2)) {
    const searchUrl = `${KITSU_BASE}/anime?filter[text]=${encodeURIComponent(
      candidate
    )}&page[limit]=5`;
    const searchJson = await fetchJsonWithTimeout(searchUrl, 6000);
    const results = Array.isArray(searchJson?.data) ? searchJson.data : [];
    const targetNorm = normalizeTitle(candidate);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const exactMatch = results.find((item: any) => {
      const attrs = item?.attributes ?? {};
      const names = [
        attrs.canonicalTitle,
        attrs.titles?.en,
        attrs.titles?.en_jp,
        attrs.titles?.en_us,
        attrs.titles?.ja_jp,
      ].filter(Boolean) as string[];
      return names.some((n) => normalizeTitle(n) === targetNorm);
    });

    if (exactMatch?.id) {
      const idStr = String(exactMatch.id);
      kitsuIdCache.set(key, { timestamp: Date.now(), id: idStr });
      return idStr;
    }

    // Check high-overlap prefix match (e.g. "BLEACH: Thousand-Year Blood War" -> "BLEACH: Sennen Kessen-hen")
    if (results[0]?.id) {
      const firstAttrs = results[0].attributes ?? {};
      const firstNorm = normalizeTitle(firstAttrs.canonicalTitle || '');
      if (firstNorm && (firstNorm.includes(targetNorm) || targetNorm.includes(firstNorm))) {
        const idStr = String(results[0].id);
        kitsuIdCache.set(key, { timestamp: Date.now(), id: idStr });
        return idStr;
      }
    }
  }

  kitsuIdCache.set(key, { timestamp: Date.now(), id: null });
  return null;
}

export async function fetchKitsuEpisodesPage(
  malId: number,
  titles: string[],
  page = 1,
  pageSize = 20
): Promise<KitsuEpisodesPageResult> {
  const safePageSize = Math.min(20, Math.max(1, pageSize));
  const cacheKey = `${malId}_p${page}_s${safePageSize}`;
  const cached = episodesPageCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  const kitsuId = await resolveKitsuAnimeId(malId, titles);
  if (!kitsuId) {
    return {
      kitsuId: null,
      episodes: [],
      totalCount: 0,
      page,
      pageSize: safePageSize,
      lastVisiblePage: 1,
    };
  }

  const offset = (page - 1) * safePageSize;
  const url = `${KITSU_BASE}/anime/${kitsuId}/episodes?page[limit]=${safePageSize}&page[offset]=${offset}&sort=number`;
  const json = await fetchJsonWithTimeout(url, 6500);

  if (!json || !Array.isArray(json.data) || json.data.length === 0) {
    return {
      kitsuId,
      episodes: [],
      totalCount: 0,
      page,
      pageSize: safePageSize,
      lastVisiblePage: 1,
    };
  }

  const totalCount = Number(json.meta?.count ?? json.data.length) || json.data.length;
  const lastVisiblePage = Math.max(1, Math.ceil(totalCount / safePageSize));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const episodes: EpisodeItem[] = json.data
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((entry: any) => {
      const a = entry?.attributes ?? {};
      const num = Number(a.number);
      if (!Number.isFinite(num) || num <= 0) return null;
      const officialTitle =
        a.canonicalTitle ||
        a.titles?.en_us ||
        a.titles?.en ||
        a.titles?.en_jp ||
        null;
      const rawThumb = a.thumbnail?.large || a.thumbnail?.original || a.thumbnail?.medium || null;
      const safeThumb = rawThumb ? String(rawThumb).replace(/^http:\/\//i, 'https://') : null;

      return {
        number: num,
        title: officialTitle || `Episode ${num}`,
        title_japanese: a.titles?.ja_jp || null,
        aired: a.airdate || null,
        thumbnail: safeThumb,
        url: null,
        site: null,
      } as EpisodeItem;
    })
    .filter((ep: EpisodeItem | null): ep is EpisodeItem => ep !== null && Boolean(ep.title));

  const result: KitsuEpisodesPageResult = {
    kitsuId,
    episodes,
    totalCount,
    page,
    pageSize: safePageSize,
    lastVisiblePage,
  };

  episodesPageCache.set(cacheKey, { timestamp: Date.now(), data: result });
  return result;
}
