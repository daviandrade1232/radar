# Spectrefinder — Design System

Identidade visual do **Spectrefinder** (o projeto segue no repositório `radar`): **Vigília
Espectral**. A metáfora é uma sentinela noturna que enxerga no escuro: fundo **preto AMOLED
puro** (`#000000`), superfícies carvão levemente quentes, **dourado antigo** (não o amarelo
vivo) como cor de marca e estado ativo, e **ectoplasma** (verde-menta fantasmagórico) como
acento complementar frio. Tipografia editorial (Bricolage Grotesque) para títulos e números,
Hanken Grotesk para leitura e JetBrains Mono para dados e rótulos.

A marca é um **monograma S** desenhado à mão em SVG: traço grosso com terminais arredondados
em gradiente dourado (`#F3E0A6 → #C9A44C → #8A6A2A`), um fio de fumaça ectoplasma saindo do
terminal inferior esquerdo e uma estrela de quatro pontas `#6FE6C9` no topo direito (a única
parte animada do ícone, respirando em 4,4 s). O favicon (`assets/favicon.svg`) repete o
monograma num quadrado preto de cantos arredondados. Não há mais nenhum ícone de radar.

O momento visual proprietário é o **espectro** no herói: um canvas com um fantasma translúcido
de ectoplasma, olhos dourados, aura, poeira ascendente e estrelas que acompanham o ponteiro.
O restante da interface herda esse vocabulário: preto puro, painéis com borda de 1 px, rótulos
em mono caixa-alta, números tabulares e dourado como único preenchimento de destaque.

Tema escuro único (`color-scheme: dark`), sem alternância. Tokens definidos em `styles.css`
(`:root`) e replicados aqui como fonte de verdade do projeto.

## Paleta

| Token | Valor | Uso |
| --- | --- | --- |
| `--bg` | `#000000` | Preto AMOLED puro; fundo do site e base das transparências |
| `--bg-deep` | `#000000` | Rodapé e profundidade (mesmo preto, sem lavagem) |
| `--surface-1` | `#0B0A08` | Cards, console, estados, superfícies elevadas |
| `--surface-2` | `#14110B` | Chips inativos, inputs, menus de select, thumbs, hover |
| `--surface-3` | `#1D1910` | Hover de chips/ícones, opção ativa do select, trilho do medidor |
| `--border` | `#2A2317` | Borda padrão de 1 px entre superfícies |
| `--border-strong` | `#4A3B25` | Hover de cards/ícones, separadores, contorno de estados e menu |
| `--control-border` | `#7A6641` | Borda de controles (inputs, selects, botões, ícones) com contraste ≥ 3:1 |
| `--text` | `#F5EFE3` | Texto principal (marfim quente) |
| `--text-muted` | `#B9AF9C` | Texto secundário, rótulos, metadados (≥ 4,5:1) |
| `--text-faint` | `#978D7A` | Micro-rótulos e rodapé (≥ 4,5:1) |
| `--accent` | `#C4A04A` | Dourado antigo: aba/chip ativo, foco, ação primária, destaque do título, pico forte |
| `--accent-strong` | `#D9B764` | Hover de `.btn-primary`; mesmo valor de `--tier-strong` |
| `--accent-ink` | `#080600` | Texto e ícones sobre `--accent`, `--tier-strong` e `--tier-explosive` |
| `--accent-soft` | `rgba(196,160,74,0.14)` | Fundo do botão de salvar ativo e brilho do spotlight |
| `--spectral` | `#6FE6C9` | Ectoplasma: estatística quente, tier explosive, selo `SHORT`, olhos/aura do espectro |
| `--spectral-soft` | `rgba(111,230,201,0.12)` | Realces suaves de ectoplasma |
| `--tier-strong` | `#D9B764` | Outlier ≥ 5× e < 10×; aviso de dados desatualizados (`is-stale`); pico `is-strong` |
| `--tier-explosive` | `#6FE6C9` | Outlier ≥ 10×; pico `is-explosive` e pico do espectro |

Regras de cor:

