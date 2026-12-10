/**
 * LUXORA Shared UI Components & Formatting Helpers (Vanilla JS)
 */
(function () {
  const NAV_ITEMS = [
    { label: 'Home', href: '/', key: 'home' },
    { label: 'Explore', href: '/explore', key: 'explore' },
    { label: 'About', href: '/about', key: 'about' },
    { label: 'Contact', href: '/contact', key: 'contact' },
  ];

  function getLogoMarkup() {
    return `
      <a class="brand-link" href="/" aria-label="LUXORA Home">
        <img
          src="/assets/images/luxora-logo-symbol.svg"
          alt="LUXORA Emblem"
          class="brand-logo-img"
          width="36"
          height="36"
        />
        <span class="brand-wordmark">LUXORA</span>
      </a>
    `;
  }

  function buildAuthActionsHtml(authState) {
    if (authState && authState.user) {
      const displayLabel =
        (authState.profile && authState.profile.full_name) ||
        authState.user.email ||
        'Account';
      const roleLabel =
        authState.profile && authState.profile.role
          ? authState.profile.role.toUpperCase()
          : 'ONBOARDING';
      const accountHref =
        authState.profile && authState.profile.profile_completed
          ? '/profile'
          : '/onboarding';
      const role = authState.profile?.role;
      let dashboardLink = '';
      if (authState.profile && authState.profile.profile_completed) {
        if (role === 'buyer') {
          dashboardLink = `
            <a href="/buyer-dashboard" class="navbar-link ${window.location.pathname === '/buyer-dashboard' ? 'is-active' : ''}">Dashboard</a>
            <a href="/favourites" class="navbar-link ${window.location.pathname === '/favourites' ? 'is-active' : ''}">Favourites</a>
            <a href="/compare" class="navbar-link ${window.location.pathname === '/compare' ? 'is-active' : ''}">Compare</a>
            <a href="/enquiries" class="navbar-link ${window.location.pathname === '/enquiries' ? 'is-active' : ''}">Enquiries</a>
            <a href="/notifications" class="navbar-link ${window.location.pathname === '/notifications' ? 'is-active' : ''}">
              Alerts <span class="nav-unread-badge" id="nav-unread-badge" hidden>0</span>
            </a>
          `;
        } else if (role === 'seller') {
          dashboardLink = `
            <a href="/seller-dashboard" class="navbar-link ${window.location.pathname === '/seller-dashboard' ? 'is-active' : ''}">Dashboard</a>
            <a href="/my-listings" class="navbar-link ${window.location.pathname === '/my-listings' ? 'is-active' : ''}">My Listings</a>
            <a href="/enquiries" class="navbar-link ${window.location.pathname === '/enquiries' ? 'is-active' : ''}">Enquiries</a>
            <a href="/notifications" class="navbar-link ${window.location.pathname === '/notifications' ? 'is-active' : ''}">
              Alerts <span class="nav-unread-badge" id="nav-unread-badge" hidden>0</span>
            </a>
            <a href="/add-property" class="btn btn-gold btn-sm">+ Add Property</a>
          `;
        } else if (role === 'admin') {
          dashboardLink = `
            <a href="/admin" class="navbar-link ${window.location.pathname === '/admin' ? 'is-active' : ''}">Admin Panel</a>
          `;
        }
      }

      return `
        ${dashboardLink}
        <a href="${accountHref}" class="navbar-user-pill" title="${authState.user.email || ''}">
          <span class="navbar-user-role">${roleLabel}</span>
          <span class="navbar-user-name">${displayLabel}</span>
        </a>
        <a href="/settings" class="navbar-link ${window.location.pathname === '/settings' ? 'is-active' : ''}">
          Settings
        </a>
        <button type="button" class="btn btn-outline-light btn-sm" data-auth-trigger="logout">
          Sign Out
        </button>
      `;
    }

    return `
      <button type="button" class="btn btn-outline-light btn-sm" data-auth-trigger="login">
        Sign In
      </button>
      <a href="/explore" class="btn btn-gold btn-sm">Browse Listings</a>
    `;
  }

  function renderNavbar(activeKey = 'home', authState = null) {
    const header = document.getElementById('site-header');
    if (!header) return;

    const linksHtml = NAV_ITEMS.map(
      (item) => `
      <li>
        <a href="${item.href}" class="navbar-link ${item.key === activeKey ? 'is-active' : ''}">
          ${item.label}
        </a>
      </li>`
    ).join('');

    const actionsHtml = buildAuthActionsHtml(authState);

    header.className = 'site-header';
    header.innerHTML = `
      <div class="container navbar-inner">
        ${getLogoMarkup()}
        <nav aria-label="Primary Navigation">
          <ul class="navbar-links">${linksHtml}</ul>
        </nav>
        <div class="navbar-actions">
          ${actionsHtml}
        </div>
        <button
          type="button"
          class="mobile-menu-btn"
          id="mobile-menu-toggle"
          aria-expanded="false"
          aria-label="Toggle navigation menu"
        >
          &#9776;
        </button>
      </div>
      <div class="mobile-drawer" id="mobile-drawer">
        <ul class="mobile-drawer-links">${linksHtml}</ul>
        <div class="mobile-drawer-actions">
          ${actionsHtml}
        </div>
      </div>
    `;

    const toggleBtn = document.getElementById('mobile-menu-toggle');
    const drawer = document.getElementById('mobile-drawer');
    if (toggleBtn && drawer) {
      toggleBtn.addEventListener('click', () => {
        const isOpen = drawer.classList.toggle('is-open');
        toggleBtn.setAttribute('aria-expanded', String(isOpen));
      });
    }

    header.querySelectorAll('[data-auth-trigger="login"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (typeof window.LuxoraLoginOverlay?.open === 'function') {
          window.LuxoraLoginOverlay.open();
        } else {
          window.location.href = '/?auth=login';
        }
      });
    });

    header.querySelectorAll('[data-auth-trigger="logout"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (window.LuxoraSupabase) {
          await window.LuxoraSupabase.signOut();
          showToast('You have been signed out.');
        }
      });
    });

    if (authState && authState.user && window.LuxoraAPI) {
      window.LuxoraAPI.get('/api/notifications')
        .then((res) => {
          const count = Number(res?.unreadCount || 0);
          header.querySelectorAll('#nav-unread-badge').forEach((badge) => {
            badge.textContent = String(count);
            badge.hidden = count === 0;
          });
        })
        .catch(() => {});
    }
  }

  function renderFooter() {
    const footer = document.getElementById('site-footer');
    if (!footer) return;

    const year = new Date().getFullYear();
    footer.className = 'site-footer';
    footer.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            ${getLogoMarkup()}
            <p class="footer-brand-desc">
              LUXORA is an intelligent real-estate marketplace built for discerning buyers,
              property owners, and modern urban portfolios.
            </p>
          </div>
          <div>
            <h3 class="footer-heading">Marketplace</h3>
            <ul class="footer-list">
              <li><a href="/">Home</a></li>
              <li><a href="/explore?type=sale">Properties for Sale</a></li>
              <li><a href="/explore?type=rent">Properties for Rent</a></li>
            </ul>
          </div>
          <div>
            <h3 class="footer-heading">Categories</h3>
            <ul class="footer-list">
              <li><a href="/explore?category=residential">Residential</a></li>
              <li><a href="/explore?category=commercial">Commercial</a></li>
              <li><a href="/explore?category=plot_land">Plots &amp; Land</a></li>
            </ul>
          </div>
          <div>
            <h3 class="footer-heading">Company</h3>
            <ul class="footer-list">
              <li><a href="/about">About Us</a></li>
              <li><a href="/contact">Contact Us</a></li>
              <li><a href="/api/health">System Status</a></li>
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <span>&copy; ${year} LUXORA PropTech. All rights reserved.</span>
          <span>Powered by Supabase &amp; PropTech AI</span>
        </div>
      </div>
    `;
  }

  function ensureToastContainer() {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
    return container;
  }

  function showToast(message, durationMs = 3400) {
    const container = ensureToastContainer();
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    container.appendChild(toast);

    window.setTimeout(() => {
      toast.remove();
    }, durationMs);
  }

  function formatPriceINR(amount, listingType = 'sale') {
    if (amount == null || Number.isNaN(Number(amount))) return 'Price on Request';
    const num = Number(amount);
    let formatted;

    if (num >= 10000000) {
      formatted = `₹${(num / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
    } else if (num >= 100000) {
      formatted = `₹${(num / 100000).toFixed(2).replace(/\.00$/, '')} Lakh`;
    } else {
      formatted = `₹${num.toLocaleString('en-IN')}`;
    }

    return listingType === 'rent' ? `${formatted} / mo` : formatted;
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatCategoryLabel(category) {
    if (category === 'plot_land') return 'Plot / Land';
    if (category === 'commercial') return 'Commercial';
    return 'Residential';
  }

  function formatFurnishingLabel(status) {
    if (status === 'fully_furnished') return 'Fully Furnished';
    if (status === 'semi_furnished') return 'Semi-Furnished';
    return 'Unfurnished';
  }

  function renderPropertyCard(property) {
    const listingType = property.listing_type || 'sale';
    const typeLabel = listingType === 'rent' ? 'For Rent' : 'For Sale';
    const rawPrice = listingType === 'rent' ? property.monthly_rent : property.asking_price;
    const priceText = formatPriceINR(rawPrice, listingType);
    const categoryLabel = formatCategoryLabel(property.category);
    const furnishingLabel = formatFurnishingLabel(property.furnishing_status);
    const bhkText =
      property.category === 'residential' && Number(property.bhk) > 0
        ? `${property.bhk} BHK`
        : categoryLabel;
    const image =
      property.primaryImage ||
      (Array.isArray(property.property_images) && property.property_images[0]?.image_url) ||
      '/assets/images/property-residential.jpg';

    return `
      <article class="property-card" data-property-id="${escapeHtml(property.id)}">
        <div class="property-card-media">
          <img src="${escapeHtml(image)}" alt="${escapeHtml(property.title)}" loading="lazy" />
          <div class="property-card-badges">
            <span class="badge badge-navy">${typeLabel}</span>
            <span class="badge badge-light">${escapeHtml(categoryLabel)}</span>
          </div>
        </div>
        <div class="property-card-body">
          <div class="property-card-price">${priceText}</div>
          <h3 class="property-card-title">${escapeHtml(property.title)}</h3>
          <p class="property-card-location">${escapeHtml(property.locality)}, ${escapeHtml(property.city)}</p>
          <div class="property-card-specs">
            <div class="property-spec">
              <span class="property-spec-label">Area</span>
              <span class="property-spec-value">${Number(property.area_sqft || 0).toLocaleString('en-IN')} sq.ft</span>
            </div>
            <div class="property-spec">
              <span class="property-spec-label">Config</span>
              <span class="property-spec-value">${escapeHtml(bhkText)}</span>
            </div>
            <div class="property-spec">
              <span class="property-spec-label">Furnishing</span>
              <span class="property-spec-value">${escapeHtml(furnishingLabel)}</span>
            </div>
          </div>
          <div class="property-card-footer">
            <a href="/property-details?id=${encodeURIComponent(property.id)}" class="btn btn-primary btn-sm">
              View Details
            </a>
            <div style="display: flex; gap: 6px;">
              <button
                type="button"
                class="btn btn-outline btn-sm"
                data-compare-toggle="${escapeHtml(property.id)}"
              >
                + Compare
              </button>
              <button
                type="button"
                class="btn btn-outline btn-sm"
                data-save-favourite="${escapeHtml(property.id)}"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  const COMPARE_KEY = 'luxora_compare_ids';
  let cachedSavedIds = new Set();

  function getCompareIds() {
    try {
      const parsed = JSON.parse(localStorage.getItem(COMPARE_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.slice(0, 4) : [];
    } catch (_ignore) {
      return [];
    }
  }

  function setCompareIds(ids) {
    localStorage.setItem(COMPARE_KEY, JSON.stringify(ids.slice(0, 4)));
    renderCompareTray();
  }

  function toggleCompareId(propertyId) {
    const ids = getCompareIds();
    const exists = ids.includes(propertyId);
    if (exists) {
      const next = ids.filter((id) => id !== propertyId);
      setCompareIds(next);
      showToast('Removed from comparison.');
      return false;
    }
    if (ids.length >= 4) {
      showToast('You can compare up to 4 properties at once.');
      return true;
    }
    setCompareIds([...ids, propertyId]);
    showToast(`Added to compare (${ids.length + 1}/4).`);
    return true;
  }

  function renderCompareTray() {
    const ids = getCompareIds();
    let tray = document.getElementById('luxora-compare-tray');

    if (ids.length === 0 || window.location.pathname === '/compare') {
      tray?.remove();
      return;
    }

    if (!tray) {
      tray = document.createElement('div');
      tray.id = 'luxora-compare-tray';
      tray.className = 'compare-tray';
      document.body.appendChild(tray);
    }

    tray.innerHTML = `
      <span><strong>${ids.length} / 4</strong> properties selected for comparison</span>
      <div style="display: flex; gap: 8px; align-items: center;">
        <button type="button" class="btn btn-outline-light btn-sm" id="tray-clear-compare">Clear</button>
        <a href="/compare" class="btn btn-gold btn-sm">Compare Now</a>
      </div>
    `;

    tray.querySelector('#tray-clear-compare')?.addEventListener('click', () => {
      setCompareIds([]);
      document.querySelectorAll('[data-compare-toggle]').forEach((btn) => {
        btn.classList.remove('btn-active-gold');
        btn.textContent = '+ Compare';
      });
    });
  }

  async function syncSavedIds() {
    const auth = window.LuxoraAuth?.getState?.();
    if (!auth?.user || auth?.profile?.role !== 'buyer' || !window.LuxoraAPI) {
      cachedSavedIds = new Set();
      return cachedSavedIds;
    }

    try {
      const res = await window.LuxoraAPI.get('/api/favourites');
      cachedSavedIds = new Set(res.propertyIds || []);
    } catch (_ignore) {
      cachedSavedIds = new Set();
    }
    return cachedSavedIds;
  }

  function updateButtonStates(root = document) {
    const compareIds = getCompareIds();

    root.querySelectorAll('[data-compare-toggle]').forEach((btn) => {
      const id = btn.getAttribute('data-compare-toggle');
      const active = compareIds.includes(id);
      btn.classList.toggle('btn-active-gold', active);
      btn.textContent = active ? 'In Compare' : '+ Compare';
    });

    root.querySelectorAll('[data-save-favourite]').forEach((btn) => {
      const id = btn.getAttribute('data-save-favourite');
      const saved = cachedSavedIds.has(id);
      btn.classList.toggle('btn-active-gold', saved);
      btn.textContent = saved ? 'Saved' : 'Save';
    });

    renderCompareTray();
  }

  async function bindPropertyCardActions(root = document, { onFavouriteChange } = {}) {
    await syncSavedIds();
    updateButtonStates(root);

    root.querySelectorAll('[data-compare-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-compare-toggle');
        toggleCompareId(id);
        updateButtonStates(root);
      });
    });

    root.querySelectorAll('[data-save-favourite]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const auth = window.LuxoraAuth?.getState?.();
        if (!auth?.user) {
          showToast('Please sign in as a Buyer to save favourites.');
          return;
        }
        if (auth?.profile?.role !== 'buyer') {
          showToast('Switch to a Buyer account in Settings to save favourites.');
          return;
        }

        const id = btn.getAttribute('data-save-favourite');
        const wasSaved = cachedSavedIds.has(id);
        btn.disabled = true;

        try {
          if (wasSaved) {
            await window.LuxoraAPI.delete(`/api/favourites/${encodeURIComponent(id)}`);
            cachedSavedIds.delete(id);
            showToast('Removed from favourites.');
          } else {
            await window.LuxoraAPI.post('/api/favourites', { propertyId: id });
            cachedSavedIds.add(id);
            showToast('Saved to favourites.');
          }
          updateButtonStates(root);
          if (typeof onFavouriteChange === 'function') {
            onFavouriteChange(id, !wasSaved);
          }
        } catch (err) {
          showToast(err.message || 'Could not update favourite.');
        } finally {
          btn.disabled = false;
        }
      });
    });
  }

  window.LuxoraUI = {
    renderNavbar,
    renderFooter,
    showToast,
    formatPriceINR,
    escapeHtml,
    formatCategoryLabel,
    formatFurnishingLabel,
    renderPropertyCard,
  };

  window.LuxoraActions = {
    getCompareIds,
    setCompareIds,
    toggleCompareId,
    renderCompareTray,
    syncSavedIds,
    updateButtonStates,
    bindPropertyCardActions,
  };
})();
