/**
 * LUXORA Favourites Page Controller (Vanilla JS)
 */
(function () {
  function renderEmptyState() {
    return `
      <div class="empty-state-card" style="grid-column: 1 / -1;">
        <h3>No Saved Properties Yet</h3>
        <p>Browse active listings on Explore Properties and click Save to build your shortlist.</p>
        <a href="/explore" class="btn btn-primary btn-sm">Explore Properties</a>
      </div>
    `;
  }

  async function loadFavourites() {
    const grid = document.getElementById('favourites-grid');
    if (!grid) return;

    grid.innerHTML = '<p style="color: var(--color-text-secondary);">Loading saved properties...</p>';

    try {
      const res = await window.LuxoraAPI.get('/api/favourites');
      if (!res.items || res.items.length === 0) {
        grid.innerHTML = renderEmptyState();
        return;
      }

      grid.innerHTML = res.items.map(window.LuxoraUI.renderPropertyCard).join('');
      await window.LuxoraActions.bindPropertyCardActions(grid, {
        onFavouriteChange: (_id, isNowSaved) => {
          if (!isNowSaved) {
            loadFavourites();
          }
        },
      });
    } catch (err) {
      grid.innerHTML = `
        <div class="empty-state-card" style="grid-column: 1 / -1;">
          <h3>Unable to Load Favourites</h3>
          <p>${window.LuxoraUI.escapeHtml(err.message)}</p>
        </div>
      `;
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    window.LuxoraUI.renderNavbar('favourites');
    window.LuxoraUI.renderFooter();

    const state = await window.LuxoraAuth.requireRole(['buyer'], 'favourites');
    if (!state) return;

    await loadFavourites();
  });
})();
