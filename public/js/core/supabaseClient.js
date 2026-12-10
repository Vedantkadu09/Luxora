/**
 * LUXORA Browser Supabase Client (Plain Vanilla JS)
 * Fetches only public client config from /api/config.
 */
(function () {
  let configPromise = null;
  let cachedConfig = null;
  let supabaseInstance = null;

  async function loadConfig() {
    if (cachedConfig) return cachedConfig;
    if (!configPromise) {
      configPromise = fetch('/api/config')
        .then((res) => {
          if (!res.ok) throw new Error('Failed to load client configuration.');
          return res.json();
        })
        .then((cfg) => {
          cachedConfig = cfg;
          return cfg;
        });
    }
    return configPromise;
  }

  async function init() {
    const cfg = await loadConfig();
    if (!cfg.supabaseConfigured || !cfg.supabaseUrl || !cfg.supabaseAnonKey) {
      return { configured: false, client: null, config: cfg };
    }

    if (!supabaseInstance) {
      if (!window.supabase || typeof window.supabase.createClient !== 'function') {
        throw new Error('Supabase browser SDK failed to load.');
      }
      supabaseInstance = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
        auth: {
          detectSessionInUrl: true,
          persistSession: true,
          autoRefreshToken: true,
        },
      });
    }

    return { configured: true, client: supabaseInstance, config: cfg };
  }

  async function getSession() {
    const { configured, client } = await init();
    if (!configured || !client) return null;
    const { data, error } = await client.auth.getSession();
    if (error) return null;
    return data.session || null;
  }

  async function getAccessToken() {
    const session = await getSession();
    return session ? session.access_token : null;
  }

  async function signOut() {
    const { configured, client } = await init();
    if (!configured || !client) return;
    await client.auth.signOut();
  }

  window.LuxoraSupabase = {
    init,
    loadConfig,
    getSession,
    getAccessToken,
    signOut,
  };
})();
