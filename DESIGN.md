# Radar — Design System

Identidade visual do Radar: **escuro de verdade, calmo, profissional**. A metáfora é uma
mesa de operação de madrugada — quase-preto, superfícies em camadas, bordas finas de 1 px e
uma única cor de sinal (accent) para o que importa. Sem tema claro, sem gradientes chamativos,
sem animação decorativa em loop.

Tokens definidos em `styles.css` (`:root`) e replicados aqui como fonte de verdade do projeto.

## Paleta

| Token | Valor | Uso |
| --- | --- | --- |
| `--bg` | `#0A0B0D` | Fundo da página; valor idêntico ao texto sobre accent/tiers |
| `--surface-1` | `#111317` | Cards, chips, inputs, estatísticas, estados |
| `--surface-2` | `#16191E` | Hover de superfícies, thumbnails, tags, detalhes |
| `--border` | `#23272E` | Borda padrão de 1 px entre superfícies |
| `--border-strong` | `#2E343D` | Borda de controles (inputs, selects, botões) e hover de cards |
| `--text` | `#F2F4F7` | Texto principal (contraste AA sobre `--bg`/`--surface-1`) |
| `--text-muted` | `#9BA3AF` | Texto secundário, rótulos, metadados |
| `--accent` | `#C6F24E` | Sinal único: aba/chip ativo, foco, ação primária, ponto de status |
| `--on-accent` | `#0A0B0D` | Texto e ícones sobre `--accent` |
| `--tier-strong` | `#FFB224` | Outlier ≥ 5× e < 10× e aviso de dados desatualizados (`is-stale`) |
| `--tier-explosive` | `#FF6A3D` | Outlier ≥ 10× |

Regras de cor:

- O accent é reservado para estado ativo, foco, ação primária e sinal de "quente". Não é
  usado como decoração de fundo.
- Cores de tier ficam restritas a badges de outlier e ao aviso de status desatualizado.
- Texto sobre `--accent`, `--tier-strong` ou `--tier-explosive` é sempre `#0A0B0D`.
- Tema escuro único (`color-scheme: dark`), sem alternância.
- **Dívidas conhecidas de tokenização (estado atual do CSS):** `--on-accent` está declarado
  em `:root` mas o CSS ainda usa o literal `#0A0B0D` nos pontos de texto sobre accent/tiers
  (e em `::selection`, `.skip-link`, `.tab[aria-current="page"]`, `.chip[aria-pressed="true"]`,
  `.btn-primary`, badges); o hover de `.btn-primary` usa o literal `#d4ff66` (fora da paleta
  de tokens) em `background-color` e `border-color`. Até esses literais serem migrados para
  tokens, eles são exceções documentadas.

## Tipografia

**Decisão de fonte:** Inter (pesos 400, 500, 600 e 700) carregada via Google Fonts com
`display=swap`, com fallback local `"Segoe UI", system-ui, sans-serif`. O `display=swap`
garante texto legível imediato se a fonte não carregar (ou em uso offline via `file://`); a
pilha de fallback usa fontes humanistas do sistema com métricas próximas o bastante para não
haver salto perceptível de layout.

| Papel | Tamanho / peso | Detalhes |
| --- | --- | --- |
| Display (título de view) | 28 px / 600 (24 px / 600 em ≤ 679 px) | `letter-spacing: -0.02em`, `line-height: 1.15` |
| Título de estado (`.state-box h2`) | 20 px / 600 | `letter-spacing: -0.01em`, `line-height: 1.3` |
| Nome de nicho (`.niche-card h2`) | 18 px / 600 | `letter-spacing: -0.01em`, `line-height: 1.25` |
| Título de card (`.card-title`) | 15 px / 600 | `line-height: 1.35`, limitado a 2 linhas com `line-clamp` |
| Corpo | 15 px / 400 | Texto corrido (`body`, parágrafo do cabeçalho da view); `.state-box p` usa 14 px / 400 com `line-height: 1.6` |
| Controles | 14 px / 500 (aba ativa, chip ativo e `.btn-primary`: 600) | Abas, botões, input de busca e selects; `.chip` usa 13 px / 500 |
| Secundário | 13 px / 400 | Metadados do card, descrições e estatísticas de nicho, status de atualização (12 px em ≤ 679 px); `.niche-top-title` 13 px / 500 |
| Rótulos e micro | 12 px / 500 | Rótulos de campo, `dt` das estatísticas, `.niche-top-label`; contadores e badges usam 12 px / 600 (`.nav-count` 11 px / 600) |
| Tags | 11 px / 500 | `.tag` (`.tag--more` com `tabular-nums`); selo `.card-short` usa 10 px / 700 |
| Estatística (`.stat dd`) | 24 px / 600 | `letter-spacing: -0.01em`, `line-height: 1.2`, `tabular-nums` |
| Duração (`.card-dur`) | 12 px / 400 | `line-height: 1.3`, `tabular-nums` |

