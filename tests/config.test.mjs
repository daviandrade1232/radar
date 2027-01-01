import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ler = (nome) => JSON.parse(readFileSync(new URL(`../pipeline/${nome}`, import.meta.url), 'utf8'));

test('niches.json tem só animação ativa (2D e 3D), buscas de canal e termos bloqueados válidos', () => {
  const { niches, blockedTitleTerms } = ler('niches.json');
  assert.equal(niches.length, 1);
  assert.equal(niches[0].id, 'animation');
  assert.ok(Array.isArray(blockedTitleTerms) && blockedTitleTerms.length > 0);
  assert.ok(blockedTitleTerms.every((term) => typeof term === 'string' && term.trim() !== ''));
  const blocked = new Set(blockedTitleTerms.map((term) => term.toLowerCase()));
  for (const term of [
    'how to make', 'how i make', 'tutorial', 'claude', 'antigravity', 'make viral',
    'masha and the bear', 'shinchan', 'doraemon', 'gilla', 'telugu',
    'audiobook', 'read aloud', 'ai slop', 'brainrot', 'bluey', 'stories for kids', 'demonetized', 'birbal',
  ]) {
    assert.ok(blocked.has(term), `termo bloqueado ausente: ${term}`);
  }
  for (const n of niches) {
    assert.ok(n.id && n.name && n.description);
    assert.ok(Array.isArray(n.longQueries) && n.longQueries.length >= 10);
    assert.ok(Array.isArray(n.mediumQueries) && n.mediumQueries.length >= 6);
    assert.ok(Array.isArray(n.shortQueries) && n.shortQueries.length >= 1);
    assert.ok(Array.isArray(n.channelQueries) && n.channelQueries.length >= 6);
    for (const list of [n.longQueries, n.mediumQueries, n.shortQueries, n.channelQueries]) {
      assert.ok(list.every((q) => typeof q === 'string' && q.trim() !== ''));
    }
    const videoQueries = [...n.longQueries, ...n.mediumQueries, ...n.shortQueries];
    assert.equal(new Set(videoQueries).size, videoQueries.length, 'buscas de vídeo duplicadas');
    const queries = [...videoQueries, ...n.channelQueries].join(' ').toLowerCase();
    assert.match(queries, /2d/);
    assert.match(queries, /3d/);
    // Foco em longas/médios estilo TOI: mais buscas narrativas do que Shorts.
    assert.ok(n.longQueries.length + n.mediumQueries.length > n.shortQueries.length * 2);
  }
  // Orçamento: cada busca (vídeo ou canal) custa 100 unidades; teto de 50 buscas = 5.000 unidades.
  const searches = niches.reduce(
    (sum, n) => sum + n.longQueries.length + n.mediumQueries.length + n.shortQueries.length + n.channelQueries.length,
    0,
  );
  assert.ok(searches <= 50, `buscas demais para o orçamento: ${searches}`);
  assert.ok(searches * 100 <= 5000, `custo de busca alto demais: ${searches}`);
});

test('seeds.json é uma lista de {id, niche} válidos', () => {
  const seeds = ler('seeds.json');
  const { niches } = ler('niches.json');
  const ids = new Set(niches.map((n) => n.id));
  assert.ok(Array.isArray(seeds));
  for (const s of seeds) {
    assert.match(s.id, /^UC[\w-]{10,}$/);
    assert.ok(ids.has(s.niche));
  }
});
