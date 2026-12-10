/**
 * LUXORA My Listings Page Controller (Vanilla JS)
 */
(function () {
  let activeStatus = 'all';

  function renderListings(items) {
    const container = document.getElementById('my-listings-container');
    if (!container) return;

    if (!items || items.length === 0) {
      container.innerHTML = `
        <div class="empty-state-card">
          <h3>No Listings in This View</h3>
          <p>Add a new property or switch status filters to see your listings.</p>
          <a href="/add-property" class="btn btn-primary btn-sm">+ Add New Property</a>
        </div>
      `;
      return;
    }

    container.innerHTML = items
      .map((item) => {
        const price = window.LuxoraUI.formatPriceINR(
          item.listing_type === 'rent' ? item.monthly_rent : item.asking_price,
          item.listing_type
        );
        const toggleNextStatus = item.status === 'active' ? 'inactive' : 'active';
        const toggleLabel = item.status === 'active' ? 'Deactivate' : 'Activate';

        return `
          <article class="seller-listing-row" data-listing-id="${window.LuxoraUI.escapeHtml(item.id)}">
            <img
              src="${window.LuxoraUI.escapeHtml(item.primaryImage)}"
              alt="${window.LuxoraUI.escapeHtml(item.title)}"
              class="seller-listing-thumb"
            />
            <div>
              <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 6px;">
                <span class="badge badge-gold">${window.LuxoraUI.escapeHtml(item.status)}</span>
                <span class="badge badge-navy">${item.listing_type === 'rent' ? 'For Rent' : 'For Sale'}</span>
                <span style="font-size: 0.82rem; color: var(--color-text-muted);">
                  ${window.LuxoraUI.formatCategoryLabel(item.category)}
                </span>
              </div>
              <h3 style="font-size: 1.45rem; color: var(--color-navy-900); margin-bottom: 4px;">
                ${window.LuxoraUI.escapeHtml(item.title)}
              </h3>
              <p style="font-size: 0.9rem; color: var(--color-text-secondary); margin-bottom: 6px;">
                ${window.LuxoraUI.escapeHtml(item.locality)}, ${window.LuxoraUI.escapeHtml(item.city)} &bull;
                <strong>${price}</strong> &bull;
                ${Number(item.area_sqft || 0).toLocaleString('en-IN')} sq.ft
              </p>
            </div>
            <div class="seller-listing-actions">
              <a href="/property-details?id=${encodeURIComponent(item.id)}" class="btn btn-outline btn-sm">
                View
              </a>
              <a href="/edit-property?id=${encodeURIComponent(item.id)}" class="btn btn-outline btn-sm">
                Edit
              </a>
              <button
                type="button"
                class="btn btn-outline btn-sm"
                data-status-action="${toggleNextStatus}"
                data-id="${window.LuxoraUI.escapeHtml(item.id)}"
              >
                ${toggleLabel}
              </button>
              ${
                item.status !== 'sold_rented'
                  ? `<button
                      type="button"
                      class="btn btn-primary btn-sm"
                      data-status-action="sold_rented"
                      data-id="${window.LuxoraUI.escapeHtml(item.id)}"
                    >
                      Mark ${item.listing_type === 'rent' ? 'Rented' : 'Sold'}
                    </button>`
                  : ''
              }
              <button
                type="button"
                class="btn btn-outline btn-sm"
                style="color: var(--color-danger); border-color: rgba(158, 51, 51, 0.35);"
                data-delete-id="${window.LuxoraUI.escapeHtml(item.id)}"
              >
                Delete
              </button>
            </div>
          </article>
        `;
      })
      .join('');

    container.querySelectorAll('[data-status-action]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const nextStatus = btn.getAttribute('data-status-action');
        try {
          await window.LuxoraAPI.patch(`/api/seller/listings/${encodeURIComponent(id)}/status`, {
            status: nextStatus,
          });
          window.LuxoraUI.showToast(`Listing updated to "${nextStatus}".`);
          await loadMyListings();
        } catch (err) {
          window.LuxoraUI.showToast(err.message || 'Status update failed.');
        }
      });
    });

    container.querySelectorAll('[data-delete-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-delete-id');
        if (!window.confirm('Are you sure you want to permanently delete this listing?')) {
          return;
        }
        try {
          await window.LuxoraAPI.delete(`/api/seller/listings/${encodeURIComponent(id)}`);
          window.LuxoraUI.showToast('Property listing deleted.');
          await loadMyListings();
        } catch (err) {
          window.LuxoraUI.showToast(err.message || 'Delete failed.');
        }
      });
    });
  }

  async function loadMyListings() {
    const container = document.getElementById('my-listings-container');
    if (container) container.innerHTML = '<p style="color: var(--color-text-secondary);">Loading listings...</p>';

    try {
      const res = await window.LuxoraAPI.get(
        `/api/seller/listings?status=${encodeURIComponent(activeStatus)}`
      );
      renderListings(res.items);
    } catch (err) {
      window.LuxoraUI.showToast(err.message || 'Could not load your listings.');
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    window.LuxoraUI.renderNavbar('my-listings');
    window.LuxoraUI.renderFooter();

    const state = await window.LuxoraAuth.requireRole(['seller'], 'my-listings');
    if (!state) return;

    document.querySelectorAll('#my-listings-tabs .status-tab-btn').forEach((tab) => {
      tab.addEventListener('click', () => {
        document
          .querySelectorAll('#my-listings-tabs .status-tab-btn')
          .forEach((t) => t.classList.remove('is-active'));
        tab.classList.add('is-active');
        activeStatus = tab.getAttribute('data-status') || 'all';
        loadMyListings();
      });
    });

    await loadMyListings();
  });
})();
