const BASE_URL = 'https://www.googleapis.com/youtube/v3/';
const BATCH_SIZE = 50;
const SEARCH_COST = 100;
const LIST_COST = 1;

export class QuotaError extends Error {}

export function createYouTubeClient({ apiKey, fetchFn = fetch, budget = 9500, log = () => {} }) {
  if (!apiKey) throw new Error('YT_API_KEY ausente');

  let used = 0;

  async function call(path, params, cost) {
    if (used + cost > budget) {
      throw new QuotaError(`Orçamento de cota excedido: ${used} + ${cost} > ${budget} unidades`);
    }

    const url = new URL(path, BASE_URL);
    for (const [name, value] of Object.entries(params)) {
      url.searchParams.set(name, String(value));
    }
    url.searchParams.set('key', apiKey);

    const pending = fetchFn(url.toString());
    used += cost;
    const res = await pending;

    if (!res.ok) {
      let data = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      const reasons = Array.isArray(data?.error?.errors)
        ? data.error.errors.map((e) => e?.reason)
        : [];
      const message = data?.error?.message ?? 'sem detalhes';
      if (reasons.includes('quotaExceeded') || reasons.includes('dailyLimitExceeded')) {
        throw new QuotaError(`Cota da YouTube API excedida (${res.status}): ${message}`);
      }
      throw new Error(`Erro da YouTube API (${res.status}): ${message}`);
    }

    return res.json();
  }

  async function getByIds(path, ids) {
    const items = [];
    for (let i = 0; i < ids.length; i += BATCH_SIZE) {
      const batch = ids.slice(i, i + BATCH_SIZE);
      const data = await call(
        path,
        { part: 'snippet,statistics,contentDetails', id: batch.join(',') },
        LIST_COST,
      );
      items.push(...(data?.items ?? []));
    }
    return items;
  }

  return {
    unitsUsed() {
      return used;
    },

    async searchVideos({ query, publishedAfter, videoDuration }) {
      const data = await call(
        'search',
        {
          part: 'snippet',
          type: 'video',
          q: query,
          publishedAfter,
          videoDuration,
          order: 'viewCount',
          maxResults: 50,
          regionCode: 'US',
          relevanceLanguage: 'en',
        },
        SEARCH_COST,
      );
      return (data?.items ?? []).map((item) => item?.id?.videoId).filter(Boolean);
    },

    async searchChannels({ query }) {
      const data = await call(
        'search',
        {
          part: 'snippet',
          type: 'channel',
          q: query,
          maxResults: 50,
          regionCode: 'US',
          relevanceLanguage: 'en',
        },
        SEARCH_COST,
      );
      return (data?.items ?? [])
        .map((item) => item?.id?.channelId ?? item?.snippet?.channelId)
        .filter(Boolean);
    },

    async getVideos(ids) {
      return getByIds('videos', ids);
    },

    async getChannels(ids) {
      return getByIds('channels', ids);
    },

    async getPlaylistItems(playlistId, maxResults = 50) {
      const data = await call(
        'playlistItems',
        { part: 'snippet,contentDetails', playlistId, maxResults },
        LIST_COST,
      );
      const ids = [];
      for (const item of data?.items ?? []) {
        const id = item?.contentDetails?.videoId ?? item?.snippet?.resourceId?.videoId;
        if (id) ids.push(id);
      }
      return ids;
    },
  };
}
