# Radar — design do MVP

**Painel pessoal e automatizado de vídeos em alta no nicho dark/faceless gringo**

Data: 2026-12-31
Status: rascunho para revisão

---

## 1. Contexto e intenção

O dono do projeto quer começar um **canal dark** no YouTube (sem mostrar o rosto nem usar a própria voz) com a estratégia de adaptar para o Brasil formatos e temas que já estão funcionando no mercado gringo (principalmente EUA / conteúdo em inglês). Hoje não existe um jeito automático de descobrir o que está viralizando lá fora — fazer isso à mão no YouTube é lento e puxado para canais grandes, que sempre têm views.

Este projeto é o **Radar**: um site pessoal, atualizado sozinho todo dia, que coleta vídeos recentes do nicho faceless/dark em inglês, mede o quanto cada vídeo "furou a curva" em relação ao próprio canal e apresenta um feed navegável por nicho — para o dono escolher, em minutos, o que recriar em português.

O projeto nasce como **ferramenta pessoal de descoberta de nichos virais**, mas a arquitetura e a identidade visual devem permitir, no futuro, virar um site mais geral para criadores de conteúdo (novos módulos, novas páginas, outros dados). Nada disso faz parte do escopo agora.

## 2. Objetivos do MVP

1. **Coleta automática diária** (YouTube Data API v3) de vídeos em inglês dos nichos faceless/dark do mercado dos EUA.
2. **Sinais calculados** para cada vídeo: *outlier score* (views ÷ baseline do canal), views/dia, formato (longo ou Short), nicho, idade do vídeo.
3. **Site estático em pt-BR**, dark, minimalista e profissional, com três visões:
   - **Radar** — feed de vídeos em alta com filtros (nicho, formato, período, outlier mínimo, tamanho do canal), busca, ordenação, salvar e ocultar vídeos, link para abrir no YouTube.
   - **Nichos** — panorama de cada nicho para achar nichos virais (quantos outliers, melhor vídeo, etc.).
   - **Salvos** — lista dos vídeos salvos no navegador (e opção de restaurar ocultos).
4. **Atualização diária sem intervenção manual** (GitHub Actions) + disparo manual quando quiser.
5. **Custo de infraestrutura zero** — API oficial gratuita + GitHub Actions + GitHub Pages.

## 3. Não-objetivos (agora)

- Login, contas, multiusuário, banco de dados em servidor.
- Buscar em português ou em outros mercados além de inglês/EUA (configurável depois).
- Geração de roteiro com IA, alertas por e-mail/Telegram, extensão de navegador, app mobile.
- Curva histórica de crescimento dia a dia (fase 2; o MVP usa um retrato diário).
- Estimativa de RPM/monetização.
- Curadoria pública ou abrir o site como produto para terceiros.
- Detecção automática de "é faceless?" por thumbnail (o MVP parte de nichos/queries e canais semente de formato faceless; classificação fina fica para depois).

## 4. Anti-objetivos (o que faria o projeto falhar)

- Feed lotado de vídeos de canais gigantes com outlier baixo — o valor está no vídeo que performa **muito acima do normal do próprio canal**.
- Depender de scraping pago ou base de terceiros: a decisão foi **custo zero**.
- Interface com cara de template genérica / painel corporativo cinzento: o pedido é dark, minimalista, profissional e com animações básicas bem feitas.
- Complexidade de stack/build que impeça o dono de manter depois.
- Qualquer segredo (chave de API) exposto no repositório ou no site.

## 5. Restrições e premissas

