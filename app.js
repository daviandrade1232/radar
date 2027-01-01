(function () {
  'use strict';

  const data = window.RADAR_DATA;
  const main = document.getElementById('conteudo');

  const ROUTES = ['radar', 'nichos', 'salvos'];
  const ROUTE_TITLES = {
    radar: 'Spectrefinder — animação 2D e 3D em alta',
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

  // ---- Aba Sinais: estatísticas, chips, filtros, feed e cards ----------------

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
  const spectreCanvas = document.getElementById('spectre-canvas');
  const spectrePeakEl = document.getElementById('spectre-peak');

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
      { label: 'Sinais no espectro', value: totals.videos },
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

  // ---- Espectro (canvas) -----------------------------------------------------

  let spectreController = null;

  function createSpectreController(canvas) {
    if (!canvas || typeof canvas.getContext !== 'function') return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const TAU = Math.PI * 2;
    const BASE = 320; // unidade de desenho; o canvas escala junto com o CSS
    const GOLD_LIGHT = '217, 183, 100';
    const ECTO = '111, 230, 201';

    function seededRandom(seed) {
      let a = seed;
      return function () {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    const random = seededRandom(0x5ec7e);

    const stars = [
      { x: 50, y: 68, r: 7, teal: true, ph: 0.2 },
      { x: 286, y: 84, r: 5, teal: false, ph: 1.7 },
      { x: 282, y: 226, r: 4.2, teal: true, ph: 3.1 },
      { x: 54, y: 216, r: 3.2, teal: false, ph: 4.4 },
      { x: 254, y: 36, r: 2.8, teal: false, ph: 2.4 },
      { x: 96, y: 30, r: 2.4, teal: true, ph: 5.2 },
    ];

    const dust = [];
    for (let i = 0; i < 30; i += 1) {
      dust.push({
        x: (random() * 2 - 1) * 128,
        phase: random() * TAU,
        speed: 0.03 + random() * 0.045,
        wobble: 6 + random() * 14,
        size: 0.7 + random() * 1.5,
        gold: random() < 0.68,
        bright: random() < 0.28,
        soft: random() < 0.2,
        offset: random() * 300,
      });
    }

    const puffs = [
      { x: -30, ph: 0.3, r: 16, sp: 1.0 },
      { x: 4, ph: 2.2, r: 20, sp: 0.8 },
      { x: 34, ph: 4.1, r: 14, sp: 1.15 },
    ];

    let cssSize = 0;
    let dpr = 1;
    let rafId = 0;
    let lastTs = 0;
    let elapsed = 1150; // abre já com a pose "de pé" (olhos abertos)
    let visible = true;
    let lookX = 0;
    let lookY = 0;
    let targetLookX = 0;
    let targetLookY = 0;
    let pointerBound = false;

    function rgba(rgb, alpha) {
      return 'rgba(' + rgb + ', ' + alpha.toFixed(3) + ')';
    }

    function drawSpark(x, y, r, alpha) {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(r * 0.14, -r * 0.14, r, 0);
      ctx.quadraticCurveTo(r * 0.14, r * 0.14, 0, r);
      ctx.quadraticCurveTo(-r * 0.14, r * 0.14, -r, 0);
      ctx.quadraticCurveTo(-r * 0.14, -r * 0.14, 0, -r);
      ctx.fill();
      ctx.restore();
    }

    // Silhueta do espectro (lençol com três lóbulos), em coordenadas locais.
    function bodyPath(t) {
      const w1 = Math.sin(t * 1.8) * 3.2;
      const w2 = Math.sin(t * 1.8 + 1.1) * 3.2;
      const w3 = Math.sin(t * 1.8 + 2.2) * 3.2;
      ctx.beginPath();
      ctx.moveTo(-54, 6);
      ctx.bezierCurveTo(-66, -26, -64, -62, -46, -88);
      ctx.bezierCurveTo(-35, -104, -18, -113, 0, -113);
      ctx.bezierCurveTo(18, -113, 35, -104, 46, -88);
      ctx.bezierCurveTo(64, -62, 66, -26, 54, 6);
      ctx.bezierCurveTo(54, 34, 62, 62, 62, 84);
      ctx.bezierCurveTo(60 + w1, 108, 24 + w1, 118, 21, 86);
      ctx.bezierCurveTo(19 + w2, 116, -19 + w2, 116, -21, 86);
      ctx.bezierCurveTo(-24 + w3, 118, -60 + w3, 108, -62, 84);
      ctx.bezierCurveTo(-62, 62, -54, 34, -54, 6);
      ctx.closePath();
    }

    function draw(t) {
      if (!cssSize) return;
      const reduced = prefersReducedMotion();
      const lx = reduced ? 0 : lookX;
      const ly = reduced ? 0 : lookY;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssSize, cssSize);
      ctx.save();
      ctx.scale(cssSize / BASE, cssSize / BASE);

      const cx = 172;
      const gy = 132;
      const scale = 0.92;
      const bob = Math.sin(t * 1.25) * 5.5;
      const sway = Math.sin(t * 0.82) * 6.5 + Math.sin(t * 1.7 + 0.8) * 2;
      const ox = cx + sway;
      const oy = gy + bob;

      // Aura ectoplasma + hálito dourado na base
      const aura = ctx.createRadialGradient(cx + sway * 0.4, gy - 20, 10, cx + sway * 0.4, gy - 20, 185);
      aura.addColorStop(0, 'rgba(111, 230, 201, 0.16)');
      aura.addColorStop(0.42, 'rgba(111, 230, 201, 0.06)');
      aura.addColorStop(0.72, 'rgba(111, 230, 201, 0.02)');
      aura.addColorStop(1, 'rgba(111, 230, 201, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, BASE, BASE);
      const warm = ctx.createRadialGradient(cx, gy + 110, 0, cx, gy + 110, 110);
      warm.addColorStop(0, 'rgba(196, 160, 74, 0.075)');
      warm.addColorStop(1, 'rgba(196, 160, 74, 0)');
      ctx.fillStyle = warm;
      ctx.fillRect(0, gy + 10, BASE, BASE - gy - 10);

      // Estrelas de quatro pontas piscando de leve
      for (let i = 0; i < stars.length; i += 1) {
        const s = stars[i];
        const twinkle = 0.5 + 0.5 * Math.sin(t * 0.85 + s.ph);
        ctx.fillStyle = s.teal ? '#6FE6C9' : '#D6B86E';
        drawSpark(s.x, s.y, s.r * (0.82 + 0.18 * twinkle), 0.28 + 0.55 * twinkle);
      }

      // Poeira espectral subindo (dourada + ectoplasma)
      for (let i = 0; i < dust.length; i += 1) {
        const d = dust[i];
        const prog = ((t * d.speed + d.offset / 300) % 1 + 1) % 1;
        const y = 290 - prog * 275;
        const x = cx + d.x * 0.9 + Math.sin(t * 0.9 + d.phase) * d.wobble;
        const alpha = Math.sin(prog * Math.PI) * (d.bright ? 0.78 : 0.42);
        if (alpha <= 0.01) continue;
        const rgb = d.gold ? '216, 187, 118' : ECTO;
        if (d.soft) {
          const radius = d.size * 5;
          const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
          glow.addColorStop(0, rgba(rgb, alpha * 0.8));
          glow.addColorStop(1, rgba(rgb, 0));
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, TAU);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(x, y, d.size, 0, TAU);
          ctx.fillStyle = rgba(rgb, alpha);
          ctx.fill();
        }
      }

      // Eco do corpo atrás (dupla exposição espectral)
      const echoOffset = -Math.cos(t * 0.82) * 8 - 3;
      ctx.save();
      ctx.translate(cx + sway + echoOffset, oy);
      ctx.scale(scale, scale);
      bodyPath(t - 0.14);
      ctx.shadowColor = 'rgba(111, 230, 201, 0.35)';
      ctx.shadowBlur = 14;
      ctx.fillStyle = 'rgba(111, 230, 201, 0.16)';
      ctx.fill();
      ctx.restore();

      // Fiapos de fumaça que se soltam da barra
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);
      for (let i = 0; i < puffs.length; i += 1) {
        const pf = puffs[i];
        const cyc = ((t * 0.16 * pf.sp + pf.ph / TAU) % 1 + 1) % 1;
        const y = 100 + cyc * 42;
        const x = pf.x + Math.sin(t * 1.1 + pf.ph) * 7 + cyc * (pf.x > 0 ? 6 : -6);
        const alpha = Math.sin(cyc * Math.PI) * 0.2;
        const radius = pf.r * (0.7 + cyc * 0.8);
        const puff = ctx.createRadialGradient(x, y, 0, x, y, radius);
        puff.addColorStop(0, rgba(ECTO, alpha));
        puff.addColorStop(1, rgba(ECTO, 0));
        ctx.fillStyle = puff;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      // Corpo do espectro
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);

      bodyPath(t);
      ctx.save();
      ctx.shadowColor = 'rgba(111, 230, 201, 0.55)';
      ctx.shadowBlur = 34;
      ctx.fillStyle = 'rgba(111, 230, 201, 0.20)';
      ctx.fill();
      ctx.restore();

      bodyPath(t);
      const bodyGrad = ctx.createLinearGradient(-30, -114, 20, 112);
      bodyGrad.addColorStop(0, 'rgba(212, 253, 242, 0.84)');
      bodyGrad.addColorStop(0.18, 'rgba(156, 242, 222, 0.72)');
      bodyGrad.addColorStop(0.5, 'rgba(111, 230, 201, 0.52)');
      bodyGrad.addColorStop(0.78, 'rgba(84, 196, 170, 0.26)');
      bodyGrad.addColorStop(0.93, 'rgba(70, 170, 148, 0.07)');
      bodyGrad.addColorStop(1, 'rgba(70, 170, 148, 0)');
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // Luz interna, sombra de volume e brilho na borda superior esquerda
      ctx.save();
      bodyPath(t);
      ctx.clip();
      const hi = ctx.createRadialGradient(-26, -84, 0, -26, -84, 88);
      hi.addColorStop(0, 'rgba(240, 255, 250, 0.22)');
      hi.addColorStop(1, 'rgba(240, 255, 250, 0)');
      ctx.fillStyle = hi;
      ctx.fillRect(-80, -120, 160, 170);
      const core = ctx.createRadialGradient(6, -18, 6, 6, -18, 82);
      core.addColorStop(0, 'rgba(5, 32, 27, 0.26)');
      core.addColorStop(0.6, 'rgba(5, 32, 27, 0.10)');
      core.addColorStop(1, 'rgba(5, 32, 27, 0)');
      ctx.fillStyle = core;
      ctx.fillRect(-70, -100, 140, 200);
      ctx.strokeStyle = 'rgba(240, 255, 250, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-52, 2);
      ctx.bezierCurveTo(-63, -26, -61, -60, -44, -84);
      ctx.stroke();
      ctx.restore();

      // Olhos dourados: piscam, desviam o olhar e acompanham o ponteiro
      const cycle = (t % 5.2) / 5.2;
      let blink = 1;
      if (cycle > 0.94) {
        blink = Math.max(0.06, Math.abs(Math.cos(((cycle - 0.94) / 0.06) * Math.PI)));
      }
      const look = Math.sin(t * 0.55) * 1.6 + Math.sin(t * 1.27 + 1) * 0.6 + lx;
      const eyeY = -68 + Math.sin(t * 1.25 + 0.4) * 1.2 + ly;
      [-18.5, 18.5].forEach(function (ex, i) {
        ctx.save();
        ctx.translate(ex + look, eyeY);
        ctx.rotate(i === 0 ? -0.17 : 0.17);
        ctx.scale(1, blink);
        const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 26);
        halo.addColorStop(0, 'rgba(244, 206, 120, 0.46)');
        halo.addColorStop(1, 'rgba(244, 206, 120, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, TAU);
        ctx.fill();
        ctx.shadowColor = 'rgba(244, 206, 120, 0.95)';
        ctx.shadowBlur = 18;
        const eyeGrad = ctx.createLinearGradient(0, -13, 0, 12);
        eyeGrad.addColorStop(0, '#FFF1CC');
        eyeGrad.addColorStop(0.45, '#EFCB7C');
        eyeGrad.addColorStop(1, '#B98A31');
        ctx.fillStyle = eyeGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, 6.2, 12.6, 0, 0, TAU);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255, 246, 222, 0.55)';
        ctx.beginPath();
        ctx.ellipse(-1.2, -4.4, 1.5, 3, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();

      ctx.restore();
    }

    function drawStatic() {
      lookX = 0;
      lookY = 0;
      draw(1.15);
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const size = Math.round(Math.min(rect.width, rect.height));
      if (size < 24) return false;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (size !== cssSize || nextDpr !== dpr) {
        cssSize = size;
        dpr = nextDpr;
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
      }
      if (prefersReducedMotion()) {
        stop();
        drawStatic();
      } else if (!rafId) {
        draw(elapsed / 1000);
      }
      return true;
    }

    function frame(ts) {
      rafId = 0;
      if (!visible || document.hidden || prefersReducedMotion() || !cssSize) return;
      if (!lastTs) lastTs = ts;
      const dt = Math.min(64, Math.max(0, ts - lastTs));
      lastTs = ts;
      elapsed += dt;
      const ease = 1 - Math.exp(-dt / 140);
      lookX += (targetLookX - lookX) * ease;
      lookY += (targetLookY - lookY) * ease;
      draw(elapsed / 1000);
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
      targetLookX = 0;
      targetLookY = 0;
      if (prefersReducedMotion()) {
        stop();
        resize();
        drawStatic();
        return;
      }
      resize();
      if (visible && !document.hidden) start();
    }

    if (!pointerBound) {
      pointerBound = true;
      canvas.addEventListener('pointermove', function (event) {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2.4));
        const ny = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2.4));
        targetLookX = nx * 3.2;
        targetLookY = ny * 2.2;
      });
      canvas.addEventListener('pointerleave', function () {
        targetLookX = 0;
        targetLookY = 0;
      });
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

  function renderSpectre() {
    const top = topSignals(1);
    if (spectrePeakEl) {
      if (!top.length) {
        spectrePeakEl.textContent = '—';
        spectrePeakEl.className = 'spectre-peak';
      } else {
        spectrePeakEl.textContent = formatOutlier(top[0].outlier);
        spectrePeakEl.className = 'spectre-peak is-' + RadarCore.outlierTier(top[0].outlier);
      }
    }
    if (spectreController) spectreController.refresh();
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
      staleTag.textContent = 'fora dos sinais atuais';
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
      text.textContent = 'Você ocultou todos os vídeos do feed. Restaure os ocultos para voltar a ver os sinais.';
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
      text.textContent = 'Tente afrouxar o período ou o outlier mínimo — ou limpe os filtros para ver o espectro inteiro.';
      box.appendChild(title);
      box.appendChild(text);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn-primary';
      button.textContent = 'Limpar filtros';
      button.addEventListener('click', clearFilters);
      box.appendChild(button);
    } else {
      title.textContent = 'Silêncio no espectro';
      text.textContent = 'Sem vídeos no espectro agora — o robô roda todo dia.';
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
    renderSpectre();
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
    renderSpectre();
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
    'Você ainda não salvou nenhum vídeo. Toque no marcador de um card de Sinais para guardar ideias aqui.';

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
    see.textContent = 'Ver sinais';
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

  if (spectreCanvas) spectreController = createSpectreController(spectreCanvas);
  attachSpotlight(gridEl);
  attachSpotlight(savedGridEl);
  attachSpotlight(nichesGridEl);

  const initialRoute = parseRoute(location.hash);
  if (!initialRoute && location.hash !== '#/radar') {
    try {
      // replaceState não dispara hashchange, evitando render duplicado de Sinais no boot.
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
