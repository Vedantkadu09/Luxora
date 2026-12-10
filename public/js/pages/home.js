/**
 * LUXORA Homepage Controller (Vanilla JS)
 */
(function () {
  const FEATURED_SHOWCASE = [
    {
      id: 'showcase-1',
      title: 'The Aurelia Sky Penthouse',
      listingType: 'sale',
      category: 'Residential',
      price: 38500000,
      city: 'Pune',
      locality: 'Koregaon Park',
      areaSqft: 3450,
      bhk: 4,
      furnishing: 'Fully Furnished',
      image: '/assets/images/property-residential.jpg',
    },
    {
      id: 'showcase-2',
      title: 'Crestline Twilight Villa',
      listingType: 'sale',
      category: 'Residential',
      price: 54000000,
      city: 'Bengaluru',
      locality: 'Sadashivanagar',
      areaSqft: 4800,
      bhk: 5,
      furnishing: 'Semi-Furnished',
      image: '/assets/images/hero-residence.jpg',
    },
    {
      id: 'showcase-3',
      title: 'Meridian Executive Tower Floor',
      listingType: 'rent',
      category: 'Commercial',
      price: 240000,
      city: 'Mumbai',
      locality: 'Bandra Kurla Complex',
      areaSqft: 3100,
      bhk: 0,
      furnishing: 'Fully Furnished',
      image: '/assets/images/property-commercial.jpg',
    },
  ];

  function renderFeaturedProperties() {
    const grid = document.getElementById('featured-properties-grid');
    if (!grid) return;

    grid.innerHTML = FEATURED_SHOWCASE.map((item) => {
      const typeLabel = item.listingType === 'rent' ? 'For Rent' : 'For Sale';
      const priceText = window.LuxoraUI.formatPriceINR(item.price, item.listingType);
      const bhkText = item.bhk > 0 ? `${item.bhk} BHK` : 'Commercial';

      return `
        <article class="property-card">
          <div class="property-card-media">
            <img src="${item.image}" alt="${item.title}" loading="lazy" />
            <div class="property-card-badges">
              <span class="badge badge-navy">${typeLabel}</span>
              <span class="badge badge-light">${item.category}</span>
            </div>
          </div>
          <div class="property-card-body">
            <div class="property-card-price">${priceText}</div>
            <h3 class="property-card-title">${item.title}</h3>
            <p class="property-card-location">${item.locality}, ${item.city}</p>
            <div class="property-card-specs">
              <div class="property-spec">
                <span class="property-spec-label">Area</span>
                <span class="property-spec-value">${item.areaSqft.toLocaleString('en-IN')} sq.ft</span>
              </div>
              <div class="property-spec">
                <span class="property-spec-label">Config</span>
                <span class="property-spec-value">${bhkText}</span>
              </div>
              <div class="property-spec">
                <span class="property-spec-label">Furnishing</span>
                <span class="property-spec-value">${item.furnishing}</span>
              </div>
            </div>
            <div class="property-card-footer">
              <a href="/explore?city=${encodeURIComponent(item.city)}" class="btn btn-outline btn-sm">
                Explore Similar
              </a>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                data-showcase-enquire="${item.title}"
              >
                Enquire
              </button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    grid.querySelectorAll('[data-showcase-enquire]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const title = btn.getAttribute('data-showcase-enquire');
        window.LuxoraUI.showToast(
          `Sign in to send an enquiry for "${title}" (Authentication arrives in Milestone 3).`
        );
      });
    });
  }

  function setupHeroSearch() {
    const tabs = document.querySelectorAll('[data-search-type]');
    const listingTypeInput = document.getElementById('search-listing-type');
    const searchForm = document.getElementById('hero-search-form');
    const aiField = document.getElementById('hero-ai-field');
    const aiInput = document.getElementById('search-ai-query');
    const standardFields = document.querySelectorAll('[data-standard-search]');
    const submitBtn = document.getElementById('hero-search-btn');
    let searchMode = 'sale';

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        tabs.forEach((t) => t.classList.remove('is-active'));
        tab.classList.add('is-active');
        searchMode = tab.getAttribute('data-search-type') || 'sale';
        const isAi = searchMode === 'ai';

        if (aiField) aiField.hidden = !isAi;
        standardFields.forEach((el) => {
          el.hidden = isAi;
        });
        if (submitBtn) {
          submitBtn.textContent = isAi ? 'Smart AI Search' : 'Search Properties';
        }
        if (listingTypeInput && !isAi) {
          listingTypeInput.value = searchMode;
        }
      });
    });

    if (searchForm) {
      searchForm.addEventListener('submit', (event) => {
        event.preventDefault();
        if (searchMode === 'ai') {
          const q = (aiInput?.value || '').trim();
          window.location.href = q ? `/explore?aiQuery=${encodeURIComponent(q)}` : '/explore';
          return;
        }

        const formData = new FormData(searchForm);
        const params = new URLSearchParams();

        for (const [key, value] of formData.entries()) {
          if (key === 'aiQuery') continue;
          if (String(value).trim()) {
            params.set(key, String(value).trim());
          }
        }

        const query = params.toString();
        window.location.href = query ? `/explore?${query}` : '/explore';
      });
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    window.LuxoraUI.renderNavbar('home');
    window.LuxoraUI.renderFooter();
    renderFeaturedProperties();
    setupHeroSearch();

    if (window.LuxoraLoginOverlay) {
      await window.LuxoraLoginOverlay.initOverlay();
    } else if (window.LuxoraAuth) {
      await window.LuxoraAuth.init('home');
    }
  });
})();