- **Fonte de dados:** YouTube Data API v3 (oficial). Chave em `YT_API_KEY` (secret no GitHub Actions; nunca no código).
- **Cota padrão:** 10.000 unidades/dia. Custos conhecidos: `search.list` = 100 unidades/chamada; `videos.list`, `channels.list`, `playlistItems.list` = 1 unidade/chamada (até 50 ids por chamada).
- **Mercado-alvo:** EUA / inglês (`regionCode=US`, `relevanceLanguage=en`).
- **Repositório:** GitHub público `radar` na conta `daviandrade1232` (gh CLI já autenticado na máquina), branch `main`, site publicado no GitHub Pages a partir da raiz do branch. (Se o dono preferir repo privado, a alternativa gratuita é Cloudflare Pages; o resto do design não muda.)
- **Pipeline:** Node.js (fetch nativo, sem dependências). Node 26 na máquina local; Actions usa Node 22 LTS.
- **Site:** HTML + CSS + JavaScript puro (scripts clássicos, **sem `type="module"`**), **sem framework e sem build**. Funciona também abrindo `index.html` direto via `file://` (dados em JS, não em JSON via fetch; módulos ES são bloqueados pelo navegador em `file://`).
- **Navegadores:** versões atuais de Chrome, Edge, Firefox e Safari; responsivo (desktop e celular).
- **Idioma da interface:** pt-BR (títulos dos vídeos permanecem em inglês).

## 6. Abordagens consideradas

| # | Abordagem | Prós | Contras | Decisão |
|---|---|---|---|---|
| A | **YouTube Data API oficial + GitHub Actions diário + site estático no GitHub Pages** | Grátis, estável, oficial, simples de manter | Descoberta limitada ao orçamento de buscas diárias (~30 buscas/dia) | **Escolhida** |
| B | Scraper pago (ex.: Apify) | Descoberta mais ampla e automática, sem depender de cota | Custo mensal, mais peças móveis, área cinzenta de ToS | Rejeitada para o MVP (pode entrar depois como reforço de descoberta) |
| C | Assinar base pronta (NexLev, ViewSonar, etc.) e montar só a interface | Dados ricos e imediatos | Custo recorrente, dependência de terceiro | Rejeitada |

**Por que A:** o dono escolheu custo zero e controle próprio. Com 30 buscas/dia + rastreamento de canais, a cota gratuita cobre com folga o volume necessário para um radar pessoal.

## 7. Decisões já tomadas com o dono

- Caminho **A** (API oficial, custo zero).
- Uso **pessoal** por enquanto; futuro: expandir para um site geral de criadores (a arquitetura deve facilitar, sem construir isso agora).
- Foco do MVP: **achar nichos virais**.
- Visual: **cores escuras**, interface **minimalista e profissional**, com **animações básicas** que passem profissionalismo.

## 8. Como funciona

### 8.1 Visão geral

```
GitHub Actions (cron diário 09:00 UTC / 06:00 BRT + botão manual)
        │
        ▼
pipeline/fetch.mjs  ── lê pipeline/niches.json e pipeline/seeds.json
        │
        ├─ 1. Buscas por nicho (search.list)              ─┐
        ├─ 2. Estatísticas dos vídeos encontrados          │ cota diária
        ├─ 3. Info do canal + baseline (uploads recentes)  │ (trava em 9.500)
        ├─ 4. Cálculo dos sinais e filtro do feed          │
        └─ 5. Escreve data/radar-data.js                  ─┘
        │
        ▼
commit em data/radar-data.js  →  GitHub Pages atualiza  →  site lê o arquivo
```

O site é 100% estático: não há servidor nem backend. O "robô" é o workflow do GitHub Actions.

### 8.2 Configuração: nichos, queries e sementes

`pipeline/niches.json` — começa com **10 nichos** (baseados em dados de breakouts faceless de nov/dez 2026). Cada nicho tem `id`, `name` (pt-BR), `description` (1 linha, pt-BR) e queries em inglês: **2 buscas de vídeos longos (> 20 min) + 1 busca de vídeos médios (4–20 min) + 1 busca de Shorts**. O topo do arquivo tem `blockedTitleTerms`, termos que barram um vídeo pelo título/canal (revisão de 2027-01-01: `roblox`, `full movie`, `full film`, `nursery rhymes` e nomes de línguas/indústrias sul-asiáticas como `telugu`, `tamil`, `hindi`, `malayalam`, `bollywood`).

