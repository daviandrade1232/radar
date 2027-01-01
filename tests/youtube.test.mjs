import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createYouTubeClient, QuotaError } from '../pipeline/youtube.mjs';

function fakeFetch(handler) {
  const calls = [];
  const fn = async (url) => {
    calls.push(url);
    const r = handler(url);
    return r.response ?? { ok: true, status: 200, json: async () => r };
  };
  fn.calls = calls;
  return fn;
}

test('searchVideos monta a URL certa, devolve ids e custa 100 unidades', async () => {
  const f = fakeFetch(() => ({ items: [{ id: { videoId: 'a' } }, { id: { videoId: 'b' } }, { id: {} }] }));
  const c = createYouTubeClient({ apiKey: 'K', fetchFn: f });
  const ids = await c.searchVideos({ query: 'history doc', publishedAfter: '2026-12-01T00:00:00.000Z', videoDuration: 'long' });
  assert.deepEqual(ids, ['a', 'b']);
  assert.equal(c.unitsUsed(), 100);
  const u = new URL(f.calls[0]);
  assert.equal(`${u.origin}${u.pathname}`, 'https://www.googleapis.com/youtube/v3/search');
  for (const [k, v] of Object.entries({
    part: 'snippet', type: 'video', q: 'history doc', publishedAfter: '2026-12-01T00:00:00.000Z',
    videoDuration: 'long', order: 'viewCount', maxResults: '50', regionCode: 'US', relevanceLanguage: 'en', key: 'K',
  })) assert.equal(u.searchParams.get(k), v, k);
});

test('searchChannels monta a URL certa, devolve ids de canal e custa 100 unidades', async () => {
  const f = fakeFetch(() => ({
    items: [
      { id: { channelId: 'UC1' } },
      { snippet: { channelId: 'UC2' } },
      { id: {} },
    ],
  }));
  const c = createYouTubeClient({ apiKey: 'K', fetchFn: f });
  const ids = await c.searchChannels({ query: 'animated history' });
  assert.deepEqual(ids, ['UC1', 'UC2']);
  assert.equal(c.unitsUsed(), 100);
  const u = new URL(f.calls[0]);
  assert.equal(`${u.origin}${u.pathname}`, 'https://www.googleapis.com/youtube/v3/search');
  for (const [k, v] of Object.entries({
    part: 'snippet', type: 'channel', q: 'animated history', maxResults: '50',
    regionCode: 'US', relevanceLanguage: 'en', key: 'K',
  })) assert.equal(u.searchParams.get(k), v, k);
  assert.equal(u.searchParams.get('publishedAfter'), null);
  assert.equal(u.searchParams.get('videoDuration'), null);
});

test('getVideos e getChannels quebram em lotes de 50 e custam 1 por lote', async () => {
  const f = fakeFetch((url) => ({ items: [{ id: new URL(url).searchParams.get('id').slice(0, 2) }] }));
  const c = createYouTubeClient({ apiKey: 'K', fetchFn: f });
  const ids = Array.from({ length: 120 }, (_, i) => `id${i}`);
  const out = await c.getVideos(ids);
  assert.equal(out.length, 3);
  assert.equal(c.unitsUsed(), 3);
  assert.equal(f.calls.length, 3);
  for (const call of f.calls) {
    const u = new URL(call);
    assert.equal(u.pathname, '/youtube/v3/videos');
    assert.ok(u.searchParams.get('id').split(',').length <= 50);
    assert.equal(u.searchParams.get('part'), 'snippet,statistics,contentDetails');
  }
  const c2 = createYouTubeClient({ apiKey: 'K', fetchFn: f });
  await c2.getChannels(['UC1', 'UC2']);
  assert.equal(c2.unitsUsed(), 1);
  assert.deepEqual(await c2.getVideos([]), []);
});

test('getPlaylistItems devolve ids de vídeo', async () => {
  const f = fakeFetch(() => ({ items: [{ contentDetails: { videoId: 'v1' } }, { snippet: { resourceId: { videoId: 'v2' } } }] }));
  const c = createYouTubeClient({ apiKey: 'K', fetchFn: f });
  assert.deepEqual(await c.getPlaylistItems('UU123', 50), ['v1', 'v2']);
  const u = new URL(f.calls[0]);
  assert.equal(u.pathname, '/youtube/v3/playlistItems');
  assert.equal(u.searchParams.get('playlistId'), 'UU123');
  assert.equal(u.searchParams.get('maxResults'), '50');
  assert.equal(c.unitsUsed(), 1);
});

test('trava de orçamento: bloqueia antes de estourar e não cobra a chamada bloqueada', async () => {
  const f = fakeFetch(() => ({ items: [] }));
  const c = createYouTubeClient({ apiKey: 'K', fetchFn: f, budget: 150 });
  await c.searchVideos({ query: 'x', publishedAfter: '2026-12-01T00:00:00.000Z', videoDuration: 'long' });
  await assert.rejects(
    c.searchVideos({ query: 'y', publishedAfter: '2026-12-01T00:00:00.000Z', videoDuration: 'short' }),
    QuotaError,
  );
  assert.equal(c.unitsUsed(), 100);
  assert.equal(f.calls.length, 1);
});

test('quotaExceeded da API vira QuotaError; outros erros viram Error comum', async () => {
  const quota = fakeFetch(() => ({ response: { ok: false, status: 403, json: async () => ({ error: { errors: [{ reason: 'quotaExceeded' }], message: 'quota' } }) } }));
  const c1 = createYouTubeClient({ apiKey: 'K', fetchFn: quota });
  await assert.rejects(c1.getVideos(['a']), QuotaError);

  const outro = fakeFetch(() => ({ response: { ok: false, status: 400, json: async () => ({ error: { errors: [{ reason: 'badRequest' }], message: 'chave inválida' } }) } }));
  const c2 = createYouTubeClient({ apiKey: 'K', fetchFn: outro });
  await assert.rejects(c2.getVideos(['a']), /chave inválida/);
  assert.throws(() => createYouTubeClient({ apiKey: '' }), /YT_API_KEY ausente/);
});
