/**
 * LUXORA Static Pages Controller (About, Contact, Reset Password, 404 — CSP-safe external JS)
 */
(function () {
  async function initResetPasswordPage() {
    const alertBox = document.getElementById('reset-alert');
    const form = document.getElementById('reset-form');
    const pwInput = document.getElementById('new-password');
    const toggleBtn = document.getElementById('toggle-new-password');
    const submitBtn = document.getElementById('reset-submit-btn');
    if (!form || !pwInput || !toggleBtn || !submitBtn) return;

    toggleBtn.addEventListener('click', () => {
      const hidden = pwInput.type === 'password';
      pwInput.type = hidden ? 'text' : 'password';
      toggleBtn.textContent = hidden ? 'Hide' : 'Show';
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      alertBox.hidden = true;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Updating...';

      try {
        const { configured, client } = await window.LuxoraSupabase.init();
        if (!configured || !client) {
          throw new Error('Supabase is not configured in .env.');
        }
        const { error } = await client.auth.updateUser({ password: pwInput.value });
        if (error) throw error;

        alertBox.className = 'auth-alert auth-alert--success';
        alertBox.textContent = 'Password updated successfully! Redirecting to LUXORA...';
        alertBox.hidden = false;
        window.setTimeout(() => {
          window.location.href = '/';
        }, 1500);
      } catch (err) {
        alertBox.className = 'auth-alert auth-alert--error';
        alertBox.textContent = err.message || 'Could not update password.';
        alertBox.hidden = false;
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Update Password';
      }
    });
  }

  function initContactPage() {
    const form = document.getElementById('contact-form');
    if (!form) return;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      form.reset();
      window.LuxoraUI.showToast('Thank you — your message has been noted by the LUXORA desk.');
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const pageKey = document.body.getAttribute('data-static-page') || 'home';
    const navKey = pageKey === 'reset-password' || pageKey === '404' ? 'home' : pageKey;

    window.LuxoraUI.renderNavbar(navKey);
    window.LuxoraUI.renderFooter();
    if (window.LuxoraAuth) {
      await window.LuxoraAuth.init(navKey);
    }

    if (pageKey === 'contact') {
      initContactPage();
    } else if (pageKey === 'reset-password') {
      initResetPasswordPage();
    }
  });
})();
