const { test } = require('node:test');
const assert = require('node:assert/strict');
const core = require('../radar-core.js');

const NOW = Date.parse('2026-12-31T12:00:00.000Z');
const iso = (d) => new Date(NOW - d * 86400000).toISOString();
const v = (over = {}) => ({
  id: 'x', title: 'Title', channelId: 'c', channelTitle: 'Channel', channelSubs: 1000,
  niche: 'history', niches: ['history'], publishedAt: iso(3), durationSeconds: 600,
  isShort: false, views: 1000, likes: 10, comments: 1, outlier: 3, vpd: 333, ...over,
});

test('formatCount, formatDuration, timeAgo, ageInDays, outlierTier', () => {
  assert.equal(core.formatCount(950), '950');
  assert.equal(core.formatCount(12400), '12,4 mil');
  assert.equal(core.formatCount(1234567), '1,2 mi');
  assert.equal(core.formatCount(null), '—');
  assert.equal(core.formatDuration(1318), '21:58');
  assert.equal(core.formatDuration(3723), '1:02:03');
  assert.equal(core.formatDuration(45), '0:45');
  assert.equal(core.formatDuration(0), '0:00');
  const now = NOW;
  assert.equal(core.timeAgo(new Date(now - 10 * 1000).toISOString(), now), 'agora');
  assert.equal(core.timeAgo(new Date(now - 30 * 60000).toISOString(), now), 'há 30 min');
  assert.equal(core.timeAgo(new Date(now - 12 * 3600000).toISOString(), now), 'há 12 h');
  assert.equal(core.timeAgo(iso(1), now), 'há 1 dia');
  assert.equal(core.timeAgo(iso(3), now), 'há 3 dias');
  assert.equal(core.ageInDays(iso(7), now), 7);
  assert.equal(core.outlierTier(4.99), 'normal');
  assert.equal(core.outlierTier(5), 'strong');
  assert.equal(core.outlierTier(9.99), 'strong');
  assert.equal(core.outlierTier(10), 'explosive');
});

test('filterVideos combina filtros, ordena e não muta a entrada', () => {
  const videos = [
    v({ id: 'a', title: 'Ancient Rome', outlier: 5, vpd: 333, views: 1000, channelSubs: 5000, publishedAt: iso(3) }),
    v({ id: 'b', title: 'Space Short', outlier: 12, vpd: 5000, views: 10000, channelSubs: 20000, isShort: true, niche: 'space', niches: ['space'], publishedAt: iso(2) }),
    v({ id: 'c', title: 'Space Mystery', outlier: 2.5, vpd: 100, views: 2000, channelSubs: null, niche: 'history', niches: ['history', 'space'], publishedAt: iso(20) }),
    v({ id: 'd', title: 'Old', outlier: 50, vpd: 1, views: 50, publishedAt: iso(40) }),
    v({ id: 'e', title: 'Wild', outlier: 3, vpd: 600, views: 3000, channelSubs: 200000, niche: 'nature', niches: ['nature'], publishedAt: iso(5) }),
    v({ id: 'f', title: 'History Short', outlier: 8, vpd: 8000, views: 8000, channelSubs: 900, isShort: true, publishedAt: iso(1), durationSeconds: 40 }),
  ];
  const copia = structuredClone(videos);
  const base = { niches: [], format: 'all', periodDays: 30, minOutlier: 2, maxSubs: null, query: '', sort: 'outlier' };
  const ids = (f) => core.filterVideos(videos, { ...base, ...f }, NOW).map((x) => x.id);

  assert.deepEqual(ids({}), ['b', 'f', 'a', 'e', 'c']);            // outlier desc; 'd' fora pela janela de 30 dias
  assert.deepEqual(ids({ niches: ['history'] }), ['f', 'a', 'c']);  // 'c' tem history em niches
  assert.deepEqual(ids({ format: 'short' }), ['b', 'f']);
  assert.deepEqual(ids({ maxSubs: 10000 }), ['f', 'a']);            // 'c' (null) fica fora com filtro de inscritos
  assert.deepEqual(ids({ query: 'ancient' }), ['a']);
  assert.deepEqual(ids({ query: 'SPACE' }), ['b', 'c']);
  assert.deepEqual(ids({ minOutlier: 8 }), ['b', 'f']);
  assert.deepEqual(ids({ periodDays: 7 }), ['b', 'f', 'a', 'e']);
  assert.deepEqual(ids({ sort: 'views' }), ['b', 'f', 'e', 'c', 'a']);
  assert.deepEqual(ids({ sort: 'recent' }), ['f', 'b', 'a', 'e', 'c']);
  assert.deepEqual(videos, copia);
});

