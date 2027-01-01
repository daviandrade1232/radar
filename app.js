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

  const state = {
    view: null,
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

    // Ganchos das Tasks 7–8 (render das views):
    // if (next === 'radar') { renderStats(); renderChips(); renderFeed({ animate: true }); }
    // if (next === 'nichos') renderNichos();
    // if (next === 'salvos') renderSalvos();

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

  const initialRoute = parseRoute(location.hash);
  if (!initialRoute && location.hash !== '#/radar') {
    try {
      location.replace(ROUTE_HASH.radar);
    } catch (err) {
      // Hash não pôde ser normalizado (ex.: file:// restrito); a view padrão abaixo cobre.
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
