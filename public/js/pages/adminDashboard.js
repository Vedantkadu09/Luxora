/**
 * LUXORA Admin Dashboard Controller (Vanilla JS)
 */
(function () {
  let activeTab = 'users';
  let activeFilter = 'all';

  async function loadStats() {
    const res = await window.LuxoraAPI.get('/api/admin/stats');
    const s = res.stats || {};
    document.getElementById('adm-total-users').textContent = String(s.totalUsers ?? 0);
    document.getElementById('adm-buyers').textContent = String(s.buyersCount ?? 0);
    document.getElementById('adm-sellers').textContent = String(s.sellersCount ?? 0);
    document.getElementById('adm-active-listings').textContent = String(s.activeListings ?? 0);
    document.getElementById('adm-open-reports').textContent = String(s.openReports ?? 0);
    document.getElementById('adm-enquiries').textContent = String(s.totalEnquiries ?? 0);
  }

  function renderToolbar() {
    const toolbar = document.getElementById('admin-tab-toolbar');
    if (!toolbar) return;

    const optionsByTab = {
      users: [
        ['all', 'All Roles'],
        ['buyer', 'Buyers'],
        ['seller', 'Sellers'],
        ['admin', 'Admins'],
      ],
      listings: [
        ['all', 'All Statuses'],
        ['active', 'Active'],
        ['pending', 'Pending'],
        ['inactive', 'Inactive'],
        ['sold_rented', 'Sold / Rented'],
        ['rejected', 'Rejected'],
      ],
      reports: [
        ['all', 'All Reports'],
        ['open', 'Open'],
        ['reviewed', 'Reviewed'],
        ['dismissed', 'Dismissed'],
      ],
      enquiries: [
        ['all', 'All Enquiries'],
        ['new', 'New'],
        ['contacted', 'Contacted'],
        ['in_progress', 'In Progress'],
        ['closed', 'Closed'],
      ],
    };

    const options = optionsByTab[activeTab] || [];
    toolbar.innerHTML = options
      .map(
        ([val, label]) => `
        <button
          type="button"
          class="btn btn-sm ${activeFilter === val ? 'btn-primary' : 'btn-outline'}"
          data-admin-filter="${val}"
        >
          ${label}
        </button>
      `
      )
      .join('');

    toolbar.querySelectorAll('[data-admin-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.getAttribute('data-admin-filter') || 'all';
        renderToolbar();
        loadActiveTabData();
      });
    });
  }

  function renderUsersTable(items, currentUserId) {
    if (!items || items.length === 0) {
      return '<div class="empty-state-card"><h3>No Users Found</h3></div>';
    }

    const rows = items
      .map(
        (u) => `
        <tr>
          <td><strong>${window.LuxoraUI.escapeHtml(u.full_name || '—')}</strong></td>
          <td>${window.LuxoraUI.escapeHtml(u.email)}</td>
          <td><span class="badge badge-gold">${window.LuxoraUI.escapeHtml(u.role)}</span></td>
          <td>${window.LuxoraUI.escapeHtml(u.city || '—')}</td>
          <td>
            <span class="badge ${u.is_active === false ? 'badge-light' : 'badge-navy'}">
              ${u.is_active === false ? 'Deactivated' : 'Active'}
            </span>
          </td>
          <td>
            ${
              u.id === currentUserId
                ? '<span style="color: var(--color-text-muted); font-size: 0.82rem;">Current Admin</span>'
                : `<button
                    type="button"
                    class="btn btn-outline btn-sm"
                    data-toggle-user="${window.LuxoraUI.escapeHtml(u.id)}"
                    data-next-active="${u.is_active === false ? 'true' : 'false'}"
                  >
                    ${u.is_active === false ? 'Activate' : 'Deactivate'}
                  </button>`
            }
          </td>
        </tr>
      `
      )
      .join('');

    return `
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>City</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  function renderListingsTable(items) {
    if (!items || items.length === 0) {
      return '<div class="empty-state-card"><h3>No Property Listings Found</h3></div>';
    }

    const rows = items
      .map((p) => {
        const price = window.LuxoraUI.formatPriceINR(
          p.listing_type === 'rent' ? p.monthly_rent : p.asking_price,
          p.listing_type
        );
        return `
          <tr>
            <td>
              <a href="/property-details?id=${encodeURIComponent(p.id)}" style="font-weight: 600; color: var(--color-navy-900);">
                ${window.LuxoraUI.escapeHtml(p.title)}
              </a>
              <div style="font-size: 0.8rem; color: var(--color-text-muted);">
                ${window.LuxoraUI.escapeHtml(p.locality)}, ${window.LuxoraUI.escapeHtml(p.city)}
              </div>
            </td>
            <td>${window.LuxoraUI.escapeHtml(p.seller?.full_name || p.seller?.email || 'Seller')}</td>
            <td>${price}</td>
            <td><span class="badge badge-gold">${window.LuxoraUI.escapeHtml(p.status)}</span></td>
            <td>
              <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                <select class="form-control" data-listing-status-select="${window.LuxoraUI.escapeHtml(p.id)}" style="width: auto; padding: 6px 10px;">
                  <option value="active" ${p.status === 'active' ? 'selected' : ''}>Active</option>
                  <option value="pending" ${p.status === 'pending' ? 'selected' : ''}>Pending</option>
                  <option value="inactive" ${p.status === 'inactive' ? 'selected' : ''}>Inactive</option>
                  <option value="sold_rented" ${p.status === 'sold_rented' ? 'selected' : ''}>Sold / Rented</option>
                  <option value="rejected" ${p.status === 'rejected' ? 'selected' : ''}>Rejected</option>
                </select>
                <button type="button" class="btn btn-primary btn-sm" data-save-listing-status="${window.LuxoraUI.escapeHtml(p.id)}">
                  Save
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    return `
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Property</th>
              <th>Seller</th>
              <th>Price / Rent</th>
              <th>Status</th>
              <th>Moderate</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  function renderReportsTable(items) {
    if (!items || items.length === 0) {
      return '<div class="empty-state-card"><h3>No Reported Listings</h3></div>';
    }

    const rows = items
      .map(
        (r) => `
        <tr>
          <td>
            <a href="/property-details?id=${encodeURIComponent(r.property?.id || '')}" style="font-weight: 600;">
              ${window.LuxoraUI.escapeHtml(r.property?.title || 'Listing')}
            </a>
          </td>
          <td>${window.LuxoraUI.escapeHtml(r.reporter?.full_name || r.reporter?.email || 'User')}</td>
          <td>${window.LuxoraUI.escapeHtml(r.reason)}</td>
          <td><span class="badge badge-gold">${window.LuxoraUI.escapeHtml(r.status)}</span></td>
          <td>
            <div style="display: flex; gap: 6px; flex-wrap: wrap;">
              <button type="button" class="btn btn-outline btn-sm" data-report-action="reviewed" data-report-id="${window.LuxoraUI.escapeHtml(r.id)}">
                Mark Reviewed
              </button>
              <button type="button" class="btn btn-outline btn-sm" data-report-action="dismissed" data-report-id="${window.LuxoraUI.escapeHtml(r.id)}">
                Dismiss
              </button>
            </div>
          </td>
        </tr>
      `
      )
      .join('');

    return `
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Property</th>
              <th>Reporter</th>
              <th>Reason</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  function renderEnquiriesTable(items) {
    if (!items || items.length === 0) {
      return '<div class="empty-state-card"><h3>No Enquiries Recorded</h3></div>';
    }

    const rows = items
      .map(
        (e) => `
        <tr>
          <td>${window.LuxoraUI.escapeHtml(e.property?.title || 'Listing')}</td>
          <td>${window.LuxoraUI.escapeHtml(e.buyer?.full_name || e.buyer?.email || 'Buyer')}</td>
          <td>${window.LuxoraUI.escapeHtml(e.seller?.full_name || e.seller?.email || 'Seller')}</td>
          <td><span class="badge badge-navy">${window.LuxoraUI.escapeHtml(e.status)}</span></td>
          <td>${new Date(e.created_at).toLocaleDateString()}</td>
        </tr>
      `
      )
      .join('');

    return `
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Property</th>
              <th>Buyer</th>
              <th>Seller</th>
              <th>Status</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  async function loadActiveTabData() {
    const content = document.getElementById('admin-tab-content');
    const authState = window.LuxoraAuth.getState();
    if (!content) return;

    content.innerHTML = '<p style="color: var(--color-text-secondary);">Loading data...</p>';

    try {
      if (activeTab === 'users') {
        const res = await window.LuxoraAPI.get(`/api/admin/users?role=${encodeURIComponent(activeFilter)}`);
        content.innerHTML = renderUsersTable(res.items, authState.user?.id);
        content.querySelectorAll('[data-toggle-user]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const targetId = btn.getAttribute('data-toggle-user');
            const isActive = btn.getAttribute('data-next-active') === 'true';
            await window.LuxoraAPI.patch(`/api/admin/users/${encodeURIComponent(targetId)}/status`, {
              isActive,
            });
            window.LuxoraUI.showToast('User status updated.');
            await Promise.all([loadStats(), loadActiveTabData()]);
          });
        });
      } else if (activeTab === 'listings') {
        const res = await window.LuxoraAPI.get(`/api/admin/listings?status=${encodeURIComponent(activeFilter)}`);
        content.innerHTML = renderListingsTable(res.items);
        content.querySelectorAll('[data-save-listing-status]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const id = btn.getAttribute('data-save-listing-status');
            const select = content.querySelector(`[data-listing-status-select="${id}"]`);
            await window.LuxoraAPI.patch(`/api/admin/listings/${encodeURIComponent(id)}/status`, {
              status: select?.value,
            });
            window.LuxoraUI.showToast('Listing status updated.');
            await Promise.all([loadStats(), loadActiveTabData()]);
          });
        });
      } else if (activeTab === 'reports') {
        const res = await window.LuxoraAPI.get(`/api/admin/reports?status=${encodeURIComponent(activeFilter)}`);
        content.innerHTML = renderReportsTable(res.items);
        content.querySelectorAll('[data-report-action]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const id = btn.getAttribute('data-report-id');
            const status = btn.getAttribute('data-report-action');
            await window.LuxoraAPI.patch(`/api/admin/reports/${encodeURIComponent(id)}/status`, {
              status,
            });
            window.LuxoraUI.showToast(`Report marked as ${status}.`);
            await Promise.all([loadStats(), loadActiveTabData()]);
          });
        });
      } else if (activeTab === 'enquiries') {
        const res = await window.LuxoraAPI.get(`/api/admin/enquiries?status=${encodeURIComponent(activeFilter)}`);
        content.innerHTML = renderEnquiriesTable(res.items);
      }
    } catch (err) {
      content.innerHTML = `<div class="empty-state-card"><h3>Error</h3><p>${window.LuxoraUI.escapeHtml(err.message)}</p></div>`;
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    window.LuxoraUI.renderNavbar('dashboard');
    window.LuxoraUI.renderFooter();

    const state = await window.LuxoraAuth.requireRole(['admin'], 'dashboard');
    if (!state) return;

    document.querySelectorAll('#admin-section-tabs .status-tab-btn').forEach((tab) => {
      tab.addEventListener('click', () => {
        document
          .querySelectorAll('#admin-section-tabs .status-tab-btn')
          .forEach((t) => t.classList.remove('is-active'));
        tab.classList.add('is-active');
        activeTab = tab.getAttribute('data-tab') || 'users';
        activeFilter = 'all';
        renderToolbar();
        loadActiveTabData();
      });
    });

    renderToolbar();
    await Promise.all([loadStats(), loadActiveTabData()]);
  });
})();
