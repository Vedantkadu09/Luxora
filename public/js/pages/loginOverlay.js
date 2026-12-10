/**
 * LUXORA Login Overlay Controller (Vanilla JS + Real Supabase Auth)
 */
(function () {
  let activeMode = 'signin'; // 'signin' | 'signup' | 'forgot'
  let isSubmitting = false;

  function getEls() {
    return {
      siteRoot: document.getElementById('site-root'),
      overlay: document.getElementById('auth-overlay'),
      closeBtn: document.getElementById('auth-close-btn'),
      title: document.getElementById('auth-card-title'),
      subtitle: document.getElementById('auth-card-subtitle'),
      tabs: document.getElementById('auth-mode-tabs'),
      tabButtons: document.querySelectorAll('[data-auth-mode]'),
      form: document.getElementById('auth-form'),
      emailInput: document.getElementById('auth-email'),
      passwordGroup: document.getElementById('auth-password-group'),
      passwordInput: document.getElementById('auth-password'),
      passwordToggle: document.getElementById('auth-password-toggle'),
      metaRow: document.getElementById('auth-meta-row'),
      forgotBtn: document.getElementById('auth-forgot-btn'),
      backToSignInBtn: document.getElementById('auth-back-btn'),
      submitBtn: document.getElementById('auth-submit-btn'),
      googleBtn: document.getElementById('auth-google-btn'),
      alertBox: document.getElementById('auth-alert'),
    };
  }

  function showAlert(type, message) {
    const { alertBox } = getEls();
    if (!alertBox) return;

    if (!message) {
      alertBox.hidden = true;
      alertBox.textContent = '';
      alertBox.className = 'auth-alert';
      return;
    }

    alertBox.hidden = false;
    alertBox.className = `auth-alert auth-alert--${type}`;
    alertBox.textContent = message;
  }

  function setLoading(loading, label) {
    isSubmitting = loading;
    const { submitBtn } = getEls();
    if (!submitBtn) return;

    submitBtn.disabled = loading;
    submitBtn.innerHTML = loading
      ? `<span class="spinner-inline" aria-hidden="true"></span><span>${label}</span>`
      : label;
  }

  function setMode(mode) {
    activeMode = mode;
    showAlert(null, '');
    const els = getEls();
    if (!els.form) return;

    els.tabButtons.forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-auth-mode') === mode);
    });

    if (mode === 'forgot') {
      if (els.tabs) els.tabs.hidden = true;
      if (els.passwordGroup) els.passwordGroup.hidden = true;
      if (els.passwordInput) els.passwordInput.required = false;
      if (els.metaRow) els.metaRow.hidden = true;
      if (els.backToSignInBtn) els.backToSignInBtn.hidden = false;
      if (els.title) els.title.textContent = 'Reset Password';
      if (els.subtitle) {
        els.subtitle.textContent = 'Enter your email address to receive a Supabase recovery link.';
      }
      setLoading(false, 'Send Reset Link');
      return;
    }

    if (els.tabs) els.tabs.hidden = false;
    if (els.passwordGroup) els.passwordGroup.hidden = false;
    if (els.passwordInput) els.passwordInput.required = true;
    if (els.backToSignInBtn) els.backToSignInBtn.hidden = true;

    if (mode === 'signup') {
      if (els.metaRow) els.metaRow.hidden = true;
      if (els.title) els.title.textContent = 'Create Your Account';
      if (els.subtitle) {
        els.subtitle.textContent = 'Join LUXORA to explore properties or list your own.';
      }
      if (els.passwordInput) els.passwordInput.autocomplete = 'new-password';
      setLoading(false, 'Create Account');
    } else {
      if (els.metaRow) els.metaRow.hidden = false;
      if (els.title) els.title.textContent = 'Welcome to LUXORA';
      if (els.subtitle) {
        els.subtitle.textContent = 'Sign in to access curated residences and PropTech AI tools.';
      }
      if (els.passwordInput) els.passwordInput.autocomplete = 'current-password';
      setLoading(false, 'Sign In');
    }
  }

  function openModal() {
    const { overlay } = getEls();
    if (overlay) {
      overlay.classList.remove('is-hidden');
      overlay.setAttribute('aria-hidden', 'false');
    }
  }

  function closeModal() {
    const { overlay } = getEls();
    if (overlay) {
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
    }
  }

  function handlePostLoginRouting(authState) {
    if (!authState || !authState.user) return;
    closeModal();

    const profile = authState.profile;
    if (!profile || !profile.profile_completed) {
      window.location.href = '/onboarding';
      return;
    }

    const dest = window.LuxoraAuth.getDashboardPath(profile.role);
    if (dest && dest !== '/') {
      window.location.href = dest;
      return;
    }

    window.LuxoraUI.showToast(
      `Welcome back, ${profile.full_name || authState.user.email} (${profile.role}).`
    );
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    const { emailInput, passwordInput } = getEls();
    const email = (emailInput?.value || '').trim();
    const password = passwordInput?.value || '';

    if (!email) {
      showAlert('error', 'Please enter your email address.');
      return;
    }

    if (activeMode !== 'forgot' && password.length < 6) {
      showAlert('error', 'Password must be at least 6 characters.');
      return;
    }

    try {
      const { configured, client } = await window.LuxoraSupabase.init();
      if (!configured || !client) {
        showAlert(
          'info',
          'Supabase is not configured yet. Add SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in .env and restart the server.'
        );
        return;
      }

      if (activeMode === 'forgot') {
        setLoading(true, 'Sending reset link...');
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        showAlert(
          'success',
          'Password reset link sent! Please check your email inbox.'
        );
        setLoading(false, 'Send Reset Link');
        return;
      }

      if (activeMode === 'signup') {
        setLoading(true, 'Creating account...');
        const { data, error } = await client.auth.signUp({
          email,
          password,
        });
        if (error) throw error;

        if (data.session) {
          const state = await window.LuxoraAuth.refreshAuthState();
          handlePostLoginRouting(state);
        } else {
          showAlert(
            'success',
            'Account created! Check your email to verify your address before signing in.'
          );
        }
        setLoading(false, 'Create Account');
        return;
      }

      setLoading(true, 'Signing in...');
      const { data, error } = await client.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;

      if (data.session) {
        const state = await window.LuxoraAuth.refreshAuthState();
        handlePostLoginRouting(state);
      }
      setLoading(false, 'Sign In');
    } catch (err) {
      showAlert('error', err.message || 'Authentication failed. Please try again.');
      const defaultLabel =
        activeMode === 'signup'
          ? 'Create Account'
          : activeMode === 'forgot'
            ? 'Send Reset Link'
            : 'Sign In';
      setLoading(false, defaultLabel);
    }
  }

  function bindEvents() {
    const els = getEls();
    if (!els.form) return;

    els.tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        setMode(btn.getAttribute('data-auth-mode') || 'signin');
      });
    });

    if (els.forgotBtn) {
      els.forgotBtn.addEventListener('click', () => setMode('forgot'));
    }

    if (els.backToSignInBtn) {
      els.backToSignInBtn.addEventListener('click', () => setMode('signin'));
    }

    if (els.passwordToggle && els.passwordInput) {
      els.passwordToggle.addEventListener('click', () => {
        const isHidden = els.passwordInput.type === 'password';
        els.passwordInput.type = isHidden ? 'text' : 'password';
        els.passwordToggle.textContent = isHidden ? 'Hide' : 'Show';
        els.passwordToggle.setAttribute(
          'aria-label',
          isHidden ? 'Hide password' : 'Show password'
        );
      });
    }

    if (els.closeBtn) {
      els.closeBtn.addEventListener('click', closeModal);
    }

    if (els.overlay) {
      els.overlay.addEventListener('click', (event) => {
        if (event.target === els.overlay) {
          closeModal();
        }
      });
    }

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && els.overlay && !els.overlay.classList.contains('is-hidden')) {
        closeModal();
      }
    });

    if (els.googleBtn) {
      els.googleBtn.addEventListener('click', async () => {
        showAlert(null, '');
        try {
          const { configured, client } = await window.LuxoraSupabase.init();
          if (!configured || !client) {
            showAlert(
              'info',
              'Supabase is not configured yet. Add SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in .env and restart the server.'
            );
            return;
          }

          els.googleBtn.disabled = true;
          els.googleBtn.querySelector('span').textContent = 'Redirecting to Google...';
          sessionStorage.setItem('luxora_oauth_pending', '1');

          const { error } = await client.auth.signInWithOAuth({
            provider: 'google',
            options: {
              redirectTo: `${window.location.origin}/`,
            },
          });

          if (error) throw error;
        } catch (err) {
          sessionStorage.removeItem('luxora_oauth_pending');
          els.googleBtn.disabled = false;
          els.googleBtn.querySelector('span').textContent = 'Continue with Google';
          showAlert('error', err.message || 'Could not start Google Sign In.');
        }
      });
    }

    els.form.addEventListener('submit', handleFormSubmit);
  }

  async function initOverlay() {
    bindEvents();
    setMode('signin');
    closeModal();

    const hadOAuthParams =
      window.location.search.includes('code=') ||
      window.location.hash.includes('access_token=') ||
      sessionStorage.getItem('luxora_oauth_pending') === '1';

    const authState = await window.LuxoraAuth.init('home');

    if (!authState.configured) {
      showAlert(
        'info',
        'Setup required: Copy .env.example to .env and add your Supabase URL & keys to enable live login.'
      );
    } else if (authState.user) {
      if (!authState.profile || !authState.profile.profile_completed) {
        sessionStorage.removeItem('luxora_oauth_pending');
        window.location.href = '/onboarding';
        return;
      }

      if (hadOAuthParams) {
        sessionStorage.removeItem('luxora_oauth_pending');
        const dest = window.LuxoraAuth.getDashboardPath(authState.profile.role);
        if (dest && dest !== '/') {
          window.location.href = dest;
          return;
        }
      }
    }

    if (hadOAuthParams) {
      sessionStorage.removeItem('luxora_oauth_pending');
      if (window.location.search.includes('code=') || window.location.hash.includes('access_token=')) {
        window.history.replaceState({}, '', '/');
      }
    }

    const params = new URLSearchParams(window.location.search);
    if (params.get('auth') === 'login' && !authState.user) {
      openModal();
      window.history.replaceState({}, '', '/');
    }

    window.LuxoraAuth.subscribe((nextState) => {
      if (nextState.user) {
        closeModal();
      }
    });
  }

  window.LuxoraLoginOverlay = {
    open: () => {
      setMode('signin');
      const authState = window.LuxoraAuth.getState();
      if (!authState.configured) {
        showAlert(
          'info',
          'Setup required: Copy .env.example to .env and add your Supabase URL & keys to enable live login.'
        );
      }
      openModal();
    },
    close: closeModal,
    initOverlay,
  };
})();
