# Spectrefinder

O **Spectrefinder** (que segue no repositório `radar`) é um painel estático que caça vídeos em alta (outliers) de animação 2D e 3D no YouTube dos EUA, em inglês, feitos por canais pequenos (5 mil a 100 mil inscritos), com foco em animações narrativas longas e médias (estilo TOI Histoire) e Shorts como secundários. O catálogo de nichos fica em `pipeline/niches.json` e hoje tem só o nicho **Animação 2D & 3D**; os outros nichos saíram do robô e do site, e voltam facilmente quando quiser. Todos os dias, um pipeline em Node.js consulta a YouTube Data API v3 (buscando vídeos por gênero e também canais pequenos de animação), calcula o quanto cada vídeo performou acima do normal do próprio canal e grava o resultado em `data/radar-data.js`. O site (HTML/CSS/JS puro, tema escuro, 100% em pt-BR) lê esse arquivo e mostra as abas **Sinais**, **Nichos** e **Salvos** — sem build, sem framework e sem custo.

> Uso pessoal. O Spectrefinder apenas organiza dados públicos da YouTube Data API v3 (títulos, canais, visualizações, curtidas, comentários e metadados públicos); não baixa vídeos nem interfere em anúncios ou direitos autorais. Respeite os Termos de Serviço do YouTube.

## Estrutura de pastas

```text
radar/
├─ index.html                    # shell do site
├─ styles.css                    # tokens + layout + componentes + animações
├─ radar-core.js                 # lógica pura do front-end (filtros, ordenação, formatação)
├─ app.js                        # DOM, rotas hash, localStorage, render
├─ assets/favicon.svg            # ícone do site
├─ data/radar-data.js            # dataset gerado pelo pipeline
├─ pipeline/
│  ├─ core.mjs                   # cálculos puros (baseline, outlier, vpd, feed)
│  ├─ youtube.mjs                # cliente da YouTube Data API v3 com trava de cota
│  ├─ fetch.mjs                  # orquestrador + CLI
│  ├─ niches.json                # nichos e queries de busca
│  └─ seeds.json                 # canais semente (opcional)
├─ tests/                        # testes com node --test
├─ .github/workflows/daily.yml   # automação diária (GitHub Actions)
├─ DESIGN.md                     # decisões de design e tokens visuais
├─ README.md
└─ docs/superpowers/             # spec e plano do projeto ({specs,plans}/)
```

## Como rodar o pipeline localmente

Requisitos: **Node.js 22 ou superior** (o pipeline usa `fetch` nativo e `node:test`) e uma chave da YouTube Data API v3.

```powershell
node --version
$env:YT_API_KEY="<sua-chave>"
node pipeline/fetch.mjs
```

O comando imprime um resumo (`N vídeos, N outliers ≥3×, N canais, N unidades usadas`) e grava `data/radar-data.js`. Se a cota estourar no meio da execução (`partial: true`), o arquivo existente **não** é sobrescrito, o motivo é registrado e o processo sai com código 1.

## Como gerar a chave da YouTube Data API v3

