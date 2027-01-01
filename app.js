(function () {
  'use strict';

  const data = window.RADAR_DATA;
  const main = document.getElementById('conteudo');

  const ROUTES = ['radar', 'nichos', 'salvos'];
  const ROUTE_TITLES = {
    radar: 'Spectrefinder',
    nichos: 'Nichos — Spectrefinder',
    salvos: 'Salvos — Spectrefinder',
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
  const ARROW_RIGHT_ICON = ['M5 12h14', 'M13 6l6 6-6 6'];
  const PLAY_ICON = ['M8 5.2v13.6L19.2 12 8 5.2Z'];

  const reduceMotionQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;

  function prefersReducedMotion() {
    return Boolean(reduceMotionQuery && reduceMotionQuery.matches);
  }

  function onReduceMotionChange(handler) {
    if (!reduceMotionQuery) return;
    if (typeof reduceMotionQuery.addEventListener === 'function') {
      reduceMotionQuery.addEventListener('change', handler);
    } else if (typeof reduceMotionQuery.addListener === 'function') {
      reduceMotionQuery.addListener(handler);
    }
  }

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
    statShown: [null, null, null, null],
  };

  const routeLinks = Array.prototype.slice.call(
    document.querySelectorAll('[data-route]')
  );
  const views = {
    radar: document.getElementById('view-radar'),
    nichos: document.getElementById('view-nichos'),
    salvos: document.getElementById('view-salvos'),
  };

  const liveRegionEl = document.getElementById('live-region');

  function announce(message) {
    if (!liveRegionEl || !message) return;
    liveRegionEl.textContent = '';
    window.setTimeout(function () {
      liveRegionEl.textContent = message;
    }, 40);
  }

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
    document.body.classList.remove('is-booting');
    if (!main) return;
    main.textContent = '';
    const box = document.createElement('div');
    box.id = 'app-error';
    box.className = 'state-box';
    box.setAttribute('role', 'alert');

    const title = document.createElement('h2');
    title.textContent = 'Não foi possível carregar os dados do Spectrefinder.';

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
    updatedStatus.classList.remove('is-stale', 'is-single');
    if (!Number.isFinite(generatedMs)) {
      updatedStatus.textContent = 'Atualização indisponível';
      updatedStatus.classList.add('is-stale', 'is-single');
      updatedStatus.title = 'Dados com mais de 36 h — o robô diário pode não ter rodado';
      return;
    }
    // Prefixo e data em spans separados: no mobile o status vira um bloco de duas linhas.
    updatedStatus.textContent = '';
    const prefix = document.createElement('span');
    prefix.className = 'updated-prefix';
    prefix.textContent = 'Atualizado em\u00a0';
    const time = document.createElement('span');
    time.className = 'updated-time';
    time.textContent = statusFormatter.format(new Date(generatedMs));
    updatedStatus.appendChild(prefix);
    updatedStatus.appendChild(time);
    if (Date.now() - generatedMs > STALE_AFTER_MS) {
      updatedStatus.classList.add('is-stale');
      updatedStatus.title = 'Dados com mais de 36 h — o robô diário pode não ter rodado';
    } else {
      updatedStatus.removeAttribute('title');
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
  const feedCountEl = document.getElementById('feed-count');
  const scopeCanvas = document.getElementById('radar-canvas');
  const scopePeakEl = document.getElementById('scope-peak');

  const outlierFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
  const countFormatter = new Intl.NumberFormat('pt-BR');

  function baseVideos() {
    return data.videos.filter(function (video) {
      return !state.hiddenIds.has(video.id);
    });
  }

  function topSignals(limit) {
    return baseVideos()
      .filter(function (video) {
        return typeof video.outlier === 'number' && Number.isFinite(video.outlier);
      })
      .slice()
      .sort(function (a, b) {
        return b.outlier - a.outlier;
      })
      .slice(0, limit);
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

  function animateStatValue(el, from, to, delay) {
    const finalText = RadarCore.formatCount(to);
    if (prefersReducedMotion() || from === to) {
      el.textContent = finalText;
      return;
    }
    const startAt = performance.now() + delay;
    const duration = 850;
    function frame(now) {
      const t = Math.max(0, Math.min(1, (now - startAt) / duration));
      if (t >= 1) {
        el.textContent = finalText;
        return;
      }
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = RadarCore.formatCount(Math.round(from + (to - from) * eased));
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function renderStats() {
    if (!statsEl) return;
    const totals = RadarCore.computeTotals(baseVideos(), data.niches);
    const items = [
      { label: 'Vídeos no radar', value: totals.videos },
      { label: 'Outliers 3×+', value: totals.outliers3x, hot: true },
      { label: 'Canais', value: totals.channels },
      { label: 'Nichos ativos', value: totals.niches },
    ];
    const booting = document.body.classList.contains('is-booting');
    statsEl.textContent = '';
    items.forEach(function (item, index) {
      const stat = document.createElement('div');
      stat.className = 'stat' + (item.hot ? ' stat--hot' : '');
      stat.style.setProperty('--si', String(index));

      const label = document.createElement('dt');
      label.textContent = item.label;

      const value = document.createElement('dd');
      const from = state.statShown[index] == null ? 0 : state.statShown[index];
      animateStatValue(value, from, item.value, booting ? index * 80 : 0);
      state.statShown[index] = item.value;

      stat.appendChild(label);
      stat.appendChild(value);
      statsEl.appendChild(stat);
    });
  }

  // ---- Escopo do radar (canvas) ----------------------------------------------

  let scopeController = null;

  function createScopeController(canvas) {
    if (!canvas || typeof canvas.getContext !== 'function') return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const TAU = Math.PI * 2;
    const IDLE_SPEED = TAU / 14000; // uma volta a cada 14 s
    const BOOST_SPEED = 0.0068; // empurrão inicial que decai
    const PING_MS = 720;
    const ACCENT_RGB = '200, 245, 96';
    const RING = 'rgba(244, 236, 224, 0.10)';
    const RING_OUTER = 'rgba(244, 236, 224, 0.20)';
    const CROSS = 'rgba(244, 236, 224, 0.055)';
    const TICK = 'rgba(244, 236, 224, 0.24)';

    let cssSize = 0;
    let dpr = 1;
    let rafId = 0;
    let lastTs = 0;
    let elapsed = 0;
    let angle = -Math.PI / 2 + 0.35;
    let prevAngle = angle;
    let visible = true;
    let blips = [];

    function normalizeAngle(a) {
      return ((a % TAU) + TAU) % TAU;
    }

    function tierRgb(tier) {
      if (tier === 'explosive') return '255, 106, 61';
      if (tier === 'strong') return '255, 178, 36';
      return ACCENT_RGB;
    }

    function buildBlips() {
      const top = topSignals(22);
      const count = top.length;
      blips = top.map(function (video, index) {
        const outlier = Math.max(2, Math.min(60, video.outlier));
        const strength = Math.min(
          1,
          Math.max(
            0,
            (Math.log(outlier) - Math.log(2)) / (Math.log(60) - Math.log(2))
          )
        );
        const tier = RadarCore.outlierTier(video.outlier);
        // Ângulo áureo + raio por ordem de força: espiral de girassol que preenche o escopo.
        const spread = count > 0 ? index * 2.399963229728653 : 0;
        const rank = count > 1 ? index / (count - 1) : 0.5;
        return {
          angle: normalizeAngle(-Math.PI / 2 + spread),
          radius: 0.24 + (1 - rank) * 0.62,
          size: 2 + strength * 2.1,
          tier: tier,
          rgb: tierRgb(tier),
          pingAt: -1e9,
        };
      });
    }

    function draw(sweep, now) {
      if (!cssSize) return;
      const size = cssSize;
      const cx = size / 2;
      const cy = size / 2;
      const R = size * 0.43;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      // Anéis
      ctx.lineWidth = 1;
      [0.34, 0.67].forEach(function (factor) {
        ctx.beginPath();
        ctx.arc(cx, cy, R * factor, 0, TAU);
        ctx.strokeStyle = RING;
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.strokeStyle = RING_OUTER;
      ctx.stroke();

      // Cruz e diagonais
      ctx.strokeStyle = CROSS;
      ctx.beginPath();
      ctx.moveTo(cx - R, cy);
      ctx.lineTo(cx + R, cy);
      ctx.moveTo(cx, cy - R);
      ctx.lineTo(cx, cy + R);
      const diag = R * Math.SQRT1_2;
      ctx.moveTo(cx - diag, cy - diag);
      ctx.lineTo(cx + diag, cy + diag);
      ctx.moveTo(cx - diag, cy + diag);
      ctx.lineTo(cx + diag, cy - diag);
      ctx.stroke();

      // Marcações do limbo
      for (let i = 0; i < 48; i += 1) {
        const a = (i / 48) * TAU;
        const major = i % 4 === 0;
        const inner = R * 1.05;
        const outer = R * (major ? 1.11 : 1.08);
        ctx.strokeStyle = TICK;
        ctx.lineWidth = major ? 1.3 : 1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
        ctx.stroke();
      }

      // Leque da varredura
      const slices = 22;
      const sweepSpan = 1.05;
      for (let i = 0; i < slices; i += 1) {
        const a0 = sweep - sweepSpan * ((i + 1) / slices);
        const a1 = sweep - sweepSpan * (i / slices);
        const alpha = 0.2 * Math.pow(1 - i / slices, 2.1);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, R, a0, a1);
        ctx.closePath();
        ctx.fillStyle = 'rgba(' + ACCENT_RGB + ', ' + alpha.toFixed(4) + ')';
        ctx.fill();
      }

      // Linha da varredura
      ctx.save();
      ctx.strokeStyle = 'rgba(' + ACCENT_RGB + ', 0.92)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.shadowColor = 'rgba(' + ACCENT_RGB + ', 0.85)';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(sweep) * R, cy + Math.sin(sweep) * R);
      ctx.stroke();
      ctx.restore();

      // Blips
      blips.forEach(function (blip) {
        const x = cx + Math.cos(blip.angle) * R * blip.radius;
        const y = cy + Math.sin(blip.angle) * R * blip.radius;
        const since = now == null ? Infinity : now - blip.pingAt;

        ctx.beginPath();
        ctx.arc(x, y, blip.size * 3.1, 0, TAU);
        ctx.fillStyle = 'rgba(' + blip.rgb + ', 0.11)';
        ctx.fill();

        if (now != null && since >= 0 && since < PING_MS) {
          const progress = since / PING_MS;
          const eased = 1 - Math.pow(1 - progress, 3);
          ctx.beginPath();
          ctx.arc(x, y, blip.size + eased * 22, 0, TAU);
          ctx.strokeStyle =
            'rgba(' + blip.rgb + ', ' + ((1 - progress) * 0.8).toFixed(3) + ')';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }

        ctx.globalAlpha = now == null ? 1 : since < 1700 ? 1 : 0.62;
        ctx.beginPath();
        ctx.arc(x, y, blip.size, 0, TAU);
        ctx.fillStyle = 'rgb(' + blip.rgb + ')';
        ctx.fill();
        ctx.globalAlpha = 1;
      });

      // Centro
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, TAU);
      ctx.fillStyle = '#F4ECE0';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, 1.5, 0, TAU);
      ctx.fillStyle = '#0E0B08';
      ctx.fill();
    }

    function drawStatic() {
      draw(-Math.PI / 2 + 0.62, null);
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const size = Math.round(Math.min(rect.width, rect.height));
      if (size < 24) return false;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (size !== cssSize) {
        cssSize = size;
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
      }
      if (prefersReducedMotion()) drawStatic();
      else if (!rafId) draw(angle, performance.now());
      return true;
    }

    function updatePings(now) {
      const delta = normalizeAngle(angle - prevAngle);
      if (delta <= 0 || delta > Math.PI) return;
      for (let i = 0; i < blips.length; i += 1) {
        const rel = normalizeAngle(blips[i].angle - prevAngle);
        if (rel > 0 && rel <= delta + 1e-6) blips[i].pingAt = now;
      }
    }

    function frame(ts) {
      rafId = 0;
      if (!visible || document.hidden || prefersReducedMotion() || !cssSize) return;
      if (!lastTs) lastTs = ts;
      const dt = Math.min(64, Math.max(0, ts - lastTs));
      lastTs = ts;
      elapsed += dt;
      const speed = IDLE_SPEED + BOOST_SPEED * Math.exp(-elapsed / 850);
      prevAngle = angle;
      angle = normalizeAngle(angle + speed * dt);
      updatePings(ts);
      draw(angle, ts);
      rafId = requestAnimationFrame(frame);
    }

    function start() {
      if (rafId || !visible || document.hidden || prefersReducedMotion() || !cssSize) {
        return;
      }
      lastTs = 0;
      rafId = requestAnimationFrame(frame);
    }

    function stop() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    }

    function refresh() {
      buildBlips();
      if (prefersReducedMotion()) {
        stop();
        if (resize()) drawStatic();
        return;
      }
      resize();
      if (visible && !document.hidden) start();
    }

    if (typeof ResizeObserver === 'function') {
      const resizeObserver = new ResizeObserver(function () {
        resize();
        if (visible) start();
      });
      resizeObserver.observe(canvas);
    } else {
      window.addEventListener('resize', function () {
        resize();
        if (visible) start();
      });
    }

    if (typeof IntersectionObserver === 'function') {
      const io = new IntersectionObserver(
        function (entries) {
          const entry = entries[entries.length - 1];
          visible = Boolean(entry && entry.isIntersecting);
          if (visible) {
            resize();
            start();
          } else {
            stop();
          }
        },
        { threshold: 0.05 }
      );
      io.observe(canvas);
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        stop();
      } else if (visible) {
        resize();
        start();
      }
    });

    onReduceMotionChange(function () {
      if (prefersReducedMotion()) {
        stop();
        drawStatic();
      } else {
        start();
      }
    });

    return { refresh: refresh };
  }

  function renderScope() {
    const top = topSignals(1);
    if (scopePeakEl) {
      if (!top.length) {
        scopePeakEl.textContent = '—';
        scopePeakEl.className = 'scope-peak';
      } else {
        scopePeakEl.textContent = formatOutlier(top[0].outlier);
        scopePeakEl.className = 'scope-peak is-' + RadarCore.outlierTier(top[0].outlier);
      }
    }
    if (scopeController) scopeController.refresh();
  }

  // ---- Chips de nicho --------------------------------------------------------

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

  function createPlayIcon() {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '22');
    svg.setAttribute('height', '22');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    PLAY_ICON.forEach(function (d) {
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

    const glow = document.createElement('span');
    glow.className = 'spotlight';
    glow.setAttribute('aria-hidden', 'true');
    card.appendChild(glow);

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

    const play = document.createElement('span');
    play.className = 'card-play';
    play.setAttribute('aria-hidden', 'true');
    play.appendChild(createPlayIcon());
    thumb.appendChild(play);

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

    const title = document.createElement('h2');
    const text = document.createElement('p');

    if (data.videos.length > 0 && state.hiddenIds.size > 0 && baseVideos().length === 0) {
      title.textContent = 'Tudo oculto por aqui';
      text.textContent = 'Você ocultou todos os vídeos do radar. Restaure os ocultos para voltar a ver os sinais.';
      box.appendChild(title);
      box.appendChild(text);
      const restoreButton = document.createElement('button');
      restoreButton.type = 'button';
      restoreButton.className = 'btn-primary';
      restoreButton.textContent = 'Restaurar ocultos';
      restoreButton.addEventListener('click', restoreHidden);
      box.appendChild(restoreButton);
    } else if (hasActiveFilters()) {
      title.textContent = 'Nenhum sinal com esses filtros';
      text.textContent = 'Tente afrouxar o período ou o outlier mínimo — ou limpe os filtros para ver o radar inteiro.';
      box.appendChild(title);
      box.appendChild(text);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn-primary';
      button.textContent = 'Limpar filtros';
      button.addEventListener('click', clearFilters);
      box.appendChild(button);
    } else {
      title.textContent = 'Silêncio no radar';
      text.textContent = 'Sem vídeos no radar agora — o robô roda todo dia.';
      box.appendChild(title);
      box.appendChild(text);
    }
    return box;
  }

  function updateFeedCount(shown, total) {
    if (!feedCountEl) return;
    if (total === 0) {
      feedCountEl.textContent = 'Nenhum sinal encontrado';
      return;
    }
    feedCountEl.textContent =
      'Mostrando ' +
      countFormatter.format(shown) +
      ' de ' +
      countFormatter.format(total) +
      (total === 1 ? ' sinal' : ' sinais');
  }

  function renderFeed(options) {
    const opts = options || {};
    const animate = Boolean(opts.animate);
    const animateFrom = typeof opts.animateFrom === 'number' ? opts.animateFrom : 0;
    if (!gridEl) return;

    const filtered = RadarCore.filterVideos(baseVideos(), state.filters, Date.now(), data.niches);
    gridEl.textContent = '';
    updateFeedCount(Math.min(filtered.length, state.visibleCount), filtered.length);

    if (filtered.length === 0) {
      if (loadMoreEl) loadMoreEl.hidden = true;
      gridEl.appendChild(createEmptyState());
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.slice(0, state.visibleCount).forEach(function (video, index) {
      const card = createCard(video, { context: 'radar' });
      if (animate && index >= animateFrom) {
        card.classList.add('card-enter');
        card.style.setProperty('--i', String(Math.min(index - animateFrom, 9)));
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
    renderScope();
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
    syncCustomSelects();
    updateClearFilters();
  }

  // ---- Selects customizados (listbox acessível) ------------------------------
  // Os <select> nativos continuam no DOM (ocultos) como fonte de valor para os
  // handlers existentes; a interface usa um combobox + listbox próprio, no
  // padrão select-only combobox (WAI-ARIA APG), com teclado e typeahead.

  const selectRegistry = new Map();
  let openSelectApi = null;

  function foldText(value) {
    return String(value == null ? '' : value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function enhanceSelect(select) {
    if (!select || selectRegistry.has(select)) return null;
    const field = select.closest('.field');
    const label = field ? field.querySelector('label') : null;
    const baseId = select.id || 'select-' + selectRegistry.size;
    const triggerId = baseId + '-trigger';
    const valueId = baseId + '-value';
    const listId = baseId + '-listbox';

    if (label) {
      if (!label.id) label.id = baseId + '-label';
      label.htmlFor = triggerId;
    }

    const wrap = document.createElement('div');
    wrap.className = 'select';
    select.parentNode.insertBefore(wrap, select);
    select.hidden = true;
    select.tabIndex = -1;
    wrap.appendChild(select);

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'select-trigger';
    trigger.id = triggerId;
    trigger.setAttribute('role', 'combobox');
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', listId);
    trigger.setAttribute('aria-labelledby', (label ? label.id + ' ' : '') + valueId);

    const valueEl = document.createElement('span');
    valueEl.className = 'select-value';
    valueEl.id = valueId;

    const chevron = document.createElementNS(SVG_NS, 'svg');
    chevron.setAttribute('class', 'select-chevron');
    chevron.setAttribute('viewBox', '0 0 12 8');
    chevron.setAttribute('width', '12');
    chevron.setAttribute('height', '8');
    chevron.setAttribute('aria-hidden', 'true');
    chevron.setAttribute('focusable', 'false');
    const chevronPath = document.createElementNS(SVG_NS, 'path');
    chevronPath.setAttribute('d', 'M1 1.5 6 6.5 11 1.5');
    chevronPath.setAttribute('fill', 'none');
    chevronPath.setAttribute('stroke', 'currentColor');
    chevronPath.setAttribute('stroke-width', '1.6');
    chevronPath.setAttribute('stroke-linecap', 'round');
    chevronPath.setAttribute('stroke-linejoin', 'round');
    chevron.appendChild(chevronPath);

    trigger.appendChild(valueEl);
    trigger.appendChild(chevron);

    const menu = document.createElement('ul');
    menu.className = 'select-menu';
    menu.id = listId;
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('tabindex', '-1');
    if (label) menu.setAttribute('aria-labelledby', label.id);

    const optionEls = [];
    const optionText = [];
    Array.prototype.forEach.call(select.options, function (option, index) {
      const item = document.createElement('li');
      item.className = 'select-option';
      item.id = baseId + '-option-' + index;
      item.setAttribute('role', 'option');
      item.setAttribute('data-value', option.value);
      item.setAttribute('aria-selected', option.selected ? 'true' : 'false');
      item.textContent = option.textContent;
      item.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        choose(index, true);
      });
      menu.appendChild(item);
      optionEls.push(item);
      optionText.push(foldText(option.textContent));
    });

    wrap.appendChild(trigger);
    wrap.appendChild(menu);

    let isOpen = false;
    let activeIndex = -1;
    let typeBuffer = '';
    let typeTimer = 0;

    function sync() {
      const selectedIndex = select.selectedIndex >= 0 ? select.selectedIndex : 0;
      const selected = optionEls[selectedIndex];
      valueEl.textContent = selected ? selected.textContent : '';
      optionEls.forEach(function (item, index) {
        item.setAttribute('aria-selected', index === selectedIndex ? 'true' : 'false');
      });
    }

    function setActive(index) {
      if (!optionEls.length) return;
      const next = Math.max(0, Math.min(optionEls.length - 1, index));
      activeIndex = next;
      optionEls.forEach(function (item, i) {
        item.classList.toggle('is-active', i === next);
      });
      trigger.setAttribute('aria-activedescendant', optionEls[next].id);
      const menuRect = menu.getBoundingClientRect();
      const itemRect = optionEls[next].getBoundingClientRect();
      if (itemRect.top < menuRect.top) menu.scrollTop -= menuRect.top - itemRect.top;
      else if (itemRect.bottom > menuRect.bottom) menu.scrollTop += itemRect.bottom - menuRect.bottom;
    }

    function open(mode, startAtLast) {
      if (isOpen) return;
      if (openSelectApi && openSelectApi !== api) openSelectApi.close();
      isOpen = true;
      wrap.classList.add('is-open');
      wrap.classList.toggle('is-instant', mode !== 'pointer');
      trigger.setAttribute('aria-expanded', 'true');
      wrap.classList.remove('is-up');
      const rect = trigger.getBoundingClientRect();
      const menuHeight = menu.getBoundingClientRect().height;
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      if (spaceBelow < menuHeight + 16 && spaceAbove > spaceBelow) {
        wrap.classList.add('is-up');
      }
      const selectedIndex = select.selectedIndex >= 0 ? select.selectedIndex : 0;
      setActive(startAtLast ? optionEls.length - 1 : selectedIndex);
      openSelectApi = api;
    }

    function close(refocus) {
      if (!isOpen) return;
      isOpen = false;
      wrap.classList.remove('is-open', 'is-instant', 'is-up');
      trigger.setAttribute('aria-expanded', 'false');
      trigger.removeAttribute('aria-activedescendant');
      optionEls.forEach(function (item) {
        item.classList.remove('is-active');
      });
      activeIndex = -1;
      typeBuffer = '';
      if (openSelectApi === api) openSelectApi = null;
      if (refocus) trigger.focus({ preventScroll: true });
    }

    function choose(index, refocus) {
      const option = select.options[index];
      if (!option) return;
      const changed = select.selectedIndex !== index;
      if (changed) select.selectedIndex = index;
      sync();
      close(Boolean(refocus));
      if (changed) {
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }

    const api = {
      wrap: wrap,
      menu: menu,
      sync: sync,
      close: function () {
        close(false);
      },
    };

    trigger.addEventListener('click', function (event) {
      if (event.detail === 0) return; // ativação por teclado é tratada no keydown
      if (isOpen) close(false);
      else open('pointer', false);
    });

    trigger.addEventListener('keydown', function (event) {
      const key = event.key;
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        event.preventDefault();
        if (!isOpen) open('keyboard', key === 'ArrowUp');
        else setActive(activeIndex + (key === 'ArrowDown' ? 1 : -1));
        return;
      }
      if (key === 'Home' || key === 'End') {
        if (!isOpen) return;
        event.preventDefault();
        setActive(key === 'Home' ? 0 : optionEls.length - 1);
        return;
      }
      if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        if (!isOpen) open('keyboard', false);
        else if (activeIndex >= 0) choose(activeIndex, true);
        return;
      }
      if (key === 'Escape') {
        if (!isOpen) return;
        event.preventDefault();
        event.stopPropagation();
        close(true);
        return;
      }
      if (key === 'Tab') {
        if (isOpen) close(false);
        return;
      }
      if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const char = key.toLowerCase();
        typeBuffer += char;
        window.clearTimeout(typeTimer);
        typeTimer = window.setTimeout(function () {
          typeBuffer = '';
        }, 600);
        // Tecla repetida cicla pelas opções que começam com a letra.
        const repeated =
          typeBuffer.length > 1 &&
          typeBuffer.split('').every(function (ch) {
            return ch === typeBuffer.charAt(0);
          });
        const query = foldText(repeated ? char : typeBuffer);
        if (!query) return;
        let start = (select.selectedIndex >= 0 ? select.selectedIndex : 0) + 1;
        if (isOpen && activeIndex >= 0) {
          if (!repeated && typeBuffer.length > 1 && optionText[activeIndex].indexOf(query) === 0) {
            // Continuou digitando a mesma palavra: a opção ativa já serve.
            setActive(activeIndex);
            return;
          }
          start = activeIndex + 1;
        }
        let match = -1;
        for (let step = 0; step < optionEls.length; step++) {
          const index = (start + step) % optionEls.length;
          if (optionText[index].indexOf(query) === 0) {
            match = index;
            break;
          }
        }
        if (match !== -1) {
          if (!isOpen) open('keyboard', false);
          setActive(match);
        }
      }
    });

    // Mantém o foco no gatilho ao escolher uma opção com o ponteiro.
    menu.addEventListener('mousedown', function (event) {
      event.preventDefault();
    });

    sync();
    selectRegistry.set(select, api);
    return api;
  }

  function syncCustomSelects() {
    selectRegistry.forEach(function (api) {
      api.sync();
    });
  }

  document.addEventListener('pointerdown', function (event) {
    if (openSelectApi && !openSelectApi.wrap.contains(event.target)) openSelectApi.close();
  });

  window.addEventListener('resize', function () {
    if (openSelectApi) openSelectApi.close();
  });

  window.addEventListener(
    'scroll',
    function (event) {
      if (!openSelectApi) return;
      const target = event.target;
      if (target && target.nodeType === 1 && openSelectApi.menu.contains(target)) return;
      openSelectApi.close();
    },
    true
  );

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
        const previous = state.visibleCount;
        state.visibleCount += 48;
        renderFeed({ animate: true, animateFrom: previous });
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

  function pulseSaveButtons(videoId) {
    const buttons = document.querySelectorAll('.js-save');
    Array.prototype.forEach.call(buttons, function (button) {
      if (button.getAttribute('data-video-id') !== videoId) return;
      button.classList.remove('is-pop');
      // Reflow para reiniciar a animação se o usuário clicar rápido.
      void button.offsetWidth;
      button.classList.add('is-pop');
      button.addEventListener('animationend', function onPopEnd() {
        button.classList.remove('is-pop');
        button.removeEventListener('animationend', onPopEnd);
      });
    });
  }

  function bumpSavedBadge() {
    if (!savedBadgeEl) return;
    savedBadgeEl.classList.remove('is-bump');
    void savedBadgeEl.offsetWidth;
    savedBadgeEl.classList.add('is-bump');
    savedBadgeEl.addEventListener('animationend', function onBumpEnd() {
      savedBadgeEl.classList.remove('is-bump');
      savedBadgeEl.removeEventListener('animationend', onBumpEnd);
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
    pulseSaveButtons(id);
    updateSavedBadge();
    bumpSavedBadge();
    announce(wasSaved ? 'Vídeo removido dos salvos.' : 'Vídeo salvo.');
    if (state.view === 'salvos') renderSalvos();
  }

  function persistHidden() {
    writeJson(STORAGE_KEYS.hidden, Array.from(state.hiddenIds));
  }

  function refreshAfterHiddenChange() {
    renderStats();
    renderChips();
    renderScope();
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
    announce('Vídeo ocultado.');
    refreshAfterHiddenChange();
  }

  function restoreHidden() {
    if (state.hiddenIds.size === 0) return;
    state.hiddenIds.clear();
    persistHidden();
    announce('Vídeos ocultados restaurados.');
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
    const title = document.createElement('h2');
    title.textContent = 'Nada salvo ainda';
    const text = document.createElement('p');
    text.textContent = SAVED_EMPTY_TEXT;
    box.appendChild(title);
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

  function createNicheCard(summary, index) {
    const card = document.createElement('article');
    card.className = 'niche-card card-enter';
    card.setAttribute('data-niche', summary.id);
    card.style.setProperty('--i', String(Math.min(index, 9)));
    card.addEventListener('animationend', function onEnterEnd(event) {
      if (event.target !== card) return;
      card.removeEventListener('animationend', onEnterEnd);
      card.classList.remove('card-enter');
      card.style.removeProperty('--i');
    });

    const glow = document.createElement('span');
    glow.className = 'spotlight';
    glow.setAttribute('aria-hidden', 'true');
    card.appendChild(glow);

    const head = document.createElement('header');
    head.className = 'niche-head';

    const name = document.createElement('h2');
    name.textContent = summary.name;
    head.appendChild(name);

    if (summary.top) {
      const peak = document.createElement('p');
      peak.className = 'niche-peak is-' + RadarCore.outlierTier(summary.top.outlier);
      const peakLabel = document.createElement('span');
      peakLabel.textContent = 'Pico';
      const peakValue = document.createElement('strong');
      peakValue.textContent = formatOutlier(summary.top.outlier);
      peak.appendChild(peakLabel);
      peak.appendChild(peakValue);
      head.appendChild(peak);
    }
    card.appendChild(head);

    const desc = document.createElement('p');
    desc.className = 'niche-desc';
    desc.textContent = summary.description == null ? '' : String(summary.description);
    card.appendChild(desc);

    const stats = document.createElement('p');
    stats.className = 'niche-stats';
    stats.textContent = nicheStatsText(summary.count, summary.outliers3x);
    card.appendChild(stats);

    const pct = summary.count > 0 ? Math.round((summary.outliers3x / summary.count) * 100) : 0;
    const meter = document.createElement('div');
    meter.className = 'niche-meter';
    meter.setAttribute('role', 'img');
    meter.setAttribute('aria-label', pct + '% dos vídeos do nicho são outliers de 3× ou mais');
    const fill = document.createElement('span');
    fill.style.width = pct + '%';
    meter.appendChild(fill);
    card.appendChild(meter);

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
    const arrow = createIcon(ARROW_RIGHT_ICON);
    arrow.setAttribute('width', '16');
    arrow.setAttribute('height', '16');
    arrow.classList.add('btn-arrow');
    see.appendChild(arrow);
    see.addEventListener('click', function () {
      openNicheInRadar(summary.id);
    });
    card.appendChild(see);

    return card;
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
    summaries.forEach(function (summary, index) {
      fragment.appendChild(createNicheCard(summary, index));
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

  // ---- Hover spotlight (ponteiro fino) ---------------------------------------

  function attachSpotlight(container) {
    if (!container || typeof window.matchMedia !== 'function') return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    container.addEventListener('pointermove', function (event) {
      const target = event.target;
      const card = target && typeof target.closest === 'function'
        ? target.closest('.card, .niche-card')
        : null;
      if (!card || !container.contains(card)) return;
      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      card.style.setProperty('--mx', (((event.clientX - rect.left) / rect.width) * 100).toFixed(1) + '%');
      card.style.setProperty('--my', (((event.clientY - rect.top) / rect.height) * 100).toFixed(1) + '%');
    });
  }

  // ---- Boot ------------------------------------------------------------------

  renderStatus();
  hydrateState();
  [formatEl, periodEl, outlierEl, subsEl, sortEl].forEach(enhanceSelect);
  bindRadarControls();
  bindSavedControls();
  syncFilterControls();
  updateSavedBadge();
  updateRestoreHidden();

  if (scopeCanvas) scopeController = createScopeController(scopeCanvas);
  attachSpotlight(gridEl);
  attachSpotlight(savedGridEl);
  attachSpotlight(nichesGridEl);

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

  window.setTimeout(function () {
    document.body.classList.remove('is-booting');
  }, 1600);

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
