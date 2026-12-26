import {
  AiringScheduleItem,
  AnimeItem,
  CharacterItem,
  EpisodeItem,
  NextAiringEpisode,
  RecommendationItem,
  SequelInfo,
  StreamingLink,
} from '../types/anime';
import { formatFuzzyDate, normalizeAniListStatus } from '../utils/timeFormat';

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
const CACHE_TTL_MS = 1000 * 60 * 60; // 1 hour for artwork/details
const SCHEDULE_CACHE_TTL_MS = 1000 * 60 * 5; // 5 minutes for live airing updates

export interface AniListArtwork {
  idMal: number;
  bannerImage: string | null;
  coverImage: string | null;
  nextAiringEpisode?: NextAiringEpisode | null;
  status?: string;
}

export interface AniListFullDetails extends AniListArtwork {
  characters: CharacterItem[];
  recommendations: RecommendationItem[];
  sequels: SequelInfo[];
  streamingEpisodes: EpisodeItem[];
  streamingLinks: StreamingLink[];
  officialSiteUrl?: string | null;
  youtubePlaylistId?: string | null;
  synopsis?: string | null;
}

export interface SeriesUpdateEntry {
  mal_id: number;
  title: string;
  image_url: string;
  banner_url?: string | null;
  status: string;
  episodes: number | null;
  score: number | null;
  nextAiringEpisode: NextAiringEpisode | null;
  sequels: SequelInfo[];
}

const memoryCache = new Map<number, { timestamp: number; data: AniListArtwork }>();
const detailsCache = new Map<number, { timestamp: number; data: AniListFullDetails }>();
const scheduleCache = new Map<string, { timestamp: number; data: AiringScheduleItem[] }>();
let seriesUpdatesCache: { key: string; timestamp: number; data: SeriesUpdateEntry[] } | null = null;

const BATCH_MEDIA_QUERY = `
  query ($malIds: [Int]) {
    Page(perPage: 50) {
      media(idMal_in: $malIds, type: ANIME) {
        idMal
        status
        bannerImage
        coverImage {
          extraLarge
          large
        }
        nextAiringEpisode {
          episode
          airingAt
          timeUntilAiring
        }
      }
    }
  }
`;

const DETAILS_QUERY = `
  query ($malId: Int) {
    Media(idMal: $malId, type: ANIME) {
      idMal
      status
      bannerImage
      description(asHtml: false)
      coverImage {
        extraLarge
        large
      }
      nextAiringEpisode {
        episode
        airingAt
        timeUntilAiring
      }
      relations {
        edges {
          relationType
          node {
            idMal
            type
            status
            format
            episodes
            startDate {
              year
              month
              day
            }
            title {
              english
              romaji
            }
            coverImage {
              extraLarge
              large
            }
            nextAiringEpisode {
              episode
              airingAt
              timeUntilAiring
            }
          }
        }
      }
      characters(sort: [ROLE, FAVOURITES_DESC], perPage: 12) {
        edges {
          role
          node {
            id
            name {
              full
            }
            image {
              large
              medium
            }
          }
          voiceActors(language: JAPANESE, sort: [RELEVANCE, ID]) {
            name {
              full
            }
            image {
              medium
            }
          }
        }
      }
      recommendations(sort: [RATING_DESC], perPage: 6) {
        nodes {
          rating
          mediaRecommendation {
            idMal
            title {
              english
              romaji
            }
            coverImage {
              extraLarge
              large
            }
          }
        }
      }
      streamingEpisodes {
        title
        url
        site
        thumbnail
      }
      externalLinks {
        site
        url
        type
        color
      }
    }
  }
`;

const AIRING_SCHEDULES_QUERY = `
  query ($from: Int, $to: Int, $sort: [AiringSort], $perPage: Int) {
    Page(perPage: $perPage) {
      airingSchedules(airingAt_greater: $from, airingAt_lesser: $to, sort: $sort) {
        id
        episode
        airingAt
        media {
          idMal
          status
          format
          episodes
          averageScore
          isAdult
          title {
            english
            romaji
          }
          coverImage {
            extraLarge
            large
          }
          bannerImage
        }
      }
    }
  }
`;

const SERIES_UPDATES_QUERY = `
  query ($malIds: [Int]) {
    Page(perPage: 40) {
      media(idMal_in: $malIds, type: ANIME) {
        idMal
        status
        episodes
        averageScore
        bannerImage
        title {
          english
          romaji
        }
        coverImage {
          extraLarge
          large
        }
        nextAiringEpisode {
          episode
          airingAt
          timeUntilAiring
        }
        relations {
          edges {
            relationType
            node {
              idMal
              type
              status
              format
              episodes
              startDate {
                year
                month
                day
              }
              title {
                english
                romaji
              }
              coverImage {
                extraLarge
                large
              }
              nextAiringEpisode {
                episode
                airingAt
                timeUntilAiring
              }
            }
          }
        }
      }
    }
  }
`;

