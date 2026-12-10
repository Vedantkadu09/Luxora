/**
 * LUXORA Profile & Account Settings Controller (Vanilla JS)
 */
(function () {
  function setAlert(id, type, message) {
    const box = document.getElementById(id);
    if (!box) return;
    if (!message) {
      box.hidden = true;
      box.textContent = '';
      return;
    }
    box.hidden = false;
    box.className = `auth-alert auth-alert--${type}`;
    box.textContent = message;
  }

  function renderAvatar(profile) {
    const container = document.getElementById('profile-avatar-preview');
    if (!container) return;
    if (profile.avatar_url) {
      container.innerHTML = `<img src="${profile.avatar_url}" alt="${profile.full_name}" />`;
    } else {
      const initial = (profile.full_name || profile.email || 'L').charAt(0).toUpperCase();
      container.textContent = initial;
    }
  }

  function populateProfilePage(state) {
    const { profile, user } = state;
    renderAvatar(profile);

    const nameHeading = document.getElementById('profile-display-name');
    const roleBadge = document.getElementById('profile-role-badge');
    const roleSummary = document.getElementById('profile-role-summary');
    const fullNameInput = document.getElementById('profile-full-name');
    const emailInput = document.getElementById('profile-email');
    const phoneInput = document.getElementById('profile-phone');
    const cityInput = document.getElementById('profile-city');

    if (nameHeading) nameHeading.textContent = profile.full_name || user.email;
    if (roleBadge) roleBadge.textContent = profile.role.toUpperCase();
    if (roleSummary) roleSummary.textContent = `${profile.role.toUpperCase()} Account`;
    if (fullNameInput) fullNameInput.value = profile.full_name || '';
    if (emailInput) emailInput.value = profile.email || user.email || '';
    if (phoneInput) phoneInput.value = profile.phone || '';
    if (cityInput) cityInput.value = profile.city || '';

    const form = document.getElementById('profile-update-form');
    const saveBtn = document.getElementById('profile-save-btn');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      setAlert('profile-alert', null, '');
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';

      try {
        const res = await window.LuxoraAPI.put('/api/profile', {
          fullName: fullNameInput.value.trim(),
          phone: phoneInput.value.trim(),
          city: cityInput.value.trim(),
        });
        await window.LuxoraAuth.refreshAuthState();
        if (nameHeading) nameHeading.textContent = res.profile.full_name;
        renderAvatar(res.profile);
        setAlert('profile-alert', 'success', 'Profile updated successfully.');
      } catch (err) {
        setAlert('profile-alert', 'error', err.message || 'Could not update profile.');
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save Profile Changes';
      }
    });

    const avatarInput = document.getElementById('avatar-file-input');
    avatarInput?.addEventListener('change', async () => {
      const file = avatarInput.files && avatarInput.files[0];
      if (!file) return;
      setAlert('profile-alert', null, '');

      const formData = new FormData();
      formData.append('avatar', file);

      try {
        const res = await window.LuxoraAPI.request('/api/profile/avatar', {
          method: 'POST',
          body: formData,
        });
        await window.LuxoraAuth.refreshAuthState();
        renderAvatar(res.profile);
        setAlert('profile-alert', 'success', 'Profile photo updated.');
      } catch (err) {
        setAlert('profile-alert', 'error', err.message || 'Could not upload photo.');
      } finally {
        avatarInput.value = '';
      }
    });
  }

  function populateSettingsPage(state) {
    const { profile, user } = state;
    const emailSummary = document.getElementById('settings-email-summary');
    const roleSummary = document.getElementById('settings-role-summary');
    const roleSelect = document.getElementById('settings-role-select');
    const roleForm = document.getElementById('settings-role-form');
    const roleBtn = document.getElementById('settings-role-btn');

    if (emailSummary) emailSummary.textContent = profile.email || user.email || '';
    if (roleSummary) roleSummary.textContent = profile.role.toUpperCase();

    if (profile.role === 'admin') {
      if (roleSelect) {
        roleSelect.innerHTML = '<option value="admin">Admin (Protected)</option>';
        roleSelect.disabled = true;
      }
      if (roleBtn) roleBtn.disabled = true;
      setAlert('settings-role-alert', 'info', 'Admin role cannot be modified from account settings.');
    } else if (roleSelect) {
      roleSelect.value = profile.role;
    }

    roleForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      setAlert('settings-role-alert', null, '');
      roleBtn.disabled = true;
      roleBtn.textContent = 'Updating...';

      try {
        const res = await window.LuxoraAPI.put('/api/profile', {
          role: roleSelect.value,
        });
        await window.LuxoraAuth.refreshAuthState();
        if (roleSummary) roleSummary.textContent = res.profile.role.toUpperCase();
        setAlert('settings-role-alert', 'success', `Workspace role switched to ${res.profile.role}.`);
      } catch (err) {
        setAlert('settings-role-alert', 'error', err.message || 'Could not update role.');
      } finally {
        roleBtn.disabled = false;
        roleBtn.textContent = 'Update Role Preference';
      }
    });

    const pwForm = document.getElementById('settings-password-form');
    const pwInput = document.getElementById('settings-new-password');
    const pwToggle = document.getElementById('settings-password-toggle');
    const pwBtn = document.getElementById('settings-password-btn');

    pwToggle?.addEventListener('click', () => {
      const hidden = pwInput.type === 'password';
      pwInput.type = hidden ? 'text' : 'password';
      pwToggle.textContent = hidden ? 'Hide' : 'Show';
    });

    pwForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      setAlert('settings-password-alert', null, '');
      pwBtn.disabled = true;
      pwBtn.textContent = 'Updating...';

      try {
        const { client } = await window.LuxoraSupabase.init();
        const { error } = await client.auth.updateUser({ password: pwInput.value });
        if (error) throw error;
        pwForm.reset();
        setAlert('settings-password-alert', 'success', 'Password updated successfully.');
      } catch (err) {
        setAlert('settings-password-alert', 'error', err.message || 'Password update failed.');
      } finally {
        pwBtn.disabled = false;
        pwBtn.textContent = 'Update Password';
      }
    });

    document.getElementById('settings-signout-btn')?.addEventListener('click', async () => {
      await window.LuxoraSupabase.signOut();
      window.location.href = '/';
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const pageType = document.body.getAttribute('data-account-page') || 'profile';
    window.LuxoraUI.renderNavbar(pageType === 'settings' ? 'settings' : 'home');
    window.LuxoraUI.renderFooter();

    const state = await window.LuxoraAuth.requireCompletedProfile(
      pageType === 'settings' ? 'settings' : 'home'
    );
    if (!state) return;

    if (pageType === 'settings') {
      populateSettingsPage(state);
    } else {
      populateProfilePage(state);
    }
  });
})();
