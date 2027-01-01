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
  mediumQueries: ['history doc medium'],
  shortQueries: ['history shorts'],
};

const SPACE = {
  id: 'space',
  name: 'Espaço',
  description: 's',
  longQueries: ['space doc'],
  mediumQueries: ['space doc medium'],
  shortQueries: ['space shorts'],
};

function video(id, channelId, { daysAgo, views, duration, title, audioLanguage, defaultLanguage }) {
  const snippet = {
    title: title ?? `Vídeo ${id}`,
    channelId,
    channelTitle: `Canal ${channelId}`,
    publishedAt: iso(daysAgo),
  };
  if (audioLanguage) snippet.defaultAudioLanguage = audioLanguage;
  if (defaultLanguage) snippet.defaultLanguage = defaultLanguage;
  return {
    id,
    snippet,
    statistics: { viewCount: String(views), likeCount: '1200', commentCount: '45' },
    contentDetails: { duration },
  };
}

function channel(id, { subs, uploads, country }) {
  const snippet = { title: `Canal ${id}` };
  if (country) snippet.country = country;
  const contentDetails = uploads ? { relatedPlaylists: { uploads } } : {};
  return {
    id,
    snippet,
    statistics: { subscriberCount: String(subs) },
    contentDetails,
  };
}

function fakeFetch({ searchResults = {}, channelSearchResults = {}, videos = {}, channels = {}, playlists = {} }) {
  const calls = [];
  const fn = async (url) => {
    const u = new URL(url);
    calls.push(u);
    let items = [];
    if (u.pathname.endsWith('/search')) {
      const query = u.searchParams.get('q');
      if (u.searchParams.get('type') === 'channel') {
        const ids = channelSearchResults[query] ?? [];
        items = ids.map((channelId) => ({ id: { channelId } }));
      } else {
        const ids = searchResults[query] ?? [];
        items = ids.map((videoId) => ({ id: { videoId } }));
      }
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
      'history doc medium': [],
      'history shorts': ['v3'],
      'space doc': ['v4', 'v1'],
      'space doc medium': [],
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

test('pipeline completo com 2 nichos: outliers, nichos mesclados, totais e cota 608 (canal gigante não busca uploads)', async () => {
  const fetchFn = fakeFetch(fixtureTwoNiches());
  const { data, quotaUsed, partial, filtered } = await runPipeline({
    apiKey: 'K',
    fetchFn,
    nowMs: NOW,
    niches: { niches: [HISTORY, SPACE] },
    seeds: [],
  });

  assert.equal(partial, false);
  assert.equal(quotaUsed, 608);
  assert.equal(data.meta.generatedAt, '2026-12-31T12:00:00.000Z');
  assert.equal(data.meta.quotaUsed, 608);
  assert.deepEqual(data.videos.map((v) => v.id), ['v1', 'v3', 'v4']);
  // C2 tem 800 mil inscritos (acima do teto de 100 mil): não busca uploads nem entra no feed.
  assert.equal(filtered.bigSubs, 1);
  assert.ok(!fetchFn.calls.some((u) => u.searchParams.get('playlistId') === 'UU2'));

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
    ['history doc', 'history doc medium', 'history shorts', 'space doc', 'space doc medium', 'space shorts'],
  );
  assert.deepEqual(
    searchCalls.map((u) => u.searchParams.get('videoDuration')),
    ['long', 'medium', 'short', 'long', 'medium', 'short'],
  );
  assert.equal(searchCalls[0].searchParams.get('publishedAfter'), new Date(NOW - 30 * DAY).toISOString());
  assert.equal(searchCalls[2].searchParams.get('publishedAfter'), new Date(NOW - 7 * DAY).toISOString());
  assert.equal(searchCalls[1].searchParams.get('publishedAfter'), new Date(NOW - 30 * DAY).toISOString());
});

test('canal semente: uploads recentes viram candidatos e entram no feed; cota 303', async () => {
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
  assert.equal(quotaUsed, 303);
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

test('busca de canal descobre canal pequeno, ignora gigante e puxa uploads recentes (cota 103)', async () => {
  const niche = {
    id: 'animation',
    name: 'Animação 2D & 3D',
    description: 'a',
    longQueries: [],
    mediumQueries: [],
    shortQueries: [],
    channelQueries: ['animated story channel'],
  };
  const fetchFn = fakeFetch({
    channelSearchResults: { 'animated story channel': ['C7', 'Cbig'] },
    channels: {
      C7: channel('C7', { subs: 15000, uploads: 'UU7', country: 'US' }),
      Cbig: channel('Cbig', { subs: 500000, uploads: 'UUbig', country: 'US' }),
    },
    playlists: { UU7: ['c1', 'u71', 'u72'] },
    videos: {
      c1: video('c1', 'C7', { daysAgo: 3, views: 300000, duration: 'PT10M', title: 'Animated Story Viral' }),
      u71: video('u71', 'C7', { daysAgo: 10, views: 10000, duration: 'PT10M' }),
      u72: video('u72', 'C7', { daysAgo: 11, views: 20000, duration: 'PT10M' }),
    },
  });

  const { data, quotaUsed, partial } = await runPipeline({
    apiKey: 'K',
    fetchFn,
    nowMs: NOW,
    niches: { niches: [niche] },
    seeds: [],
  });

  assert.equal(partial, false);
  assert.equal(quotaUsed, 103);
  assert.deepEqual(data.videos.map((v) => v.id), ['c1']);
  const [c1] = data.videos;
  assert.equal(c1.outlier, 20);
  assert.equal(c1.niche, 'animation');
  assert.equal(c1.channelSubs, 15000);
  assert.equal(c1.title, 'Animated Story Viral');
  assert.deepEqual(data.meta.totals, { videos: 1, outliers3x: 1, channels: 1, niches: 1 });
  assert.ok(fetchFn.calls.some((u) => u.pathname.endsWith('/search') && u.searchParams.get('type') === 'channel'));
  assert.ok(!fetchFn.calls.some((u) => u.searchParams.get('playlistId') === 'UUbig'));
});

test('orçamento estourado no meio das buscas de canal: partial com o que coletou e sem vídeos', async () => {
  const niche = {
    id: 'animation',
    name: 'Animação 2D & 3D',
    description: 'a',
    longQueries: [],
    mediumQueries: [],
    shortQueries: [],
    channelQueries: ['q1', 'q2'],
  };
  const fetchFn = fakeFetch({ channelSearchResults: { q1: ['C1'] } });
  const { data, quotaUsed, partial } = await runPipeline({
    apiKey: 'K',
    fetchFn,
    nowMs: NOW,
    budget: 150,
    niches: { niches: [niche] },
    seeds: [],
  });

  assert.equal(partial, true);
  assert.equal(quotaUsed, 100);
  assert.deepEqual(data.videos, []);
  assert.deepEqual(data.meta.totals, { videos: 0, outliers3x: 0, channels: 0, niches: 0 });
});

test('filtra idioma/região, termos bloqueados e piso de audiência', async () => {
  const niche = {
    id: 'space',
    name: 'Espaço',
    description: 's',
    longQueries: ['space doc'],
    shortQueries: [],
  };
  const fetchFn = fakeFetch({
    searchResults: {
      'space doc': ['ok', 'hindi', 'hinglish', 'blocked', 'spanish', 'audioHindi', 'lowCountry', 'lowSubs', 'bigSubs', 'lowViews'],
    },
    videos: {
      ok: video('ok', 'Cok', { daysAgo: 5, views: 500000, duration: 'PT10M', title: 'Space Documentary Special' }),
      bigSubs: video('bigSubs', 'CbigSubs', { daysAgo: 5, views: 500000, duration: 'PT10M', title: 'Space Story Giant' }),
      hindi: video('hindi', 'Cx', { daysAgo: 5, views: 500000, duration: 'PT10M', title: 'अंतरिक्ष की रहस्यमयी बातें' }),
      hinglish: video('hinglish', 'Cx', { daysAgo: 5, views: 500000, duration: 'PT10M', title: 'Raat Ko Darwaza Mat Kholna! Kahani' }),
      blocked: video('blocked', 'Cx', { daysAgo: 5, views: 500000, duration: 'PT10M', title: 'My Roblox Story' }),
      spanish: video('spanish', 'Cx', { daysAgo: 5, views: 500000, duration: 'PT10M', title: 'Como SOBREVIVIR a una BOMBA NUCLEAR' }),
      audioHindi: video('audioHindi', 'Cx', { daysAgo: 5, views: 500000, duration: 'PT10M', audioLanguage: 'hi' }),
      lowCountry: video('lowCountry', 'ClowCountry', { daysAgo: 5, views: 500000, duration: 'PT10M', title: 'Space Documentary' }),
      lowSubs: video('lowSubs', 'ClowSubs', { daysAgo: 5, views: 500000, duration: 'PT10M', title: 'Space Story' }),
      lowViews: video('lowViews', 'ClowViews', { daysAgo: 5, views: 9999, duration: 'PT10M', title: 'Space Facts' }),
      uok1: video('uok1', 'Cok', { daysAgo: 10, views: 100000, duration: 'PT10M' }),
      uok2: video('uok2', 'Cok', { daysAgo: 11, views: 100000, duration: 'PT10M' }),
      uok3: video('uok3', 'Cok', { daysAgo: 12, views: 100000, duration: 'PT10M' }),
    },
    channels: {
      Cok: channel('Cok', { subs: 20000, uploads: 'UUok', country: 'US' }),
      ClowCountry: channel('ClowCountry', { subs: 50000, country: 'IN' }),
      ClowSubs: channel('ClowSubs', { subs: 4999, country: 'US' }),
      CbigSubs: channel('CbigSubs', { subs: 956000, country: 'US' }),
      ClowViews: channel('ClowViews', { subs: 50000, country: 'US' }),
    },
    playlists: { UUok: ['uok1', 'uok2', 'uok3'] },
  });

  const { data, partial, filtered } = await runPipeline({
    apiKey: 'K',
    fetchFn,
    nowMs: NOW,
    niches: { niches: [niche], blockedTitleTerms: ['roblox', 'full movie'] },
    seeds: [],
  });

  assert.equal(partial, false);
  assert.deepEqual(data.videos.map((v) => v.id), ['ok']);
  assert.equal(data.videos[0].outlier, 5);
  assert.deepEqual(filtered, {
    script: 1,
    blocked: 1,
    language: 1,
    hinglish: 1,
    otherLanguage: 1,
    country: 1,
    subs: 1,
    bigSubs: 1,
    views: 1,
  });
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
