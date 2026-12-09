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

  function renderNavbar(activeKey = 'home') {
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

    header.className = 'site-header';
    header.innerHTML = `
      <div class="container navbar-inner">
        ${getLogoMarkup()}
        <nav aria-label="Primary Navigation">
          <ul class="navbar-links">${linksHtml}</ul>
        </nav>
        <div class="navbar-actions">
          <button type="button" class="btn btn-outline-light btn-sm" data-auth-trigger="login">
            Sign In
          </button>
          <a href="/explore" class="btn btn-gold btn-sm">Browse Listings</a>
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
          <button type="button" class="btn btn-outline-light btn-sm" data-auth-trigger="login">
            Sign In
          </button>
          <a href="/explore" class="btn btn-gold btn-sm">Browse Listings</a>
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
        showToast('Supabase Login Screen will be connected in Milestone 3.');
      });
    });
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

  window.LuxoraUI = {
    renderNavbar,
    renderFooter,
    showToast,
    formatPriceINR,
  };
})();
