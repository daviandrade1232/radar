# Spectrefinder — Design System

Identidade visual do **Spectrefinder** (o projeto segue no repositório `radar`): **Estação de
Escuta**. A metáfora é uma mesa de escuta de madrugada: fundo quase-preto **quente**
(marrom-carvão), grão fino, tipografia editorial (Bricolage Grotesque) para títulos e números,
Hanken Grotesk para leitura e JetBrains Mono para dados e rótulos. Um único sinal verde-fósforo
(`--accent`) marca o que está ativo ou quente; âmbar e laranja ficam reservados para a
intensidade dos outliers.

A marca é um **escopo de radar** (disco escuro, anéis concêntricos, varredura lime e blips
laranja com halo) acompanhado do wordmark **Spectrefinder** em Bricolage 800; o mesmo desenho
aparece no favicon (`assets/favicon.svg`).

O momento visual proprietário é o **escopo do radar** no herói: um canvas com anéis, limbo
graduado, varredura em leque e blips em espiral de girassol gerados a partir dos maiores
outliers reais do dia. O restante da interface herda esse vocabulário de instrumento:
painéis com borda de 1 px, rótulos em mono caixa-alta e números tabulares.

Tema escuro único (`color-scheme: dark`), sem alternância. Tokens definidos em `styles.css`
(`:root`) e replicados aqui como fonte de verdade do projeto.

## Paleta

| Token | Valor | Uso |
| --- | --- | --- |
| `--bg` | `#0E0B08` | Fundo quente quase-preto; base dos gradientes ambientes |
| `--bg-deep` | `#080604` | Rodapé e sombras de profundidade |
| `--surface-1` | `#17120D` | Cards, console, estados, painel do escopo |
| `--surface-2` | `#201A13` | Chips inativos, inputs, thumbs, hover de superfícies |
| `--surface-3` | `#2A2218` | Hover de chips/ícones, trilho do medidor de nicho |
| `--border` | `#35291D` | Borda padrão de 1 px entre superfícies |
| `--border-strong` | `#5A4835` | Hover de cards/ícones, separadores, contorno de estados |
| `--control-border` | `#7A6349` | Borda de controles (inputs, selects, botões, ícones) com contraste ≥ 3:1 |
| `--text` | `#F4ECE0` | Texto principal (contraste alto sobre todas as superfícies) |
| `--text-muted` | `#B0A392` | Texto secundário, rótulos, metadados (≥ 4,5:1 sobre `--bg`/`--surface-1`) |
| `--text-faint` | `#958878` | Micro-rótulos e rodapé (≥ 4,5:1 sobre `--surface-1`) |
| `--accent` | `#C8F560` | Sinal único: aba/chip ativo, foco, ação primária, varredura do radar, hot stat |
| `--accent-strong` | `#D9FF7A` | Hover de `.btn-primary` |
| `--accent-ink` | `#0E0B08` | Texto e ícones sobre `--accent` e tiers |
| `--accent-soft` | `rgba(200,245,96,0.12)` | Fundo do botão de salvar ativo e brilho do spotlight |
| `--tier-strong` | `#FFB224` | Outlier ≥ 5× e < 10×; aviso de dados desatualizados (`is-stale`); blips de tier strong |
| `--tier-explosive` | `#FF6A3D` | Outlier ≥ 10×; pico de sinal e blips explosive |

Regras de cor:

- O accent é reservado para estado ativo, foco, ação primária, varredura/sinal do radar e o
  número de outliers nas estatísticas. Não é usado como preenchimento decorativo de fundo.
- Cores de tier ficam restritas a badges de outlier, pico de sinal, medidor/blips do radar e
  aviso de status desatualizado.
- Texto sobre `--accent`, `--tier-strong` ou `--tier-explosive` é sempre `--accent-ink`.
- O ambiente de fundo usa dois brilhos radiais quentes de baixa opacidade e um grão SVG
  embutido em `body::before` (fixo, sem `mix-blend-mode`), para textura sem custo de scroll.
- **Exceção documentada:** o canvas do escopo (`app.js`) repinta a paleta em literais RGB
  porque o contexto 2D não lê custom properties; qualquer mudança de token precisa ser
  espelhada nas constantes `ACCENT_RGB`/`tierRgb`/`CORE` do controlador do escopo.

## Tipografia

Três famílias via Google Fonts com `display=swap`, fallbacks locais para uso offline/`file://`:

- **Display — Bricolage Grotesque** (variável, `opsz 12..96`, `wdth 75..100`, `wght 400..800`;
  fallback `"Segoe UI", system-ui, sans-serif`): título do herói, títulos de view, números das
  estatísticas, nome da marca, títulos de nicho e de estados vazios.
