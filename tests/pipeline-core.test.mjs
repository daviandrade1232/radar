import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {
  parseISODuration, median, isShortDuration, ageInDays, viewsPerDay,
  outlierScore, computeBaseline, selectFeed, serializeData,
  hasNonLatinLetters, isLikelyHinglish, isLikelyNonEnglishLatin, isNonEnglishLanguage,
  isBlockedTitle, contentRejectReason, countryRejectReason, audienceRejectReason,
  MIN_CHANNEL_SUBS, MAX_CHANNEL_SUBS, MIN_VIDEO_VIEWS,
} from '../pipeline/core.mjs';

const NOW = Date.parse('2026-12-31T12:00:00.000Z');
const iso = (daysAgo) => new Date(NOW - daysAgo * 86400000).toISOString();

test('parseISODuration converte ISO 8601 em segundos', () => {
  assert.equal(parseISODuration('PT1H2M10S'), 3730);
  assert.equal(parseISODuration('PT45S'), 45);
  assert.equal(parseISODuration('PT12M'), 720);
  assert.equal(parseISODuration('PT21M58S'), 1318);
});

test('median e isShortDuration', () => {
  assert.equal(median([1, 2, 3]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([5]), 5);
  assert.equal(isShortDuration(180), true);
  assert.equal(isShortDuration(181), false);
});

test('ageInDays e viewsPerDay', () => {
  assert.equal(ageInDays(iso(10), NOW), 10);
  assert.equal(viewsPerDay(1000, iso(10), NOW), 100);
  assert.equal(viewsPerDay(500, iso(0.2), NOW), 500); // divide por no mínimo 1 dia
});

test('outlierScore arredonda em 2 casas e trata baseline ausente', () => {
  assert.equal(outlierScore(500000, 25000), 20);
  assert.equal(outlierScore(500, 3), 166.67);
  assert.equal(outlierScore(10, null), null);
  assert.equal(outlierScore(10, 0), null);
});

test('computeBaseline: mediana dos elegíveis (mesmo formato, ≥48h, sem o candidato)', () => {
  const uploads = [
    { id: 'c1', views: 1, durationSeconds: 600, publishedAt: iso(5) },      // candidato: fora
    { id: 'u1', views: 100, durationSeconds: 600, publishedAt: iso(10) },
    { id: 'u2', views: 200, durationSeconds: 600, publishedAt: iso(9) },
    { id: 'u3', views: 300, durationSeconds: 600, publishedAt: iso(8) },
    { id: 'u4', views: 400, durationSeconds: 600, publishedAt: iso(7) },
    { id: 'recente', views: 9999, durationSeconds: 600, publishedAt: iso(1) }, // <48h: fora
    { id: 'short', views: 9999, durationSeconds: 60, publishedAt: iso(6) },    // outro formato: fora
  ];
  assert.equal(computeBaseline(uploads, { id: 'c1', isShort: false }, NOW), 250);
});

test('computeBaseline: com 2 elegíveis calcula a mediana; com menos de 2 retorna null', () => {
  const dois = [
    { id: 'u1', views: 100, durationSeconds: 600, publishedAt: iso(4) },
    { id: 'u2', views: 200, durationSeconds: 600, publishedAt: iso(3) },
  ];
  assert.equal(computeBaseline(dois, { id: 'c1', isShort: false }, NOW), 150);
  assert.equal(computeBaseline([dois[0]], { id: 'c1', isShort: false }, NOW), null);
  assert.equal(computeBaseline([], { id: 'c1', isShort: false }, NOW), null);
});

test('computeBaseline: usa no máximo os 15 uploads mais recentes', () => {
  const uploads = [];
  // 15 mais recentes (3..17 dias): 8 com 10 views e 7 com 100 views -> mediana 10
  for (let d = 3; d <= 10; d++) uploads.push({ id: `a${d}`, views: 10, durationSeconds: 600, publishedAt: iso(d) });
  for (let d = 11; d <= 17; d++) uploads.push({ id: `b${d}`, views: 100, durationSeconds: 600, publishedAt: iso(d) });
  // 16º mais recente, gigante: se não houvesse o teto, a mediana de 16 valores seria 55
  uploads.push({ id: 'velho', views: 100000, durationSeconds: 600, publishedAt: iso(18) });
  assert.equal(computeBaseline(uploads, { id: 'c1', isShort: false }, NOW), 10);
});

test('selectFeed: janela de 30 dias, outlier ≥ 2, faixa de audiência, dedupe, ordenação e não muta a entrada', () => {
  const base = { vpd: 1, views: 50000, channelSubs: 10000 };
  const videos = [
    { ...base, id: 'velho', publishedAt: iso(31), outlier: 50, vpd: 1, views: 50000, niches: ['history'], niche: 'history' },
    { ...base, id: 'semOutlier', publishedAt: iso(2), outlier: null, niches: ['history'], niche: 'history' },
    { ...base, id: 'quase', publishedAt: iso(2), outlier: 1.99, niches: ['history'], niche: 'history' },
    { ...base, id: 'semSubs', publishedAt: iso(2), outlier: 30, channelSubs: MIN_CHANNEL_SUBS - 1 },
    { ...base, id: 'semInscritos', publishedAt: iso(2), outlier: 30, channelSubs: null },
    { ...base, id: 'canalGrande', publishedAt: iso(2), outlier: 40, views: 900000, channelSubs: MAX_CHANNEL_SUBS + 1 },
    { ...base, id: 'poucasViews', publishedAt: iso(2), outlier: 30, views: MIN_VIDEO_VIEWS - 1 },
    { ...base, id: 'ok', publishedAt: iso(5), outlier: 2, vpd: 10, views: 30000, niches: ['history'], niche: 'history' },
    { ...base, id: 'top', publishedAt: iso(3), outlier: 20, vpd: 5, views: 90000, niches: ['space'], niche: 'space' },
    { ...base, id: 'top', publishedAt: iso(3), outlier: 20, vpd: 5, views: 90000, niches: ['history'], niche: 'history' },
  ];
  const copia = structuredClone(videos);
  const feed = selectFeed(videos, NOW);
  assert.deepEqual(feed.map((v) => v.id), ['top', 'ok']);
  assert.deepEqual([...feed[0].niches].sort(), ['history', 'space']);
  assert.deepEqual(videos, copia);
});

test('filtros de idioma: escrita não latina, hinglish, outros idiomas em latim e idioma declarado', () => {
  assert.equal(hasNonLatinLetters('Hello world'), false);
  assert.equal(hasNonLatinLetters('Café com pão'), false);
  assert.equal(hasNonLatinLetters('अंतरिक्ष की बातें'), true);

  assert.equal(isLikelyHinglish('Raat Ko Darwaza Mat Kholna! Kahani'), true);
  assert.equal(isLikelyHinglish('Rented House vs Own House Yedi Better?'), true);
  assert.equal(isLikelyHinglish('Bucket-la irundhu Submarine varaikkum! Submarine eppadi work aagudhu?'), true);
  assert.equal(isLikelyHinglish('Oka Bench Tho Bus Tayaru Chesthe? 🚌'), true);
  assert.equal(isLikelyHinglish('Shinchan Bana Monster'), true);
  assert.equal(isLikelyHinglish('The Hospital Monster Was Secretly Saving Patients!'), false);
  assert.equal(isLikelyHinglish('Try me'), false);
  assert.equal(isLikelyHinglish('How to Make Smoke at Home Using Science!'), false);

  assert.equal(isLikelyNonEnglishLatin('Como SOBREVIVIR a una BOMBA NUCLEAR'), true);
  assert.equal(isLikelyNonEnglishLatin('Abismo Cósmico'), true);
  assert.equal(isLikelyNonEnglishLatin('He Went to Space. Then His Country Disappeared'), false);
  assert.equal(isLikelyNonEnglishLatin('Space Documentary from India'), false);

  assert.equal(isNonEnglishLanguage('en'), false);
  assert.equal(isNonEnglishLanguage('en-US'), false);
  assert.equal(isNonEnglishLanguage('hi'), true);
  assert.equal(isNonEnglishLanguage(null), false);
  assert.equal(isNonEnglishLanguage(''), false);

  assert.equal(isBlockedTitle('My Roblox Story', ['roblox']), true);
  assert.equal(isBlockedTitle('SCARY! Full Movie', ['roblox', 'full movie']), true);
  assert.equal(isBlockedTitle('Space Documentary', ['roblox', 'full movie']), false);
  assert.equal(isBlockedTitle('Space Documentary', []), false);
});

test('contentRejectReason, countryRejectReason e audienceRejectReason', () => {
  const ok = { title: 'Space Documentary', channelTitle: 'Space Channel', defaultAudioLanguage: 'en-US' };
  assert.equal(contentRejectReason(ok, ['roblox']), null);
  assert.equal(contentRejectReason({ ...ok, title: 'अंतरिक्ष' }, []), 'script');
  assert.equal(contentRejectReason({ ...ok, channelTitle: 'قناة' }, []), 'script');
  assert.equal(contentRejectReason({ ...ok, title: 'My Roblox Story' }, ['roblox']), 'blocked');
  assert.equal(contentRejectReason({ ...ok, defaultAudioLanguage: 'hi' }, []), 'language');
  assert.equal(contentRejectReason({ ...ok, defaultAudioLanguage: null, defaultLanguage: 'es' }, []), 'language');
  assert.equal(contentRejectReason({ ...ok, title: 'Raat Ko Darwaza Mat Kholna! Kahani' }, []), 'hinglish');
  assert.equal(contentRejectReason({ ...ok, channelTitle: 'Your Abhi Bhaiya' }, []), 'hinglish');
  assert.equal(contentRejectReason({ ...ok, title: 'Como SOBREVIVIR a una BOMBA NUCLEAR' }, []), 'otherLanguage');
  assert.equal(contentRejectReason({ ...ok, channelTitle: 'Abismo Cósmico' }, []), 'otherLanguage');
  assert.equal(contentRejectReason({ ...ok, channelTitle: 'Knowledge Donor Telugu' }, ['telugu']), 'blocked');

  assert.equal(countryRejectReason('US'), null);
  assert.equal(countryRejectReason('gb'), null);
  assert.equal(countryRejectReason(null), null);
  assert.equal(countryRejectReason('IN'), 'country');
  assert.equal(countryRejectReason('BR'), 'country');

  assert.equal(MAX_CHANNEL_SUBS, 100000);
  assert.equal(MIN_VIDEO_VIEWS, 10000);
  assert.equal(audienceRejectReason({ channelSubs: MIN_CHANNEL_SUBS, views: MIN_VIDEO_VIEWS }), null);
  assert.equal(audienceRejectReason({ channelSubs: MAX_CHANNEL_SUBS, views: MIN_VIDEO_VIEWS }), null);
  assert.equal(audienceRejectReason({ channelSubs: 50000, views: 10000 }), null);
  assert.equal(audienceRejectReason({ channelSubs: MIN_CHANNEL_SUBS - 1, views: 500000 }), 'subs');
  assert.equal(audienceRejectReason({ channelSubs: null, views: 500000 }), 'subs');
  assert.equal(audienceRejectReason({ channelSubs: MAX_CHANNEL_SUBS + 1, views: 500000 }), 'bigSubs');
  assert.equal(audienceRejectReason({ channelSubs: 956000, views: 500000 }), 'bigSubs');
  assert.equal(audienceRejectReason({ channelSubs: 50000, views: 9999 }), 'views');
  assert.equal(audienceRejectReason({ channelSubs: 50000, views: MIN_VIDEO_VIEWS - 1 }), 'views');
  assert.equal(audienceRejectReason({ channelSubs: MAX_CHANNEL_SUBS + 1, views: MIN_VIDEO_VIEWS - 1 }), 'bigSubs');
});

test('serializeData gera JS válido que reavalia para os mesmos dados', () => {
  const data = {
    meta: { generatedAt: '2026-12-31T09:00:00.000Z', quotaUsed: 10, totals: { videos: 1, outliers3x: 0, channels: 1, niches: 1 } },
    niches: [{ id: 'history', name: 'História', description: 'd' }],
    videos: [{ id: 'a', title: 'T', outlier: 2.5 }],
  };
  const code = serializeData(data);
  assert.ok(code.startsWith('window.RADAR_DATA = '));
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox);
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.window.RADAR_DATA)), data);
  const vazio = serializeData({ ...data, videos: [] });
  assert.match(vazio, /"videos":\[\]/);
});
