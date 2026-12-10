/**
 * LUXORA Onboarding Page Controller (Vanilla JS)
 */
(function () {
  function showAlert(type, msg) {
    const box = document.getElementById('onboarding-alert');
    if (!box) return;
    if (!msg) {
      box.hidden = true;
      box.textContent = '';
      return;
    }
    box.hidden = false;
    box.className = `auth-alert auth-alert--${type}`;
    box.textContent = msg;
  }

  function setupRoleCards() {
    const cards = document.querySelectorAll('[data-role-card]');
    cards.forEach((card) => {
      const radio = card.querySelector('input[type="radio"]');
      card.addEventListener('click', () => {
        cards.forEach((c) => c.classList.remove('is-selected'));
        card.classList.add('is-selected');
        if (radio) radio.checked = true;
      });
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    window.LuxoraUI.renderNavbar('home');
    window.LuxoraUI.renderFooter();
    setupRoleCards();

    const state = await window.LuxoraAuth.requireSession('home');
    if (!state) return;

    if (state.profile && state.profile.profile_completed) {
      window.location.replace('/profile');
      return;
    }

    const emailInput = document.getElementById('onboard-email');
    const nameInput = document.getElementById('onboard-name');
    const phoneInput = document.getElementById('onboard-phone');
    const cityInput = document.getElementById('onboard-city');

    if (emailInput) emailInput.value = state.user.email || '';
    if (nameInput) {
      nameInput.value =
        (state.profile && state.profile.full_name) ||
        state.user.fullName ||
        '';
    }
    if (state.profile) {
      if (phoneInput && state.profile.phone) phoneInput.value = state.profile.phone;
      if (cityInput && state.profile.city) cityInput.value = state.profile.city;
    }

    const form = document.getElementById('onboarding-form');
    const submitBtn = document.getElementById('onboard-submit-btn');

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      showAlert(null, '');

      const selectedRole = form.querySelector('input[name="role"]:checked')?.value || 'buyer';
      const payload = {
        role: selectedRole,
        fullName: nameInput.value.trim(),
        phone: phoneInput.value.trim(),
        city: cityInput.value.trim(),
        avatarUrl: state.user.avatarUrl || '',
      };

      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving profile...';

      try {
        await window.LuxoraAPI.post('/api/profile/onboarding', payload);
        await window.LuxoraAuth.refreshAuthState();
        window.LuxoraUI.showToast('Profile setup complete! Welcome to LUXORA.');
        const dest = window.LuxoraAuth.getDashboardPath(selectedRole);
        window.setTimeout(() => {
          window.location.href = dest;
        }, 700);
      } catch (err) {
        showAlert('error', err.message || 'Could not save onboarding profile.');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Complete Setup & Continue';
      }
    });
  });
})();