- **Corpo/UI — Hanken Grotesk** (variável, `wght 400..700`; fallback `"Segoe UI", system-ui,
  sans-serif`): leitura, títulos de card, botões, campos, chips, tags.
- **Dados — JetBrains Mono** (`wght 400..600`; fallback `ui-monospace, SFMono-Regular, Menlo,
  Consolas, monospace`): rótulos de campo e estatística, contadores, métricas dos cards,
  duração, badges, `feed-count`, status de atualização e rodapé.

| Papel | Tamanho / peso | Detalhes |
| --- | --- | --- |
| Título do herói (`.hero-title`) | `clamp(2.4rem, 5.4vw, 4.5rem)` / 700 | `letter-spacing: -0.035em`, `line-height: 0.98`; trecho destacado em `--accent` |
| Título de view (`.view-head h1`, `.view > h1`) | `clamp(2.1rem, 4.2vw, 3.4rem)` / 700 | `-0.035em`, `line-height: 1.02` |
| Estatística (`.stat dd`) | `clamp(1.9rem, 3.4vw, 2.9rem)` / 700 | Bricolage, `tabular-nums`, `-0.03em`; coluna "Outliers 3×+" em `--accent` |
| Pico de sinal (`.scope-peak`) | 25 px (22 px ≤ 639 px) / 700 | Cor pelo tier do maior outlier |
| Pico do nicho (`.niche-peak strong`) | 1.55rem / 700 | Cor pelo tier |
| Título de nicho (`.niche-card h2`) | 1.42rem / 700 | `line-height: 1.12` |
| Título de estado (`.state-box h2`) | 24 px / 700 | `line-height: 1.15` |
| Título de card (`.card-title`) | 15.5 px / 600 | Hanken, `line-height: 1.36`, 2 linhas (`line-clamp`) |
| Corpo / lede | 15 px (lede `clamp(15px, 1.35vw, 17px)`) | Lede com medida ≤ 52ch; texto de estado 14 px |
| Controles | 13,5–14 px / 500–600 | Botões 13,5 px / 600; abas, chips, inputs e selects 13–14 px |
| Metadados | 10,5–13,5 px | Canal 13 px; descrição de nicho 13,5 px; título do topo de nicho 13,5 px |
| Dados e micro-rótulos | 11 px (piso funcional) | Labels em mono caixa-alta com `letter-spacing: 0.08–0.16em`; nenhum texto funcional abaixo de 11 px |
| Badges e pílulas | 11–11,5 px / 600–700 | Mono, `tabular-nums`; `SHORT` em `--accent` |

Números (estatísticas, views, outlier, inscritos, duração, contadores) usam
`font-variant-numeric: tabular-nums`. Títulos de vídeo ficam em inglês; toda a interface em
pt-BR.

## Espaçamento e forma

- Escala base de 4 px: **4 · 6 · 8 · 12 · 16 · 20 · 24 · 32 · 36 · 48 px**.
- Largura máxima: `--maxw: 1400px`, com padding lateral fluido `--pad-x: clamp(16px, 4vw, 40px)`.
- Ritmo vertical da view: padding superior `clamp(22px, 3vw, 36px)`, inferior 72 px;
  herói → stats → console → feed separados por 20–30 px.
- Raios: `--radius-card: 16px` (cards), 18 px (cards de nicho e console no mobile), 20 px
  (stats e console), 14 px (legenda do escopo e prévia), `--radius-btn: 12px` (campos), 11 px
  (ícones), `--radius-chip: 999px` (abas, chips, botões, badges, tags).

## Movimento

Tese de movimento: **um momento autoral — a varredura do radar — e feedback curto para todo
o resto**. Curvas: `--ease-out: cubic-bezier(0.16, 1, 0.3, 1)` (chegadas confiantes) e
`--ease-soft: cubic-bezier(0.23, 1, 0.32, 1)`. Nada de bounce/elastic; nada de `transition: all`.

### Momento autoral — escopo do radar (canvas)

- Anéis concêntricos, cruz/diagonais, 48 marcações de limbo, leque de varredura (22 fatias com
  alfa decrescente) e linha da varredura com leve brilho.
- Até 22 blips dos maiores outliers: ângulo áureo + raio por ordem de força (espiral de
  girassol), tamanho pela força do outlier e cor pelo tier.
- Ao carregar, a varredura dá um empurrão inicial (`BOOST_SPEED` decaindo com τ = 850 ms) e
  assenta em uma volta a cada 14 s. Ao cruzar cada blip, ele acende e dispara um anel de ping
  de 720 ms.
- O loop `requestAnimationFrame` só roda com o canvas visível (`IntersectionObserver`),
  aba visível (`visibilitychange`) e sem `prefers-reduced-motion`. Fora dessas condições o
  loop para; com movimento reduzido o escopo é desenhado uma vez, estático.