| id | Nome (pt-BR) | Exemplos de queries (long / short) |
|---|---|---|
| `true-crime` | True Crime | `true crime documentary`, `murder case documentary` / `true crime shorts` |
| `history` | História | `history documentary`, `ancient history documentary` / `history shorts` |
| `mysteries` | Mistérios & Paranormal | `unsolved mysteries documentary`, `paranormal documentary` / `mystery shorts` |
| `space` | Espaço & "E se…" | `space documentary`, `what if space` / `space shorts` |
| `science-tech` | Ciência & Tecnologia | `science documentary`, `physics explained` / `science shorts` |
| `nature` | Natureza & Biologia | `wildlife documentary`, `animal documentary` / `animal facts shorts` |
| `finance-business` | Finanças & Negócios | `finance explained`, `business documentary` / `finance shorts` |
| `motivation` | Motivação & Filosofia | `stoicism explained`, `motivation documentary` / `stoic shorts` |
| `gaming-lore` | Games & Lore | `gaming documentary`, `game lore explained` / `game lore shorts` |
| `horror-stories` | Terror & Histórias | `true scary stories`, `horror story narrated` / `horror stories shorts` |

As queries são ponto de partida e devem ser refinadas pelo builder na implementação (e ajustáveis pelo dono sem mexer no código, só no JSON).

Parâmetros das buscas: `type=video`, `maxResults=50`, janela de publicação de **30 dias** para longos e médios e **7 dias** para Shorts, `order=viewCount`, `videoDuration=long` (longos, > 20 min)/`medium` (4–20 min)/`short` (Shorts, < 4 min), `regionCode=US`, `relevanceLanguage=en`. (Ordem `viewCount` prioriza o que já tem volume; a medição contra o baseline do canal é o que separa o outlier do canal grande.) `regionCode=US` só limita disponibilidade nos EUA e `relevanceLanguage=en` é uma preferência — por isso os filtros de idioma/país da seção 8.5 são obrigatórios.

`pipeline/seeds.json` — lista opcional de **canais semente** (`{ "id": "UC...", "niche": "history" }`). Canais semente têm os uploads recentes coletados todo dia (mesmo que não apareçam nas buscas). Começa vazia ou com poucos itens; cresce com o uso. É a válvula de escape para acompanhar canais pequenos que o dono descubra.

### 8.3 Coleta (orquestração e cota)

1. **Buscas:** para cada nicho, 2 `search.list` long + 1 medium + 1 short = **40 buscas = 4.000 unidades/dia**.
2. **Vídeos encontrados:** até 50 ids por busca → `videos.list` (part `snippet,statistics,contentDetails`) em lotes de 50 → **~30 unidades** → candidatos.
3. **Canais:** para cada canal único dos candidatos (e sementes):
   - `channels.list` (part `snippet,statistics,contentDetails`) → inscritos, uploads playlist (`contentDetails.relatedPlaylists.uploads`), contagem de vídeos.
   - `playlistItems.list` na uploads playlist (até 50 itens) → ids de uploads recentes.
   - `videos.list` nesses ids (lotes de 50) → views/duração/data dos uploads recentes (a base do baseline).
   - Canais já processados no mesmo run não são buscados de novo.
   - Canais com país fora da lista de língua inglesa ou menos de 5.000 inscritos não têm uploads buscados (tudo deles será descartado — economiza cota).
4. **Travas de segurança:** o script soma uma **estimativa de unidades por chamada** (`search.list`=100, demais=1) e para de fazer chamadas antes de ultrapassar **9.500 unidades/dia**. Se a API devolver erro de cota (`quotaExceeded`), o run termina de forma limpa com log claro. O total usado vai para o `meta` e para o log/summary do Actions.
5. **Sementes:** até 100 canais semente/dia (+ uploads desde os últimos 30 dias) — cabe no orçamento restante.

