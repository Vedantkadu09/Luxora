/**
 * LUXORA Seller Dashboard Controller (Vanilla JS)
 */
(function () {
  function renderRecentListings(listings) {
    const container = document.getElementById('seller-recent-listings');
    if (!container) return;

    if (!listings || listings.length === 0) {
      container.innerHTML = `
        <div class="empty-state-card">
          <h3>No Properties Listed Yet</h3>
          <p>Publish your first residential, commercial, or land listing to start receiving buyer enquiries.</p>
          <a href="/add-property" class="btn btn-primary btn-sm">+ Add New Property</a>
        </div>
      `;
      return;
    }

    container.innerHTML = listings
      .map((item) => {
        const price = window.LuxoraUI.formatPriceINR(
          item.listing_type === 'rent' ? item.monthly_rent : item.asking_price,
          item.listing_type
        );
        return `
          <article class="enquiry-mini-item">
            <div>
              <strong>${window.LuxoraUI.escapeHtml(item.title)}</strong>
              <div style="font-size: 0.86rem; color: var(--color-text-secondary); margin-top: 2px;">
                ${window.LuxoraUI.escapeHtml(item.locality)}, ${window.LuxoraUI.escapeHtml(item.city)} &bull; ${price}
              </div>
            </div>
            <div style="display: flex; align-items: center; gap: 10px;">
              <span class="badge badge-gold">${window.LuxoraUI.escapeHtml(item.status)}</span>
              <a href="/edit-property?id=${encodeURIComponent(item.id)}" class="btn btn-outline btn-sm">
                Edit
              </a>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderRecentEnquiries(enquiries) {
    const container = document.getElementById('seller-recent-enquiries');
    if (!container) return;

    if (!enquiries || enquiries.length === 0) {
      container.innerHTML = `
        <div class="empty-state-card">
          <h3>No Buyer Enquiries Yet</h3>
          <p>Enquiries submitted by interested buyers on your listings will appear here.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = enquiries
      .map(
        (enq) => `
        <article class="enquiry-mini-item">
          <div>
            <strong>${window.LuxoraUI.escapeHtml(enq.property?.title || 'Property Listing')}</strong>
            <div style="font-size: 0.86rem; color: var(--color-text-secondary); margin-top: 2px;">
              From: ${window.LuxoraUI.escapeHtml(enq.buyer?.full_name || enq.buyer?.email || 'Buyer')}
              ${enq.contact_phone ? ` • ${window.LuxoraUI.escapeHtml(enq.contact_phone)}` : ''}
            </div>
            <p style="font-size: 0.88rem; margin-top: 6px;">${window.LuxoraUI.escapeHtml(enq.message)}</p>
          </div>
          <span class="badge badge-navy">${window.LuxoraUI.escapeHtml(enq.status)}</span>
        </article>
      `
      )
      .join('');
  }

  document.addEventListener('DOMContentLoaded', async () => {
    window.LuxoraUI.renderNavbar('dashboard');
    window.LuxoraUI.renderFooter();

    const state = await window.LuxoraAuth.requireRole(['seller'], 'dashboard');
    if (!state) return;

    const welcomeEl = document.getElementById('seller-welcome-title');
    if (welcomeEl) {
      welcomeEl.textContent = `Welcome, ${state.profile.full_name || state.user.email}`;
    }

    try {
      const data = await window.LuxoraAPI.get('/api/seller/dashboard');
      document.getElementById('seller-kpi-total').textContent = String(data.stats?.totalListings ?? 0);
      document.getElementById('seller-kpi-active').textContent = String(data.stats?.activeListings ?? 0);
      document.getElementById('seller-kpi-pending').textContent = String(data.stats?.pendingListings ?? 0);
      document.getElementById('seller-kpi-sold').textContent = String(data.stats?.soldRentedListings ?? 0);
      document.getElementById('seller-kpi-enquiries').textContent = String(data.stats?.totalEnquiries ?? 0);

      renderRecentListings(data.recentListings);
      renderRecentEnquiries(data.recentEnquiries);
    } catch (err) {
      window.LuxoraUI.showToast(err.message || 'Could not load Seller Dashboard.');
    }
  });
})();