### Entradas e continuidade

| Interação | Duração / curva | Descrição |
| --- | --- | --- |
| Boot do herói (`.is-booting`) | 760–900 ms, `--ease-out`, delays 60–160 ms | Título e lede sobem com desfoque; escopo entra com leve escala/rotação; só no carregamento inicial (a classe `is-booting` sai após 1,6 s) |
| Boot das estatísticas | 700 ms, delays 240 ms + 65 ms por item | `rise-in` em cada `.stat`; valores contam de 0 até o total com `easeOutCubic` (850 ms, delay 80 ms por item) |
| Boot do console | 700 ms, delay 320 ms | `rise-in` |
| Troca de view | 460 ms, `--ease-out` | `.view` entra com opacidade + `translateY(10px)`; reinicia ao exibir a seção |
| Cascata de cards/nichos | 560 ms, stagger 45 ms (máx. 10) | `card-in`: opacidade, `translateY(16px)`, `scale(.985)`, `blur(6px)`; usado em filtros, chips, ocultar e "Carregar mais" (só os novos) |
| Varredura da marca (`.brand-sweep`) | 5,5 s, linear, infinito | Leque do ícone gira em torno do centro; pausado/estático em movimento reduzido |

### Feedback e hover (somente `hover: hover` + `pointer: fine`)

- Card: borda acende para mistura accent/border-strong, sombra deslocada e suave, thumbnail
  com `scale(1.06)` e leve saturação, botão de play circular aparece no centro, título ganha
  sublinhado accent. O card em si não se desloca; o `spotlight` (gradiente radial de 360 px)
  segue o ponteiro via `--mx`/`--my` com opacidade 300 ms.
- Card de nicho: mesma borda/sombra/spotlight; linha do topo ganha fundo `--surface-3` e
  sublinhado accent.
- Salvar: ícone preenche (`fill: currentColor`), pulso `save-pop` (360 ms) e badge Salvos com
  `count-bump` (420 ms); `#live-region` anuncia "Vídeo salvo." / "Vídeo removido dos salvos.".
- Controles: transições de 160 ms em cor/borda/fundo; pressão `scale(0.97)` (ícones 0.94);
  contagem de sinais (`feed-count`) atualiza a cada filtro; seta do botão "Carregar mais"
  flutua suavemente (`arrow-drift`, 2,4 s).

### Movimento reduzido (`prefers-reduced-motion: reduce`)

- Radar desenhado estático (sem loop); marca estática; sem pulso de salvar/badge; sem
  `arrow-drift`.
- Entradas de boot desligadas (conteúdo já visível); troca de view vira `fade-in` de 200 ms;
  `.card-enter` vira `card-fade` de 200 ms sem stagger nem desfoque.
- Hover não desloca nem escala (transform removido); transições viram opacidade/cor de 120 ms.
- Menu de select abre sem translate/scale e sem transição; chevron muda de estado sem girar
  animado.

## Componentes