Números (estatísticas, views, outlier, inscritos, duração) usam
`font-variant-numeric: tabular-nums`. Títulos de vídeo ficam em inglês; toda a interface em
pt-BR.

## Espaçamento

Escala baseada em 4 px: **4 · 8 · 12 · 16 · 24 · 32 · 48 px** (com ajustes pontuais de 2, 6,
10, 14 e 18–20 px em detalhes de componentes).

- 4–8 px: espaços internos de tags, ícones e linhas de metadados.
- 12–16 px: gaps de grid, padding de controles e de cards.
- 24 px: separação entre blocos de uma view (stats → chips → filtros → grid).
- 32–48 px: padding de view e de estados vazios/erro.
- Largura máxima de conteúdo: `--maxw: 1400px`, centralizada, com padding lateral fluido
  (`clamp(16px, 4vw, 40px)`).

## Raios

| Token | Valor | Uso |
| --- | --- | --- |
| `--radius-card` | `12px` | Cards, painéis, estatísticas, estado, feedback |
| `--radius-chip` | `999px` | Chips, abas, badges, contadores |
| `--radius-btn` | `10px` | Botões, inputs, selects |

## Movimento

Token de curva: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`. Durações de UI ≤ 250 ms.
Hover só dentro de `@media (hover: hover) and (pointer: fine)`. Nada de `transition: all`.

| Interação | Duração | Curva | Descrição |
| --- | --- | --- | --- |
| Entrada de card (`card-in`) | 220 ms | `--ease-out` | `opacity: 0` + `translateY(10px)` → `opacity: 1` + `translateY(0)`; stagger de 40 ms só nos 10 primeiros cards (`--i` de 0 a 9) |
| Hover de card | 180 ms | `--ease-out` | `translateY(-2px)`, borda acende para `--border-strong`, thumbnail com `scale(1.03)`; só em ponteiro fino |
| Aba / chip / botão / campo / cor | 160 ms (`--t-fast`) | `ease` | Transição de `background-color`, `color` e `border-color`; `transform` de pressão usa `--ease-out` |
| Pressão (`:active`) | 160 ms (`--t-fast`) | `--ease-out` | `transform: scale(0.97)` em botões, abas, chips e `.icon-btn` |
| Skeleton shimmer | 1,2 s | `linear infinite` | Gradiente deslizante via `background-position` |
| `prefers-reduced-motion: reduce` | 120 ms (transições) / 220 ms (`card-fade`) | `linear` / `--ease-out` | Sem deslocamento, escala, stagger nem shimmer: transições de cor viram `opacity 120ms linear` (`.skip-link` e thumbnail ficam sem transição) e `.card-enter` vira `card-fade` de 220 ms com delay 0 ms |

Regras de acessibilidade ligadas ao movimento:

- Foco sempre visível: `outline: 2px solid var(--accent); outline-offset: 2px` em
  `:focus-visible`.
- Alvos de toque ≥ 44 px de altura no mobile (`max-width: 639px`): abas (`.tab`, também
  largura confortável na grade de 3 colunas), chips (`.chip`), botões `.btn-primary` e
  `.btn-ghost` (incluindo "Limpar filtros", "Carregar mais", "Restaurar ocultos", "Ver no
  Radar" e ações de estados vazios), campo de busca e os 5 selects (altura 44 px), botões de
  ícone `.icon-btn` (44 × 44 px), `.brand` e `.skip-link`. Acima de 639 px valem os tamanhos
  de desktop/tablet: abas 36 px (40 px em ≤ 679 px), chips 34 px, botões e campos 40 px,
  `.icon-btn` 40 × 40 px.
- `prefers-reduced-motion` é tratado no fim de `styles.css`, desligando animações de
  deslocamento, `:active` com escala e o shimmer; `card-enter` troca para `card-fade`
  (220 ms, sem stagger) e as transições de cor dos controles viram `opacity 120ms linear`.
