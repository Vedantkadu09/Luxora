/**
 * LUXORA Property Comparison Controller (Vanilla JS)
 */
(function () {
  function renderEmptyCompare() {
    return `
      <div class="empty-state-card">
        <h3>No Properties Selected for Comparison</h3>
        <p>Select up to 4 listings from Explore Properties or Property Details to compare them side by side.</p>
        <a href="/explore" class="btn btn-primary btn-sm">Explore Properties</a>
      </div>
    `;
  }

  function renderComparisonTable(data) {
    const items = data.items || [];
    const highlights = data.highlights || {};

    if (items.length === 0) {
      return renderEmptyCompare();
    }

    const headerCols = items
      .map((item) => {
        const isBestValue = highlights.bestValueId === item.id;
        const isLargest = highlights.largestAreaId === item.id;
        return `
          <th>
            <div class="compare-prop-header">
              <img src="${window.LuxoraUI.escapeHtml(item.primaryImage)}" alt="${window.LuxoraUI.escapeHtml(item.title)}" />
              <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px;">
                ${isBestValue ? '<span class="badge badge-gold">Best Price / Sq.ft</span>' : ''}
                ${isLargest ? '<span class="badge badge-navy">Largest Area</span>' : ''}
              </div>
              <div style="font-family: var(--font-display); font-size: 1.25rem; color: var(--color-navy-900); margin-bottom: 8px;">
                ${window.LuxoraUI.escapeHtml(item.title)}
              </div>
              <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                <a href="/property-details?id=${encodeURIComponent(item.id)}" class="btn btn-primary btn-sm">
                  View
                </a>
                <button
                  type="button"
                  class="btn btn-outline btn-sm"
                  data-remove-compare="${window.LuxoraUI.escapeHtml(item.id)}"
                >
                  Remove
                </button>
              </div>
            </div>
          </th>
        `;
      })
      .join('');

    const rows = [
      {
        label: 'Price / Rent',
        render: (p) =>
          `<strong>${window.LuxoraUI.formatPriceINR(p.effectivePrice, p.listing_type)}</strong>`,
      },
      {
        label: 'Price / Sq.ft',
        render: (p) =>
          p.pricePerSqft ? `₹${p.pricePerSqft.toLocaleString('en-IN')} / sq.ft` : '—',
      },
      {
        label: 'Listing Type',
        render: (p) => (p.listing_type === 'rent' ? 'For Rent' : 'For Sale'),
      },
      {
        label: 'Category',
        render: (p) => window.LuxoraUI.escapeHtml(window.LuxoraUI.formatCategoryLabel(p.category)),
      },
      {
        label: 'Location',
        render: (p) =>
          `${window.LuxoraUI.escapeHtml(p.locality)}, ${window.LuxoraUI.escapeHtml(p.city)}`,
      },
      {
        label: 'Area',
        render: (p) => `${Number(p.area_sqft || 0).toLocaleString('en-IN')} sq.ft`,
      },
      {
        label: 'BHK / Config',
        render: (p) =>
          p.category === 'residential' && Number(p.bhk) > 0
            ? `${p.bhk} BHK`
            : window.LuxoraUI.formatCategoryLabel(p.category),
      },
      {
        label: 'Bathrooms',
        render: (p) => String(p.bathrooms ?? 0),
      },
      {
        label: 'Furnishing',
        render: (p) =>
          window.LuxoraUI.escapeHtml(window.LuxoraUI.formatFurnishingLabel(p.furnishing_status)),
      },
      {
        label: 'Amenities',
        render: (p) => {
          const list = Array.isArray(p.amenities) ? p.amenities : [];
          return list.length > 0
            ? list.map((a) => window.LuxoraUI.escapeHtml(a)).join(', ')
            : '—';
        },
      },
      {
        label: 'RERA ID',
        render: (p) => window.LuxoraUI.escapeHtml(p.rera_id || 'Not specified'),
      },
    ];

    const bodyRows = rows
      .map(
        (row) => `
        <tr>
          <th class="compare-metric-label" scope="row">${row.label}</th>
          ${items.map((item) => `<td>${row.render(item)}</td>`).join('')}
        </tr>
      `
      )
      .join('');

    return `
      <div class="compare-table-wrap">
        <table class="compare-table">
          <thead>
            <tr>
              <th class="compare-metric-label">Specification</th>
              ${headerCols}
            </tr>
          </thead>
          <tbody>
            ${bodyRows}
          </tbody>
        </table>
      </div>
    `;
  }

  async function loadComparison() {
    const root = document.getElementById('compare-root');
    if (!root) return;

    const urlIds = new URLSearchParams(window.location.search).get('ids');
    const ids = urlIds
      ? urlIds.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 4)
      : window.LuxoraActions.getCompareIds();

    if (ids.length === 0) {
      root.innerHTML = renderEmptyCompare();
      return;
    }

    root.innerHTML = '<p style="color: var(--color-text-secondary);">Loading comparison...</p>';

    try {
      const data = await window.LuxoraAPI.get(
        `/api/properties/compare?ids=${encodeURIComponent(ids.join(','))}`
      );
      root.innerHTML = renderComparisonTable(data);

      root.querySelectorAll('[data-remove-compare]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const removeId = btn.getAttribute('data-remove-compare');
          const remaining = window.LuxoraActions
            .getCompareIds()
            .filter((id) => id !== removeId);
          window.LuxoraActions.setCompareIds(remaining);
          loadComparison();
        });
      });
    } catch (err) {
      root.innerHTML = `
        <div class="empty-state-card">
          <h3>Unable to Load Comparison</h3>
          <p>${window.LuxoraUI.escapeHtml(err.message)}</p>
        </div>
      `;
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    window.LuxoraUI.renderNavbar('compare');
    window.LuxoraUI.renderFooter();
    await window.LuxoraAuth.init('compare');

    document.getElementById('clear-compare-btn')?.addEventListener('click', () => {
      window.LuxoraActions.setCompareIds([]);
      const panel = document.getElementById('ai-compare-panel');
      if (panel) panel.hidden = true;
      loadComparison();
      window.LuxoraUI.showToast('Comparison cleared.');
    });

    document.getElementById('ai-compare-btn')?.addEventListener('click', async () => {
      const btn = document.getElementById('ai-compare-btn');
      const panel = document.getElementById('ai-compare-panel');
      const urlIds = new URLSearchParams(window.location.search).get('ids');
      const ids = urlIds
        ? urlIds.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 4)
        : window.LuxoraActions.getCompareIds();

      if (ids.length < 2) {
        window.LuxoraUI.showToast('Select at least 2 properties for AI Smart Comparison.');
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Analyzing...';

      try {
        const res = await window.LuxoraAPI.post('/api/ai/compare', { ids });
        if (panel) {
          panel.hidden = false;
          panel.innerHTML = `
            <span class="eyebrow">PropTech AI Comparison (${window.LuxoraUI.escapeHtml(res.model || 'AI')})</span>
            <h2 style="font-size: 1.55rem; color: var(--color-navy-900); margin-bottom: 10px;">Smart Property Comparison</h2>
            <p style="white-space: pre-line; line-height: 1.7; color: var(--color-text-primary);">${window.LuxoraUI.escapeHtml(res.analysis)}</p>
          `;
        }
      } catch (err) {
        if (panel) {
          panel.hidden = false;
          panel.innerHTML = `
            <span class="eyebrow">AI Setup Required</span>
            <p style="color: var(--color-text-secondary);">${window.LuxoraUI.escapeHtml(err.message)}</p>
          `;
        }
      } finally {
        btn.disabled = false;
        btn.textContent = 'AI Smart Analysis';
      }
    });

    await loadComparison();
  });
})();
