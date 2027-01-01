import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {
  parseISODuration, median, isShortDuration, ageInDays, viewsPerDay,
  outlierScore, computeBaseline, selectFeed, serializeData,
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

test('computeBaseline: com menos de 3 elegíveis retorna null', () => {
  const uploads = [
    { id: 'u1', views: 100, durationSeconds: 600, publishedAt: iso(4) },
    { id: 'u2', views: 200, durationSeconds: 600, publishedAt: iso(3) },
  ];
  assert.equal(computeBaseline(uploads, { id: 'c1', isShort: false }, NOW), null);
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

test('selectFeed: janela de 30 dias, outlier ≥ 2, dedupe, ordenação e não muta a entrada', () => {
  const videos = [
    { id: 'velho', publishedAt: iso(31), outlier: 50, vpd: 1, views: 1, niches: ['history'], niche: 'history' },
    { id: 'semOutlier', publishedAt: iso(2), outlier: null, vpd: 1, views: 1, niches: ['history'], niche: 'history' },
    { id: 'quase', publishedAt: iso(2), outlier: 1.99, vpd: 1, views: 1, niches: ['history'], niche: 'history' },
    { id: 'ok', publishedAt: iso(5), outlier: 2, vpd: 10, views: 100, niches: ['history'], niche: 'history' },
    { id: 'top', publishedAt: iso(3), outlier: 20, vpd: 5, views: 900, niches: ['space'], niche: 'space' },
    { id: 'top', publishedAt: iso(3), outlier: 20, vpd: 5, views: 900, niches: ['history'], niche: 'history' },
  ];
  const copia = structuredClone(videos);
  const feed = selectFeed(videos, NOW);
  assert.deepEqual(feed.map((v) => v.id), ['top', 'ok']);
  assert.deepEqual([...feed[0].niches].sort(), ['history', 'space']);
  assert.deepEqual(videos, copia);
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
