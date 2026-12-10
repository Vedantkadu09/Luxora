/**
 * LUXORA Buyer Dashboard Controller (Vanilla JS)
 */
(function () {
  function renderPropertySection(containerId, items, emptyTitle, emptyDesc) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (!items || items.length === 0) {
      container.innerHTML = `
        <div class="empty-state-card" style="grid-column: 1 / -1;">
          <h3>${emptyTitle}</h3>
          <p>${emptyDesc}</p>
          <a href="/explore" class="btn btn-primary btn-sm">Explore Properties</a>
        </div>
      `;
      return;
    }

    container.innerHTML = items.map(window.LuxoraUI.renderPropertyCard).join('');
  }

  function renderSearchActivity(userId) {
    const container = document.getElementById('buyer-search-activity');
    if (!container) return;

    const key = `luxora_search_activity_${userId}`;
    let history = [];
    try {
      history = JSON.parse(localStorage.getItem(key) || '[]');
    } catch (_ignore) {
      history = [];
    }

    if (history.length === 0) {
      container.innerHTML =
        '<p style="color: var(--color-text-secondary);">Run a search on Explore Properties to track your recent search criteria here.</p>';
      return;
    }

    container.innerHTML = history
      .map(
        (item) => `
        <a href="/explore?${window.LuxoraUI.escapeHtml(item.query)}" class="activity-chip">
          <span>${window.LuxoraUI.escapeHtml(item.label)}</span>
        </a>
      `
      )
      .join('');
  }

  function renderEnquiries(enquiries) {
    const container = document.getElementById('buyer-enquiries-list');
    if (!container) return;

    if (!enquiries || enquiries.length === 0) {
      container.innerHTML = `
        <div class="empty-state-card">
          <h3>No Enquiries Sent Yet</h3>
          <p>When you enquire about a property on LUXORA, your enquiry history and seller responses will appear here.</p>
          <a href="/explore" class="btn btn-outline btn-sm">Browse Listings</a>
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
              ${window.LuxoraUI.escapeHtml(enq.property?.locality || '')} ${window.LuxoraUI.escapeHtml(enq.property?.city || '')}
            </div>
            <p style="font-size: 0.88rem; margin-top: 6px; color: var(--color-text-primary);">
              ${window.LuxoraUI.escapeHtml(enq.message)}
            </p>
            ${
              enq.seller_reply
                ? `<p style="font-size: 0.86rem; margin-top: 6px; color: var(--color-navy-900);"><strong>Seller Reply:</strong> ${window.LuxoraUI.escapeHtml(enq.seller_reply)}</p>`
                : ''
            }
          </div>
          <span class="badge badge-gold">${window.LuxoraUI.escapeHtml(enq.status)}</span>
        </article>
      `
      )
      .join('');
  }

  document.addEventListener('DOMContentLoaded', async () => {
    window.LuxoraUI.renderNavbar('dashboard');
    window.LuxoraUI.renderFooter();

    const state = await window.LuxoraAuth.requireRole(['buyer'], 'dashboard');
    if (!state) return;

    const welcomeEl = document.getElementById('buyer-welcome-title');
    if (welcomeEl) {
      welcomeEl.textContent = `Welcome, ${state.profile.full_name || state.user.email}`;
    }

    document.getElementById('buyer-name').textContent = state.profile.full_name || '—';
    document.getElementById('buyer-city').textContent = state.profile.city || 'Not specified';
    document.getElementById('buyer-contact').textContent =
      `${state.profile.email}${state.profile.phone ? ` • ${state.profile.phone}` : ''}`;

    renderSearchActivity(state.user.id);

    document.getElementById('clear-search-activity-btn')?.addEventListener('click', () => {
      localStorage.removeItem(`luxora_search_activity_${state.user.id}`);
      renderSearchActivity(state.user.id);
      window.LuxoraUI.showToast('Search activity cleared.');
    });

    const recCity = document.getElementById('rec-city');
    if (recCity && state.profile.city) {
      recCity.value = state.profile.city;
    }

    document.getElementById('ai-recommend-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('rec-submit-btn');
      const summaryBox = document.getElementById('ai-recommend-summary');
      const grid = document.getElementById('buyer-recommended-grid');
      btn.disabled = true;
      btn.textContent = 'Analyzing...';

      try {
        const res = await window.LuxoraAPI.post('/api/ai/recommendations', {
          city: recCity?.value?.trim() || '',
          maxBudget: document.getElementById('rec-budget')?.value || '',
          bhk: document.getElementById('rec-bhk')?.value || '',
        });

        if (summaryBox) {
          summaryBox.hidden = false;
          summaryBox.className = `auth-alert ${res.aiConfigured ? 'auth-alert--success' : 'auth-alert--info'}`;
          const dataBasis = (res.dataUsed || []).join(' • ');
          summaryBox.textContent = res.aiOverview
            ? `Data used: ${dataBasis}. ${res.aiOverview}`
            : `Data used: ${dataBasis}. ${res.note}`;
        }

        const matchedProps = (res.items || []).map((entry) => entry.property);
        renderPropertySection(
          'buyer-recommended-grid',
          matchedProps,
          'No Matching Recommendations Yet',
          'Try broadening your city or budget criteria.'
        );
        await window.LuxoraActions.bindPropertyCardActions(grid);
      } catch (err) {
        window.LuxoraUI.showToast(err.message || 'Could not load AI recommendations.');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Get AI Recommendations';
      }
    });

    try {
      const data = await window.LuxoraAPI.get('/api/buyer/dashboard');

      document.getElementById('kpi-recommended').textContent = String(data.stats?.recommendedCount ?? 0);
      document.getElementById('kpi-saved').textContent = String(data.stats?.savedCount ?? 0);
      document.getElementById('kpi-recent').textContent = String(data.stats?.recentlyViewedCount ?? 0);
      document.getElementById('kpi-enquiries').textContent = String(data.stats?.enquiriesCount ?? 0);

      renderPropertySection(
        'buyer-recommended-grid',
        data.recommended,
        'No Active Recommendations Yet',
        'Once sellers publish active listings in your city or marketplace, they will appear here.'
      );
      renderPropertySection(
        'buyer-recent-grid',
        data.recentlyViewed,
        'No Recently Viewed Properties',
        'Properties you open on LUXORA will be tracked here for quick access.'
      );
      renderPropertySection(
        'buyer-saved-grid',
        data.savedProperties,
        'No Saved Properties Yet',
        'Save properties you like to shortlist and compare them later.'
      );
      renderEnquiries(data.enquiries);

      await window.LuxoraActions.bindPropertyCardActions(document, {
        onFavouriteChange: async () => {
          const refreshed = await window.LuxoraAPI.get('/api/buyer/dashboard');
          document.getElementById('kpi-saved').textContent = String(refreshed.stats?.savedCount ?? 0);
          renderPropertySection(
            'buyer-saved-grid',
            refreshed.savedProperties,
            'No Saved Properties Yet',
            'Save properties you like to shortlist and compare them later.'
          );
          await window.LuxoraActions.bindPropertyCardActions(
            document.getElementById('buyer-saved-grid')
          );
        },
      });
    } catch (err) {
      window.LuxoraUI.showToast(err.message || 'Could not load Buyer Dashboard.');
    }
  });
})();
