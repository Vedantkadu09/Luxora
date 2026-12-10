/**
 * LUXORA Enquiries Page Controller (Buyer & Seller Views, Vanilla JS)
 */
(function () {
  let activeStatus = 'all';

  function formatStatusLabel(status) {
    return String(status || 'new').replace('_', ' ').toUpperCase();
  }

  function renderEnquiries(items, role) {
    const container = document.getElementById('enquiries-list-container');
    if (!container) return;

    if (!items || items.length === 0) {
      container.innerHTML = `
        <div class="empty-state-card">
          <h3>No Enquiries Found</h3>
          <p>${
            role === 'seller'
              ? 'Buyer enquiries on your property listings will appear here.'
              : 'Send an enquiry from any property details page to connect with its owner.'
          }</p>
          <a href="${role === 'seller' ? '/my-listings' : '/explore'}" class="btn btn-primary btn-sm">
            ${role === 'seller' ? 'View My Listings' : 'Explore Properties'}
          </a>
        </div>
      `;
      return;
    }

    container.innerHTML = items
      .map((enq) => {
        const propTitle = enq.property?.title || 'Property Listing';
        const propLoc = enq.property
          ? `${enq.property.locality}, ${enq.property.city}`
          : '';
        const counterpart =
          role === 'seller'
            ? `Buyer: ${enq.buyer?.full_name || enq.buyer?.email || 'Buyer'}${enq.contact_phone ? ` (${enq.contact_phone})` : ''}`
            : `Seller: ${enq.seller?.full_name || enq.seller?.email || 'Property Owner'}`;

        const sellerControls =
          role === 'seller'
            ? `
            <div style="display: flex; flex-direction: column; gap: 10px; min-width: 280px; width: 100%; max-width: 340px;">
              <textarea
                rows="2"
                class="form-control"
                data-reply-input="${window.LuxoraUI.escapeHtml(enq.id)}"
                placeholder="Write a response to this buyer..."
              >${window.LuxoraUI.escapeHtml(enq.seller_reply || '')}</textarea>
              <div style="display: flex; align-items: center; gap: 8px;">
                <select class="form-control" data-status-select="${window.LuxoraUI.escapeHtml(enq.id)}" style="flex: 1;">
                  <option value="new" ${enq.status === 'new' ? 'selected' : ''}>New</option>
                  <option value="contacted" ${enq.status === 'contacted' ? 'selected' : ''}>Contacted</option>
                  <option value="in_progress" ${enq.status === 'in_progress' ? 'selected' : ''}>In Progress</option>
                  <option value="closed" ${enq.status === 'closed' ? 'selected' : ''}>Closed</option>
                </select>
                <button type="button" class="btn btn-primary btn-sm" data-update-enquiry="${window.LuxoraUI.escapeHtml(enq.id)}">
                  Save &amp; Reply
                </button>
              </div>
            </div>
          `
            : `<span class="badge badge-gold">${formatStatusLabel(enq.status)}</span>`;

        const replyBanner =
          role === 'buyer' && enq.seller_reply
            ? `
            <div style="margin-top: 12px; padding: 12px 14px; border-radius: var(--radius-sm); background-color: var(--color-ivory); border-left: 3px solid var(--color-gold-500);">
              <div style="font-size: 0.76rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-gold-600); margin-bottom: 4px;">
                Seller Response
              </div>
              <p style="font-size: 0.92rem; color: var(--color-navy-900);">${window.LuxoraUI.escapeHtml(enq.seller_reply)}</p>
            </div>
          `
            : '';

        return `
          <article class="enquiry-card">
            <div style="flex: 1; min-width: 260px;">
              <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 6px;">
                <span class="badge badge-navy">${formatStatusLabel(enq.status)}</span>
                <span style="font-size: 0.82rem; color: var(--color-text-muted);">
                  ${new Date(enq.created_at).toLocaleString()}
                </span>
              </div>
              <h3 style="font-size: 1.4rem; color: var(--color-navy-900); margin-bottom: 4px;">
                <a href="/property-details?id=${encodeURIComponent(enq.property_id)}">
                  ${window.LuxoraUI.escapeHtml(propTitle)}
                </a>
              </h3>
              <p style="font-size: 0.88rem; color: var(--color-text-secondary); margin-bottom: 8px;">
                ${window.LuxoraUI.escapeHtml(propLoc)} &bull; ${window.LuxoraUI.escapeHtml(counterpart)}
              </p>
              <p style="color: var(--color-text-primary); line-height: 1.55;">
                ${window.LuxoraUI.escapeHtml(enq.message)}
              </p>
              ${replyBanner}
            </div>
            <div style="display: flex; align-items: flex-start;">
              ${sellerControls}
            </div>
          </article>
        `;
      })
      .join('');

    container.querySelectorAll('[data-update-enquiry]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const enquiryId = btn.getAttribute('data-update-enquiry');
        const select = container.querySelector(`[data-status-select="${enquiryId}"]`);
        const replyInput = container.querySelector(`[data-reply-input="${enquiryId}"]`);
        const nextStatus = select?.value;
        const sellerReply = replyInput?.value?.trim() || '';
        if (!nextStatus) return;

        btn.disabled = true;
        try {
          await window.LuxoraAPI.patch(`/api/enquiries/${encodeURIComponent(enquiryId)}/status`, {
            status: nextStatus,
            sellerReply,
          });
          window.LuxoraUI.showToast(`Enquiry saved (${formatStatusLabel(nextStatus)}).`);
          await loadEnquiries(role);
        } catch (err) {
          window.LuxoraUI.showToast(err.message || 'Could not update enquiry.');
          btn.disabled = false;
        }
      });
    });
  }

  async function loadEnquiries(role) {
    const container = document.getElementById('enquiries-list-container');
    if (container) {
      container.innerHTML = '<p style="color: var(--color-text-secondary);">Loading enquiries...</p>';
    }

    try {
      const res = await window.LuxoraAPI.get(
        `/api/enquiries?status=${encodeURIComponent(activeStatus)}`
      );
      renderEnquiries(res.items, res.role || role);
    } catch (err) {
      window.LuxoraUI.showToast(err.message || 'Could not load enquiries.');
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    window.LuxoraUI.renderNavbar('enquiries');
    window.LuxoraUI.renderFooter();

    const state = await window.LuxoraAuth.requireCompletedProfile('enquiries');
    if (!state) return;

    const subtitle = document.getElementById('enquiries-subtitle');
    if (subtitle) {
      subtitle.textContent =
        state.profile.role === 'seller'
          ? 'Review buyer enquiries on your listings and update follow-up statuses.'
          : 'View enquiries you have sent to property owners and check live status updates.';
    }

    document.querySelectorAll('#enquiry-status-tabs .status-tab-btn').forEach((tab) => {
      tab.addEventListener('click', () => {
        document
          .querySelectorAll('#enquiry-status-tabs .status-tab-btn')
          .forEach((t) => t.classList.remove('is-active'));
        tab.classList.add('is-active');
        activeStatus = tab.getAttribute('data-status') || 'all';
        loadEnquiries(state.profile.role);
      });
    });

    await loadEnquiries(state.profile.role);
  });
})();