test('filterVideos busca por nicho (id, nome e descrição), sem acento e com múltiplas palavras', () => {
  const niches = [
    { id: 'animation', name: 'Animação & Curtas', description: 'Curtas de animação e histórias animadas.' },
    { id: 'true-crime', name: 'True Crime', description: 'Crimes reais e investigações.' },
  ];
  const videos = [
    v({ id: 'a', title: 'Paper Planes', channelTitle: 'Studio X', niches: ['animation'], niche: 'animation' }),
    v({ id: 'b', title: 'The Coffee Maker', channelTitle: 'Hushed Case', niches: ['true-crime'], niche: 'true-crime' }),
    v({ id: 'c', title: 'Animation Station', channelTitle: 'Outro', niches: ['true-crime'], niche: 'true-crime' }),
  ];
  const base = { niches: [], format: 'all', periodDays: 30, minOutlier: 2, maxSubs: null, query: '', sort: 'outlier' };
  const ids = (query, list) => core.filterVideos(videos, { ...base, query }, NOW, list).map((x) => x.id);

  assert.deepEqual(ids('animation', niches), ['a', 'c']);
  assert.deepEqual(ids('ANIMACAO', niches), ['a']);
  assert.deepEqual(ids('animação', niches), ['a']);
  assert.deepEqual(ids('true crime', niches), ['b', 'c']);
  assert.deepEqual(ids('curtas', niches), ['a']);
  assert.deepEqual(ids('histórias animadas', niches), ['a']);
  assert.deepEqual(ids('studio', niches), ['a']);
  assert.deepEqual(ids('coffee animation', niches), []);
  // Sem o 4º argumento, busca só em título/canal (compatível com chamadas antigas).
  assert.deepEqual(ids('animation'), ['c']);
});

test('nicheCounts, nicheSummaries e computeTotals', () => {
  const niches = [
    { id: 'history', name: 'História', description: 'h' },
    { id: 'space', name: 'Espaço', description: 's' },
    { id: 'nature', name: 'Natureza', description: 'n' },
    { id: 'finance', name: 'Finanças', description: 'f' },
  ];
  const videos = [
    v({ id: 'a', outlier: 5, niches: ['history'], niche: 'history' }),
    v({ id: 'b', outlier: 12, niches: ['history', 'space'], niche: 'history' }),
    v({ id: 'c', outlier: 2.5, niches: ['space'], niche: 'space', channelId: 'c2' }),
    v({ id: 'd', outlier: 2.9, niches: ['nature'], niche: 'nature', channelId: 'c2' }),
  ];
  assert.deepEqual(core.nicheCounts(videos), { history: 2, space: 2, nature: 1 });
  const sum = core.nicheSummaries(videos, niches);
  assert.deepEqual(sum.map((s) => [s.id, s.count, s.outliers3x, s.top && s.top.id]), [
    ['history', 2, 2, 'b'], ['space', 2, 1, 'b'], ['nature', 1, 0, 'd'], ['finance', 0, 0, null],
  ]);
  assert.deepEqual(core.computeTotals(videos, niches), { videos: 4, outliers3x: 2, channels: 2, niches: 3 });
});

test('URLs, thumbnails e parseStoredIds', () => {
  assert.equal(core.buildYouTubeUrl('abc'), 'https://www.youtube.com/watch?v=abc');
  assert.deepEqual(core.thumbnailCandidates('abc'), [
    'https://i.ytimg.com/vi/abc/maxresdefault.jpg',
    'https://i.ytimg.com/vi/abc/hq720.jpg',
    'https://i.ytimg.com/vi/abc/mqdefault.jpg',
  ]);
  assert.deepEqual(core.parseStoredIds('["a","b"]'), ['a', 'b']);
  assert.deepEqual(core.parseStoredIds('{quebrado'), []);
  assert.deepEqual(core.parseStoredIds('{"a":1}'), []);
  assert.deepEqual(core.parseStoredIds('[1,"a",null]'), ['a']);
  assert.deepEqual(core.parseStoredIds(null), []);
});
