# Expansão do feed de Animação 2D & 3D — plano

> **For agentic workers:** Steps use checkbox (`- [ ]`). Execute inline (executing-plans) with TDD.

**Goal:** Sair de 32 vídeos para um feed maior e mais limpo de animação 2D/3D narrativa de canais pequenos, priorizando longas estilo TOI.

**Architecture:** Ampliar a configuração de buscas (30 de vídeo + 8 de canal), adicionar descoberta de canais pequenos via `search.list type=channel` reutilizando o fluxo de uploads/sementes do orquestrador, baixar pisos de views (10 mil) e baseline (2 uploads) e reforçar bloqueios de ruído.

**Tech Stack:** Node.js 22+ (ESM, `node:test`), JavaScript estático, GitHub Actions + Pages, YouTube Data API v3.

**Spec:** `docs/superpowers/specs/2027-01-01-animacao-expansao-design.md`

## Global Constraints

- Só o nicho `animation`; inscritos entre 5.000 e 100.000; outlier mínimo 2×; janela de 30 dias; Shorts ≤ 180 s.
- Cota: trava de 9.500/dia; `search.list` = 100 unidades; total de buscas ≤ 50 (5.000 unidades) verificado em teste.
- Schema do dataset intacto (15 campos por vídeo; `meta = {generatedAt, quotaUsed, totals}`); sem build/dependências; site funciona em `file://`.
- `partial: true` não sobrescreve o dataset e sai com código 1.
- Textos do site em pt-BR; visual AMOLED/dourado/ectoplasma inalterado.

## Review Focus

- Canal descoberto com inscritos fora da faixa não deve ter uploads buscados (economia de cota).
- Quota estourando durante as buscas de canal deve marcar `partial: true` e não gerar dataset.
- Título em telugu romanizado ("Oka Bench Tho Bus Tayaru Chesthe?") deve ser barrado como hinglish.
- Vídeo com exatamente 10.000 views e canal com exatamente 100.000 inscritos devem passar; 9.999 e 100.001 não.
- Baseline com exatamente 2 uploads elegíveis deve calcular mediana; com 1 deve ser null.

## Tasks

### Task 1: Pisos e marcadores em `pipeline/core.mjs`

**Files:** Modify `pipeline/core.mjs`; Test `tests/pipeline-core.test.mjs`.

- [ ] Escrever testes falhando: `MAX_CHANNEL_SUBS=100000`, `MIN_VIDEO_VIEWS=10000`, `audienceRejectReason` com 9999/10000; `computeBaseline` com 2 elegíveis retorna mediana e com 1 retorna null; `isLikelyHinglish('Oka Bench Tho Bus Tayaru Chesthe?')` true e frase em inglês false.
- [ ] Rodar `node --test tests/pipeline-core.test.mjs` e ver falhar.
- [ ] Alterar `BASELINE_MIN_VIDEOS = 2`, `MIN_VIDEO_VIEWS = 10000`, adicionar marcadores `'oka', 'tayaru', 'chesthe', 'chesadu', 'unnadi', 'kavali', 'vachindi', 'bana'` ao `HINGLISH_MARKERS`.
- [ ] Rodar os testes e ver passar. Commit.

### Task 2: `searchChannels` em `pipeline/youtube.mjs`

**Files:** Modify `pipeline/youtube.mjs`; Test `tests/youtube.test.mjs`.

- [ ] Escrever teste falhando: `searchChannels({ query: 'animated history' })` chama `/search` com `type=channel`, `q`, `part=snippet`, `maxResults=50`, `regionCode=US`, `relevanceLanguage=en`, `key=K`, sem `publishedAfter`/`videoDuration`; devolve ids de `id.channelId` (e ignora item sem id); custa 100.
- [ ] Rodar `node --test tests/youtube.test.mjs` e ver falhar.
- [ ] Implementar `searchChannels({ query })` no cliente retornando `item?.id?.channelId ?? item?.snippet?.channelId`.
- [ ] Rodar os testes e ver passar. Commit.

### Task 3: Descoberta de canais em `pipeline/fetch.mjs`

**Files:** Modify `pipeline/fetch.mjs`; Test `tests/fetch.test.mjs`.

- [ ] Atualizar fixture de `fetch.test.mjs`: `fakeFetch` aceita `channelSearchResults` e responde `type=channel` com `{ id: { channelId } }`; `lowViews` passa a 9999; adicionar teste de descoberta de canal (1 busca de canal + 2 canais descobertos: um de 15 mil inscritos com 3 uploads e outro de 500 mil; só o pequeno tem uploads buscados; c1 recente com 300 mil views e 2 uploads antigos de 10 mil/20 mil vira outlier 20; cota 103; sem playlist do grande) e teste de orçamento estourando na busca de canal (`partial: true`).
- [ ] Rodar `node --test tests/fetch.test.mjs` e ver falhar.
- [ ] No `fetch.mjs`, após as buscas de vídeo dentro do mesmo `try`, percorrer `niche.channelQueries` chamando `client.searchChannels({ query })` e guardar `channelId -> Set(nicheId)` em `discoveredNiches`; incluir esses canais em `channelIds` e mesclar seus nichos no mapa de nichos vinculados (junto com `seeds`), reutilizando o bloco que transforma uploads recentes em candidatos.
- [ ] Também considerar `ineligibleChannel` quando o título do canal já reprova em `contentRejectReason` (evita buscar uploads de canal bloqueado/não latino/estrangeiro).
- [ ] Rodar os testes e ver passar. Commit.

### Task 4: Catálogo, bloqueios, docs e rodapé

**Files:** Modify `pipeline/niches.json`, `tests/config.test.mjs`, `README.md`, `index.html`.

- [ ] Atualizar `tests/config.test.mjs` para exigir 1 nicho `animation`, longQueries ≥ 10, mediumQueries ≥ 6, shortQueries ≥ 1, channelQueries ≥ 6, buscas totais (vídeo + canal) ≤ 50 e ≤ 5.000 unidades de busca, termos bloqueados de ruído (`how to make`, `claude`, `masha and the bear`, `shinchan`, `giga` não; `gilla`) presentes.
- [ ] Rodar `node --test tests/config.test.mjs` e ver falhar.
- [ ] Atualizar `pipeline/niches.json` com as 14 buscas longas, 10 médias, 5 curtas (Shorts com menos peso), 8 buscas de canal e `blockedTitleTerms` de ruído (tutoriais/IA, franquias infantis, gilla, idiomas sul-asiáticos já existentes).
- [ ] Atualizar `README.md` (critérios: 10 mil+ views, baseline 2 uploads; orçamento 29 buscas de vídeo + 8 de canal = 3.700 unidades; `channelQueries`; bloqueios) e o rodapé de `index.html` ("vídeos com 10 mil+ views").
- [ ] Rodar `node --test tests` completo, `node --check` nos JS, e ver passar. Commit.

### Task 5: Rodar pipeline, publicar e verificar

- [ ] Push na `main`; disparar `gh workflow run daily.yml --repo daviandrade1232/radar --ref main`; aguardar sucesso.
- [ ] Conferir log (filtros, total de vídeos/canais, cota), dataset (só `animation`, inscritos 5k–100k, outliers ≥2, sem ruído conhecido, mix de longos/shorts) e builds do Pages (se falhar com duração 0, `POST /pages/builds`).
- [ ] Verificar site publicado no Edge (desktop/mobile/reduced-motion, 1 nicho, cards/contagens, filtros, sem erros) e comparar arquivos locais/publicados.