Estimativa do run completo: **~5.500–6.500 unidades/dia**, dentro da cota padrão de 10.000. O builder deve manter o script medindo e logando o uso.

### 8.4 Sinais calculados

Para cada vídeo candidato:

- **Baseline do canal** (`baseline`): mediana de views dos **últimos até 15** uploads do canal **do mesmo formato** do vídeo candidato (longos com duração > 180s; Shorts com duração ≤ 180s), com **≥ 48 h de vida** (para não usar vídeo recém-postado sem views ainda) e **excluindo o próprio vídeo candidato**. Mediana (não média) para não distorcer com um outlier antigo. Sem pelo menos **3 vídeos** elegíveis → `baseline = null`.
- **Outlier score** = `round(views ÷ baseline, 2)`. Sem baseline → `outlier = null` (vídeo não entra no feed).
- **Views/dia (`vpd`)** = `round(views ÷ max(1, dias desde a publicação))`.
- **Formato:** `isShort = duração ≤ 180s` (duração vem de `contentDetails.duration`, ISO 8601).
- **Nicho:** cada busca pertence a um nicho; o vídeo guarda todos os nichos cujas buscas o retornaram (`niches[]`), e `niche` = o primeiro encontrado. Vídeos de canal semente recebem o nicho da semente (somado aos das buscas). Um vídeo pode ter mais de um nicho.

### 8.5 Regras do dataset público

- Entram em `data/radar-data.js` os vídeos **publicados nos últimos 30 dias** com **`outlier ≥ 2`**.
- **Filtros de entrada (revisão de 2027-01-01 — "gringa" de verdade):** o feed é só de conteúdo em inglês e de canais com tração mínima. Ficam fora:
  - título ou canal com letras fora do alfabeto latino (hindi, árabe, cirílico etc.);
  - título ou canal com termos bloqueados (`blockedTitleTerms` de `niches.json`);
  - vídeo cujo `defaultAudioLanguage`/`defaultLanguage` declarado não comece com `en`;
  - título ou nome do canal em Hinglish ou outras línguas sul-asiáticas romanizadas (marcadores como `hai`, `nahi`, `kya`, `wala`, `kaise`, `hindi`, `yedi`, `irundhu`, `eppadi`…) ou em outro idioma latino (espanhol/português/italiano/francês/alemão — 2+ marcadores distintos);
  - canal com `country` declarado fora da lista de países de língua inglesa (`US`, `GB`, `CA`, `AU`, `NZ`, `IE`, `ZA`, `SG`, `PH`, `NG`, `KE`, `GH`); canal sem país declarado passa;
  - canal com menos de **5.000 inscritos** (ou inscritos ocultos) ou vídeo com menos de **25.000 visualizações**.
  
  Os filtros de texto/idioma são aplicados antes de buscar canais/uploads (economiza cota); país e piso de audiência, na pontuação. O CLI loga a contagem de descartes por motivo.
- Cada run é um retrato novo (sem carregar o dia anterior): vale o que as janelas de descoberta alcançam. Longos: buscas e uploads de canais semente dos últimos **30 dias**. Shorts: buscas dos últimos **7 dias** (por isso um Short achado por busca tende a sair do feed depois de ~7 dias; Shorts de canais semente podem ficar até 30 dias). O filtro de período da interface é **7 · 15 · 30 dias**.
- Deduplicados por `id`; teto de segurança de **1.000 vídeos** (os maiores outliers), para manter o arquivo leve.
- Feed ordenado por padrão por outlier decrescente. O filtro "outlier mínimo" da interface tem opções **1×, 2×, 3×, 5×, 10×** — observação: o dataset só contém ≥ 2×; a opção 1× é neutra (mostra tudo que está no radar).
- Vídeos sem outlier (`null`) ficam fora no MVP.
- *Fase 2 (não fazer agora):* carregar o dataset anterior e reavaliar/arrastar vídeos entre dias (histórico e curva de crescimento).

