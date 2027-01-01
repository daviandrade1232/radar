import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DATASET_WINDOW_DAYS,
  ageInDays,
  computeBaseline,
  isShortDuration,
  outlierScore,
  parseISODuration,
  selectFeed,
  serializeData,
  viewsPerDay,
} from './core.mjs';
import { QuotaError, createYouTubeClient } from './youtube.mjs';

const MS_PER_DAY = 86400000;
const SHORT_SEARCH_WINDOW_DAYS = 7;
const DATA_FILE = fileURLToPath(new URL('../data/radar-data.js', import.meta.url));

function readConfig(name) {
  return JSON.parse(readFileSync(new URL(`./${name}`, import.meta.url), 'utf8'));
}

function numberOrNull(value) {
  return value == null ? null : Number(value);
}

function isoDaysAgo(nowMs, days) {
  return new Date(nowMs - days * MS_PER_DAY).toISOString();
}

function toBase(raw) {
  const snippet = raw?.snippet ?? {};
  const stats = raw?.statistics ?? {};
  const durationSeconds = parseISODuration(raw?.contentDetails?.duration);
  return {
    id: raw.id,
    title: snippet.title ?? '',
    channelId: snippet.channelId ?? '',
    channelTitle: snippet.channelTitle ?? '',
    publishedAt: snippet.publishedAt,
    durationSeconds,
    isShort: isShortDuration(durationSeconds),
    views: Number(stats.viewCount ?? 0),
    likes: numberOrNull(stats.likeCount),
    comments: numberOrNull(stats.commentCount),
  };
}

function toUploadRecord(base) {
  return {
    id: base.id,
    title: base.title,
    views: base.views,
    likes: base.likes,
    comments: base.comments,
    durationSeconds: base.durationSeconds,
    isShort: base.isShort,
    publishedAt: base.publishedAt,
    channelId: base.channelId,
    channelTitle: base.channelTitle,
  };
}

function baseFromUpload(upload) {
  return {
    id: upload.id,
    title: upload.title,
    channelId: upload.channelId,
    channelTitle: upload.channelTitle,
    publishedAt: upload.publishedAt,
    durationSeconds: upload.durationSeconds,
    isShort: upload.isShort,
    views: upload.views,
    likes: upload.likes,
    comments: upload.comments,
  };
}

function toVideo(base, { channelSubs, niches, outlier, vpd }) {
  return {
    id: base.id,
    title: base.title,
    channelId: base.channelId,
    channelTitle: base.channelTitle,
    channelSubs,
    niche: niches[0],
    niches,
    publishedAt: base.publishedAt,
    durationSeconds: base.durationSeconds,
    isShort: base.isShort,
    views: base.views,
    likes: base.likes,
    comments: base.comments,
    outlier,
    vpd,
  };
}