- **Header** (sticky ≥ 680 px; estático no mobile): fundo translúcido com blur, marca com
  ícone de radar animado (blips laranja + varredura) + wordmark **Spectrefinder** em Bricolage
  800 + subtítulo mono "estação de escuta" (visível ≥ 1024 px), abas em pílula dentro de um
  trilho (ativa em accent), status de atualização em mono com ponto estático (âmbar + selo
  "desatualizado" se > 36 h). O status é montado em dois spans (`.updated-prefix` +
  `.updated-time`): em < 900 px vira um bloco de duas linhas à direita da marca ("Atualizado
  em" / data) e em ≤ 374 px mostra só o ponto + data; o wordmark reduz para 20 px (< 900 px)
  e 16 px (≤ 374 px) para nunca quebrar o header.
- **Hero**: título grande com trecho em accent + lede; à direita (≥ 900 px) o escopo do radar
  (320 px; 200 px no mobile) com legenda "Pico de sinal" sobreposta. Não há mais barra de
  sinal/ticker entre o header e o herói.
- **Estatísticas** (`#radar-stats`): grade 2×2 (4 colunas ≥ 1024 px) de células com borda de
  1 px compartilhada, valor em Bricolage e rótulo mono caixa-alta; "Outliers 3×+" em accent.
- **Console**: painel único (borda + raio 20 px) com chips de nicho (pílula + contador mono;
  ativa em accent) e a linha de filtros (busca com ícone, 5 selects customizados, "Limpar
  filtros" quando há filtro ativo). No mobile os chips rolam horizontalmente dentro do painel.
- **Select customizado**: cada `<select>` nativo permanece no DOM (oculto e sem tab stop) como
  fonte de valor para os handlers existentes; o JS (`enhanceSelect`) constrói ao lado um
  `.select` com gatilho `role="combobox"` (`.select-trigger`: espelha o campo de 42/44 px,
  valor em `.select-value`, chevron que gira 180° e fica accent quando aberto) e um
  `.select-menu` `role="listbox"` flutuante (`--surface-2`, borda `--border-strong`, raio
  14 px, sombra profunda, z-index 60, `width: max-content` com mínimo igual ao gatilho).
  Opções `.select-option` (36 px; 44 px no mobile) com hover/`.is-active` em `--surface-3`;
  a selecionada fica em `--accent` com peso 600 e um check em máscara SVG (`::after`). O menu
  abre para baixo ou, se não houver espaço, para cima (`.is-up`), fecha ao clicar fora, ao
  rolar a página, ao redimensionar ou com Escape. Teclado (padrão select-only combobox):
  Enter/Espaço/↓/↑ abrem (instantâneo, sem animação), ↑/↓/Home/End movem a opção ativa via
  `aria-activedescendant`, Enter/Espaço escolhem, Escape fecha sem alterar, Tab fecha, digitar
  faz typeahead por prefixo (letra repetida cicla). O rótulo do campo passa a apontar para o
  gatilho (`aria-labelledby` = label + valor) e o `<label>` ganha `id`.
- **Feed**: cabeçalho `#feed-count` em mono ("Mostrando 48 de 359 sinais"); grade de 1/2/3/4
  colunas (0/640/1024/1400 px).
- **Card de vídeo**: `.spotlight` + thumbnail 16:9 com scrim em gradiente, badge de outlier
  (tier), duração em mono, selo `SHORT` em accent, play circle no hover; corpo com título
  (2 linhas), canal/inscritos, métricas em mono (views · views/dia · idade; o separador "·"
  fica sempre no fim da linha anterior), tag de nicho (+ extra) e ações de salvar/ocultar
  (36 px; 44 px no mobile). Fallback de thumbnail sem imagem vira gradiente quente com play.
- **Cards de nicho**: cabeçalho com nome e "Pico" (maior outlier colorido pelo tier), descrição,
  estatísticas em mono, medidor de 4 px com % de outliers ≥ 3×, linha do maior outlier
  (thumb 120×68 + título 2 linhas + badge) e botão "Ver no Radar" com seta.
- **Estados**: `.state-box` com ícone de radar em SVG embutido, título em Bricolage, texto
  curto e ação; usados em erro de dados (`#app-error`), filtros sem resultado, tudo oculto,
  radar vazio e Salvos vazio.
- **Rodapé**: mono 11 px em `--text-faint`, fundo `--bg-deep`.

## Acessibilidade

- Foco sempre visível: `outline: 2px solid var(--accent); outline-offset: 2px` em
  `:focus-visible` (inclusive dentro de cards e campos).
- Alvos de toque ≥ 44 px em `max-width: 639px`: abas, chips, botões (primário, ghost, ícone,
  "Carregar mais", "Ver no Radar", "Limpar filtros"), campos de busca, gatilhos e opções de
  select (44 px), marca e skip-link (44 px de altura).
- Selects customizados seguem o padrão select-only combobox da WAI-ARIA APG: gatilho
  `role="combobox"` com `aria-haspopup="listbox"`, `aria-expanded`, `aria-controls` e
  `aria-activedescendant`; menu `role="listbox"` com opções `role="option"` e `aria-selected`;
  nome acessível do gatilho = `<label>` + valor atual (`aria-labelledby`). O `<select>` nativo
  fica oculto (`hidden`) como fonte de valor e dispara `change` para os handlers existentes.
- Contraste: corpo/rótulos ≥ 4,5:1 (texto principal ~15:1; `--text-muted` ~7:1 sobre
  `--surface-1`; `--text-faint` ~5,4:1); bordas de controles ≥ 3:1 (`--control-border`).
- Região viva `#live-region` (sr-only) anuncia salvar/remover, ocultar e restaurar; status de
  atualização usa `aria-live="polite"`; chips usam `aria-pressed`; abas usam `aria-current`.
- O canvas do escopo é decorativo (`aria-hidden`); os mesmos dados aparecem em texto nas
  estatísticas, no pico de sinal e nos cards.
- `prefers-reduced-motion` tem caminho próprio em todas as animações (ver seção acima).
- Conteúdo é sempre visível por padrão: animações de entrada usam `keyframes` a partir de
  opacidade 0 apenas como realce e nunca escondem a página se o JS falhar (o feed depende do
  JS, como antes; o herói e o console aparecem sem animação quando `is-booting` não está ativo).
- Renderização 100% via `textContent`/`createElement`/`createElementNS` — sem `innerHTML` com
  dados externos.
