// Script temporário de prévia: aplica os filtros novos ao dataset atual
// (consultando idioma dos vídeos e país/inscritos dos canais) e acrescenta
// os vídeos de 4–20 min (medium) usando o pipeline real.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import {
  audienceRejectReason,
  contentRejectReason,
  countryRejectReason,
  selectFeed,
  serializeData,
} from './core.mjs';
import { runPipeline } from './fetch.mjs';
import { createYouTubeClient } from './youtube.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const DATA_FILE = path.join(root, 'data', 'radar-data.js');
const cfg = JSON.parse(readFileSync(path.join(root, 'pipeline', 'niches.json'), 'utf8'));
const blocked = Array.isArray(cfg.blockedTitleTerms) ? cfg.blockedTitleTerms : [];

function loadCurrentData() {
  const sandbox = { window: {} };
  vm.runInNewContext(readFileSync(DATA_FILE, 'utf8'), sandbox);
  return sandbox.window.RADAR_DATA;
}

async function main() {
  const apiKey = process.env.YT_API_KEY;
  if (!apiKey) throw new Error('YT_API_KEY ausente');
  const nowMs = Date.now();
  const current = loadCurrentData();

  // 1. Enriquecer o dataset atual com idioma dos vídeos e país/inscritos dos canais.
  const client = createYouTubeClient({ apiKey, budget: 400, log: () => {} });
  const uniqueVideoIds = [...new Set(current.videos.map((v) => v.id))];
  const rawVideos = await client.getVideos(uniqueVideoIds);
  const videoSnippet = new Map(rawVideos.map((r) => [r.id, r.snippet ?? {}]));
  const channelIds = [...new Set(current.videos.map((v) => v.channelId))];
  const rawChannels = await client.getChannels(channelIds);
  const channelInfo = new Map(
    rawChannels.map((ch) => [
      ch.id,
      {
        country: ch.snippet?.country ?? null,
        subs: ch.statistics?.subscriberCount != null ? Number(ch.statistics.subscriberCount) : null,
      },
    ]),
  );

  const counts = {
    script: 0,
    blocked: 0,
    language: 0,
    hinglish: 0,
    otherLanguage: 0,
    country: 0,
    subs: 0,
    views: 0,
  };
  const oldKept = [];
  for (const v of current.videos) {
    const sn = videoSnippet.get(v.id) ?? {};
    const base = {
      title: v.title,
      channelTitle: v.channelTitle,
      defaultAudioLanguage: sn.defaultAudioLanguage ?? null,
      defaultLanguage: sn.defaultLanguage ?? null,
    };
    const ch = channelInfo.get(v.channelId);
    const channelSubs = ch?.subs ?? null;
    const reason =
      contentRejectReason(base, blocked) ??
      countryRejectReason(ch?.country) ??
      audienceRejectReason({ channelSubs, views: v.views });
    if (reason) {
      counts[reason] = (counts[reason] ?? 0) + 1;
      continue;
    }
    oldKept.push({ ...v, channelSubs });
  }
  console.log(
    `Dataset atual: ${current.videos.length} → ${oldKept.length} sobrevivem aos filtros: ${JSON.stringify(counts)}`,
  );
  const enrichQuota = client.unitsUsed();

  // 2. Buscar vídeos médios (4–20 min) com o pipeline real, só com as queries medium.
  let mediumData = null;
  let mediumQuota = 0;
  try {
    const mediumCfg = {
      blockedTitleTerms: blocked,
      niches: cfg.niches.map((n) => ({
        id: n.id,
        name: n.name,
        description: n.description,
        longQueries: [],
        mediumQueries: n.mediumQueries ?? [],
        shortQueries: [],
      })),
    };
    const res = await runPipeline({
      apiKey,
      nowMs,
      budget: 2500,
      niches: mediumCfg,
      seeds: [],
      log: (message) => console.log(`[medium] ${message}`),
    });
    mediumData = res.data;
    mediumQuota = res.quotaUsed;
    console.log(
      `Busca medium: ${res.partial ? 'PARCIAL' : 'completa'} | vídeos: ${res.data.videos.length} | cota: ${res.quotaUsed} | filtros: ${JSON.stringify(res.filtered)}`,
    );
  } catch (err) {
    console.error('Busca medium falhou:', err?.message ?? err);
  }

  // 3. Mesclar e montar o feed
  const videos = selectFeed([...oldKept, ...(mediumData?.videos ?? [])], nowMs);
  const totals = {
    videos: videos.length,
    outliers3x: videos.filter((v) => v.outlier >= 3).length,
    channels: new Set(videos.map((v) => v.channelId)).size,
    niches: new Set(videos.flatMap((v) => v.niches)).size,
  };
  const data = {
    meta: { generatedAt: new Date(nowMs).toISOString(), quotaUsed: enrichQuota + mediumQuota, totals },
    niches: cfg.niches.map(({ id, name, description }) => ({ id, name, description })),
    videos,
  };
  writeFileSync(DATA_FILE, serializeData(data), 'utf8');
  console.log(`Prévia: ${JSON.stringify(totals)} | cota total: ${data.meta.quotaUsed}`);
  console.log('Top 15:');
  videos.slice(0, 15).forEach((v, i) =>
    console.log(
      `${i + 1}. ${v.outlier}x | ${v.views} views | ${v.channelSubs} subs | ${v.niche} | ${v.durationSeconds}s | ${v.title} | ${v.channelTitle}`,
    ),
  );
}

main().catch((err) => {
  console.error('Erro na prévia:', err?.stack ?? err);
  process.exitCode = 1;
});