- O **dourado** (`--accent`) é a cor de marca e de estado: aba/chip ativo, foco, ação primária,
  trecho destacado do título do herói e o número de outliers nas estatísticas não — esse fica
  em ectoplasma para dar o contraste frio.
- O **ectoplasma** (`--spectral`) é reservado para o que é raro ou vivo: o canvas do espectro,
  a estatística "Outliers 3×+", o tier explosive (≥ 10×), o selo `SHORT`, a estrela do
  monograma e o realce do ícone de estado vazio. Não é usado como preenchimento decorativo.
- Cores de tier ficam restritas a badges de outlier, pico do espectro/pico de nicho, medidor de
  nicho e aviso de status desatualizado.
- Texto sobre `--accent`, `--tier-strong` ou `--tier-explosive` é sempre `--accent-ink`.
- O fundo é preto puro. `body::before` aplica apenas dois brilhos radiais de baixíssima
  opacidade (dourado no topo direito, ectoplasma à esquerda), sem grão e sem `mix-blend-mode`,
  para preservar o preto AMOLED o mais puro possível.
- **Exceção documentada:** o canvas do espectro (`app.js`) repinta a paleta em literais RGB
  porque o contexto 2D não lê custom properties; qualquer mudança de token precisa ser
  espelhada nas constantes `ECTO`/`GOLD_LIGHT` e nos gradientes do controlador do espectro.

Contraste (WCAG 2.x, calculado):

- `--text` sobre `--bg` ≈ 18,3:1; `--text-muted` sobre `--bg` ≈ 9,7:1 e sobre `--surface-1`
  ≈ 9,1:1; `--text-faint` sobre `--surface-1` ≈ 6,0:1.
- `--accent` sobre `--bg` ≈ 8,5:1 e `--accent-ink` sobre `--accent` ≈ 8,2:1.
- `--spectral` sobre `--bg` ≈ 13,8:1 e `--accent-ink` sobre `--spectral` ≈ 13,4:1.
- `--control-border` sobre o fundo dos inputs ≈ 3,4–3,8:1.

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
| Estatística (`.stat dd`) | `clamp(1.9rem, 3.4vw, 2.9rem)` / 700 | Bricolage, `tabular-nums`, `-0.03em`; coluna "Outliers 3×+" em `--spectral` com brilho suave |
| Pico de sinal (`.spectre-peak`) | 25 px (21 px ≤ 639 px) / 700 | Cor pelo tier do maior outlier (dourado ou ectoplasma) |
| Pico do nicho (`.niche-peak strong`) | 1.55rem / 700 | Cor pelo tier |
| Título de nicho (`.niche-card h2`) | 1.42rem / 700 | `line-height: 1.12` |
| Título de estado (`.state-box h2`) | 24 px / 700 | `line-height: 1.15` |
| Título de card (`.card-title`) | 15.5 px / 600 | Hanken, `line-height: 1.36`, 2 linhas (`line-clamp`) |
| Corpo / lede | 15 px (lede `clamp(15px, 1.35vw, 17px)`) | Lede com medida ≤ 52ch; texto de estado 14 px |
| Controles | 13,5–14 px / 500–600 | Botões 13,5 px / 600; abas, chips, inputs e selects 13–14 px |
| Metadados | 10,5–13,5 px | Canal 13 px; descrição de nicho 13,5 px; título do topo de nicho 13,5 px |
| Dados e micro-rótulos | 11 px (piso funcional) | Labels em mono caixa-alta com `letter-spacing: 0.08–0.16em`; nenhum texto funcional abaixo de 11 px |
| Badges e pílulas | 11–11,5 px / 600–700 | Mono, `tabular-nums`; `SHORT` em `--spectral` |

Números (estatísticas, views, outlier, inscritos, duração, contadores) usam
`font-variant-numeric: tabular-nums`. Títulos de vídeo ficam em inglês; toda a interface em
pt-BR.

## Espaçamento e forma

