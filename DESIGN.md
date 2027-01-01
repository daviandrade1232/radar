# Radar — Design System

Identidade visual do Radar: **escuro de verdade, calmo, profissional**. A metáfora é uma
mesa de operação de madrugada — quase-preto, superfícies em camadas, bordas finas de 1 px e
uma única cor de sinal (accent) para o que importa. Sem tema claro, sem gradientes chamativos,
sem animação decorativa em loop.

Tokens definidos em `styles.css` (`:root`) e replicados aqui como fonte de verdade do projeto.

## Paleta

| Token | Valor | Uso |
| --- | --- | --- |
| `--bg` | `#0A0B0D` | Fundo da página, texto sobre accent |
| `--surface-1` | `#111317` | Cards, chips, inputs, estatísticas, estados |
| `--surface-2` | `#16191E` | Hover de superfícies, thumbnails, tags, detalhes |
| `--border` | `#23272E` | Borda padrão de 1 px entre superfícies |
| `--border-strong` | `#2E343D` | Borda de controles (inputs, selects, botões) e hover de cards |
| `--text` | `#F2F4F7` | Texto principal (contraste AA sobre `--bg`/`--surface-1`) |
| `--text-muted` | `#9BA3AF` | Texto secundário, rótulos, metadados |
| `--accent` | `#C6F24E` | Sinal único: aba/chip ativo, foco, ação primária, ponto de status |
| `--on-accent` | `#0A0B0D` | Texto e ícones sobre `--accent` |
| `--tier-strong` | `#FFB224` | Outlier 5–9× e aviso de dados desatualizados (`is-stale`) |
| `--tier-explosive` | `#FF6A3D` | Outlier ≥ 10× |

Regras de cor:

- O accent é reservado para estado ativo, foco, ação primária e sinal de "quente". Não é
  usado como decoração de fundo.
- Cores de tier ficam restritas a badges de outlier e ao aviso de status desatualizado.
- Texto sobre `--accent`, `--tier-strong` ou `--tier-explosive` é sempre `#0A0B0D`.
- Tema escuro único (`color-scheme: dark`), sem alternância.

## Tipografia

**Decisão de fonte:** Inter (pesos 400, 500, 600 e 700) carregada via Google Fonts com
`display=swap`, com fallback local `"Segoe UI", system-ui, sans-serif`. O `display=swap`
garante texto legível imediato se a fonte não carregar (ou em uso offline via `file://`); a
pilha de fallback usa fontes humanistas do sistema com métricas próximas o bastante para não
haver salto perceptível de layout.

| Papel | Tamanho / peso | Detalhes |
| --- | --- | --- |
| Display (título de view) | 28 px / 600 | `letter-spacing: -0.02em`, `line-height: 1.15` |
| Título de seção | 20 px / 600 | Títulos de estado, nome de nicho |
| Corpo | 15 px / 400 | Texto corrido e títulos de card |
| Secundário | 13 px / 400 | Metadados, labels, descrições |
| Micro | 12 px / 500 | Rótulos de campo, contadores, tags |

Números (estatísticas, views, outlier, inscritos, duração) usam
`font-variant-numeric: tabular-nums`. Títulos de vídeo ficam em inglês; toda a interface em
pt-BR.

## Espaçamento

Escala baseada em 4 px: **4 · 8 · 12 · 16 · 24 · 32 · 48 px**.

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
| Aba / chip / cor | 160 ms (`--t-fast`) | `ease` | Transição de `background-color`, `color` e `border-color` |
| Pressão (`:active`) | 160 ms (`--t-fast`) | `--ease-out` | `transform: scale(0.97)` em botões, abas e chips |
| Skeleton shimmer | 1,2 s | `linear infinite` | Gradiente deslizante via `background-position` |
| `prefers-reduced-motion: reduce` | 120 ms | `linear` | Sem deslocamento, escala, stagger nem shimmer; só `fade-in` curto (ou corte seco) |

Regras de acessibilidade ligadas ao movimento:

- Foco sempre visível: `outline: 2px solid var(--accent); outline-offset: 2px` em
  `:focus-visible`.
- Alvos de toque ≥ 44 px no mobile (abas, botões e ícones).
- `prefers-reduced-motion` é tratado no fim de `styles.css`, desligando animações de
  deslocamento, `:active` com escala e o shimmer.
