/**
 * LUXORA Notifications Page Controller (Vanilla JS)
 */
(function () {
  function renderNotifications(items) {
    const container = document.getElementById('notifications-list');
    if (!container) return;

    if (!items || items.length === 0) {
      container.innerHTML = `
        <div class="empty-state-card">
          <h3>You Are All Caught Up</h3>
          <p>Notifications for new property enquiries and status updates will appear here.</p>
          <a href="/explore" class="btn btn-primary btn-sm">Explore Properties</a>
        </div>
      `;
      return;
    }

    container.innerHTML = items
      .map(
        (item) => `
        <article class="notification-card ${item.is_read ? '' : 'notification-card--unread'}">
          <div>
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
              ${item.is_read ? '' : '<span class="badge badge-gold">Unread</span>'}
              <strong style="color: var(--color-navy-900);">${window.LuxoraUI.escapeHtml(item.title)}</strong>
              <span style="font-size: 0.8rem; color: var(--color-text-muted);">
                ${new Date(item.created_at).toLocaleString()}
              </span>
            </div>
            <p style="color: var(--color-text-secondary); font-size: 0.94rem;">
              ${window.LuxoraUI.escapeHtml(item.body)}
            </p>
          </div>
          <div style="display: flex; gap: 8px; align-items: center;">
            ${
              item.link
                ? `<a href="${window.LuxoraUI.escapeHtml(item.link)}" class="btn btn-outline btn-sm">View</a>`
                : ''
            }
            ${
              item.is_read
                ? ''
                : `<button type="button" class="btn btn-primary btn-sm" data-mark-read="${window.LuxoraUI.escapeHtml(item.id)}">Mark Read</button>`
            }
          </div>
        </article>
      `
      )
      .join('');

    container.querySelectorAll('[data-mark-read]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-mark-read');
        try {
          await window.LuxoraAPI.patch(`/api/notifications/${encodeURIComponent(id)}/read`, {});
          await loadNotifications();
        } catch (err) {
          window.LuxoraUI.showToast(err.message || 'Could not update notification.');
        }
      });
    });
  }

  async function loadNotifications() {
    try {
      const res = await window.LuxoraAPI.get('/api/notifications');
      renderNotifications(res.items);

      document.querySelectorAll('#nav-unread-badge').forEach((badge) => {
        const count = Number(res.unreadCount || 0);
        badge.textContent = String(count);
        badge.hidden = count === 0;
      });
    } catch (err) {
      window.LuxoraUI.showToast(err.message || 'Could not load notifications.');
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    window.LuxoraUI.renderNavbar('notifications');
    window.LuxoraUI.renderFooter();

    const state = await window.LuxoraAuth.requireSession('notifications');
    if (!state) return;

    document.getElementById('mark-all-read-btn')?.addEventListener('click', async () => {
      try {
        await window.LuxoraAPI.patch('/api/notifications/read-all', {});
        window.LuxoraUI.showToast('All notifications marked as read.');
        await loadNotifications();
      } catch (err) {
        window.LuxoraUI.showToast(err.message || 'Could not mark notifications read.');
      }
    });

    await loadNotifications();
  });
})();