- Escala base de 4 px: **4 · 6 · 8 · 12 · 16 · 20 · 24 · 32 · 36 · 48 px**.
- Largura máxima: `--maxw: 1400px`, com padding lateral fluido `--pad-x: clamp(16px, 4vw, 40px)`.
- Ritmo vertical da view: padding superior `clamp(22px, 3vw, 36px)`, inferior 72 px;
  herói → stats → console → feed separados por 20–30 px.
- Palco do espectro (`.spectre`): quadrado de `240 px` (mobile), `264 px` (≥ 640 px) e
  `330 px` (≥ 900 px, alinhado à direita); a legenda "Pico de sinal" flutua no canto inferior
  esquerdo sem cobrir o corpo do fantasma.
- Raios: `--radius-card: 16px` (cards), 18 px (cards de nicho e console no mobile), 20 px
  (stats e console), 14 px (legenda do espectro e menus de select), 12 px (legenda no mobile),
  `--radius-btn: 12px` (campos), 11 px (ícones), `--radius-chip: 999px` (abas, chips, botões,
  badges, tags).

## Movimento

Tese de movimento: **um momento autoral — o espectro à espreita — e feedback curto para todo
o resto**. Curvas: `--ease-out: cubic-bezier(0.16, 1, 0.3, 1)` (chegadas confiantes) e
`--ease-soft: cubic-bezier(0.23, 1, 0.32, 1)` (respirações suaves). Nada de bounce/elastic; nada
de `transition: all`.

### Momento autoral — espectro (canvas)

- **Aura**: halo radial de ectoplasma atrás do corpo + hálito dourado na base; o canvas é
  transparente e deixa o preto AMOLED aparecer nas bordas.
- **Céu**: 6 estrelas de quatro pontas (ectoplasma e dourado) piscando em fases diferentes e
  30 partículas de poeira subindo em ciclo (68% douradas, algumas com glow radial suave).
- **Corpo**: fantasma translúcido com cúpula, laterais suaves e barra em três lóbulos redondos
  que ondulam; preenchimento em gradiente vertical (marfim-menta no topo → ectoplasma → some
  no rodapé), cópia externa com `shadowBlur` 34 para o halo, luz interna, sombra de volume e
  brilho de 1,6 px na borda superior esquerda.
- **Camadas de profundidade**: um eco do corpo deslocado atrás (dupla exposição), três fiapos
  de fumaça que se soltam da barra e três nuvens radiais que somem ao subir.
- **Olhos**: dois ovais dourados inclinados, com halo, gradiente quente e brilho; piscam por
  volta de 5,2 s, desviam o olhar devagar e acompanham o ponteiro do mouse (interpolação
  exponencial de ~140 ms) quando ele está sobre o canvas.
- **Flutuação**: o corpo sobe e desce (`bob`, ~1,25 Hz de seno) e balança lateralmente
  (`sway`, duas senoides somadas); a barra ondula em 1,8 Hz; a cauda do eco responde ao sway.
- **Loop**: `requestAnimationFrame` só roda com o canvas visível (`IntersectionObserver`), aba
  visível (`visibilitychange`) e sem `prefers-reduced-motion`; caso contrário para. Com
  movimento reduzido, o espectro é desenhado uma única vez, estático (pose com olhos abertos,
  sem oscilação), e o ponteiro não o move.

### Entradas e continuidade

| Interação | Duração / curva | Descrição |
| --- | --- | --- |
| Marca (`.brand-spark`) | 4,4 s, ease-in-out, infinito | A estrela ectoplasma respira (opacidade 0,72 → 1, escala 0,8 → 1,08); estática em movimento reduzido |
| Boot do herói (`.is-booting`) | 760–900 ms, `--ease-out`, delays 60–160 ms | Título e lede sobem com desfoque; o palco do espectro entra com leve escala/rotação; só no carregamento inicial (a classe `is-booting` sai após 1,6 s) |
| Boot das estatísticas | 700 ms, delays 240 ms + 65 ms por item | `rise-in` em cada `.stat`; valores contam de 0 até o total com `easeOutCubic` (850 ms, delay 80 ms por item) |
| Boot do console | 700 ms, delay 320 ms | `rise-in` |
| Troca de view | 460 ms, `--ease-out` | `.view` entra com opacidade + `translateY(10px)`; reinicia ao exibir a seção |
| Cascata de cards/nichos | 560 ms, stagger 45 ms (máx. 10) | `card-in`: opacidade, `translateY(16px)`, `scale(.985)`, `blur(6px)`; usado em filtros, chips, ocultar e "Carregar mais" (só os novos) |