function stripHtmlTags(html?: string | null): string | null {
  if (!html) return null;
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapSequels(edges?: any[]): SequelInfo[] {
  if (!Array.isArray(edges)) return [];
  const seen = new Set<number>();
  const sequels: SequelInfo[] = [];
  for (const edge of edges) {
    const node = edge?.node;
    if (
      edge?.relationType === 'SEQUEL' &&
      node?.type === 'ANIME' &&
      node?.idMal &&
      !seen.has(node.idMal)
    ) {
      seen.add(node.idMal);
      sequels.push({
        mal_id: node.idMal,
        title: node.title?.english || node.title?.romaji || 'Sequel',
        status: normalizeAniListStatus(node.status),
        format: node.format || null,
        startDate: formatFuzzyDate(node.startDate),
        episodes: node.episodes ?? null,
        image_url: node.coverImage?.extraLarge || node.coverImage?.large || null,
        nextAiringEpisode: node.nextAiringEpisode || null,
      });
    }
  }
  return sequels;
}

export async function fetchAniListArtworkByMalIds(
  malIds: number[]
): Promise<Map<number, AniListArtwork>> {
  const result = new Map<number, AniListArtwork>();
  const now = Date.now();
  const missing: number[] = [];

  for (const id of new Set(malIds)) {
    const cached = memoryCache.get(id);
    if (cached && now - cached.timestamp < CACHE_TTL_MS) {
      result.set(id, cached.data);
    } else if (id > 0) {
      missing.push(id);
    }
  }

  if (missing.length === 0) return result;

  for (let i = 0; i < missing.length; i += 40) {
    const chunk = missing.slice(i, i + 40);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);

    try {
      const res = await fetch(ANILIST_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          query: BATCH_MEDIA_QUERY,
          variables: { malIds: chunk },
        }),
        signal: controller.signal,
      });

      if (!res.ok) continue;

      const json = (await res.json()) as {
        data?: {
          Page?: {
            media?: Array<{
              idMal: number;
              status?: string;
              bannerImage?: string | null;
              coverImage?: { extraLarge?: string | null; large?: string | null };
              nextAiringEpisode?: NextAiringEpisode | null;
            }>;
          };
        };
      };

      const mediaList = json.data?.Page?.media ?? [];
      for (const m of mediaList) {
        if (!m.idMal) continue;
        const artwork: AniListArtwork = {
          idMal: m.idMal,
          bannerImage: m.bannerImage || null,
          coverImage: m.coverImage?.extraLarge || m.coverImage?.large || null,
          nextAiringEpisode: m.nextAiringEpisode || null,
          status: m.status ? normalizeAniListStatus(m.status) : undefined,
        };
        memoryCache.set(m.idMal, { timestamp: now, data: artwork });
        result.set(m.idMal, artwork);
      }
    } catch {
      // Ignore network/abort errors
    } finally {
      clearTimeout(timeoutId);
    }
  }

  return result;
}

export async function enrichAnimeWithAniListBanners(
  items: AnimeItem[]
): Promise<AnimeItem[]> {
  if (items.length === 0) return items;

  const malIds = items.map((item) => item.mal_id);
  const artworkMap = await fetchAniListArtworkByMalIds(malIds);

  return items.map((item) => {
    const art = artworkMap.get(item.mal_id);
    if (!art) return item;
    return {
      ...item,
      banner_url: art.bannerImage || item.banner_url || null,
      image_url: art.coverImage || item.image_url,
      large_image_url: art.coverImage || item.large_image_url || item.image_url,
      nextAiringEpisode: art.nextAiringEpisode ?? item.nextAiringEpisode ?? null,
      status: art.status || item.status,
    };
  });
}

export async function fetchSingleAniListBanner(
  malId: number
): Promise<AniListArtwork | null> {
  const map = await fetchAniListArtworkByMalIds([malId]);
  return map.get(malId) ?? null;
}

