(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RadarCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MS_PER_MINUTE = 60000;
  const MS_PER_HOUR = 3600000;
  const MS_PER_DAY = 86400000;
  const DASH = '—';

  const compactNumber = new Intl.NumberFormat('pt-BR', {
    notation: 'compact',
    maximumFractionDigits: 1,
  });

  function formatCount(n) {
    if (typeof n !== 'number' || Number.isNaN(n)) return DASH;
    return compactNumber.format(n).replace(/\u00a0/g, ' ');
  }

  function formatDuration(totalSeconds) {
    const total = Math.floor(Number(totalSeconds));
    if (!Number.isFinite(total) || total <= 0) return '0:00';
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const two = (value) => String(value).padStart(2, '0');
    if (hours > 0) return hours + ':' + two(minutes) + ':' + two(seconds);
    return minutes + ':' + two(seconds);
  }

  function ageInDays(publishedAtISO, nowMs) {
    return (nowMs - Date.parse(publishedAtISO)) / MS_PER_DAY;
  }

  function timeAgo(publishedAtISO, nowMs) {
    const now = nowMs == null ? Date.now() : nowMs;
    const diff = now - Date.parse(publishedAtISO);
    if (!Number.isFinite(diff) || diff < MS_PER_MINUTE) return 'agora';
    if (diff < MS_PER_HOUR) return 'há ' + Math.floor(diff / MS_PER_MINUTE) + ' min';
    if (diff < MS_PER_DAY) return 'há ' + Math.floor(diff / MS_PER_HOUR) + ' h';
    const days = Math.floor(diff / MS_PER_DAY);
    return 'há ' + days + (days === 1 ? ' dia' : ' dias');
  }

  function outlierTier(outlier) {
    if (outlier >= 10) return 'explosive';
    if (outlier >= 5) return 'strong';
    return 'normal';
  }

  function numeric(value) {
    return typeof value === 'number' && !Number.isNaN(value) ? value : -Infinity;
  }

  function desc(a, b) {
    const av = numeric(a);
    const bv = numeric(b);
    if (av === bv) return 0;
    return bv - av;
  }

  function dateMs(value) {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : 0;
  }

  function compareVideos(sort) {
    if (sort === 'vpd') return (a, b) => desc(a.vpd, b.vpd);
    if (sort === 'views') return (a, b) => desc(a.views, b.views);
    if (sort === 'recent') return (a, b) => dateMs(b.publishedAt) - dateMs(a.publishedAt);
    return (a, b) => desc(a.outlier, b.outlier) || desc(a.vpd, b.vpd) || desc(a.views, b.views);
  }

  const DIACRITICS_RE = /[\u0300-\u036f]/g;

  function normalizeSearchText(value) {
    return String(value == null ? '' : value)
      .normalize('NFD')
      .replace(DIACRITICS_RE, '')
      .toLowerCase();
  }

  function buildNicheSearchIndex(niches) {
    const index = new Map();
    for (const niche of niches || []) {
      if (!niche || typeof niche.id !== 'string') continue;
      const id = niche.id;
      index.set(
        id,
        normalizeSearchText(
          [id, id.replace(/-/g, ' '), niche.name, niche.description].filter(Boolean).join(' ')
        )
      );
    }
    return index;
  }

  function filterVideos(videos, filters, nowMs, niches) {
    const f = filters || {};
    const now = nowMs == null ? Date.now() : nowMs;
    const nicheIds = Array.isArray(f.niches) ? f.niches : [];
    const hasNiches = nicheIds.length > 0;
    const hasPeriod = typeof f.periodDays === 'number' && Number.isFinite(f.periodDays);
    const hasMinOutlier = typeof f.minOutlier === 'number' && !Number.isNaN(f.minOutlier);
    const hasMaxSubs = typeof f.maxSubs === 'number' && Number.isFinite(f.maxSubs);
    const queryTokens = normalizeSearchText(typeof f.query === 'string' ? f.query : '')
      .split(/\s+/)
      .filter(Boolean);
    const hasQuery = queryTokens.length > 0;
    const nicheIndex = hasQuery ? buildNicheSearchIndex(niches) : null;

    const result = (videos || []).filter((v) => {
      if (hasNiches && !(Array.isArray(v.niches) && v.niches.some((id) => nicheIds.includes(id)))) {
        return false;
      }
      if (f.format === 'long' && v.isShort) return false;
      if (f.format === 'short' && !v.isShort) return false;
      if (hasPeriod && !(ageInDays(v.publishedAt, now) <= f.periodDays)) return false;
      if (hasMinOutlier && !(v.outlier != null && v.outlier >= f.minOutlier)) return false;
      if (hasMaxSubs && !(v.channelSubs != null && v.channelSubs <= f.maxSubs)) return false;
      if (hasQuery) {
        const videoNiches = Array.isArray(v.niches) ? v.niches : (v.niche ? [v.niche] : []);
        let haystack =
          normalizeSearchText(v.title == null ? '' : v.title) +
          ' ' +
          normalizeSearchText(v.channelTitle == null ? '' : v.channelTitle);
        for (const nicheId of videoNiches) {
          const nicheText = nicheIndex.get(nicheId);
          if (nicheText) haystack += ' ' + nicheText;
        }
        if (!queryTokens.every((token) => haystack.includes(token))) return false;
      }
      return true;
    });

    return result.sort(compareVideos(f.sort));
  }

  function nicheCounts(videos) {
    const counts = {};
    for (const video of videos || []) {
      const ids = Array.isArray(video.niches) ? video.niches : [];
      for (const id of ids) {
        counts[id] = (counts[id] || 0) + 1;
      }
    }
    return counts;
  }

  function nicheSummaries(videos, niches) {
    const list = videos || [];
    const items = (niches || []).map((niche) => {
      let count = 0;
      let outliers3x = 0;
      let top = null;
      for (const video of list) {
        const ids = Array.isArray(video.niches) ? video.niches : [];
        if (!ids.includes(niche.id)) continue;
        count += 1;
        if (video.outlier != null && video.outlier >= 3) outliers3x += 1;
        if (video.outlier != null && (top === null || video.outlier > top.outlier)) top = video;
      }
      return {
        id: niche.id,
        name: niche.name,
        description: niche.description,
        count,
        outliers3x,
        top,
      };
    });
    // Sort estável: empates (inclusive nichos sem dados) mantêm a ordem de entrada.
    return items.sort((a, b) => b.outliers3x - a.outliers3x || b.count - a.count);
  }

  function computeTotals(videos, niches) {
    const list = videos || [];
    const counts = nicheCounts(list);
    const activeNiches = (niches || []).filter((niche) => (counts[niche.id] || 0) > 0).length;
    const channels = new Set(list.map((video) => video.channelId)).size;
    const outliers3x = list.filter((video) => video.outlier != null && video.outlier >= 3).length;
    return { videos: list.length, outliers3x, channels, niches: activeNiches };
  }

  function buildYouTubeUrl(id) {
    return 'https://www.youtube.com/watch?v=' + id;
  }

  function thumbnailCandidates(id) {
    return [
      'https://i.ytimg.com/vi/' + id + '/maxresdefault.jpg',
      'https://i.ytimg.com/vi/' + id + '/hq720.jpg',
      'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg',
    ];
  }

  function parseStoredIds(raw) {
    if (typeof raw !== 'string') return [];
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((item) => typeof item === 'string');
    } catch (err) {
      return [];
    }
  }

  return {
    formatCount,
    formatDuration,
    normalizeSearchText,
    timeAgo,
    ageInDays,
    outlierTier,
    filterVideos,
    nicheCounts,
    nicheSummaries,
    computeTotals,
    buildYouTubeUrl,
    thumbnailCandidates,
    parseStoredIds,
  };
});