### Feedback e hover (somente `hover: hover` + `pointer: fine`)

- Card: borda acende para mistura dourado/border-strong, sombra deslocada e suave, thumbnail
  com `scale(1.06)` e leve saturação, botão de play circular dourado aparece no centro, título
  ganha sublinhado dourado. O card em si não se desloca; o `spotlight` (gradiente radial de
  360 px em dourado translúcido) segue o ponteiro via `--mx`/`--my` com opacidade 300 ms.
- Card de nicho: mesma borda/sombra/spotlight; linha do topo ganha fundo `--surface-3` e
  sublinhado dourado.
- Salvar: ícone preenche (`fill: currentColor`), pulso `save-pop` (360 ms) e badge Salvos com
  `count-bump` (420 ms); `#live-region` anuncia "Vídeo salvo." / "Vídeo removido dos salvos.".
- Controles: transições de 160 ms em cor/borda/fundo; pressão `scale(0.97)` (ícones 0.94);
  contagem de sinais (`feed-count`) atualiza a cada filtro; seta do botão "Carregar mais"
  flutua suavemente (`arrow-drift`, 2,4 s).

### Movimento reduzido (`prefers-reduced-motion: reduce`)

- Espectro desenhado estático (sem loop, sem rastrear ponteiro); estrela da marca parada; sem
  pulso de salvar/badge; sem `arrow-drift`.
- Entradas de boot desligadas (conteúdo já visível); troca de view vira `fade-in` de 200 ms;
  `.card-enter` vira `card-fade` de 200 ms sem stagger nem desfoque.
- Hover não desloca nem escala (transform removido); transições viram opacidade/cor de 120 ms.
- Menu de select abre sem translate/scale e sem transição; chevron muda de estado sem girar
  animado.

## Componentes

- **Header** (sticky ≥ 680 px; estático no mobile): fundo translúcido com blur sobre o preto,
  marca com o monograma **S** dourado (fio ectoplasma + estrela que respira) e wordmark
  **Spectrefinder** em Bricolage 800, subtítulo mono "vigília espectral" (visível ≥ 1024 px),
  abas em pílula dentro de um trilho — **Sinais** (rota interna `radar`), **Nichos** e
  **Salvos** — com a ativa em dourado e texto escuro, status de atualização em mono com ponto
  estático (dourado; `--tier-strong` + selo "desatualizado" se > 36 h). O status é montado em
  dois spans (`.updated-prefix` + `.updated-time`): em < 900 px vira um bloco de duas linhas
  à direita da marca ("Atualizado em" / data); em ≤ 374 px mostra só o ponto + data e, em
  ≤ 320 px, desce para a própria linha alinhado à direita. O wordmark reduz para 20 px
  (< 900 px) e 16 px (≤ 374 px).
- **Hero**: título grande com trecho em dourado + lede; à direita (≥ 900 px) o palco do
  espectro (canvas + legenda "Pico de sinal" com o maior outlier do dia colorido pelo tier).
  Não há barra de sinal/ticker entre o header e o herói.
- **Estatísticas** (`#radar-stats`): grade 2×2 (4 colunas ≥ 1024 px) de células com borda de
  1 px compartilhada, valor em Bricolage e rótulo mono caixa-alta ("Sinais no espectro",
  "Outliers 3×+", "Canais", "Nichos ativos"); "Outliers 3×+" em ectoplasma com brilho suave.
