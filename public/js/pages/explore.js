/**
 * LUXORA Property Exploration Page Controller (Vanilla JS)
 */
(function () {
  const FILTER_FIELDS = [
    'q',
    'city',
    'locality',
    'type',
    'category',
    'minBudget',
    'maxBudget',
    'minArea',
    'maxArea',
    'bhk',
    'furnishing',
  ];

  let currentPage = 1;

  function saveSearchActivity(params) {
    const state = window.LuxoraAuth.getState();
    const userId = state?.user?.id || 'guest';
    const key = `luxora_search_activity_${userId}`;

    const summaryParts = [];
    if (params.get('type')) summaryParts.push(params.get('type') === 'rent' ? 'Rent' : 'Buy');
    if (params.get('category')) summaryParts.push(window.LuxoraUI.formatCategoryLabel(params.get('category')));
    if (params.get('bhk')) summaryParts.push(`${params.get('bhk')} BHK`);
    if (params.get('city')) summaryParts.push(params.get('city'));
    if (params.get('locality')) summaryParts.push(params.get('locality'));
    if (params.get('maxBudget')) {
      summaryParts.push(`Under ${window.LuxoraUI.formatPriceINR(params.get('maxBudget'))}`);
    }
    if (params.get('q')) summaryParts.push(`"${params.get('q')}"`);

    if (summaryParts.length === 0) return;

    const entry = {
      label: summaryParts.join(' • '),
      query: params.toString(),
      timestamp: new Date().toISOString(),
    };

    try {
      const existing = JSON.parse(localStorage.getItem(key) || '[]');
      const deduped = [entry, ...existing.filter((item) => item.query !== entry.query)].slice(0, 8);
      localStorage.setItem(key, JSON.stringify(deduped));
    } catch (_ignore) {
      // Ignore storage quota errors
    }
  }

  function syncFormFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const form = document.getElementById('explore-filter-form');
    const sortSelect = document.getElementById('filter-sort');
    if (!form) return;

    FILTER_FIELDS.forEach((field) => {
      const el = form.elements.namedItem(field);
      if (el) el.value = params.get(field) || '';
    });

    if (sortSelect) {
      sortSelect.value = params.get('sort') || 'newest';
    }

    currentPage = Math.max(1, Number(params.get('page')) || 1);
  }

  function buildParamsFromForm(page = 1) {
    const form = document.getElementById('explore-filter-form');
    const sortSelect = document.getElementById('filter-sort');
    const params = new URLSearchParams();

    FILTER_FIELDS.forEach((field) => {
      const val = form?.elements.namedItem(field)?.value?.trim();
      if (val) params.set(field, val);
    });

    if (sortSelect && sortSelect.value && sortSelect.value !== 'newest') {
      params.set('sort', sortSelect.value);
    }

    if (page > 1) {
      params.set('page', String(page));
    }

    return params;
  }

  function renderEmptyState(supabaseReady) {
    const message = supabaseReady
      ? 'No active properties matched your filters right now. Try adjusting your budget, area, or city.'
      : 'Supabase database tables are not configured yet. Configure .env and run docs/database-schema.sql to load live listings.';

    return `
      <div class="empty-state-card" style="grid-column: 1 / -1;">
        <h3>No Matching Properties Found</h3>
        <p>${message}</p>
        <button type="button" class="btn btn-outline" id="empty-reset-btn">Clear Filters</button>
      </div>
    `;
  }

  function renderPagination(total, page, limit) {
    const container = document.getElementById('explore-pagination');
    if (!container) return;
    const totalPages = Math.ceil(total / limit);
    if (totalPages <= 1) {
      container.innerHTML = '';
      return;
    }

    container.innerHTML = `
      <button type="button" class="btn btn-outline btn-sm" id="prev-page-btn" ${page <= 1 ? 'disabled' : ''}>
        &larr; Previous
      </button>
      <span style="align-self: center; font-size: 0.9rem; color: var(--color-text-secondary);">
        Page ${page} of ${totalPages}
      </span>
      <button type="button" class="btn btn-outline btn-sm" id="next-page-btn" ${page >= totalPages ? 'disabled' : ''}>
        Next &rarr;
      </button>
    `;

    document.getElementById('prev-page-btn')?.addEventListener('click', () => loadProperties(page - 1));
    document.getElementById('next-page-btn')?.addEventListener('click', () => loadProperties(page + 1));
  }

  function renderActiveFilterPills(params) {
    const container = document.getElementById('explore-active-filters');
    if (!container) return;

    const labels = {
      q: 'Keyword',
      city: 'City',
      locality: 'Locality',
      type: 'Type',
      category: 'Category',
      minBudget: 'Min ₹',
      maxBudget: 'Max ₹',
      minArea: 'Min Sq.ft',
      maxArea: 'Max Sq.ft',
      bhk: 'BHK',
      furnishing: 'Furnishing',
    };

    const chips = [];
    FILTER_FIELDS.forEach((key) => {
      const val = params.get(key);
      if (val) {
        chips.push(`
          <span class="filter-pill-chip">
            <span>${labels[key] || key}: ${window.LuxoraUI.escapeHtml(val)}</span>
            <button type="button" data-clear-filter="${key}" aria-label="Remove ${labels[key] || key}">
              &times;
            </button>
          </span>
        `);
      }
    });

    container.innerHTML = chips.join('');
    container.querySelectorAll('[data-clear-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-clear-filter');
        const form = document.getElementById('explore-filter-form');
        const fieldEl = form?.elements.namedItem(key);
        if (fieldEl) fieldEl.value = '';
        loadProperties(1);
      });
    });
  }

  async function loadProperties(page = 1, { recordHistory = false } = {}) {
    const grid = document.getElementById('explore-results-grid');
    const countEl = document.getElementById('explore-results-count');
    if (!grid || !countEl) return;

    const params = buildParamsFromForm(page);
    const queryStr = params.toString();
    const newUrl = queryStr ? `/explore?${queryStr}` : '/explore';
    window.history.replaceState({}, '', newUrl);
    renderActiveFilterPills(params);

    if (recordHistory) {
      saveSearchActivity(params);
    }

    countEl.textContent = 'Searching properties...';

    try {
      const result = await window.LuxoraAPI.get(`/api/properties?${queryStr}`);
      currentPage = result.page || 1;
      countEl.textContent = `${result.total} active ${result.total === 1 ? 'property' : 'properties'} found`;

      if (!result.items || result.items.length === 0) {
        grid.innerHTML = renderEmptyState(result.supabaseReady);
        document.getElementById('empty-reset-btn')?.addEventListener('click', resetFilters);
      } else {
        grid.innerHTML = result.items.map(window.LuxoraUI.renderPropertyCard).join('');
        await window.LuxoraActions.bindPropertyCardActions(grid);
      }

      renderPagination(result.total, result.page, result.limit);
    } catch (err) {
      countEl.textContent = 'Unable to load properties';
      grid.innerHTML = `
        <div class="empty-state-card" style="grid-column: 1 / -1;">
          <h3>Could Not Load Listings</h3>
          <p>${window.LuxoraUI.escapeHtml(err.message)}</p>
        </div>
      `;
    }
  }

  function resetFilters() {
    const form = document.getElementById('explore-filter-form');
    const sortSelect = document.getElementById('filter-sort');
    form?.reset();
    if (sortSelect) sortSelect.value = 'newest';
    loadProperties(1);
  }

  async function runAiSmartSearch(queryText) {
    const grid = document.getElementById('explore-results-grid');
    const countEl = document.getElementById('explore-results-count');
    const banner = document.getElementById('ai-search-banner');
    const form = document.getElementById('explore-filter-form');
    if (!grid || !countEl) return;

    countEl.textContent = 'Running Smart Property Search...';
    if (banner) banner.hidden = true;

    try {
      const res = await window.LuxoraAPI.post('/api/ai/search', { query: queryText });
      form?.reset();
      FILTER_FIELDS.forEach((field) => {
        const el = form?.elements.namedItem(field);
        if (el && res.extractedFilters?.[field]) {
          el.value = String(res.extractedFilters[field]);
        }
      });

      const params = buildParamsFromForm(1);
      renderActiveFilterPills(params);

      if (banner) {
        banner.hidden = false;
        banner.className = `auth-alert ${res.aiConfigured ? 'auth-alert--success' : 'auth-alert--info'}`;
        banner.textContent = `${res.mode === 'gemini' ? 'Gemini AI Search' : 'Structured Search Fallback'}: ${res.note}`;
      }

      countEl.textContent = `${res.total} active ${res.total === 1 ? 'property' : 'properties'} matched`;
      if (!res.items || res.items.length === 0) {
        grid.innerHTML = renderEmptyState(res.supabaseReady);
        document.getElementById('empty-reset-btn')?.addEventListener('click', resetFilters);
      } else {
        grid.innerHTML = res.items.map(window.LuxoraUI.renderPropertyCard).join('');
        await window.LuxoraActions.bindPropertyCardActions(grid);
      }
      renderPagination(res.total, res.page, res.limit);
    } catch (err) {
      if (banner) {
        banner.hidden = false;
        banner.className = 'auth-alert auth-alert--error';
        banner.textContent = err.message || 'Smart Search failed.';
      }
      countEl.textContent = 'Smart Search could not complete';
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    window.LuxoraUI.renderNavbar('explore');
    window.LuxoraUI.renderFooter();
    await window.LuxoraAuth.init('explore');

    const aiQueryParam = new URLSearchParams(window.location.search).get('aiQuery');
    const aiInput = document.getElementById('ai-smart-query');
    if (aiQueryParam) {
      if (aiInput) aiInput.value = aiQueryParam;
      await runAiSmartSearch(aiQueryParam);
    } else {
      syncFormFromUrl();
      await loadProperties(currentPage, { recordHistory: Boolean(window.location.search) });
    }

    document.getElementById('ai-smart-search-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = (aiInput?.value || '').trim();
      if (!q) {
        loadProperties(1);
        return;
      }
      runAiSmartSearch(q);
    });

    document.getElementById('explore-filter-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      loadProperties(1, { recordHistory: true });
    });

    document.getElementById('filter-sort')?.addEventListener('change', () => {
      loadProperties(1);
    });

    document.getElementById('reset-filters-btn')?.addEventListener('click', resetFilters);
  });
})();
