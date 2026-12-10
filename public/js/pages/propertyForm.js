/**
 * LUXORA Shared Property Listing Form Controller (Add & Edit Modes, Vanilla JS)
 */
(function () {
  const STANDARD_AMENITIES = [
    'Parking',
    '24x7 Security',
    'Power Backup',
    'Elevator',
    'Clubhouse',
    'Gymnasium',
    'Swimming Pool',
    'Garden / Park',
    'CCTV Surveillance',
  ];

  function showAlert(type, message) {
    const box = document.getElementById('property-form-alert');
    if (!box) return;
    if (!message) {
      box.hidden = true;
      box.textContent = '';
      return;
    }
    box.hidden = false;
    box.className = `auth-alert auth-alert--${type}`;
    box.textContent = message;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function renderFormFields(form, mode, defaultContact = '') {
    const amenitiesHtml = STANDARD_AMENITIES.map(
      (item) => `
      <label class="amenity-checkbox">
        <input type="checkbox" name="amenities" value="${item}" />
        <span>${item}</span>
      </label>`
    ).join('');

    form.innerHTML = `
      <!-- Basic Details -->
      <div class="form-section-card">
        <h2 class="form-section-title">1. Basic Details</h2>
        <div style="display: flex; flex-direction: column; gap: 16px;">
          <div class="form-field">
            <label for="prop-title" class="form-label">Listing Title</label>
            <input
              id="prop-title"
              name="title"
              type="text"
              class="form-control"
              required
              minlength="5"
              placeholder="e.g. Sunlit 3 BHK Corner Residence in Koregaon Park"
            />
          </div>

          <div class="form-grid-2">
            <div class="form-field">
              <label for="prop-listing-type" class="form-label">Listing Type</label>
              <select id="prop-listing-type" name="listingType" class="form-control" required>
                <option value="sale">For Sale (Buy)</option>
                <option value="rent">For Rent (Monthly)</option>
              </select>
            </div>

            <div class="form-field">
              <label for="prop-category" class="form-label">Property Category</label>
              <select id="prop-category" name="category" class="form-control" required>
                <option value="residential">Residential</option>
                <option value="commercial">Commercial</option>
                <option value="plot_land">Plot / Land</option>
              </select>
            </div>
          </div>

          <div id="sale-price-group" class="form-field">
            <label for="prop-asking-price" class="form-label">Asking Price (INR)</label>
            <input
              id="prop-asking-price"
              name="askingPrice"
              type="number"
              min="1"
              class="form-control"
              placeholder="e.g. 9500000"
            />
          </div>

          <div id="rent-price-group" class="form-grid-2" hidden>
            <div class="form-field">
              <label for="prop-monthly-rent" class="form-label">Monthly Rent (INR)</label>
              <input
                id="prop-monthly-rent"
                name="monthlyRent"
                type="number"
                min="1"
                class="form-control"
                placeholder="e.g. 42000"
              />
            </div>
            <div class="form-field">
              <label for="prop-security-deposit" class="form-label">Security Deposit (INR)</label>
              <input
                id="prop-security-deposit"
                name="securityDeposit"
                type="number"
                min="0"
                class="form-control"
                placeholder="e.g. 120000"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Location Details -->
      <div class="form-section-card">
        <h2 class="form-section-title">2. Location Details</h2>
        <div style="display: flex; flex-direction: column; gap: 16px;">
          <div class="form-grid-3">
            <div class="form-field">
              <label for="prop-city" class="form-label">City</label>
              <input id="prop-city" name="city" type="text" class="form-control" required placeholder="e.g. Nagpur" />
            </div>
            <div class="form-field">
              <label for="prop-locality" class="form-label">Locality</label>
              <input id="prop-locality" name="locality" type="text" class="form-control" required placeholder="e.g. Civil Lines" />
            </div>
            <div class="form-field">
              <label for="prop-pincode" class="form-label">Pincode</label>
              <input id="prop-pincode" name="pincode" type="text" class="form-control" required placeholder="e.g. 440001" />
            </div>
          </div>
          <div class="form-field">
            <label for="prop-address" class="form-label">Full Address</label>
            <input
              id="prop-address"
              name="fullAddress"
              type="text"
              class="form-control"
              required
              placeholder="Plot/Tower, Street, Landmark"
            />
          </div>
        </div>
      </div>

      <!-- Property Specifications -->
      <div class="form-section-card">
        <h2 class="form-section-title">3. Property Specifications</h2>
        <div class="form-grid-2">
          <div class="form-field">
            <label for="prop-area" class="form-label">Area (sq. ft.)</label>
            <input id="prop-area" name="areaSqft" type="number" min="1" class="form-control" required placeholder="e.g. 1650" />
          </div>

          <div class="form-field">
            <label for="prop-bhk" class="form-label">BHK (0 for Commercial / Plot)</label>
            <input id="prop-bhk" name="bhk" type="number" min="0" class="form-control" required value="2" />
          </div>

          <div class="form-field">
            <label for="prop-bathrooms" class="form-label">Bathrooms</label>
            <input id="prop-bathrooms" name="bathrooms" type="number" min="0" class="form-control" required value="2" />
          </div>

          <div class="form-field">
            <label for="prop-furnishing" class="form-label">Furnishing Status</label>
            <select id="prop-furnishing" name="furnishingStatus" class="form-control" required>
              <option value="unfurnished">Unfurnished</option>
              <option value="semi_furnished">Semi-Furnished</option>
              <option value="fully_furnished">Fully Furnished</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Additional Details -->
      <div class="form-section-card">
        <h2 class="form-section-title">4. Additional Details &amp; Amenities</h2>
        <div style="display: flex; flex-direction: column; gap: 18px;">
          <div class="form-field">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;">
              <label for="prop-description" class="form-label">Property Description</label>
              <button type="button" id="ai-generate-desc-btn" class="btn btn-outline btn-sm">
                Generate Description with AI
              </button>
            </div>
            <textarea
              id="prop-description"
              name="description"
              rows="5"
              class="form-control"
              required
              minlength="20"
              placeholder="Describe layout, natural lighting, nearby transit, schools, and key highlights..."
            ></textarea>
          </div>

          <div class="form-field">
            <span class="form-label">Amenities</span>
            <div class="amenities-grid">${amenitiesHtml}</div>
          </div>

          <div class="form-field">
            <label for="prop-custom-amenities" class="form-label">Other Amenities (comma-separated)</label>
            <input
              id="prop-custom-amenities"
              type="text"
              class="form-control"
              placeholder="e.g. EV Charging, Terrace Lounge"
            />
          </div>

          <div class="form-grid-2">
            <div class="form-field">
              <label for="prop-contact" class="form-label">Available Contact Information</label>
              <input
                id="prop-contact"
                name="contactInfo"
                type="text"
                class="form-control"
                required
                value="${window.LuxoraUI.escapeHtml(defaultContact)}"
                placeholder="Phone or email for buyer enquiries"
              />
            </div>

            <div class="form-field">
              <label for="prop-rera" class="form-label">RERA ID (Optional)</label>
              <input
                id="prop-rera"
                name="reraId"
                type="text"
                class="form-control"
                placeholder="Enter registered RERA ID if applicable"
              />
            </div>
          </div>

          <div class="form-field">
            <span class="form-label">Property Images (Up to 10 photos, max 5 MB each)</span>
            <div class="image-upload-dropzone">
              <p style="color: var(--color-text-secondary); margin-bottom: 10px; font-size: 0.92rem;">
                Upload high-resolution JPEG, PNG, or WebP photographs of your property.
              </p>
              <label for="prop-images-input" class="btn btn-outline btn-sm" style="cursor: pointer;">
                Select Property Photos
              </label>
              <input
                id="prop-images-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                hidden
              />
            </div>
            <div id="existing-images-grid" class="image-preview-grid" hidden></div>
            <div id="pending-images-grid" class="image-preview-grid" hidden></div>
          </div>
        </div>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 12px;">
        <a href="/my-listings" class="btn btn-outline">Cancel</a>
        <button type="submit" id="prop-submit-btn" class="btn btn-primary">
          ${mode === 'edit' ? 'Save Listing Changes' : 'Publish Property Listing'}
        </button>
      </div>
    `;
  }

  function syncConditionalFields(form) {
    const typeSelect = form.querySelector('#prop-listing-type');
    const categorySelect = form.querySelector('#prop-category');
    const saleGroup = form.querySelector('#sale-price-group');
    const rentGroup = form.querySelector('#rent-price-group');
    const askingInput = form.querySelector('#prop-asking-price');
    const rentInput = form.querySelector('#prop-monthly-rent');
    const bhkInput = form.querySelector('#prop-bhk');

    function updatePricing() {
      const isRent = typeSelect.value === 'rent';
      saleGroup.hidden = isRent;
      rentGroup.hidden = !isRent;
      askingInput.required = !isRent;
      rentInput.required = isRent;
    }

    function updateCategorySpecs() {
      const isResidential = categorySelect.value === 'residential';
      if (!isResidential) {
        bhkInput.value = '0';
        bhkInput.readOnly = true;
      } else {
        bhkInput.readOnly = false;
      }
    }

    typeSelect.addEventListener('change', updatePricing);
    categorySelect.addEventListener('change', updateCategorySpecs);
    updatePricing();
    updateCategorySpecs();
  }

  function populateFormForEdit(form, prop) {
    form.querySelector('#prop-title').value = prop.title || '';
    form.querySelector('#prop-listing-type').value = prop.listing_type || 'sale';
    form.querySelector('#prop-category').value = prop.category || 'residential';
    form.querySelector('#prop-asking-price').value = prop.asking_price || '';
    form.querySelector('#prop-monthly-rent').value = prop.monthly_rent || '';
    form.querySelector('#prop-security-deposit').value = prop.security_deposit || '';
    form.querySelector('#prop-city').value = prop.city || '';
    form.querySelector('#prop-locality').value = prop.locality || '';
    form.querySelector('#prop-pincode').value = prop.pincode || '';
    form.querySelector('#prop-address').value = prop.full_address || '';
    form.querySelector('#prop-area').value = prop.area_sqft || '';
    form.querySelector('#prop-bhk').value = prop.bhk ?? 0;
    form.querySelector('#prop-bathrooms').value = prop.bathrooms ?? 0;
    form.querySelector('#prop-furnishing').value = prop.furnishing_status || 'unfurnished';
    form.querySelector('#prop-description').value = prop.description || '';
    form.querySelector('#prop-contact').value = prop.contact_info || '';
    form.querySelector('#prop-rera').value = prop.rera_id || '';

    const amenities = Array.isArray(prop.amenities) ? prop.amenities : [];
    const customAmenities = [];
    form.querySelectorAll('input[name="amenities"]').forEach((cb) => {
      cb.checked = amenities.includes(cb.value);
    });
    amenities.forEach((item) => {
      if (!STANDARD_AMENITIES.includes(item)) customAmenities.push(item);
    });
    form.querySelector('#prop-custom-amenities').value = customAmenities.join(', ');

    form.querySelector('#prop-listing-type').dispatchEvent(new Event('change'));
    form.querySelector('#prop-category').dispatchEvent(new Event('change'));
  }

  function collectFormPayload(form) {
    const selectedAmenities = Array.from(
      form.querySelectorAll('input[name="amenities"]:checked')
    ).map((el) => el.value);

    const customRaw = form.querySelector('#prop-custom-amenities').value;
    const customList = customRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const listingType = form.querySelector('#prop-listing-type').value;

    return {
      title: form.querySelector('#prop-title').value.trim(),
      listingType,
      category: form.querySelector('#prop-category').value,
      askingPrice: listingType === 'sale' ? form.querySelector('#prop-asking-price').value : null,
      monthlyRent: listingType === 'rent' ? form.querySelector('#prop-monthly-rent').value : null,
      securityDeposit:
        listingType === 'rent' ? form.querySelector('#prop-security-deposit').value : null,
      city: form.querySelector('#prop-city').value.trim(),
      locality: form.querySelector('#prop-locality').value.trim(),
      pincode: form.querySelector('#prop-pincode').value.trim(),
      fullAddress: form.querySelector('#prop-address').value.trim(),
      areaSqft: form.querySelector('#prop-area').value,
      bhk: form.querySelector('#prop-bhk').value,
      bathrooms: form.querySelector('#prop-bathrooms').value,
      furnishingStatus: form.querySelector('#prop-furnishing').value,
      description: form.querySelector('#prop-description').value.trim(),
      amenities: [...new Set([...selectedAmenities, ...customList])],
      contactInfo: form.querySelector('#prop-contact').value.trim(),
      reraId: form.querySelector('#prop-rera').value.trim() || null,
    };
  }

  let pendingFiles = [];
  let existingImages = [];

  function renderPendingFiles(form) {
    const grid = form.querySelector('#pending-images-grid');
    if (!grid) return;

    if (pendingFiles.length === 0) {
      grid.hidden = true;
      grid.innerHTML = '';
      return;
    }

    grid.hidden = false;
    grid.innerHTML = pendingFiles
      .map((file, idx) => {
        const objectUrl = URL.createObjectURL(file);
        return `
          <div class="image-preview-card">
            <img src="${objectUrl}" alt="${window.LuxoraUI.escapeHtml(file.name)}" />
            <div class="image-preview-actions">
              <span class="badge badge-gold">Queued</span>
              <button type="button" class="auth-link-btn" data-remove-pending="${idx}">Remove</button>
            </div>
          </div>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-remove-pending]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-remove-pending'));
        pendingFiles = pendingFiles.filter((_, i) => i !== idx);
        renderPendingFiles(form);
      });
    });
  }

  function renderExistingImages(form, propertyId) {
    const grid = form.querySelector('#existing-images-grid');
    if (!grid) return;

    if (!existingImages || existingImages.length === 0) {
      grid.hidden = true;
      grid.innerHTML = '';
      return;
    }

    grid.hidden = false;
    grid.innerHTML = existingImages
      .map(
        (img) => `
        <div class="image-preview-card">
          <img src="${window.LuxoraUI.escapeHtml(img.image_url)}" alt="Uploaded property photo" />
          <div class="image-preview-actions">
            ${
              img.is_primary
                ? '<span class="badge badge-navy">Cover</span>'
                : `<button type="button" class="auth-link-btn" data-set-primary="${window.LuxoraUI.escapeHtml(img.id)}">Set Cover</button>`
            }
            <button
              type="button"
              class="auth-link-btn"
              style="color: var(--color-danger);"
              data-delete-image="${window.LuxoraUI.escapeHtml(img.id)}"
            >
              Delete
            </button>
          </div>
        </div>
      `
      )
      .join('');

    grid.querySelectorAll('[data-set-primary]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const imageId = btn.getAttribute('data-set-primary');
        try {
          await window.LuxoraAPI.patch(
            `/api/seller/listings/${encodeURIComponent(propertyId)}/images/${encodeURIComponent(imageId)}/primary`,
            {}
          );
          existingImages = existingImages.map((img) => ({
            ...img,
            is_primary: img.id === imageId,
          }));
          renderExistingImages(form, propertyId);
          window.LuxoraUI.showToast('Cover photo updated.');
        } catch (err) {
          window.LuxoraUI.showToast(err.message || 'Could not update cover photo.');
        }
      });
    });

    grid.querySelectorAll('[data-delete-image]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const imageId = btn.getAttribute('data-delete-image');
        try {
          await window.LuxoraAPI.delete(
            `/api/seller/listings/${encodeURIComponent(propertyId)}/images/${encodeURIComponent(imageId)}`
          );
          existingImages = existingImages.filter((img) => img.id !== imageId);
          renderExistingImages(form, propertyId);
          window.LuxoraUI.showToast('Photo deleted.');
        } catch (err) {
          window.LuxoraUI.showToast(err.message || 'Could not delete photo.');
        }
      });
    });
  }

  async function uploadSelectedImages(propertyId) {
    if (pendingFiles.length === 0) return;
    const formData = new FormData();
    pendingFiles.forEach((file) => formData.append('images', file));
    await window.LuxoraAPI.request(`/api/seller/listings/${encodeURIComponent(propertyId)}/images`, {
      method: 'POST',
      body: formData,
    });
    pendingFiles = [];
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const mode = document.body.getAttribute('data-form-mode') || 'add';
    window.LuxoraUI.renderNavbar(mode === 'add' ? 'add-property' : 'my-listings');
    window.LuxoraUI.renderFooter();

    const state = await window.LuxoraAuth.requireRole(['seller'], mode === 'add' ? 'add-property' : 'my-listings');
    if (!state) return;

    const form = document.getElementById('seller-property-form');
    const defaultContact = state.profile.phone || state.profile.email || '';
    renderFormFields(form, mode, defaultContact);
    syncConditionalFields(form);

    const fileInput = form.querySelector('#prop-images-input');
    const aiDescBtn = form.querySelector('#ai-generate-desc-btn');

    aiDescBtn?.addEventListener('click', async () => {
      showAlert(null, '');
      aiDescBtn.disabled = true;
      aiDescBtn.textContent = 'Generating...';
      try {
        const payload = collectFormPayload(form);
        const res = await window.LuxoraAPI.post('/api/ai/description', payload);
        const descEl = form.querySelector('#prop-description');
        if (descEl && res.description) {
          descEl.value = res.description;
          window.LuxoraUI.showToast(`Description generated via ${res.model || 'AI'}.`);
        }
      } catch (err) {
        showAlert('info', err.message || 'AI description generation is unavailable.');
      } finally {
        aiDescBtn.disabled = false;
        aiDescBtn.textContent = 'Generate Description with AI';
      }
    });
    fileInput?.addEventListener('change', () => {
      const selected = Array.from(fileInput.files || []);
      const combined = [...pendingFiles, ...selected];
      if (existingImages.length + combined.length > 10) {
        showAlert('error', 'You can upload up to 10 images per property listing.');
        fileInput.value = '';
        return;
      }
      pendingFiles = combined;
      renderPendingFiles(form);
      fileInput.value = '';
    });

    const params = new URLSearchParams(window.location.search);
    const editId = params.get('id');

    if (mode === 'edit') {
      if (!editId) {
        showAlert('error', 'No property ID specified for editing.');
        form.hidden = true;
        return;
      }

      try {
        const res = await window.LuxoraAPI.get(`/api/seller/listings/${encodeURIComponent(editId)}`);
        populateFormForEdit(form, res.property);
        existingImages = Array.isArray(res.property.images) ? res.property.images : [];
        renderExistingImages(form, editId);
      } catch (err) {
        showAlert('error', err.message || 'Could not load property for editing.');
        form.hidden = true;
        return;
      }
    }

    const submitBtn = form.querySelector('#prop-submit-btn');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      showAlert(null, '');
      submitBtn.disabled = true;
      submitBtn.textContent = mode === 'edit' ? 'Saving...' : 'Publishing...';

      try {
        const payload = collectFormPayload(form);
        let propertyId = editId;

        if (mode === 'edit') {
          await window.LuxoraAPI.put(`/api/seller/listings/${encodeURIComponent(editId)}`, payload);
        } else {
          const created = await window.LuxoraAPI.post('/api/seller/listings', payload);
          propertyId = created.property?.id;
        }

        if (propertyId && pendingFiles.length > 0) {
          submitBtn.textContent = 'Uploading photos...';
          await uploadSelectedImages(propertyId);
        }

        window.LuxoraUI.showToast(
          mode === 'edit' ? 'Listing updated successfully!' : 'Listing published successfully!'
        );
        window.setTimeout(() => {
          window.location.href = '/my-listings';
        }, 700);
      } catch (err) {
        showAlert('error', err.message || 'Could not save property listing.');
        submitBtn.disabled = false;
        submitBtn.textContent = mode === 'edit' ? 'Save Listing Changes' : 'Publish Property Listing';
      }
    });
  });
})();