export async function runPipeline({
  apiKey,
  fetchFn = fetch,
  nowMs = Date.now(),
  budget = 9500,
  log = () => {},
  niches,
  seeds,
} = {}) {
  // 1. Config
  const cfg = niches ?? readConfig('niches.json');
  const seedList = seeds ?? readConfig('seeds.json');
  const generatedAt = new Date(nowMs).toISOString();
  const client = createYouTubeClient({ apiKey, fetchFn, budget, log });

  let partial = false;

  // 2. Buscas
  const candidates = new Map(); // id -> { base, niches: Set }
  const addCandidate = (id, nicheId) => {
    let entry = candidates.get(id);
    if (!entry) {
      entry = { base: null, niches: new Set() };
      candidates.set(id, entry);
    }
    entry.niches.add(nicheId);
  };

  const longPublishedAfter = isoDaysAgo(nowMs, DATASET_WINDOW_DAYS);
  const shortPublishedAfter = isoDaysAgo(nowMs, SHORT_SEARCH_WINDOW_DAYS);
  let searchesCompleted = true;
  try {
    for (const niche of cfg.niches ?? []) {
      for (const query of niche.longQueries ?? []) {
        const ids = await client.searchVideos({
          query,
          publishedAfter: longPublishedAfter,
          videoDuration: 'long',
        });
        for (const id of ids) addCandidate(id, niche.id);
      }
      for (const query of niche.shortQueries ?? []) {
        const ids = await client.searchVideos({
          query,
          publishedAfter: shortPublishedAfter,
          videoDuration: 'short',
        });
        for (const id of ids) addCandidate(id, niche.id);
      }
    }
  } catch (err) {
    if (!(err instanceof QuotaError)) throw err;
    partial = true;
    searchesCompleted = false;
    log(`Parada por cota nas buscas: ${err.message}`);
  }

  const scored = [];

  if (searchesCompleted) {
    // 3. Vídeos candidatos das buscas
    let rawCandidates = [];
    try {
      const ids = [...candidates.keys()];
      rawCandidates = ids.length ? await client.getVideos(ids) : [];
    } catch (err) {
      if (!(err instanceof QuotaError)) throw err;
      partial = true;
      log(`Parada por cota ao buscar vídeos: ${err.message}`);
    }
    const rawById = new Map(rawCandidates.map((raw) => [raw.id, raw]));
    for (const [id, entry] of candidates) {
      const raw = rawById.get(id);
      if (raw) entry.base = toBase(raw);
    }

    // 4. Canais: sementes primeiro, depois canais dos candidatos ainda não vistos
    const channelIds = [];
    const seenChannels = new Set();
    const seedNiches = new Map();
    for (const seed of seedList ?? []) {
      if (!seed?.id) continue;
      if (!seedNiches.has(seed.id)) seedNiches.set(seed.id, new Set());
      seedNiches.get(seed.id).add(seed.niche);
      if (!seenChannels.has(seed.id)) {
        seenChannels.add(seed.id);
        channelIds.push(seed.id);
      }
    }
    for (const entry of candidates.values()) {
      const channelId = entry.base?.channelId;
      if (channelId && !seenChannels.has(channelId)) {
        seenChannels.add(channelId);
        channelIds.push(channelId);
      }
    }

    const processedChannels = new Map(); // channelId -> { uploads, channelSubs }

    if (channelIds.length) {
      try {
        const channelItems = await client.getChannels(channelIds);
        const channelById = new Map(channelItems.map((ch) => [ch.id, ch]));
        for (const channelId of channelIds) {
          const ch = channelById.get(channelId);
          if (!ch) continue;

          const channelSubs = numberOrNull(ch.statistics?.subscriberCount);
          const uploadsPlaylistId = ch.contentDetails?.relatedPlaylists?.uploads;
          let uploads = [];
          if (uploadsPlaylistId) {
            const uploadIds = await client.getPlaylistItems(uploadsPlaylistId, 50);
            const rawUploads = uploadIds.length ? await client.getVideos(uploadIds) : [];
            uploads = rawUploads.map((raw) => toUploadRecord(toBase(raw)));
          }
          processedChannels.set(channelId, { uploads, channelSubs });

          const seedSet = seedNiches.get(channelId);
          if (seedSet) {
            for (const upload of uploads) {
              if (ageInDays(upload.publishedAt, nowMs) > DATASET_WINDOW_DAYS) continue;
              const existing = candidates.get(upload.id);
              if (existing) {
                for (const nicheId of seedSet) existing.niches.add(nicheId);
                if (!existing.base) existing.base = baseFromUpload(upload);
              } else {
                candidates.set(upload.id, {
                  base: baseFromUpload(upload),
                  niches: new Set(seedSet),
                });
              }
            }
          }
        }
      } catch (err) {
        if (!(err instanceof QuotaError)) throw err;
        partial = true;
        log(`Parada por cota ao processar canais: ${err.message}`);
      }
    }

    // 5. Pontuação
    for (const [id, entry] of candidates) {
      if (!entry.base) continue;
      const base = entry.base;
      const nicheList = [...entry.niches];
      const processed = processedChannels.get(base.channelId);
      let channelSubs = null;
      let outlier = null;
      let vpd = null;
      if (processed) {
        channelSubs = processed.channelSubs;
        const baseline = computeBaseline(processed.uploads, { id, isShort: base.isShort }, nowMs);
        outlier = outlierScore(base.views, baseline);
        vpd = viewsPerDay(base.views, base.publishedAt, nowMs);
      }
      scored.push(toVideo(base, { channelSubs, niches: nicheList, outlier, vpd }));
    }
  }

  // 6. Feed e totais
  const videos = selectFeed(scored, nowMs);
  const quotaUsed = client.unitsUsed();
  const totals = {
    videos: videos.length,
    outliers3x: videos.filter((v) => v.outlier >= 3).length,
    channels: new Set(videos.map((v) => v.channelId)).size,
    niches: new Set(videos.flatMap((v) => v.niches)).size,
  };
  const data = {
    meta: { generatedAt, quotaUsed, totals },
    niches: (cfg.niches ?? []).map(({ id, name, description }) => ({ id, name, description })),
    videos,
  };
  return { data, quotaUsed, partial };
}

function writeDataFile(data) {
  const dir = path.dirname(DATA_FILE);
  mkdirSync(dir, { recursive: true });
  const tmpFile = `${DATA_FILE}.${process.pid}.tmp`;
  try {
    writeFileSync(tmpFile, serializeData(data), 'utf8');
    renameSync(tmpFile, DATA_FILE);
  } catch (err) {
    try {
      unlinkSync(tmpFile);
    } catch {
      // arquivo temporário já não existe
    }
    throw err;
  }
}

export async function main() {
  const apiKey = process.env.YT_API_KEY;
  try {
    const { data, partial } = await runPipeline({ apiKey, log: (message) => console.log(message) });
    const { totals, quotaUsed } = data.meta;
    const summary = `${totals.videos} vídeos, ${totals.outliers3x} outliers ≥3×, ${totals.channels} canais, ${quotaUsed} unidades usadas`;
    if (partial) {
      console.error(`Execução parcial: data/radar-data.js não foi sobrescrito. Resumo: ${summary}.`);
      process.exitCode = 1;
      return;
    }
    writeDataFile(data);
    console.log(`Radar atualizado: ${summary}.`);
    console.log(`Arquivo gerado: ${DATA_FILE}`);
  } catch (err) {
    console.error(`Erro no pipeline: ${err?.message ?? err}`);
    process.exitCode = 1;
  }
}

const entryPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
const modulePath = fileURLToPath(import.meta.url);
const isDirectRun =
  entryPath !== '' &&
  (process.platform === 'win32'
    ? entryPath.toLowerCase() === modulePath.toLowerCase()
    : entryPath === modulePath);

if (isDirectRun) {
  await main();
}