### 8.6 Arquivos de dados

Um único arquivo gerado, **JS e não JSON** (para funcionar abrindo o `index.html` direto ou em qualquer host estático, sem CORS):

`data/radar-data.js`:

```js
window.RADAR_DATA = {
  meta: {
    generatedAt: "2026-12-31T09:00:00.000Z",   // ISO UTC
    quotaUsed: 4820,
    totals: { videos: 412, outliers3x: 57, channels: 236, niches: 10 }
  },
  niches: [
    { id: "true-crime", name: "True Crime", description: "Crimes reais, casos sem solução e investigações." }
    // ... 10 nichos
  ],
  videos: [
    {
      id: "abc123XYZ",
      title: "…",
      channelId: "UC…",
      channelTitle: "…",
      channelSubs: 12400,
      niche: "history",
      niches: ["history"],
      publishedAt: "2026-12-20T14:00:00.000Z",
      durationSeconds: 1320,
      isShort: false,
      views: 512000,
      likes: 18200,
      comments: 940,
      outlier: 11.4,
      vpd: 46800
    }
  ]
};
```

- O arquivo é escrito **compacto** (sem espaços), com quebra de linha entre objetos para diffs legíveis no git.
- `meta.totals` é calculado no pipeline; contagens por nicho o front calcula.
- O site **não** deve quebrar se `likes`/`comments` vierem ocultos (`null`).

### 8.7 Automação (GitHub Actions)

`.github/workflows/daily.yml` — esboço de referência:

```yaml
name: Atualizar radar
on:
  schedule:
    - cron: "0 9 * * *"        # 06:00 no horário de Brasília
  workflow_dispatch: {}        # botão "Run workflow" no GitHub
permissions:
  contents: write
concurrency:
  group: radar-data
  cancel-in-progress: false
jobs:
  update:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: node pipeline/fetch.mjs
        env:
          YT_API_KEY: ${{ secrets.YT_API_KEY }}
      - run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add data/radar-data.js
          git diff --cached --quiet || git commit -m "data: atualização diária"
          git push
```

- `pipeline/fetch.mjs` também deve rodar localmente (`$env:YT_API_KEY="..."`; `node pipeline/fetch.mjs`) e aceitar `--dry-run` (não escreve arquivo) se o builder achar útil.
- Em falha (chave inválida, cota, erro de rede), o job falha com mensagem clara no log; o GitHub avisa o dono do repositório.
- Opcional recomendado: resumo do run no `$GITHUB_STEP_SUMMARY` (vídeos no feed, outliers ≥ 3×, canais, unidades usadas).

## 9. Interface (site)

### 9.1 Estrutura e rotas

Spa estática de uma página, com navegação por hash (funciona em GitHub Pages e em `file://`):

- `#/radar` (padrão) — feed principal
- `#/nichos` — panorama dos nichos
- `#/salvos` — salvos e ocultos

**Cabeçalho fixo (sticky) e enxuto:** marca "Radar" à esquerda; abas "Radar", "Nichos", "Salvos" (com contador de salvos) no centro/esquerda; à direita, o status "Atualizado em 31 dez, 06:00" (do `meta.generatedAt`, formatado em pt-BR; se `generatedAt` tiver mais de 36 h, mostrar aviso discreto "desatualizado"). Em telas pequenas, as abas viram uma barra inferior ou ficam em uma segunda linha — decisão do builder.

### 9.2 Aba Radar (feed)

Ordem vertical:

