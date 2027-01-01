(function () {
  'use strict';

  const data = window.RADAR_DATA;
  const main = document.getElementById('conteudo');

  const ROUTES = ['radar', 'nichos', 'salvos'];
  const ROUTE_TITLES = {
    radar: 'Radar',
    nichos: 'Nichos — Radar',
    salvos: 'Salvos — Radar',
  };
  const ROUTE_HASH = {
    radar: '#/radar',
    nichos: '#/nichos',
    salvos: '#/salvos',
  };
  const STALE_AFTER_MS = 36 * 60 * 60 * 1000;
  const STORAGE_KEYS = {
    saved: 'radar:saved',
    hidden: 'radar:hidden',
    savedItems: 'radar:saved-items',
  };
  const SAVE_LABEL = 'Salvar vídeo';
  const UNSAVE_LABEL = 'Remover dos salvos';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const BOOKMARK_ICON = ['M6 3.5h12a1 1 0 0 1 1 1V21l-7-4.5L5 21V4.5a1 1 0 0 1 1-1Z'];
  const EYE_OFF_ICON = [
    'M17.94 17.94A10.94 10.94 0 0 1 12 20C5 20 1 12 1 12a21.77 21.77 0 0 1 5.06-5.94',
    'M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-3.16 4.19',
    'M14.12 14.12a3 3 0 1 1-4.24-4.24',
    'M1 1l22 22',
  ];

  const defaultFilters = {
    niches: [],
    format: 'all',
    periodDays: 30,
    minOutlier: 2,
    maxSubs: null,
    query: '',
    sort: 'outlier',
  };

  const state = {
    view: null,
    filters: Object.assign({}, defaultFilters, { niches: [] }),
    savedIds: new Set(),
    hiddenIds: new Set(),
    savedItems: {},
    visibleCount: 48,
  };

  const routeLinks = Array.prototype.slice.call(
    document.querySelectorAll('[data-route]')
  );
  const views = {
    radar: document.getElementById('view-radar'),
    nichos: document.getElementById('view-nichos'),
    salvos: document.getElementById('view-salvos'),
  };

  function parseRoute(hash) {
    const match = /^#\/(radar|nichos|salvos)$/.exec(hash || '');
    return match ? match[1] : null;
  }

  function applyRouteChrome(route) {
    routeLinks.forEach(function (link) {
      if (link.getAttribute('data-route') === route) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
    document.title = ROUTE_TITLES[route];
  }

  // ---- Estado de erro (window.RADAR_DATA ausente ou inválido) ---------------

  function renderError() {
    if (!main) return;
    main.textContent = '';
    const box = document.createElement('div');
    box.id = 'app-error';
    box.className = 'state-box';
    box.setAttribute('role', 'alert');

    const title = document.createElement('h2');
    title.textContent = 'Não foi possível carregar os dados do Radar.';

    const text = document.createElement('p');
    text.appendChild(document.createTextNode('Verifique se '));
    const code = document.createElement('code');
    code.textContent = 'data/radar-data.js';
    text.appendChild(code);
    text.appendChild(document.createTextNode(' existe (rode o pipeline) e recarregue.'));

    box.appendChild(title);
    box.appendChild(text);
    main.appendChild(box);
  }

  // Mantém as abas coerentes (aria-current) mesmo sem dados; o erro permanece em <main>.
  function syncErrorRoute() {
    if (location.hash === '#conteudo') return;
    const route = parseRoute(location.hash);
    if (!route) {
      if (location.hash !== ROUTE_HASH.radar) location.replace(ROUTE_HASH.radar);
      applyRouteChrome('radar');
      return;
    }
    applyRouteChrome(route);
  }

  const hasValidData = Boolean(
    data && data.meta && Array.isArray(data.videos) && Array.isArray(data.niches)
  );

  if (!hasValidData) {
    renderError();
    syncErrorRoute();
    window.addEventListener('hashchange', syncErrorRoute);
    return;
  }

  // ---- Status de atualização -------------------------------------------------

  const updatedStatus = document.getElementById('updated-status');
  const statusFormatter = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  function renderStatus() {
    if (!updatedStatus) return;
    const generatedMs = Date.parse(data.meta.generatedAt);
    if (!Number.isFinite(generatedMs)) {
      updatedStatus.textContent = 'Atualização indisponível';
      updatedStatus.classList.add('is-stale');
      updatedStatus.title = 'Dados com mais de 36 h — o robô diário pode não ter rodado';
      return;
    }
    updatedStatus.textContent =
      'Atualizado em ' + statusFormatter.format(new Date(generatedMs));
    if (Date.now() - generatedMs > STALE_AFTER_MS) {
      updatedStatus.classList.add('is-stale');
      updatedStatus.title = 'Dados com mais de 36 h — o robô diário pode não ter rodado';
    }
  }

  // ---- Aba Radar: estatísticas, chips, filtros, feed e cards -----------------

  const statsEl = document.getElementById('radar-stats');
  const chipsEl = document.getElementById('niche-chips');
  const gridEl = document.getElementById('video-grid');
  const loadMoreEl = document.getElementById('load-more');
  const clearFiltersEl = document.getElementById('clear-filters');
  const searchEl = document.getElementById('search-input');
  const formatEl = document.getElementById('filter-format');
  const periodEl = document.getElementById('filter-period');
  const outlierEl = document.getElementById('filter-outlier');
  const subsEl = document.getElementById('filter-subs');
  const sortEl = document.getElementById('sort-select');
  const savedBadgeEl = document.getElementById('saved-count');

  const outlierFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

  function baseVideos() {
    return data.videos.filter(function (video) {
      return !state.hiddenIds.has(video.id);
    });
  }

  function hasActiveFilters() {
    const f = state.filters;
    return (
      f.niches.length > 0 ||
      f.format !== defaultFilters.format ||
      f.periodDays !== defaultFilters.periodDays ||
      f.minOutlier !== defaultFilters.minOutlier ||
      f.maxSubs !== defaultFilters.maxSubs ||
      f.query.trim() !== '' ||
      f.sort !== defaultFilters.sort
    );
  }

  function updateClearFilters() {
    if (clearFiltersEl) clearFiltersEl.hidden = !hasActiveFilters();
  }

  function renderStats() {
    if (!statsEl) return;
    const totals = RadarCore.computeTotals(baseVideos(), data.niches);
    const items = [
      ['Vídeos no radar', totals.videos],
      ['Outliers 3×+', totals.outliers3x],
      ['Canais', totals.channels],
      ['Nichos ativos', totals.niches],
    ];
    statsEl.textContent = '';
    items.forEach(function (item) {
      const stat = document.createElement('div');
      stat.className = 'stat';
      const label = document.createElement('dt');
      label.textContent = item[0];
      const value = document.createElement('dd');
      value.textContent = RadarCore.formatCount(item[1]);
      stat.appendChild(label);
      stat.appendChild(value);
      statsEl.appendChild(stat);
    });
  }

  function createChip(options) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip';
    if (options.nicheId) button.setAttribute('data-niche', options.nicheId);
    else button.setAttribute('data-chip', 'all');
    button.setAttribute('aria-pressed', options.pressed ? 'true' : 'false');

    const label = document.createElement('span');
    label.textContent = options.label;
    const count = document.createElement('span');
    count.className = 'chip-count';
    count.textContent = RadarCore.formatCount(options.count);

    button.appendChild(label);
    button.appendChild(count);
    button.addEventListener('click', options.onClick);
    return button;
  }

  function renderChips() {
    if (!chipsEl) return;
    const videos = baseVideos();
    const counts = RadarCore.nicheCounts(videos);
    const fragment = document.createDocumentFragment();

    fragment.appendChild(createChip({
      label: 'Todos',
      count: videos.length,
      pressed: state.filters.niches.length === 0,
      onClick: function () {
        if (state.filters.niches.length === 0) return;
        state.filters.niches = [];
        applyFilterChange({ animate: true });
      },
    }));

    data.niches.forEach(function (niche) {
      fragment.appendChild(createChip({
        nicheId: niche.id,
        label: niche.name,
        count: counts[niche.id] || 0,
        pressed: state.filters.niches.indexOf(niche.id) !== -1,
        onClick: function () {
          const selected = state.filters.niches;
          const index = selected.indexOf(niche.id);
          if (index === -1) selected.push(niche.id);
          else selected.splice(index, 1);
          applyFilterChange({ animate: true });
        },
      }));
    });

    chipsEl.textContent = '';
    chipsEl.appendChild(fragment);
  }

  function syncChipPressed() {
    if (!chipsEl) return;
    const allChip = chipsEl.querySelector('[data-chip="all"]');
    if (allChip) {
      allChip.setAttribute('aria-pressed', state.filters.niches.length === 0 ? 'true' : 'false');
    }
    const nicheChips = chipsEl.querySelectorAll('[data-niche]');
    Array.prototype.forEach.call(nicheChips, function (chip) {
      const pressed = state.filters.niches.indexOf(chip.getAttribute('data-niche')) !== -1;
      chip.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    });
  }

  function applyFilterChange(options) {
    const animate = Boolean(options && options.animate);
    state.visibleCount = 48;
    syncChipPressed();
    renderFeed({ animate: animate });
    updateClearFilters();
  }

  function formatOutlier(outlier) {
    if (typeof outlier !== 'number' || !Number.isFinite(outlier)) return '—';
    return outlierFormatter.format(outlier) + '×';
  }

  function nicheName(id) {
    const found = data.niches.find(function (niche) {
      return niche.id === id;
    });
    return found ? found.name : (id || '');
  }

  function bindThumbnailFallback(img, thumb, videoId, fallbackClass) {
    const candidates = RadarCore.thumbnailCandidates(videoId);
    const fallback = fallbackClass || 'card-thumb--fallback';
    let index = 0;
    let done = false;

    function exhausted() {
      done = true;
      img.removeEventListener('error', onError);
      img.removeEventListener('load', onLoad);
      img.removeAttribute('src');
      img.hidden = true;
      thumb.classList.add(fallback);
    }

    function advance() {
      if (done) return;
      index += 1;
      if (index < candidates.length) {
        img.src = candidates[index];
      } else {
        exhausted();
      }
    }

    function onError() {
      advance();
    }

    function onLoad() {
      if (done) return;
      // O i.ytimg.com responde 404 com um JPEG 120×90 de "sem imagem" em vez de
      // disparar error; qualquer miniatura real (mqdefault 320×180+) passa.
      if (img.naturalWidth > 0 && img.naturalWidth <= 120 && img.naturalHeight <= 90) {
        advance();
        return;
      }
      img.removeEventListener('error', onError);
      img.removeEventListener('load', onLoad);
    }

    img.addEventListener('error', onError);
    img.addEventListener('load', onLoad);
    img.src = candidates[0];
  }

  function createIcon(paths) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.75');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    paths.forEach(function (d) {
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', d);
      svg.appendChild(path);
    });
    return svg;
  }

  function createIconButton(extraClass, label, paths) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'icon-btn ' + extraClass;
    button.setAttribute('aria-label', label);
    button.appendChild(createIcon(paths));
    return button;
  }

  function createCard(video, options) {
    const opts = options || {};
    const context = opts.context === 'saved' ? 'saved' : 'radar';
    const url = RadarCore.buildYouTubeUrl(video.id);
    const title = video.title == null ? '' : String(video.title);

    const card = document.createElement('article');
    card.className = 'card';
    card.setAttribute('data-id', video.id);
    card.setAttribute('data-context', context);

    const thumb = document.createElement('a');
    thumb.className = 'card-thumb';
    thumb.href = url;
    thumb.target = '_blank';
    thumb.rel = 'noopener';
    thumb.setAttribute('aria-label', 'Abrir no YouTube: ' + title);

    const img = document.createElement('img');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.alt = '';
    bindThumbnailFallback(img, thumb, video.id);
    thumb.appendChild(img);

    const badge = document.createElement('span');
    badge.className = 'badge badge--' + RadarCore.outlierTier(video.outlier);
    badge.textContent = formatOutlier(video.outlier);
    thumb.appendChild(badge);

    const duration = document.createElement('span');
    duration.className = 'card-dur';
    duration.textContent = RadarCore.formatDuration(video.durationSeconds);
    thumb.appendChild(duration);

    if (video.isShort) {
      const short = document.createElement('span');
      short.className = 'card-short';
      short.textContent = 'SHORT';
      thumb.appendChild(short);
    }
    card.appendChild(thumb);

    const body = document.createElement('div');
    body.className = 'card-body';

    const heading = document.createElement('h3');
    heading.className = 'card-title';
    const titleLink = document.createElement('a');
    titleLink.href = url;
    titleLink.target = '_blank';
    titleLink.rel = 'noopener';
    titleLink.textContent = title;
    heading.appendChild(titleLink);
    body.appendChild(heading);

    const channel = document.createElement('p');
    channel.className = 'card-channel';
    const channelTitle = video.channelTitle == null ? '' : String(video.channelTitle);
    if (video.channelSubs == null) {
      channel.textContent = channelTitle + ' · inscritos ocultos';
    } else {
      channel.textContent =
        channelTitle + ' · ' + RadarCore.formatCount(video.channelSubs) + ' inscritos';
    }
    body.appendChild(channel);

    const metrics = document.createElement('p');
    metrics.className = 'card-metrics';
    [
      RadarCore.formatCount(video.views) + ' views',
      RadarCore.formatCount(video.vpd) + ' views/dia',
      RadarCore.timeAgo(video.publishedAt, Date.now()),
    ].forEach(function (text) {
      const metric = document.createElement('span');
      metric.textContent = text;
      metrics.appendChild(metric);
    });
    body.appendChild(metrics);

    const tags = document.createElement('div');
    tags.className = 'card-tags';
    const nicheIds = Array.isArray(video.niches) ? video.niches : (video.niche ? [video.niche] : []);
    const primaryName = nicheName(video.niche || nicheIds[0] || '');
    if (primaryName) {
      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = primaryName;
      tags.appendChild(tag);
    }
    const extra = Math.max(0, nicheIds.length - 1);
    if (extra > 0) {
      const more = document.createElement('span');
      more.className = 'tag tag--more';
      more.textContent = '+' + extra;
      tags.appendChild(more);
    }

    if (context === 'saved' && opts.stale) {
      const staleTag = document.createElement('span');
      staleTag.className = 'tag tag--muted';
      staleTag.textContent = 'fora do radar atual';
      tags.appendChild(staleTag);
    }

    const actions = document.createElement('div');
    actions.className = 'card-actions';

    const isSaved = state.savedIds.has(video.id);
    const saveButton = createIconButton(
      'js-save',
      isSaved ? UNSAVE_LABEL : SAVE_LABEL,
      BOOKMARK_ICON
    );
    saveButton.setAttribute('data-video-id', video.id);
    saveButton.setAttribute('aria-pressed', isSaved ? 'true' : 'false');
    saveButton.addEventListener('click', function () {
      toggleSave(video);
    });
    actions.appendChild(saveButton);

    if (context === 'radar') {
      const hideButton = createIconButton('js-hide', 'Ocultar vídeo', EYE_OFF_ICON);
      hideButton.addEventListener('click', function () {
        toggleHidden(video.id);
      });
      actions.appendChild(hideButton);
    }

    tags.appendChild(actions);
    body.appendChild(tags);

    card.appendChild(body);
    return card;
  }

  function createEmptyState() {
    const box = document.createElement('div');
    box.className = 'state-box';
    const text = document.createElement('p');
    if (data.videos.length > 0 && state.hiddenIds.size > 0 && baseVideos().length === 0) {
      text.textContent = 'Você ocultou todos os vídeos do radar.';
      box.appendChild(text);
      const restoreButton = document.createElement('button');
      restoreButton.type = 'button';
      restoreButton.className = 'btn-primary';
      restoreButton.textContent = 'Restaurar ocultos';
      restoreButton.addEventListener('click', restoreHidden);
      box.appendChild(restoreButton);
    } else if (hasActiveFilters()) {
      text.textContent = 'Nenhum vídeo encontrado com esses filtros.';
      box.appendChild(text);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn-primary';
      button.textContent = 'Limpar filtros';
      button.addEventListener('click', clearFilters);
      box.appendChild(button);
    } else {
      text.textContent = 'Sem vídeos no radar agora — o robô roda todo dia.';
      box.appendChild(text);
    }
    return box;
  }

  function renderFeed(options) {
    const animate = Boolean(options && options.animate);
    if (!gridEl) return;

    const filtered = RadarCore.filterVideos(baseVideos(), state.filters, Date.now());
    gridEl.textContent = '';

    if (filtered.length === 0) {
      if (loadMoreEl) loadMoreEl.hidden = true;
      gridEl.appendChild(createEmptyState());
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.slice(0, state.visibleCount).forEach(function (video, index) {
      const card = createCard(video, { context: 'radar' });
      if (animate) {
        card.classList.add('card-enter');
        card.style.setProperty('--i', String(Math.min(index, 9)));
        card.addEventListener('animationend', function onEnterEnd(event) {
          if (event.target !== card) return;
          card.removeEventListener('animationend', onEnterEnd);
          card.classList.remove('card-enter');
          card.style.removeProperty('--i');
        });
      }
      fragment.appendChild(card);
    });
    gridEl.appendChild(fragment);

    if (loadMoreEl) loadMoreEl.hidden = filtered.length <= state.visibleCount;
  }

  function renderRadar() {
    renderStats();
    renderChips();
    renderFeed({ animate: true });
    updateClearFilters();
  }

  function syncFilterControls() {
    if (searchEl) searchEl.value = state.filters.query;
    if (formatEl) formatEl.value = state.filters.format;
    if (periodEl) periodEl.value = String(state.filters.periodDays);
    if (outlierEl) outlierEl.value = String(state.filters.minOutlier);
    if (subsEl) subsEl.value = state.filters.maxSubs == null ? '' : String(state.filters.maxSubs);
    if (sortEl) sortEl.value = state.filters.sort;
    updateClearFilters();
  }

  function clearFilters() {
    state.filters = Object.assign({}, defaultFilters, { niches: [] });
    state.visibleCount = 48;
    syncFilterControls();
    renderChips();
    renderFeed({ animate: true });
    if (searchEl) searchEl.focus({ preventScroll: true });
  }

  function updateSavedBadge() {
    if (!savedBadgeEl) return;
    const count = state.savedIds.size;
    savedBadgeEl.textContent = count > 0 ? String(count) : '';
    savedBadgeEl.hidden = count === 0;
  }

  function bindRadarControls() {
    if (searchEl) {
      searchEl.addEventListener('input', function () {
        state.filters.query = searchEl.value;
        applyFilterChange({ animate: false });
      });
    }
    if (formatEl) {
      formatEl.addEventListener('change', function () {
        state.filters.format = formatEl.value;
        applyFilterChange({ animate: true });
      });
    }
    if (periodEl) {
      periodEl.addEventListener('change', function () {
        state.filters.periodDays = Number(periodEl.value);
        applyFilterChange({ animate: true });
      });
    }
    if (outlierEl) {
      outlierEl.addEventListener('change', function () {
        state.filters.minOutlier = Number(outlierEl.value);
        applyFilterChange({ animate: true });
      });
    }
    if (subsEl) {
      subsEl.addEventListener('change', function () {
        state.filters.maxSubs = subsEl.value === '' ? null : Number(subsEl.value);
        applyFilterChange({ animate: true });
      });
    }
    if (sortEl) {
      sortEl.addEventListener('change', function () {
        state.filters.sort = sortEl.value;
        applyFilterChange({ animate: true });
      });
    }
    if (clearFiltersEl) {
      clearFiltersEl.addEventListener('click', clearFilters);
    }
    if (loadMoreEl) {
      loadMoreEl.addEventListener('click', function () {
        state.visibleCount += 48;
        renderFeed({ animate: false });
      });
    }
  }

  // ---- Persistência local e ações de salvar/ocultar --------------------------

  function isPlainObject(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  }

  function readIds(key) {
    try {
      return RadarCore.parseStoredIds(localStorage.getItem(key));
    } catch (err) {
      return [];
    }
  }

  function readSavedItems() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.savedItems));
      return isPlainObject(parsed) ? parsed : {};
    } catch (err) {
      return {};
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      // Persistência é melhor esforço: se o armazenamento falhar, a UI segue funcionando.
    }
  }

  function hydrateState() {
    state.savedIds = new Set(readIds(STORAGE_KEYS.saved));
    state.hiddenIds = new Set(readIds(STORAGE_KEYS.hidden));
    state.savedItems = readSavedItems();
  }

  function persistSaved() {
    writeJson(STORAGE_KEYS.saved, Array.from(state.savedIds));
    writeJson(STORAGE_KEYS.savedItems, state.savedItems);
  }

  function syncSaveButtons(videoId, saved) {
    const buttons = document.querySelectorAll('.js-save');
    Array.prototype.forEach.call(buttons, function (button) {
      if (button.getAttribute('data-video-id') !== videoId) return;
      button.setAttribute('aria-pressed', saved ? 'true' : 'false');
      button.setAttribute('aria-label', saved ? UNSAVE_LABEL : SAVE_LABEL);
    });
  }

  function toggleSave(video) {
    if (!video || typeof video.id !== 'string') return;
    const id = video.id;
    const wasSaved = state.savedIds.has(id);
    if (wasSaved) {
      state.savedIds.delete(id);
      delete state.savedItems[id];
    } else {
      // O Set guarda os ids do mais recente para o mais antigo; o novo entra na frente.
      state.savedIds = new Set([id].concat(Array.from(state.savedIds)));
      state.savedItems[id] = video;
    }
    persistSaved();
    syncSaveButtons(id, !wasSaved);
    updateSavedBadge();
    if (state.view === 'salvos') renderSalvos();
  }

  function persistHidden() {
    writeJson(STORAGE_KEYS.hidden, Array.from(state.hiddenIds));
  }

  function refreshAfterHiddenChange() {
    renderStats();
    renderChips();
    renderFeed({ animate: true });
    updateClearFilters();
    updateRestoreHidden();
    if (state.view === 'salvos') renderSalvos();
    if (state.view === 'nichos') renderNichos();
  }

  function toggleHidden(id) {
    if (typeof id !== 'string' || state.hiddenIds.has(id)) return;
    state.hiddenIds.add(id);
    persistHidden();
    refreshAfterHiddenChange();
  }

  function restoreHidden() {
    if (state.hiddenIds.size === 0) return;
    state.hiddenIds.clear();
    persistHidden();
    refreshAfterHiddenChange();
  }

  // ---- Aba Salvos ------------------------------------------------------------

  const savedGridEl = document.getElementById('saved-grid');
  const savedHintEl = document.getElementById('saved-hint');
  const restoreHiddenEl = document.getElementById('restore-hidden');
  const SAVED_EMPTY_TEXT =
    'Você ainda não salvou nenhum vídeo. Toque no marcador de um card do Radar para guardar ideias aqui.';

  function findVideoById(id) {
    for (let i = 0; i < data.videos.length; i += 1) {
      const video = data.videos[i];
      if (video && video.id === id) return video;
    }
    return null;
  }

  function updateRestoreHidden() {
    if (!restoreHiddenEl) return;
    const count = state.hiddenIds.size;
    restoreHiddenEl.hidden = count === 0;
    restoreHiddenEl.textContent = count > 0 ? 'Restaurar ocultos (' + count + ')' : '';
  }

  function createSavedEmptyState() {
    const box = document.createElement('div');
    box.className = 'state-box';
    const text = document.createElement('p');
    text.textContent = SAVED_EMPTY_TEXT;
    box.appendChild(text);
    return box;
  }

  function renderSalvos() {
    if (!savedGridEl) return;
    const fragment = document.createDocumentFragment();
    let shown = 0;

    state.savedIds.forEach(function (id) {
      let video = findVideoById(id);
      let stale = false;
      if (!video) {
        const snapshot = state.savedItems[id];
        if (!isPlainObject(snapshot) || snapshot.id !== id) return;
        video = snapshot;
        stale = true;
      }
      fragment.appendChild(createCard(video, { context: 'saved', stale: stale }));
      shown += 1;
    });

    savedGridEl.textContent = '';
    if (shown === 0) savedGridEl.appendChild(createSavedEmptyState());
    else savedGridEl.appendChild(fragment);

    if (savedHintEl) {
      if (shown === 0) savedHintEl.textContent = '';
      else savedHintEl.textContent = shown === 1 ? '1 salvo' : shown + ' salvos';
    }
    updateRestoreHidden();
  }

  function bindSavedControls() {
    if (restoreHiddenEl) restoreHiddenEl.addEventListener('click', restoreHidden);
  }

  // ---- Aba Nichos ------------------------------------------------------------

  const nichesGridEl = document.getElementById('niches-grid');

  function nicheStatsText(count, outliers3x) {
    const videos = count === 1 ? '1 vídeo' : count + ' vídeos';
    const outliers = outliers3x === 1 ? '1 outlier' : outliers3x + ' outliers';
    return videos + ' · ' + outliers + ' 3×+';
  }

  function createNicheTop(summary) {
    const top = summary.top;
    if (!top) {
      const empty = document.createElement('p');
      empty.className = 'niche-empty';
      empty.textContent = 'Sem dados hoje.';
      return empty;
    }

    const title = top.title == null ? '' : String(top.title);
    const link = document.createElement('a');
    link.className = 'niche-top';
    link.href = RadarCore.buildYouTubeUrl(top.id);
    link.target = '_blank';
    link.rel = 'noopener';
    link.setAttribute('aria-label', 'Abrir no YouTube: ' + title);

    const thumb = document.createElement('span');
    thumb.className = 'niche-thumb';
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.alt = '';
    bindThumbnailFallback(img, thumb, top.id, 'niche-thumb--fallback');
    thumb.appendChild(img);
    link.appendChild(thumb);

    const titleEl = document.createElement('span');
    titleEl.className = 'niche-top-title';
    titleEl.textContent = title;
    link.appendChild(titleEl);

    const badge = document.createElement('span');
    badge.className = 'badge badge--' + RadarCore.outlierTier(top.outlier);
    badge.textContent = formatOutlier(top.outlier);
    link.appendChild(badge);

    return link;
  }

  function openNicheInRadar(id) {
    state.filters = Object.assign({}, defaultFilters, { niches: [id] });
    state.visibleCount = 48;
    syncFilterControls();
    if (location.hash === ROUTE_HASH.radar) {
      setView('radar', { fromNavigation: true });
    } else {
      location.hash = ROUTE_HASH.radar;
    }
  }

  function renderNichos() {
    if (!nichesGridEl) return;
    const summaries = RadarCore.nicheSummaries(baseVideos(), data.niches);
    const fragment = document.createDocumentFragment();

    summaries.forEach(function (summary) {
      const card = document.createElement('article');
      card.className = 'niche-card';
      card.setAttribute('data-niche', summary.id);

      const name = document.createElement('h2');
      name.textContent = summary.name;
      card.appendChild(name);

      const desc = document.createElement('p');
      desc.className = 'niche-desc';
      desc.textContent = summary.description == null ? '' : String(summary.description);
      card.appendChild(desc);

      const stats = document.createElement('p');
      stats.className = 'niche-stats';
      stats.textContent = nicheStatsText(summary.count, summary.outliers3x);
      card.appendChild(stats);

      const topLabel = document.createElement('p');
      topLabel.className = 'niche-top-label';
      topLabel.textContent = 'Maior outlier';
      card.appendChild(topLabel);

      card.appendChild(createNicheTop(summary));

      const see = document.createElement('button');
      see.type = 'button';
      see.className = 'btn-ghost js-see-niche';
      see.setAttribute('data-niche', summary.id);
      see.textContent = 'Ver no Radar';
      see.addEventListener('click', function () {
        openNicheInRadar(summary.id);
      });
      card.appendChild(see);

      fragment.appendChild(card);
    });

    nichesGridEl.textContent = '';
    nichesGridEl.appendChild(fragment);
  }

  // ---- Rotas por hash --------------------------------------------------------

  function setView(view, options) {
    const next = ROUTES.indexOf(view) === -1 ? 'radar' : view;
    const opts = options || {};
    const changed = state.view !== null && state.view !== next;
    const fromNavigation = opts.fromNavigation === true;
    state.view = next;

    ROUTES.forEach(function (name) {
      const section = views[name];
      if (section) section.hidden = name !== next;
    });

    applyRouteChrome(next);

    if (next === 'radar') renderRadar();
    if (next === 'nichos') renderNichos();
    if (next === 'salvos') renderSalvos();

    if (changed && fromNavigation && main) {
      window.scrollTo(0, 0);
      main.focus({ preventScroll: true });
    }
  }

  function handleHashChange() {
    // O skip-link usa #conteudo; essa âncora não é uma rota.
    if (location.hash === '#conteudo') return;
    const route = parseRoute(location.hash);
    if (!route) {
      if (location.hash !== ROUTE_HASH.radar) location.replace(ROUTE_HASH.radar);
      setView('radar', { fromNavigation: true });
      return;
    }
    setView(route, { fromNavigation: true });
  }

  // ---- Boot ------------------------------------------------------------------

  renderStatus();
  hydrateState();
  bindRadarControls();
  bindSavedControls();
  syncFilterControls();
  updateSavedBadge();
  updateRestoreHidden();

  const initialRoute = parseRoute(location.hash);
  if (!initialRoute && location.hash !== '#/radar') {
    try {
      // replaceState não dispara hashchange, evitando render duplicado do Radar no boot.
      history.replaceState(null, '', ROUTE_HASH.radar);
    } catch (err) {
      try {
        location.replace(ROUTE_HASH.radar);
      } catch (err2) {
        // Hash não pôde ser normalizado (ex.: file:// restrito); a view padrão abaixo cobre.
      }
    }
  }
  setView(initialRoute || 'radar', { fromNavigation: false });
  window.addEventListener('hashchange', handleHashChange);

  // ---- Skip-link e formulário ------------------------------------------------

  const skipLink = document.querySelector('.skip-link');
  if (skipLink && main) {
    skipLink.addEventListener('click', function (event) {
      event.preventDefault();
      window.scrollTo(0, 0);
      main.focus({ preventScroll: true });
    });
  }

  const filtersForm = document.getElementById('filters');
  if (filtersForm) {
    filtersForm.addEventListener('submit', function (event) {
      event.preventDefault();
    });
  }
})();