- **Console**: painel único (borda + raio 20 px) com chips de nicho (pílula + contador mono;
  ativa em dourado) e a linha de filtros (busca com ícone, 5 selects customizados, "Limpar
  filtros" quando há filtro ativo). No mobile os chips rolam horizontalmente dentro do painel.
- **Select customizado**: cada `<select>` nativo permanece no DOM (oculto e sem tab stop) como
  fonte de valor para os handlers existentes; o JS (`enhanceSelect`) constrói ao lado um
  `.select` com gatilho `role="combobox"` (`.select-trigger`: espelha o campo de 42/44 px,
  valor em `.select-value`, chevron que gira 180° e fica dourado quando aberto) e um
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
- **Card de vídeo**: `.spotlight` + thumbnail 16:9 com scrim preto em gradiente, badge de
  outlier (tier: normal em vidro escuro, strong em dourado, explosive em ectoplasma), duração
  em mono, selo `SHORT` em ectoplasma, play circle dourado no hover; corpo com título (2
  linhas), canal/inscritos, métricas em mono (views · views/dia · idade; o separador "·" fica
  sempre no fim da linha anterior), tag de nicho (+ extra) e ações de salvar/ocultar (36 px;
  44 px no mobile). Fallback de thumbnail sem imagem vira gradiente ectoplasma/dourado sobre
  preto com play.
- **Cards de nicho**: cabeçalho com nome e "Pico" (maior outlier colorido pelo tier), descrição,
  estatísticas em mono, medidor de 4 px com % de outliers ≥ 3× em gradiente dourado, linha do
  maior outlier (thumb 120×68 + título 2 linhas + badge) e botão "Ver sinais" com seta.
- **Estados**: `.state-box` com ícone de fantasma em SVG embutido (contorno dourado, olhos e
  estrela em ectoplasma), título em Bricolage, texto curto e ação; usados em erro de dados
  (`#app-error`), filtros sem resultado, tudo oculto, espectro vazio ("Silêncio no espectro")
  e Salvos vazio.
- **Rodapé**: mono 11 px em `--text-faint`, fundo preto com borda superior.

## Acessibilidade

- Foco sempre visível: `outline: 2px solid var(--accent); outline-offset: 2px` em
  `:focus-visible` (inclusive dentro de cards e campos).
- Alvos de toque ≥ 44 px em `max-width: 639px`: abas, chips, botões (primário, ghost, ícone,
  "Carregar mais", "Ver sinais", "Limpar filtros"), campos de busca, gatilhos e opções de
  select (44 px), marca e skip-link (44 px de altura).
- Selects customizados seguem o padrão select-only combobox da WAI-ARIA APG: gatilho
  `role="combobox"` com `aria-haspopup="listbox"`, `aria-expanded`, `aria-controls` e
  `aria-activedescendant`; menu `role="listbox"` com opções `role="option"` e `aria-selected`;
  nome acessível do gatilho = `<label>` + valor atual (`aria-labelledby`). O `<select>` nativo
  fica oculto (`hidden`) como fonte de valor e dispara `change` para os handlers existentes.
- Contraste: corpo/rótulos ≥ 4,5:1 (texto principal ≈ 18,3:1; `--text-muted` ≈ 9,1:1 sobre
  `--surface-1`; `--text-faint` ≈ 6,0:1); bordas de controles ≥ 3:1 (`--control-border`);
  dourado/ectoplasma com texto escuro ≥ 8:1.
- Região viva `#live-region` (sr-only) anuncia salvar/remover, ocultar e restaurar; status de
  atualização usa `aria-live="polite"`; chips usam `aria-pressed`; abas usam `aria-current`.
- O canvas do espectro é decorativo (`aria-hidden`); os mesmos dados aparecem em texto nas
  estatísticas, no pico de sinal e nos cards. O rastreamento do ponteiro é só um extra
  visual e não tem função.
- `prefers-reduced-motion` tem caminho próprio em todas as animações (ver seção acima).
- Conteúdo é sempre visível por padrão: animações de entrada usam `keyframes` a partir de
  opacidade 0 apenas como realce e nunca escondem a página se o JS falhar (o feed depende do
  JS, como antes; o herói e o console aparecem sem animação quando `is-booting` não está ativo).
- Renderização 100% via `textContent`/`createElement`/`createElementNS` — sem `innerHTML` com
  dados externos.