export async function fetchAniListDetails(
  malId: number
): Promise<AniListFullDetails | null> {
  const cached = detailsCache.get(malId);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(ANILIST_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        query: DETAILS_QUERY,
        variables: { malId },
      }),
      signal: controller.signal,
    });

    if (!res.ok) return null;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = (await res.json()) as { data?: { Media?: any } };
    const media = json.data?.Media;
    if (!media) return null;

    const characters: CharacterItem[] = (media.characters?.edges ?? [])
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .filter((e: any) => e.node?.name?.full)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((edge: any) => {
        const va = edge.voiceActors?.[0];
        const roleLabel =
          edge.role === 'MAIN'
            ? 'Main'
            : edge.role === 'SUPPORTING'
              ? 'Supporting'
              : edge.role || 'Cast';
        return {
          mal_id: edge.node.id,
          name: edge.node.name.full,
          role: roleLabel,
          image_url: edge.node.image?.large || edge.node.image?.medium || '',
          voice_actor: va?.name?.full || null,
          voice_actor_image: va?.image?.medium || null,
        };
      });

    const recommendations: RecommendationItem[] = (media.recommendations?.nodes ?? [])
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .filter((n: any) => n.mediaRecommendation?.idMal && n.mediaRecommendation?.coverImage)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((n: any) => {
        const rec = n.mediaRecommendation;
        return {
          mal_id: rec.idMal,
          title: rec.title?.english || rec.title?.romaji || 'Recommended',
          image_url: rec.coverImage?.extraLarge || rec.coverImage?.large || '',
          votes: n.rating ?? 0,
        };
      });

    const streamingEpisodes: EpisodeItem[] = [];
    if (Array.isArray(media.streamingEpisodes)) {
      media.streamingEpisodes.forEach((ep: { title?: string; url?: string; site?: string; thumbnail?: string }, idx: number) => {
        const rawTitle = (ep.title || '').trim();
        // Parse formats like "Episode 25 - On to the Next Target" or "25. Title"
        const match = rawTitle.match(/^(?:Episode|Ep\.?)\s*(\d+(?:\.\d+)?)\s*[-–—:.]?\s*(.*)$/i);
        const epNum = match ? Number(match[1]) : idx + 1;
        const cleanTitle = match && match[2] ? match[2].trim() : rawTitle || `Episode ${epNum}`;
        const safeUrl = ep.url ? ep.url.replace(/^http:\/\//i, 'https://') : null;
        const safeThumb = ep.thumbnail ? ep.thumbnail.replace(/^http:\/\//i, 'https://') : null;

        streamingEpisodes.push({
          number: Number.isFinite(epNum) ? epNum : idx + 1,
          title: cleanTitle,
          url: safeUrl,
          site: ep.site || null,
          thumbnail: safeThumb,
        });
      });
      streamingEpisodes.sort((a, b) => a.number - b.number);
    }

    const seenSites = new Map<string, number>();
    const streamingLinks: StreamingLink[] = [];
    let officialSiteUrl: string | null = null;
    let youtubePlaylistId: string | null = null;
    if (Array.isArray(media.externalLinks)) {
      for (const link of media.externalLinks) {
        if (!link?.url || !link?.site) continue;
        const safeUrl = String(link.url).replace(/^http:\/\//i, 'https://');
        if (!safeUrl.startsWith('https://')) continue;
        if (link.type === 'INFO' && String(link.site).toLowerCase() === 'official site' && !officialSiteUrl) {
          officialSiteUrl = safeUrl;
          continue;
        }
        if (link.type !== 'STREAMING') continue;

        const siteKey = String(link.site).toLowerCase();
        const isYtPlaylist =
          siteKey === 'youtube' &&
          /(?:^https:\/\/(?:www\.)?youtube\.com\/playlist\?.*list=)([a-zA-Z0-9_-]+)/i.test(safeUrl);
        if (isYtPlaylist && !youtubePlaylistId) {
          const match = safeUrl.match(/[?&]list=([a-zA-Z0-9_-]+)/i);
          if (match?.[1]) youtubePlaylistId = match[1];
        }

        const existingIdx = seenSites.get(siteKey);
        if (existingIdx !== undefined) {
          // Prefer a direct YouTube playlist URL over a generic channel URL
          if (isYtPlaylist && !streamingLinks[existingIdx].url.includes('list=')) {
            streamingLinks[existingIdx] = {
              site: link.site,
              url: safeUrl,
              color: link.color || null,
            };
          }
          continue;
        }
        seenSites.set(siteKey, streamingLinks.length);
        streamingLinks.push({
          site: link.site,
          url: safeUrl,
          color: link.color || null,
        });
      }
    }

    const details: AniListFullDetails = {
      idMal: media.idMal,
      bannerImage: media.bannerImage || null,
      coverImage: media.coverImage?.extraLarge || media.coverImage?.large || null,
      synopsis: stripHtmlTags(media.description),
      status: media.status ? normalizeAniListStatus(media.status) : undefined,
      nextAiringEpisode: media.nextAiringEpisode || null,
      sequels: mapSequels(media.relations?.edges),
      streamingEpisodes,
      streamingLinks,
      officialSiteUrl,
      youtubePlaylistId,
      characters,
      recommendations,
    };

    detailsCache.set(malId, { timestamp: Date.now(), data: details });
    memoryCache.set(malId, {
      timestamp: Date.now(),
      data: {
        idMal: details.idMal,
        bannerImage: details.bannerImage,
        coverImage: details.coverImage,
        nextAiringEpisode: details.nextAiringEpisode,
        status: details.status,
      },
    });
    return details;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchSchedules(
  cacheKey: string,
  from: number,
  to: number,
  sort: 'TIME' | 'TIME_DESC',
  perPage: number
): Promise<AiringScheduleItem[]> {
  const cached = scheduleCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < SCHEDULE_CACHE_TTL_MS) {
    return cached.data;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(ANILIST_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        query: AIRING_SCHEDULES_QUERY,
        variables: { from, to, sort: [sort], perPage },
      }),
      signal: controller.signal,
    });

    if (!res.ok) return [];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = (await res.json()) as { data?: { Page?: { airingSchedules?: any[] } } };
    const rows = json.data?.Page?.airingSchedules ?? [];
    const seenMalIds = new Set<number>();

    const items: AiringScheduleItem[] = [];
    for (const row of rows) {
      const m = row.media;
      if (!m || m.isAdult || !m.idMal) continue;
      if (seenMalIds.has(m.idMal)) continue;
      seenMalIds.add(m.idMal);

      items.push({
        id: row.id,
        mal_id: m.idMal,
        title: m.title?.english || m.title?.romaji || 'Untitled',
        image_url: m.coverImage?.extraLarge || m.coverImage?.large || '',
        banner_url: m.bannerImage || null,
        episode: row.episode,
        totalEpisodes: m.episodes ?? null,
        airingAt: row.airingAt,
        score: typeof m.averageScore === 'number' ? Number((m.averageScore / 10).toFixed(1)) : null,
        status: normalizeAniListStatus(m.status),
        format: m.format || null,
      });
    }

    scheduleCache.set(cacheKey, { timestamp: Date.now(), data: items });
    return items;
  } catch {
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function fetchUpcomingAiringSchedules(limit = 24): Promise<AiringScheduleItem[]> {
  const nowSec = Math.floor(Date.now() / 1000);
  const weekAhead = nowSec + 7 * 86400;
  return fetchSchedules(`upcoming_${limit}`, nowSec, weekAhead, 'TIME', limit);
}

export async function fetchRecentlyAiredSchedules(limit = 24): Promise<AiringScheduleItem[]> {
  const nowSec = Math.floor(Date.now() / 1000);
  const threeDaysAgo = nowSec - 3 * 86400;
  return fetchSchedules(`recent_${limit}`, threeDaysAgo, nowSec, 'TIME_DESC', limit);
}

export async function fetchSeriesSequelUpdates(malIds: number[]): Promise<SeriesUpdateEntry[]> {
  const uniqueIds = Array.from(new Set(malIds.filter((id) => id > 0))).slice(0, 36);
  if (uniqueIds.length === 0) return [];

  const cacheKey = [...uniqueIds].sort((a, b) => a - b).join(',');
  if (
    seriesUpdatesCache &&
    seriesUpdatesCache.key === cacheKey &&
    Date.now() - seriesUpdatesCache.timestamp < SCHEDULE_CACHE_TTL_MS
  ) {
    return seriesUpdatesCache.data;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(ANILIST_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        query: SERIES_UPDATES_QUERY,
        variables: { malIds: uniqueIds },
      }),
      signal: controller.signal,
    });

    if (!res.ok) return [];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = (await res.json()) as { data?: { Page?: { media?: any[] } } };
    const mediaList = json.data?.Page?.media ?? [];
    const entries: SeriesUpdateEntry[] = mediaList.map((m) => ({
      mal_id: m.idMal,
      title: m.title?.english || m.title?.romaji || 'Untitled',
      image_url: m.coverImage?.extraLarge || m.coverImage?.large || '',
      banner_url: m.bannerImage || null,
      status: normalizeAniListStatus(m.status),
      episodes: m.episodes ?? null,
      score: typeof m.averageScore === 'number' ? Number((m.averageScore / 10).toFixed(1)) : null,
      nextAiringEpisode: m.nextAiringEpisode || null,
      sequels: mapSequels(m.relations?.edges),
    }));

    // Order entries with active airing episodes or upcoming sequels first
    entries.sort((a, b) => {
      const aScore = a.nextAiringEpisode
        ? 3
        : a.sequels.some((s) => s.status === 'Airing' || s.status === 'Upcoming')
          ? 2
          : a.sequels.length > 0
            ? 1
            : 0;
      const bScore = b.nextAiringEpisode
        ? 3
        : b.sequels.some((s) => s.status === 'Airing' || s.status === 'Upcoming')
          ? 2
          : b.sequels.length > 0
            ? 1
            : 0;
      return bScore - aScore;
    });

    seriesUpdatesCache = { key: cacheKey, timestamp: Date.now(), data: entries };
    return entries;
  } catch {
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}
