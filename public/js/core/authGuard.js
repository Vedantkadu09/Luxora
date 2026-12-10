/**
 * LUXORA Auth Guard — Syncs Supabase session with Navbar & Page Access
 */
(function () {
  let currentAuth = {
    configured: false,
    session: null,
    user: null,
    profile: null,
    profileTableReady: false,
  };

  const listeners = new Set();

  function notify() {
    listeners.forEach((cb) => {
      try {
        cb(currentAuth);
      } catch (err) {
        console.error('[AuthGuard listener error]', err);
      }
    });
  }

  async function refreshAuthState() {
    if (!window.LuxoraSupabase) return currentAuth;

    const { configured, client } = await window.LuxoraSupabase.init();
    if (!configured || !client) {
      currentAuth = {
        configured: false,
        session: null,
        user: null,
        profile: null,
        profileTableReady: false,
      };
      notify();
      return currentAuth;
    }

    const session = await window.LuxoraSupabase.getSession();
    if (!session) {
      currentAuth = {
        configured: true,
        session: null,
        user: null,
        profile: null,
        profileTableReady: false,
      };
      notify();
      return currentAuth;
    }

    try {
      const me = await window.LuxoraAPI.get('/api/auth/me');
      currentAuth = {
        configured: true,
        session,
        user: me.user,
        profile: me.profile,
        profileTableReady: Boolean(me.profileTableReady),
      };
    } catch (_err) {
      currentAuth = {
        configured: true,
        session,
        user: session.user || null,
        profile: null,
        profileTableReady: false,
      };
    }

    notify();
    return currentAuth;
  }

  async function init(activeNavKey) {
    const { configured, client } = await window.LuxoraSupabase.init();
    await refreshAuthState();

    if (window.LuxoraUI) {
      window.LuxoraUI.renderNavbar(activeNavKey, currentAuth);
    }

    if (configured && client) {
      client.auth.onAuthStateChange(async () => {
        await refreshAuthState();
        if (window.LuxoraUI) {
          window.LuxoraUI.renderNavbar(activeNavKey, currentAuth);
        }
      });
    }

    return currentAuth;
  }

  function subscribe(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }

  function getState() {
    return currentAuth;
  }

  async function requireSession(activeNavKey) {
    const state = await init(activeNavKey);
    if (!state.user) {
      window.location.replace('/?auth=login');
      return null;
    }
    return state;
  }

  async function requireCompletedProfile(activeNavKey) {
    const state = await requireSession(activeNavKey);
    if (!state) return null;
    if (!state.profile || !state.profile.profile_completed) {
      window.location.replace('/onboarding');
      return null;
    }
    return state;
  }

  function getDashboardPath(role) {
    if (role === 'buyer') return '/buyer-dashboard';
    if (role === 'seller') return '/seller-dashboard';
    if (role === 'admin') return '/admin';
    return '/';
  }

  async function requireRole(allowedRoles, activeNavKey) {
    const state = await requireCompletedProfile(activeNavKey);
    if (!state) return null;
    if (!allowedRoles.includes(state.profile.role)) {
      window.location.replace(getDashboardPath(state.profile.role));
      return null;
    }
    return state;
  }

  window.LuxoraAuth = {
    init,
    refreshAuthState,
    subscribe,
    getState,
    requireSession,
    requireCompletedProfile,
    requireRole,
    getDashboardPath,
  };
})();