1. **Faixa de estatísticas** (4 números, compactos): vídeos no radar · outliers ≥ 3× · canais · nichos ativos.
2. **Chips de nicho** (rolagem horizontal no celular): "Todos" + 10 nichos, cada um com a contagem de vídeos no radar. Seleção única ou múltipla? **Múltipla** (toggle); "Todos" limpa. Estado ativo bem visível.
3. **Barra de filtros** (responsiva; no celular, viram uma linha de selects ou um botão "Filtros" que abre um painel):
   - Busca por texto (título ou canal)
   - Formato: Todos · Longos · Shorts
   - Período: 7 · 15 · 30 dias
   - Outlier mínimo: 1× · 2× · 3× · 5× · 10×
   - Tamanho do canal: Qualquer · até 10 mil · até 50 mil · até 100 mil · até 250 mil inscritos
   - Ordenar por: Maior outlier · Mais views/dia · Mais views · Mais recentes
   - Botão "Limpar filtros" quando houver filtro ativo
4. **Grid de cards de vídeo** — 1 coluna no celular, 2 em tablet, 3–4 no desktop. Render inicial de **48 cards** + botão "Carregar mais"; imagens com `loading="lazy"`.
5. **Rodapé discreto:** "Dados públicos do YouTube Data API v3 · Radar pessoal".

**Card de vídeo** (hierarquia pensada para bater o olho e decidir):

- Thumbnail 16:9 (com fallback de imagem e placeholder escuro se falhar);
- **Badge de outlier** sobre a thumbnail (ex.: `12×`), com intensidade/realce crescente conforme o score (ex.: 2–4× neutro, 5–9× destaque, ≥10× "explosivo");
- Duração sobre a thumbnail (ex.: `21:58`) e um selo pequeno `SHORT` quando for Short;
- Título em até 2 linhas (corta com reticências);
- Canal + inscritos formatados (ex.: `1,2 mi inscritos`);
- Métricas em linha: views · views/dia · "há X dias";
- Tag do nicho (primário; se houver mais de um, indicar "+1");
- Ações: **Abrir no YouTube** (nova aba, `rel="noopener"`), **Salvar** (bookmark, alterna estado ativo), **Ocultar** (remove do Radar).
- Interação: clicar na thumbnail ou no título abre o vídeo no YouTube.

### 9.3 Aba Nichos

Grade de cards (um por nicho) com:

- Nome, descrição curta, nº de vídeos no radar e nº de outliers ≥ 3×;
- **Melhor outlier** do nicho: mini thumbnail + título truncado + score (ex.: `18×`);
- Ação "Ver no Radar" → vai para `#/radar` com o filtro de nicho aplicado.

Ordenação padrão: por nº de outliers ≥ 3× (dá o panorama de "onde está acontecendo"). Nichos sem vídeos aparecem no fim com estado "sem dados hoje".

### 9.4 Salvar e ocultar

- **Salvos:** `localStorage["radar:saved"]` = array de ids. Aba "Salvos" lista os cards salvos (mesmo componente de card, com "Remover"). Estado vazio com frase orientando ("Salve vídeos no Radar para estudar depois").
- **Ocultos:** `localStorage["radar:hidden"]` = array de ids. Ocultos não aparecem no Radar nem nas contagens/estatísticas. Na aba Salvos (ou no rodapé), link "Restaurar ocultos (N)" que limpa a lista.
- **"Ver como salvo"**: se o vídeo salvo sair do dataset diário (passou de 30 dias ou caiu o outlier), o card continua aparecendo na aba Salvos com os dados do momento em que foi salvo (guardar o objeto do vídeo em `localStorage["radar:saved-items"]`) e um aviso "fora do radar atual". (Decisão do builder implementar já ou simplificar; se simplificar, apenas remover o que sumiu.)

### 9.5 Direção visual e movimento

**Direção (o que o usuário deve sentir):** escuro de verdade, calmo, "mesa de operação de madrugada" — quase-preto com superfícies em camadas, tipografia limpa, muito espaço em branco (escuro), bordas finas de 1px, nenhum gradiente chamativo. **Uma cor de sinal** (accent) para o que importa: outlier/calor, estado ativo e ações primárias. O vermelho/cores vivas ficam restritos ao badge de outlier.

