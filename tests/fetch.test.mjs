import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runPipeline } from '../pipeline/fetch.mjs';

const NOW = Date.parse('2026-12-31T12:00:00.000Z');
const DAY = 86400000;
const iso = (daysAgo) => new Date(NOW - daysAgo * DAY).toISOString();

const HISTORY = {
  id: 'history',
  name: 'História',
  description: 'h',
  longQueries: ['history doc'],
  shortQueries: ['history shorts'],
};

const SPACE = {
  id: 'space',
  name: 'Espaço',
  description: 's',
  longQueries: ['space doc'],
  shortQueries: ['space shorts'],
};

function video(id, channelId, { daysAgo, views, duration }) {
  return {
    id,
    snippet: {
      title: `Vídeo ${id}`,
      channelId,
      channelTitle: `Canal ${channelId}`,
      publishedAt: iso(daysAgo),
    },
    statistics: { viewCount: String(views), likeCount: '1200', commentCount: '45' },
    contentDetails: { duration },
  };
}

function channel(id, { subs, uploads }) {
  return {
    id,
    snippet: { title: `Canal ${id}` },
    statistics: { subscriberCount: String(subs) },
    contentDetails: { relatedPlaylists: { uploads } },
  };
}

function fakeFetch({ searchResults = {}, videos = {}, channels = {}, playlists = {} }) {
  const calls = [];
  const fn = async (url) => {
    const u = new URL(url);
    calls.push(u);
    let items = [];
    if (u.pathname.endsWith('/search')) {
      const ids = searchResults[u.searchParams.get('q')] ?? [];
      items = ids.map((videoId) => ({ id: { videoId } }));
    } else if (u.pathname.endsWith('/videos')) {
      const ids = (u.searchParams.get('id') ?? '').split(',').filter(Boolean);
      items = ids.map((id) => videos[id]).filter(Boolean);
    } else if (u.pathname.endsWith('/channels')) {
      const ids = (u.searchParams.get('id') ?? '').split(',').filter(Boolean);
      items = ids.map((id) => channels[id]).filter(Boolean);
    } else if (u.pathname.endsWith('/playlistItems')) {
      const ids = playlists[u.searchParams.get('playlistId')] ?? [];
      items = ids.map((videoId) => ({ contentDetails: { videoId } }));
    }
    return { ok: true, status: 200, json: async () => ({ items }) };
  };
  fn.calls = calls;
  return fn;
}

function fixtureTwoNiches() {
  return {
    searchResults: {
      'history doc': ['v1', 'v2'],
      'history shorts': ['v3'],
      'space doc': ['v4', 'v1'],
      'space shorts': [],
    },
    videos: {
      v1: video('v1', 'C1', { daysAgo: 5, views: 900000, duration: 'PT20M' }),
      v2: video('v2', 'C2', { daysAgo: 4, views: 1000000, duration: 'PT15M' }),
      v3: video('v3', 'C3', { daysAgo: 2, views: 400000, duration: 'PT45S' }),
      v4: video('v4', 'C4', { daysAgo: 12, views: 300000, duration: 'PT12M' }),
      u11: video('u11', 'C1', { daysAgo: 10, views: 20000, duration: 'PT10M' }),
      u12: video('u12', 'C1', { daysAgo: 11, views: 30000, duration: 'PT10M' }),
      u13: video('u13', 'C1', { daysAgo: 12, views: 25000, duration: 'PT10M' }),
      u14: video('u14', 'C1', { daysAgo: 13, views: 35000, duration: 'PT10M' }),
      u21: video('u21', 'C2', { daysAgo: 10, views: 1000000, duration: 'PT10M' }),
      u22: video('u22', 'C2', { daysAgo: 11, views: 1000000, duration: 'PT10M' }),
      u23: video('u23', 'C2', { daysAgo: 12, views: 1000000, duration: 'PT10M' }),
      u31: video('u31', 'C3', { daysAgo: 5, views: 50000, duration: 'PT40S' }),
      u32: video('u32', 'C3', { daysAgo: 6, views: 60000, duration: 'PT40S' }),
      u33: video('u33', 'C3', { daysAgo: 7, views: 55000, duration: 'PT40S' }),
      u41: video('u41', 'C4', { daysAgo: 15, views: 100000, duration: 'PT10M' }),
      u42: video('u42', 'C4', { daysAgo: 16, views: 100000, duration: 'PT10M' }),
      u43: video('u43', 'C4', { daysAgo: 17, views: 100000, duration: 'PT10M' }),
    },
    channels: {
      C1: channel('C1', { subs: 12000, uploads: 'UU1' }),
      C2: channel('C2', { subs: 800000, uploads: 'UU2' }),
      C3: channel('C3', { subs: 30000, uploads: 'UU3' }),
      C4: channel('C4', { subs: 45000, uploads: 'UU4' }),
    },
    playlists: {
      UU1: ['u11', 'u12', 'u13', 'u14'],
      UU2: ['u21', 'u22', 'u23'],
      UU3: ['u31', 'u32', 'u33'],
      UU4: ['u41', 'u42', 'u43'],
    },
  };
}

