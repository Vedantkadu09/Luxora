/**
 * LUXORA Property Details & Image Gallery Controller (Vanilla JS)
 */
(function () {
  let galleryImages = [];
  let activeImageIndex = 0;

  function updateGalleryView() {
    const mainImg = document.getElementById('gallery-main-img');
    const counter = document.getElementById('gallery-counter');
    const thumbs = document.querySelectorAll('#gallery-thumbs .gallery-thumb-btn');
    if (!mainImg || galleryImages.length === 0) return;

    const current = galleryImages[activeImageIndex];
    mainImg.src = current.image_url;
    if (counter) {
      counter.textContent = `${activeImageIndex + 1} / ${galleryImages.length}`;
    }

    thumbs.forEach((btn, idx) => {
      btn.classList.toggle('is-active', idx === activeImageIndex);
    });
  }

  function initGallery(property) {
    const rawImages = Array.isArray(property.images) ? property.images : [];
    galleryImages =
      rawImages.length > 0
        ? rawImages
        : [{ image_url: property.primaryImage || '/assets/images/property-residential.jpg' }];
    activeImageIndex = 0;

    const thumbsContainer = document.getElementById('gallery-thumbs');
    if (thumbsContainer) {
      thumbsContainer.innerHTML = galleryImages
        .map(
          (img, idx) => `
          <button type="button" class="gallery-thumb-btn ${idx === 0 ? 'is-active' : ''}" data-thumb-idx="${idx}">
            <img src="${window.LuxoraUI.escapeHtml(img.image_url)}" alt="Photo ${idx + 1}" />
          </button>
        `
        )
        .join('');

      thumbsContainer.querySelectorAll('[data-thumb-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeImageIndex = Number(btn.getAttribute('data-thumb-idx')) || 0;
          updateGalleryView();
        });
      });
    }

    const prevBtn = document.getElementById('gallery-prev-btn');
    const nextBtn = document.getElementById('gallery-next-btn');

    if (galleryImages.length <= 1) {
      if (prevBtn) prevBtn.hidden = true;
      if (nextBtn) nextBtn.hidden = true;
    } else {
      prevBtn?.addEventListener('click', () => {
        activeImageIndex = (activeImageIndex - 1 + galleryImages.length) % galleryImages.length;
        updateGalleryView();
      });
      nextBtn?.addEventListener('click', () => {
        activeImageIndex = (activeImageIndex + 1) % galleryImages.length;
        updateGalleryView();
      });
    }

    updateGalleryView();
  }

  function renderPropertyDetails(property, similarProperties) {
    initGallery(property);

    document.title = `${property.title} — LUXORA`;
    document.getElementById('detail-listing-type').textContent =
      property.listing_type === 'rent' ? 'For Rent' : 'For Sale';
    document.getElementById('detail-category').textContent =
      window.LuxoraUI.formatCategoryLabel(property.category);

    const reraBadge = document.getElementById('detail-rera-badge');
    if (property.rera_id && reraBadge) {
      reraBadge.hidden = false;
      reraBadge.textContent = `RERA: ${property.rera_id}`;
    }

    document.getElementById('detail-title').textContent = property.title;
    document.getElementById('detail-location').textContent =
      `${property.full_address}, ${property.locality}, ${property.city} - ${property.pincode}`;

    const rawPrice =
      property.listing_type === 'rent' ? property.monthly_rent : property.asking_price;
    document.getElementById('detail-price').textContent = window.LuxoraUI.formatPriceINR(
      rawPrice,
      property.listing_type
    );

    const depositEl = document.getElementById('detail-deposit');
    if (property.listing_type === 'rent' && property.security_deposit && depositEl) {
      depositEl.hidden = false;
      depositEl.textContent = `Security Deposit: ${window.LuxoraUI.formatPriceINR(property.security_deposit)}`;
    }

    document.getElementById('detail-area').textContent =
      `${Number(property.area_sqft || 0).toLocaleString('en-IN')} sq.ft`;
    document.getElementById('detail-bhk').textContent =
      property.category === 'residential' && Number(property.bhk) > 0
        ? `${property.bhk} BHK`
        : window.LuxoraUI.formatCategoryLabel(property.category);
    document.getElementById('detail-bathrooms').textContent = String(property.bathrooms ?? 0);
    document.getElementById('detail-furnishing').textContent =
      window.LuxoraUI.formatFurnishingLabel(property.furnishing_status);

    document.getElementById('detail-description').textContent = property.description || '';

    const amenitiesEl = document.getElementById('detail-amenities');
    const amenities = Array.isArray(property.amenities) ? property.amenities : [];
    amenitiesEl.innerHTML =
      amenities.length > 0
        ? amenities.map((a) => `<span class="amenity-chip">${window.LuxoraUI.escapeHtml(a)}</span>`).join('')
        : '<span style="color: var(--color-text-muted);">No additional amenities specified.</span>';

    document.getElementById('detail-seller-name').textContent =
      property.seller?.full_name || 'Verified Property Owner';
    document.getElementById('detail-seller-city').textContent =
      property.seller?.city ? `Based in ${property.seller.city}` : 'LUXORA Seller';
    document.getElementById('detail-contact-info').textContent =
      property.contact_info || 'Submit enquiry form below';

    const similarGrid = document.getElementById('similar-properties-grid');
    if (similarGrid) {
      if (Array.isArray(similarProperties) && similarProperties.length > 0) {
        similarGrid.innerHTML = similarProperties.map(window.LuxoraUI.renderPropertyCard).join('');
      } else {
        similarGrid.innerHTML = `
          <div class="empty-state-card" style="grid-column: 1 / -1;">
            <h3>No Similar Properties Right Now</h3>
            <p>Explore more residential, commercial, and land listings in the marketplace.</p>
            <a href="/explore" class="btn btn-outline btn-sm">Explore All</a>
          </div>
        `;
      }
    }
  }

  function setupActions(property, authState) {
    const compareBtn = document.getElementById('detail-compare-btn');
    const saveBtn = document.getElementById('detail-save-btn');
    const enquiryForm = document.getElementById('detail-enquiry-form');
    const enquiryAlert = document.getElementById('detail-enquiry-alert');
    const phoneInput = document.getElementById('enquiry-phone');

    if (authState?.profile?.phone && phoneInput) {
      phoneInput.value = authState.profile.phone;
    }

    if (saveBtn) {
      saveBtn.setAttribute('data-save-favourite', property.id);
    }
    if (compareBtn) {
      compareBtn.setAttribute('data-compare-toggle', property.id);
    }
    window.LuxoraActions.bindPropertyCardActions(document);

    enquiryForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      enquiryAlert.hidden = true;

      if (!authState?.user) {
        enquiryAlert.hidden = false;
        enquiryAlert.className = 'auth-alert auth-alert--info';
        enquiryAlert.textContent = 'Please sign in as a Buyer to send an enquiry to this owner.';
        return;
      }

      if (authState?.profile?.role !== 'buyer') {
        enquiryAlert.hidden = false;
        enquiryAlert.className = 'auth-alert auth-alert--info';
        enquiryAlert.textContent = 'Only Buyer accounts can submit property enquiries.';
        return;
      }

      const submitBtn = document.getElementById('enquiry-submit-btn');
      const messageEl = document.getElementById('enquiry-message');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending...';

      try {
        await window.LuxoraAPI.post('/api/enquiries', {
          propertyId: property.id,
          contactPhone: phoneInput?.value?.trim() || '',
          message: messageEl?.value?.trim() || '',
        });
        if (messageEl) messageEl.value = '';
        enquiryAlert.hidden = false;
        enquiryAlert.className = 'auth-alert auth-alert--success';
        enquiryAlert.textContent =
          'Enquiry sent! The property owner has been notified and you can track it in Enquiries.';
        window.LuxoraUI.showToast('Enquiry sent successfully.');
      } catch (err) {
        enquiryAlert.hidden = false;
        enquiryAlert.className = 'auth-alert auth-alert--error';
        enquiryAlert.textContent = err.message || 'Could not send enquiry.';
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send Enquiry';
      }
    });

    document.getElementById('detail-report-btn')?.addEventListener('click', async () => {
      if (!authState?.user) {
        window.LuxoraUI.showToast('Please sign in to report a listing.');
        return;
      }
      const reason = window.prompt('Describe why you are reporting this listing (min 5 characters):');
      if (!reason) return;
      try {
        await window.LuxoraAPI.post(`/api/properties/${encodeURIComponent(property.id)}/report`, {
          reason,
        });
        window.LuxoraUI.showToast('Listing reported for Admin review.');
      } catch (err) {
        window.LuxoraUI.showToast(err.message || 'Could not submit report.');
      }
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    window.LuxoraUI.renderNavbar('explore');
    window.LuxoraUI.renderFooter();
    const authState = await window.LuxoraAuth.init('explore');

    const statusBox = document.getElementById('details-status-box');
    const root = document.getElementById('property-details-root');
    const id = new URLSearchParams(window.location.search).get('id');

    if (!id) {
      statusBox.innerHTML =
        '<h3>Missing Property ID</h3><p style="margin: 10px 0 18px; color: var(--color-text-secondary);">Select a listing from Explore Properties to view full details.</p><a href="/explore" class="btn btn-primary">Explore Properties</a>';
      return;
    }

    try {
      const res = await window.LuxoraAPI.get(`/api/properties/${encodeURIComponent(id)}`);
      statusBox.hidden = true;
      root.hidden = false;

      renderPropertyDetails(res.property, res.similarProperties || []);
      setupActions(res.property, authState);

      if (authState?.user) {
        window.LuxoraAPI.post(`/api/properties/${encodeURIComponent(id)}/view`, {}).catch(() => {});
      }
    } catch (err) {
      statusBox.innerHTML = `
        <h3>Unable to Load Property</h3>
        <p style="margin: 10px 0 18px; color: var(--color-text-secondary);">${window.LuxoraUI.escapeHtml(err.message)}</p>
        <a href="/explore" class="btn btn-primary">Back to Explore</a>
      `;
    }
  });
})();