- **Paleta (ponto de partida, tokens finais na implementação):** fundo `#0A0B0D`; superfícies `#111317` / `#16191E`; bordas `#23272E`; texto principal `#F2F4F7`; secundário `#9BA3AF`; accent único (sugestão: verde-lima ou âmbar "sinal" — o builder decide e registra em `DESIGN.md`). Contraste mínimo AA (4.5:1) para texto.
- **Tipografia:** sans geométrica/neutra (ex.: Inter, Geist ou similar, self-host ou fallback de sistema); números de métricas com `font-variant-numeric: tabular-nums`.
- **Ícones:** conjunto leve em SVG inline (sem dependência externa).
- **Movimento (básico, sutil, com propósito):**
  - Entrada dos cards do feed: fade + subida curta (~8–12px), escalonada a cada ~40 ms, só na primeira renderização; duração total curta (≤ 250 ms por card).
  - Hover em card (só em `(hover: hover) and (pointer: fine)`): elevação de 2px, borda acende de leve, thumbnail com `scale(1.03)`, 180–220 ms `ease-out`.
  - Abas e chips: indicador ativo com transição de `transform`/cor (150–200 ms); troca de conteúdo com fade curto.
  - Botões: feedback de pressão `scale(0.97)` em ~160 ms.
  - Skeleton de carregamento (shimmer leve) enquanto os dados carregam.
  - **`prefers-reduced-motion: reduce`**: sem deslocamento nem stagger; só fades curtos ou corte seco.
  - Nada de animação em loop decorativa, parallax, partículas ou "count-up" nos números.
- **Estados:** carregando (skeleton), vazio (filtros sem resultado → botão limpar filtros), erro (dados indisponíveis → mensagem com orientação), tudo em pt-BR.
- **Acessibilidade:** navegação por teclado com foco visível, `aria-pressed`/`aria-current` nos toggles e abas, contraste AA, área de clique ≥ 44px no mobile.

### 9.6 Responsividade

- Mobile (`< 640px`): 1 coluna de cards; filtros condensados (linha horizontal rolável ou botão que abre um painel); chips de nicho roláveis; cabeçalho em duas linhas se precisar.
- `≥ 640px`: 2 colunas; `≥ 1024px`: 3; `≥ 1400px`: 4.

## 10. Repositório e hospedagem

```
radar/
├─ index.html
├─ styles.css
├─ app.js                    # UI (script clássico, sem módulos/build)
├─ data/radar-data.js        # GERADO pelo pipeline — não editar à mão
├─ pipeline/
│  ├─ fetch.mjs              # coleta + cálculo + escrita
│  ├─ niches.json            # nichos, descrições e queries
│  └─ seeds.json             # canais semente (pode começar vazio)
├─ .github/workflows/daily.yml
├─ docs/superpowers/specs/2026-12-31-radar-design.md
├─ DESIGN.md                 # identidade visual (tokens) — gerado na implementação
└─ README.md                 # visão geral, como rodar, como publicar, como adicionar nicho/canal
```

- **GitHub Pages:** branch `main`, pasta raiz `/`.
- **README** com: o que é, como rodar local (`node pipeline/fetch.mjs`), como gerar a chave da API, como configurar o secret, como disparar o workflow manualmente, como editar `niches.json`/`seeds.json`.
- **Fora do git:** nunca commitar a chave.

## 11. Setup manual (uma vez, feito pelo dono)

1. Criar um projeto no Google Cloud Console → ativar **YouTube Data API v3** → criar uma **API key**.
2. Criar o repositório público `radar` na conta GitHub `daviandrade1232` e fazer o push do código (o agente pode fazer via `gh`, com o dono confirmando).
3. Adicionar o secret do repositório: `YT_API_KEY`.
4. Ativar **GitHub Pages** em Settings → Pages → Deploy from branch: `main`, `/ (root)`.
5. Rodar o workflow manualmente (Actions → "Atualizar radar" → Run workflow) e conferir o site.