test('pipeline completo com 2 nichos: outliers, nichos mesclados, totais e cota 410', async () => {
  const fetchFn = fakeFetch(fixtureTwoNiches());
  const { data, quotaUsed, partial } = await runPipeline({
    apiKey: 'K',
    fetchFn,
    nowMs: NOW,
    niches: { niches: [HISTORY, SPACE] },
    seeds: [],
  });

  assert.equal(partial, false);
  assert.equal(quotaUsed, 410);
  assert.equal(data.meta.generatedAt, '2026-12-31T12:00:00.000Z');
  assert.equal(data.meta.quotaUsed, 410);
  assert.deepEqual(data.videos.map((v) => v.id), ['v1', 'v3', 'v4']);

  const [v1, v3, v4] = data.videos;
  assert.equal(v1.outlier, 32.73);
  assert.deepEqual(v1.niches, ['history', 'space']);
  assert.equal(v1.niche, 'history');
  assert.equal(v1.channelSubs, 12000);
  assert.equal(v1.channelTitle, 'Canal C1');
  assert.equal(v1.isShort, false);
  assert.equal(v1.durationSeconds, 1200);
  assert.equal(v1.vpd, 180000);
  assert.equal(v1.likes, 1200);
  assert.equal(v1.comments, 45);
  assert.equal(v3.isShort, true);
  assert.equal(v4.outlier, 3);

  assert.deepEqual(Object.keys(v1), [
    'id', 'title', 'channelId', 'channelTitle', 'channelSubs', 'niche', 'niches',
    'publishedAt', 'durationSeconds', 'isShort', 'views', 'likes', 'comments', 'outlier', 'vpd',
  ]);

  assert.deepEqual(data.meta.totals, { videos: 3, outliers3x: 3, channels: 3, niches: 2 });
  assert.deepEqual(data.niches, [
    { id: 'history', name: 'História', description: 'h' },
    { id: 'space', name: 'Espaço', description: 's' },
  ]);

  const searchCalls = fetchFn.calls.filter((u) => u.pathname.endsWith('/search'));
  assert.deepEqual(
    searchCalls.map((u) => u.searchParams.get('q')),
    ['history doc', 'history shorts', 'space doc', 'space shorts'],
  );
  assert.equal(searchCalls[0].searchParams.get('publishedAfter'), new Date(NOW - 30 * DAY).toISOString());
  assert.equal(searchCalls[0].searchParams.get('videoDuration'), 'long');
  assert.equal(searchCalls[1].searchParams.get('publishedAfter'), new Date(NOW - 7 * DAY).toISOString());
  assert.equal(searchCalls[1].searchParams.get('videoDuration'), 'short');
});

test('canal semente: uploads recentes viram candidatos e entram no feed; cota 203', async () => {
  const fetchFn = fakeFetch({
    searchResults: {},
    channels: { C5: channel('C5', { subs: 5000, uploads: 'UU5' }) },
    playlists: { UU5: ['s1', 'u51', 'u52', 'u53'] },
    videos: {
      s1: video('s1', 'C5', { daysAgo: 3, views: 500000, duration: 'PT10M' }),
      u51: video('u51', 'C5', { daysAgo: 10, views: 100000, duration: 'PT10M' }),
      u52: video('u52', 'C5', { daysAgo: 11, views: 100000, duration: 'PT10M' }),
      u53: video('u53', 'C5', { daysAgo: 12, views: 100000, duration: 'PT10M' }),
    },
  });

  const { data, quotaUsed, partial } = await runPipeline({
    apiKey: 'K',
    fetchFn,
    nowMs: NOW,
    niches: { niches: [HISTORY] },
    seeds: [{ id: 'C5', niche: 'history' }],
  });

  assert.equal(partial, false);
  assert.equal(quotaUsed, 203);
  assert.equal(data.meta.totals.videos, 1);
  assert.equal(data.videos.length, 1);

  const [s1] = data.videos;
  assert.equal(s1.id, 's1');
  assert.equal(s1.outlier, 5);
  assert.equal(s1.niche, 'history');
  assert.deepEqual(s1.niches, ['history']);
  assert.equal(s1.channelSubs, 5000);
  assert.deepEqual(data.meta.totals, { videos: 1, outliers3x: 1, channels: 1, niches: 1 });
});

test('orçamento estourado no meio das buscas: partial com o que coletou e sem vídeos', async () => {
  const fetchFn = fakeFetch(fixtureTwoNiches());
  const { data, quotaUsed, partial } = await runPipeline({
    apiKey: 'K',
    fetchFn,
    nowMs: NOW,
    budget: 250,
    niches: { niches: [HISTORY, SPACE] },
    seeds: [],
  });

  assert.equal(partial, true);
  assert.equal(quotaUsed, 200);
  assert.equal(data.meta.quotaUsed, 200);
  assert.deepEqual(data.videos, []);
  assert.deepEqual(data.meta.totals, { videos: 0, outliers3x: 0, channels: 0, niches: 0 });
});
