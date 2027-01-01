# Expansão do feed de Animação 2D & 3D — design

Data: 2027-01-01
Status: aprovado (foco em longas 2D/3D estilo TOI; plano B)

## Intenção e porquê

O primeiro recorte do nicho de animação (só `animation`, teto de 100 mil inscritos, 8 buscas) rendeu apenas 32 vídeos de 31 canais e com ruído (tutoriais de IA, telugu/hinglish, clipe de franquia infantil). O dono do painel quer volume e qualidade suficientes para se inspirar em animações 2D/3D narrativas de canais pequenos, principalmente longas no estilo TOI Histoire, para adaptar no Brasil.

## Objetivos

- Aumentar o volume de vídeos e canais pequenos de animação 2D/3D no feed.
- Priorizar longas e médios narrativos (4–20+ min): história, true story, mistério, terror, fábula, what-if, ficção, stickman.
- Manter Shorts no radar com menos peso nas buscas.
- Reduzir ruído: tutoriais de IA ("how to make", Claude, Antigravity, "make viral"), clipes de franquias infantis (Masha, Shinchan, Doraemon) e romanizações telugu/hinglish que escaparam.
- Continuar 100% dentro da cota gratuita (trava de 9.500/dia).

## Não-objetivos

- Não voltar com outros nichos (só `animation`).
- Não aumentar o teto de inscritos (continua 5.000–100.000) nem baixar o outlier mínimo (2×).
- Não mudar o schema do dataset, rotas, storage ou visual do site.
- Não usar chave da API fora do secret `YT_API_KEY`.

## Restrições

- Sem build/dependências; Node.js 22+, estático, `file://` precisa continuar funcionando.
- Cota da YouTube Data API v3: 10.000/dia; trava do pipeline em 9.500; `search.list` custa 100.
- Testes com `node --test tests`; `partial: true` não sobrescreve dataset e sai com código 1.

## Abordagens consideradas

- **A — Só mais buscas de vídeo + bloqueios:** barato, mas o top 50 por views continua dominado por canais grandes, não-inglês e Shorts.
- **B — Buscas por gênero + busca de canais pequenos + pisos menores (escolhida):** ~30 buscas de vídeo (longas/médios em peso, Shorts reduzidos) + 8 buscas de canal (`type=channel`) para descobrir canais de animação de 5–100 mil inscritos e puxar os uploads recentes deles; piso de views 25 mil → 10 mil; baseline mínimo 3 → 2 uploads; bloqueios de ruído. Cota estimada em ~5–6 mil unidades, com folga para a trava.
- **C — Afrouxar mais (inscritos/outlier):** mais volume, mas foge do propósito de reconhecer canal pequeno viralizando.

## Decisões (aprovadas)

- Foco: **longas 2D/3D estilo TOI**; Shorts continuam, com menos buscas.
- Plano **B**.
- Canal descoberto por busca de canal entra como candidato do nicho (como se fosse semente): uploads dos últimos 30 dias viram candidatos, mas só se o canal estiver na faixa de 5.000–100.000 inscritos, país permitido e país/idioma/termos passarem nos mesmos filtros.
- Novos pisos: `MIN_VIDEO_VIEWS = 10000`, `BASELINE_MIN_VIDEOS = 2` (48h de idade mínima mantidas).
- Novas buscas de canal em `pipeline/niches.json` (`channelQueries`), somadas às buscas de vídeo no orçamento de 50 buscas (5.000 unidades de busca) verificado em teste.

## O que fica para o construtor

- Implementar `searchChannels` no cliente da API (1 chamada `search.list` type=channel, custo 100), integrar no orquestrador reutilizando `channels.list`/uploads, atualizar `filtered.bigSubs` e logs.
- Criar as buscas de gênero e termos bloqueados em `niches.json`; validar em teste.
- Atualizar testes (core, youtube, fetch, config), README e rodapé do site.
- Rodar o pipeline manualmente, conferir volume/ruído reais e publicar.