Para testes locais do pipeline, a chave vai em variável de ambiente (`YT_API_KEY`) — nunca em arquivo commitado.

## 12. Critérios de pronto e verificação

**Pipeline**
- `node pipeline/fetch.mjs` com chave local gera `data/radar-data.js` válido com ≥ 50 vídeos vindos de pelo menos 8 dos 10 nichos; todos com `outlier ≥ 2`, `publishedAt` ≤ 30 dias, `niche` válido.
- Unidades estimadas ≤ 9.500; erro de cota/credencial tratado com mensagem clara e exit code ≠ 0.
- Funções de cálculo (mediana, baseline, outlier, vpd, isShort) testadas com casos conhecidos.
- Workflow disparado manualmente commita `data/radar-data.js` e o Pages publica.

**Site (verificado em navegador real, desktop e mobile)**
- Feed carrega dados reais; filtros de nicho, formato, período, outlier, inscritos, busca e ordenação funcionam e combinam entre si.
- Salvar/ocultar persistem após recarregar; "Restaurar ocultos" funciona; aba Salvos reflete o estado.
- Aba Nichos agrupa corretamente e o "Ver no Radar" aplica o filtro.
- Sem erros no console; estados de carregando/vazio/erro; navegação por teclado; `prefers-reduced-motion` respeitado; imagens com lazy loading.
- Visual confere com a direção: dark, minimalista, profissional, animações sutis.

**Sucesso para o dono:** abrir o site, filtrar por um nicho, ordenar por outlier e sair com 3–5 vídeos candidatos a recriar no Brasil em poucos minutos.

## 13. Decisões que eu tomei (o dono pode corrigir)

- **Nome provisório "Radar"** (marca e pasta do repositório). Fácil de trocar depois.
- **10 nichos iniciais e queries** da tabela 8.2 (baseados em dados de breakouts faceless de nov–dez/2026).
- **Outlier** = views ÷ mediana dos últimos até 15 uploads do canal no mesmo formato (≥ 48 h, excluindo o candidato; mínimo 3 vídeos).
- **Entrada no dataset:** últimos 30 dias e outlier ≥ 2×; conteúdo em inglês, canal com país de língua inglesa (ou não declarado), ≥ 5.000 inscritos e vídeo ≥ 25.000 views; teto de 1.000 vídeos. Shorts achados por busca só aparecem enquanto a janela de 7 dias os alcança (sem carry-forward entre dias no MVP). *(Filtros de idioma/audiência adicionados na revisão de 2027-01-01.)*
- **Shorts** = duração ≤ 180 s.
- **Stack:** vanilla HTML/CSS/JS sem build, com **script clássico** (sem `type="module"`) para preservar o funcionamento por `file://`; dados em `data/radar-data.js` (não JSON); Node sem dependências no pipeline.
- **Hospedagem:** GitHub Pages no repo público `radar`.
- **Persistência local:** `localStorage` (`radar:saved`, `radar:hidden`).
- **Visões do site:** Radar, Nichos, Salvos (sem login).
- Datas exibidas em pt-BR; fuso de referência do cron: 09:00 UTC (06:00 BRT).

## 14. O que fica para o builder decidir

- Conjunto final de queries por nicho (pode ajustar a tabela 8.2) e eventuais seeds iniciais.
- Tokens visuais finais (cor de accent, fontes exatas, escala de espaçamento) registrados em `DESIGN.md`, seguindo a direção da seção 9.5.
- Fallback de thumbnails (sequência de URLs / placeholder) e tratamento de imagens quebradas.
- Tratamento de erros e retentativas nas chamadas da API; arredondamentos e formatação de números.
- Estratégia de render (paginação "Carregar mais"), detalhes de estado vazio/erro, nomes de chaves no `localStorage`.
- Detalhes do layout responsivo e organização dos arquivos JS.
