export const SHORT_MAX_SECONDS = 180;
export const DATASET_WINDOW_DAYS = 30;
export const MIN_OUTLIER = 2;
export const MAX_FEED_VIDEOS = 1000;
export const BASELINE_MAX_UPLOADS = 15;
export const BASELINE_MIN_VIDEOS = 3;
export const BASELINE_MIN_AGE_HOURS = 48;

const MS_PER_DAY = 86400000;
const MS_PER_HOUR = 3600000;
const ISO_DURATION_RE = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/;

export function parseISODuration(iso) {
  if (typeof iso !== 'string') return 0;
  const match = ISO_DURATION_RE.exec(iso);
  if (!match) return 0;
  const days = Number(match[1] ?? 0);
  const hours = Number(match[2] ?? 0);
  const minutes = Number(match[3] ?? 0);
  const seconds = Math.floor(Number(match[4] ?? 0));
  return days * 86400 + hours * 3600 + minutes * 60 + seconds;
}

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

export function isShortDuration(seconds) {
  return seconds <= SHORT_MAX_SECONDS;
}

export function ageInDays(publishedAtISO, nowMs) {
  return (nowMs - Date.parse(publishedAtISO)) / MS_PER_DAY;
}

export function viewsPerDay(views, publishedAtISO, nowMs) {
  return Math.round(views / Math.max(1, ageInDays(publishedAtISO, nowMs)));
}

export function outlierScore(views, baseline) {
  if (baseline == null || baseline <= 0) return null;
  return Math.round((views / baseline) * 100) / 100;
}

export function computeBaseline(uploads, candidate, nowMs) {
  const eligible = uploads
    .filter((u) => u.id !== candidate.id)
    .filter((u) => isShortDuration(u.durationSeconds) === candidate.isShort)
    .filter((u) => nowMs - Date.parse(u.publishedAt) >= BASELINE_MIN_AGE_HOURS * MS_PER_HOUR)
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, BASELINE_MAX_UPLOADS);
  if (eligible.length < BASELINE_MIN_VIDEOS) return null;
  return median(eligible.map((u) => u.views));
}

export function selectFeed(videos, nowMs) {
  const eligible = videos.filter(
    (v) =>
      ageInDays(v.publishedAt, nowMs) <= DATASET_WINDOW_DAYS &&
      v.outlier != null &&
      v.outlier >= MIN_OUTLIER,
  );

  const byId = new Map();
  for (const v of eligible) {
    const existing = byId.get(v.id);
    if (!existing) {
      byId.set(v.id, v);
      continue;
    }
    const niches = [...(existing.niches ?? [])];
    for (const niche of v.niches ?? []) {
      if (!niches.includes(niche)) niches.push(niche);
    }
    byId.set(v.id, { ...existing, niches });
  }

  return [...byId.values()]
    .sort((a, b) => b.outlier - a.outlier || b.vpd - a.vpd || b.views - a.views)
    .slice(0, MAX_FEED_VIDEOS);
}

export function serializeData(data) {
  return (
    'window.RADAR_DATA = {"meta":' +
    JSON.stringify(data.meta) +
    ',"niches":' +
    JSON.stringify(data.niches) +
    ',"videos":' +
    (data.videos.length
      ? '[\n' + data.videos.map((v) => JSON.stringify(v)).join(',\n') + '\n]'
      : '[]') +
    '};\n'
  );
}
