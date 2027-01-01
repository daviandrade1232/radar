import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ler = (nome) => JSON.parse(readFileSync(new URL(`../pipeline/${nome}`, import.meta.url), 'utf8'));

test('niches.json tem só animação ativa (2D e 3D) e termos bloqueados válidos', () => {
  const { niches, blockedTitleTerms } = ler('niches.json');
  assert.equal(niches.length, 1);
  assert.equal(niches[0].id, 'animation');
  assert.ok(Array.isArray(blockedTitleTerms) && blockedTitleTerms.length > 0);
  assert.ok(blockedTitleTerms.every((term) => typeof term === 'string' && term.trim() !== ''));
  for (const n of niches) {
    assert.ok(n.id && n.name && n.description);
    assert.ok(Array.isArray(n.longQueries) && n.longQueries.length >= 2);
    assert.ok(Array.isArray(n.mediumQueries) && n.mediumQueries.length >= 1);
    assert.ok(Array.isArray(n.shortQueries) && n.shortQueries.length >= 1);
    const queries = [...n.longQueries, ...n.mediumQueries, ...n.shortQueries].join(' ').toLowerCase();
    assert.match(queries, /2d/);
    assert.match(queries, /3d/);
  }
  // Orçamento: cada busca custa 100 unidades; o teto de 60 buscas por execução segue valendo.
  const searches = niches.reduce(
    (sum, n) => sum + n.longQueries.length + n.mediumQueries.length + n.shortQueries.length,
    0,
  );
  assert.ok(searches * 100 <= 6000, `buscas demais para o orçamento diário: ${searches}`);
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
