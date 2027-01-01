import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ler = (nome) => JSON.parse(readFileSync(new URL(`../pipeline/${nome}`, import.meta.url), 'utf8'));

test('niches.json tem nichos válidos e cobre animação', () => {
  const { niches, blockedTitleTerms } = ler('niches.json');
  assert.equal(niches.length, 13);
  assert.equal(new Set(niches.map((n) => n.id)).size, 13);
  assert.ok(niches.some((n) => n.id === 'animation'));
  assert.ok(Array.isArray(blockedTitleTerms) && blockedTitleTerms.length > 0);
  assert.ok(blockedTitleTerms.every((term) => typeof term === 'string' && term.trim() !== ''));
  for (const n of niches) {
    assert.ok(n.id && n.name && n.description);
    assert.ok(Array.isArray(n.longQueries) && n.longQueries.length >= 2);
    assert.ok(Array.isArray(n.mediumQueries) && n.mediumQueries.length >= 1);
    assert.ok(Array.isArray(n.shortQueries) && n.shortQueries.length >= 1);
  }
  // Orçamento: cada nicho gasta 4 buscas (2 longas + 1 média + 1 curta) = 400 unidades.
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