1. Entre no [Google Cloud Console](https://console.cloud.google.com/) e **crie um projeto** (ou selecione um existente).
2. No menu, abra **APIs e serviços → Biblioteca**.
3. Procure **YouTube Data API v3** e clique em **Ativar**.
4. Vá em **Credenciais → Criar credenciais → Chave de API**.
5. Copie a chave gerada. Recomendado: restrinja a chave à YouTube Data API v3 e não a exponha em prints, logs ou commits.

Nunca commite a chave: o pipeline lê a variável de ambiente `YT_API_KEY`, e no GitHub ela fica guardada no secret de mesmo nome.

## Como configurar o secret no GitHub

Com o [GitHub CLI](https://cli.github.com/) autenticado (`gh auth login`):

```powershell
gh secret set YT_API_KEY --repo daviandrade1232/radar
```

Cole a chave quando pedido. Para conferir, `gh secret list --repo daviandrade1232/radar` mostra só o nome, nunca o valor.

Pela interface web: no repositório, **Settings → Secrets and variables → Actions → New repository secret**, nome `YT_API_KEY` e valor com a sua chave.

## Como ativar o GitHub Pages

1. No repositório, abra **Settings → Pages**.
2. Em **Build and deployment**, escolha **Deploy from a branch**.
3. Selecione a branch **`main`** e a pasta **`(root)`**, e salve.

Em cerca de 1–2 minutos o site fica disponível em:

**https://daviandrade1232.github.io/radar/**

## Como disparar o workflow

O workflow **"Atualizar espectro"** roda sozinho todos os dias às 09:00 UTC (06:00 no horário de Brasília) e também pode ser disparado à mão no GitHub: aba **Actions → "Atualizar espectro" → Run workflow** (branch `main`).

Pelo terminal:

```powershell
gh workflow run daily.yml --repo daviandrade1232/radar
gh run list --repo daviandrade1232/radar --workflow daily.yml --limit 1
gh run watch <id-do-run> --repo daviandrade1232/radar --exit-status
```

Se houver novidade, o próprio workflow commita `data/radar-data.js` como `github-actions[bot]`; sem mudanças, ele termina sem criar commit. Para atualizar seu repositório local depois do run, rode `git pull`.

## Como abrir o site localmente

- **Sem servidor:** abra `index.html` diretamente no navegador (funciona via `file://`).
- **Com servidor local** (útil para testar em celular na mesma rede):

```powershell
python -m http.server 4173
```

Depois acesse `http://localhost:4173/`.

## Como adicionar um nicho

Edite `pipeline/niches.json` e acrescente um objeto em `niches`:

```json
{
  "id": "seu-nicho",
  "name": "Seu Nicho",
  "description": "Descrição curta em pt-BR.",
  "longQueries": ["2d animated story", "3d animated story"],
  "mediumQueries": ["animated short story"],
  "shortQueries": ["animated shorts"],
  "channelQueries": ["animated history", "3d animated story"]
}
```

- `id` é único e vira o identificador do nicho no site e em `seeds.json`; `name` e `description` aparecem na aba Nichos.
- O teste de configuração verifica hoje o catálogo de 1 nicho (`animation`, focado em 2D e 3D): `longQueries` com 10+ buscas narrativas, `mediumQueries` com 6+, `shortQueries` com 1+ (Shorts com menos peso) e `channelQueries` com 6+; o total de buscas (vídeo + canal) não pode passar de 50 por execução (5.000 unidades de busca). Se adicionar ou remover nichos, ajuste também `tests/config.test.mjs`.
- Cada query de `longQueries`/`mediumQueries`/`shortQueries` gera uma chamada `search.list` de vídeo (100 unidades de cota); buscas longas (mais de 20 min) e médias (4 a 20 min) olham os últimos 30 dias, e as de Shorts, os últimos 7 dias.
- Cada query de `channelQueries` gera uma chamada `search.list` de canal (`type=channel`, 100 unidades) para descobrir canais pequenos de animação; os canais encontrados passam pela mesma faixa de 5.000–100.000 inscritos, país e filtros de conteúdo, e os uploads recentes deles viram candidatos do nicho (como nas sementes).
- No topo de `pipeline/niches.json`, `blockedTitleTerms` lista termos que barram um vídeo pelo título/canal: termos de segurança/idioma (`roblox`, `full movie`, `nursery rhymes`, línguas e indústrias sul-asiáticas), tutoriais de IA ("how to make", "how i make", `tutorial`, `claude`, `antigravity`, `midjourney`, "make viral", `prompt`, `plugin`, "ai slop", "free skill"), conteúdo que não é animação (`audiobook`, "read aloud", `demonetized`, `birbal`) e franquias/infantil (`masha and the bear`, `shinchan`, `doraemon`, `cocomelon`, `peppa pig`, `paw patrol`, `gilla`, `brainrot`, `bluey`, "stories for kids").

## Como adicionar um canal semente

Edite `pipeline/seeds.json` (uma lista; hoje está vazia) e inclua o canal com o `id` no formato `UC…` e o `id` de um nicho existente:

```json
[
  { "id": "UCxxxxxxxxxxxxxxxxxxxxxx", "niche": "animation" }
]
```

Os uploads dos últimos 30 dias desse canal entram como candidatos no feed daquele nicho, mesmo que não apareçam nas buscas. O `id` do canal aparece na URL do canal no YouTube (`youtube.com/channel/UC…`) ou no código-fonte da página.

## Como testar

```powershell
node --test tests
```

Os testes cobrem configuração, cálculos do pipeline, cliente da API com trava de cota, orquestrador e lógica pura do front-end.

## Outlier e baseline, em resumo

- **Baseline do canal:** mediana de visualizações dos últimos até 15 uploads do mesmo canal e do mesmo formato (longo ou Short), publicados há pelo menos 48 h e excluindo o próprio vídeo candidato. São necessários pelo menos 2 vídeos elegíveis; senão o baseline é `null` e o vídeo não entra no feed.
- **Outlier:** `round(views ÷ baseline, 2)`. É o múltiplo de desempenho acima do normal do canal — por exemplo, outlier `4.5` significa 4,5× a mediana do canal. Só entram vídeos publicados nos últimos 30 dias com outlier ≥ 2, ordenados por outlier (desempate: visualizações por dia e depois visualizações). Short é vídeo com duração ≤ 180 s.
- **Filtros de entrada:** só conteúdo em inglês (título **e** nome do canal em escrita latina, sem Hinglish/Tanglish/Tenglish/Telugu romanizado ou outros idiomas, e idioma declarado do vídeo em inglês), de canais com país declarado nos EUA/Reino Unido/Canadá/Austrália/Nova Zelândia/Irlanda/África do Sul/Singapura/Filipinas/Nigéria/Quênia/Gana (ou país não declarado), com **5.000 a 100.000 inscritos** e vídeo com **≥ 10.000 visualizações**. O teto de 100 mil corta estúdios e canais gigantes (tipo TOI Histoire, com quase 1 milhão) para o vídeo viral de canal pequeno saltar aos olhos; o robô nem busca uploads de canal acima do teto. Títulos e canais com termos bloqueados (`blockedTitleTerms` em `niches.json`) ficam fora. Vídeos de canais com inscritos ocultos não entram (não dá para conferir a faixa).

## Cota diária da API

A YouTube Data API v3 dá 10.000 unidades por dia por projeto, de graça. O pipeline:

- gasta **100 unidades** por `search.list`;
- gasta **1 unidade** por chamada em `videos.list`, `channels.list` e `playlistItems.list` (até 50 ids por chamada);
- tem uma **trava de orçamento de 9.500 unidades** por execução: ao atingir o limite, para antes de estourar e não sobrescreve o dataset (`partial: true`, saída com código 1).

Com a configuração padrão (42 buscas de vídeo + 8 buscas de canal = 50 buscas), o custo das buscas é 5.000 unidades; os detalhes de vídeos, canais e uploads somam algumas centenas a mais e o run completo fica abaixo da trava de 9.500. Para acompanhar o consumo do último run, olhe `meta.quotaUsed` em `data/radar-data.js` ou a saída do workflow.
